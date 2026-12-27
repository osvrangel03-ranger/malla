// Genera el buscador de lugares: colonias, comercios, escuelas y calles de la zona.
// Uso: bun run lugares   (necesita internet; se corre solo cuando se quieran datos nuevos)
// Fuente: © OpenStreetMap, en los mismos mosaicos de OpenFreeMap que ya usa el mapa.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(APP_DIR, '../data/zona-metropolitana-sur-tamaulipas/lugares.json');
const ORIGIN = 'https://tiles.openfreemap.org';
const Z = 14;
const AREA = { south: 22.17, north: 22.56, west: -98.16, east: -97.76 };
const COLONIA = new Set(['suburb', 'quarter', 'neighbourhood', 'hamlet', 'village', 'town', 'city', 'locality', 'isolated_dwelling']);
// Destinos muy buscados que OpenStreetMap no trae con su nombre de siempre.
// Playa: donde la ruta 7 llega al Boulevard Costero. Aeropuerto: su estacionamiento en el mapa.
const EXTRA = [
  { name: 'Playa Miramar', point: [22.29277, -97.80682] },
  { name: 'Aeropuerto de Tampico', point: [22.28907, -97.87062] },
];
const CENTER = [22.2555, -97.8686];

const scale = 2 ** Z;
const tileX = (lng) => Math.floor(((lng + 180) / 360) * scale);
const tileY = (lat) =>
  Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * scale);
const meters = (a, b) => Math.hypot((a[0] - b[0]) * 110_540, (a[1] - b[1]) * 103_000);
const round = (value) => Math.round(value * 1e5) / 1e5;
const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const { tiles } = await (await fetch(`${ORIGIN}/planet`)).json();
const jobs = [];
for (let x = tileX(AREA.west); x <= tileX(AREA.east); x += 1)
  for (let y = tileY(AREA.north); y <= tileY(AREA.south); y += 1) jobs.push([x, y]);

const colonias = [];
const spots = [];
const streets = [];
async function read([x, y]) {
  const url = tiles[0].replace('{z}', Z).replace('{x}', x).replace('{y}', y);
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (response.status === 204 || response.status === 404) return;
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const tile = new VectorTile(new PbfReader(await response.arrayBuffer()));
  const each = (layerName, use) => {
    const layer = tile.layers[layerName];
    if (!layer) return;
    for (let i = 0; i < layer.length; i += 1) {
      const feature = layer.feature(i);
      const name = feature.properties['name:es'] ?? feature.properties.name;
      if (typeof name !== 'string' || !name.trim()) continue;
      const toPoint = ({ x: px, y: py }) => {
        const n = Math.PI * (1 - (2 * (y + py / layer.extent)) / scale);
        return [(Math.atan(Math.sinh(n)) * 180) / Math.PI, ((x + px / layer.extent) / scale) * 360 - 180];
      };
      use(name.split(';')[0].trim().replace(/\s+/g, ' '), feature, toPoint);
    }
  };
  each('place', (name, feature, toPoint) => {
    if (COLONIA.has(feature.properties.class))
      colonias.push({ name, point: toPoint(feature.loadGeometry()[0][0]) });
  });
  each('poi', (name, feature, toPoint) => {
    // Aquí no hay paradas: los paraderos del mapa no se ofrecen como lugar.
    if (feature.properties.class === 'bus' && feature.properties.subclass !== 'bus_station') return;
    spots.push({ name, point: toPoint(feature.loadGeometry()[0][0]) });
  });
  each('transportation_name', (name, feature, toPoint) => {
    if (['path', 'track', 'rail', 'transit', 'ferry', 'aerialway'].includes(feature.properties.class)) return;
    for (const line of feature.loadGeometry())
      if (line.length) streets.push({ name, point: toPoint(line[Math.floor(line.length / 2)]) });
  });
}
const queue = [...jobs];
await Promise.all(
  Array.from({ length: 8 }, async () => {
    for (let job = queue.pop(); job; job = queue.pop()) await read(job);
  }),
);

const inArea = ({ point: [lat, lng] }) =>
  lat >= AREA.south && lat <= AREA.north && lng >= AREA.west && lng <= AREA.east;
/** Un renglón por nombre; se repite solo si el otro está lejos de verdad. */
function dedupe(items, apart) {
  const kept = new Map();
  for (const item of items.filter(inArea)) {
    const key = plain(item.name);
    const same = kept.get(key) ?? [];
    if (same.some((other) => meters(other.point, item.point) < apart)) continue;
    same.push(item);
    kept.set(key, same);
  }
  return [...kept.values()].flat();
}
const areas = dedupe(colonias, 1500);
const places = dedupe([...EXTRA, ...spots], 300);
/** Con qué distinguir dos lugares que se llaman igual: el nombre más cercano de otra lista. */
const near = (item, others, limit) => {
  let best = null;
  for (const other of others) {
    const distance = meters(other.point, item.point);
    if (distance < limit && plain(other.name) !== plain(item.name) && (!best || distance < best.distance))
      best = { name: other.name, distance };
  }
  return best?.name ?? '';
};
const byDistance = (a, b) => meters(a.point, CENTER) - meters(b.point, CENTER);
const rows = [
  ...areas.sort(byDistance).map((item) => ({ ...item, kind: 'c', by: '' })),
  ...places.sort(byDistance).map((item) => ({ ...item, kind: 'l', by: near(item, streets, 200) })),
  ...dedupe(streets, 1200).sort(byDistance).map((item) => ({
    ...item,
    kind: 's',
    by: near(item, areas, 1000) || near(item, places, 400),
  })),
].map((item) => [item.name, item.kind, item.by, round(item.point[0]), round(item.point[1])]);

fs.writeFileSync(
  OUT,
  `${JSON.stringify({ source: '© OpenStreetMap (ODbL), vía OpenFreeMap', retrievedAt: new Date().toISOString().slice(0, 10) }).slice(0, -1)},"places":[\n${rows.map((row) => JSON.stringify(row)).join(',\n')}\n]}\n`,
);
const count = (kind) => rows.filter((row) => row[1] === kind).length;
console.log(`${jobs.length} mosaicos: ${count('c')} colonias, ${count('l')} lugares, ${count('s')} calles; ${Math.round(fs.statSync(OUT).size / 1024)} KB`);
