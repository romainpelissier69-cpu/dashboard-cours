import { HashRouter } from 'react-router';
import { MotionConfig } from 'framer-motion';
import { AppRoutes } from './AppRoutes';

export function App() {
  return (
    // Animations are skipped when the system asks for reduced motion.
    <MotionConfig reducedMotion="user">
      <HashRouter>
        <AppRoutes />
      </HashRouter>
    </MotionConfig>
  );
}
