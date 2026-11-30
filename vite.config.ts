import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

function localDevSyncPlugin(): Plugin {
  const tenantStore = new Map<string, { version: number; payload: string }>();
  let versionCounter = 1;

  return {
    name: 'local-dev-realtime-sync',
    configureServer(server) {
      server.middlewares.use('/__local_sync', (req, res, next) => {
        const url = new URL(req.url || '/', 'http://localhost');
        const org = (url.searchParams.get('org') || 'sdav').toLowerCase();

        if (req.method === 'GET') {
          const since = Number(url.searchParams.get('since') || '0');
          const entry = tenantStore.get(org);
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          if (!entry) {
            res.end(JSON.stringify({ version: 0, payload: null }));
            return;
          }
          if (since >= entry.version) {
            res.end(JSON.stringify({ version: entry.version, unchanged: true }));
            return;
          }
          res.end(`{"version":${entry.version},"payload":${entry.payload}}`);
          return;
        }

        if (req.method === 'POST') {
          const chunks: Uint8Array[] = [];
          req.on('data', (chunk: Uint8Array) => chunks.push(chunk));
          req.on('end', () => {
            try {
              const body = Buffer.concat(chunks).toString('utf8');
              JSON.parse(body);
              const nextVersion = ++versionCounter;
              tenantStore.set(org, { version: nextVersion, payload: body });
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: true, version: nextVersion }));
            } catch {
              res.statusCode = 400;
              res.end(JSON.stringify({ ok: false }));
            }
          });
          return;
        }

        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [
    localDevSyncPlugin(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'SchoolBus Transport Portal',
        short_name: 'BusPortal',
        description: 'Live School Bus Tracking for Admins, Drivers & Parents',
        theme_color: '#FAF8F3',
        background_color: '#FAF8F3',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: '/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: '/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: '/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        navigateFallback: '/index.html',
      },
    }),
  ],
});
