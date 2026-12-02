import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';
import { fonts, fontSizes, hexToChannels, islands, PALETTE_IDS, paletteMeta, paperStyle, radii, shadows, styleVariables, tailwindColors, themeVariables, type ThemeName } from './src/ui/tokens';

/** Always-dark island (welcome banner): dark colors of the palette (or of its dark sister), page effects unchanged. */
function islandVariables(theme: ThemeName) {
  const island = islands[theme];
  const vars: Record<string, string> = {};
  for (const [name, hex] of Object.entries(island.colors)) vars[`--c-${name}`] = hexToChannels(hex);
  return { ...vars, '--gradient-text': island.gradientText, '--c-muted': hexToChannels(island.muted) };
}

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // `hover:` only applies on devices with a precise pointer: nothing stays "stuck" after a tap.
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      colors: tailwindColors,
      borderRadius: radii,
      boxShadow: shadows,
      fontFamily: { sans: [...fonts.sans] },
      fontSize: fontSizes,
      backgroundImage: {
        'gradient-brand': 'var(--gradient-brand)',
        'gradient-text': 'var(--gradient-text)',
        'gradient-hero': 'var(--gradient-hero)',
      },
      transitionTimingFunction: { out: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    },
  },
  plugins: [
    // Palette variables generated from tokens.ts: Indigo clair on :root, then one block per palette.
    plugin(({ addBase }) => {
      const blocks: Record<string, Record<string, string>> = {
        ':root': { ...themeVariables('light'), ...styleVariables('light'), '--paper-texture': paperStyle.texture, '--paper-shadow': paperStyle.shadow, colorScheme: 'light' },
        '.theme-dark-island': { ...islandVariables('light'), colorScheme: 'dark', color: 'rgb(var(--c-text))' },
      };
      for (const id of PALETTE_IDS) {
        if (id === 'light') continue;
        blocks[`[data-theme="${id}"]`] = { ...themeVariables(id), ...styleVariables(id), colorScheme: paletteMeta[id].scheme };
        // Indigo's banner is the base rule above, with the same values.
        if (id !== 'dark') blocks[`[data-theme="${id}"] .theme-dark-island`] = islandVariables(id);
      }
      addBase(blocks);
    }),
  ],
} satisfies Config;
