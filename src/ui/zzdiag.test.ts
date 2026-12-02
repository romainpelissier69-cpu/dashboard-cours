import { it } from 'vitest';
import { compositeOver, contrastRatio } from '../lib/color';
import { glassBackdrop, palettes, PALETTE_IDS } from './tokens';
it('diag', () => {
  for (const t of PALETTE_IDS) {
    const p = palettes[t]; const g0 = glassBackdrop[t];
    const okG = (gr: string) => {
      const card = compositeOver(p.surface, g0.alpha, gr);
      const tone = (n: 'danger'|'warning'|'success', sn: 'danger-soft'|'warning-soft'|'success-soft') => contrastRatio(p[n], compositeOver(p[sn], g0.toneAlpha, gr)) >= 4.6;
      return contrastRatio(p.muted, gr) >= 4.6 && contrastRatio(p.brand, gr) >= 4.6 && contrastRatio(p['border-strong'], card) >= 3.05 &&
        (['text','muted','brand','primary','danger','warning','success','accent-strong'] as const).every((n) => contrastRatio(p[n], card) >= 4.6) &&
        tone('danger','danger-soft') && tone('warning','warning-soft') && tone('success','success-soft') && contrastRatio(p.text, compositeOver(p.accent, g0.toneAlpha, gr)) >= 4.6;
    };
    const caps = g0.spots.map((s) => { let best = 0; for (let a = 0; a <= 1.0001; a += 0.01) if (okG(compositeOver(s.color, a, g0.base))) best = a; return `${s.color}:${best.toFixed(2)}`; });
    console.log(t.padEnd(14), caps.join('  '));
  }
});
