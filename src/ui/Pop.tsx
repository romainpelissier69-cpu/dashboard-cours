import { motion, type HTMLMotionProps } from 'framer-motion';

/** Text that "pops" in (scale and fade), again whenever its `popKey` changes: countdowns. */
export function Pop({ popKey, ...rest }: HTMLMotionProps<'span'> & { popKey?: string | number }) {
  return (
    <motion.span
      key={popKey}
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 18, delay: 0.1 }}
      style={{ display: 'inline-block' }}
      {...rest}
    />
  );
}
