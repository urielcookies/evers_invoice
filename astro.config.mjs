// @ts-check
import { defineConfig } from 'astro/config';

import react from '@astrojs/react';
import { AstroPWAIntegration } from '@vite-pwa/astro';

// https://astro.build/config
export default defineConfig({
  site: 'https://invoices.everscode.com',
  integrations: [
    react(),
    AstroPWAIntegration({
      registerType: 'autoUpdate',
      // Registered in Layout.astro; Astro pages aren't processed like a single index.html
      injectRegister: false,
      // The PDF tools are large but must work offline too
      maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      experimental: { directoryAndTrailingSlashHandler: true },
      // Manifest icons are cached automatically; the iPhone icon isn't in the manifest
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        name: 'EversInvoice',
        short_name: 'EversInvoice',
        description: 'Create professional PDF invoices. Works offline, in English or Spanish.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#131416',
        theme_color: '#b4532a',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      generateSW: {
        globPatterns: ['**/*.{html,js,mjs,css,svg,ico}'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
});
