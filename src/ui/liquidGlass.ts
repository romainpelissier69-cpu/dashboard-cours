/**
 * « Glace liquide » effects (P2-M26, V3.0.3–V3.0.4). The background photo stays still; the glass moves over it., only with the `glace` and `glace-nuit` palettes in the « Verre » style:
 * - a water ripple where the finger or the mouse presses (transform and opacity only, in one fixed layer);
 * - on Chromium browsers, a refraction filter (SVG displacement, attached to each pane) that bends the still
 *   backdrop seen through the glass, so the waves shift as the pane scrolls, like looking through water (`lg-refract` class; Safari ignores it and keeps the plain blur).
 * Nothing runs when the system asks for reduced motion.
 */
const FILTER_ID = 'liquid-refract';

function isLiquid(doc: Document): boolean {
  const root = doc.documentElement;
  return (root.dataset.theme ?? '').startsWith('glace') && root.dataset.style === 'verre';
}

function addRefraction(doc: Document): void {
  const nav = doc.defaultView?.navigator as (Navigator & { userAgentData?: { brands?: { brand: string }[] } }) | undefined;
  if (!nav?.userAgentData?.brands?.some((b) => /Chromium/.test(b.brand))) return;
  if (doc.getElementById(FILTER_ID)) return;
  const holder = doc.createElement('div');
  holder.setAttribute('aria-hidden', 'true');
  holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  holder.innerHTML = `<svg width="0" height="0"><filter id="${FILTER_ID}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.004 0.007" numOctaves="2" seed="7" result="n"/><feGaussianBlur in="n" stdDeviation="3" result="s"/><feDisplacementMap in="SourceGraphic" in2="s" scale="70" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`;
  doc.body.appendChild(holder);
  doc.documentElement.classList.add('lg-refract');
}

export function installLiquidGlass(doc: Document = document): () => void {
  const view = doc.defaultView;
  if (!view || typeof view.matchMedia !== 'function') return () => {};
  const reduce = view.matchMedia('(prefers-reduced-motion: reduce)');
  addRefraction(doc);

  let layer: HTMLDivElement | null = null;
  const onDown = (event: PointerEvent) => {
    if (reduce.matches || !isLiquid(doc) || !(event.target instanceof Element)) return;
    const hit = event.target.closest('button, a, [role="button"], label, .surface-card');
    if (!hit) return;
    if (!layer) {
      layer = doc.createElement('div');
      layer.className = 'liquid-ripples';
      layer.setAttribute('aria-hidden', 'true');
      doc.body.appendChild(layer);
    }
    const rect = hit.getBoundingClientRect();
    const size = Math.min(420, Math.max(rect.width, rect.height) * 1.6);
    const drop = doc.createElement('span');
    drop.className = 'liquid-ripple';
    drop.style.cssText = `left:${event.clientX - size / 2}px;top:${event.clientY - size / 2}px;width:${size}px;height:${size}px`;
    layer.appendChild(drop);
    drop.addEventListener('animationend', () => drop.remove(), { once: true });
  };
  doc.addEventListener('pointerdown', onDown, { passive: true });
  return () => doc.removeEventListener('pointerdown', onDown);
}
