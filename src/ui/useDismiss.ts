import { useEffect, useRef, type RefObject } from 'react';

/**
 * Closes a floating element on Escape or on a pointer press outside it, focuses its first
 * focusable child when it opens and gives the focus back to the opener when it closes.
 */
export function useDismiss(ref: RefObject<HTMLElement | null>, onClose: () => void, focusSelector?: string): void {
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const first = ref.current?.querySelector<HTMLElement>(
      focusSelector ?? 'input, select, textarea, button, a[href], [tabindex="0"]',
    );
    first?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) closeRef.current();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
      if (opener && document.contains(opener)) opener.focus();
    };
  }, [ref, focusSelector]);
}
