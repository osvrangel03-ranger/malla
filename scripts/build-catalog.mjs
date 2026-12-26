// Genera data/RUTAS.md a partir del índice. Es una vista legible, no la fuente de verdad.
// Uso: node scripts/build-catalog.mjs

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'data');
const ZONE_DIR = path.join(DATA_DIR, 'zona-metropolitana-sur-tamaulipas');
const INDEX_FILE = path.join(ZONE_DIR, 'index.json');
const OUT_FILE = path.join(DATA_DIR, 'RUTAS.md');

const index = JSON.parse((await fs.readFile(INDEX_FILE, 'utf8')).replace(/^\uFEFF/, ''));

const statusLabel = {
  unverified: 'Sin verificar',
  partial: 'Parcial',
  verified: 'Verificada',
  outdated: 'Desactualizada',
};

const rows = index.routes.map((route) => {
  const km = (route.lengthMeters / 1000).toFixed(1);
  const stops = route.stopCount > 0 ? String(route.stopCount) : '—';
  return `| ${route.shortName} | ${route.featured ? '★' : '—'} | ${route.longName} | \`${route.id}\` | ${route.pathPoints} | ${km} | ${stops} | ${statusLabel[route.verification] ?? route.verification} |`;
});

const content = `# Catálogo de rutas — ZMST

> Vista generada desde \`data/zona-metropolitana-sur-tamaulipas/index.json\`.
> No editar a mano: corre \`node scripts/build-catalog.mjs\`.
> La fuente de verdad es el JSON de cada ruta.

- **Zona:** ${index.zone.name}
- **Ciudades:** ${index.zone.cities.join(', ')}
- **Rutas:** ${index.stats.routes}
- **Puntos de geometría:** ${index.stats.totalPathPoints.toLocaleString('es-MX')}
- **Con referencias:** ${index.stats.withStops}
- **Con tarifa:** ${index.stats.withFare}
- **Actualizado:** ${index.updatedAt}

> La fuente (Rutadirecta) solo publica la geometría de Tampico. En Tampico y Madero no
> hay paradas formales: los puntos de referencia (esquinas, negocios) se levantan a mano.
> Ver \`data/README.md\`.

| # | Dest. | Recorrido | ID | Puntos | km | Refs. | Verificación |
|---|---|---|:---:|---|---:|---:|---:|---|
${rows.join('\n')}
`;

await fs.writeFile(OUT_FILE, content, 'utf8');
console.log(`Listo: ${path.relative(ROOT, OUT_FILE)} (${rows.length} rutas)`);
