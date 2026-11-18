import { useEffect } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { showToast } from '../../ui/toast';

/** Ctrl+Z (or Cmd+Z) undoes the last change, except while typing in a field. */
export function useUndoShortcut(): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.key.toLowerCase() !== 'z') return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      event.preventDefault();
      if (useAppStore.getState().undo()) showToast('Dernière modification annulée');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
