// Valida los datos de rutas sin dependencias externas.
// Uso: node scripts/validate.mjs
//
// No es un validador completo de JSON Schema: revisa lo que la app necesita y lo que
// suele romperse al editar a mano. Si algo falla, imprime el archivo y el campo.

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ZONE_DIR = path.join(ROOT, 'data', 'zona-metropolitana-sur-tamaulipas');
const INDEX_FILE = path.join(ZONE_DIR, 'index.json');
const ROUTES_DIR = path.join(ZONE_DIR, 'rutas');

const errors = [];
const warnings = [];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ID_RE = /^[a-z0-9-]+$/;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const TYPES = new Set(['bus', 'gondola', 'cable-tram', 'metro', 'other']);
const DIRECTIONS = new Set(['outbound', 'inbound', 'loop', 'unknown']);
const QUALITY = new Set(['from-source', 'curated', 'missing']);
const STOP_KINDS = new Set(['corner', 'landmark', 'formal', 'terminal']);
const STATUSES = new Set(['unverified', 'partial', 'verified', 'outdated']);

async function readJson(file) {
  const buffer = await fs.readFile(file);
  if (buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    errors.push(`${rel(file)}: tiene BOM. Guardar como UTF-8 sin BOM.`);
  }
  try {
    return JSON.parse(buffer.toString('utf8').replace(/^\uFEFF/, ''));
  } catch (error) {
    errors.push(`${rel(file)}: JSON inválido (${error.message})`);
    return null;
  }
}

function rel(file) {
  return path.relative(ROOT, file);
}

function fail(file, message) {
  errors.push(`${rel(file)}: ${message}`);
}

function warn(file, message) {
  warnings.push(`${rel(file)}: ${message}`);
}

function isNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function isDate(value) {
  return typeof value === 'string' && DATE_RE.test(value);
}

function checkStop(file, stop, index) {
  const where = `stops[${index}]`;
  if (!stop || typeof stop !== 'object') {
    fail(file, `${where} no es un objeto.`);
    return;
  }
  if (typeof stop.name !== 'string' || !stop.name.trim()) {
    fail(file, `${where}.name vacío.`);
  }
  if (stop.kind !== undefined && !STOP_KINDS.has(stop.kind)) {
    fail(file, `${where}.kind inválido: ${JSON.stringify(stop.kind)}.`);
  }
  if (!isNumber(stop.lat) || stop.lat < -90 || stop.lat > 90) {
    fail(file, `${where}.lat inválida.`);
  }
  if (!isNumber(stop.lng) || stop.lng < -180 || stop.lng > 180) {
    fail(file, `${where}.lng inválida.`);
  }
}

function checkRoute(file, route) {
  const required = [
    'id',
    'sourceId',
    'shortName',
    'longName',
    'sourceSlug',
    'type',
    'zone',
    'direction',
    'path',
    'bounds',
    'lengthMeters',
    'stops',
    'trips',
    'dataQuality',
    'source',
    'verification',
    'updatedAt',
  ];
  for (const key of required) {
    if (!(key in route)) fail(file, `falta el campo "${key}".`);
  }

  if (typeof route.id !== 'string' || !ID_RE.test(route.id)) {
    fail(file, 'id inválido (solo minúsculas, números y guiones).');
  }
  if (route.id !== path.basename(file, '.json')) {
    fail(file, `id "${route.id}" no coincide con el nombre del archivo.`);
  }
  if (typeof route.sourceId !== 'string' || !route.sourceId) {
    fail(file, 'sourceId vacío.');
  }
  if (typeof route.shortName !== 'string' || !route.shortName.trim()) {
    fail(file, 'shortName vacío.');
  }
  if (typeof route.longName !== 'string' || !route.longName.trim()) {
    fail(file, 'longName vacío.');
  }
  if (typeof route.sourceSlug !== 'string' || !route.sourceSlug) {
    fail(file, 'sourceSlug vacío.');
  }
  if (!TYPES.has(route.type)) {
    fail(file, `type inválido: ${JSON.stringify(route.type)}.`);
  }
  if (route.color !== null && !COLOR_RE.test(String(route.color))) {
    fail(file, `color inválido: ${JSON.stringify(route.color)}.`);
  }
  if (route.fare !== null && (!isNumber(route.fare) || route.fare < 0)) {
    fail(file, `fare inválido: ${JSON.stringify(route.fare)}.`);
  }
  if (route.operator !== null && typeof route.operator !== 'string') {
    fail(file, 'operator debe ser texto o null.');
  }
  if (route.schedule !== null && typeof route.schedule !== 'string') {
    fail(file, 'schedule debe ser texto o null.');
  }
  if (route.frequency !== null && typeof route.frequency !== 'string') {
    fail(file, 'frequency debe ser texto o null.');
  }
  if (
    route.boardingNotes !== undefined &&
    route.boardingNotes !== null &&
    typeof route.boardingNotes !== 'string'
  ) {
    fail(file, 'boardingNotes debe ser texto o null.');
  }
  if (!DIRECTIONS.has(route.direction)) {
    fail(file, `direction inválido: ${JSON.stringify(route.direction)}.`);
  }
  if (!isDate(route.updatedAt)) {
    fail(file, `updatedAt inválido: ${JSON.stringify(route.updatedAt)}.`);
  }

  if (!Array.isArray(route.path) || route.path.length < 2) {
    fail(file, 'path debe tener al menos 2 puntos.');
  } else {
    route.path.forEach((point, index) => {
      if (!Array.isArray(point) || point.length !== 2) {
        fail(file, `path[${index}] debe ser [lat, lng].`);
        return;
      }
      const [lat, lng] = point;
      if (!isNumber(lat) || lat < -90 || lat > 90) {
        fail(file, `path[${index}] lat inválida.`);
      }
      if (!isNumber(lng) || lng < -180 || lng > 180) {
        fail(file, `path[${index}] lng inválida.`);
      }
    });
  }

  if (!Array.isArray(route.bounds) || route.bounds.length !== 4 || !route.bounds.every(isNumber)) {
    fail(file, 'bounds debe ser [latMin, lngMin, latMax, lngMax].');
  }

  if (!Array.isArray(route.stops)) {
    fail(file, 'stops debe ser un arreglo.');
  } else {
    route.stops.forEach((stop, index) => checkStop(file, stop, index));
  }

  if (!Array.isArray(route.trips)) {
    fail(file, 'trips debe ser un arreglo.');
  } else {
    route.trips.forEach((trip, index) => {
      if (!trip || typeof trip !== 'object') {
        fail(file, `trips[${index}] no es un objeto.`);
        return;
      }
      if (typeof trip.headsign !== 'string') {
        fail(file, `trips[${index}].headsign debe ser texto.`);
      }
      if (!Array.isArray(trip.stops)) {
        fail(file, `trips[${index}].stops debe ser un arreglo.`);
      } else {
        trip.stops.forEach((stop, stopIndex) =>
          checkStop(file, stop, stopIndex),
        );
      }
    });
  }

  if (!route.dataQuality || typeof route.dataQuality !== 'object') {
    fail(file, 'dataQuality ausente.');
  } else {
    for (const key of ['geometry', 'stops', 'schedule', 'fare']) {
      if (!QUALITY.has(route.dataQuality[key])) {
        fail(file, `dataQuality.${key} inválido.`);
      }
    }
  }

  if (!route.source || typeof route.source !== 'object') {
    fail(file, 'source ausente.');
  } else {
    if (route.source.name !== 'Rutadirecta') {
      warn(file, `source.name es ${JSON.stringify(route.source.name)}.`);
    }
    if (!isDate(route.source.retrievedAt)) {
      fail(file, 'source.retrievedAt inválido.');
    }
  }

  if (!route.verification || typeof route.verification !== 'object') {
    fail(file, 'verification ausente.');
  } else {
    if (!STATUSES.has(route.verification.status)) {
      fail(file, `verification.status inválido: ${JSON.stringify(route.verification.status)}.`);
    }
    if (route.verification.date !== null && !isDate(route.verification.date)) {
      fail(file, 'verification.date inválido.');
    }
    if (route.verification.by !== null && typeof route.verification.by !== 'string') {
      fail(file, 'verification.by debe ser texto o null.');
    }
    if (route.verification.notes !== null && typeof route.verification.notes !== 'string') {
      fail(file, 'verification.notes debe ser texto o null.');
    }
  }

  if (route.notice !== undefined) {
    const { text, date, url } = route.notice ?? {};
    if (typeof text !== 'string' || !text.trim()) fail(file, 'notice.text vacío.');
    if (!isDate(date)) fail(file, 'notice.date inválido.');
    if (typeof url !== 'string' || !url.startsWith('https://')) fail(file, 'notice.url inválida.');
  }

  if (route.stops.length === 0) {
    // Se resume al final para no imprimir 140 líneas.
  }
}

async function main() {
  const index = await readJson(INDEX_FILE);
  if (!index) {
    console.error('No se pudo leer el índice.');
    process.exit(1);
  }

  if (!index.zone?.id || !Array.isArray(index.zone?.cities)) {
    fail(INDEX_FILE, 'zone incompleto.');
  }
  if (!isDate(index.updatedAt)) {
    fail(INDEX_FILE, 'updatedAt inválido.');
  }
  if (!Array.isArray(index.routes)) {
    fail(INDEX_FILE, 'routes debe ser un arreglo.');
  }

  const ids = new Set();
  const sourceIds = new Set();
  const sourceSlugs = new Set();
  let withStops = 0;
  let withSchedule = 0;
  let withFare = 0;
  let withoutStops = 0;
  let totalPathPoints = 0;

  for (const entry of index.routes ?? []) {
    if (!entry?.id) {
      fail(INDEX_FILE, 'hay una entrada sin id.');
      continue;
    }
    if (ids.has(entry.id)) fail(INDEX_FILE, `id duplicado: ${entry.id}.`);
    ids.add(entry.id);
    if (sourceIds.has(entry.sourceId)) fail(INDEX_FILE, `sourceId duplicado: ${entry.sourceId}.`);
    sourceIds.add(entry.sourceId);
    if (sourceSlugs.has(entry.sourceSlug)) fail(INDEX_FILE, `sourceSlug duplicado: ${entry.sourceSlug}.`);
    sourceSlugs.add(entry.sourceSlug);

    if (typeof entry.file !== 'string') {
      fail(INDEX_FILE, `${entry.id}: falta file.`);
      continue;
    }
    const routeFile = path.join(ZONE_DIR, entry.file);
    const route = await readJson(routeFile);
    if (!route) continue;

    checkRoute(routeFile, route);

    if (entry.id !== route.id) fail(INDEX_FILE, `${entry.id}: id no coincide con el archivo.`);
    if (entry.shortName !== route.shortName) fail(INDEX_FILE, `${entry.id}: shortName no coincide.`);
    if (entry.longName !== route.longName) fail(INDEX_FILE, `${entry.id}: longName no coincide.`);
    if (entry.stopCount !== route.stops.length) fail(INDEX_FILE, `${entry.id}: stopCount no coincide.`);
    if (entry.pathPoints !== route.path.length) fail(INDEX_FILE, `${entry.id}: pathPoints no coincide.`);
    if (JSON.stringify(entry.notice) !== JSON.stringify(route.notice)) fail(INDEX_FILE, `${entry.id}: notice no coincide.`);
    if (entry.verification !== route.verification.status) fail(INDEX_FILE, `${entry.id}: verification no coincide.`);
    if (entry.lengthMeters !== route.lengthMeters) fail(INDEX_FILE, `${entry.id}: lengthMeters no coincide.`);
    if (entry.preview !== undefined) {
      if (!Array.isArray(entry.preview) || entry.preview.length < 2) {
        fail(INDEX_FILE, `${entry.id}: preview debe tener al menos 2 puntos.`);
      } else {
        entry.preview.forEach((point, index) => {
          if (
            !Array.isArray(point) ||
            point.length !== 2 ||
            !isNumber(point[0]) ||
            !isNumber(point[1])
          ) {
            fail(INDEX_FILE, `${entry.id}: preview[${index}] debe ser [lat, lng].`);
          }
        });
      }
    }

    if (route.stops.length) withStops += 1;
    else withoutStops += 1;
    if (route.schedule) withSchedule += 1;
    if (route.fare !== null) withFare += 1;
    totalPathPoints += route.path.length;
  }

  const files = (await fs.readdir(ROUTES_DIR)).filter((name) => name.endsWith('.json'));
  for (const file of files) {
    const id = path.basename(file, '.json');
    if (!ids.has(id)) warnings.push(`rutas/${file}: archivo sin entrada en el índice.`);
  }
  if (files.length !== ids.size) {
    warnings.push(`Hay ${files.length} archivos y ${ids.size} entradas en el índice.`);
  }

  if (index.stats) {
    if (index.stats.routes !== ids.size) fail(INDEX_FILE, 'stats.routes no coincide.');
    if (index.stats.withStops !== withStops) fail(INDEX_FILE, 'stats.withStops no coincide.');
    if (index.stats.withSchedule !== withSchedule) fail(INDEX_FILE, 'stats.withSchedule no coincide.');
    if (index.stats.withFare !== withFare) fail(INDEX_FILE, 'stats.withFare no coincide.');
    if (index.stats.totalPathPoints !== totalPathPoints) fail(INDEX_FILE, 'stats.totalPathPoints no coincide.');
  }

  if (withoutStops > 0) {
    warnings.push(
      `${withoutStops} rutas sin referencias de bajada: la fuente solo trae geometría. Llenar a mano las principales.`,
    );
  }

  if (warnings.length) {
    console.log(`\nAvisos (${warnings.length}):`);
    warnings.slice(0, 20).forEach((message) => console.log(`  - ${message}`));
    if (warnings.length > 20) console.log(`  ... y ${warnings.length - 20} más.`);
  }

  if (errors.length) {
    console.error(`\nErrores (${errors.length}):`);
    errors.slice(0, 50).forEach((message) => console.error(`  - ${message}`));
    if (errors.length > 50) console.error(`  ... y ${errors.length - 50} más.`);
    process.exit(1);
  }

  console.log(`\nOK: ${ids.size} rutas, ${totalPathPoints} puntos, ${withStops} con referencias, ${withFare} con tarifa.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
