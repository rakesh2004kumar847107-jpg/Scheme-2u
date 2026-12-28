import React, { useState } from 'react';
import { ExternalLink, ImageOff, Info } from 'lucide-react';
import { isSafeHttpUrl } from '../types/cms';

export interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

export function slugifyHeading(text: string, index: number): string {
  const cleaned = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 64);
  return cleaned ? `sec-${index}-${cleaned}` : `sec-${index}`;
}

export function estimateReadingTimeMinutes(...parts: (string | undefined | null)[]): number {
  const combined = parts
    .filter((p): p is string => Boolean(p && p.trim()))
    .join(' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/[#*_>`|-]/g, ' ');
  const words = combined
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean).length;
  if (words === 0) return 1;
  return Math.max(1, Math.round(words / 200));
}

export function extractTocFromMarkdown(content: string): TocItem[] {
  if (!content || !content.trim()) return [];
  const items: TocItem[] = [];
  const lines = content.split(/\r?\n/);
  let idx = 0;

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (trimmed.startsWith('## ') && !trimmed.startsWith('### ')) {
      const text = trimmed.replace(/^##\s+/, '').replace(/\*\*/g, '').trim();
      if (text) {
        items.push({ id: slugifyHeading(text, idx), text, level: 2 });
        idx += 1;
      }
    }
  }
  return items;
}

const InlineMarkdownImage: React.FC<{
  src: string;
  alt: string;
  caption?: string;
}> = ({ src, alt, caption }) => {
  const [failed, setFailed] = useState(false);

  if (!isSafeHttpUrl(src) || failed) {
    return (
      <figure className="my-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-6 flex flex-col items-center justify-center text-center gap-2">
        <ImageOff className="w-6 h-6 text-slate-400" />
        <figcaption className="text-xs text-slate-500 dark:text-slate-400">
          {caption || alt || 'छवि लोड नहीं हो सकी'}
        </figcaption>
      </figure>
    );
  }

  return (
    <figure className="my-6 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 overflow-hidden">
      <div className="w-full aspect-video flex items-center justify-center bg-slate-100/70 dark:bg-slate-900 overflow-hidden">
        <img
          src={src}
          alt={alt || caption || 'Article visual'}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-contain block"
        />
      </div>
      {(caption || alt) && (
        <figcaption className="px-3.5 py-2 text-xs text-slate-600 dark:text-slate-400 border-t border-slate-200/80 dark:border-slate-800 text-center">
          {caption || alt}
        </figcaption>
      )}
    </figure>
  );
};

export function renderInlineFormatted(text: string): React.ReactNode {
  // Tokenize safe markdown: **bold**, *italic*, `code`, [label](url)
  const pattern = /(\[[^\]]+\]\([^)\s]+\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g;
  const parts = text.split(pattern);

  return parts.map((part, i) => {
    if (!part) return null;

    if (part.startsWith('[') && part.includes('](') && part.endsWith(')')) {
      const m = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      if (m) {
        const [, label, href] = m;
        if (isSafeHttpUrl(href)) {
          return (
            <a
              key={i}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-semibold text-blue-700 dark:text-sky-400 underline decoration-blue-300 dark:decoration-sky-700 underline-offset-2 hover:text-[#0B235B] dark:hover:text-sky-300 break-words"
            >
              <span>{label}</span>
              <ExternalLink className="w-3 h-3 shrink-0 opacity-80" />
            </a>
          );
        }
        return <span key={i}>{label}</span>;
      }
    }

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-bold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={i}
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[0.9em] font-mono text-[#0B235B] dark:text-yellow-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={i} className="italic text-slate-800 dark:text-slate-200">
          {part.slice(1, -1)}
        </em>
      );
    }

    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

const isTableRowLine = (line: string) => {
  const t = line.trim();
  return t.startsWith('|') && t.includes('|', 1);
};

const isTableDividerLine = (line: string) => {
  const t = line.trim();
  return /^\|?[\s:-]+(\|[\s:-]+)+\|?$/.test(t);
};

const parseTableCells = (line: string): string[] =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());

export const RichMarkdownArticle: React.FC<{
  content: string;
}> = ({ content }) => {
  const lines = content.split(/\r?\n/);
  const nodes: React.ReactNode[] = [];
  let i = 0;
  let tocIdx = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Horizontal divider
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      nodes.push(<hr key={`hr-${i}`} className="my-5 border-slate-200 dark:border-slate-800" />);
      i += 1;
      continue;
    }

    // Standalone markdown image: ![alt|caption](https://...)
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (imgMatch) {
      const [, rawAlt, imgUrl] = imgMatch;
      const [altPart, captionPart] = rawAlt.split('|').map((s) => s.trim());
      nodes.push(
        <InlineMarkdownImage
          key={`img-${i}`}
          src={imgUrl}
          alt={altPart || captionPart || ''}
          caption={captionPart || altPart || undefined}
        />
      );
      i += 1;
      continue;
    }

    // H2 heading (linked to TOC)
    if (trimmed.startsWith('## ') && !trimmed.startsWith('### ')) {
      const headingText = trimmed.replace(/^##\s+/, '').trim();
      const plainText = headingText.replace(/\*\*/g, '').trim();
      const id = slugifyHeading(plainText, tocIdx);
      tocIdx += 1;
      nodes.push(
        <h2
          key={`h2-${i}`}
          id={id}
          className="scroll-mt-24 text-lg sm:text-xl font-extrabold text-[#0B235B] dark:text-yellow-300 pt-5 pb-2 border-b border-slate-200 dark:border-slate-800 [text-wrap:balance] break-words"
        >
          {renderInlineFormatted(headingText)}
        </h2>
      );
      i += 1;
      continue;
    }

    // H3 heading
    if (trimmed.startsWith('### ')) {
      const headingText = trimmed.replace(/^###\s+/, '').trim();
      nodes.push(
        <h3
          key={`h3-${i}`}
          className="scroll-mt-24 text-base sm:text-[17px] font-bold text-slate-900 dark:text-white pt-3 break-words"
        >
          {renderInlineFormatted(headingText)}
        </h3>
      );
      i += 1;
      continue;
    }

    // Markdown Table
    if (isTableRowLine(trimmed)) {
      const tableLines: string[] = [];
      while (i < lines.length && isTableRowLine(lines[i])) {
        tableLines.push(lines[i].trim());
        i += 1;
      }
      if (tableLines.length >= 2) {
        const hasDivider = isTableDividerLine(tableLines[1]);
        const headerCells = hasDivider ? parseTableCells(tableLines[0]) : [];
        const bodyRows = (hasDivider ? tableLines.slice(2) : tableLines)
          .filter((r) => !isTableDividerLine(r))
          .map(parseTableCells);
        nodes.push(
          <div
            key={`tbl-${i}`}
            className="my-4 w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700"
          >
            <table className="w-full min-w-[420px] text-left text-xs sm:text-sm border-collapse tabular-nums">
              {headerCells.length > 0 && (
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800/90 text-[#0B235B] dark:text-yellow-300 border-b border-slate-200 dark:border-slate-700">
                    {headerCells.map((cell, ci) => (
                      <th key={ci} className="px-3.5 py-2.5 font-extrabold whitespace-nowrap">
                        {renderInlineFormatted(cell)}
                      </th>
                    ))}
                  </tr>
                </thead>
              )}
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                {bodyRows.map((row, ri) => (
                  <tr
                    key={ri}
                    className={
                      ri % 2 === 1
                        ? 'bg-slate-50/70 dark:bg-slate-900/50'
                        : 'bg-white dark:bg-slate-900'
                    }
                  >
                    {row.map((cell, ci) => (
                      <td
                        key={ci}
                        className="px-3.5 py-2.5 text-slate-800 dark:text-slate-200 align-top break-words"
                      >
                        {renderInlineFormatted(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }
    }

    // Callout / Info Box (> lines — clean all-around border, zero thick left stripe)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      nodes.push(
        <aside
          key={`qt-${i}`}
          className="my-4 p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/35 border border-blue-200/90 dark:border-blue-900/70 flex items-start gap-2.5 text-sm text-slate-800 dark:text-slate-200 leading-relaxed"
        >
          <Info className="w-4 h-4 text-[#0B235B] dark:text-sky-400 shrink-0 mt-1" />
          <div className="space-y-1.5 min-w-0 flex-1 break-words">
            {quoteLines.map((ql, qi) =>
              ql ? <p key={qi}>{renderInlineFormatted(ql)}</p> : null
            )}
          </div>
        </aside>
      );
      continue;
    }

    // Bullet List
    if (/^[-*•]\s+/.test(trimmed)) {
      const listItems: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i += 1;
      }
      nodes.push(
        <ul
          key={`ul-${i}`}
          className="list-disc pl-5 sm:pl-6 space-y-2 text-[15px] sm:text-base text-slate-800 dark:text-slate-200 leading-[1.75] break-words marker:text-[#0B235B] dark:marker:text-yellow-400"
        >
          {listItems.map((item, li) => (
            <li key={li}>{renderInlineFormatted(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered List
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const listItems: string[] = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
        i += 1;
      }
      nodes.push(
        <ol
          key={`ol-${i}`}
          className="list-decimal pl-5 sm:pl-6 space-y-2 text-[15px] sm:text-base text-slate-800 dark:text-slate-200 leading-[1.75] break-words marker:font-bold marker:text-[#0B235B] dark:marker:text-yellow-400"
        >
          {listItems.map((item, li) => (
            <li key={li}>{renderInlineFormatted(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Default Paragraph
    nodes.push(
      <p
        key={`p-${i}`}
        className="text-[15.5px] sm:text-[16.5px] text-slate-800 dark:text-slate-200 leading-[1.82] break-words"
      >
        {renderInlineFormatted(trimmed)}
      </p>
    );
    i += 1;
  }

  return <div className="space-y-3.5">{nodes}</div>;
};
