import { Link, useLocation } from 'react-router';
import { AlertTriangle } from 'lucide-react';
import { needsBackupReminder } from '../../lib/backup';
import { daysBetween, todayLocal } from '../../lib/dates';
import { hasUserData } from '../../store/data';
import { pickData, useAppStore } from '../../store/useAppStore';

export function BackupReminder() {
  const lastExportAt = useAppStore((s) => s.settings.lastExportAt);
  const hasData = useAppStore((s) => hasUserData(pickData(s)));
  const { pathname } = useLocation();
  const today = todayLocal();

  if (pathname === '/parametres' || !needsBackupReminder({ lastExportAt, hasData, today })) return null;

  const since = lastExportAt ? `dernière sauvegarde il y a ${daysBetween(lastExportAt, today)} jours` : 'aucune sauvegarde';

  return (
    <div
      role="status"
      className="mb-6 flex flex-wrap items-center gap-2 rounded-card border border-warning/25 bg-warning-soft px-4 py-3 text-sm font-medium text-warning"
    >
      <AlertTriangle size={16} aria-hidden="true" />
      <span>Pense à sauvegarder tes données ({since}).</span>
      <Link to="/parametres" className="font-bold underline underline-offset-2">
        Exporter maintenant
      </Link>
    </div>
  );
}
