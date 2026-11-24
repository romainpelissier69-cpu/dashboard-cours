import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { chromeColors } from './src/ui/tokens';
import { DEFAULT_THEME, themeBootScript } from './src/lib/themeConfig';

/** Puts the default `theme-color` and the anti-flash theme script (src/lib/theme.ts) into index.html. */
function themeBoot(): Plugin {
  return {
    name: 'theme-boot',
    transformIndexHtml(html) {
      return html
        .replace('%THEME_COLOR%', chromeColors[DEFAULT_THEME])
        .replace(/<!-- theme-boot:[^>]*-->/, `<script>${themeBootScript()}</script>`);
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    themeBoot(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Dashboard Cours',
        short_name: 'Cours',
        description: 'Organisation des cours : matières, fiches, échéances et planning de révision.',
        lang: 'fr',
        dir: 'ltr',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: chromeColors[DEFAULT_THEME],
        theme_color: chromeColors[DEFAULT_THEME],
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // woff2: the self-hosted font must work offline.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2}'],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
