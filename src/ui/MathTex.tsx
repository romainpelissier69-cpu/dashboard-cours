import { useEffect, useMemo, useState } from 'react';
import { getLoadedKatex, loadKatex, type Katex } from './katexLoader';

const rendered = new Map<string, string>();

function render(katex: Katex, tex: string, display: boolean): string {
  const key = `${display ? 'D' : 'I'}${tex}`;
  let html = rendered.get(key);
  if (html === undefined) {
    // `trust: false`: no \href, \url or HTML commands. The output is KaTeX's own markup, never the fiche's.
    html = katex.renderToString(tex, {
      displayMode: display,
      throwOnError: false,
      errorColor: 'rgb(var(--c-danger))',
      output: 'htmlAndMathml',
      strict: 'ignore',
      trust: false,
    });
    rendered.set(key, html);
  }
  return html;
}

type Props = { tex: string; display?: boolean };

/** A LaTeX formula, laid out like in a textbook (fractions, roots, indices, vectors, chemistry). */
export function MathTex({ tex, display = false }: Props) {
  const [katex, setKatex] = useState(getLoadedKatex);

  useEffect(() => {
    if (katex) return;
    let active = true;
    loadKatex()
      .then((loaded) => {
        // A function: React would call the value itself otherwise.
        if (active) setKatex(() => loaded);
      })
      .catch(() => {
        // Offline before the first load, or an unexpected error: the TeX source stays visible.
      });
    return () => {
      active = false;
    };
  }, [katex]);

  const html = useMemo(() => {
    if (!katex) return null;
    try {
      return render(katex, tex, display);
    } catch {
      // KaTeX shows its own message for a wrong formula; anything else must not take the page down.
      return null;
    }
  }, [katex, tex, display]);

  if (html === null) {
    return display ? (
      <code className="my-3 block overflow-x-auto font-mono text-[0.85rem] text-muted">{tex}</code>
    ) : (
      <code className="font-mono text-[0.88em] text-muted">{tex}</code>
    );
  }
  return display ? (
    // A block-level span: valid both as its own block and inside a paragraph.
    <span
      className="my-4 block overflow-x-auto overflow-y-hidden py-1 text-[1.05em]"
      data-math="display"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  ) : (
    <span data-math="inline" dangerouslySetInnerHTML={{ __html: html }} />
  );
}
