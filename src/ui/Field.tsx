import type { ReactNode } from 'react';

type Props = { label: string; htmlFor: string; hint?: string; error?: string; children: ReactNode; className?: string };

export function Field({ label, htmlFor, hint, error, children, className = '' }: Props) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && (
        <p className="text-xs text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
