/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Relative base so the build works from any folder (GitHub Pages, Netlify, a subpath).
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Tally: food and macro tracker',
        short_name: 'Tally',
        description: 'Free calorie and macro tracker with Australian food data.',
        theme_color: '#1d5c4d',
        background_color: '#f6f2ea',
        display: 'standalone',
        start_url: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,json}'],
        // The label reader (about 14 MB) and the meal scan model (about 11 MB) download the first
        // time they're used, not at install.
        globIgnores: ['ocr/**', 'models/**'],
        runtimeCaching: [
          {
            urlPattern: /\/ocr\/[^/]+$/,
            handler: 'CacheFirst',
            options: { cacheName: 'ocr-engine', expiration: { maxEntries: 10 } },
          },
          {
            urlPattern: /\/models\/food\/[^/]+$/,
            handler: 'CacheFirst',
            options: { cacheName: 'food-model', expiration: { maxEntries: 5 } },
          },
        ],
        // Product lookups are deliberately not cached here: the browser cache isn't encrypted, and
        // foods you log are already kept in the encrypted vault.
      },
    }),
  ],
  worker: { format: 'es' },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
