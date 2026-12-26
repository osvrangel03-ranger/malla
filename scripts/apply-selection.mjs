// Aplica la selección editorial de rutas al índice y genera el documento legible.
// Uso: node scripts/apply-selection.mjs
//
// La fuente de la selección es data/zona-metropolitana-sur-tamaulipas/seleccion.json.
// El índice solo guarda el resultado (featured: true/false) para que la app no tenga
// que leer dos archivos. Si cambias la selección, vuelve a correr este script.

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ZONE_DIR = path.join(ROOT, 'data', 'zona-metropolitana-sur-tamaulipas');
const INDEX_FILE = path.join(ZONE_DIR, 'index.json');
const SELECTION_FILE = path.join(ZONE_DIR, 'seleccion.json');
const OUT_DOC = path.join(ROOT, 'docs', 'SELECCION-RUTAS.md');

async function readJson(file) {
  return JSON.parse((await fs.readFile(file, 'utf8')).replace(/^\uFEFF/, ''));
}

function km(meters) {
  return (meters / 1000).toFixed(1);
}

// Vista previa del trazado para las tarjetas de la app. Es geometría derivada:
// no se edita a mano y no sustituye al archivo completo de la ruta.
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

const index = await readJson(INDEX_FILE);
const selection = await readJson(SELECTION_FILE);

if (!Array.isArray(index.routes)) {
  throw new Error('index.json no tiene routes.');
}
if (!Array.isArray(selection.routes) || selection.routes.length === 0) {
  throw new Error('seleccion.json no tiene routes.');
}

const byId = new Map(index.routes.map((route) => [route.id, route]));
const selected = [];
const missing = [];

for (const item of selection.routes) {
  const route = byId.get(item.id);
  if (!route) {
    missing.push(item.id);
    continue;
  }
  selected.push({ route, reason: item.reason ?? '' });
}

if (missing.length) {
  throw new Error(`Rutas de la selección que no existen en el índice:\n- ${missing.join('\n- ')}`);
}

const selectedIds = new Set(selected.map(({ route }) => route.id));
for (const route of index.routes) {
  route.featured = selectedIds.has(route.id);
  const detail = await readJson(path.join(ZONE_DIR, route.file));
  route.preview = samplePath(detail.path);
}

await fs.writeFile(INDEX_FILE, `${JSON.stringify(index, null, 2)}\n`, 'utf8');

const rows = selected.map(({ route, reason }, position) => {
  const refs = route.stopCount > 0 ? String(route.stopCount) : '—';
  return `| ${position + 1} | **${route.shortName}** | ${route.longName} | ${km(route.lengthMeters)} | ${refs} | ${reason} |`;
});

const doc = `# Selección de rutas — primera versión

> Generado por \`node scripts/apply-selection.mjs\` desde
> \`data/zona-metropolitana-sur-tamaulipas/seleccion.json\`. No editar a mano.
>
> La selección es editorial, no una verificación. Ninguna ruta está confirmada en campo
> todavía. Sirve para decidir dónde empezar a levantar referencias de bajada.

## Criterio

${selection.note}

## Rutas elegidas

| # | Ruta | Recorrido | km | Refs. | Por qué |
|---:|---|---|---:|---:|---|
${rows.join('\n')}

## Qué sigue

1. Recorrer estas rutas y marcar referencias reales (esquinas, negocios, bases).
2. Confirmar tarifa, frecuencia y horario con choferes o usuarios.
3. Actualizar el estado de verificación de cada archivo.
4. Si una ruta no resulta útil, cambiarla en \`seleccion.json\` y volver a correr el script.

## Cómo cambiar la selección

1. Edita \`data/zona-metropolitana-sur-tamaulipas/seleccion.json\`.
2. Corre \`node scripts/apply-selection.mjs\`.
3. Corre \`node scripts/build-catalog.mjs\` si quieres actualizar el catálogo.
`;

await fs.writeFile(OUT_DOC, doc, 'utf8');

console.log(`Selección aplicada: ${selected.length} rutas destacadas.`);
console.log(`  índice: ${path.relative(ROOT, INDEX_FILE)}`);
console.log(`  documento: ${path.relative(ROOT, OUT_DOC)}`);
