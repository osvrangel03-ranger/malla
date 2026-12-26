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
console.log(`Datos sincronizados: ${index.routes.length} rutas -> public/data`);
