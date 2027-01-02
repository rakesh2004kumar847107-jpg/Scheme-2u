import React, { useState } from 'react';
import { ExternalLink, ImageOff, Info } from 'lucide-react';
import { isSafeHttpUrl } from '../types/cms';
import { stripMissingConfirmationLines } from './postStructure';
import {
  sanitizeArticleMarkdown,
  isTableDividerLineStrict,
  isRecognizedOfficialPortalUrl
} from './articleSanitizer';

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
  return sanitizeArticleMarkdown(raw).cleaned;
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
const LINKS_HEADING_RE =
  /(महत्वपूर्ण\s*(?:आधिकारिक|डाउनलोड|डायरेक्ट|उपयोगी)?\s*(?:एवं|व|और|&)?\s*(?:डायरेक्ट\s*)?लिंक|आधिकारिक\s*लिंक|डाउनलोड\s*(?:एवं|व|और|&)?\s*(?:डायरेक्ट\s*)?लिंक|डायरेक्ट\s*लिंक|important\s*(?:official|download|direct|useful)?\s*links|official\s*links|direct\s*(?:download\s*)?links|download\s*links|useful\s*links)/i;
const ELIGIBILITY_HEADING_RE = /(पात्रता|शैक्षणिक योग्यता|योग्यता|eligibility|qualification)/i;
const FEE_AGE_HEADING_RE = /(आवेदन शुल्क|शुल्क विवरण|application fee|आयु सीमा|age limit)/i;
const SELECTION_HEADING_RE = /(चयन प्रक्रिया|सत्यापन एवं भुगतान|संस्थान सत्यापन|selection process|verification process)/i;
const FAQ_HEADING_RE = /(अक्सर पूछे जाने वाले|faqs?|frequently asked)/i;
const CONCLUSION_HEADING_RE = /(निष्कर्ष|conclusion|अंतिम सलाह)/i;
const REFERENCES_HEADING_RE =
  /^(?:[\d०-९]+[.)]\s*)?(?:आधिकारिक\s+)?(?:संदर्भ(?:\s*(?:लिंक|स्रोत|सूची))?(?:\s*(?:एवं|व|और|&)\s*(?:लिंक|स्रोत|आधिकारिक\s*स्रोत))?|references?(?:\s*links?)?(?:\s*(?:and|&)\s*(?:links?|sources?))?|official\s+sources?(?:\s*(?:and|&)\s*references?)?|sources?\s*(?:and|&)\s*references?)(?:\s*\([^)]{0,40}\))?\s*[:\-–—]?\s*$/i;
const VERIFICATION_NOTES_HEADING_RE =
  /^(?:[\d०-९]+[.)]\s*)?(?:(?:संपादित|संपादकीय)(?:\s*(?:एवं|व|और|&)\s*सत्यापन)?\s*नोट्स?|(?:edited|editorial)(?:\s*(?:and|&)\s*verification)?\s*notes?)(?:\s*\([^)]{0,45}\))?\s*[:\-–—]?\s*$/i;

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
  let keptMarkdownLinksSection = false;

  for (let i = 0; i < sections.length; i += 1) {
    const sec = sections[i];
    const h = sec.heading.trim();
    const cleanedBody = stripMissingConfirmationLines(sec.body);
    const b = cleanedBody.trim();
    const isEmptyOrPlaceholder =
      !b ||
      /^(अभी आधिकारिक पुष्टि उपलब्ध नहीं है।?|आधिकारिक पुष्टि उपलब्ध नहीं है।?|आधिकारिक जानकारी उपलब्ध नहीं है।?|पुष्टि लंबित है।?|official confirmation (?:is )?(?:not available|pending)\.?)$/i.test(b);

    // Drop separate References / Official Sources & Edited/Verification Notes sections at render time only
    if (h && (REFERENCES_HEADING_RE.test(h) || VERIFICATION_NOTES_HEADING_RE.test(h))) {
      continue;
    }

    // Drop any section whose entire content was just missing-confirmation filler text
    if (isEmptyOrPlaceholder && h) {
      continue;
    }
    if (!h && isEmptyOrPlaceholder) {
      continue;
    }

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

    if (h && LINKS_HEADING_RE.test(h)) {
      // Keep zero markdown link sections when the structured Important Links box is shown,
      // and never allow duplicate link lists even if structured links are absent.
      if (options.hasStructuredOfficialLinks || keptMarkdownLinksSection) {
        continue;
      }
      keptMarkdownLinksSection = true;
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

    // Deduplicate identical OR near-duplicate sections within the same article body
    // (catches repeated content even when AI reworded the heading slightly!)
    if (
      b.length >= 60 &&
      kept.some((k) => {
        const sameHeading = h && k.heading.toLowerCase() === h.toLowerCase();
        const overlap = computeOverlapRatio(k.body, b);
        if (sameHeading && overlap >= 0.55) return true;
        // Cross-heading duplicate check: similar length & very high token overlap
        const lenRatio = Math.min(k.body.length, b.length) / Math.max(k.body.length, b.length, 1);
        if (lenRatio >= 0.5 && overlap >= 0.78) return true;
        return false;
      })
    ) {
      continue;
    }

    kept.push({ ...sec, body: cleanedBody });
  }

  return kept
    .map((sec) => {
      const prefix = sec.heading ? `${'#'.repeat(Math.min(3, Math.max(2, sec.level)))} ${sec.heading}\n` : '';
      return `${prefix}${sec.body}`.trim();
    })
    .filter(Boolean)
    .join('\n\n');
}

const OFFICIAL_DOMAIN_SUFFIX_RE = /\.(gov\.in|nic\.in|ac\.in|edu\.in|res\.in|gov)$/i;
const SOCIAL_OR_NOISE_HOST_RE = /(?:^|\.)(?:facebook\.com|instagram\.com|twitter\.com|x\.com|t\.me|telegram\.me|whatsapp\.com|youtube\.com|youtu\.be|linkedin\.com|pinterest\.com|play\.google\.com|apps\.apple\.com)$/i;
const NOISE_PATH_RE = /\/(?:about(?:-us)?|contact(?:-us)?|privacy(?:-policy)?|terms(?:-of-use|-and-conditions)?|disclaimer|sitemap|feedback|gallery|photo-gallery|video-gallery|faq|helpdesk|accessibility|screen-reader|copyright|rti)(?:\/|$|\.)/i;
const NOISE_LABEL_RE = /(?:home\s*page|मुख्य\s*पृष्ठ|about\s*us|contact\s*us|privacy|disclaimer|terms|sitemap|feedback|gallery|telegram|whatsapp|youtube|facebook|instagram|twitter|follow\s*us|share|skip\s+to\s+main)/i;

export function isOfficialDomainUrl(url?: string | null): boolean {
  if (!isSafeHttpUrl(url)) return false;
  if (isRecognizedOfficialPortalUrl(url)) return true;
  try {
    const parsed = new URL((url || '').trim());
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    return OFFICIAL_DOMAIN_SUFFIX_RE.test(host);
  } catch {
    return false;
  }
}

export function normalizeLinkKey(url?: string | null): string {
  if (!url || typeof url !== 'string') return '';
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const path = parsed.pathname.replace(/\/+$/, '').toLowerCase() || '/';
    // Drop common tracking parameters while keeping meaningful IDs/doc params
    const keptParams: string[] = [];
    parsed.searchParams.forEach((value, key) => {
      const k = key.toLowerCase();
      if (!k.startsWith('utm_') && k !== 'fbclid' && k !== 'gclid' && k !== 'ref') {
        keptParams.push(`${k}=${value}`);
      }
    });
    keptParams.sort();
    return `${host}${path}${keptParams.length ? `?${keptParams.join('&')}` : ''}`;
  } catch {
    return url.trim().toLowerCase().replace(/\/+$/, '');
  }
}

export function isBareHomepageUrl(url?: string | null): boolean {
  if (!isSafeHttpUrl(url)) return false;
  try {
    const parsed = new URL((url || '').trim());
    const path = parsed.pathname.replace(/\/+$/, '').toLowerCase();
    const hasQuery = Array.from(parsed.searchParams.keys()).length > 0;
    if (hasQuery) return false;
    return !path || path === '/' || /^\/(?:index|home|default|main)\.(?:html?|php|aspx?|jsp)$/i.test(path);
  } catch {
    return false;
  }
}

export function isLikelyPdfUrl(url?: string | null, explicitPdfFlag?: boolean): boolean {
  if (explicitPdfFlag) return true;
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    const path = parsed.pathname.toLowerCase();
    const query = parsed.search.toLowerCase();
    return path.endsWith('.pdf') || query.includes('.pdf');
  } catch {
    return /\.pdf(?:$|[?#])/i.test(url);
  }
}

export interface CleanImportantLinkCandidate {
  label: string;
  url: string;
  isDirectPdf?: boolean;
}

export interface CleanImportantLinkItem {
  key: string;
  id?: string;
  url: string;
  label: string;
  linkType?: string;
  origin?: 'ai' | 'manual';
  actionLabel: string;
  kind: 'official' | 'primary' | 'pdf' | 'extra';
  isPdf: boolean;
  isOfficial: boolean;
}

export interface OfficialWebsitePlainDisplay {
  name: string;
  url: string;
  displayUrl: string;
}

export interface CleanImportantLinksResult {
  officialWebsite: OfficialWebsitePlainDisplay | null;
  links: CleanImportantLinkItem[];
}

export interface BuildCleanImportantLinksInput {
  officialWebsiteUrl?: string | null;
  officialWebsiteLabel?: string;
  officialSourceUrl?: string | null;
  officialSourceName?: string | null;
  officialApplicationUrl?: string | null;
  officialApplicationLabel?: string;
  officialPdfUrl?: string | null;
  officialPdfLabel?: string;
  customLinks?: Array<{
    id?: string;
    label: string;
    type?: string;
    url: string;
    origin?: 'ai' | 'manual';
    isDirectPdf?: boolean;
    order?: number;
  }>;
  extraLinks?: CleanImportantLinkCandidate[];
  topicTitle?: string;
  isHindi?: boolean;
  maxLinks?: number;
}

function getPdfBasenameKey(rawUrl?: string | null): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    const parsed = new URL(rawUrl.trim());
    const segs = parsed.pathname.split('/').filter(Boolean);
    const last = decodeURIComponent(segs[segs.length - 1] || '').toLowerCase().trim();
    if (!last || !last.endsWith('.pdf')) return '';
    if (/^(?:notice|notification|guideline|guidelines|document|doc|file|pdf|circular|advt|download|index|latest|new|order|letter|list)\.pdf$/i.test(last)) {
      return '';
    }
    return last.replace(/[\s_]+/g, '-');
  } catch {
    return '';
  }
}

export function detectLinkTopicMismatch(url: string, label: string, topicTitle?: string): string | null {
  const topic = (topicTitle || '').trim().toLowerCase();
  if (!topic) return null;
  const linkBlob = `${(label || '').toLowerCase()} ${decodeURIComponent((url || '').toLowerCase())}`;
  const isScholarshipTopic = /scholarship|छात्रवृत्ति|स्कॉलरशिप|yashasvi|nsp/i.test(topic);
  if (isScholarshipTopic && !/\bcss\b|central\s*sector/i.test(topic) && /\b(?:nsp[-_\s]?)?css\b|central[-_\s]?sector/i.test(linkBlob)) {
    return 'CSS Scholarship';
  }
  const rules: Array<{ label: string; regex: RegExp }> = [
    { label: 'PM Yashasvi', regex: /\b(?:pm\s*)?yash?asvi\b|\byet\.nta\b|यशस्वी/i },
    { label: 'Kanya Utthan', regex: /\bkanya\s*utthan\b|कन्या\s*उत्थान/i },
    { label: 'Bihar Post Matric (PMS)', regex: /\bpmsonline\b|\bpost[-_\s]?matric[-_\s]?scholarship\b/i },
    { label: 'NMMS Scholarship', regex: /\bnmms\b/i },
    { label: 'CTET', regex: /\bctet\b/i },
    { label: 'STET', regex: /\bstet\b/i },
    { label: 'NEET', regex: /\bneet\b/i },
    { label: 'JEE', regex: /\bjee\s*(?:main|advanced)?\b/i },
    { label: 'BPSC', regex: /\bbpsc\b/i },
    { label: 'BSSC', regex: /\bbssc\b/i },
    { label: 'PM-Kisan', regex: /\bpm[-_\s]?kisan\b|\bpmkisan\.gov\b/i },
    { label: 'Ayushman Bharat', regex: /\bayushman\b|\bpmjay\b/i }
  ];
  for (const r of rules) {
    if (r.regex.test(linkBlob) && !r.regex.test(topic)) {
      return r.label;
    }
  }
  return null;
}

function formatPlainDisplayUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.replace(/^www\./i, '');
    const path = parsed.pathname.replace(/\/+$/, '');
    if (!path || path === '/') return host;
    return `${host}${path.length > 36 ? `${path.slice(0, 36)}...` : path}`;
  } catch {
    return rawUrl.trim();
  }
}

function sanitizeLinkLabel(rawLabel: string, isOfficial: boolean, isPdf: boolean): string {
  let clean = stripRawMarkdownSymbols(rawLabel).replace(/\s+/g, ' ').trim();
  // Never falsely label a non-official domain as "Official" / "आधिकारिक"
  if (!isOfficial) {
    clean = clean
      .replace(/आधिकारिक\s*/gi, '')
      .replace(/\bofficial\s+/gi, '')
      .replace(/\bdirect\s+download\b/gi, isPdf ? 'PDF' : 'Link')
      .trim();
  }
  if (!isPdf) {
    clean = clean.replace(/डायरेक्ट\s*डाउनलोड\s*PDF/gi, 'लिंक').trim();
  }
  return clean;
}

/**
 * Builds the Important Links display list with NO fixed maximum count when `customLinks`
 * are supplied (supports unlimited PDFs, multiple Official Websites, multiple Apply links,
 * and arbitrary custom Link Types).
 * Falls back cleanly to legacy scalar fields for older posts without subcollection links.
 */
export function buildCleanImportantLinks(
  input: BuildCleanImportantLinksInput
): CleanImportantLinksResult {
  const isHindi = input.isHindi !== false;
  const maxLinks =
    typeof input.maxLinks === 'number' && Number.isFinite(input.maxLinks) && input.maxLinks > 0
      ? Math.floor(input.maxLinks)
      : Number.POSITIVE_INFINITY;

  // Unlimited custom links path (Firestore /posts/{postId}/links or Editor state)
  if (Array.isArray(input.customLinks) && input.customLinks.length > 0) {
    const sorted = [...input.customLinks].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const links: CleanImportantLinkItem[] = [];
    let officialWebsite: OfficialWebsitePlainDisplay | null = null;

    for (let i = 0; i < sorted.length; i++) {
      if (links.length >= maxLinks) break;
      const entry = sorted[i];
      const url = (entry?.url || '').trim();
      if (!isSafeHttpUrl(url)) continue;
      const rawType = (entry?.type || '').trim();
      const lowerType = rawType.toLowerCase();
      const isPdf = Boolean(
        entry?.isDirectPdf ||
          /\.pdf(?:$|[?#])/i.test(url) ||
          /\bpdf\b/i.test(rawType)
      );
      const isOfficialType = /official\s*website|website|मुख्य\s*पोर्टल|वेबसाइट|^official$/i.test(lowerType);
      const isApplyType = /apply|registration|आवेदन|^primary$/i.test(lowerType);
      const kind: 'official' | 'primary' | 'pdf' | 'extra' = isPdf
        ? 'pdf'
        : isOfficialType
        ? 'official'
        : isApplyType
        ? 'primary'
        : 'extra';
      const isOfficial = isOfficialDomainUrl(url);

      if (!officialWebsite && kind === 'official' && isOfficial) {
        let host = '';
        try {
          host = new URL(url).hostname.replace(/^www\./i, '');
        } catch {
          host = url;
        }
        officialWebsite = {
          name: (input.officialSourceName || '').trim() || host,
          url,
          displayUrl: formatPlainDisplayUrl(url)
        };
      }

      const label =
        stripRawMarkdownSymbols(entry?.label || '').replace(/\s+/g, ' ').trim() ||
        rawType ||
        (isPdf
          ? isHindi
            ? 'PDF डाउनलोड'
            : 'Download PDF'
          : isHindi
          ? 'लिंक खोलें'
          : 'Open Link');

      const actionLabel =
        kind === 'official'
          ? isHindi
            ? 'वेबसाइट खोलें'
            : 'Visit Site'
          : isPdf
          ? isHindi
            ? 'PDF डाउनलोड'
            : 'Download PDF'
          : kind === 'primary'
          ? isHindi
            ? 'आवेदन करें'
            : 'Apply Online'
          : isHindi
          ? 'यहाँ क्लिक करें'
          : 'Open Link';

      links.push({
        key: entry?.id || `${normalizeLinkKey(url)}_${i}`,
        id: entry?.id,
        url,
        label,
        linkType: rawType || (isPdf ? 'PDF Document' : kind === 'official' ? 'Official Website' : kind === 'primary' ? 'Direct Apply Online' : 'Important Link'),
        origin: entry?.origin,
        actionLabel,
        kind,
        isPdf,
        isOfficial
      });
    }

    return { officialWebsite, links };
  }

  // Respect explicit Admin deletion: only fallback to officialSourceUrl when officialWebsiteUrl is undefined (legacy records)
  const websiteExplicitlyCleared = typeof input.officialWebsiteUrl === 'string' && input.officialWebsiteUrl.trim() === '';
  const safeWebsiteUrl = isSafeHttpUrl(input.officialWebsiteUrl)
    ? input.officialWebsiteUrl!.trim()
    : !websiteExplicitlyCleared && isOfficialDomainUrl(input.officialSourceUrl)
    ? input.officialSourceUrl!.trim()
    : '';

  let officialWebsite: OfficialWebsitePlainDisplay | null = null;
  if (safeWebsiteUrl && isOfficialDomainUrl(safeWebsiteUrl)) {
    let fallbackHost = '';
    try {
      fallbackHost = new URL(safeWebsiteUrl).hostname.replace(/^www\./i, '');
    } catch {
      fallbackHost = safeWebsiteUrl;
    }
    const rawName = (input.officialSourceName || '').trim();
    const safeName =
      rawName && !/^(government portal|official portal|website|official source)$/i.test(rawName)
        ? rawName
        : fallbackHost;
    officialWebsite = {
      name: safeName,
      url: safeWebsiteUrl,
      displayUrl: formatPlainDisplayUrl(safeWebsiteUrl)
    };
  }

  const seenKeys = new Set<string>();
  const seenPdfBasenames = new Set<string>();
  let pdfAdded = false;

  const links: CleanImportantLinkItem[] = [];

  const isUsefulCandidate = (url: string, label: string, allowHomepage = false): boolean => {
    if (!isSafeHttpUrl(url)) return false;
    try {
      const parsed = new URL(url.trim());
      const host = parsed.hostname.toLowerCase();
      if (SOCIAL_OR_NOISE_HOST_RE.test(host)) return false;
      if (NOISE_PATH_RE.test(parsed.pathname)) return false;
    } catch {
      return false;
    }
    if (NOISE_LABEL_RE.test(label)) return false;
    if (!allowHomepage && isBareHomepageUrl(url)) return false;
    return true;
  };

  const pushLink = (
    rawUrl: string | null | undefined,
    rawLabel: string,
    kind: 'official' | 'primary' | 'pdf' | 'extra',
    explicitPdfFlag?: boolean,
    allowHomepage = false
  ) => {
    if (links.length >= maxLinks) return;
    if (!isSafeHttpUrl(rawUrl)) return;
    const url = rawUrl!.trim();
    const key = normalizeLinkKey(url);
    if (!key || seenKeys.has(key)) return;
    const isPdf = kind === 'pdf' || isLikelyPdfUrl(url, explicitPdfFlag);

    // Strictly enforce at most ONE Notification / Guidelines PDF link
    if (isPdf && pdfAdded) return;
    const pdfBaseKey = isPdf ? getPdfBasenameKey(url) : '';
    if (pdfBaseKey && seenPdfBasenames.has(pdfBaseKey)) return;

    const isOfficial = isOfficialDomainUrl(url);
    if (!isUsefulCandidate(url, rawLabel, allowHomepage)) return;

    const defaultLabel =
      kind === 'official'
        ? isHindi
          ? 'आधिकारिक वेबसाइट (Official Website)'
          : 'Official Website'
        : isPdf
        ? isHindi
          ? 'नोटिफिकेशन / गाइडलाइन्स PDF'
          : 'Notification / Guidelines PDF'
        : kind === 'primary'
        ? isHindi
          ? 'डायरेक्ट ऑनलाइन आवेदन (Apply Online)'
          : 'Direct Apply Online'
        : isHindi
        ? 'संबंधित लिंक'
        : 'Related Link';

    const cleanedLabel = sanitizeLinkLabel(rawLabel, isOfficial, isPdf) || defaultLabel;

    const actionLabel =
      kind === 'official'
        ? isHindi
          ? 'वेबसाइट खोलें'
          : 'Visit Site'
        : isPdf
        ? isHindi
          ? 'PDF डाउनलोड'
          : 'Download PDF'
        : kind === 'primary'
        ? isHindi
          ? 'आवेदन करें'
          : 'Apply Online'
        : isHindi
        ? 'यहाँ क्लिक करें'
        : 'Open Link';

    seenKeys.add(key);
    if (isPdf) {
      pdfAdded = true;
      if (pdfBaseKey) seenPdfBasenames.add(pdfBaseKey);
    }

    links.push({
      key,
      url,
      label: cleanedLabel,
      actionLabel,
      kind,
      isPdf,
      isOfficial
    });
  };

  // Priority 1: Official Website (always first when available)
  if (safeWebsiteUrl) {
    const websiteLabel =
      input.officialWebsiteLabel?.trim() ||
      (isHindi ? 'आधिकारिक वेबसाइट (Official Website)' : 'Official Website');
    pushLink(safeWebsiteUrl, websiteLabel, 'official', false, true);
  }

  // Priority 2: Direct Apply Online (only if available, safe, non-duplicate)
  if (isSafeHttpUrl(input.officialApplicationUrl)) {
    const defaultApplyLabel =
      input.officialApplicationLabel?.trim() ||
      (isHindi ? 'डायरेक्ट ऑनलाइन आवेदन (Apply Online)' : 'Direct Apply Online');
    pushLink(input.officialApplicationUrl, defaultApplyLabel, 'primary', false, false);
  }

  // Priority 3: Notification / Guidelines PDF (strictly ONE PDF only)
  if (isSafeHttpUrl(input.officialPdfUrl)) {
    const pdfFlag = isLikelyPdfUrl(input.officialPdfUrl, true);
    const defaultPdfLabel =
      input.officialPdfLabel?.trim() ||
      (isHindi ? 'नोटिफिकेशन / गाइडलाइन्स PDF' : 'Notification / Guidelines PDF');
    if (pdfFlag || !isBareHomepageUrl(input.officialPdfUrl)) {
      pushLink(input.officialPdfUrl, defaultPdfLabel, 'pdf', pdfFlag, false);
    }
  }

  // Optional legacy extraLinks (only if a slot is still empty, strictly NO 2nd PDF & NO cross-post mismatch)
  if (Array.isArray(input.extraLinks) && links.length < maxLinks) {
    for (const extra of input.extraLinks) {
      if (links.length >= maxLinks) break;
      if (!extra?.url || !extra?.label) continue;
      const isExtraPdf = isLikelyPdfUrl(extra.url, extra.isDirectPdf);
      if (isExtraPdf && pdfAdded) continue;
      if (input.topicTitle && detectLinkTopicMismatch(extra.url, extra.label, input.topicTitle)) continue;
      pushLink(extra.url, extra.label, isExtraPdf ? 'pdf' : 'extra', isExtraPdf, false);
    }
  }

  return { officialWebsite, links };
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
      <figure className="my-5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-6 flex flex-col items-center justify-center text-center gap-2">
        <ImageOff className="w-6 h-6 text-[#374151]" />
        <figcaption className="text-xs text-[#374151]">
          {caption || alt || 'छवि लोड नहीं हो सकी'}
        </figcaption>
      </figure>
    );
  }

  return (
    <figure className="my-6 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] overflow-hidden">
      <div className="w-full aspect-video flex items-center justify-center bg-[#F8FAFC] overflow-hidden">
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
        <figcaption className="px-3.5 py-2 text-xs text-[#374151] border-t border-[#E2E8F0] bg-white text-center">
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
              className="inline font-semibold text-[#0B235B] underline decoration-[#0B235B]/45 underline-offset-2 hover:text-[#071535] break-words"
            >
              {stripRawMarkdownSymbols(label)}
              <ExternalLink className="inline-block w-3 h-3 ml-0.5 align-middle -translate-y-[1px] opacity-80" />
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
              className="inline font-semibold text-[#0B235B] underline decoration-[#0B235B]/45 underline-offset-2 hover:text-[#071535] break-all"
            >
              {cleanUrl}
              <ExternalLink className="inline-block w-3 h-3 ml-0.5 align-middle -translate-y-[1px] opacity-80" />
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
        <strong key={i} className="font-bold text-black">
          {part.slice(2, -2)}
        </strong>
      );
    }

    // `code`
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <span
          key={i}
          className="px-1.5 py-0.5 rounded bg-[#EFF6FF] border border-[#CBD5E1] text-[0.92em] font-semibold text-[#0B235B]"
        >
          {part.slice(1, -1)}
        </span>
      );
    }

    // *italic*
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={i} className="italic text-black">
          {part.slice(1, -1)}
        </em>
      );
    }

    // Clean any unmatched leftover "**", "###", "||", or raw table divider tokens so readers never see raw markup
    return (
      <React.Fragment key={i}>
        {part
          .replace(/\*\*/g, '')
          .replace(/(^|\s)#{2,4}\s*/g, '$1')
          .replace(/\|{2,}/g, ' ')
          .replace(/\|\s*-{2,}\s*\|/g, ' ')}
      </React.Fragment>
    );
  });
}

const isTableRowLine = (line: string) => {
  const t = line.trim();
  if (!t) return false;
  if (isTableDividerLineStrict(t)) return true;
  return (t.startsWith('|') && t.includes('|', 1)) || (t.match(/\|/g) || []).length >= 2;
};

const isTableDividerLine = (line: string) => isTableDividerLineStrict(line);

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
      nodes.push(<hr key={`hr-${i}`} className="my-5 border-[#E2E8F0]" />);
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
            className="scroll-mt-24 text-lg sm:text-xl font-extrabold text-[#0B235B] pt-5 pb-2 border-b-2 border-[#E2E8F0] [text-wrap:balance] break-words"
          >
            {cleanHeading}
          </h2>
        );
      } else {
        nodes.push(
          <h3
            key={`h3-${i}`}
            className="scroll-mt-24 text-base sm:text-[17px] font-bold text-[#0B235B] pt-3 break-words"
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
          className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 space-y-2"
        >
          <p className="text-sm sm:text-[15.5px] font-extrabold text-[#0B235B] break-words">
            {stepHeader}
          </p>
          {stepBullets.length > 0 && (
            <ul className="list-disc pl-5 space-y-1.5 text-sm sm:text-[15px] text-black leading-relaxed break-words marker:text-[#0B235B]">
              {stepBullets.map((sb, sbi) => (
                <li key={sbi}>{renderInlineFormatted(sb)}</li>
              ))}
            </ul>
          )}
        </div>
      );
      continue;
    }

    // Markdown Table (hardened against missing dividers, lone separators, uneven columns & || clutter)
    if (isTableRowLine(trimmed)) {
      const tableLines: string[] = [];
      while (i < lines.length && isTableRowLine(lines[i])) {
        tableLines.push(lines[i].trim());
        i += 1;
      }
      const nonDividerLines = tableLines.filter((r) => !isTableDividerLine(r));
      const parsedRows = nonDividerLines
        .map(parseTableCells)
        .filter((cells) => cells.some((c) => c.length > 0));

      if (parsedRows.length >= 2) {
        const colCount = Math.max(...parsedRows.map((r) => r.length));
        const padRow = (cells: string[]) => {
          const out = [...cells];
          while (out.length < colCount) out.push('—');
          return out.slice(0, colCount);
        };
        const headerCells = padRow(parsedRows[0]);
        const bodyRows = parsedRows.slice(1).map(padRow);
        nodes.push(
          <div
            key={`tbl-${i}`}
            className="my-4 w-full overflow-x-auto overscroll-x-contain rounded-xl border border-[#CBD5E1] bg-white"
          >
            <table className="w-full min-w-[360px] text-left text-xs sm:text-sm border-collapse tabular-nums bg-white">
              <thead>
                <tr className="bg-[#0B235B] text-white border-b border-[#071535]">
                  {headerCells.map((cell, ci) => (
                    <th key={ci} className="px-3.5 py-2.5 font-extrabold whitespace-nowrap">
                      {renderInlineFormatted(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {bodyRows.map((row, ri) => (
                  <tr
                    key={ri}
                    className={ri % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}
                  >
                    {row.map((cell, ci) => (
                      <td
                        key={ci}
                        className="px-3.5 py-2.5 text-black align-top break-words"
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
      // Graceful fallback for a lone malformed row: clean list item (NEVER dump raw | --- |!)
      if (parsedRows.length === 1) {
        const cleanCells = parsedRows[0].filter(Boolean);
        if (cleanCells.length > 0) {
          nodes.push(
            <ul
              key={`tbl-fb-${i}`}
              className="list-disc pl-5 sm:pl-6 space-y-1.5 text-[15px] sm:text-base text-black leading-[1.75] break-words marker:text-[#0B235B]"
            >
              <li>
                {cleanCells.length >= 2 ? (
                  <>
                    <strong>{stripRawMarkdownSymbols(cleanCells[0])}:</strong>{' '}
                    {renderInlineFormatted(cleanCells.slice(1).join(' — '))}
                  </>
                ) : (
                  renderInlineFormatted(cleanCells[0])
                )}
              </li>
            </ul>
          );
        }
      }
      continue;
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
          className="my-4 p-4 rounded-xl bg-[#EFF6FF] border border-[#CBD5E1] flex items-start gap-2.5 text-sm text-black leading-relaxed"
        >
          <Info className="w-4 h-4 text-[#0B235B] shrink-0 mt-1" />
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
          className="list-disc pl-5 sm:pl-6 space-y-2 text-[15px] sm:text-base text-black leading-[1.78] break-words marker:text-[#0B235B]"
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
          className="list-decimal pl-5 sm:pl-6 space-y-2 text-[15px] sm:text-base text-black leading-[1.78] break-words marker:font-bold marker:text-[#0B235B]"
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
              className="text-[15.5px] sm:text-[16.5px] text-black leading-[1.82] break-words"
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
        className="text-[15.5px] sm:text-[16.5px] text-black leading-[1.82] break-words"
      >
        {renderInlineFormatted(trimmed)}
      </p>
    );
    i += 1;
  }

  return <div className="space-y-3.5 text-black">{nodes}</div>;
};
