import { useMemo } from 'react';
import { parseMarkdown, type Block, type Inline } from '../lib/markdown';
import { MathTex } from './MathTex';

function InlineNodes({ nodes }: { nodes: Inline[] }) {
  return (
    <>
      {nodes.map((node, index) => {
        switch (node.type) {
          case 'text':
            return node.text;
          case 'strong':
            return (
              <strong key={index} className="font-semibold">
                <InlineNodes nodes={node.children} />
              </strong>
            );
          case 'em':
            return (
              <em key={index}>
                <InlineNodes nodes={node.children} />
              </em>
            );
          case 'code':
            return (
              <code key={index} className="rounded-md border border-border bg-surface-sunken px-1.5 py-0.5 font-mono text-[0.88em] text-text">
                {node.text}
              </code>
            );
          case 'math':
            return <MathTex key={index} tex={node.tex} display={node.display} />;
          case 'link':
            return (
              <a key={index} href={node.href} target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary">
                <InlineNodes nodes={node.children} />
              </a>
            );
        }
      })}
    </>
  );
}

const headingClasses = ['text-2xl tracking-tight', 'text-xl tracking-tight', 'text-lg', 'text-base', 'text-base', 'text-sm'];

/** `compact`: tight spacing, for a preview of a few lines (P2-M21). */
function BlockNode({ block, compact = false }: { block: Block; compact?: boolean }) {
  switch (block.type) {
    case 'heading': {
      const Tag = `h${block.level}` as const;
      return (
        <Tag className={`mt-6 mb-2 font-bold text-brand first:mt-0 ${headingClasses[block.level - 1]}`}>
          <InlineNodes nodes={block.children} />
        </Tag>
      );
    }
    case 'paragraph':
      return (
        <p className={`${compact ? 'my-1' : 'my-2.5'} leading-relaxed`}>
          <InlineNodes nodes={block.children} />
        </p>
      );
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul';
      return (
        <Tag className={`${compact ? 'my-1' : 'my-2.5'} pl-5 marker:text-primary ${block.ordered ? 'list-decimal' : 'list-disc'}`}>
          {block.items.map((item, index) => (
            <li key={index} style={{ marginLeft: `${item.depth * 1.25}rem` }} className={`${compact ? 'my-0.5' : 'my-1'} leading-relaxed`}>
              <InlineNodes nodes={item.children} />
            </li>
          ))}
        </Tag>
      );
    }
    case 'quote':
      return (
        <blockquote className={`${compact ? 'my-1' : 'my-4'} rounded-r-control border-l-2 border-primary/60 bg-primary-soft/40 py-2 pl-4 pr-3 text-text`}>
          <InlineNodes nodes={block.children} />
        </blockquote>
      );
    case 'code':
      return (
        <pre className="my-4 overflow-x-auto rounded-control border border-border bg-surface-sunken p-4 font-mono text-[0.85rem] leading-relaxed">
          <code>{block.text}</code>
        </pre>
      );
    case 'table':
      return (
        <div className="my-4 overflow-x-auto rounded-control border border-border">
          <table className="w-full border-collapse text-sm tabular-nums">
            <thead>
              <tr>
                {block.header.map((cell, index) => (
                  <th key={index} className="border-b border-border bg-surface-sunken px-3 py-2 text-left font-semibold text-brand">
                    <InlineNodes nodes={cell} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, index) => (
                    <td key={index} className="border-t border-border px-3 py-2 align-top">
                      <InlineNodes nodes={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'math':
      return <MathTex tex={block.tex} display />;
    case 'rule':
      return <hr className="my-6 border-border" />;
  }
}

const SIZE_CLASSES = {
  normal: 'text-[0.9375rem]',
  /** Full-screen reading (P2-M21): a little larger, for long courses. */
  large: 'text-base leading-relaxed md:text-[1.0625rem]',
  /** A flashcard (P2-M28): read at arm's length, a few lines at most. */
  card: 'text-xl font-medium leading-relaxed md:text-2xl',
};

/** Renders Markdown as React elements only (no raw HTML). */
export function Markdown({ source, size = 'normal' }: { source: string; size?: keyof typeof SIZE_CLASSES }) {
  const blocks = useMemo(() => parseMarkdown(source), [source]);
  return (
    <div className={`${SIZE_CLASSES[size]} text-text`}>
      {blocks.map((block, index) => (
        <BlockNode key={index} block={block} />
      ))}
    </div>
  );
}

/**
 * A few blocks already cut by `excerpt` (P2-M21), in small muted text with tight spacing. Still React elements
 * only; links have been turned into text by `excerpt`.
 */
export function MarkdownPreview({ blocks, className = '' }: { blocks: Block[]; className?: string }) {
  return (
    <div className={`text-sm text-muted ${className}`}>
      {blocks.map((block, index) => (
        <BlockNode key={index} block={block} compact />
      ))}
    </div>
  );
}
