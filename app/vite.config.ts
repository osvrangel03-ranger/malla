import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Workbox escribe el service worker en el directorio temporal del sistema.
// En este equipo ese directorio está restringido, así que usamos uno local.
const appDir = path.dirname(fileURLToPath(import.meta.url));
const tempDir = path.join(appDir, '.tmp');
fs.mkdirSync(tempDir, { recursive: true });
process.env.TEMP = tempDir;
process.env.TMP = tempDir;

export default defineConfig({
  plugins: [
    react(),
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
});
