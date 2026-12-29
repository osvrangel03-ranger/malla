// Trae las rutas de Rutadirecta y las normaliza a JSON editable.
// Uso: node scripts/fetch-rutadirecta.mjs
//
// No usa dependencias externas. Node 18+.
// La fuente solo publica la geometría de las rutas de Tampico; no incluye
// referencias de bajada, horarios ni tarifas. El script deja esos campos vacíos y
// marcados como "unverified" para que se llenen a mano.

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'data', 'zona-metropolitana-sur-tamaulipas');
const ROUTES_DIR = path.join(OUT_DIR, 'rutas');
const API_URL = 'https://api.buz.yt/graphql/';
const CITY_SLUG = 'tampico.tamaulipas';
const ZONE_ID = 'zona-metropolitana-sur-tamaulipas';
const TODAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Monterrey',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date());
const BATCH_SIZE = 10;

const CITY_QUERY = `
  query getCityBySlug($slug: String) {
    city(slug: $slug) {
      name
      lat
      lng
      slug
      state { iso2 name }
      entity { id }
      routes(isActive: true) {
        id
        shortName
        longName
        slug
        color
        type
      }
    }
  }
`;

const ROUTES_QUERY = `
  query getRoutesById($id: [ID!]) {
    routes(id: $id) {
      id
      encodedLine
      shortName
      longName
      slug
      type
      color
      trips {
        headsign
        stops { name lat lng }
      }
    }
  }
`;

async function gql(query, variables) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
  const json = await res.json();
  if (json.errors?.length) throw new Error(json.errors.map((e) => e.message).join('; '));
  return json.data;
}

function decodePolyline(encoded) {
  if (!encoded) return [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  const points = [];
  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    result = 0;
    shift = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lng += result & 1 ? ~(result >> 1) : result >> 1;

    points.push([round5(lat / 1e5), round5(lng / 1e5)]);
  }
  return points;
}

function round5(n) {
  return Math.round(n * 1e5) / 1e5;
}

function haversine(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function pathLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += haversine(points[i - 1], points[i]);
  return Math.round(total);
}

function bounds(points) {
  if (!points.length) return null;
  const lats = points.map((p) => p[0]);
  const lngs = points.map((p) => p[1]);
  return [Math.min(...lats), Math.min(...lngs), Math.max(...lats), Math.max(...lngs)];
}

function cleanSlug(sourceSlug, sourceId) {
  const base = String(sourceSlug ?? '')
    .replace(/\.[a-zA-Z0-9]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `ruta-${sourceId}`;
}

function cleanName(value, fallback) {
  const text = String(value ?? '').trim();
  return text || fallback;
}

function typeSlug(value) {
  return String(value ?? 'bus')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function uniqueStops(trips) {
  const seen = new Set();
  const stops = [];
  for (const trip of trips) {
    for (const stop of trip.stops ?? []) {
      const key = `${stop.name}|${round5(stop.lat)}|${round5(stop.lng)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      stops.push({ name: stop.name, lat: round5(stop.lat), lng: round5(stop.lng) });
    }
  }
  return stops;
}

function normalizeRoute(raw, fileSlug) {
  const trips = (raw.trips ?? []).map((trip) => ({
    headsign: trip.headsign ?? '',
    stops: (trip.stops ?? []).map((stop) => ({
      name: stop.name,
      lat: round5(stop.lat),
      lng: round5(stop.lng),
    })),
  }));
  const stops = uniqueStops(trips);
  const pathPoints = decodePolyline(raw.encodedLine);
  const shortName = cleanName(raw.shortName, 'Ruta');
  const longName = cleanName(raw.longName, `Ruta ${shortName}`);

  return {
    $schema: '../../schema/route.schema.json',
    id: fileSlug,
    sourceId: String(raw.id),
    shortName,
    longName,
    sourceSlug: raw.slug,
    type: typeSlug(raw.type),
    color: raw.color ?? null,
    operator: null,
    fare: null,
    schedule: null,
    frequency: null,
    zone: ZONE_ID,
    direction: 'unknown',
    path: pathPoints,
    bounds: bounds(pathPoints),
    lengthMeters: pathLength(pathPoints),
    stops,
    boardingNotes: null,
    trips,
    dataQuality: {
      geometry: pathPoints.length ? 'from-source' : 'missing',
      stops: stops.length ? 'from-source' : 'missing',
      schedule: 'missing',
      fare: 'missing',
    },
    source: {
      name: 'Rutadirecta',
      url: `https://rutadirecta.com/city/${CITY_SLUG}/route/${raw.slug}`,
      retrievedAt: TODAY,
      note: 'Datos de referencia. Verificar con el operador antes de publicar.',
    },
    verification: {
      status: 'unverified',
      date: null,
      by: null,
      notes: stops.length
        ? 'Puntos de referencia tomados de la fuente; falta verificar horarios y tarifas.'
        : 'La fuente no incluye referencias de bajada ni horarios para Tampico; solo la geometría.',
    },
    updatedAt: TODAY,
  };
}

function samplePath(points, count = 28) {
  if (!Array.isArray(points) || points.length === 0) return [];
  if (points.length <= count) {
    return points.map(([lat, lng]) => [lat, lng]);
  }
  const sampled = [];
  for (let index = 0; index < count; index += 1) {
    const source = Math.round((index * (points.length - 1)) / (count - 1));
    const [lat, lng] = points[source];
    sampled.push([Number(lat.toFixed(5)), Number(lng.toFixed(5))]);
  }
  return sampled;
}

function indexEntry(route, file, featured = false) {
  return {
    id: route.id,
    sourceId: route.sourceId,
    shortName: route.shortName,
    longName: route.longName,
    sourceSlug: route.sourceSlug,
    type: route.type,
    color: route.color,
    file,
    pathPoints: route.path.length,
    stopCount: route.stops.length,
    lengthMeters: route.lengthMeters,
    verification: route.verification.status,
    dataQuality: route.dataQuality,
    featured,
    ...(route.notice ? { notice: route.notice } : {}),
    preview: samplePath(route.path),
  };
}

function mergeCurated(next, previous) {
  if (!previous) return next;
  const merged = { ...next };

  for (const key of ['color', 'operator', 'fare', 'schedule', 'frequency', 'boardingNotes', 'notes', 'notice']) {
    if (previous[key] !== undefined && previous[key] !== null && previous[key] !== '') {
      merged[key] = previous[key];
    }
  }

  if (Array.isArray(previous.stops) && previous.stops.length) {
    merged.stops = previous.stops;
  }
  if (Array.isArray(previous.trips) && previous.trips.length) {
    merged.trips = previous.trips;
  }

  // Un trazo corregido a mano no se pierde al volver a traer la fuente.
  const curatedPath = previous.dataQuality?.geometry === 'curated';
  if (curatedPath) {
    merged.path = previous.path;
    merged.bounds = previous.bounds;
    merged.lengthMeters = previous.lengthMeters;
  }

  if (previous.verification?.date) {
    merged.verification = previous.verification;
  }

  merged.dataQuality = {
    geometry: curatedPath ? 'curated' : merged.path.length ? 'from-source' : 'missing',
    stops: merged.stops.length
      ? next.stops.length
        ? 'from-source'
        : 'curated'
      : 'missing',
    schedule: merged.schedule ? 'curated' : 'missing',
    fare: merged.fare !== null ? 'curated' : 'missing',
  };

  return merged;
}

async function readJson(file) {
  try {
    return JSON.parse((await fs.readFile(file, 'utf8')).replace(/^\uFEFF/, ''));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function routeSortKey(route) {
  const match = String(route.shortName ?? '').trim().match(/^(\d+)(.*)$/);
  if (match) return [Number(match[1]), match[2].trim()];
  return [9999, String(route.shortName ?? '')];
}

async function main() {
  console.log(`Consultando ${CITY_SLUG}...`);
  const cityData = await gql(CITY_QUERY, { slug: CITY_SLUG });
  const city = cityData.city;
  if (!city) throw new Error('La ciudad no existe en la fuente.');

  const sourceRoutes = [...city.routes].sort((a, b) => {
    const [aNum, aSuffix] = routeSortKey(a);
    const [bNum, bSuffix] = routeSortKey(b);
    return aNum - bNum || aSuffix.localeCompare(bSuffix, 'es');
  });
  console.log(`Rutas en la fuente: ${sourceRoutes.length}`);

  const rawById = new Map();
  for (let i = 0; i < sourceRoutes.length; i += BATCH_SIZE) {
    const batch = sourceRoutes.slice(i, i + BATCH_SIZE);
    const data = await gql(ROUTES_QUERY, { id: batch.map((r) => r.id) });
    for (const route of data.routes) rawById.set(String(route.id), route);
    console.log(`  ${Math.min(i + batch.length, sourceRoutes.length)}/${sourceRoutes.length}`);
    await new Promise((resolve) => setTimeout(resolve, 150));
  }

  await fs.mkdir(ROUTES_DIR, { recursive: true });

  const usedSlugs = new Map();
  const normalized = [];
  for (const sourceRoute of sourceRoutes) {
    const raw = rawById.get(String(sourceRoute.id));
    if (!raw) {
      console.warn(`  Aviso: la ruta ${sourceRoute.id} no vino en el detalle.`);
      continue;
    }
    let fileSlug = cleanSlug(raw.slug, raw.id);
    if (usedSlugs.has(fileSlug)) {
      fileSlug = `${fileSlug}-${raw.id}`;
    }
    usedSlugs.set(fileSlug, true);
    const next = normalizeRoute(raw, fileSlug);
    const previous = await readJson(path.join(ROUTES_DIR, `${fileSlug}.json`));
    normalized.push(mergeCurated(next, previous));
  }

  for (const route of normalized) {
    const file = path.join(ROUTES_DIR, `${route.id}.json`);
    await fs.writeFile(file, `${JSON.stringify(route, null, 2)}\n`, 'utf8');
  }

  const previousIndex = await readJson(path.join(OUT_DIR, 'index.json'));
  const featuredIds = new Set(
    (previousIndex?.routes ?? []).filter((route) => route.featured).map((route) => route.id),
  );

  const index = {
    $schema: '../schema/index.schema.json',
    zone: {
      id: ZONE_ID,
      name: 'Zona Metropolitana del Sur de Tamaulipas',
      cities: ['Tampico', 'Ciudad Madero', 'Altamira'],
      center: [round5(city.lat), round5(city.lng)],
    },
    source: {
      name: 'Rutadirecta',
      url: `https://rutadirecta.com/city/${CITY_SLUG}`,
      citySlug: CITY_SLUG,
      retrievedAt: TODAY,
      note: 'Datos de referencia. Verificar con el operador antes de publicar.',
    },
    updatedAt: TODAY,
    stats: {
      routes: normalized.length,
      withStops: normalized.filter((r) => r.stops.length > 0).length,
      withSchedule: normalized.filter((r) => r.schedule).length,
      withFare: normalized.filter((r) => r.fare !== null).length,
      totalPathPoints: normalized.reduce((sum, r) => sum + r.path.length, 0),
    },
    routes: normalized.map((route) =>
      indexEntry(route, `rutas/${route.id}.json`, featuredIds.has(route.id)),
    ),
  };

  await fs.writeFile(
    path.join(OUT_DIR, 'index.json'),
    `${JSON.stringify(index, null, 2)}\n`,
    'utf8',
  );

  console.log(`Listo: ${normalized.length} rutas en data/${path.basename(OUT_DIR)}`);
  console.log(`  con referencias: ${index.stats.withStops}`);
  console.log(`  puntos de geometría: ${index.stats.totalPathPoints}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
