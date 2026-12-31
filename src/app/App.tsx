import { HashRouter } from 'react-router';
import { MotionConfig } from 'framer-motion';
import { AppRoutes } from './AppRoutes';
import { OpeningGreeting } from './OpeningGreeting';

export function App() {
  return (
    // Animations are skipped when the system asks for reduced motion.
    <MotionConfig reducedMotion="user">
      <HashRouter>
        <AppRoutes />
        <OpeningGreeting />
      </HashRouter>
    </MotionConfig>
  );
}
