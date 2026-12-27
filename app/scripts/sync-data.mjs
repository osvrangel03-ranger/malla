// Prepara los datos de rutas para la app.
// Uso: node scripts/sync-data.mjs
//
// La fuente de verdad sigue siendo ../data/zona-metropolitana-sur-tamaulipas.
// public/data es generado y no se versiona.

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = path.resolve(APP_DIR, '..', 'data', 'zona-metropolitana-sur-tamaulipas');
const DEST = path.join(APP_DIR, 'public', 'data');

const readJson = async (file) => JSON.parse(await fs.readFile(path.join(SOURCE, file), 'utf8'));
const writeJson = (file, data) => fs.writeFile(path.join(DEST, file), JSON.stringify(data));

await fs.rm(DEST, { recursive: true, force: true });
await fs.mkdir(DEST, { recursive: true });

const index = await readJson('index.json');
await writeJson('index.json', {
  ...index,
  routes: index.routes.map(({ preview, ...route }) => route),
});

// Todos los trazados juntos: el mapa y las recomendaciones usan un solo archivo.
// Un punto en (0, 0) es un hueco de la fuente, no un lugar.
const paths = await Promise.all(
  index.routes.map(async (route) => {
    const detail = await readJson(route.file);
    return { id: route.id, path: detail.path.filter(([lat, lng]) => lat !== 0 && lng !== 0) };
  }),
);
await writeJson('trazados.json', paths);
await writeJson('lugares.json', await readJson('lugares.json'));

const empty = paths.filter((route) => route.path.length < 2).map((route) => route.id);
console.log(`Datos sincronizados: ${index.routes.length} rutas -> public/data`);
if (empty.length) console.log(`Sin recorrido en la fuente: ${empty.join(', ')}`);
