import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cardClass } from './styles';

type Props = { icon: LucideIcon; title: string; text?: string; action?: ReactNode };

export function EmptyState({ icon: Icon, title, text, action }: Props) {
  return (
    <div className={`${cardClass} flex flex-col items-center gap-2 py-10 text-center`}>
      <Icon size={32} className="text-primary" aria-hidden="true" />
      <p className="font-semibold">{title}</p>
      {text && <p className="max-w-md text-sm text-muted">{text}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
