import { describe, expect, it } from 'vitest';
import { excerpt, EXCERPT_MAX_BLOCKS, EXCERPT_MAX_CHARS } from './excerpt';
import type { Block, Inline } from './markdown';

/** Visible text of the preview, formulas written `$…$`, blocks separated by « | ». */
function text(blocks: Block[]): string {
  const inline = (nodes: Inline[]): string =>
    nodes
      .map((node) => {
        if (node.type === 'text' || node.type === 'code') return node.text;
        if (node.type === 'math') return `$${node.tex}$`;
        return inline(node.children);
      })
      .join('');
  return blocks
    .map((block) => {
      if (block.type === 'paragraph' || block.type === 'quote') return inline(block.children);
      if (block.type === 'list') return block.items.map((item) => `- ${inline(item.children)}`).join(' ');
      if (block.type === 'math') return `$$${block.tex}$$`;
      return `[${block.type}]`;
    })
    .join(' | ');
}

const long = (words: number) => Array.from({ length: words }, (_, i) => `mot${i}`).join(' ');

describe('excerpt', () => {
  it('keeps a short text whole', () => {
    const result = excerpt('Le cours tient en une ligne.');
    expect(text(result.blocks)).toBe('Le cours tient en une ligne.');
    expect(result.truncated).toBe(false);
  });

  it('gives nothing for an empty text', () => {
    expect(excerpt('')).toEqual({ blocks: [], truncated: false });
    expect(excerpt('   \n\n')).toEqual({ blocks: [], truncated: false });
  });

  it('cuts a long paragraph after a whole word, with « … », within the limit', () => {
    const result = excerpt(long(60));
    const preview = text(result.blocks);
    expect(result.truncated).toBe(true);
    expect(preview.endsWith('…')).toBe(true);
    expect(preview.length).toBeLessThanOrEqual(EXCERPT_MAX_CHARS + 1);
    expect(preview.slice(0, -1).split(' ').every((word) => /^mot\d+$/.test(word))).toBe(true);
  });

  it('never cuts an inline formula: it is kept whole or left out', () => {
    const before = 'a'.repeat(170);
    const result = excerpt(`${before} $\\frac{a+b}{c+d}$ fin`);
    expect(text(result.blocks)).toBe(`${before}…`);
    const fits = excerpt(`Soit $u_{n+1} = 2u_n$ une suite. ${long(40)}`);
    expect(text(fits.blocks)).toContain('$u_{n+1} = 2u_n$');
  });

  it('never cuts a centered formula, a table or a block of code', () => {
    const source = [
      '## Définition',
      'Une suite est une fonction de $\\mathbb{N}$ dans $\\mathbb{R}$.',
      '| n | u_n |',
      '|---|---|',
      '| 0 | 1 |',
      '```',
      'for (let i = 0; i < 10; i++) {}',
      '```',
      `$$\\sum_{k=0}^{n} k = \\frac{n(n+1)}{2}$$`,
    ].join('\n');
    const result = excerpt(source);
    // Heading, table and code are skipped; the formula fits and stays whole.
    expect(text(result.blocks)).toBe('Une suite est une fonction de $\\mathbb{N}$ dans $\\mathbb{R}$. | $$\\sum_{k=0}^{n} k = \\frac{n(n+1)}{2}$$');
    expect(result.blocks.some((b) => b.type === 'table' || b.type === 'code' || b.type === 'heading')).toBe(false);

    const tooLong = excerpt(`${'b'.repeat(170)}\n\n$$${'x+'.repeat(40)}y$$`);
    expect(text(tooLong.blocks)).toBe('b'.repeat(170));
    expect(tooLong.truncated).toBe(true);
  });

  it('keeps the first items of a list and cuts the next one between two words', () => {
    const source = ['- Définition de la limite', '- Théorème des gendarmes', `- ${long(50)}`, '- Dernier point'].join('\n');
    const [list] = excerpt(source).blocks;
    expect(list.type).toBe('list');
    if (list.type !== 'list') return;
    expect(list.items).toHaveLength(3);
    expect(text([list])).toMatch(/^- Définition de la limite - Théorème des gendarmes - mot0 .*…$/);
  });

  it('keeps at most three blocks', () => {
    const result = excerpt(['Un.', 'Deux.', 'Trois.', 'Quatre.'].join('\n\n'));
    expect(result.blocks).toHaveLength(EXCERPT_MAX_BLOCKS);
    expect(text(result.blocks)).toBe('Un. | Deux. | Trois.');
    expect(result.truncated).toBe(true);
  });

  it('turns links into plain text, and keeps bold text', () => {
    const [paragraph] = excerpt('Voir **la méthode** sur [le site](https://example.com).').blocks;
    expect(JSON.stringify(paragraph)).not.toContain('link');
    expect(JSON.stringify(paragraph)).toContain('strong');
    expect(text([paragraph])).toBe('Voir la méthode sur le site.');
  });

  it('cuts inside bold text between two words', () => {
    const result = excerpt(`**${long(60)}**`);
    const [paragraph] = result.blocks;
    expect(paragraph.type === 'paragraph' && paragraph.children[0].type).toBe('strong');
    expect(text(result.blocks).endsWith('…')).toBe(true);
  });
});
