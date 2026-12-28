import React, { useState } from 'react';
import { ExternalLink, ImageOff, Info } from 'lucide-react';
import { isSafeHttpUrl } from '../types/cms';

export interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface MarkdownSectionBlock {
  heading: string;
  level: 1 | 2 | 3 | 4;
  body: string;
}

export interface DeduplicationOptions {
  shortSummary?: string;
  hasStructuredDates?: boolean;
  hasStructuredEligibility?: boolean;
  hasStructuredAge?: boolean;
  hasStructuredFee?: boolean;
  hasStructuredDocs?: boolean;
  hasStructuredSelection?: boolean;
  hasStructuredHowToApply?: boolean;
  hasStructuredOfficialLinks?: boolean;
  hasStructuredFaqs?: boolean;
  structuredRawTexts?: {
    dates?: string;
    eligibility?: string;
    docs?: string;
    howToApply?: string;
    selection?: string;
  };
}

/**
 * Strips any stray raw Markdown symbols (`#`, `**`, `__`, backticks, leading bullets)
 * for plain-text contexts like headings, TOC labels, breadcrumbs, or cards.
 */
export function stripRawMarkdownSymbols(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*/g, '')
    .replace(/#{2,}/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Normalizes legacy & AI-generated markdown strings so stray `#`/`##`/`###` markers
 * attached mid-line or lacking a trailing space always split into clean blocks.
 */
export function normalizeLegacyMarkdown(raw?: string | null): string {
  if (!raw) return '';
  let text = raw.replace(/\r\n/g, '\n');

  // Remove stray HTML tags safely (never render raw HTML)
  text = text.replace(/<\/?(?:p|br|div|span|strong|b|em|i|h[1-6]|ul|ol|li)\b[^>]*>/gi, (tag) => {
    if (/^<br\s*\/?>$/i.test(tag) || /^<\/(?:p|div|li|h[1-6])>$/i.test(tag)) return '\n';
    return '';
  });

  // Break inline " ## Heading" or " ### Heading" glued onto the end of a sentence or colon
  text = text.replace(/([।.!?:])\s+(#{1,4}\s*[^\n#]+)/g, '$1\n\n$2');
  // Ensure space after leading markdown heading markers ("##शीर्षक" -> "## शीर्षक")
  text = text.replace(/^(#{1,6})([^\s#])/gm, '$1 $2');
  // Break inline "Step 1:" / "Step 2:" / "चरण 1:" glued onto the same line
  text = text.replace(/([।.!?:])\s+((?:Step|चरण)\s*\d+\s*[:.)-])/gi, '$1\n$2');
  // Break inline numbered chains like "1. ...। 2. ...।" inside a single paragraph
  text = text.replace(/([।.!?])\s+(\d+[.)]\s+)/g, '$1\n$2');
  // Break inline " • " bullet chains into vertical "- " bullet lines
  text = text.replace(/\s*•\s+/g, '\n- ');
  // Convert lone "• " bullets to "- " for consistent rendering
  text = text.replace(/^(\s*)•\s+/gm, '$1- ');
  // Normalize excessive blank lines
  text = text.replace(/\n{3,}/g, '\n\n');

  return text.trim();
}

export function slugifyHeading(text: string, index: number): string {
  const cleaned = stripRawMarkdownSymbols(text)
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

function tokenizeForOverlap(text: string): Set<string> {
  const cleaned = stripRawMarkdownSymbols(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ');
  return new Set(
    cleaned
      .split(/\s+/)
      .filter((t) => t.length >= 3)
  );
}

function computeOverlapRatio(a: string, b: string): number {
  const tokensA = tokenizeForOverlap(a);
  const tokensB = tokenizeForOverlap(b);
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let shared = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) shared += 1;
  }
  return shared / Math.min(tokensA.size, tokensB.size);
}

function splitMarkdownIntoSections(rawContent: string): MarkdownSectionBlock[] {
  const normalized = normalizeLegacyMarkdown(rawContent);
  if (!normalized) return [];

  const lines = normalized.split('\n');
  const sections: MarkdownSectionBlock[] = [];
  let current: MarkdownSectionBlock = { heading: '', level: 2, body: '' };
  const bodyBuf: string[] = [];

  const flush = () => {
    const body = bodyBuf.join('\n').trim();
    if (current.heading || body) {
      sections.push({ heading: current.heading, level: current.level, body });
    }
    bodyBuf.length = 0;
  };

  for (const line of lines) {
    const m = line.trim().match(/^(#{1,4})\s+(.+)$/);
    if (m) {
      flush();
      current = {
        heading: stripRawMarkdownSymbols(m[2]),
        level: Math.min(4, Math.max(1, m[1].length)) as 1 | 2 | 3 | 4,
        body: ''
      };
    } else {
      bodyBuf.push(line);
    }
  }
  flush();
  return sections;
}

const INTRO_HEADING_RE = /(संक्षिप्त परिचय|परिचय|प्रस्तावना|introduction|overview|brief intro|मुख्य अपडेट|ताज़ा अपडेट)/i;
const DATES_HEADING_RE = /(महत्वपूर्ण तिथ|important dates|key dates|आवेदन तिथ|exam date)/i;
const DOCS_HEADING_RE = /(आवश्यक दस्तावेज|जरूरी दस्तावेज|required documents|documents required)/i;
const HOWTO_HEADING_RE = /(आवेदन प्रक्रिया|आवेदन कैसे करें|ऑनलाइन आवेदन कैसे|डाउनलोड कैसे करें|चेक कैसे करें|how to apply|how to download|how to check|application process)/i;
const LINKS_HEADING_RE = /(महत्वपूर्ण आधिकारिक लिंक|आधिकारिक लिंक|important official links|official links|direct link)/i;
const ELIGIBILITY_HEADING_RE = /(पात्रता|शैक्षणिक योग्यता|योग्यता|eligibility|qualification)/i;
const FEE_AGE_HEADING_RE = /(आवेदन शुल्क|शुल्क विवरण|application fee|आयु सीमा|age limit)/i;
const SELECTION_HEADING_RE = /(चयन प्रक्रिया|सत्यापन एवं भुगतान|संस्थान सत्यापन|selection process|verification process)/i;
const FAQ_HEADING_RE = /(अक्सर पूछे जाने वाले|faqs?|frequently asked)/i;
const CONCLUSION_HEADING_RE = /(निष्कर्ष|conclusion|अंतिम सलाह)/i;

/**
 * Deduplicates redundant markdown sections in legacy, AI-generated, and draft posts
 * WITHOUT deleting any genuine unique information or altering stored Firestore data.
 */
export function deduplicateArticleContent(
  rawContent: string,
  options: DeduplicationOptions
): string {
  const sections = splitMarkdownIntoSections(rawContent);
  if (sections.length === 0) return '';

  const kept: MarkdownSectionBlock[] = [];
  const summaryText = options.shortSummary || '';

  for (let i = 0; i < sections.length; i += 1) {
    const sec = sections[i];
    const h = sec.heading.trim();
    const b = sec.body.trim();
    const isEmptyOrPlaceholder =
      !b ||
      /^(अभी आधिकारिक पुष्टि उपलब्ध नहीं है।?|official confirmation not available\.?)$/i.test(b);

    // Drop duplicate intro if nearly identical to the top Introduction box
    if (
      summaryText &&
      ((i === 0 && !h) || INTRO_HEADING_RE.test(h)) &&
      b.length <= summaryText.length * 1.45 &&
      computeOverlapRatio(b, summaryText) >= 0.62
    ) {
      continue;
    }

    // Drop duplicate Conclusion if it merely repeats the intro summary
    if (
      CONCLUSION_HEADING_RE.test(h) &&
      summaryText &&
      computeOverlapRatio(b, summaryText) >= 0.65
    ) {
      continue;
    }

    // Drop redundant structured-mirror sections ONLY when the structured section is shown
    // AND the markdown block is not significantly richer than the structured field.
    if (h && options.hasStructuredDates && DATES_HEADING_RE.test(h)) {
      const ref = options.structuredRawTexts?.dates || '';
      if (isEmptyOrPlaceholder || b.length <= 280 || computeOverlapRatio(b, ref) >= 0.55) {
        continue;
      }
    }

    if (h && options.hasStructuredDocs && DOCS_HEADING_RE.test(h)) {
      const ref = options.structuredRawTexts?.docs || '';
      if (isEmptyOrPlaceholder || b.length <= ref.length * 1.35 || computeOverlapRatio(b, ref) >= 0.55) {
        continue;
      }
    }

    if (h && options.hasStructuredHowToApply && HOWTO_HEADING_RE.test(h)) {
      const ref = options.structuredRawTexts?.howToApply || '';
      // Keep the markdown section ONLY if it is genuinely MORE detailed than the structured field!
      const mdStepCount = (b.match(/(?:step\s*\d+|चरण\s*\d+|\n\d+[.)])/gi) || []).length;
      const structStepCount = (ref.match(/(?:step\s*\d+|चरण\s*\d+|\n\d+[.)])/gi) || []).length;
      if (isEmptyOrPlaceholder || (mdStepCount <= structStepCount && b.length <= ref.length * 1.25)) {
        continue;
      }
    }

    if (h && options.hasStructuredOfficialLinks && LINKS_HEADING_RE.test(h)) {
      // Official links box is always rendered clearly right after the application process
      continue;
    }

    if (h && options.hasStructuredEligibility && ELIGIBILITY_HEADING_RE.test(h)) {
      const ref = options.structuredRawTexts?.eligibility || '';
      if (isEmptyOrPlaceholder || (b.length <= ref.length * 1.35 && computeOverlapRatio(b, ref) >= 0.58)) {
        continue;
      }
    }

    if (h && (options.hasStructuredAge || options.hasStructuredFee) && FEE_AGE_HEADING_RE.test(h)) {
      if (isEmptyOrPlaceholder || b.length <= 180) {
        continue;
      }
    }

    if (h && options.hasStructuredSelection && SELECTION_HEADING_RE.test(h)) {
      const ref = options.structuredRawTexts?.selection || '';
      if (isEmptyOrPlaceholder || (b.length <= ref.length * 1.35 && computeOverlapRatio(b, ref) >= 0.58)) {
        continue;
      }
    }

    if (h && options.hasStructuredFaqs && FAQ_HEADING_RE.test(h)) {
      continue;
    }

    // Deduplicate identical consecutive or repeated headings within the same article body
    if (
      h &&
      kept.some((k) => k.heading.toLowerCase() === h.toLowerCase() && computeOverlapRatio(k.body, b) >= 0.6)
    ) {
      continue;
    }

    kept.push(sec);
  }

  return kept
    .map((sec) => {
      const prefix = sec.heading ? `${'#'.repeat(Math.min(3, Math.max(2, sec.level)))} ${sec.heading}\n` : '';
      return `${prefix}${sec.body}`.trim();
    })
    .filter(Boolean)
    .join('\n\n');
}

export function extractTocFromMarkdown(content: string): TocItem[] {
  const normalized = normalizeLegacyMarkdown(content);
  if (!normalized) return [];
  const items: TocItem[] = [];
  const lines = normalized.split('\n');
  let idx = 0;

  for (const raw of lines) {
    const m = raw.trim().match(/^#{1,2}\s+(.+)$/);
    if (m) {
      const text = stripRawMarkdownSymbols(m[1]);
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
  // Handle markdown links, bold, italic, inline code, and bare https:// URLs safely
  const pattern =
    /(\[[^\]]+\]\([^)\s]+\)|\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*\s][^*]*\*|https?:\/\/[^\s)<>]+)/g;
  const parts = text.split(pattern);

  return parts.map((part, i) => {
    if (!part) return null;

    // [label](url)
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
              <span>{stripRawMarkdownSymbols(label)}</span>
              <ExternalLink className="w-3 h-3 shrink-0 opacity-80" />
            </a>
          );
        }
        return <span key={i}>{stripRawMarkdownSymbols(label)}</span>;
      }
    }

    // Bare URL (auto-linkified safely)
    if (/^https?:\/\//i.test(part)) {
      const cleanUrl = part.replace(/[।.,;:'"]+$/, '');
      const trailing = part.slice(cleanUrl.length);
      if (isSafeHttpUrl(cleanUrl)) {
        return (
          <React.Fragment key={i}>
            <a
              href={cleanUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-semibold text-blue-700 dark:text-sky-400 underline decoration-blue-300 dark:decoration-sky-700 underline-offset-2 hover:text-[#0B235B] dark:hover:text-sky-300 break-all"
            >
              <span>{cleanUrl}</span>
              <ExternalLink className="w-3 h-3 shrink-0 opacity-80" />
            </a>
            {trailing}
          </React.Fragment>
        );
      }
    }

    // **bold** or __bold__
    if (
      ((part.startsWith('**') && part.endsWith('**')) ||
        (part.startsWith('__') && part.endsWith('__'))) &&
      part.length > 4
    ) {
      return (
        <strong key={i} className="font-bold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }

    // `code`
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <span
          key={i}
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[0.92em] font-semibold text-[#0B235B] dark:text-yellow-300"
        >
          {part.slice(1, -1)}
        </span>
      );
    }

    // *italic*
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={i} className="italic text-slate-800 dark:text-slate-200">
          {part.slice(1, -1)}
        </em>
      );
    }

    // Clean any unmatched leftover "**" or "###" tokens so raw markdown symbols never show
    return (
      <React.Fragment key={i}>
        {part.replace(/\*\*/g, '').replace(/(^|\s)#{2,4}\s*/g, '$1')}
      </React.Fragment>
    );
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

const isStepHeaderLine = (line: string) =>
  /^(?:step\s*\d+|चरण\s*\d+)\s*[:.)-]/i.test(stripRawMarkdownSymbols(line));

export const RichMarkdownArticle: React.FC<{
  content: string;
}> = ({ content }) => {
  const normalized = normalizeLegacyMarkdown(content);
  const lines = normalized.split('\n');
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

    // Headings H1 / H2 / H3 / H4 (handles missing space after normalization)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const cleanHeading = stripRawMarkdownSymbols(headingMatch[2]);
      if (level <= 2) {
        const id = slugifyHeading(cleanHeading, tocIdx);
        tocIdx += 1;
        nodes.push(
          <h2
            key={`h2-${i}`}
            id={id}
            className="scroll-mt-24 text-lg sm:text-xl font-extrabold text-[#0B235B] dark:text-yellow-300 pt-5 pb-2 border-b border-slate-200 dark:border-slate-800 [text-wrap:balance] break-words"
          >
            {cleanHeading}
          </h2>
        );
      } else {
        nodes.push(
          <h3
            key={`h3-${i}`}
            className="scroll-mt-24 text-base sm:text-[17px] font-bold text-slate-900 dark:text-white pt-3 break-words"
          >
            {cleanHeading}
          </h3>
        );
      }
      i += 1;
      continue;
    }

    // Vertical Step Block inside article markdown (Step 1: ... + nested bullet lines)
    if (isStepHeaderLine(trimmed)) {
      const stepHeader = stripRawMarkdownSymbols(trimmed);
      const stepBullets: string[] = [];
      i += 1;
      while (i < lines.length) {
        const next = lines[i].trim();
        if (!next) {
          i += 1;
          break;
        }
        if (/^[-*•]\s+/.test(next)) {
          stepBullets.push(next.replace(/^[-*•]\s+/, '').trim());
          i += 1;
        } else if (!isStepHeaderLine(next) && !/^#{1,4}\s+/.test(next) && !isTableRowLine(next)) {
          stepBullets.push(next);
          i += 1;
        } else {
          break;
        }
      }
      nodes.push(
        <div
          key={`step-${i}`}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/75 dark:bg-slate-800/45 p-4 space-y-2"
        >
          <p className="text-sm sm:text-[15.5px] font-extrabold text-[#0B235B] dark:text-yellow-300 break-words">
            {stepHeader}
          </p>
          {stepBullets.length > 0 && (
            <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-[15px] text-slate-800 dark:text-slate-200 leading-relaxed break-words marker:text-[#0B235B] dark:marker:text-yellow-400">
              {stepBullets.map((sb, sbi) => (
                <li key={sbi}>{renderInlineFormatted(sb)}</li>
              ))}
            </ul>
          )}
        </div>
      );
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
            <table className="w-full min-w-[380px] text-left text-xs sm:text-sm border-collapse tabular-nums">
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
          className="list-disc pl-5 sm:pl-6 space-y-2 text-[15px] sm:text-base text-slate-800 dark:text-slate-200 leading-[1.78] break-words marker:text-[#0B235B] dark:marker:text-yellow-400"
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
          className="list-decimal pl-5 sm:pl-6 space-y-2 text-[15px] sm:text-base text-slate-800 dark:text-slate-200 leading-[1.78] break-words marker:font-bold marker:text-[#0B235B] dark:marker:text-yellow-400"
        >
          {listItems.map((item, li) => (
            <li key={li}>{renderInlineFormatted(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    // Default Paragraph — automatically split overly long single-wall paragraphs into short 2-sentence vertical blocks
    if (trimmed.length > 320 && /[।!?]/.test(trimmed)) {
      const sentences = trimmed.match(/[^।!?]+[।!?]*/g) || [trimmed];
      if (sentences.length >= 3) {
        const chunks: string[] = [];
        let buf = '';
        sentences.forEach((s, idx) => {
          buf += (buf ? ' ' : '') + s.trim();
          if ((idx + 1) % 2 === 0 || idx === sentences.length - 1 || buf.length >= 240) {
            if (buf.trim()) chunks.push(buf.trim());
            buf = '';
          }
        });
        chunks.forEach((chunk, ci) => {
          nodes.push(
            <p
              key={`p-${i}-${ci}`}
              className="text-[15.5px] sm:text-[16.5px] text-slate-800 dark:text-slate-200 leading-[1.82] break-words"
            >
              {renderInlineFormatted(chunk)}
            </p>
          );
        });
        i += 1;
        continue;
      }
    }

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
