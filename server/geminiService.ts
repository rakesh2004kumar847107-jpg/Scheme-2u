import { GoogleGenAI } from '@google/genai';
import type { WebpageExtract, PdfExtract } from './sourceFetcher';
import { getTopicBlueprint, type ArticleSectionSpec } from '../src/utils/articleQuality';
import {
  buildCategoryLinkPromptRules,
  detectLinkTopicKind,
  isLinkRelevantToTopic
} from '../src/utils/linkRelevance';

export const GEMINI_MODEL = 'gemini-helium';

export type ArticlePartMode = 'part1' | 'part2' | 'part3' | 'expand_missing';

/**
 * Builds deterministic, topic-wise long-form Complete Guide instructions
 * tailored to the article's category (Scholarship, Job, Scheme, Admission, Exam Update, Service, General).
 */
export function buildLongFormSystemGuidance(
  category: string,
  mode: 'complete' | ArticlePartMode = 'complete',
  customMissingSections?: string[]
): string {
  const bp = getTopicBlueprint(category);
  let targetSections: ArticleSectionSpec[] = bp.sections;

  if (mode === 'part1') {
    targetSections = bp.sections.filter((s) => s.part === 1);
  } else if (mode === 'part2') {
    targetSections = bp.sections.filter((s) => s.part === 2);
  } else if (mode === 'part3') {
    targetSections = bp.sections.filter((s) => s.part === 3);
  } else if (mode === 'expand_missing' && customMissingSections && customMissingSections.length > 0) {
    const missingList = customMissingSections.map((s) => `- ${s}`).join('\n');
    return `TOPIC TEMPLATE: ${bp.labelEn} (${bp.labelHi})
TARGET COMPLETE GUIDE LENGTH: ${bp.targetMinWords}–${bp.targetMaxWords} words (ONLY add genuinely useful content; zero filler or repetition).
MISSING SECTIONS TO WRITE NOW (write ONLY these missing sections with rich, natural Hindi paragraphs & helpful Markdown bullets/tables):
${missingList}
GUIDANCE: ${bp.writingGuidanceHi}
WRITING STYLE: Simple natural Hindi (Devanagari). Use full explanatory paragraphs (not bullet-only dumps). For any unconfirmed official fact, write EXACTLY: "${OFFICIAL_UNCONFIRMED_HI}". Never repeat already-written sections or invent dates/fees/vacancies/links.`;
  }

  const sectionBullets = targetSections
    .map((s, idx) => `${idx + 1}. ## ${s.headingHi} (${s.headingEn})`)
    .join('\n');

  const partLabel =
    mode === 'complete'
      ? `Complete Long-Form Guide (${bp.targetMinWords}–${bp.targetMaxWords} words target when supported by real information; never add fluff/repetition)`
      : mode === 'part1'
      ? 'Part 1 of Detailed Guide (write ~750–1,000 thorough words covering Overview, Purpose, Scope, Eligibility, Benefits/Vacancies, Dates & Fee)'
      : mode === 'part2'
      ? 'Part 2 of Detailed Guide (write ~750–1,000 thorough words covering Documents, Pre-Application Checklist, Detailed Step-by-Step How to Apply, and Verification/Selection)'
      : 'Part 3 of Detailed Guide (write ~600–900 thorough words covering Status/Payment Tracking, Correction, Rejection Reasons, Troubleshooting, Precautions, Official Links, and short Conclusion + extra unique FAQs)';

  return `TOPIC TEMPLATE: ${bp.labelEn} (${bp.labelHi})
MODE: ${partLabel}
TARGET SECTIONS FOR THIS PASS (only include relevant sections; skip genuinely inapplicable ones):
${sectionBullets}
EDITORIAL GUIDANCE: ${bp.writingGuidanceHi}
WRITING STYLE:
- Write clear, natural, easy-to-read Hindi (Devanagari) in well-developed paragraphs where explanation helps — NOT just dry one-line bullets.
- Never repeat the same intro, date table, or question across sections just to hit a word count.
- Never invent unconfirmed dates, fees, vacancies, amounts, portal buttons, or URLs. Write EXACTLY "${OFFICIAL_UNCONFIRMED_HI}" wherever official confirmation is missing.`;
}

// Verified on Free Tier: google_search grounding returns HTTP 429 too_many_requests (0 tokens).
// Disabled by default on Free Tier; opt-in only if ENABLE_GOOGLE_SEARCH_GROUNDING === 'true'.
export const GEMINI_FREE_TIER_GROUNDING_ENABLED =
  process.env.ENABLE_GOOGLE_SEARCH_GROUNDING === 'true';

// Officially supported @google/genai 2.32.0 RequestOptions:
// - NEVER auto-retry HTTP 429 (quota/rate limit), 408, or 409.
// - At most 1 controlled retry for temporary 500/502/503/504 server errors with backoff.
export const GEMINI_INTERACTION_REQUEST_OPTIONS = {
  retries: {
    strategy: 'attempt-count-backoff' as const,
    maxRetries: 1,
    backoff: {
      initialInterval: 2000,
      maxInterval: 4000,
      exponent: 2,
      maxElapsedTime: 10000
    },
    retryConnectionErrors: false
  },
  retry_codes: ['500', '502', '503', '504']
};

// Zero-retry options for any grounding probe so a 429 uses strictly 1 request.
export const GEMINI_NO_RETRY_OPTIONS = {
  retries: { strategy: 'none' as const },
  retry_codes: [] as string[]
};

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;
export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
        // Exclude HTTP 429 from non-Interactions SDK retry defaults as well
        retryOptions: {
          attempts: 2,
          httpStatusCodes: [500, 502, 503, 504],
          initialDelay: 0.8,
          maxDelay: 3.0,
          expBase: 2,
          jitter: 1
        }
      }
    });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

export type GeminiErrorCode =
  | 'MISSING_API_KEY'
  | 'INVALID_API_KEY'
  | 'QUOTA_EXCEEDED'
  | 'MODEL_NOT_FOUND'
  | 'NETWORK_ERROR'
  | 'SERVER_ERROR'
  | 'GROUNDING_UNSUPPORTED'
  | 'UNKNOWN';

export interface ClassifiedGeminiError extends Error {
  statusCode?: number;
  errorCode?: GeminiErrorCode;
  groundingUnsupported?: boolean;
  quotaExhausted?: boolean;
  needsManualSource?: boolean;
}

function redactSecrets(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z_-]{16,}/g, '[REDACTED_KEY]')
    .replace(/key=[^&\s"']+/gi, 'key=[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]');
}

function extractSafeGoogleErrorMeta(err: unknown): {
  status?: number;
  code?: string;
  googleMessage?: string;
} {
  const obj = err as {
    status?: number;
    statusCode?: number;
    code?: string;
    body?: unknown;
    message?: string;
  };
  const status = typeof obj?.statusCode === 'number'
    ? obj.statusCode
    : typeof obj?.status === 'number'
    ? obj.status
    : undefined;

  let code = typeof obj?.code === 'string' ? obj.code : undefined;
  let googleMessage = '';

  if (typeof obj?.body === 'string' && obj.body.trim()) {
    try {
      const parsed = JSON.parse(obj.body) as {
        error?: { message?: string; code?: string; status?: string };
      };
      if (parsed?.error?.message) {
        googleMessage = redactSecrets(String(parsed.error.message)).slice(0, 400);
      }
      if (!code && (parsed?.error?.code || parsed?.error?.status)) {
        code = String(parsed.error.code || parsed.error.status).slice(0, 80);
      }
    } catch {
      googleMessage = redactSecrets(obj.body).slice(0, 300);
    }
  }

  return { status, code, googleMessage };
}

export function extractInteractionText(interaction: unknown): string {
  const obj = interaction as {
    output_text?: unknown;
    steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
  };
  if (typeof obj?.output_text === 'string' && obj.output_text.trim()) {
    return obj.output_text.trim();
  }
  if (Array.isArray(obj?.steps)) {
    const parts: string[] = [];
    for (const step of obj.steps) {
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        for (const block of step.content) {
          if (block?.type === 'text' && typeof block.text === 'string') {
            parts.push(block.text);
          }
        }
      }
    }
    if (parts.length > 0) return parts.join('').trim();
  }
  return '';
}

export function formatGeminiError(err: unknown, contextLabel = 'gemini'): ClassifiedGeminiError {
  const existing = err as ClassifiedGeminiError;
  const raw = err instanceof Error ? err.message : String(err || 'Gemini API request failed.');
  const safeRaw = redactSecrets(raw).slice(0, 400);
  const meta = extractSafeGoogleErrorMeta(err);
  const status = meta.status;
  const lower = `${raw} ${meta.googleMessage || ''} ${meta.code || ''}`.toLowerCase();

  // Preserve already-classified errors without double-wrapping
  if (
    existing?.errorCode &&
    ([
      'MISSING_API_KEY',
      'INVALID_API_KEY',
      'QUOTA_EXCEEDED',
      'MODEL_NOT_FOUND',
      'NETWORK_ERROR',
      'SERVER_ERROR',
      'GROUNDING_UNSUPPORTED'
    ].includes(existing.errorCode) ||
      (existing.errorCode === 'UNKNOWN' &&
        existing.needsManualSource &&
        typeof existing.statusCode === 'number'))
  ) {
    return existing;
  }

  // Server-side safe diagnostic log (never logs API keys or prompts)
  console.error('[Gemini Error]', {
    context: contextLabel,
    model: GEMINI_MODEL,
    status: status ?? 'none',
    code: meta.code ?? 'none',
    reason: meta.googleMessage || safeRaw
  });

  if (raw.includes('GEMINI_API_KEY is not configured') || (status === 503 && lower.includes('not configured'))) {
    const e: ClassifiedGeminiError = new Error('Gemini API Key कॉन्फ़िगर नहीं है।');
    e.statusCode = 503;
    e.errorCode = 'MISSING_API_KEY';
    e.needsManualSource = true;
    return e;
  }

  if (
    status === 401 ||
    status === 403 ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('invalid api key') ||
    lower.includes('unauthorized')
  ) {
    const e: ClassifiedGeminiError = new Error('Gemini API Key गलत या निष्क्रिय है।');
    e.statusCode = 403;
    e.errorCode = 'INVALID_API_KEY';
    e.needsManualSource = true;
    return e;
  }

  if (
    status === 429 ||
    lower.includes('too_many_requests') ||
    lower.includes('resource_exhausted') ||
    lower.includes('exceeded your current quota') ||
    lower.includes('quota exceeded') ||
    lower.includes('rate limit')
  ) {
    const e: ClassifiedGeminiError = new Error('Gemini Free Tier की दैनिक या प्रति मिनट सीमा समाप्त हो गई है।');
    e.statusCode = 429;
    e.errorCode = 'QUOTA_EXCEEDED';
    e.quotaExhausted = true;
    e.needsManualSource = true;
    return e;
  }

  if (status === 404 || lower.includes('not_found')) {
    const e: ClassifiedGeminiError = new Error('चुना गया Gemini मॉडल उपलब्ध नहीं है।');
    e.statusCode = 404;
    e.errorCode = 'MODEL_NOT_FOUND';
    e.needsManualSource = true;
    return e;
  }

  if (
    lower.includes('fetch failed') ||
    lower.includes('econnreset') ||
    lower.includes('econnrefused') ||
    lower.includes('enotfound') ||
    lower.includes('etimedout') ||
    lower.includes('timeout') ||
    lower.includes('network') ||
    lower.includes('socket hang up')
  ) {
    const e: ClassifiedGeminiError = new Error('इंटरनेट या Gemini सर्वर से कनेक्शन नहीं हो पाया।');
    e.statusCode = lower.includes('timeout') || lower.includes('etimedout') ? 504 : 502;
    e.errorCode = 'NETWORK_ERROR';
    e.needsManualSource = true;
    return e;
  }

  if (typeof status === 'number' && status >= 500) {
    const isHighDemand = status === 503 || lower.includes('high demand') || lower.includes('overloaded');
    const e: ClassifiedGeminiError = new Error(
      isHighDemand
        ? 'Gemini सर्वर में अस्थायी समस्या है। (मॉडल पर अभी अधिक लोड है — कृपया थोड़ी देर बाद फिर प्रयास करें।)'
        : 'Gemini सर्वर में अस्थायी समस्या है।'
    );
    e.statusCode = status;
    e.errorCode = 'SERVER_ERROR';
    e.needsManualSource = true;
    return e;
  }

  const e: ClassifiedGeminiError = new Error(safeRaw || 'Gemini API अनुरोध पूरा नहीं हो सका।');
  e.errorCode = 'UNKNOWN';
  if (typeof status === 'number' && status >= 400 && status <= 599) {
    e.statusCode = status;
  }
  return e;
}

function parseJsonSafely<T>(rawText: string, label: string): T {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    const err: ClassifiedGeminiError = new Error(
      'Gemini से खाली उत्तर मिला। कृपया कुछ देर बाद पुनः प्रयास करें या Official URL / PDF अपलोड करें।'
    );
    err.statusCode = 502;
    err.errorCode = 'UNKNOWN';
    err.needsManualSource = true;
    throw err;
  }
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    // Try extracting a fenced JSON block
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (fenced && fenced[1]?.trim()) {
      try {
        return JSON.parse(fenced[1].trim()) as T;
      } catch {
        // continue to outermost object extraction
      }
    }
    // Try extracting outermost JSON object if surrounded by extra text
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        // fall through to clear truncated-JSON error
      }
    }
    const err: ClassifiedGeminiError = new Error(
      `Gemini का उत्तर अधूरा या अमान्य JSON था (${label})। कृपया पुनः प्रयास करें या Official URL / PDF अपलोड करें।`
    );
    err.statusCode = 502;
    err.errorCode = 'UNKNOWN';
    err.needsManualSource = true;
    throw err;
  }
}

async function createJsonInteraction<T>(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI['interactions']['create']>[0],
  label: string
): Promise<T> {
  let text = '';
  try {
    // Single SDK-controlled retry policy: zero retries on 429, max 1 retry on temporary 5xx.
    const interaction = await ai.interactions.create(params, GEMINI_INTERACTION_REQUEST_OPTIONS);
    text = extractInteractionText(interaction);
  } catch (err) {
    throw formatGeminiError(err, label);
  }
  return parseJsonSafely<T>(text, label);
}

export interface GeneratedDraftResult {
  titleHi: string;
  titleEn: string;
  slug: string;
  seoTitle: string;
  seoDescription: string;
  focusKeywords: string;
  tags: string[];
  imageAltText: string;
  featuredImageSuggestion: string;
  shortSummaryHi: string;
  shortSummaryEn: string;
  fullContentHi: string;
  fullContentEn: string;
  organizationHi: string;
  organizationEn: string;
  advertisementNumber: string;
  totalVacancies: string;
  salaryPayScale: string;
  applicationStartDate: string;
  applicationLastDate: string;
  examDate: string;
  admitCardDate: string;
  resultDate: string;
  applicationFee: string;
  ageLimit: string;
  eligibility: string;
  requiredDocuments: string;
  selectionProcess: string;
  howToApply: string;
  importantInstructions: string;
  officialApplicationUrl: string;
  officialWebsiteUrl: string;
  officialPdfUrl: string;
  officialSourceName: string;
  stateScope: 'Bihar' | 'Central' | 'All India' | 'State Specific';
  faqs: { q: string; a: string }[];
  sourceEvidence: {
    field: string;
    value: string;
    sourceUrl: string;
    supportingText: string;
    pageReference: string;
    extractedAt: string;
    status: 'unverified' | 'missing' | 'conflict' | 'needs_review';
  }[];
  warnings: string[];
  insufficientSource: boolean;
  insufficientReason?: string;
}

const MISSING_HINDI = 'अभी आधिकारिक पुष्टि उपलब्ध नहीं है।';
export const OFFICIAL_UNCONFIRMED_HI = 'अभी आधिकारिक पुष्टि उपलब्ध नहीं है।';

export const PRIORITY_OFFICIAL_DOMAINS = [
  'bihar.gov.in',
  'state.bihar.gov.in',
  'bpsc.bihar.gov.in',
  'bssc.bihar.gov.in',
  'btsc.bihar.gov.in',
  'csbc.bihar.gov.in',
  'biharpolice.bihar.gov.in',
  'education.bihar.gov.in',
  'biharboardonline.bihar.gov.in',
  'medhasoft.bih.nic.in',
  'lnmu.ac.in',
  'patnauniversity.ac.in',
  'ppup.ac.in',
  'brabu.ac.in',
  'mungeruniversity.ac.in',
  'tmbu.ac.in',
  'vksu.ac.in',
  'purneauniversity.ac.in',
  'bnmu.ac.in',
  'scholarships.gov.in',
  'myscheme.gov.in',
  'uidai.gov.in',
  'pmkisan.gov.in',
  'pib.gov.in',
  'india.gov.in',
  'ssc.gov.in',
  'upsc.gov.in',
  'indianrailways.gov.in',
  'rrbcdg.gov.in',
  'nta.ac.in'
] as const;

export interface GroundedCitation {
  url: string;
  title: string;
  hostname: string;
  isOfficialDomain: boolean;
  isPriorityDomain: boolean;
  matchedPriorityDomain?: string;
}

export interface ResearchFactItem {
  field: string;
  value: string;
  sourceUrl: string;
  pageReference?: string;
  supportingText: string;
  isOfficialSource: boolean;
  status: 'cited_needs_review' | 'unverified' | 'conflict';
}

export interface ResearchConflictItem {
  field: string;
  summary: string;
  sources: string[];
}

export interface ResearchSummary {
  checkedAt: string;
  model: string;
  groundingUsed: boolean;
  searchSkippedForFreeTier?: boolean;
  freeTierNote?: string;
  citationsCount: number;
  officialCitations: GroundedCitation[];
  otherCitations: GroundedCitation[];
  priorityDomainsMatched: string[];
  verifiedFacts: ResearchFactItem[];
  unverifiedItems: string[];
  conflicts: ResearchConflictItem[];
  rawResearchNote?: string;
}

export interface TopicResearchResult {
  draft: GeneratedDraftResult;
  researchSummary: ResearchSummary;
}

function safeHttpUrl(val?: string): string {
  const t = (val || '').trim();
  if (!t) return '';
  try {
    const u = new URL(t);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
  } catch {
    return '';
  }
}

export function matchesPriorityDomain(urlStr: string): string | undefined {
  try {
    const host = new URL(urlStr).hostname.toLowerCase().replace(/^www\./, '');
    // Check more specific subdomains first (longest match)
    const sorted = [...PRIORITY_OFFICIAL_DOMAINS].sort((a, b) => b.length - a.length);
    for (const domain of sorted) {
      if (host === domain || host.endsWith(`.${domain}`)) {
        return domain;
      }
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function isOfficialGovDomain(urlStr: string): boolean {
  try {
    const host = new URL(urlStr).hostname.toLowerCase().replace(/^www\./, '');
    return (
      Boolean(matchesPriorityDomain(urlStr)) ||
      host.endsWith('.gov.in') ||
      host.endsWith('.nic.in') ||
      host.endsWith('.ac.in') ||
      host.endsWith('.edu.in')
    );
  } catch {
    return false;
  }
}

export function extractUrlCitations(interaction: unknown): GroundedCitation[] {
  const obj = interaction as {
    steps?: Array<{
      type?: string;
      content?: Array<{
        type?: string;
        annotations?: Array<{
          type?: string;
          url?: string;
          title?: string;
        }>;
      }>;
    }>;
  };
  const seen = new Map<string, GroundedCitation>();
  if (!Array.isArray(obj?.steps)) return [];

  for (const step of obj.steps) {
    if (step?.type !== 'model_output' || !Array.isArray(step.content)) continue;
    for (const block of step.content) {
      if (block?.type !== 'text' || !Array.isArray(block.annotations)) continue;
      for (const ann of block.annotations) {
        if (ann?.type !== 'url_citation' || !ann.url) continue;
        const cleanUrl = safeHttpUrl(ann.url);
        if (!cleanUrl || seen.has(cleanUrl)) continue;
        let hostname = '';
        try {
          hostname = new URL(cleanUrl).hostname.toLowerCase().replace(/^www\./, '');
        } catch {
          continue;
        }
        const matchedPriorityDomain = matchesPriorityDomain(cleanUrl);
        seen.set(cleanUrl, {
          url: cleanUrl,
          title: String(ann.title || hostname).trim().slice(0, 180),
          hostname,
          isOfficialDomain: isOfficialGovDomain(cleanUrl),
          isPriorityDomain: Boolean(matchedPriorityDomain),
          matchedPriorityDomain
        });
      }
    }
  }

  return Array.from(seen.values()).sort((a, b) => {
    if (a.isPriorityDomain !== b.isPriorityDomain) return a.isPriorityDomain ? -1 : 1;
    if (a.isOfficialDomain !== b.isOfficialDomain) return a.isOfficialDomain ? -1 : 1;
    return a.hostname.localeCompare(b.hostname);
  });
}

function classifyGroundingError(err: unknown): ClassifiedGeminiError {
  const formatted = formatGeminiError(err, 'google_search_grounding');
  const meta = extractSafeGoogleErrorMeta(err);
  const raw = `${err instanceof Error ? err.message : String(err || '')} ${meta.googleMessage || ''}`.toLowerCase();

  if (formatted.errorCode === 'QUOTA_EXCEEDED' || formatted.statusCode === 429) {
    const e: ClassifiedGeminiError = new Error(
      'Google Search Grounding आपके वर्तमान Free Tier में उपलब्ध नहीं है।'
    );
    e.statusCode = 429;
    e.errorCode = 'GROUNDING_UNSUPPORTED';
    e.groundingUnsupported = true;
    e.quotaExhausted = true;
    e.needsManualSource = true;
    return e;
  }

  const looksLikeToolUnsupported =
    raw.includes('google_search') ||
    raw.includes('grounding') ||
    (raw.includes('tool') && (raw.includes('not supported') || raw.includes('unavailable') || raw.includes('invalid') || raw.includes('disabled') || raw.includes('billing')));
  if (
    looksLikeToolUnsupported ||
    (formatted.statusCode === 400 && (raw.includes('search') || raw.includes('tool')))
  ) {
    formatted.errorCode = 'GROUNDING_UNSUPPORTED';
    formatted.groundingUnsupported = true;
    formatted.needsManualSource = true;
    formatted.message =
      'Google Search Grounding आपके वर्तमान Free Tier में उपलब्ध नहीं है।';
  }
  return formatted;
}

const GENERATED_ARTICLE_SCHEMA = {
  type: 'object',
  properties: {
    insufficientSource: { type: 'boolean' },
    insufficientReason: { type: 'string' },
    titleHi: { type: 'string' },
    titleEn: { type: 'string' },
    slug: { type: 'string' },
    seoTitle: { type: 'string' },
    seoDescription: { type: 'string' },
    focusKeywords: { type: 'string' },
    tags: {
      type: 'array',
      items: { type: 'string' }
    },
    imageAltText: { type: 'string' },
    featuredImageSuggestion: { type: 'string' },
    shortSummaryHi: { type: 'string' },
    shortSummaryEn: { type: 'string' },
    fullContentHi: { type: 'string' },
    fullContentEn: { type: 'string' },
    organizationHi: { type: 'string' },
    organizationEn: { type: 'string' },
    advertisementNumber: { type: 'string' },
    totalVacancies: { type: 'string' },
    salaryPayScale: { type: 'string' },
    applicationStartDate: { type: 'string' },
    applicationLastDate: { type: 'string' },
    examDate: { type: 'string' },
    admitCardDate: { type: 'string' },
    resultDate: { type: 'string' },
    applicationFee: { type: 'string' },
    ageLimit: { type: 'string' },
    eligibility: { type: 'string' },
    requiredDocuments: { type: 'string' },
    selectionProcess: { type: 'string' },
    howToApply: { type: 'string' },
    importantInstructions: { type: 'string' },
    officialApplicationUrl: { type: 'string' },
    officialWebsiteUrl: { type: 'string' },
    officialPdfUrl: { type: 'string' },
    officialSourceName: { type: 'string' },
    stateScope: { type: 'string', enum: ['Bihar', 'Central', 'All India', 'State Specific'] },
    faqs: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          q: { type: 'string' },
          a: { type: 'string' }
        },
        required: ['q', 'a']
      }
    },
    sourceEvidence: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          field: { type: 'string' },
          value: { type: 'string' },
          sourceUrl: { type: 'string' },
          supportingText: { type: 'string' },
          pageReference: { type: 'string' },
          status: { type: 'string', enum: ['unverified', 'missing', 'conflict', 'needs_review'] }
        },
        required: ['field', 'value', 'sourceUrl', 'supportingText', 'pageReference', 'status']
      }
    },
    warnings: {
      type: 'array',
      items: { type: 'string' }
    }
  },
  required: [
    'insufficientSource',
    'titleHi',
    'titleEn',
    'slug',
    'seoTitle',
    'seoDescription',
    'fullContentHi',
    'sourceEvidence',
    'warnings'
  ]
};

function sanitizeGeneratedResult(
  raw: Partial<GeneratedDraftResult>,
  fallbackWebsiteUrl: string,
  fallbackPdfUrl: string,
  extractedAt: string,
  categoryHint = ''
): GeneratedDraftResult {
  const onlyHttp = (val?: string) => {
    const t = (val || '').trim();
    if (!t) return '';
    try {
      const u = new URL(t);
      return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
    } catch {
      return '';
    }
  };

  const rawEvidence = Array.isArray(raw.sourceEvidence) ? raw.sourceEvidence : [];
  const evidence = rawEvidence.slice(0, 30).map((ev) => ({
    field: String(ev.field || 'Detail').slice(0, 100),
    value: String(ev.value || MISSING_HINDI).slice(0, 300),
    sourceUrl: onlyHttp(ev.sourceUrl) || fallbackPdfUrl || fallbackWebsiteUrl || '',
    supportingText: String(ev.supportingText || '').slice(0, 500),
    pageReference: String(ev.pageReference || '').slice(0, 40),
    extractedAt,
    // Strictly never let AI mark anything as 'verified'!
    status:
      ev.status === 'missing' || ev.status === 'conflict' || ev.status === 'needs_review'
        ? ev.status
        : 'unverified'
  })) as GeneratedDraftResult['sourceEvidence'];

  const warnings = Array.isArray(raw.warnings)
    ? raw.warnings.map((w) => String(w || '').trim()).filter(Boolean).slice(0, 20)
    : [];

  const faqs = Array.isArray(raw.faqs)
    ? raw.faqs
        .filter((f) => f && f.q && f.a)
        .slice(0, 12)
        .map((f) => ({ q: String(f.q).slice(0, 260), a: String(f.a).slice(0, 700) }))
    : [];

  return {
    insufficientSource: Boolean(raw.insufficientSource),
    insufficientReason: raw.insufficientReason ? String(raw.insufficientReason) : undefined,
    titleHi: String(raw.titleHi || '').trim(),
    titleEn: String(raw.titleEn || raw.titleHi || '').trim(),
    slug: String(raw.slug || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 140),
    seoTitle: String(raw.seoTitle || '').slice(0, 160),
    seoDescription: String(raw.seoDescription || '').slice(0, 220),
    focusKeywords: String(raw.focusKeywords || '').slice(0, 400),
    tags: Array.isArray(raw.tags) && raw.tags.length > 0
      ? raw.tags.map((t) => String(t || '').trim()).filter(Boolean).slice(0, 15)
      : String(raw.focusKeywords || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 15),
    imageAltText: String(raw.imageAltText || raw.titleEn || raw.titleHi || '').slice(0, 200),
    featuredImageSuggestion: String(
      raw.featuredImageSuggestion ||
        `Clean navy-blue and yellow government update banner featuring "${String(raw.titleEn || raw.titleHi || 'Official Government Notification').slice(0, 90)}" with subtle Indian tricolor or Bihar portal visual elements (no fabricated logos or fake dates).`
    ).slice(0, 400),
    shortSummaryHi: String(raw.shortSummaryHi || '').slice(0, 1000),
    shortSummaryEn: String(raw.shortSummaryEn || '').slice(0, 900),
    fullContentHi: String(raw.fullContentHi || '').slice(0, 58000),
    fullContentEn: String(raw.fullContentEn || '').slice(0, 58000),
    organizationHi: String(raw.organizationHi || '').slice(0, 250),
    organizationEn: String(raw.organizationEn || '').slice(0, 220),
    advertisementNumber: String(raw.advertisementNumber || '').slice(0, 100),
    totalVacancies: String(raw.totalVacancies || '').slice(0, 100),
    salaryPayScale: String(raw.salaryPayScale || '').slice(0, 180),
    applicationStartDate: String(raw.applicationStartDate || '').slice(0, 100),
    applicationLastDate: String(raw.applicationLastDate || '').slice(0, 100),
    examDate: String(raw.examDate || '').slice(0, 100),
    admitCardDate: String(raw.admitCardDate || '').slice(0, 100),
    resultDate: String(raw.resultDate || '').slice(0, 100),
    applicationFee: String(raw.applicationFee || '').slice(0, 1800),
    ageLimit: String(raw.ageLimit || '').slice(0, 900),
    eligibility: String(raw.eligibility || '').slice(0, 7500),
    requiredDocuments: String(raw.requiredDocuments || '').slice(0, 5800),
    selectionProcess: String(raw.selectionProcess || '').slice(0, 3800),
    howToApply: String(raw.howToApply || '').slice(0, 7500),
    importantInstructions: String(raw.importantInstructions || '').slice(0, 5800),
    officialApplicationUrl: (() => {
      const candidate = onlyHttp(raw.officialApplicationUrl);
      if (!candidate || !isOfficialGovDomain(candidate)) return '';
      const postIdentity = {
        title: String(raw.titleHi || raw.titleEn || ''),
        slug: String(raw.slug || ''),
        category: categoryHint,
        tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
        advertisementNumber: String(raw.advertisementNumber || ''),
        organization: String(raw.organizationHi || raw.organizationEn || '')
      };
      const topic = detectLinkTopicKind(postIdentity);
      return isLinkRelevantToTopic(
        topic,
        {
          url: candidate,
          isDirectPdf: /\.pdf(?:$|[?#])/i.test(candidate),
          isOfficial: true
        },
        postIdentity
      )
        ? candidate
        : '';
    })(),
    officialWebsiteUrl: (() => {
      const candidate = onlyHttp(raw.officialWebsiteUrl) || fallbackWebsiteUrl;
      if (!candidate || !isOfficialGovDomain(candidate)) return '';
      const postIdentity = {
        title: String(raw.titleHi || raw.titleEn || ''),
        slug: String(raw.slug || ''),
        category: categoryHint,
        tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
        advertisementNumber: String(raw.advertisementNumber || ''),
        organization: String(raw.organizationHi || raw.organizationEn || '')
      };
      const topic = detectLinkTopicKind(postIdentity);
      return isLinkRelevantToTopic(topic, { url: candidate, type: 'official', isOfficial: true }, postIdentity)
        ? candidate
        : '';
    })(),
    officialPdfUrl: (() => {
      const candidate = onlyHttp(raw.officialPdfUrl) || fallbackPdfUrl;
      if (!candidate || !isOfficialGovDomain(candidate)) return '';
      const postIdentity = {
        title: String(raw.titleHi || raw.titleEn || ''),
        slug: String(raw.slug || ''),
        category: categoryHint,
        tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
        advertisementNumber: String(raw.advertisementNumber || ''),
        organization: String(raw.organizationHi || raw.organizationEn || '')
      };
      const topic = detectLinkTopicKind(postIdentity);
      return isLinkRelevantToTopic(
        topic,
        {
          url: candidate,
          type: 'pdf',
          isDirectPdf: true,
          isOfficial: true
        },
        postIdentity
      )
        ? candidate
        : '';
    })(),
    officialSourceName: String(raw.officialSourceName || '').slice(0, 200),
    stateScope:
      raw.stateScope === 'Central' ||
      raw.stateScope === 'All India' ||
      raw.stateScope === 'State Specific'
        ? raw.stateScope
        : 'Bihar',
    faqs,
    sourceEvidence: evidence,
    warnings
  };
}

export async function generateHindiArticleFromSources(params: {
  category: string;
  websiteUrl?: string;
  websiteExtract?: WebpageExtract | null;
  pdfUrl?: string;
  pdfExtract?: PdfExtract | null;
  extraNotes?: string;
}): Promise<GeneratedDraftResult> {
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error('GEMINI_API_KEY is not configured in the server environment.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  const extractedAt = new Date().toISOString();
  const safeWebsiteUrl = params.websiteExtract?.finalUrl || params.websiteUrl || '';
  const safePdfUrl = params.pdfExtract?.finalUrl || params.pdfUrl || '';

  const blueprintGuidance = buildLongFormSystemGuidance(params.category, 'complete');
  const bp = getTopicBlueprint(params.category);
  const linkTopicKind = detectLinkTopicKind({
    category: params.category,
    url: safeWebsiteUrl || safePdfUrl,
    title: params.websiteExtract?.title || '',
    sourceText: `${params.websiteExtract?.textContent || ''} ${params.pdfExtract?.textContent || ''}`.slice(0, 1200)
  });
  const categoryLinkRule = buildCategoryLinkPromptRules(linkTopicKind);

  const systemInstruction = `You are the Senior Hindi Content Editor and Government Information Researcher for Scheme 2U (Bihar First, All India Second).
Your job is to prepare a comprehensive, ultra-detailed, crystal-clear, original, non-repetitive Hindi **Complete Guide** strictly from the provided official source webpage and/or official notification PDF so a common user understands EVERYTHING without visiting another site.

${blueprintGuidance}

${categoryLinkRule}

NON-NEGOTIABLE ACCURACY & ZERO-DUPLICATION RULES:
1. NEVER invent, guess, or estimate ANY notification number, vacancy count, date, fee, age limit, eligibility rule, selection step, salary, benefit amount, portal button, or URL.
2. When any factual field is not clearly stated in the supplied official source, write EXACTLY: "${MISSING_HINDI}".
3. If two sources conflict on Advt. No., dates, vacancies, fees, or amounts, NEVER silently pick one — mark sourceEvidence[].status = "conflict" and explain clearly in warnings[] for Admin Review.
4. Do NOT output any AI confidence score or claim the post is verified. Every evidence item status MUST be one of: "unverified", "missing", "conflict", or "needs_review".
5. If the supplied source lacks enough genuine notification details to write a trustworthy draft, set insufficientSource: true and explain clearly in insufficientReason.
6. STRICT ZERO-DUPLICATION & LONG-FORM STRUCTURE:
   - shortSummaryHi: concise 2–3 sentence overview + current update (do NOT dump full dates/fees/documents here).
   - fullContentHi: Rich long-form Markdown article in simple Hindi (Devanagari) with clean "## Heading", "### Subheading", natural full explanatory paragraphs (not bullet-only dumps!), "- bullet" lists, and Markdown tables (NO HTML tags). Aim for the topic target (${bp.targetMinWords}–${bp.targetMaxWords} words overall across the guide) ONLY using genuine helpful explanation — NEVER pad with repetition or fake facts!
   - Do NOT repeat the exact shortSummaryHi paragraph word-for-word inside fullContentHi, and do NOT duplicate the same date list or short doc list multiple times.
   - Conclusion (निष्कर्ष): Short practical final advice ONLY — never repeat the introduction!
   - faqs[]: ${bp.recommendedFaqMin}–${bp.recommendedFaqMax} real, unique Hindi Q&As NOT already answered word-for-word in the main sections (zero invented facts).
7. DETAILED VERTICAL APPLICATION PROCESS (howToApply field):
   Write detailed vertical Step-by-Step instructions tailored ONLY to the real official portal (never add Registration if not needed, never invent non-existent buttons):
   Step 1: Official Website खोलें
   - आधिकारिक वेबसाइट का नाम व सही अनुभाग बताएँ।
   Step 2: Registration / OTR करें (केवल लागू होने पर)
   - New Registration, Mobile/Email व OTP सत्यापन समझाएँ।
   Step 3: Login करें (केवल लागू होने पर)
   Step 4: Application Form भरें (नाम, DOB, पता, योग्यता में मुख्य सावधानियाँ)
   Step 5: Documents / Photo / Signature Upload करें (आधिकारिक फॉर्मेट/साइज सीमा यदि दी हो)
   Step 6: Preview और त्रुटि जाँच
   Step 7: Final Submit और Receipt / Application Number सुरक्षित रखना
   Step 8: आगे की प्रक्रिया (Status / Admit Card / Verification / Payment कैसे देखें)
   Omit any step that does not apply to the real portal!
8. Retain exact supporting quotation text in sourceEvidence[].supportingText and PDF "[Page X]" reference in pageReference when available.
9. Official government portals and notification PDFs are primary proof. Community/news sites (Online Update STM, Umesh Talks) are discovery leads only — NEVER proof.
10. Never copy third-party articles or use clickbait urgency.`;

  const sourceParts: string[] = [];
  sourceParts.push(`Target Category: ${params.category}`);
  if (safeWebsiteUrl) {
    sourceParts.push(`Official Website URL: ${safeWebsiteUrl}`);
  }
  if (params.websiteExtract?.ok) {
    sourceParts.push(
      `--- WEBPAGE EXTRACT (${params.websiteExtract.extractedAt}) ---\nTitle: ${params.websiteExtract.title || ''}\nDescription: ${params.websiteExtract.description || ''}\nDiscovered PDF Links: ${(params.websiteExtract.pdfLinks || []).join(', ')}\nDiscovered Apply Links: ${(params.websiteExtract.applyLinks || []).join(', ')}\nContent:\n${params.websiteExtract.textContent}`
    );
  }
  if (safePdfUrl) {
    sourceParts.push(`Notification PDF URL: ${safePdfUrl}`);
  }
  if (params.pdfExtract?.ok && params.pdfExtract.textContent) {
    sourceParts.push(
      `--- NOTIFICATION PDF EXTRACT (${params.pdfExtract.pageCount} pages, ${params.pdfExtract.extractedAt}) ---\n${params.pdfExtract.textContent}`
    );
  }
  if (params.extraNotes?.trim()) {
    sourceParts.push(`Admin Notes: ${params.extraNotes.trim().slice(0, 1000)}`);
  }

  const promptText = `${sourceParts.join('\n\n')}\n\nPrepare the complete structured Hindi draft article strictly from the official evidence above. Also generate concise English titleEn/shortSummaryEn/seoTitle/seoDescription/slug (lowercase hyphenated ASCII only), relevant tags[] (5–10 items), imageAltText, and featuredImageSuggestion (clean navy-blue/yellow banner concept without fake logos or fabricated dates).`;

  const input: string | Array<Record<string, unknown>> =
    params.pdfExtract?.base64ForMultimodal
      ? [
          {
            type: 'document',
            mime_type: 'application/pdf',
            data: params.pdfExtract.base64ForMultimodal
          },
          {
            type: 'text',
            text: `${promptText}\n(Note: Attached PDF is a scanned notification. Read visible text carefully, note page references, and do not guess blurry text.)`
          }
        ]
      : promptText;

  const parsed = await createJsonInteraction<Partial<GeneratedDraftResult>>(
    ai,
    {
      model: GEMINI_MODEL,
      system_instruction: systemInstruction,
      input: input as never,
      generation_config: {
        thinking_level: 'medium'
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: GENERATED_ARTICLE_SCHEMA
      },
      store: false
    },
    'generating the Hindi draft article'
  );

  return sanitizeGeneratedResult(parsed, safeWebsiteUrl, safePdfUrl, extractedAt, params.category);
}

export type EditorAiAction =
  | 'regenerate_article'
  | 'regenerate_title'
  | 'improve_hindi'
  | 'correct_grammar'
  | 'expand_to_longform';

export async function runEditorAiAction(params: {
  action: EditorAiAction;
  titleHi: string;
  titleEn: string;
  shortSummaryHi: string;
  contentHi: string;
  category: string;
  sourceContext?: string;
}): Promise<{
  titleHi?: string;
  titleEn?: string;
  shortSummaryHi?: string;
  contentHi?: string;
  notes?: string;
}> {
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error('GEMINI_API_KEY is not configured in the server environment.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  const bp = getTopicBlueprint(params.category);
  const instructions: Record<EditorAiAction, string> = {
    regenerate_article:
      'Rewrite the Hindi article clearly with clean "## " headings, vertical well-developed paragraphs, Markdown tables where useful, and bullet lists. Remove duplicate repeated paragraphs/intros/dates and keep Conclusion to brief final advice ONLY. Preserve EVERY factual number, date, fee, URL, and missing-info notice verbatim. NEVER invent new facts.',
    regenerate_title:
      'Generate one clear, accurate, non-clickbait SEO-friendly Hindi title (titleHi) and matching concise English title (titleEn) strictly matching the existing facts.',
    improve_hindi:
      'Polish the Hindi wording to be natural, easy to read for Bihar & All-India readers, removing awkward phrasing and any duplicate/repeated facts while keeping EVERY factual number, date, fee, and link 100% unchanged.',
    correct_grammar:
      'Fix Hindi spelling, matra, punctuation, and grammar mistakes without changing meaning, numbers, dates, fees, or URLs.',
    expand_to_longform: `Expand this Hindi draft into a thorough, genuinely helpful Complete Guide (${bp.targetMinWords}–${bp.targetMaxWords} words target when genuine details exist) following this topic blueprint:\n${buildLongFormSystemGuidance(params.category, 'complete')}\nCRITICAL: Keep EVERY existing verified fact, date, fee, URL, heading, and missing-info notice intact — NEVER delete existing information, NEVER repeat the same intro/bullets just to add words, and mark any unconfirmed official fact as "${OFFICIAL_UNCONFIRMED_HI}".`
  };

  const schema = {
    type: 'object',
    properties: {
      titleHi: { type: 'string' },
      titleEn: { type: 'string' },
      shortSummaryHi: { type: 'string' },
      contentHi: { type: 'string' },
      notes: { type: 'string' }
    },
    required: ['notes']
  };

  return await createJsonInteraction<{
    titleHi?: string;
    titleEn?: string;
    shortSummaryHi?: string;
    contentHi?: string;
    notes?: string;
  }>(
    ai,
    {
      model: GEMINI_MODEL,
      system_instruction: `You are an accurate Senior Hindi Content Editor for Scheme 2U. ${instructions[params.action]} Never output HTML tags. Never invent facts.`,
      input: `Category: ${params.category}
Current Title (HI): ${params.titleHi}
Current Title (EN): ${params.titleEn}
Current Summary (HI): ${params.shortSummaryHi}
Current Article (HI):
${params.contentHi.slice(0, 42000)}
${params.sourceContext ? `\nSource Reference Context:\n${params.sourceContext.slice(0, 8000)}` : ''}`,
      generation_config: {
        thinking_level: params.action === 'expand_to_longform' || params.action === 'regenerate_article' ? 'medium' : 'low'
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema
      },
      store: false
    },
    'running the AI editor action'
  );
}

/**
 * Generates an additional continuation part (Part 1 / Part 2 / Part 3 / Missing Sections)
 * so long 2,000–3,000+ word Complete Guides can be built incrementally without hitting
 * output limits or overwriting already-generated text.
 */
export async function generateArticleContinuationPart(params: {
  topic: string;
  category: string;
  mode: ArticlePartMode;
  stateScope?: string;
  existingContentHi?: string;
  missingSections?: string[];
  sourceContext?: string;
  extraNotes?: string;
}): Promise<{
  sectionContentHi: string;
  additionalFaqs: Array<{ q: string; a: string }>;
  notes: string;
  warnings: string[];
}> {
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error('GEMINI_API_KEY is not configured in the server environment.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  const bp = getTopicBlueprint(params.category);
  const guidance = buildLongFormSystemGuidance(
    params.category,
    params.mode,
    params.missingSections
  );

  const schema = {
    type: 'object',
    properties: {
      sectionContentHi: { type: 'string' },
      additionalFaqs: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            q: { type: 'string' },
            a: { type: 'string' }
          },
          required: ['q', 'a']
        }
      },
      notes: { type: 'string' },
      warnings: {
        type: 'array',
        items: { type: 'string' }
      }
    },
    required: ['sectionContentHi', 'additionalFaqs', 'notes', 'warnings']
  };

  const raw = await createJsonInteraction<{
    sectionContentHi?: string;
    additionalFaqs?: Array<{ q?: string; a?: string }>;
    notes?: string;
    warnings?: string[];
  }>(
    ai,
    {
      model: GEMINI_MODEL,
      system_instruction: `You are the Senior Hindi Content Architect for Scheme 2U.
Write ONLY the requested NEW continuation sections in clean Markdown ("## ", "### ", full explanatory Hindi paragraphs, "- " bullets, Markdown tables where genuinely useful; NO HTML tags).

${guidance}

STRICT SAFETY & NO-DUPLICATION RULES:
1. Read EXISTING ARTICLE carefully and DO NOT repeat or rewrite sections that are already covered!
2. Do NOT overwrite or delete anything; return ONLY the newly generated Markdown sections in "sectionContentHi".
3. NEVER invent dates, fees, vacancies, benefit amounts, portal buttons, or URLs. Write EXACTLY "${OFFICIAL_UNCONFIRMED_HI}" wherever official confirmation is missing.
4. Return 0–5 genuinely NEW unique Hindi FAQs in "additionalFaqs" ONLY for questions not already covered (especially helpful for Part 3 or expand_missing).
5. Return honest warnings[] reminding Admin to verify official source details before publishing.`,
      input: `Topic: ${params.topic.slice(0, 260)}
Category: ${params.category} (${bp.labelEn})
State/Region Scope: ${params.stateScope || 'Bihar'}
Requested Part Mode: ${params.mode}
${params.extraNotes?.trim() ? `Admin Notes: ${params.extraNotes.trim().slice(0, 800)}` : ''}
${params.sourceContext?.trim() ? `\n--- OFFICIAL SOURCE CONTEXT ---\n${params.sourceContext.trim().slice(0, 12000)}` : '\nNo live official source attached — mark unconfirmed current dates/fees/vacancies/URLs with "अभी आधिकारिक पुष्टि उपलब्ध नहीं है।".'}

--- EXISTING ARTICLE (DO NOT REPEAT ALREADY COVERED SECTIONS) ---
${(params.existingContentHi || '').trim().slice(0, 32000) || '(Empty — write fresh starting sections)'}`,
      generation_config: {
        thinking_level: 'medium'
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema
      },
      store: false
    },
    'generating article continuation part'
  );

  return {
    sectionContentHi: String(raw.sectionContentHi || '').trim().slice(0, 30000),
    additionalFaqs: Array.isArray(raw.additionalFaqs)
      ? raw.additionalFaqs
          .filter((f) => f && f.q && f.a)
          .slice(0, 8)
          .map((f) => ({ q: String(f.q).trim().slice(0, 260), a: String(f.a).trim().slice(0, 700) }))
      : [],
    notes: String(raw.notes || '').trim().slice(0, 500),
    warnings: Array.isArray(raw.warnings)
      ? raw.warnings.map((w) => String(w || '').trim()).filter(Boolean).slice(0, 10)
      : []
  };
}

export async function recheckSourceForChanges(params: {
  existingPost: {
    titleHi?: string;
    titleEn?: string;
    applicationStartDate?: string;
    applicationLastDate?: string;
    examDate?: string;
    admitCardDate?: string;
    resultDate?: string;
    applicationFee?: string;
    totalVacancies?: string;
    eligibility?: string;
    officialApplicationUrl?: string;
  };
  websiteExtract?: WebpageExtract | null;
  pdfExtract?: PdfExtract | null;
}): Promise<{
  sourceChanged: boolean;
  summary: string;
  changes: { field: string; oldValue: string; newValue: string; supportingText: string }[];
}> {
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error('GEMINI_API_KEY is not configured in the server environment.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  const schema = {
    type: 'object',
    properties: {
      sourceChanged: { type: 'boolean' },
      summary: { type: 'string' },
      changes: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            field: { type: 'string' },
            oldValue: { type: 'string' },
            newValue: { type: 'string' },
            supportingText: { type: 'string' }
          },
          required: ['field', 'oldValue', 'newValue', 'supportingText']
        }
      }
    },
    required: ['sourceChanged', 'summary', 'changes']
  };

  const fetched = [
    params.websiteExtract?.ok ? `WEBPAGE:\n${params.websiteExtract.textContent.slice(0, 14000)}` : '',
    params.pdfExtract?.ok ? `PDF:\n${params.pdfExtract.textContent.slice(0, 14000)}` : ''
  ]
    .filter(Boolean)
    .join('\n\n');

  const raw = await createJsonInteraction<{
    sourceChanged?: boolean;
    summary?: string;
    changes?: { field: string; oldValue: string; newValue: string; supportingText: string }[];
  }>(
    ai,
    {
      model: GEMINI_MODEL,
      system_instruction:
        'Compare the existing published Scheme 2U record against the freshly fetched official source content. Report ONLY concrete factual changes (extended dates, revised fees, new exam/admit-card/result dates, updated vacancies or eligibility). Never invent changes. If nothing changed or the source is unrelated/incomplete, set sourceChanged to false.',
      input: `EXISTING POST DATA:\n${JSON.stringify(params.existingPost, null, 2)}\n\nFRESH OFFICIAL SOURCE:\n${fetched}`,
      generation_config: {
        thinking_level: 'low'
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema
      },
      store: false
    },
    'comparing official source changes'
  );

  return {
    sourceChanged: Boolean(raw.sourceChanged && Array.isArray(raw.changes) && raw.changes.length > 0),
    summary: String(raw.summary || '').slice(0, 1000),
    changes: Array.isArray(raw.changes) ? raw.changes.slice(0, 15) : []
  };
}

const RESEARCH_ARTICLE_SCHEMA = {
  type: 'object',
  properties: {
    ...GENERATED_ARTICLE_SCHEMA.properties,
    unverifiedItems: {
      type: 'array',
      items: { type: 'string' }
    },
    conflicts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          field: { type: 'string' },
          summary: { type: 'string' },
          sources: {
            type: 'array',
            items: { type: 'string' }
          }
        },
        required: ['field', 'summary', 'sources']
      }
    }
  },
  required: [
    ...GENERATED_ARTICLE_SCHEMA.required,
    'unverifiedItems',
    'conflicts'
  ]
};

const FREE_TIER_RESEARCH_SCHEMA = {
  type: 'object',
  properties: {
    titleHi: { type: 'string' },
    titleEn: { type: 'string' },
    slug: { type: 'string' },
    seoTitle: { type: 'string' },
    seoDescription: { type: 'string' },
    focusKeywords: { type: 'string' },
    tags: {
      type: 'array',
      items: { type: 'string' }
    },
    imageAltText: { type: 'string' },
    featuredImageSuggestion: { type: 'string' },
    shortSummaryHi: { type: 'string' },
    shortSummaryEn: { type: 'string' },
    fullContentHi: { type: 'string' },
    organizationHi: { type: 'string' },
    organizationEn: { type: 'string' },
    eligibility: { type: 'string' },
    requiredDocuments: { type: 'string' },
    selectionProcess: { type: 'string' },
    howToApply: { type: 'string' },
    importantInstructions: { type: 'string' },
    officialSourceName: { type: 'string' },
    stateScope: { type: 'string', enum: ['Bihar', 'Central', 'All India', 'State Specific'] },
    faqs: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          q: { type: 'string' },
          a: { type: 'string' }
        },
        required: ['q', 'a']
      }
    },
    warnings: {
      type: 'array',
      items: { type: 'string' }
    }
  },
  required: [
    'titleHi',
    'titleEn',
    'slug',
    'seoTitle',
    'seoDescription',
    'shortSummaryHi',
    'fullContentHi',
    'faqs',
    'warnings'
  ]
};

const FREE_TIER_UNCONFIRMED_FIELDS = [
  'Official notification',
  'Announcement date',
  'Application start date',
  'Last date',
  'Eligibility',
  'Age limit',
  'Application fee',
  'Required documents',
  'Benefits/payment amount',
  'Application process',
  'Official links'
] as const;

export async function researchTopicAndGenerateDraft(params: {
  topic: string;
  category: string;
  statePriority?: 'Bihar First' | 'All India';
  extraNotes?: string;
}): Promise<TopicResearchResult> {
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error('GEMINI_API_KEY is not configured in the server environment.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  const cleanTopic = String(params.topic || '').trim().slice(0, 240);
  if (!cleanTopic) {
    const err = new Error('Please enter a government scheme, job, exam, admit card, result, or scholarship topic.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }

  const checkedAt = new Date().toISOString();
  const todayLabel = checkedAt.split('T')[0];
  const stateFocus = params.statePriority === 'All India' ? 'All India (also check Bihar relevance)' : 'Bihar First, then All India';
  const priorityList = PRIORITY_OFFICIAL_DOMAINS.join(', ');

  // --- STAGE 1: FREE-TIER SAFE CHECK (Google Search Grounding disabled by default on Free Tier) ---
  let researchText = '';
  let citations: GroundedCitation[] = [];
  let searchSkippedForFreeTier = !GEMINI_FREE_TIER_GROUNDING_ENABLED;
  let freeTierNote = searchSkippedForFreeTier
    ? 'Free Tier मोड में Google Search Grounding बंद है (क्योंकि इस कुंजी पर Grounding से HTTP 429 मिलता है और Billing चालू नहीं की गई है)। यह ड्राफ्ट सामान्य Gemini टेक्स्ट जेनरेशन से तैयार हुआ है और लाइव सरकारी वेबसाइट से स्वतंत्र रूप से सत्यापित नहीं है। सटीक विवरण के लिए Official URL / PDF Upload टैब में आधिकारिक स्रोत जोड़ें।'
    : undefined;

  if (GEMINI_FREE_TIER_GROUNDING_ENABLED) {
    try {
      const researchInteraction = await ai.interactions.create(
        {
          model: GEMINI_MODEL,
          system_instruction: `You are a strict Indian Government Information Researcher for Scheme 2U.
Today's date is ${todayLabel}.
Focus priority: ${stateFocus}.

RULES:
1. Search Google for current, verified information about the requested topic.
2. STRONGLY prioritize official Indian government websites and notifications, especially:
   ${priorityList}
   (and any other genuine .gov.in / .nic.in / .ac.in / .edu.in portals).
3. Extract and verify ALL of these details when publicly confirmed:
   - Official notification / advertisement number
   - Announcement date
   - Application start date
   - Last date
   - Eligibility / educational qualification
   - Age limit
   - Application fee
   - Required documents
   - Benefits / payment amount / salary pay scale
   - Selection process (if applicable)
   - Application process (step-by-step)
   - Official website, notification PDF, and application links
4. For EVERY important fact, include the exact source URL where it came from.
5. NEVER invent, guess, or estimate dates, fees, vacancies, benefits, eligibility, or URLs.
6. If any information is NOT officially confirmed, explicitly write: "${OFFICIAL_UNCONFIRMED_HI}"
7. If two sources disagree on any fact (date, fee, amount, eligibility, link), explicitly flag the CONFLICT and list both source URLs and values.
8. Clearly mention if the topic appears outdated, rumored, or lacks an official government notification.`,
          input: `Research this government update thoroughly using Google Search:
Topic: ${cleanTopic}
Category: ${params.category}
Priority: ${stateFocus}
${params.extraNotes?.trim() ? `Admin Notes: ${params.extraNotes.trim().slice(0, 600)}` : ''}

Provide a structured factual research dossier with source URLs for each fact, unconfirmed items, and any conflicting details found across sources.`,
          tools: [{ type: 'google_search' }],
          generation_config: {
            thinking_level: 'low'
          },
          store: false
        },
        // Strictly 1 attempt for google_search — never waste quota retrying 429
        GEMINI_NO_RETRY_OPTIONS
      );

      researchText = extractInteractionText(researchInteraction);
      citations = extractUrlCitations(researchInteraction);
    } catch (err) {
      const classified = classifyGroundingError(err);
      if (classified.errorCode === 'GROUNDING_UNSUPPORTED' || classified.statusCode === 429) {
        // Free Tier fallback: degrade gracefully to normal Gemini draft without grounding (NO paid switch!)
        searchSkippedForFreeTier = true;
        freeTierNote =
          'Google Search Grounding पर HTTP 429 / सीमा के कारण सामान्य Free Tier Gemini से ड्राफ्ट तैयार किया गया है। सभी तिथियों, शुल्क, पात्रता और लिंक की आधिकारिक पुष्टि स्वयं करें या Official URL / PDF Upload विकल्प उपयोग करें।';
      } else {
        throw classified;
      }
    }
  }

  const officialCitations = citations.filter((c) => c.isOfficialDomain);
  const otherCitations = citations.filter((c) => !c.isOfficialDomain);
  const allowedUrlSet = new Set(citations.map((c) => c.url));
  const primaryOfficialUrl = officialCitations[0]?.url || citations[0]?.url || '';
  const priorityDomainsMatched = Array.from(
    new Set(
      citations
        .map((c) => c.matchedPriorityDomain)
        .filter((d): d is string => Boolean(d))
    )
  );

  // --- STAGE 2: STRICT STRUCTURED JSON DRAFT GENERATION (Normal Free Tier Gemini, NO grounding) ---
  const citationListText =
    citations.length > 0
      ? citations
          .map(
            (c, i) =>
              `${i + 1}. [${c.isPriorityDomain ? 'PRIORITY OFFICIAL' : c.isOfficialDomain ? 'OFFICIAL GOVT' : 'OTHER REFERENCE'}] ${c.title} — ${c.url}`
          )
          .join('\n')
      : 'No live web search citations available (Free Tier mode — Google Search Grounding skipped).';

  const freeTierBlueprintGuidance = buildLongFormSystemGuidance(params.category, 'complete');
  const researchBp = getTopicBlueprint(params.category);

  const freeTierInstruction = searchSkippedForFreeTier
    ? `
IMPORTANT FREE-TIER NO-SEARCH MODE:
Live Google Search Grounding is DISABLED. You have NO live web search results for today's dates or links.
- DO NOT invent or guess ANY advertisement number, exact date, last date, exam date, fee amount, payment amount, vacancy count, or URL.
- Whenever a current official fact is not confirmed, write EXACTLY: "${OFFICIAL_UNCONFIRMED_HI}"
- Write a genuinely comprehensive, ultra-useful, well-structured, SEO-friendly Hindi **Complete Guide** (aiming toward ${researchBp.targetMinWords}–${researchBp.targetMaxWords} words overall where genuinely helpful, never filler/repetition) explaining the topic thoroughly in simple Hindi paragraphs: purpose, importance, who generally applies, typical documents & preparation checks, real portal workflow guidance (marking unconfirmed live URLs/dates clearly), verification/status/correction guidance, precautions, clean SEO title, meta description, keywords, tags[], featuredImageSuggestion, and ${researchBp.recommendedFaqMin}–${researchBp.recommendedFaqMax} helpful unique Hindi FAQs.`
    : '';

  const parsed = await createJsonInteraction<
    Partial<GeneratedDraftResult> & {
      unverifiedItems?: string[];
      conflicts?: ResearchConflictItem[];
    }
  >(
    ai,
    {
      model: GEMINI_MODEL,
      system_instruction: searchSkippedForFreeTier
        ? `You are the Senior Hindi Editorial Writer for Scheme 2U (Bihar First, All India Second).
Prepare a comprehensive, long-form, non-repetitive, SEO-friendly, simple Hindi Complete Guide draft for the given topic in Free Tier no-search mode.
${freeTierBlueprintGuidance}
${freeTierInstruction}
RULES:
1. NEVER invent dates, amounts, vacancy counts, fees, eligibility numbers, advertisement numbers, portal buttons, or URLs.
2. For ANY unconfirmed official fact, write EXACTLY: "${OFFICIAL_UNCONFIRMED_HI}"
3. STRICT ZERO DUPLICATION & HIGH READABILITY:
   - shortSummaryHi: brief 2-3 sentence overview only.
   - fullContentHi: clean long-form Markdown with "## " headings, "### " subheadings, full natural Hindi paragraphs (not bullet-only dumps!), "- " bullets, and tables where useful (NO HTML tags). Do NOT duplicate the exact shortSummaryHi paragraph word-for-word!
   - howToApply: detailed vertical "Step 1: ...\n- ..." format covering only real/applicable portal steps, marking unconfirmed portal URLs with "${OFFICIAL_UNCONFIRMED_HI}".
   - faqs[]: ${researchBp.recommendedFaqMin}-${researchBp.recommendedFaqMax} unique Hindi FAQs covering questions NOT already answered directly in the body (zero invented facts).
4. Generate concise English titleEn/shortSummaryEn/seoTitle/seoDescription/slug (lowercase hyphenated ASCII only), 5-10 tags[], imageAltText, featuredImageSuggestion (no fake dates/logos), and warnings[].`
        : `You are the Senior Hindi Editorial Writer for Scheme 2U (Bihar First, All India Second).
Convert the provided topic/research input into a comprehensive, long-form, non-repetitive, SEO-friendly, simple Hindi Complete Guide draft and structured fact-verification report.
${freeTierBlueprintGuidance}
CRITICAL ACCURACY & ZERO-DUPLICATION RULES:
1. NEVER invent dates, amounts, vacancy counts, fees, eligibility numbers, portal buttons, or URLs.
2. Only use URLs that appear in the Retrieved Citations list below. If none are listed, leave URL fields empty ("").
3. For ANY fact not officially confirmed, write EXACTLY: "${OFFICIAL_UNCONFIRMED_HI}"
4. STRICT ZERO DUPLICATION across JSON fields:
   - shortSummaryHi: 2-3 sentence intro & current update ONLY.
   - fullContentHi: rich long-form Markdown with "## " headings, "### " subheadings, full natural Hindi paragraphs, "- " bullets, and tables (NO HTML tags) targeting ${researchBp.targetMinWords}–${researchBp.targetMaxWords} words overall where supported by real info — zero filler or repeated intros!
   - howToApply: detailed vertical "Step 1: ...\n- ..." step-by-step instructions matching the REAL official portal only (skip irrelevant steps like Registration if not needed).
   - faqs: ${researchBp.recommendedFaqMin}-${researchBp.recommendedFaqMax} unique Hindi Q&As ONLY for questions not clearly answered in the main sections (zero invented facts).
   - SEO metadata: seoTitle, seoDescription (<=160 chars), focusKeywords, tags[] (5-10), featuredImageSuggestion, imageAltText.
5. Populate sourceEvidence[] with key facts (status: "unverified", "missing", "conflict", or "needs_review" — NEVER "verified"; mark conflicting notices as "conflict"!).
6. Put every unconfirmed detail into unverifiedItems[], every conflicting fact into conflicts[], and practical warnings into warnings[].`,
      input: searchSkippedForFreeTier
        ? `Topic: ${cleanTopic}
Category: ${params.category}
Priority: ${stateFocus}
Last Checked Date: ${todayLabel}
${params.extraNotes?.trim() ? `Admin Notes: ${params.extraNotes.trim().slice(0, 600)}` : ''}

No live search was performed (Free Tier mode). Write a thorough, safe, unverified Hindi Complete Guide draft and mark all specific official notification facts with "${OFFICIAL_UNCONFIRMED_HI}".`
        : `Topic: ${cleanTopic}
Category: ${params.category}
Priority: ${stateFocus}
Last Checked Date: ${todayLabel}
${params.extraNotes?.trim() ? `Admin Notes: ${params.extraNotes.trim().slice(0, 600)}` : ''}

--- RETRIEVED CITATIONS (use ONLY these URLs) ---
${citationListText}

${researchText ? `--- RESEARCH DOSSIER ---\n${researchText.slice(0, 24000)}` : '--- RESEARCH DOSSIER ---\nNo live search was performed.'}

Generate the complete structured JSON long-form draft article + fact-verification summary.`,
      generation_config: {
        thinking_level: 'medium'
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: searchSkippedForFreeTier ? FREE_TIER_RESEARCH_SCHEMA : RESEARCH_ARTICLE_SCHEMA
      },
      store: false
    },
    'structuring_researched_hindi_draft'
  );

  const sanitizedDraft = sanitizeGeneratedResult(parsed, primaryOfficialUrl, '', checkedAt);

  // Guardrail: drop any URLs not present in actual retrieved citations so the AI cannot fabricate links
  const filterToRetrievedUrl = (candidate: string): string => {
    const clean = safeHttpUrl(candidate);
    if (!clean || allowedUrlSet.size === 0) return '';
    return allowedUrlSet.has(clean) ? clean : '';
  };

  sanitizedDraft.officialApplicationUrl = filterToRetrievedUrl(sanitizedDraft.officialApplicationUrl);
  sanitizedDraft.officialPdfUrl = filterToRetrievedUrl(sanitizedDraft.officialPdfUrl);
  sanitizedDraft.officialWebsiteUrl = filterToRetrievedUrl(sanitizedDraft.officialWebsiteUrl);

  if (searchSkippedForFreeTier) {
    // Deterministic unverified placeholders — zero fabricated notification dates/fees/links in no-search mode
    sanitizedDraft.advertisementNumber = OFFICIAL_UNCONFIRMED_HI;
    sanitizedDraft.totalVacancies = OFFICIAL_UNCONFIRMED_HI;
    sanitizedDraft.salaryPayScale = OFFICIAL_UNCONFIRMED_HI;
    sanitizedDraft.applicationStartDate = OFFICIAL_UNCONFIRMED_HI;
    sanitizedDraft.applicationLastDate = OFFICIAL_UNCONFIRMED_HI;
    sanitizedDraft.examDate = OFFICIAL_UNCONFIRMED_HI;
    sanitizedDraft.admitCardDate = OFFICIAL_UNCONFIRMED_HI;
    sanitizedDraft.resultDate = OFFICIAL_UNCONFIRMED_HI;
    sanitizedDraft.applicationFee = OFFICIAL_UNCONFIRMED_HI;
    sanitizedDraft.ageLimit = OFFICIAL_UNCONFIRMED_HI;
    sanitizedDraft.officialApplicationUrl = '';
    sanitizedDraft.officialWebsiteUrl = '';
    sanitizedDraft.officialPdfUrl = '';
    sanitizedDraft.insufficientSource = true;
    sanitizedDraft.insufficientReason =
      sanitizedDraft.insufficientReason ||
      'लाइव Google Search Grounding (Free Tier) उपलब्ध नहीं था। आधिकारिक तारीख, शुल्क, पात्रता और लिंक के लिए Official URL / Notification PDF अपलोड करें।';
    sanitizedDraft.sourceEvidence = FREE_TIER_UNCONFIRMED_FIELDS.map((field) => ({
      field,
      value: OFFICIAL_UNCONFIRMED_HI,
      sourceUrl: '',
      supportingText: '',
      pageReference: '',
      extractedAt: checkedAt,
      status: 'missing' as const
    }));
  } else {
    // Rebuild strict evidence URLs against retrieved citations
    sanitizedDraft.sourceEvidence = sanitizedDraft.sourceEvidence.map((ev) => ({
      ...ev,
      sourceUrl: filterToRetrievedUrl(ev.sourceUrl) || (ev.status === 'missing' ? '' : primaryOfficialUrl),
      status: ev.status
    }));
  }

  if (searchSkippedForFreeTier) {
    sanitizedDraft.warnings = [
      'Free Tier मोड: लाइव Google Search सत्यापन नहीं किया गया है। प्रकाशित करने से पहले Official Website URL / PDF से सभी तथ्य अवश्य सत्यापित करें।',
      ...sanitizedDraft.warnings
    ].slice(0, 20);
  } else if (officialCitations.length === 0) {
    sanitizedDraft.warnings = [
      'No direct official government (.gov.in / .nic.in / .ac.in) citation was found in search results. Verify manually before publishing.',
      ...sanitizedDraft.warnings
    ].slice(0, 20);
  }

  const conflicts: ResearchConflictItem[] = Array.isArray(parsed.conflicts)
    ? parsed.conflicts
        .filter((c) => c && c.field && c.summary)
        .slice(0, 12)
        .map((c) => ({
          field: String(c.field).slice(0, 120),
          summary: String(c.summary).slice(0, 500),
          sources: Array.isArray(c.sources)
            ? c.sources.map((s) => filterToRetrievedUrl(String(s))).filter(Boolean).slice(0, 6)
            : []
        }))
    : [];

  if (conflicts.length > 0) {
    sanitizedDraft.warnings = [
      `Conflicting details detected across sources for: ${conflicts.map((c) => c.field).join(', ')}. Review carefully before publishing.`,
      ...sanitizedDraft.warnings
    ].slice(0, 20);
  }

  const unverifiedItems: string[] = Array.from(
    new Set([
      ...(Array.isArray(parsed.unverifiedItems)
        ? parsed.unverifiedItems.map((u) => String(u || '').trim()).filter(Boolean)
        : []),
      ...sanitizedDraft.sourceEvidence
        .filter(
          (ev) =>
            ev.status === 'missing' ||
            ev.value.includes(OFFICIAL_UNCONFIRMED_HI) ||
            !ev.sourceUrl
        )
        .map((ev) => `${ev.field}: ${OFFICIAL_UNCONFIRMED_HI}`)
    ])
  ).slice(0, 20);

  const verifiedFacts: ResearchFactItem[] = sanitizedDraft.sourceEvidence
    .filter((ev) => ev.status !== 'missing' && !ev.value.includes(OFFICIAL_UNCONFIRMED_HI))
    .map((ev) => ({
      field: ev.field,
      value: ev.value,
      sourceUrl: ev.sourceUrl,
      pageReference: ev.pageReference || undefined,
      supportingText: ev.supportingText,
      isOfficialSource: ev.sourceUrl ? isOfficialGovDomain(ev.sourceUrl) : false,
      status: ev.status === 'conflict' ? 'conflict' : ev.sourceUrl ? 'cited_needs_review' : 'unverified'
    }));

  const researchSummary: ResearchSummary = {
    checkedAt,
    model: GEMINI_MODEL,
    groundingUsed: citations.length > 0,
    searchSkippedForFreeTier,
    freeTierNote,
    citationsCount: citations.length,
    officialCitations,
    otherCitations,
    priorityDomainsMatched,
    verifiedFacts,
    unverifiedItems,
    conflicts,
    rawResearchNote: searchSkippedForFreeTier
      ? 'Free Tier सुरक्षा नियम: Google Search Grounding बंद रखा गया है ताकि HTTP 429 न आए। Official URL / PDF Upload से सटीक तथ्य निकालकर ड्राफ्ट सत्यापित करें।'
      : officialCitations.length === 0
      ? 'No priority official domain (.gov.in / .nic.in / .ac.in) citation was returned. Consider uploading the official Notification PDF manually.'
      : undefined
  };

  return {
    draft: sanitizedDraft,
    researchSummary
  };
}

