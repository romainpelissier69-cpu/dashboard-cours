import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { cubicBezier } from 'framer-motion';
import { formatWeekdayDate, todayLocal } from '../lib/dates';
import { useDevicePrefs } from '../lib/devicePrefs';
import { FALLBACK_MS, HOLD_MS, SHRINK_MS, SKIP_MS, useOpening } from '../lib/opening';
import { capitalizeFirst } from '../lib/text';
import { motionTokens } from '../ui/tokens';
import { GreetingText } from '../features/today/GreetingText';
import { greetingClass } from '../features/today/greetingClass';
import { greeting } from '../features/today/today';

const bezier = (points: readonly number[]) => `cubic-bezier(${points.join(', ')})`;
const easeOut = bezier(motionTokens.easeOut);
const easeInOut = cubicBezier(...motionTokens.easeInOut);

/** Size of the greeting while it is alone: clamp(2.5rem, 8vw, 5.5rem). */
const bigSize = (width: number) => Math.min(88, Math.max(40, width * 0.08));
const SIDE_ROOM = 48;
const BANNER_RADIUS = 28;
/** The last part of the shrinking: the background gives way to the real banner, already in the same place. */
const HANDOVER = 0.88;

const fontReady = () => document.fonts?.check?.('800 32px "Manrope Variable"') !== false;

type Place = {
  /** The banner, in the frame of the layer. */
  banner: { left: number; top: number; right: number; bottom: number };
  /** The greeting and the background while they fill the screen, as transforms from their final place. */
  text: Transform;
  fill: Transform;
};

type Transform = { x: number; y: number; scaleX: number; scaleY: number };

/** `left` = 1: the whole way is left; 0: exactly in place. */
const toCss = ({ x, y, scaleX, scaleY }: Transform, left = 1) =>
  `translate(${x * left}px, ${y * left}px) scale(${1 + (scaleX - 1) * left}, ${1 + (scaleY - 1) * left})`;

type Refs = Record<'layer' | 'fill' | 'text' | 'date', RefObject<HTMLDivElement>>;

/** Lays the copy of the greeting exactly over the real one and computes how to blow it up to the middle of the screen. */
function measure(refs: Refs): Place | null {
  const banner = document.querySelector<HTMLElement>('[data-banner]');
  const title = banner?.querySelector<HTMLElement>('[data-greeting]');
  const { layer, fill, text, date } = { layer: refs.layer.current, fill: refs.fill.current, text: refs.text.current, date: refs.date.current };
  if (!banner || !title || !layer || !fill || !text || !date) return null;
  const screen = layer.getBoundingClientRect();
  const box = banner.getBoundingClientRect();
  const at = title.getBoundingClientRect();
  if (screen.width === 0 || box.width === 0 || at.width === 0) return null;

  // The background of the banner starts inside its border.
  const border = banner.clientLeft;
  const inner = { left: box.left + border, top: box.top + border, width: box.width - 2 * border, height: box.height - 2 * border };
  Object.assign(fill.style, { left: `${inner.left}px`, top: `${inner.top}px`, width: `${inner.width}px`, height: `${inner.height}px` });
  Object.assign(text.style, { left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px` });

  // The drawn words, tighter than their block.
  const range = document.createRange();
  range.selectNodeContents(title);
  const words = range.getBoundingClientRect();
  const size = Number.parseFloat(getComputedStyle(title).fontSize) || 36;
  const scale = Math.min(bigSize(screen.width) / size, (screen.width - SIDE_ROOM) / words.width);
  const middle = { x: screen.width / 2, y: screen.height / 2 - 12 };
  const x = middle.x - at.left - scale * (words.left - at.left + words.width / 2);
  const y = middle.y - at.top - scale * (words.top - at.top + words.height / 2);
  // Under a greeting on two lines, the date starts where the words start.
  const twoLines = words.height > size * 1.8;
  Object.assign(date.style, {
    top: `${middle.y + (scale * words.height) / 2 + 12}px`,
    left: twoLines ? `${middle.x - (scale * words.width) / 2}px` : '0',
    textAlign: twoLines ? 'left' : 'center',
  });
  return {
    banner: { left: box.left, top: box.top, right: screen.width - box.right, bottom: screen.height - box.bottom },
    text: { x, y, scaleX: scale, scaleY: scale },
    fill: { x: -inner.left, y: -inner.top, scaleX: screen.width / inner.width, scaleY: screen.height / inner.height },
  };
}

/** Plays the greeting over the whole screen, then shrinks it into the banner behind it. Only transforms, clips and fades. */
function Layer() {
  const phase = useOpening((state) => state.phase);
  const leaveMs = useOpening((state) => state.leaveMs);
  const go = useOpening((state) => state.go);
  const firstName = useDevicePrefs((state) => state.firstName);
  const now = useRef(new Date()).current;
  const veil = useRef<HTMLDivElement>(null);
  const entrance = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const date = useRef<HTMLDivElement>(null);
  const stable = useRef<Refs>({ layer, fill, text, date }).current;

  const place = useCallback(() => {
    const found = measure(stable);
    if (found) {
      stable.text.current!.style.transform = toCss(found.text);
      stable.fill.current!.style.transform = toCss(found.fill);
    }
    return found;
  }, [stable]);

  // Alone on the screen, then on its way.
  useLayoutEffect(() => {
    if (phase !== 'hold') return;
    const found = place();
    const enter = [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }];
    entrance.current?.animate?.(enter, { duration: 500, easing: easeOut });
    stable.date.current?.animate?.(enter, { duration: 500, delay: 150, easing: easeOut, fill: 'backwards' });
    // Without a banner to become, or without its font, the greeting simply fades away.
    const next = window.setTimeout(() => (found && fontReady() ? go('shrink') : go('leave', FALLBACK_MS)), HOLD_MS);
    let mounted = true;
    void document.fonts?.ready?.then(() => mounted && place());
    window.addEventListener('resize', place);
    return () => {
      mounted = false;
      window.clearTimeout(next);
      window.removeEventListener('resize', place);
    };
  }, [phase, place, go, stable]);

  useLayoutEffect(() => {
    if (phase !== 'shrink') return;
    const found = place();
    if (!found) return go('leave', FALLBACK_MS);
    const { left, top, right, bottom } = found.banner;
    const [layer, fill, text, cover] = [stable.layer.current!, stable.fill.current!, stable.text.current!, veil.current!];
    // One clock for the outline, the background and the words: separate animations would drift by a frame.
    let start: number | undefined;
    let frame = requestAnimationFrame(function draw(now) {
      start ??= now;
      const time = Math.min(1, (now - start) / SHRINK_MS);
      const done = easeInOut(time);
      const inset = [top, right, bottom, left].map((side) => `${side * done}px`).join(' ');
      layer.style.clipPath = `inset(${inset} round ${BANNER_RADIUS * done}px)`;
      fill.style.transform = toCss(found.fill, 1 - done);
      text.style.transform = toCss(found.text, 1 - done);
      cover.style.opacity = String(Math.min(1, (1 - time) / (1 - HANDOVER)));
      if (time < 1) frame = requestAnimationFrame(draw);
    });
    stable.date.current!.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 250, easing: easeOut, fill: 'forwards' });
    const end = window.setTimeout(() => go('done'), SHRINK_MS);
    const onResize = () => go('leave', FALLBACK_MS);
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(end);
      window.removeEventListener('resize', onResize);
    };
  }, [phase, place, go, stable]);

  useLayoutEffect(() => {
    if (phase !== 'leave') return;
    stable.layer.current?.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: leaveMs, easing: 'ease-out', fill: 'forwards' });
    const end = window.setTimeout(() => go('done'), leaveMs);
    return () => window.clearTimeout(end);
  }, [phase, leaveMs, go, stable]);

  // A tap or a key goes straight to the app; the page behind does not scroll meanwhile.
  useEffect(() => {
    const skip = () => go('leave', SKIP_MS);
    const onKey = (event: KeyboardEvent) => {
      if (['Control', 'Shift', 'Alt', 'Meta'].includes(event.key)) return;
      // Tab and the shortcuts keep their effect; the other keys only skip.
      if (event.key !== 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey) event.preventDefault();
      skip();
    };
    const still = (event: Event) => event.preventDefault();
    const onHide = () => document.hidden && go('done');
    window.addEventListener('pointerdown', skip);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('wheel', still, { passive: false });
    window.addEventListener('touchmove', still, { passive: false });
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pointerdown', skip);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('wheel', still);
      window.removeEventListener('touchmove', still);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [go]);

  return (
    <>
      <p className="sr-only">Animation d’ouverture : appuie sur Échap pour la passer.</p>
      <div ref={layer} aria-hidden="true" data-testid="opening" className="theme-dark-island fixed inset-0 z-[70] cursor-default select-none overflow-hidden">
        <div ref={veil} className="absolute inset-0 bg-surface">
          <div ref={fill} className="absolute origin-top-left bg-gradient-hero" />
        </div>
        <div ref={entrance} className="absolute inset-0">
          <div ref={text} className={`absolute origin-top-left ${greetingClass}`}>
            <GreetingText text={greeting(now, firstName)} />
          </div>
        </div>
        <div ref={date} className="absolute inset-x-0 text-center text-base font-medium text-muted sm:text-lg">
          {capitalizeFirst(formatWeekdayDate(todayLocal(now)))}
        </div>
      </div>
    </>
  );
}

/** Opening of the app (V4): « Bonsoir. » on the whole screen for a moment, then the banner of Aujourd'hui. */
export function OpeningGreeting() {
  const playing = useOpening((state) => state.phase !== 'done');
  return playing ? <Layer /> : null;
}
