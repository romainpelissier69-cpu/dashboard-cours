/**
 * Pointer-following glow of `.fx-spotlight` elements (index.css): one passive listener for the whole
 * app sets `--mx` / `--my` on the hovered element, at most once per frame and without React renders.
 * Only on devices with a precise pointer.
 */
export function installSpotlight(doc: Document = document): () => void {
  const view = doc.defaultView;
  if (!view || typeof view.matchMedia !== 'function' || !view.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    return () => {};
  }
  let frame = 0;
  let last: PointerEvent | null = null;

  const apply = () => {
    frame = 0;
    const target = last?.target;
    if (!last || !(target instanceof Element)) return;
    const element = target.closest<HTMLElement>('.fx-spotlight');
    if (!element) return;
    const rect = element.getBoundingClientRect();
    element.style.setProperty('--mx', `${Math.round(last.clientX - rect.left)}px`);
    element.style.setProperty('--my', `${Math.round(last.clientY - rect.top)}px`);
  };

  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
    last = event;
    if (!frame) frame = view.requestAnimationFrame(apply);
  };

  doc.addEventListener('pointermove', onMove, { passive: true });
  return () => {
    doc.removeEventListener('pointermove', onMove);
    if (frame) view.cancelAnimationFrame(frame);
  };
}
