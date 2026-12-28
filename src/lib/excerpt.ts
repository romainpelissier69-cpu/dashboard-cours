// Short preview of a Markdown text (P2-M21): the first lines of a chapter or a fiche, shown in the subject page.
// Pure: it works on the parsed blocks, so it can only stop between two blocks or between two words of a text,
// never inside a formula, a piece of code, a table or a code block.
import { parseMarkdown, type Block, type Inline, type ListItem } from './markdown';

/** Visible characters kept in a preview (about three lines on a phone, two on a computer). */
export const EXCERPT_MAX_CHARS = 180;
/** Blocks kept at most (a paragraph, a list, a formula…). */
export const EXCERPT_MAX_BLOCKS = 3;

const ELLIPSIS = '…';

/** Number of characters a reader sees (a formula counts as its TeX source, roughly its width). */
function inlineLength(nodes: Inline[]): number {
  let total = 0;
  for (const node of nodes) {
    if (node.type === 'text' || node.type === 'code') total += node.text.length;
    else if (node.type === 'math') total += node.tex.length;
    else total += inlineLength(node.children);
  }
  return total;
}

function blockLength(block: Block): number {
  switch (block.type) {
    case 'paragraph':
    case 'quote':
      return inlineLength(block.children);
    case 'list':
      return block.items.reduce((sum, item) => sum + inlineLength(item.children), 0);
    case 'math':
      return block.tex.length;
    default:
      return 0;
  }
}

/** A link becomes its text: the preview sits next to other links and buttons, and opens nothing by itself. */
function unlink(nodes: Inline[]): Inline[] {
  return nodes.flatMap((node): Inline[] => {
    if (node.type === 'link') return unlink(node.children);
    if (node.type === 'strong' || node.type === 'em') return [{ ...node, children: unlink(node.children) }];
    return [node];
  });
}

/**
 * Keeps the start of `nodes` within `budget` characters. A text is cut after its last whole word; a formula or
 * a piece of code is kept whole or left out. Returns the kept nodes and whether something was left out.
 */
function truncateInline(nodes: Inline[], budget: number): { nodes: Inline[]; cut: boolean } {
  const out: Inline[] = [];
  let left = budget;
  for (const node of nodes) {
    const length = inlineLength([node]);
    if (length <= left) {
      out.push(node);
      left -= length;
      continue;
    }
    if (node.type === 'text') {
      const head = node.text.slice(0, left + 1);
      const space = head.search(/\s\S*$/);
      const kept = (space > 0 ? head.slice(0, space) : '').trimEnd();
      if (kept) out.push({ type: 'text', text: kept });
    } else if (node.type === 'strong' || node.type === 'em') {
      const inner = truncateInline(node.children, left);
      if (inner.nodes.length > 0) out.push({ ...node, children: inner.nodes });
    }
    // A formula, a piece of code or a link that does not fit is left out whole.
    return { nodes: out, cut: true };
  }
  return { nodes: out, cut: false };
}

/** Puts « … » after the last text of a cut preview. */
function withEllipsis(nodes: Inline[]): Inline[] {
  const last = nodes[nodes.length - 1];
  if (last?.type === 'text') return [...nodes.slice(0, -1), { type: 'text', text: `${last.text.trimEnd()}${ELLIPSIS}` }];
  return [...nodes, { type: 'text', text: ` ${ELLIPSIS}` }];
}

function unlinkBlock(block: Block): Block {
  if (block.type === 'paragraph' || block.type === 'quote') return { ...block, children: unlink(block.children) };
  if (block.type === 'list') return { ...block, items: block.items.map((item) => ({ ...item, children: unlink(item.children) })) };
  return block;
}

function cutInline(children: Inline[], budget: number): Inline[] | null {
  const { nodes } = truncateInline(children, budget);
  return inlineLength(nodes) > 0 ? withEllipsis(nodes) : null;
}

/**
 * Preview of a Markdown text: its first paragraphs, lists, quotes and centered formulas, within
 * {@link EXCERPT_MAX_CHARS} characters and {@link EXCERPT_MAX_BLOCKS} blocks. Headings, tables, code blocks and
 * rules are skipped (a table or a block of code cut in two would be unreadable). Links become plain text.
 * Returns `[]` when there is nothing to preview. `truncated` says whether some of the text was left out.
 */
export function excerpt(source: string, maxChars = EXCERPT_MAX_CHARS): { blocks: Block[]; truncated: boolean } {
  const blocks: Block[] = [];
  let budget = maxChars;
  let truncated = false;
  const candidates = parseMarkdown(source).filter(
    (block) => block.type === 'paragraph' || block.type === 'list' || block.type === 'quote' || block.type === 'math',
  );

  for (const block of candidates) {
    if (blocks.length === EXCERPT_MAX_BLOCKS) {
      truncated = true;
      break;
    }
    const length = blockLength(block);
    if (length <= budget) {
      blocks.push(unlinkBlock(block));
      budget -= length;
      continue;
    }
    truncated = true;
    if (block.type === 'paragraph' || block.type === 'quote') {
      const children = cutInline(unlink(block.children), budget);
      if (children) blocks.push({ ...block, children });
    } else if (block.type === 'list') {
      const items: ListItem[] = [];
      for (const item of block.items) {
        const itemLength = inlineLength(item.children);
        if (itemLength <= budget) {
          items.push({ ...item, children: unlink(item.children) });
          budget -= itemLength;
          continue;
        }
        const children = cutInline(unlink(item.children), budget);
        if (children) items.push({ ...item, children });
        break;
      }
      if (items.length > 0) blocks.push({ ...block, items });
    }
    // A centered formula that does not fit is left out whole.
    break;
  }
  return { blocks, truncated };
}

/** A piece of plain text, or a formula kept whole (its TeX source). */
export type Piece = { type: 'text'; text: string } | { type: 'math'; tex: string };

function plainInline(nodes: Inline[]): Piece[] {
  return nodes.flatMap((node): Piece[] => {
    if (node.type === 'text' || node.type === 'code') return [{ type: 'text', text: node.text }];
    if (node.type === 'math') return [{ type: 'math', tex: node.tex }];
    return plainInline(node.children);
  });
}

/** The text of a Markdown source without its marks, one entry per paragraph, list item, heading or table row. */
export function plainSegments(source: string): Piece[][] {
  const segments: Piece[][] = [];
  for (const block of parseMarkdown(source)) {
    switch (block.type) {
      case 'heading':
      case 'paragraph':
      case 'quote':
        segments.push(plainInline(block.children));
        break;
      case 'list':
        for (const item of block.items) segments.push(plainInline(item.children));
        break;
      case 'table':
        for (const row of [block.header, ...block.rows]) {
          segments.push(row.flatMap((cell, i): Piece[] => [...(i > 0 ? [{ type: 'text' as const, text: ' · ' }] : []), ...plainInline(cell)]));
        }
        break;
      case 'code':
        segments.push([{ type: 'text', text: block.text }]);
        break;
      case 'math':
        segments.push([{ type: 'math', tex: block.tex }]);
        break;
      case 'rule':
        break;
    }
  }
  return segments;
}

/** Characters of an excerpt around a word, and how many of them come before the word. */
export const AROUND_MAX_CHARS = 150;
const AROUND_BEFORE_CHARS = 45;

const pieceLength = (piece: Piece) => (piece.type === 'text' ? piece.text.length : piece.tex.length);

/**
 * One line of a segment around the first word accepted by `isMatch`: whole words, formulas whole or left out,
 * « … » where something was cut. `null` when no word matches.
 */
export function excerptAround(segment: readonly Piece[], isMatch: (text: string) => boolean, maxChars = AROUND_MAX_CHARS): Piece[] | null {
  // One piece per word (with the space after it) or per formula: the cut can only fall between two of them.
  const tokens = segment.flatMap((piece): Piece[] =>
    piece.type === 'math' ? [piece] : (piece.text.replace(/\s+/g, ' ').match(/\S+ ?| /g) ?? []).map((text) => ({ type: 'text', text })),
  );
  const at = tokens.findIndex((token) => token.type === 'text' && isMatch(token.text));
  if (at === -1) return null;
  let start = at;
  let before = 0;
  while (start > 0 && before + pieceLength(tokens[start - 1]!) <= AROUND_BEFORE_CHARS) before += pieceLength(tokens[--start]!);
  while (start > 0 && start < at && tokens[start]!.type === 'text' && !(tokens[start] as { text: string }).text.trim()) start++;
  let end = at + 1;
  let total = before + pieceLength(tokens[at]!);
  while (end < tokens.length && total + pieceLength(tokens[end]!) <= maxChars) total += pieceLength(tokens[end++]!);

  const out: Piece[] = start > 0 ? [{ type: 'text', text: `${ELLIPSIS} ` }] : [];
  for (const token of tokens.slice(start, end)) {
    const last = out[out.length - 1];
    if (token.type === 'text' && last?.type === 'text') out[out.length - 1] = { type: 'text', text: last.text + token.text };
    else out.push(token);
  }
  if (end < tokens.length) {
    const last = out[out.length - 1];
    if (last?.type === 'text') out[out.length - 1] = { type: 'text', text: `${last.text.trimEnd()} ${ELLIPSIS}` };
    else out.push({ type: 'text', text: ` ${ELLIPSIS}` });
  }
  return out;
}
