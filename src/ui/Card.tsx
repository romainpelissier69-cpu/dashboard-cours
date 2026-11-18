import type { HTMLAttributes } from 'react';
import { cardClass, cardFlushClass } from './styles';

/** `flush`: no inner padding, for cards made of full-width rows. */
export function Card({ className = '', flush = false, ...rest }: HTMLAttributes<HTMLElement> & { flush?: boolean }) {
  return <section className={`${flush ? cardFlushClass : cardClass} ${className}`} {...rest} />;
}
