import type { CSSProperties, ReactNode } from 'react';
import type { JSONContent } from '@tiptap/core';

type ContentNode = JSONContent & {
  attrs?: Record<string, unknown>;
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
};

function safeHref(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const href = value.trim();
  if ((href.startsWith('/') && !href.startsWith('//')) || /^(https?:|mailto:|tel:)/i.test(href)) return href;
  return null;
}

function safeColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  return /^(#[\da-f]{3,8}|rgba?\([\d\s.,%]+\)|[a-z]{3,20})$/i.test(value) ? value : undefined;
}

function safeSize(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  return /^\d{1,3}(px|rem|em|%)$/.test(value) ? value : undefined;
}

function getTextStyle(attrs?: Record<string, unknown>): CSSProperties {
  if (!attrs) return {};
  const style: CSSProperties = {};
  const color = safeColor(attrs.color);
  const backgroundColor = safeColor(attrs.backgroundColor);
  const fontSize = safeSize(attrs.fontSize);
  const indent = Number(attrs.indent);
  const lineHeight = typeof attrs.lineHeight === 'string' && /^(1|1\.\d{1,2}|2)$/.test(attrs.lineHeight)
    ? attrs.lineHeight
    : undefined;
  const fontFamily = typeof attrs.fontFamily === 'string' && /^(var\(--font-[a-z-]+\)|Arial|Tahoma|Georgia|monospace|sans-serif|serif)(,.*)?$/i.test(attrs.fontFamily)
    ? attrs.fontFamily
    : undefined;

  if (color) style.color = color;
  if (backgroundColor) style.backgroundColor = backgroundColor;
  if (fontSize) style.fontSize = fontSize;
  if (lineHeight) style.lineHeight = lineHeight;
  if (fontFamily) style.fontFamily = fontFamily;
  if (Number.isFinite(indent) && indent > 0) style.marginInlineStart = `${Math.min(indent, 4)}rem`;
  return style;
}

function renderText(node: ContentNode, key: string): ReactNode {
  let content: ReactNode = node.text ?? '';

  for (const mark of node.marks ?? []) {
    const attrs = mark.attrs ?? {};
    if (mark.type === 'bold') content = <strong key={key}>{content}</strong>;
    else if (mark.type === 'italic') content = <em key={key}>{content}</em>;
    else if (mark.type === 'underline') content = <u key={key}>{content}</u>;
    else if (mark.type === 'strike') content = <s key={key}>{content}</s>;
    else if (mark.type === 'code') content = <code key={key} className="rounded bg-black/[0.06] px-1 py-0.5 font-mono text-[.9em] dark:bg-white/10">{content}</code>;
    else if (mark.type === 'subscript') content = <sub key={key}>{content}</sub>;
    else if (mark.type === 'superscript') content = <sup key={key}>{content}</sup>;
    else if (mark.type === 'highlight') content = <mark key={key} style={{ backgroundColor: safeColor(attrs.color) ?? '#fff19a' }} className="rounded px-0.5">{content}</mark>;
    else if (mark.type === 'textStyle') content = <span key={key} style={getTextStyle(attrs)}>{content}</span>;
    else if (mark.type === 'link') {
      const href = safeHref(attrs.href);
      content = href
        ? <a key={key} href={href} target={href.startsWith('http') ? '_blank' : undefined} rel={href.startsWith('http') ? 'noopener noreferrer' : undefined} className="text-[#e95725] underline underline-offset-4">{content}</a>
        : content;
    }
  }

  return content;
}

function renderNode(node: ContentNode, key: string): ReactNode {
  if (node.type === 'text') return renderText(node, key);

  const attrs = node.attrs ?? {};
  const children = (node.content ?? []).map((child, index) => renderNode(child as ContentNode, `${key}-${index}`));
  const direction = attrs.textDirection === 'rtl' || attrs.textDirection === 'ltr' || attrs.textDirection === 'auto'
    ? attrs.textDirection
    : undefined;
  const textAlign = attrs.textAlign === 'left' || attrs.textAlign === 'right' || attrs.textAlign === 'center' || attrs.textAlign === 'justify'
    ? attrs.textAlign
    : undefined;
  const style: CSSProperties = { ...getTextStyle(attrs), ...(textAlign ? { textAlign } : {}) };
  const blockProps = { dir: direction, style };

  switch (node.type) {
    case 'doc':
      return <div key={key}>{children}</div>;
    case 'paragraph':
      return <p key={key} {...blockProps} className="my-3 min-h-[1em] leading-8">{children}</p>;
    case 'heading': {
      const level = Number(attrs.level);
      if (level === 1) return <h1 key={key} {...blockProps} className="my-7 text-3xl font-black leading-tight">{children}</h1>;
      if (level === 2) return <h2 key={key} {...blockProps} className="my-6 text-2xl font-extrabold leading-tight">{children}</h2>;
      if (level === 3) return <h3 key={key} {...blockProps} className="my-5 text-xl font-bold leading-tight">{children}</h3>;
      if (level === 4) return <h4 key={key} {...blockProps} className="my-4 text-lg font-bold">{children}</h4>;
      if (level === 5) return <h5 key={key} {...blockProps} className="my-3 text-base font-bold">{children}</h5>;
      return <h6 key={key} {...blockProps} className="my-3 text-sm font-bold">{children}</h6>;
    }
    case 'bulletList':
      return <ul key={key} className="my-4 list-disc space-y-1 pr-7">{children}</ul>;
    case 'orderedList':
      return <ol key={key} className="my-4 list-decimal space-y-1 pr-7">{children}</ol>;
    case 'listItem':
      return <li key={key} className="leading-8">{children}</li>;
    case 'blockquote':
      return <blockquote key={key} className="my-6 border-r-4 border-[#ff5a1f] pr-5 text-[#6f7477] dark:text-white/60">{children}</blockquote>;
    case 'codeBlock':
      return <pre key={key} className="my-5 overflow-x-auto rounded-xl bg-[#171b1d] p-5 text-left text-sm text-white" dir="ltr"><code>{children}</code></pre>;
    case 'horizontalRule':
      return <hr key={key} className="my-8 border-[#e7e2d9] dark:border-white/10" />;
    case 'image': {
      const src = safeHref(attrs.src);
      if (!src) return null;
      const width = safeSize(attrs.width);
      const caption = typeof attrs.caption === 'string' ? attrs.caption : '';
      return (
        <figure key={key} className="my-7 text-center">
          <img src={src} alt={typeof attrs.alt === 'string' ? attrs.alt : ''} title={typeof attrs.title === 'string' ? attrs.title : undefined} style={{ width, maxWidth: '100%' }} className="mx-auto h-auto rounded-xl" loading="lazy" />
          {caption && <figcaption className="mt-3 text-sm text-[#85877f]">{caption}</figcaption>}
        </figure>
      );
    }
    case 'table':
      return <div key={key} className="my-6 overflow-x-auto"><table className="w-full min-w-[480px] border-collapse text-sm">{children}</table></div>;
    case 'tableRow':
      return <tr key={key}>{children}</tr>;
    case 'tableHeader':
      return <th key={key} colSpan={typeof attrs.colspan === 'number' ? attrs.colspan : undefined} rowSpan={typeof attrs.rowspan === 'number' ? attrs.rowspan : undefined} style={{ ...style, backgroundColor: safeColor(attrs.backgroundColor) }} className="border border-[#ded9cf] bg-[#f5f3ed] p-3 text-right font-bold dark:border-white/15 dark:bg-white/[0.06]">{children}</th>;
    case 'tableCell':
      return <td key={key} colSpan={typeof attrs.colspan === 'number' ? attrs.colspan : undefined} rowSpan={typeof attrs.rowspan === 'number' ? attrs.rowspan : undefined} style={{ ...style, backgroundColor: safeColor(attrs.backgroundColor) }} className="border border-[#ded9cf] p-3 dark:border-white/15">{children}</td>;
    default:
      return <div key={key}>{children}</div>;
  }
}

export default function StaticPageContent({ content }: { content: JSONContent }) {
  return (
    <div className="static-page-content break-words text-[#303438] dark:text-white/85">
      {renderNode(content as ContentNode, 'page-content')}
    </div>
  );
}
