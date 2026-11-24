import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import type { LucideIcon } from 'lucide-react';
import { motion } from 'framer-motion';
import { clampToViewport } from '../lib/position';
import type { Point } from './FloatingPanel';
import { useDismiss } from './useDismiss';

export type MenuItem = { label: string; icon?: LucideIcon; danger?: boolean; onSelect: () => void };

type Props = { anchor: Point; label: string; items: MenuItem[]; onClose: () => void };

/** Right-click / long-press / keyboard menu, navigable with the arrow keys. */
export function ContextMenu({ anchor, label, items, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: anchor.x, top: anchor.y });
  useDismiss(ref, onClose, '[role="menuitem"]');

  useLayoutEffect(() => {
    const rect = ref.current?.getBoundingClientRect();
    setPosition(clampToViewport(anchor.x, anchor.y, rect?.width || 220, rect?.height || 0, window.innerWidth, window.innerHeight));
  }, [anchor.x, anchor.y]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    const buttons = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? buttons.length - 1
          : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next]?.focus();
  }

  return createPortal(
    <motion.div
      ref={ref}
      role="menu"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="fixed z-50 min-w-[210px] origin-top-left rounded-control border border-border bg-surface-raised p-1 shadow-pop"
      style={{ left: position.left, top: position.top }}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.12, ease: 'easeOut' }}
    >
      {items.map(({ label: itemLabel, icon: Icon, danger, onSelect }) => (
        <button
          key={itemLabel}
          type="button"
          role="menuitem"
          onClick={() => {
            onClose();
            onSelect();
          }}
          className={`flex w-full items-center gap-2.5 rounded-[0.55rem] px-3 py-2 text-left text-sm font-medium transition-colors hover:bg-surface-sunken focus:bg-surface-sunken focus:outline-none ${
            danger ? 'text-danger' : 'text-text'
          }`}
        >
          {Icon && <Icon size={15} aria-hidden="true" />}
          {itemLabel}
        </button>
      ))}
    </motion.div>,
    document.body,
  );
}
