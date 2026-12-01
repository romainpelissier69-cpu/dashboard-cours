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
