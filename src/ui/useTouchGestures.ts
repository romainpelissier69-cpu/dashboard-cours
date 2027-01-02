import { useCallback, useRef, type MouseEvent, type PointerEvent } from 'react';
import { LONG_PRESS_MS, movedTooFar, swipeDirection } from '../lib/gestures';
import type { Point } from './FloatingPanel';

/**
 * Long press (touch) and right click / Android long press (contextmenu) on one element.
 * Moving the finger or scrolling cancels the press; after a long press the click that follows is swallowed,
 * so opening the menu never also opens the item.
 */
export function useLongPress(onLongPress: (point: Point) => void) {
  const timer = useRef<number | null>(null);
  const start = useRef<Point | null>(null);
  const fired = useRef(false);

  const cancel = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  }, []);

  return {
    onPointerDown: (event: PointerEvent) => {
      // A mouse too: after a right click, the next left click is a real one.
      fired.current = false;
      if (event.pointerType !== 'touch') return;
      const point = { x: event.clientX, y: event.clientY };
      start.current = point;
      cancel();
      timer.current = window.setTimeout(() => {
        timer.current = null;
        fired.current = true;
        onLongPress(point);
      }, LONG_PRESS_MS);
    },
    onPointerMove: (event: PointerEvent) => {
      if (timer.current === null || !start.current) return;
      if (movedTooFar(event.clientX - start.current.x, event.clientY - start.current.y)) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onContextMenu: (event: MouseEvent) => {
      event.preventDefault();
      if (fired.current) return;
      fired.current = true;
      onLongPress({ x: event.clientX, y: event.clientY });
    },
    onClickCapture: (event: MouseEvent) => {
      if (!fired.current) return;
      fired.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}

/**
 * Horizontal swipe on a container (touch only): finger left = next, right = previous.
 * Needs `touch-action: pan-y` on the element (class `touch-pan-y`): vertical scrolling stays native and
 * cancels the gesture, so a scroll can never change the page.
 */
export function useSwipe(onSwipe: (direction: 'previous' | 'next') => void) {
  const start = useRef<{ x: number; y: number; at: number } | null>(null);
  const swiped = useRef(false);

  return {
    onPointerDown: (event: PointerEvent) => {
      if (event.pointerType !== 'touch') return;
      swiped.current = false;
      start.current = { x: event.clientX, y: event.clientY, at: event.timeStamp };
    },
    onPointerUp: (event: PointerEvent) => {
      const from = start.current;
      start.current = null;
      if (!from) return;
      const direction = swipeDirection(event.clientX - from.x, event.clientY - from.y, event.timeStamp - from.at);
      if (direction) {
        swiped.current = true;
        onSwipe(direction);
      }
    },
    onPointerCancel: () => {
      start.current = null;
    },
    // A swipe that ends on a button must not also press it.
    onClickCapture: (event: MouseEvent) => {
      if (!swiped.current) return;
      swiped.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
