// Small, safe Markdown parser: produces a plain tree rendered by React, so raw HTML can never be injected.
// Supports headings, paragraphs, bold, italic, inline code, links (http/https/mailto only),
// lists (with indentation depth), blockquotes, fenced code, horizontal rules, simple tables and
// LaTeX formulas: $…$ or \(…\) in the text, $$…$$ or \[…\] for a centered formula (rendered by KaTeX).

export type Inline =
  | { type: 'text'; text: string }
  | { type: 'strong'; children: Inline[] }
  | { type: 'em'; children: Inline[] }
  | { type: 'code'; text: string }
  | { type: 'link'; href: string; children: Inline[] }
  | { type: 'math'; tex: string; display: boolean };

export type ListItem = { depth: number; children: Inline[] };

export type Block =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; children: Inline[] }
  | { type: 'paragraph'; children: Inline[] }
  | { type: 'list'; ordered: boolean; items: ListItem[] }
  | { type: 'quote'; children: Inline[] }
  | { type: 'code'; text: string }
  | { type: 'table'; header: Inline[][]; rows: Inline[][][] }
  | { type: 'math'; tex: string }
  | { type: 'rule' };

const SAFE_HREF = /^(https?:\/\/|mailto:)/i;
const ESCAPABLE = /[\\`*_[\]()#>+\-.!|$]/;

function isSpace(ch: string | undefined): boolean {
  return ch === undefined || /\s/.test(ch);
}

function findEmphasisClose(text: string, from: number, marker: string): number {
  for (let j = from; j < text.length; j++) {
    if (text[j] !== marker || isSpace(text[j - 1])) continue;
    if (text[j + 1] === marker) {
      j++;
      continue;
    }
    if (marker === '_' && j + 1 < text.length && /\w/.test(text[j + 1])) continue;
    return j;
  }
  return -1;
}

/**
 * End of an inline formula opened by `$` at `from - 1`: the next `$` that follows a non-space and is
 * not followed by a digit (so « 5 $ et 10 $ » or « $5 » stay text), or -1.
 */
function findMathClose(text: string, from: number): number {
  if (isSpace(text[from]) || text[from] === '$') return -1;
  for (let j = from; j < text.length; j++) {
    if (text[j] === '\\') {
      j++;
      continue;
    }
    if (text[j] === '$' && !isSpace(text[j - 1]) && !/\d/.test(text[j + 1] ?? '')) return j;
  }
  return -1;
}

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let buffer = '';
  const flush = () => {
    if (buffer) out.push({ type: 'text', text: buffer });
    buffer = '';
  };

  let i = 0;
  while (i < text.length) {
    const ch = text[i];

    // \( … \) and \[ … \] (LaTeX style), before the escapes that would read them as « ( » and « [ ».
    if (ch === '\\' && (text[i + 1] === '(' || text[i + 1] === '[')) {
      const closer = text[i + 1] === '(' ? '\\)' : '\\]';
      const end = text.indexOf(closer, i + 2);
      if (end > i + 2) {
        flush();
        out.push({ type: 'math', tex: text.slice(i + 2, end).trim(), display: text[i + 1] === '[' });
        i = end + 2;
        continue;
      }
    }

    if (ch === '$' && text[i + 1] === '$') {
      const end = text.indexOf('$$', i + 2);
      if (end > i + 2) {
        flush();
        out.push({ type: 'math', tex: text.slice(i + 2, end).trim(), display: true });
        i = end + 2;
        continue;
      }
    }

    if (ch === '$' && text[i - 1] !== '\\') {
      const end = findMathClose(text, i + 1);
      if (end > i + 1) {
        flush();
        out.push({ type: 'math', tex: text.slice(i + 1, end), display: false });
        i = end + 1;
        continue;
      }
    }

    if (ch === '\\' && ESCAPABLE.test(text[i + 1] ?? '')) {
      buffer += text[i + 1];
      i += 2;
      continue;
    }

    if (ch === '`') {
      const end = text.indexOf('`', i + 1);
      if (end > i + 1) {
        flush();
        out.push({ type: 'code', text: text.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    if ((ch === '*' || ch === '_') && text[i + 1] === ch && !isSpace(text[i + 2])) {
      const end = text.indexOf(ch + ch, i + 2);
      if (end > i + 2) {
        flush();
        out.push({ type: 'strong', children: parseInline(text.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }

    const canOpenUnderscore = ch === '_' && (i === 0 || !/\w/.test(text[i - 1]));
    if ((ch === '*' || canOpenUnderscore) && !isSpace(text[i + 1])) {
      const end = findEmphasisClose(text, i + 1, ch);
      if (end > i + 1) {
        flush();
        out.push({ type: 'em', children: parseInline(text.slice(i + 1, end)) });
        i = end + 1;
        continue;
      }
    }

    if (ch === '[') {
      const match = /^\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/.exec(text.slice(i));
      if (match) {
        flush();
        const children = parseInline(match[1]);
        if (SAFE_HREF.test(match[2])) out.push({ type: 'link', href: match[2], children });
        else out.push(...children);
        i += match[0].length;
        continue;
      }
    }

    buffer += ch;
    i++;
  }
  flush();
  return out;
}

const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const RULE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
const BULLET = /^(\s*)[-*+]\s+(.*)$/;
const ORDERED = /^(\s*)\d+[.)]\s+(.*)$/;
const QUOTE = /^\s{0,3}>\s?(.*)$/;
const FENCE = /^\s{0,3}(```|~~~)/;
const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_SEPARATOR = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const MATH_OPEN = /^\s{0,3}(\$\$|\\\[)(.*)$/;

function splitRow(line: string): Inline[][] {
  return line
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((cell) => parseInline(cell.trim()));
}

function depthOf(indent: string): number {
  return Math.min(5, Math.floor(indent.replace(/\t/g, '  ').length / 2));
}

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let paragraph: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length) blocks.push({ type: 'paragraph', children: parseInline(paragraph.join(' ')) });
    paragraph = [];
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === '') {
      flushParagraph();
      i++;
      continue;
    }

    const fence = FENCE.exec(line);
    if (fence) {
      flushParagraph();
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trimStart().startsWith(fence[1])) code.push(lines[i++]);
      i++; // closing fence (or end of input)
      blocks.push({ type: 'code', text: code.join('\n') });
      continue;
    }

    // Centered formula: $$ … $$ or \[ … \] on one or several lines.
    const math = MATH_OPEN.exec(line);
    if (math) {
      const closer = math[1] === '$$' ? '$$' : '\\]';
      const rest = math[2];
      const sameLine = rest.indexOf(closer);
      if (sameLine >= 0 && rest.slice(sameLine + closer.length).trim() === '') {
        flushParagraph();
        blocks.push({ type: 'math', tex: rest.slice(0, sameLine).trim() });
        i++;
        continue;
      }
      if (sameLine < 0) {
        const body = [rest];
        let j = i + 1;
        while (j < lines.length && !lines[j].includes(closer)) body.push(lines[j++]);
        if (j < lines.length) {
          flushParagraph();
          body.push(lines[j].slice(0, lines[j].indexOf(closer)));
          blocks.push({ type: 'math', tex: body.join('\n').trim() });
          i = j + 1;
          continue;
        }
      }
    }

    const heading = HEADING.exec(line);
    if (heading) {
      flushParagraph();
      blocks.push({
        type: 'heading',
        level: heading[1].length as 1 | 2 | 3 | 4 | 5 | 6,
        children: parseInline(heading[2]),
      });
      i++;
      continue;
    }

    if (RULE.test(line)) {
      flushParagraph();
      blocks.push({ type: 'rule' });
      i++;
      continue;
    }

    if (TABLE_ROW.test(line) && TABLE_SEPARATOR.test(lines[i + 1] ?? '')) {
      flushParagraph();
      const header = splitRow(line);
      const rows: Inline[][][] = [];
      i += 2;
      while (i < lines.length && TABLE_ROW.test(lines[i])) rows.push(splitRow(lines[i++]));
      blocks.push({ type: 'table', header, rows });
      continue;
    }

    if (QUOTE.test(line)) {
      flushParagraph();
      const quoted: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i])) quoted.push(QUOTE.exec(lines[i++])![1]);
      blocks.push({ type: 'quote', children: parseInline(quoted.join(' ')) });
      continue;
    }

    const listMatch = BULLET.exec(line) ?? ORDERED.exec(line);
    if (listMatch) {
      flushParagraph();
      const ordered = !BULLET.test(line);
      const items: ListItem[] = [];
      while (i < lines.length) {
        const item = ordered ? ORDERED.exec(lines[i]) : BULLET.exec(lines[i]);
        if (!item) break;
        items.push({ depth: depthOf(item[1]), children: parseInline(item[2]) });
        i++;
      }
      blocks.push({ type: 'list', ordered, items });
      continue;
    }

    paragraph.push(line.trim());
    i++;
  }
  flushParagraph();
  return blocks;
}
