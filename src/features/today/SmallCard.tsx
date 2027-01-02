import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { motion } from 'framer-motion';
import { itemVariants } from '../../ui/motion';
import { cardBaseClass, cardToneClasses } from '../../ui/styles';
import { bodyClass, CardTitle } from './cardParts';

type Props = {
  id: string;
  icon: LucideIcon;
  title: string;
  /** The one value of the card; « — » when there is none. */
  value: ReactNode;
  caption?: string;
  /** Something thin under the value (the bar of the goal). */
  children?: ReactNode;
  /** Makes the whole card a button, with its complete name for a screen reader. */
  onOpen?: () => void;
  openLabel?: string;
};

/** Small card of Aujourd'hui: an icon, a name and one single value. */
export function SmallCard({ id, icon, title, value, caption, children, onOpen, openLabel }: Props) {
  return (
    <motion.section
      variants={itemVariants}
      aria-labelledby={id}
      className={`${cardBaseClass} ${cardToneClasses.default} relative flex min-h-[112px] flex-1 flex-col justify-between gap-2 ${bodyClass} ${onOpen ? 'fx-lift' : ''}`}
    >
      <CardTitle id={id} icon={icon}>
        {title}
      </CardTitle>
      <div>
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="whitespace-nowrap text-title tabular-nums text-brand">{value}</span>
          {caption && <span className="text-caption text-muted">{caption}</span>}
        </p>
        {children}
      </div>
      {onOpen && <button type="button" onClick={onOpen} aria-haspopup="dialog" aria-label={openLabel} className="absolute inset-0 rounded-card" />}
    </motion.section>
  );
}
