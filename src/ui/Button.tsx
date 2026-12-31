import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

const variants: Record<Variant, string> = {
  primary: 'bg-gradient-brand text-primary-foreground shadow-sm hover:brightness-110',
  secondary: 'border border-border bg-surface-raised text-text hover:border-border-strong/60 hover:bg-surface-sunken',
  danger: 'border border-danger/25 bg-danger-soft text-danger hover:border-danger/50',
  ghost: 'text-muted hover:bg-surface-sunken hover:text-text',
};

/** Here and not in `className`: against the classes below, those of `className` win or lose by the order of the style sheet. */
const sizes = {
  md: 'px-3.5 text-sm',
  /** Main action of a card or of a full screen. */
  lg: 'px-3.5 text-[1.0625rem]',
  /** The biggest one of the home screen: « Je bosse ». */
  xl: 'px-2 text-[1.25rem]',
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof sizes; /** Pill shape (timer controls). */ round?: boolean };

export function Button({ variant = 'primary', size = 'md', className = '', type = 'button', round = false, ...rest }: Props) {
  return (
    <button
      type={type}
      className={`btn btn-${variant} fx-press inline-flex items-center justify-center gap-1.5 ${round ? 'rounded-full' : 'rounded-control'} whitespace-nowrap py-2 ${sizes[size]} font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      {...rest}
    />
  );
}
