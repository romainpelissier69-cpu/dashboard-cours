import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { itemVariants } from './motion';
import { cardClass } from './styles';

type Props = {
  icon: LucideIcon;
  title: string;
  text?: string;
  action?: ReactNode;
  /** Illustration shown instead of the icon (see illustrations.tsx). */
  art?: ReactNode;
};

export function EmptyState({ icon: Icon, title, text, action, art }: Props) {
  return (
    <motion.div variants={itemVariants} className={`${cardClass} flex flex-col items-center gap-2 py-10 text-center`}>
      {art ?? (
        <span className="mb-1 flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft ring-1 ring-primary/20">
          <Icon size={26} className="text-primary" aria-hidden="true" />
        </span>
      )}
      <p className="text-heading text-brand">{title}</p>
      {text && <p className="max-w-md text-sm text-muted">{text}</p>}
      {action && <div className="mt-3">{action}</div>}
    </motion.div>
  );
}
