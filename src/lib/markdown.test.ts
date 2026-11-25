import { describe, expect, it } from 'vitest';
import { parseInline, parseMarkdown } from './markdown';

describe('parseInline', () => {
  it('parses bold, italic, code and links', () => {
    expect(parseInline('**Clé** et *note* `x=1` [doc](https://ex.fr)')).toEqual([
      { type: 'strong', children: [{ type: 'text', text: 'Clé' }] },
      { type: 'text', text: ' et ' },
      { type: 'em', children: [{ type: 'text', text: 'note' }] },
      { type: 'text', text: ' ' },
      { type: 'code', text: 'x=1' },
      { type: 'text', text: ' ' },
      { type: 'link', href: 'https://ex.fr', children: [{ type: 'text', text: 'doc' }] },
    ]);
  });

  it('drops unsafe link targets but keeps the text', () => {
    expect(parseInline('[clic](javascript:alert(1))')).toEqual([{ type: 'text', text: 'clic' }]);
  });

  it('keeps raw HTML as plain text', () => {
    expect(parseInline('<script>alert(1)</script>')).toEqual([{ type: 'text', text: '<script>alert(1)</script>' }]);
  });

  it('does not treat arithmetic or snake_case as emphasis', () => {
    expect(parseInline('2 * 3 * 4')).toEqual([{ type: 'text', text: '2 * 3 * 4' }]);
    expect(parseInline('snake_case_name')).toEqual([{ type: 'text', text: 'snake_case_name' }]);
  });

  it('supports escapes', () => {
    expect(parseInline('\\*pas en italique\\*')).toEqual([{ type: 'text', text: '*pas en italique*' }]);
  });
});

describe('parseMarkdown', () => {
  it('parses a typical fiche', () => {
    const blocks = parseMarkdown(
      [
        '# Asie-Pacifique',
        '',
        'Une région **clé**',
        'sur deux lignes.',
        '',
        '- point 1',
        '  - sous-point',
        '1. premier',
        '',
        '> citation',
        '',
        '```',
        'code <b>brut</b>',
        '```',
        '---',
      ].join('\n'),
    );
    expect(blocks.map((b) => b.type)).toEqual(['heading', 'paragraph', 'list', 'list', 'quote', 'code', 'rule']);
    expect(blocks[1]).toEqual({
      type: 'paragraph',
      children: [
        { type: 'text', text: 'Une région ' },
        { type: 'strong', children: [{ type: 'text', text: 'clé' }] },
        { type: 'text', text: ' sur deux lignes.' },
      ],
    });
    expect(blocks[2]).toMatchObject({ type: 'list', ordered: false, items: [{ depth: 0 }, { depth: 1 }] });
    expect(blocks[3]).toMatchObject({ type: 'list', ordered: true });
    expect(blocks[5]).toEqual({ type: 'code', text: 'code <b>brut</b>' });
  });

  it('parses tables', () => {
    const [table] = parseMarkdown('| Date | Événement |\n|---|---|\n| 1949 | Chine populaire |');
    expect(table).toEqual({
      type: 'table',
      header: [[{ type: 'text', text: 'Date' }], [{ type: 'text', text: 'Événement' }]],
      rows: [[[{ type: 'text', text: '1949' }], [{ type: 'text', text: 'Chine populaire' }]]],
    });
  });

  it('returns nothing for empty input', () => {
    expect(parseMarkdown('  \n\n')).toEqual([]);
  });
});

describe('formulas', () => {
  it('reads $…$ and \\(…\\) as inline formulas', () => {
    expect(parseInline('Si $\\frac{a}{b} = 2$ alors')).toEqual([
      { type: 'text', text: 'Si ' },
      { type: 'math', tex: '\\frac{a}{b} = 2', display: false },
      { type: 'text', text: ' alors' },
    ]);
    expect(parseInline('\\(x^2\\)')).toEqual([{ type: 'math', tex: 'x^2', display: false }]);
  });

  it('reads $$…$$ and \\[…\\] inside a line as centered formulas', () => {
    expect(parseInline('donc $$\\sqrt{2}$$')).toEqual([
      { type: 'text', text: 'donc ' },
      { type: 'math', tex: '\\sqrt{2}', display: true },
    ]);
    expect(parseInline('\\[ \\vec{u} \\]')).toEqual([{ type: 'math', tex: '\\vec{u}', display: true }]);
  });

  it('leaves prices, lone dollars and escaped dollars as text', () => {
    expect(parseInline('5 $ et 10 $')).toEqual([{ type: 'text', text: '5 $ et 10 $' }]);
    expect(parseInline('de $5 à $10')).toEqual([{ type: 'text', text: 'de $5 à $10' }]);
    expect(parseInline('\\$ x \\$')).toEqual([{ type: 'text', text: '$ x $' }]);
  });

  it('does not read formulas inside code', () => {
    expect(parseInline('`$x$`')).toEqual([{ type: 'code', text: '$x$' }]);
  });

  it('parses a centered formula on one or several lines', () => {
    expect(parseMarkdown('Avant\n$$f(x) = \\frac{1}{x}$$\nAprès')).toEqual([
      { type: 'paragraph', children: [{ type: 'text', text: 'Avant' }] },
      { type: 'math', tex: 'f(x) = \\frac{1}{x}' },
      { type: 'paragraph', children: [{ type: 'text', text: 'Après' }] },
    ]);
    expect(parseMarkdown('$$\n\\begin{cases} x = 1 \\\\ y = 2 \\end{cases}\n$$')).toEqual([
      { type: 'math', tex: '\\begin{cases} x = 1 \\\\ y = 2 \\end{cases}' },
    ]);
    expect(parseMarkdown('\\[\n\\ce{2H2 + O2 -> 2H2O}\n\\]')).toEqual([{ type: 'math', tex: '\\ce{2H2 + O2 -> 2H2O}' }]);
  });

  it('keeps an unclosed $$ as text', () => {
    expect(parseMarkdown('$$ pas fermé')).toEqual([{ type: 'paragraph', children: [{ type: 'text', text: '$$ pas fermé' }] }]);
  });
});
