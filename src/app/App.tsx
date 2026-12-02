import { useEffect } from 'react';
import { HashRouter } from 'react-router';
import { MotionConfig } from 'framer-motion';
import { installLiquidGlass } from '../ui/liquidGlass';
import { installSpotlight } from '../ui/spotlight';
import { AppRoutes } from './AppRoutes';

export function App() {
  // Pointer-following glow of the cards (precise pointers only).
  useEffect(() => installSpotlight(), []);
  // Water ripples and refraction of the « Glace liquide » palettes.
  useEffect(() => installLiquidGlass(), []);

  return (
    // Animations are skipped when the system asks for reduced motion.
    <MotionConfig reducedMotion="user">
      <HashRouter>
        <AppRoutes />
      </HashRouter>
    </MotionConfig>
  );
}
