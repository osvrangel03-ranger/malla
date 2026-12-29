import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Workbox escribe el service worker en el directorio temporal del sistema.
// En este equipo ese directorio está restringido, así que usamos uno local.
const appDir = path.dirname(fileURLToPath(import.meta.url));
const tempDir = path.join(appDir, '.tmp');
fs.mkdirSync(tempDir, { recursive: true });
process.env.TEMP = tempDir;
process.env.TMP = tempDir;

/**
 * Lista cerrada de con quién puede hablar la app: aunque alguien lograra meter un script o una
 * dirección ajena, el navegador no lo corre ni le manda la sesión. Solo en la versión compilada.
 */
function contentPolicy(server: string): Plugin {
  const policy = {
    'default-src': "'self'",
    'script-src': "'self'",
    'style-src': "'self' 'unsafe-inline'",
    'img-src': `'self' data: blob: ${server} https://tiles.openfreemap.org`,
    'connect-src': `'self' ${server} https://tiles.openfreemap.org https://osvrangel03-ranger.github.io`,
    'worker-src': "'self' blob:",
    'object-src': "'none'",
    'frame-src': "'none'",
    'base-uri': "'none'",
    'form-action': "'self'",
  };
  return {
    name: 'malla-csp',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: {
          'http-equiv': 'Content-Security-Policy',
          content: Object.entries(policy).map(([key, value]) => `${key} ${value.trim()}`).join('; '),
        },
        injectTo: 'head-prepend',
      },
      { tag: 'meta', attrs: { name: 'referrer', content: 'no-referrer' }, injectTo: 'head-prepend' },
    ],
  };
}

const { version } = JSON.parse(fs.readFileSync(path.join(appDir, 'package.json'), 'utf8'));

export default defineConfig(({ mode }) => ({
  define: { __VERSION__: JSON.stringify(version) },
  plugins: [
    react(),
    contentPolicy(loadEnv(mode, appDir).VITE_SUPABASE_URL ?? ''),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'favicon-32.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Malla',
        short_name: 'Malla',
        description:
          'Lo que pasa cerca de ti en Tampico, Ciudad Madero y Altamira. Prototipo sin anuncios.',
        lang: 'es-MX',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        categories: ['social', 'navigation'],
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,webp,ico,json,webmanifest,woff2}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        // Solo se guarda lo que la persona ya vio: no se descargan zonas por adelantado.
        runtimeCaching: [
          {
            // Las fotos nunca cambian: verlas otra vez no gasta datos ni el límite del servidor.
            urlPattern: /\/storage\/v1\/object\/public\/fotos\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'fotos',
              expiration: { maxEntries: 200, maxAgeSeconds: 30 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: /^https:\/\/tiles\.openfreemap\.org\/planet$/,
            handler: 'NetworkFirst',
            options: { cacheName: 'mapa-indice', networkTimeoutSeconds: 4 },
          },
          {
            urlPattern: /^https:\/\/tiles\.openfreemap\.org\/(planet\/|fonts\/)/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'mapa-calles',
              expiration: { maxEntries: 500, maxAgeSeconds: 30 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
}));
