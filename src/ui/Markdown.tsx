import { useMemo } from 'react';
import { parseMarkdown, type Block, type Inline } from '../lib/markdown';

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
              <code key={index} className="rounded bg-background px-1 py-0.5 font-mono text-[0.9em]">
                {node.text}
              </code>
            );
          case 'link':
            return (
              <a key={index} href={node.href} target="_blank" rel="noopener noreferrer" className="text-primary underline">
                <InlineNodes nodes={node.children} />
              </a>
            );
        }
      })}
    </>
  );
}

const headingClasses = ['text-2xl', 'text-xl', 'text-lg', 'text-base', 'text-base', 'text-sm'];

function BlockNode({ block }: { block: Block }) {
  switch (block.type) {
    case 'heading': {
      const Tag = `h${block.level}` as const;
      return (
        <Tag className={`mt-5 mb-2 font-bold first:mt-0 ${headingClasses[block.level - 1]}`}>
          <InlineNodes nodes={block.children} />
        </Tag>
      );
    }
    case 'paragraph':
      return (
        <p className="my-2 leading-relaxed">
          <InlineNodes nodes={block.children} />
        </p>
      );
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul';
      return (
        <Tag className={`my-2 pl-5 ${block.ordered ? 'list-decimal' : 'list-disc'}`}>
          {block.items.map((item, index) => (
            <li key={index} style={{ marginLeft: `${item.depth * 1.25}rem` }} className="my-0.5">
              <InlineNodes nodes={item.children} />
            </li>
          ))}
        </Tag>
      );
    }
    case 'quote':
      return (
        <blockquote className="my-3 border-l-4 border-primary-soft pl-3 text-muted">
          <InlineNodes nodes={block.children} />
        </blockquote>
      );
    case 'code':
      return (
        <pre className="my-3 overflow-x-auto rounded-control bg-background p-3 font-mono text-sm">
          <code>{block.text}</code>
        </pre>
      );
    case 'table':
      return (
        <div className="my-3 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                {block.header.map((cell, index) => (
                  <th key={index} className="border border-border bg-background px-2 py-1 text-left font-semibold">
                    <InlineNodes nodes={cell} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, index) => (
                    <td key={index} className="border border-border px-2 py-1 align-top">
                      <InlineNodes nodes={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'rule':
      return <hr className="my-4 border-border" />;
  }
}

/** Renders Markdown as React elements only (no raw HTML). */
export function Markdown({ source }: { source: string }) {
  const blocks = useMemo(() => parseMarkdown(source), [source]);
  return (
    <div className="text-sm text-text">
      {blocks.map((block, index) => (
        <BlockNode key={index} block={block} />
      ))}
    </div>
  );
}
