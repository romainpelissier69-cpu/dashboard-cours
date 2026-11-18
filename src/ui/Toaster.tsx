import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useToastStore } from './toast';

const TOAST_DURATION_MS = 6000;

export function Toaster() {
  const toast = useToastStore((s) => s.toast);
  const dismiss = useToastStore((s) => s.dismiss);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(dismiss, TOAST_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [toast, dismiss]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4"
      style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)' }}
    >
      {toast && (
        <div className="pointer-events-auto flex items-center gap-3 rounded-control bg-brand px-4 py-2.5 text-sm text-primary-foreground shadow-card">
          <span>{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              className="font-semibold text-primary-soft underline underline-offset-2"
              onClick={() => {
                toast.action?.run();
                dismiss();
              }}
            >
              {toast.action.label}
            </button>
          )}
          <button type="button" onClick={dismiss} aria-label="Fermer le message" className="opacity-70 hover:opacity-100">
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
