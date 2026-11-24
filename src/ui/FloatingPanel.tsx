import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { motion } from 'framer-motion';
import { clampToViewport } from '../lib/position';
import { useDismiss } from './useDismiss';

export type Point = { x: number; y: number };

type Props = { anchor: Point; title: string; onClose: () => void; children: ReactNode; width?: number };

/** Small editing window opened next to the element (or the spot) that was clicked. */
export function FloatingPanel({ anchor, title, onClose, children, width = 380 }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: anchor.x, top: anchor.y });
  useDismiss(
    ref,
    onClose,
    ['input', 'select', 'textarea', 'button', 'a[href]'].map((tag) => `[data-panel-body] ${tag}`).join(', '),
  );

  useLayoutEffect(() => {
    const rect = ref.current?.getBoundingClientRect();
    setPosition(
      clampToViewport(anchor.x, anchor.y, rect?.width || width, rect?.height || 0, window.innerWidth, window.innerHeight),
    );
  }, [anchor.x, anchor.y, width]);

  return createPortal(
    <motion.div
      ref={ref}
      role="dialog"
      aria-label={title}
      className="fixed z-40 max-h-[85vh] overflow-y-auto rounded-card border border-border bg-surface-raised p-4 shadow-pop"
      style={{ left: position.left, top: position.top, width: `min(${width}px, calc(100vw - 16px))` }}
      initial={{ opacity: 0, y: 6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 520, damping: 36 }}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <h2 className="text-heading text-brand">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer"
          className="fx-press -m-1 rounded-control p-1.5 text-muted hover:bg-surface-sunken hover:text-text"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div data-panel-body>{children}</div>
    </motion.div>,
    document.body,
  );
}
