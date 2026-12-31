import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { motionTokens } from '../ui/tokens';
import { COMPACT_QUERY, useMediaQuery } from '../ui/useMediaQuery';
import { useMenuStore } from './menuState';

/** Folding and unfolding of the menu, in seconds. */
const MENU_SECONDS = 0.3;

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select') !== null);

/**
 * State of the side menu for the shell. From 1024 px on, it is the one kept on this device and it pushes the page;
 * below, the menu opens over the page for one choice and nothing is saved.
 */
export function useSideMenu() {
  const overlay = useMediaQuery(COMPACT_QUERY);
  const reduce = useReducedMotion();
  const savedOpen = useMenuStore((state) => state.open);
  const setSaved = useMenuStore((state) => state.setOpen);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const open = overlay ? overlayOpen : savedOpen;

  // The page takes its new place at once, then slides there: only `transform` moves.
  const pageRef = useRef<HTMLDivElement>(null);
  const before = useRef<number | null>(null);
  const pageLeft = () => (pageRef.current?.querySelector('[data-page-box]') ?? pageRef.current)?.getBoundingClientRect().left ?? 0;

  const toggle = useCallback(() => {
    if (overlay) setOverlayOpen((value) => !value);
    else {
      before.current = pageLeft();
      setSaved(!useMenuStore.getState().open);
    }
  }, [overlay, setSaved]);
  const closeOverlay = useCallback(() => setOverlayOpen(false), []);

  useLayoutEffect(() => {
    const from = before.current;
    before.current = null;
    if (from === null || reduce) return;
    const delta = from - pageLeft();
    if (delta === 0) return;
    pageRef.current?.animate?.([{ transform: `translateX(${delta}px)` }, { transform: 'none' }], {
      duration: MENU_SECONDS * 1000,
      easing: `cubic-bezier(${motionTokens.easeOut.join(', ')})`,
    });
  }, [savedOpen, reduce]);

  // A wider window has room for the menu beside the page.
  useEffect(() => {
    if (!overlay) setOverlayOpen(false);
  }, [overlay]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape' && overlay && overlayOpen) {
        event.preventDefault();
        setOverlayOpen(false);
        return;
      }
      const shortcut = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'b';
      if (!shortcut || isTyping(event.target) || document.querySelector('[aria-modal="true"]')) return;
      event.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [overlay, overlayOpen, toggle]);

  return { open, overlay, toggle, closeOverlay, pageRef };
}
