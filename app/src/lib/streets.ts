import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import type { LatLng } from '../types';
import { TILES_ORIGIN } from './mapStyle';

// Nombre real de la calle en un punto, leído del mosaico de OpenStreetMap que ya usa
// el mapa. Si no hay conexión ni mosaico guardado, no se inventa nada: devuelve null.

export type StreetInfo = { name: string; cross: string | null };

const ZOOM = 14;
const MAX_STREET_METERS = 45;
const MAX_CROSS_METERS = 70;
const SKIP_CLASSES = new Set(['path', 'track', 'rail', 'transit', 'ferry', 'aerialway']);

let template: Promise<string> | null = null;
const tiles = new Map<string, Promise<VectorTile>>();

function tileTemplate(): Promise<string> {
  template ??= fetch(`${TILES_ORIGIN}/planet`)
    .then((response) => {
      if (!response.ok) throw new Error(`Mapa no disponible (${response.status})`);
      return response.json() as Promise<{ tiles: string[] }>;
    })
    .then((json) => json.tiles[0])
    .catch((error: unknown) => {
      template = null;
      throw error;
    });
  return template;
}

function loadTile(x: number, y: number): Promise<VectorTile> {
  const key = `${x}/${y}`;
  const cached = tiles.get(key);
  if (cached) return cached;
  const request = tileTemplate()
    .then((url) =>
      fetch(url.replace('{z}', String(ZOOM)).replace('{x}', String(x)).replace('{y}', String(y))),
    )
    .then(async (response) => {
      if (!response.ok) throw new Error(`Mosaico no disponible (${response.status})`);
      return new VectorTile(new PbfReader(await response.arrayBuffer()));
    })
    .catch((error: unknown) => {
      tiles.delete(key);
      throw error;
    });
  tiles.set(key, request);
  return request;
}

/** Ángulo entre dos rectas sin sentido, de 0 (paralelas) a 90 (perpendiculares). */
function lineAngle(a: number, b: number): number {
  const diff = Math.abs(a - b) % 180;
  return diff > 90 ? 180 - diff : diff;
}

type Candidate = { name: string; distance: number; angle: number };

/** `direction` es el rumbo del trazado en ese punto: evita confundir la calle con su cruce. */
export async function streetAt(point: LatLng, direction: number | null): Promise<StreetInfo | null> {
  const [lat, lng] = point;
  const scale = 2 ** ZOOM;
  const latRad = (lat * Math.PI) / 180;
  const worldX = ((lng + 180) / 360) * scale;
  const worldY = ((1 - Math.asinh(Math.tan(latRad)) / Math.PI) / 2) * scale;
  const tile = await loadTile(Math.floor(worldX), Math.floor(worldY));
  const layer = tile.layers.transportation_name;
  if (!layer) return null;

  const px = (worldX % 1) * layer.extent;
  const py = (worldY % 1) * layer.extent;
  const metersPerUnit = (40_075_016 * Math.cos(latRad)) / scale / layer.extent;
  const byName = new Map<string, Candidate>();

  for (let index = 0; index < layer.length; index += 1) {
    const feature = layer.feature(index);
    const name = feature.properties['name:es'] ?? feature.properties.name;
    if (typeof name !== 'string' || !name) continue;
    if (SKIP_CLASSES.has(String(feature.properties.class))) continue;

    for (const line of feature.loadGeometry()) {
      for (let i = 0; i < line.length - 1; i += 1) {
        const a = line[i];
        const b = line[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const lengthSquared = dx * dx + dy * dy;
        if (lengthSquared === 0) continue;
        const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / lengthSquared));
        const distance = Math.hypot(a.x + t * dx - px, a.y + t * dy - py) * metersPerUnit;
        const current = byName.get(name);
        if (distance <= MAX_CROSS_METERS && (!current || distance < current.distance)) {
          byName.set(name, { name, distance, angle: (Math.atan2(dx, -dy) * 180) / Math.PI });
        }
      }
    }
  }

  const candidates = [...byName.values()];
  const score = (item: Candidate) =>
    item.distance + (direction === null ? 0 : lineAngle(item.angle, direction) * 0.4);
  const street = candidates
    .filter((item) => item.distance <= MAX_STREET_METERS)
    .sort((a, b) => score(a) - score(b))[0];
  if (!street) return null;

  const cross = candidates
    .filter((item) => item !== street && lineAngle(item.angle, street.angle) > 30)
    .sort((a, b) => a.distance - b.distance)[0];
  return { name: street.name, cross: cross?.name ?? null };
}
