import { motion, type HTMLMotionProps } from 'framer-motion';
import { indexedItemVariants, itemVariants, pageVariants } from './motion';

/**
 * Plays its animated children in cascade when it appears (once: not on every data change).
 * Cards and `StaggerItem`s inside it join the cascade automatically.
 */
export function Stagger(props: HTMLMotionProps<'div'>) {
  return <motion.div initial="hidden" animate="show" variants={pageVariants} {...props} />;
}

type ItemProps = HTMLMotionProps<'div'> & {
  /** Position in a long list: gives a capped delay of its own (0.05 s + 0.08 s × index, 0.7 s at most). */
  index?: number;
};

/** One block of a cascade: fades in and rises by 8 px. */
export function StaggerItem({ index, ...rest }: ItemProps) {
  if (index === undefined) return <motion.div variants={itemVariants} {...rest} />;
  return <motion.div variants={indexedItemVariants} custom={index} initial="hidden" animate="show" {...rest} />;
}
