import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages sirve la app en https://<usuario>.github.io/the-real-dinner/
// Usa VITE_BASE=/ para servirla en la raíz de un dominio.
const BASE = process.env.VITE_BASE ?? '/the-real-dinner/';

export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: BASE,
        name: '¿Dónde cenamos?',
        short_name: 'Dónde cenamos',
        description: 'Decidid dónde cenar en Zaragoza a base de ruletas, dedos, swipes y duelos.',
        lang: 'es',
        dir: 'ltr',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0b0b0c',
        theme_color: '#0b0b0c',
        categories: ['food', 'lifestyle', 'entertainment'],
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Planes', url: `${BASE}planes`, icons: [{ src: 'pwa-192.png', sizes: '192x192' }] },
          { name: 'Ruleta', url: `${BASE}decidir/ruleta`, icons: [{ src: 'pwa-192.png', sizes: '192x192' }] },
          { name: 'Selector de dedos', url: `${BASE}decidir/dedos`, icons: [{ src: 'pwa-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,jpeg,webp,woff2,webmanifest}'],
        // Fotos de restaurantes de hasta 3 MB incluidas en client/public/restaurants/.
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: `${BASE}index.html`,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Comentarios de Supabase: red primero; sin conexión se ven los últimos descargados.
            // Las escrituras (POST) nunca se cachean ni se encolan.
            urlPattern: ({ url, request }) => url.hostname.endsWith('.supabase.co') && url.pathname.startsWith('/rest/') && request.method === 'GET',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'supabase-notes',
              networkTimeoutSeconds: 6,
              expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Las teselas de OpenStreetMap no se guardan aquí: su política pide respetar su caché HTTP.
            urlPattern: ({ request, url }) => request.destination === 'image' && url.origin !== self.location.origin && !url.hostname.endsWith('.supabase.co') && !url.hostname.endsWith('openstreetmap.org'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'images',
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 800,
  },
});
