import { motion, type HTMLMotionProps } from 'framer-motion';
import { itemVariants } from './motion';
import { cardBaseClass, cardToneClasses, type CardTone } from './styles';

type Props = HTMLMotionProps<'section'> & {
  /** No inner padding, for cards made of full-width rows. */
  flush?: boolean;
  tone?: CardTone;
  /** Clickable card: rises slightly on hover. */
  interactive?: boolean;
};

/**
 * Card of the design system. It joins the cascade of its page (`Stagger` in the layout), shows a glow
 * that follows the pointer on hover, and rises when `interactive`. In the « Verre » style it is one of the few
 * surfaces that blur their backdrop (`glass-blur`, index.css).
 */
export function Card({ className = '', flush = false, tone = 'default', interactive = false, ...rest }: Props) {
  return (
    <motion.section
      variants={itemVariants}
      className={`${cardBaseClass} ${cardToneClasses[tone]} glass-blur fx-spotlight ${interactive ? 'fx-lift' : ''} ${flush ? 'overflow-hidden' : 'p-5'} ${className}`}
      {...rest}
    />
  );
}
