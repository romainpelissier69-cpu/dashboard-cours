import { Link } from 'react-router';
import { CloudAlert, CloudCheck, CloudOff, CloudSync } from 'lucide-react';
import { indicatorView } from './syncStatusText';
import { useSyncView } from './autoSync';

const toneClasses = {
  success: 'text-success',
  muted: 'text-muted',
  primary: 'text-primary',
  warning: 'border-warning/30 bg-warning-soft text-warning',
} as const;

/** Small state of the synchronisation, outside Paramètres (hidden while this browser is not linked). */
export function SyncIndicator({ className = '', compact = false }: { className?: string; /** Phone header: the icon alone, except when something is to be looked at. */ compact?: boolean }) {
  const view = useSyncView();
  const shown = indicatorView(view);
  if (!shown) return null;
  const Icon =
    shown.spinning ? CloudSync : shown.tone === 'success' ? CloudCheck : shown.tone === 'warning' ? CloudAlert : CloudOff;
  return (
    <Link
      to="/synchro"
      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-transparent px-3 text-caption font-semibold hover:bg-surface-sunken ${toneClasses[shown.tone]} ${className}`}
      aria-label={`Synchronisation : ${shown.label}`}
    >
      <Icon size={17} aria-hidden="true" className={shown.spinning ? 'motion-safe:animate-pulse' : undefined} />
      <span aria-live="polite" className={compact && shown.tone !== 'warning' ? 'sr-only' : undefined}>
        {shown.label}
      </span>
    </Link>
  );
}
