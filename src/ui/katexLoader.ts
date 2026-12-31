// KaTeX, loaded on demand: a separate chunk, never part of the initial page. Only `MathTex` renders with it.
export type Katex = typeof import('katex').default;

let katexLoader: Promise<Katex> | null = null;
let loadedKatex: Katex | null = null;

/** Loads KaTeX, its chemistry extension (\ce{…}) and its stylesheet once, on the first formula shown. */
export function loadKatex(): Promise<Katex> {
  katexLoader ??= Promise.all([import('katex'), import('katex/dist/katex.min.css')])
    .then(async ([module]) => {
      await import('katex/contrib/mhchem');
      loadedKatex = module.default;
      return module.default;
    })
    .catch((error: unknown) => {
      katexLoader = null;
      throw error;
    });
  return katexLoader;
}

/** KaTeX once it is loaded: formulas then show at the first render, without a moment in TeX source. */
export function getLoadedKatex(): Katex | null {
  return loadedKatex;
}

/** The fonts most formulas use: loaded beforehand, a formula does not change width once shown. */
const FONTS = ['1em KaTeX_Main', 'italic 1em KaTeX_Math', '1em KaTeX_AMS', '1em KaTeX_Size1', '1em KaTeX_Size2'];

/**
 * Loads KaTeX and its fonts before the first formula (P2-M28, a session of flashcards), so nothing jumps when a card
 * shows. Never fails: offline before the first load, the TeX source shows as usual.
 */
export async function preloadMath(): Promise<void> {
  try {
    await loadKatex();
    await Promise.all(FONTS.map((font) => document.fonts?.load(font)));
  } catch {
    // The formulas try again by themselves when they show.
  }
}
