import type { Config } from 'tailwindcss';
import plugin from 'tailwindcss/plugin';
import { effects, fonts, fontSizes, hero, hexToChannels, radii, shadows, tailwindColors, themeVariables } from './src/ui/tokens';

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
    // Theme variables generated from tokens.ts (light on :root, dark on [data-theme="dark"]).
    plugin(({ addBase }) => {
      addBase({
        ':root': { ...themeVariables('light'), colorScheme: 'light' },
        '[data-theme="dark"]': { ...themeVariables('dark'), colorScheme: 'dark' },
        // Always-dark island (welcome banner): dark colors in both themes, page effects unchanged.
        '.theme-dark-island': {
          ...themeVariables('dark', false),
          '--gradient-text': effects.dark['gradient-text'],
          '--c-muted': hexToChannels(hero.muted),
          colorScheme: 'dark',
          color: 'rgb(var(--c-text))',
        },
      });
    }),
  ],
} satisfies Config;
