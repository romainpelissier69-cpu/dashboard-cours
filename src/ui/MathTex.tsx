import { useEffect, useState } from 'react';

type Katex = typeof import('katex').default;

let katexLoader: Promise<Katex> | null = null;
const rendered = new Map<string, string>();

/**
 * Loads KaTeX, its chemistry extension (\ce{…}) and its stylesheet once, on the first formula shown:
 * they are a separate chunk, never part of the initial page.
 */
function loadKatex(): Promise<Katex> {
  katexLoader ??= Promise.all([import('katex'), import('katex/dist/katex.min.css')])
    .then(async ([module]) => {
      await import('katex/contrib/mhchem');
      return module.default;
    })
    .catch((error: unknown) => {
      katexLoader = null;
      throw error;
    });
  return katexLoader;
}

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
  const [html, setHtml] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadKatex()
      .then((katex) => {
        if (active) setHtml(render(katex, tex, display));
      })
      .catch(() => {
        // Offline before the first load, or an unexpected error: the TeX source stays visible.
      });
    return () => {
      active = false;
    };
  }, [tex, display]);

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
