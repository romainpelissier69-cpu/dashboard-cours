import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

const variants: Record<Variant, string> = {
  primary: 'bg-gradient-brand text-primary-foreground shadow-sm hover:brightness-110',
  secondary: 'border border-border bg-surface-raised text-text hover:border-border-strong/60 hover:bg-surface-sunken',
  danger: 'border border-danger/25 bg-danger-soft text-danger hover:border-danger/50',
  ghost: 'text-muted hover:bg-surface-sunken hover:text-text',
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; /** Pill shape (timer controls). */ round?: boolean };

export function Button({ variant = 'primary', className = '', type = 'button', round = false, ...rest }: Props) {
  return (
    <button
      type={type}
      className={`btn btn-${variant} fx-press inline-flex items-center justify-center gap-1.5 ${round ? 'rounded-full' : 'rounded-control'} whitespace-nowrap px-3.5 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      {...rest}
    />
  );
}
