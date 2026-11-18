import { motion, type HTMLMotionProps } from 'framer-motion';
import { cardBaseClass, cardToneClasses, type CardTone } from './styles';

type Props = HTMLMotionProps<'section'> & {
  /** No inner padding, for cards made of full-width rows. */
  flush?: boolean;
  tone?: CardTone;
};

/** Rounded card that fades in when it appears (SPEC §8). */
export function Card({ className = '', flush = false, tone = 'default', ...rest }: Props) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className={`${cardBaseClass} ${cardToneClasses[tone]} ${flush ? 'overflow-hidden' : 'p-5'} ${className}`}
      {...rest}
    />
  );
}
