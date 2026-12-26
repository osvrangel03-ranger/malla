// Genera los PNG del icono a partir de los SVG. Uso: node scripts/generate-icons.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const APP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(APP_DIR, 'public');

async function render(svgFile, size, outFile) {
  const svg = await fs.readFile(path.join(PUBLIC, svgFile));
  await sharp(svg).resize(size, size).png().toFile(path.join(PUBLIC, outFile));
  console.log(`  ${outFile} (${size}x${size})`);
}

console.log('Generando iconos...');
await render('icon.svg', 192, 'icon-192.png');
await render('icon.svg', 512, 'icon-512.png');
await render('icon-maskable.svg', 512, 'maskable-512.png');
await render('icon.svg', 180, 'apple-touch-icon.png');
await render('icon.svg', 32, 'favicon-32.png');
console.log('Listo.');
