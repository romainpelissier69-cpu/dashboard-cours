import type { Config } from 'tailwindcss';
import { colors, fonts, radii, shadows } from './src/ui/tokens';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors,
      borderRadius: radii,
      boxShadow: shadows,
      fontFamily: { sans: [...fonts.sans] },
    },
  },
  plugins: [],
} satisfies Config;
