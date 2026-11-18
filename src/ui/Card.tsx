import type { HTMLAttributes } from 'react';
import { cardClass } from './styles';

export function Card({ className = '', ...rest }: HTMLAttributes<HTMLElement>) {
  return <section className={`${cardClass} ${className}`} {...rest} />;
}
