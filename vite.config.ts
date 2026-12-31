import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { VitePWA } from 'vite-plugin-pwa';
import { chromeColors } from './src/ui/tokens';
import { openingBootScript } from './src/lib/openingConfig';
import { DEFAULT_THEME, themeBootScript } from './src/lib/themeConfig';

/** Puts the default `theme-color` and the two scripts run before the first paint (palette, opening of the app) into index.html. */
function themeBoot(): Plugin {
  return {
    name: 'theme-boot',
    transformIndexHtml(html) {
      return html
        .replace('%THEME_COLOR%', chromeColors[DEFAULT_THEME])
        .replace(/<!-- theme-boot:[^>]*-->/, `<script>${themeBootScript()}${openingBootScript()}</script>`);
    },
  };
}

/** Short commit of the build: Vercel gives it, otherwise ask git (empty outside a repository). */
function buildCommit(): string {
  const fromVercel = process.env.VERCEL_GIT_COMMIT_SHA;
  if (fromVercel) return fromVercel.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
}

/** Build moment in Paris time, as "YYYY-MM-DD HH:mm" (no Date is stored, see CLAUDE.md). */
function buildTime(): string {
  const parts = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}`;
}

const packageVersion = (JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }).version;

export default defineConfig({
  // Shown in Paramètres → Version, so Romain can tell which version his phone runs.
  define: {
    __APP_VERSION__: JSON.stringify(packageVersion),
    __APP_COMMIT__: JSON.stringify(buildCommit()),
    __APP_BUILT_AT__: JSON.stringify(buildTime()),
  },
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
        categories: ['education', 'productivity'],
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
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ico,webmanifest,woff2}'],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
