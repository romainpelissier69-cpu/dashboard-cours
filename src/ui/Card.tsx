import { motion, type HTMLMotionProps } from 'framer-motion';
import { itemVariants } from './motion';
import { cardBaseClass, cardToneClasses, type CardTone } from './styles';

type Props = HTMLMotionProps<'section'> & {
  /** No inner padding, for cards made of full-width rows. */
  flush?: boolean;
  tone?: CardTone;
  /** Clickable card: its border takes the accent color on hover. */
  interactive?: boolean;
};

/** Card of the design system. It joins the cascade of its page (`Stagger` in the layout). */
export function Card({ className = '', flush = false, tone = 'default', interactive = false, ...rest }: Props) {
  return (
    <motion.section
      variants={itemVariants}
      className={`${cardBaseClass} ${cardToneClasses[tone]} ${interactive ? 'fx-lift' : ''} ${flush ? 'overflow-hidden' : 'p-5'} ${className}`}
      {...rest}
    />
  );
}
