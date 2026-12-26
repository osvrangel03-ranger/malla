// Copia los datos de rutas al directorio público de la app.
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

await fs.rm(DEST, { recursive: true, force: true });
await fs.mkdir(path.dirname(DEST), { recursive: true });
await fs.cp(SOURCE, DEST, { recursive: true });

const index = JSON.parse(await fs.readFile(path.join(DEST, 'index.json'), 'utf8'));
// Todos los trazados juntos: lo usa “¿Cómo llego?” para comparar las rutas de una vez.
const paths = await Promise.all(
  index.routes.map(async (route) => {
    const detail = JSON.parse(await fs.readFile(path.join(DEST, route.file), 'utf8'));
    return { id: route.id, path: detail.path };
  }),
);
await fs.writeFile(path.join(DEST, 'trazados.json'), JSON.stringify(paths));

console.log(`Datos sincronizados: ${index.routes.length} rutas -> public/data`);
