import {
  GEMINI_MODEL,
  GEMINI_FREE_TIER_GROUNDING_ENABLED,
  GEMINI_INTERACTION_REQUEST_OPTIONS,
  GEMINI_NO_RETRY_OPTIONS,
  PRIORITY_OFFICIAL_DOMAINS,
  getGeminiClient,
  extractInteractionText,
  extractUrlCitations,
  formatGeminiError,
  isOfficialGovDomain,
  matchesPriorityDomain,
  type ClassifiedGeminiError,
  type GroundedCitation
} from './geminiService';
import {
  fetchOfficialWebpageCached,
  fetchAndExtractPdf,
  describeFailureCode,
  type DiscoveredLink,
  type SourceFailureCode,
  type WebpageExtract,
  type PdfExtract
} from './sourceFetcher';
import {
  detectLinkTopicKind,
  isLinkRelevantToTopic
} from '../src/utils/linkRelevance';
import {
  MANUAL_LINK_FIELD_PREFIX,
  MANUAL_LINKS_LOCK_FLAG
} from '../src/utils/manualLinks';

export type AutoVerifyClassification = 'verified' | 'hold' | 'incorrect';
export type AutoVerifyClaimStatus =
  | 'verified'
  | 'corrected'
  | 'missing'
  | 'conflict'
  | 'incorrect';

export type AutoVerifyEvidenceMode =
  | 'direct_official_pdf'
  | 'direct_official_page'
  | 'search_grounded_official_source'
  | 'homepage_only_no_matching_notice'
  | 'inaccessible_source'
  | 'no_official_source';

export type AutoVerifyCheckKey =
  | 'official_notification'
  | 'official_pdf'
  | 'notification_date'
  | 'vacancy_corrigendum'
  | 'benefit_amount'
  | 'eligibility_income'
  | 'application_deadlines'
  | 'active_closed_status';

export type AutoVerifyCheckValue = 'confirmed' | 'not_applicable' | 'unconfirmed';

export interface AutoVerifyFetchAttempt {
  url: string;
  kind: 'pdf' | 'webpage' | 'notice_index';
  ok: boolean;
  statusCode?: number;
  failureCode?: SourceFailureCode;
  isCaptchaOrJsGate?: boolean;
  reason?: string;
  isScannedPdf?: boolean;
  pageCount?: number;
  textChars?: number;
}

export interface AutoVerifyClaim {
  claim: string;
  field: string;
  postValue: string;
  officialValue: string;
  status: AutoVerifyClaimStatus;
  sourceUrl: string;
  pageReference?: string;
  supportingText: string;
}

export interface AutoVerifyCorrection {
  field: string;
  oldValue: string;
  newValue: string;
  reason: string;
  sourceUrl: string;
}

export interface AutoVerifyPostInput {
  id: string;
  slug: string;
  titleEn?: string;
  titleHi?: string;
  shortSummaryEn?: string;
  shortSummaryHi?: string;
  fullContentEn?: string;
  fullContentHi?: string;
  category: string;
  stateScope?: string;
  year?: number;
  organizationEn?: string;
  organizationHi?: string;
  advertisementNumber?: string;
  totalVacancies?: string;
  salaryPayScale?: string;
  applicationStartDate?: string;
  applicationLastDate?: string;
  examDate?: string;
  admitCardDate?: string;
  resultDate?: string;
  eligibility?: string;
  ageLimit?: string;
  applicationFee?: string;
  requiredDocuments?: string;
  selectionProcess?: string;
  howToApply?: string;
  importantInstructions?: string;
  officialApplicationUrl?: string;
  officialPdfUrl?: string;
  officialWebsiteUrl?: string;
  officialSourceUrl?: string;
  officialSourceName?: string;
  seoTitle?: string;
  seoDescription?: string;
  publicationStatus?: string;
  sourceChangedFlag?: boolean;
  reviewFlags?: string[];
  sourceEvidence?: { field?: string }[];
}

export interface AutoVerifyCorrectedFields {
  titleHi?: string;
  titleEn?: string;
  shortSummaryHi?: string;
  shortSummaryEn?: string;
  fullContentHi?: string;
  advertisementNumber?: string;
  totalVacancies?: string;
  salaryPayScale?: string;
  applicationStartDate?: string;
  applicationLastDate?: string;
  examDate?: string;
  admitCardDate?: string;
  resultDate?: string;
  eligibility?: string;
  ageLimit?: string;
  applicationFee?: string;
  officialApplicationUrl?: string;
  officialPdfUrl?: string;
  officialWebsiteUrl?: string;
  officialSourceUrl?: string;
}

export interface AutoVerifyPostResult {
  postId: string;
  checkedAt: string;
  model: string;
  aiCalled: boolean;
  groundingAttempted: boolean;
  groundingUsed: boolean;
  groundingUnavailable: boolean;
  groundingHitRateLimit: boolean;
  evidenceMode: AutoVerifyEvidenceMode;
  classification: AutoVerifyClassification;
  autoPublishEligible: boolean;
  currentStatus: 'active' | 'closed' | 'unknown';
  explanation: string;
  decisionReason: string;
  needsAction: string;
  retrievedOfficialUrls: string[];
  attemptedUrls: string[];
  fetchAttempts: AutoVerifyFetchAttempt[];
  primaryFailureCode?: SourceFailureCode;
  noticePagesScanned: string[];
  discoveredPdfCandidatesChecked: number;
  fetchErrors: string[];
  claims: AutoVerifyClaim[];
  corrections: AutoVerifyCorrection[];
  correctedFields: AutoVerifyCorrectedFields;
  checklist: Record<AutoVerifyCheckKey, AutoVerifyCheckValue>;
  unresolvedIssues: string[];
  warnings: string[];
}

export interface AutoVerifyDependencies {
  fetchWebpage?: (url: string) => Promise<WebpageExtract>;
  fetchPdf?: (url: string) => Promise<PdfExtract>;
  runGroundingSearch?: (
    post: AutoVerifyPostInput
  ) => Promise<{ citations: GroundedCitation[]; researchText: string }>;
  runClaimVerificationModel?: (params: {
    post: AutoVerifyPostInput;
    officialSources: RetrievedOfficialDoc[];
    todayIso: string;
  }) => Promise<RawAiVerificationOutput>;
  groundingEnabled?: boolean;
}

export interface RetrievedOfficialDoc {
  url: string;
  kind: 'pdf' | 'webpage';
  title: string;
  textContent: string;
  pageCount?: number;
  base64Pdf?: string;
  isScannedPdf?: boolean;
  isPriorityDomain: boolean;
  matchedPriorityDomain?: string;
}

interface RawAiVerificationOutput {
  classification?: string;
  currentStatus?: string;
  explanation?: string;
  needsAction?: string;
  claims?: Array<Partial<AutoVerifyClaim>>;
  corrections?: Array<Partial<AutoVerifyCorrection>>;
  correctedFields?: Partial<AutoVerifyCorrectedFields>;
  checklist?: Partial<Record<AutoVerifyCheckKey, string>>;
  unresolvedIssues?: string[];
  warnings?: string[];
}

// Known free official notice-board/archive HTML subpages for major Indian government portals
export const KNOWN_PORTAL_NOTICE_PAGES: Record<string, string[]> = {
  'bpsc.bihar.gov.in': [
    'https://bpsc.bihar.gov.in/exam-calendar/',
    'https://bpsc.bihar.gov.in/archived-news/'
  ],
  'btsc.bihar.gov.in': [
    'https://btsc.bihar.gov.in/important-notices',
    'https://btsc.bihar.gov.in/result',
    'https://btsc.bihar.gov.in/latest-update',
    'https://btsc.bihar.gov.in/recruitment',
    'https://btsc.bihar.gov.in/notice-board'
  ],
  'uidai.gov.in': [
    'https://uidai.gov.in/en/circulars'
  ],
  'scholarships.gov.in': [
    'https://scholarships.gov.in/All-Scholarships',
    'https://scholarships.gov.in/scholarshipEligibility'
  ]
};

const REQUIRED_NON_NA_CHECKS: AutoVerifyCheckKey[] = [
  'official_notification',
  'notification_date',
  'application_deadlines',
  'active_closed_status'
];

const ALL_CHECK_KEYS: AutoVerifyCheckKey[] = [
  'official_notification',
  'official_pdf',
  'notification_date',
  'vacancy_corrigendum',
  'benefit_amount',
  'eligibility_income',
  'application_deadlines',
  'active_closed_status'
];

const ALLOW_NA_CHECKS = new Set<AutoVerifyCheckKey>([
  'official_pdf',
  'vacancy_corrigendum',
  'benefit_amount',
  'eligibility_income'
]);

export function safePublicHttpUrl(raw?: string | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
  } catch {
    return '';
  }
}

function getHostnameSafe(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function isHomepageOnlyUrl(rawUrl?: string | null): boolean {
  const clean = safePublicHttpUrl(rawUrl);
  if (!clean) return false;
  try {
    const parsed = new URL(clean);
    const pathname = parsed.pathname.toLowerCase().replace(/\/+$/, '');
    const hasMeaningfulQuery = Array.from(parsed.searchParams.keys()).some(
      (k) =>
        k.trim().length > 0 &&
        !['utm_source', 'utm_medium', 'utm_campaign', 'lang', 'reg'].includes(k.toLowerCase())
    );
    if (hasMeaningfulQuery) return false;
    if (pathname.endsWith('.pdf')) return false;
    return (
      pathname === '' ||
      pathname === '/index' ||
      pathname === '/index.html' ||
      pathname === '/index.php' ||
      pathname === '/index.aspx' ||
      pathname === '/home' ||
      pathname === '/home.aspx' ||
      pathname === '/default.aspx' ||
      pathname === '/portal' ||
      pathname === '/hi' ||
      pathname === '/en'
    );
  } catch {
    return false;
  }
}

function makeEmptyChecklist(): Record<AutoVerifyCheckKey, AutoVerifyCheckValue> {
  return {
    official_notification: 'unconfirmed',
    official_pdf: 'unconfirmed',
    notification_date: 'unconfirmed',
    vacancy_corrigendum: 'unconfirmed',
    benefit_amount: 'unconfirmed',
    eligibility_income: 'unconfirmed',
    application_deadlines: 'unconfirmed',
    active_closed_status: 'unconfirmed'
  };
}

export interface MatchProfile {
  exactIdentifiers: string[]; // High-confidence advt/notice numbers e.g. "23/2025", "3979", "71st", "72nd"
  tokens: string[];           // Meaningful topic tokens (EN + HI)
  isResultOrDv: boolean;
  isCalendarOrExam: boolean;
  isRecruitment: boolean;
}

const STOP_WORDS = new Set([
  'bihar', 'india', 'govt', 'government', 'online', 'form', 'apply', 'latest',
  'update', 'updates', 'scheme', 'yojana', 'recruitment', 'bharti', 'vacancy',
  'vacancies', 'notification', 'notice', 'official', '2024', '2025', '2026', '2027',
  'portal', 'check', 'status', 'date', 'dates', 'pdf', 'download', 'posts', 'post',
  'revised', 'advt', 'advertisement', 'hold', 'clearance', 'schedule', 'program',
  'exam', 'examination', 'commission', 'board', 'service', 'public', 'staff',
  'selection', 'technical', 'central', 'combined', 'competitive', 'qualified',
  'for', 'the', 'and', 'with', 'from', 'under', 'new', 'list', 'all', 'dec', 'nov',
  'oct', 'sep', 'aug', 'jul', 'jun', 'may', 'apr', 'mar', 'feb', 'jan'
]);

export function extractMatchProfile(post: AutoVerifyPostInput): MatchProfile {
  const combinedEn = `${post.advertisementNumber || ''} ${post.titleEn || ''} ${post.shortSummaryEn || ''}`.toLowerCase();
  const combinedHi = `${post.titleHi || ''}`.toLowerCase();
  const combined = `${combinedEn} ${combinedHi}`;

  const identifiers = new Set<string>();

  // 1. Advertisement numbers like 15/2026, 02/23, 23/2025, 05-2025
  const advtMatches = combined.match(/\b\d{1,3}\s*[/\-]\s*(?:20)?\d{2}\b/g) || [];
  for (const m of advtMatches) {
    const compact = m.replace(/\s+/g, '');
    identifiers.add(compact);
    identifiers.add(compact.replace(/\//g, '-'));
    identifiers.add(compact.replace(/[\/\-]/g, ''));
  }

  // 2. Notice/Letter numbers (3–6 digit standalone numbers excluding years 2020–2030)
  const numMatches = `${post.advertisementNumber || ''} ${post.titleEn || ''}`.match(/\b(?:notice|letter|no\.?|ref\.?)\s*(?:no\.?)?\s*(\d{3,6})\b/gi) || [];
  for (const nm of numMatches) {
    const digits = nm.match(/\d{3,6}/)?.[0];
    if (digits && !/^20[23]\d$/.test(digits)) {
      identifiers.add(digits);
    }
  }

  // 3. Ordinals like 71st, 72nd, 70th
  const ordMatches = combined.match(/\b\d{1,3}(?:st|nd|rd|th)\b/g) || [];
  for (const o of ordMatches) identifiers.add(o);

  // 4. Special named exams (tre 4, cgl 4, 2nd inter)
  if (/tre[\s\-]*4/.test(combined)) identifiers.add('tre-4');
  if (/cgl[\s\-]*4/.test(combined)) identifiers.add('cgl-4');
  if (/inter[\s\-]*level/.test(combined)) identifiers.add('inter-level');

  // 5. Meaningful EN/HI tokens
  const rawTokens = `${post.titleEn || ''} ${post.titleHi || ''} ${post.advertisementNumber || ''}`
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f]+/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t) && !/^\d{4}$/.test(t));

  // Keep domain-meaningful 2-char abbreviations (dv, si, ot, ug, pg) and >=3 char words
  const tokens = Array.from(
    new Set(
      rawTokens.filter(
        (t) => t.length >= 3 || ['dv', 'si', 'ot', 'ug', 'pg', 'cs', 'st'].includes(t)
      )
    )
  ).slice(0, 14);

  const isResultOrDv =
    post.category === 'results' ||
    /\b(result|dv|document verification|merit|cut[\s\-]?off|clearance|selected)\b/.test(combined);
  const isCalendarOrExam =
    /\b(calendar|exam date|schedule|prelims|mains|admit card)\b/.test(combined);
  const isRecruitment =
    post.category === 'bihar-jobs' ||
    post.category === 'central-jobs' ||
    /\b(recruitment|vacancy|advt|teacher|constable|nurse|dresser|driver|technician)\b/.test(combined);

  return {
    exactIdentifiers: Array.from(identifiers),
    tokens,
    isResultOrDv,
    isCalendarOrExam,
    isRecruitment
  };
}

export function scoreDiscoveredLink(
  link: DiscoveredLink,
  profile: MatchProfile
): { score: number; matchedTerms: string[]; matchedIdentifier: boolean } {
  let pathAndQuery = link.url;
  try {
    const parsed = new URL(link.url);
    pathAndQuery = `${parsed.pathname} ${parsed.search}`;
  } catch {
    pathAndQuery = link.url;
  }
  const haystack = `${pathAndQuery} ${link.text} ${link.contextText}`.toLowerCase();
  const compactHay = haystack.replace(/[\s/_-]+/g, '');
  let score = 0;
  let matchedIdentifier = false;
  const matchedTerms: string[] = [];

  for (const id of profile.exactIdentifiers) {
    const idClean = id.toLowerCase();
    const idCompact = idClean.replace(/[\s/_-]+/g, '');
    const regex = idClean.length >= 3 && /^\d+$/.test(idClean)
      ? new RegExp(`(?:^|[^0-9])${idClean}(?:[^0-9]|$)`)
      : null;

    if (regex ? regex.test(haystack) : (haystack.includes(idClean) || (idCompact.length >= 4 && compactHay.includes(idCompact)))) {
      score += 10;
      matchedIdentifier = true;
      matchedTerms.push(id);
    }
  }

  for (const tok of profile.tokens) {
    if (tok.length <= 2) {
      const shortRegex = new RegExp(`(?:^|[^a-z0-9])${tok}(?:[^a-z0-9]|$)`);
      if (shortRegex.test(haystack)) {
        score += 3;
        matchedTerms.push(tok);
      }
    } else if (haystack.includes(tok)) {
      score += /\d/.test(tok) ? 4 : 3;
      matchedTerms.push(tok);
    }
  }

  // Context alignment bonus (never enough on its own to match; strict word boundaries!)
  if (score > 0 && link.isPdf) score += 2;
  if (score > 0 && profile.isResultOrDv && /\b(result|dv|verification|selected|merit|clearance)\b/.test(haystack)) {
    score += 2;
  }
  if (score > 0 && profile.isCalendarOrExam && /\b(calendar|exam|prelim|prelims|main|mains|schedule|notice)\b/.test(haystack)) {
    score += 2;
  }

  // Reject tiny generic PDFs like "RTI", "tender", "citizen charter" unless directly matched by identifier
  if (!matchedIdentifier && /(tender|quotation|procurement|nit-|corrigendum.*tender|rti-manual|citizen.?charter|faq|user.?manual)/i.test(haystack)) {
    score -= 10;
  }

  return { score, matchedTerms: Array.from(new Set(matchedTerms)), matchedIdentifier };
}

function rankNoticeSubpages(
  candidates: DiscoveredLink[],
  profile: MatchProfile,
  portalHostname: string
): string[] {
  const scored = new Map<string, number>();

  // 1. Seed with known free official subpages for this exact portal
  const known = KNOWN_PORTAL_NOTICE_PAGES[portalHostname] || [];
  for (const url of known) {
    let base = 4;
    const lower = url.toLowerCase();
    if (profile.isResultOrDv && /(result|notice|important)/.test(lower)) base += 5;
    if (profile.isCalendarOrExam && /(calendar|notice|archive)/.test(lower)) base += 5;
    if (profile.isRecruitment && /(recruit|notice|important|latest)/.test(lower)) base += 4;
    scored.set(url, base);
  }

  // 2. Add dynamically discovered same-host notice subpages from the homepage HTML
  for (const link of candidates) {
    if (!link.isNoticeSubpage) continue;
    const lower = `${link.url} ${link.text}`.toLowerCase();
    if (isHomepageOnlyUrl(link.url)) continue;

    // Prioritize direct notice detail pages matching post identifiers!
    const matchInfo = scoreDiscoveredLink(link, profile);
    let score = matchInfo.matchedIdentifier ? 20 + matchInfo.score : matchInfo.score;

    if (/(important-notice|notice-board|notices|latest-update|whats-new|circular)/.test(lower)) score += 6;
    if (profile.isResultOrDv && /result/.test(lower)) score += 6;
    if (profile.isCalendarOrExam && /(calendar|archive)/.test(lower)) score += 6;
    if (profile.isRecruitment && /(recruit|advt|vacancy)/.test(lower)) score += 5;

    // Prefer English over duplicate Hindi subpage routes only slightly when listing indices
    if (/\/hi\//.test(lower)) score -= 1;

    const prev = scored.get(link.url) ?? -999;
    if (score > prev) scored.set(link.url, score);
  }

  return Array.from(scored.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([u]) => u);
}

const CLAIM_VERIFICATION_SCHEMA = {
  type: 'object',
  properties: {
    classification: { type: 'string', enum: ['verified', 'hold', 'incorrect'] },
    currentStatus: { type: 'string', enum: ['active', 'closed', 'unknown'] },
    explanation: { type: 'string' },
    needsAction: { type: 'string' },
    claims: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          claim: { type: 'string' },
          field: { type: 'string' },
          postValue: { type: 'string' },
          officialValue: { type: 'string' },
          status: {
            type: 'string',
            enum: ['verified', 'corrected', 'missing', 'conflict', 'incorrect']
          },
          sourceUrl: { type: 'string' },
          pageReference: { type: 'string' },
          supportingText: { type: 'string' }
        },
        required: [
          'claim',
          'field',
          'postValue',
          'officialValue',
          'status',
          'sourceUrl',
          'supportingText'
        ]
      }
    },
    corrections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          field: { type: 'string' },
          oldValue: { type: 'string' },
          newValue: { type: 'string' },
          reason: { type: 'string' },
          sourceUrl: { type: 'string' }
        },
        required: ['field', 'oldValue', 'newValue', 'reason', 'sourceUrl']
      }
    },
    correctedFields: {
      type: 'object',
      properties: {
        titleHi: { type: 'string' },
        titleEn: { type: 'string' },
        shortSummaryHi: { type: 'string' },
        shortSummaryEn: { type: 'string' },
        fullContentHi: { type: 'string' },
        advertisementNumber: { type: 'string' },
        totalVacancies: { type: 'string' },
        salaryPayScale: { type: 'string' },
        applicationStartDate: { type: 'string' },
        applicationLastDate: { type: 'string' },
        examDate: { type: 'string' },
        admitCardDate: { type: 'string' },
        resultDate: { type: 'string' },
        eligibility: { type: 'string' },
        ageLimit: { type: 'string' },
        applicationFee: { type: 'string' },
        officialApplicationUrl: { type: 'string' },
        officialPdfUrl: { type: 'string' },
        officialWebsiteUrl: { type: 'string' },
        officialSourceUrl: { type: 'string' }
      }
    },
    checklist: {
      type: 'object',
      properties: {
        official_notification: { type: 'string', enum: ['confirmed', 'not_applicable', 'unconfirmed'] },
        official_pdf: { type: 'string', enum: ['confirmed', 'not_applicable', 'unconfirmed'] },
        notification_date: { type: 'string', enum: ['confirmed', 'not_applicable', 'unconfirmed'] },
        vacancy_corrigendum: { type: 'string', enum: ['confirmed', 'not_applicable', 'unconfirmed'] },
        benefit_amount: { type: 'string', enum: ['confirmed', 'not_applicable', 'unconfirmed'] },
        eligibility_income: { type: 'string', enum: ['confirmed', 'not_applicable', 'unconfirmed'] },
        application_deadlines: { type: 'string', enum: ['confirmed', 'not_applicable', 'unconfirmed'] },
        active_closed_status: { type: 'string', enum: ['confirmed', 'not_applicable', 'unconfirmed'] }
      },
      required: ALL_CHECK_KEYS
    },
    unresolvedIssues: {
      type: 'array',
      items: { type: 'string' }
    },
    warnings: {
      type: 'array',
      items: { type: 'string' }
    }
  },
  required: [
    'classification',
    'currentStatus',
    'explanation',
    'needsAction',
    'claims',
    'corrections',
    'checklist',
    'unresolvedIssues',
    'warnings'
  ]
};

async function defaultRunGroundingSearch(
  post: AutoVerifyPostInput
): Promise<{ citations: GroundedCitation[]; researchText: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    const err: ClassifiedGeminiError = new Error('GEMINI_API_KEY is not configured.');
    err.statusCode = 503;
    err.errorCode = 'MISSING_API_KEY';
    throw err;
  }

  const today = new Date().toISOString().split('T')[0];
  const queryTitle = (post.titleEn || post.titleHi || '').slice(0, 180);
  const org = (post.organizationEn || post.organizationHi || '').slice(0, 120);
  const advt = (post.advertisementNumber || '').slice(0, 80);

  const interaction = await ai.interactions.create(
    {
      model: GEMINI_MODEL,
      system_instruction: `You are an official Indian government notification verifier for Scheme 2U.
Today's date is ${today}.
Find the DIRECT official government notification page or PDF (NOT just a generic homepage).
Strongly prioritize: ${PRIORITY_OFFICIAL_DOMAINS.join(', ')} and any genuine .gov.in / .nic.in / .ac.in / .edu.in domain.
Return exact URLs and summarize exact dates, vacancies, benefit/scholarship amounts, eligibility, deadlines, and active/closed status. Never invent URLs or facts.`,
      input: `Find the direct official notification PDF/page for:
Title: ${queryTitle}
Organization: ${org}
Advertisement/Ref: ${advt}
Category: ${post.category}
Current stored source URL: ${post.officialSourceUrl || 'none'}`,
      tools: [{ type: 'google_search' }],
      generation_config: { thinking_level: 'low' },
      store: false
    },
    GEMINI_NO_RETRY_OPTIONS
  );

  return {
    citations: extractUrlCitations(interaction),
    researchText: extractInteractionText(interaction)
  };
}

async function defaultRunClaimVerificationModel(params: {
  post: AutoVerifyPostInput;
  officialSources: RetrievedOfficialDoc[];
  todayIso: string;
}): Promise<RawAiVerificationOutput> {
  const ai = getGeminiClient();
  if (!ai) {
    const err: ClassifiedGeminiError = new Error('GEMINI_API_KEY is not configured.');
    err.statusCode = 503;
    err.errorCode = 'MISSING_API_KEY';
    throw err;
  }

  const sourceSummary = params.officialSources
    .map((s, idx) => {
      const tag = s.kind === 'pdf'
        ? (s.isScannedPdf ? 'SCANNED OFFICIAL PDF (ATTACHED)' : 'OFFICIAL PDF')
        : 'OFFICIAL WEBPAGE';
      const pages = s.pageCount ? ` (${s.pageCount} pages)` : '';
      return `=== SOURCE ${idx + 1}: [${tag}] ${s.url}${pages} ===\nTitle: ${s.title}\n${s.textContent.slice(0, 14000)}`;
    })
    .join('\n\n');

  const postPayload = {
    titleHi: params.post.titleHi || '',
    titleEn: params.post.titleEn || '',
    category: params.post.category,
    organizationEn: params.post.organizationEn || '',
    advertisementNumber: params.post.advertisementNumber || '',
    totalVacancies: params.post.totalVacancies || '',
    salaryPayScale: params.post.salaryPayScale || '',
    applicationStartDate: params.post.applicationStartDate || '',
    applicationLastDate: params.post.applicationLastDate || '',
    examDate: params.post.examDate || '',
    admitCardDate: params.post.admitCardDate || '',
    resultDate: params.post.resultDate || '',
    eligibility: (params.post.eligibility || '').slice(0, 2000),
    ageLimit: (params.post.ageLimit || '').slice(0, 600),
    applicationFee: (params.post.applicationFee || '').slice(0, 800),
    officialSourceUrl: params.post.officialSourceUrl || '',
    officialPdfUrl: params.post.officialPdfUrl || '',
    officialApplicationUrl: params.post.officialApplicationUrl || '',
    shortSummaryHi: (params.post.shortSummaryHi || '').slice(0, 600),
    shortSummaryEn: (params.post.shortSummaryEn || '').slice(0, 600),
    fullContentHi: (params.post.fullContentHi || '').slice(0, 8000),
    fullContentEn: (params.post.fullContentEn || '').slice(0, 5000)
  };

  const systemInstruction = `You are the strict Chief Fact-Checker for Scheme 2U (Indian Government Updates Portal).
Today's date is ${params.todayIso.split('T')[0]}.

YOUR JOB: Compare EVERY material factual claim in the post strictly against the RETRIEVED OFFICIAL SOURCES (including any attached scanned PDFs).

STRICT CLASSIFICATION RULES:
1. "verified":
   - ALL material factual claims (notification/advt, release date, vacancies/corrigendum, benefit/fee amount, eligibility/income limits, start & last dates, active/closed status) are genuinely supported by the RETRIEVED OFFICIAL SOURCES.
   - Zero unresolved material claims, zero conflicts, zero missing critical facts.
   - Minor factual typos MAY be corrected in correctedFields + corrections[] ONLY when the official text explicitly gives the exact corrected value.
2. "hold":
   - ANY important fact is missing, unclear, ambiguous, blurry in a scanned PDF, or not covered by the retrieved official source.
   - A retrieved notice covers only part of the post (e.g., an exam schedule PDF without vacancy count or eligibility).
   - Never treat missing or unavailable information as incorrect — mark it "hold".
3. "incorrect":
   - ONLY when the retrieved official source DIRECTLY contradicts a core factual claim in the post (e.g., wrong exam date, wrong vacancy/qualified count, wrong notice number, wrong benefit amount, closed event falsely claimed active).

NON-NEGOTIABLE RULES:
- Use ONLY URLs that appear verbatim in the RETRIEVED OFFICIAL SOURCES list. NEVER invent URLs.
- Include exact supporting quotation text in claims[].supportingText and PDF "[Page X]" reference when available.
- NEVER invent missing dates, notices, numbers, or facts. Leave correctedFields omitted if unconfirmed.
- Preserve existing Hindi tone, structure, and SEO in any correctedFields.
- Checklist rules:
  - "official_notification", "notification_date", "application_deadlines", "active_closed_status" can ONLY be "confirmed" or "unconfirmed".
  - "official_pdf", "vacancy_corrigendum", "benefit_amount", "eligibility_income" may be "not_applicable" ONLY when truly irrelevant to this post type.
  - If ANY required fact is not explicitly confirmed in the retrieved text/PDF, mark that check "unconfirmed" and classify as "hold".`;

  const textPrompt = `POST TO VERIFY:\n${JSON.stringify(postPayload, null, 2)}\n\nRETRIEVED OFFICIAL SOURCES (${params.officialSources.length}):\n${sourceSummary}`;

  // Pass ALL retrieved scanned PDFs (up to 2, capped total base64 chars ~8M ≈ 6 MB binary)
  const pdfBlocks: Array<Record<string, unknown>> = [];
  let totalBase64Len = 0;
  for (const s of params.officialSources) {
    if (s.kind === 'pdf' && s.base64Pdf && pdfBlocks.length < 2) {
      if (totalBase64Len + s.base64Pdf.length <= 8_000_000) {
        pdfBlocks.push({
          type: 'document',
          mime_type: 'application/pdf',
          data: s.base64Pdf
        });
        totalBase64Len += s.base64Pdf.length;
      }
    }
  }

  const input =
    pdfBlocks.length > 0
      ? [
          ...pdfBlocks,
          {
            type: 'text',
            text: `${textPrompt}\n\n(Note: ${pdfBlocks.length} scanned official PDF(s) are attached above in order. Read all visible Hindi and English text carefully. Never guess blurry dates or numbers.)`
          }
        ]
      : textPrompt;

  const interaction = await ai.interactions.create(
    {
      model: GEMINI_MODEL,
      system_instruction: systemInstruction,
      input: input as never,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: CLAIM_VERIFICATION_SCHEMA
      },
      store: false
    },
    GEMINI_INTERACTION_REQUEST_OPTIONS
  );

  const rawText = extractInteractionText(interaction).trim();
  if (!rawText) {
    throw new Error('Empty response received from Gemini during auto-verification.');
  }
  try {
    return JSON.parse(rawText) as RawAiVerificationOutput;
  } catch {
    const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (fenced?.[1]) {
      return JSON.parse(fenced[1].trim()) as RawAiVerificationOutput;
    }
    const first = rawText.indexOf('{');
    const last = rawText.lastIndexOf('}');
    if (first !== -1 && last > first) {
      return JSON.parse(rawText.slice(first, last + 1)) as RawAiVerificationOutput;
    }
    throw new Error('Gemini returned malformed JSON during claim verification.');
  }
}

export interface DiscoveryResult {
  officialDocs: RetrievedOfficialDoc[];
  attemptedUrls: string[];
  fetchAttempts: AutoVerifyFetchAttempt[];
  fetchErrors: string[];
  noticePagesScanned: string[];
  discoveredPdfCandidatesChecked: number;
  sawHomepageOnlyResponse: boolean;
  primaryFailureCode?: SourceFailureCode;
}

/**
 * Free, SSRF-safe multi-stage official source & PDF discovery.
 * Exported so unit tests and read-only diagnostics can inspect real discovery WITHOUT calling Gemini or writing Firestore.
 */
export async function discoverOfficialSourcesForPost(
  post: AutoVerifyPostInput,
  deps: Pick<AutoVerifyDependencies, 'fetchWebpage' | 'fetchPdf'> = {}
): Promise<DiscoveryResult> {
  const fetchWebpage = deps.fetchWebpage || fetchOfficialWebpageCached;
  const fetchPdf = deps.fetchPdf || fetchAndExtractPdf;

  const attemptedUrls: string[] = [];
  const fetchAttempts: AutoVerifyFetchAttempt[] = [];
  const fetchErrors: string[] = [];
  const officialDocs: RetrievedOfficialDoc[] = [];
  const noticePagesScanned: string[] = [];
  const seenDocUrls = new Set<string>();
  const seenAttemptedSet = new Set<string>();
  const seenSubpages = new Set<string>();

  let sawHomepageOnlyResponse = false;
  let discoveredPdfCandidatesChecked = 0;

  const profile = extractMatchProfile(post);

  const addDoc = (doc: RetrievedOfficialDoc) => {
    const key = doc.url.trim().toLowerCase().replace(/\/+$/, '');
    if (seenDocUrls.has(key)) return;
    seenDocUrls.add(key);
    officialDocs.push(doc);
  };

  const recordAttempt = (attempt: AutoVerifyFetchAttempt) => {
    fetchAttempts.push(attempt);
    if (!attemptedUrls.includes(attempt.url)) attemptedUrls.push(attempt.url);
    if (!attempt.ok && attempt.reason) {
      fetchErrors.push(`${attempt.url}: ${attempt.reason}`);
    }
  };

  const tryFetchPdf = async (rawUrl: string): Promise<PdfExtract | null> => {
    const clean = safePublicHttpUrl(rawUrl);
    if (!clean) return null;
    const norm = clean.toLowerCase().replace(/\/+$/, '');
    if (seenAttemptedSet.has(`pdf:${norm}`)) return null;
    seenAttemptedSet.add(`pdf:${norm}`);

    const pdf = await fetchPdf(clean);
    const hasReadableText = pdf.textContent.trim().length >= 60;
    const usable = pdf.ok && (hasReadableText || Boolean(pdf.base64ForMultimodal));

    recordAttempt({
      url: pdf.finalUrl || clean,
      kind: 'pdf',
      ok: usable,
      statusCode: pdf.statusCode,
      failureCode: usable ? undefined : (pdf.failureCode || 'invalid_pdf'),
      isCaptchaOrJsGate: pdf.isCaptchaOrJsGate,
      reason: usable ? undefined : (pdf.error || describeFailureCode(pdf.failureCode, pdf.statusCode)),
      isScannedPdf: pdf.isLikelyScanned,
      pageCount: pdf.pageCount,
      textChars: pdf.textContent.trim().length
    });

    if (usable) {
      addDoc({
        url: pdf.finalUrl || clean,
        kind: 'pdf',
        title: 'Official Notification PDF',
        textContent: pdf.textContent || '[Scanned official PDF attached for visual reading]',
        pageCount: pdf.pageCount,
        base64Pdf: pdf.base64ForMultimodal,
        isScannedPdf: pdf.isLikelyScanned,
        isPriorityDomain: Boolean(matchesPriorityDomain(pdf.finalUrl || clean)),
        matchedPriorityDomain: matchesPriorityDomain(pdf.finalUrl || clean)
      });
    }
    return pdf;
  };

  const tryFetchPage = async (
    rawUrl: string,
    kind: 'webpage' | 'notice_index'
  ): Promise<WebpageExtract | null> => {
    const clean = safePublicHttpUrl(rawUrl);
    if (!clean) return null;
    const norm = clean.toLowerCase().replace(/\/+$/, '');
    if (seenAttemptedSet.has(`page:${norm}`)) return null;
    seenAttemptedSet.add(`page:${norm}`);

    const page = await fetchWebpage(clean);
    const finalUrl = page.finalUrl || clean;

    // Handle direct PDF URL pasted into Website field gracefully
    if (!page.ok && page.pdfLinks.length === 1 && page.pdfLinks[0] === finalUrl && !page.failureCode) {
      await tryFetchPdf(finalUrl);
      return page;
    }

    const isHomepage = isHomepageOnlyUrl(finalUrl);
    recordAttempt({
      url: finalUrl,
      kind,
      ok: page.ok,
      statusCode: page.statusCode,
      failureCode: page.ok ? undefined : page.failureCode,
      isCaptchaOrJsGate: page.isCaptchaOrJsGate,
      reason: page.ok ? undefined : (page.error || describeFailureCode(page.failureCode, page.statusCode)),
      textChars: page.textContent.trim().length
    });

    if (kind === 'notice_index' && !noticePagesScanned.includes(finalUrl)) {
      noticePagesScanned.push(finalUrl);
    }

    if (page.ok && page.textContent.trim().length >= 80) {
      if (isHomepage) {
        sawHomepageOnlyResponse = true;
      } else if (kind === 'webpage') {
        addDoc({
          url: finalUrl,
          kind: 'webpage',
          title: page.title || finalUrl,
          textContent: page.textContent,
          isPriorityDomain: Boolean(matchesPriorityDomain(finalUrl)),
          matchedPriorityDomain: matchesPriorityDomain(finalUrl)
        });
      }
    }
    return page;
  };

  const collectAndFetchBestCandidates = async (page: WebpageExtract, maxPdfs: number) => {
    const links: DiscoveredLink[] =
      Array.isArray(page.discoveredLinks) && page.discoveredLinks.length > 0
        ? page.discoveredLinks
        : page.pdfLinks.map((u) => ({
            url: u,
            text: '',
            contextText: '',
            isPdf: true,
            isNoticeSubpage: false
          }));

    const pdfCandidates = links
      .filter((l) => l.isPdf && isOfficialGovDomain(l.url))
      .map((l) => ({ link: l, ...scoreDiscoveredLink(l, profile) }))
      .filter((x) => x.matchedIdentifier || (x.matchedTerms.length >= 2 && x.score >= 8))
      .sort((a, b) => b.score - a.score);

    const picked = pdfCandidates.slice(0, maxPdfs);
    discoveredPdfCandidatesChecked += picked.length;

    for (const cand of picked) {
      if (officialDocs.length >= 2) break;
      await tryFetchPdf(cand.link.url);
    }

    // If still no PDF doc, check if there is a highly specific HTML notice detail link (e.g. /node/1245)
    if (officialDocs.length === 0) {
      const htmlDetailCandidates = links
        .filter((l) => l.isNoticeSubpage && !l.isPdf && isOfficialGovDomain(l.url) && !isHomepageOnlyUrl(l.url))
        .map((l) => ({ link: l, ...scoreDiscoveredLink(l, profile) }))
        .filter((x) => x.matchedIdentifier && x.score >= 12)
        .sort((a, b) => b.score - a.score)
        .slice(0, 1);

      for (const cand of htmlDetailCandidates) {
        const detailPage = await tryFetchPage(cand.link.url, 'webpage');
        if (detailPage?.ok && officialDocs.length < 2) {
          // If that detail page links directly to a PDF, grab it too
          const subLinks = detailPage.discoveredLinks?.filter((l) => l.isPdf && isOfficialGovDomain(l.url)) || [];
          if (subLinks.length > 0) {
            const bestSub = subLinks
              .map((l) => ({ link: l, ...scoreDiscoveredLink(l, profile) }))
              .sort((a, b) => b.score - a.score)[0];
            if (bestSub) {
              discoveredPdfCandidatesChecked += 1;
              await tryFetchPdf(bestSub.link.url);
            }
          }
        }
      }
    }
  };

  // --- STAGE 1: Direct Official Source Retrieval ---
  const storedPdfUrl = safePublicHttpUrl(post.officialPdfUrl);
  const storedSourceUrl = safePublicHttpUrl(post.officialSourceUrl);
  const storedWebsiteUrl = safePublicHttpUrl(post.officialWebsiteUrl);

  if (storedPdfUrl) {
    await tryFetchPdf(storedPdfUrl);
  }

  const indexPagesToInspect: WebpageExtract[] = [];

  if (officialDocs.length === 0 && storedSourceUrl && storedSourceUrl !== storedPdfUrl) {
    const looksPdf = storedSourceUrl.toLowerCase().split('?')[0].endsWith('.pdf');
    if (looksPdf) {
      await tryFetchPdf(storedSourceUrl);
    } else {
      const res = await tryFetchPage(storedSourceUrl, 'webpage');
      if (res?.ok && isHomepageOnlyUrl(res.finalUrl || storedSourceUrl)) {
        indexPagesToInspect.push(res);
        await collectAndFetchBestCandidates(res, 2);
      }
    }
  }

  if (
    officialDocs.length === 0 &&
    storedWebsiteUrl &&
    storedWebsiteUrl !== storedSourceUrl &&
    storedWebsiteUrl !== storedPdfUrl
  ) {
    const res = await tryFetchPage(storedWebsiteUrl, 'webpage');
    if (res?.ok && isHomepageOnlyUrl(res.finalUrl || storedWebsiteUrl)) {
      indexPagesToInspect.push(res);
      await collectAndFetchBestCandidates(res, 2);
    }
  }

  // --- STAGE 2: Same-Domain Official Notice-Board Subpage Discovery (100% Free!) ---
  if (officialDocs.length === 0 && indexPagesToInspect.length > 0) {
    for (const idxPage of indexPagesToInspect) {
      if (officialDocs.length >= 2) break;
      const portalHost = getHostnameSafe(idxPage.finalUrl);
      if (!portalHost || !isOfficialGovDomain(idxPage.finalUrl)) continue;

      const subpageUrls = rankNoticeSubpages(
        idxPage.discoveredLinks || [],
        profile,
        portalHost
      );

      for (const subUrl of subpageUrls) {
        if (officialDocs.length >= 2 || seenSubpages.size >= 3) break;
        const normSub = subUrl.toLowerCase().replace(/\/+$/, '');
        if (seenSubpages.has(normSub)) continue;
        seenSubpages.add(normSub);

        const subPage = await tryFetchPage(subUrl, 'notice_index');
        if (subPage?.ok) {
          await collectAndFetchBestCandidates(subPage, 2);
        }
      }
    }
  }

  // Determine the single clearest primary failure code when no usable doc was found
  let primaryFailureCode: SourceFailureCode | undefined;
  if (officialDocs.length === 0) {
    const failedAttempts = fetchAttempts.filter((a) => !a.ok && a.failureCode);
    // Prefer root/stored source failure over secondary subpage 404s
    primaryFailureCode = failedAttempts[0]?.failureCode;
  }

  return {
    officialDocs,
    attemptedUrls,
    fetchAttempts,
    fetchErrors,
    noticePagesScanned,
    discoveredPdfCandidatesChecked,
    sawHomepageOnlyResponse,
    primaryFailureCode
  };
}

export async function autoVerifySinglePost(
  post: AutoVerifyPostInput,
  options: { skipGrounding?: boolean } = {},
  deps: AutoVerifyDependencies = {}
): Promise<AutoVerifyPostResult> {
  const checkedAt = new Date().toISOString();
  const runGrounding = deps.runGroundingSearch || defaultRunGroundingSearch;
  const runModel = deps.runClaimVerificationModel || defaultRunClaimVerificationModel;
  const groundingEnabled =
    deps.groundingEnabled !== undefined
      ? deps.groundingEnabled
      : GEMINI_FREE_TIER_GROUNDING_ENABLED;

  const warnings: string[] = [];
  let groundingAttempted = false;
  let groundingUsed = false;
  let groundingUnavailable = !groundingEnabled || Boolean(options.skipGrounding);
  let groundingHitRateLimit = false;

  // --- STAGE 1 & 2: Free Official Source & Notice-Board PDF Discovery ---
  const discovery = await discoverOfficialSourcesForPost(post, {
    fetchWebpage: deps.fetchWebpage,
    fetchPdf: deps.fetchPdf
  });

  const officialDocs = [...discovery.officialDocs];
  const attemptedUrls = [...discovery.attemptedUrls];
  const fetchAttempts = [...discovery.fetchAttempts];
  const fetchErrors = [...discovery.fetchErrors];
  const noticePagesScanned = [...discovery.noticePagesScanned];

  // --- STAGE 3: Optional Google Search Grounding (OFF by default on Free Tier!) ---
  if (officialDocs.length === 0 && groundingEnabled && !options.skipGrounding) {
    groundingAttempted = true;
    try {
      const grounded = await runGrounding(post);
      const officialCitations = grounded.citations.filter(
        (c) => c.isOfficialDomain && !isHomepageOnlyUrl(c.url)
      );
      if (officialCitations.length > 0) {
        groundingUsed = true;
        const fetchPdf = deps.fetchPdf || fetchAndExtractPdf;
        const fetchWebpage = deps.fetchWebpage || fetchOfficialWebpageCached;
        for (const cit of officialCitations.slice(0, 2)) {
          if (!attemptedUrls.includes(cit.url)) attemptedUrls.push(cit.url);
          if (cit.url.toLowerCase().includes('.pdf')) {
            const pdf = await fetchPdf(cit.url);
            fetchAttempts.push({
              url: pdf.finalUrl || cit.url,
              kind: 'pdf',
              ok: pdf.ok,
              statusCode: pdf.statusCode,
              failureCode: pdf.ok ? undefined : pdf.failureCode,
              reason: pdf.ok ? undefined : pdf.error
            });
            if (pdf.ok && (pdf.textContent.trim().length >= 60 || pdf.base64ForMultimodal)) {
              officialDocs.push({
                url: pdf.finalUrl || cit.url,
                kind: 'pdf',
                title: cit.title || 'Official Notification PDF',
                textContent: pdf.textContent || '[Scanned PDF attached]',
                pageCount: pdf.pageCount,
                base64Pdf: pdf.base64ForMultimodal,
                isScannedPdf: pdf.isLikelyScanned,
                isPriorityDomain: Boolean(matchesPriorityDomain(pdf.finalUrl || cit.url)),
                matchedPriorityDomain: matchesPriorityDomain(pdf.finalUrl || cit.url)
              });
            }
          } else {
            const pg = await fetchWebpage(cit.url);
            fetchAttempts.push({
              url: pg.finalUrl || cit.url,
              kind: 'webpage',
              ok: pg.ok,
              statusCode: pg.statusCode,
              failureCode: pg.ok ? undefined : pg.failureCode,
              reason: pg.ok ? undefined : pg.error
            });
            if (pg.ok && pg.textContent.trim().length >= 80 && !isHomepageOnlyUrl(pg.finalUrl || cit.url)) {
              officialDocs.push({
                url: pg.finalUrl || cit.url,
                kind: 'webpage',
                title: pg.title || cit.title || cit.url,
                textContent: pg.textContent,
                isPriorityDomain: Boolean(matchesPriorityDomain(pg.finalUrl || cit.url)),
                matchedPriorityDomain: matchesPriorityDomain(pg.finalUrl || cit.url)
              });
            }
          }
        }
      } else {
        warnings.push('Google Search Grounding returned no direct non-homepage official government notice URL.');
      }
    } catch (err) {
      const formatted = formatGeminiError(err, 'auto_verify_grounding');
      if (
        formatted.statusCode === 429 ||
        formatted.errorCode === 'QUOTA_EXCEEDED' ||
        formatted.errorCode === 'GROUNDING_UNSUPPORTED'
      ) {
        groundingHitRateLimit = true;
        groundingUnavailable = true;
        warnings.push(
          'Live Google Search Grounding is unavailable or rate-limited on the current Free Tier Gemini key.'
        );
      } else {
        warnings.push(`Google Search Grounding error: ${formatted.message}`);
      }
    }
  }

  // --- STAGE 4: Hard Evidence Gate BEFORE Calling AI ---
  const nonHomepageOfficialDocs = officialDocs.filter(
    (d) => isOfficialGovDomain(d.url) && !isHomepageOnlyUrl(d.url)
  );

  const storedPdfUrl = safePublicHttpUrl(post.officialPdfUrl);
  const storedSourceUrl = safePublicHttpUrl(post.officialSourceUrl);
  const storedWebsiteUrl = safePublicHttpUrl(post.officialWebsiteUrl);

  if (nonHomepageOfficialDocs.length === 0) {
    let evidenceMode: AutoVerifyEvidenceMode = 'no_official_source';
    let explanation = '';
    let decisionReason = '';
    let needsAction = '';

    if (!storedSourceUrl && !storedPdfUrl && !storedWebsiteUrl) {
      evidenceMode = 'no_official_source';
      explanation = 'No official source URL or notification PDF URL is saved on this post.';
      decisionReason = 'HOLD (No official source attached — AI verification was not started).';
      needsAction = 'Add the direct official government notification URL or PDF link, then retry verification.';
    } else if (discovery.sawHomepageOnlyResponse) {
      evidenceMode = 'homepage_only_no_matching_notice';
      const scanDetail =
        noticePagesScanned.length > 0
          ? ` Checked ${noticePagesScanned.length} official notice subpage(s) (${noticePagesScanned.join(', ')}) and ${discovery.discoveredPdfCandidatesChecked} candidate PDF(s).`
          : '';
      explanation = groundingUnavailable
        ? `Only a generic portal homepage was available and no matching official notice PDF/page was found.${scanDetail} Free Tier Google Search Grounding is disabled, so external URLs cannot be searched automatically.`
        : `Only a generic portal homepage was available and no matching official notification or PDF could be retrieved.${scanDetail}`;
      decisionReason = 'HOLD (Homepage only — no matching notice/PDF found; AI verification was not started).';
      needsAction = 'Attach the direct official notification PDF/page URL for this specific notice, then retry.';
    } else if (fetchErrors.length > 0) {
      evidenceMode = 'inaccessible_source';
      const causeLabel = describeFailureCode(discovery.primaryFailureCode);
      explanation = `Source fetch failure (${causeLabel}): ${fetchErrors[0].slice(0, 260)}. Note: This does NOT mean the post is incorrect.`;
      decisionReason = `HOLD (${causeLabel} — AI verification was not started; source failure is never treated as proof that a post is incorrect).`;
      needsAction =
        discovery.primaryFailureCode === 'http_403' || discovery.primaryFailureCode === 'captcha_or_js_gate'
          ? 'This portal restricts automated access or requires a browser/CAPTCHA. Download the official PDF manually and attach/upload it.'
          : discovery.primaryFailureCode === 'tls_cert_expired' ||
            discovery.primaryFailureCode === 'tls_untrusted_chain' ||
            discovery.primaryFailureCode === 'tls_hostname_mismatch'
          ? 'The official portal has a TLS certificate issue preventing secure automated fetching. Download the official PDF manually in your browser and verify.'
          : discovery.primaryFailureCode === 'http_404'
          ? 'The saved official URL returned HTTP 404 (not found). Replace it with the updated official notification/PDF link.'
          : discovery.primaryFailureCode === 'http_429'
          ? 'The official portal rate-limited requests (HTTP 429). Wait a few minutes and retry.'
          : 'Try again later or upload the official notification PDF manually.';
    } else {
      evidenceMode = 'no_official_source';
      explanation = 'No non-homepage official government (.gov.in / .nic.in / .ac.in / .edu.in) notification document could be verified.';
      decisionReason = 'HOLD (No official notice document found — AI verification was not started).';
      needsAction = 'Attach a direct official government notice or PDF link and re-run verification.';
    }

    return {
      postId: post.id,
      checkedAt,
      model: GEMINI_MODEL,
      aiCalled: false,
      groundingAttempted,
      groundingUsed,
      groundingUnavailable,
      groundingHitRateLimit,
      evidenceMode,
      classification: 'hold',
      autoPublishEligible: false,
      currentStatus: 'unknown',
      explanation,
      decisionReason,
      needsAction,
      retrievedOfficialUrls: [],
      attemptedUrls,
      fetchAttempts,
      primaryFailureCode: discovery.primaryFailureCode,
      noticePagesScanned,
      discoveredPdfCandidatesChecked: discovery.discoveredPdfCandidatesChecked,
      fetchErrors: fetchErrors.slice(0, 8),
      claims: [],
      corrections: [],
      correctedFields: {},
      checklist: makeEmptyChecklist(),
      unresolvedIssues: [explanation],
      warnings: warnings.slice(0, 10)
    };
  }

  // --- STAGE 5: Claim-by-Claim AI Verification & Safe Correction ---
  const rawResult = await runModel({
    post,
    officialSources: nonHomepageOfficialDocs,
    todayIso: checkedAt
  });

  const allowedRetrievedUrls = new Set(nonHomepageOfficialDocs.map((d) => d.url));
  const fallbackOfficialUrl = nonHomepageOfficialDocs[0].url;
  const pickVerifiedUrl = (candidate?: string): string => {
    const clean = safePublicHttpUrl(candidate);
    if (clean && allowedRetrievedUrls.has(clean)) return clean;
    return fallbackOfficialUrl;
  };

  const claims: AutoVerifyClaim[] = (Array.isArray(rawResult.claims) ? rawResult.claims : [])
    .slice(0, 24)
    .map((c) => {
      const status: AutoVerifyClaimStatus =
        c.status === 'verified' ||
        c.status === 'corrected' ||
        c.status === 'missing' ||
        c.status === 'conflict' ||
        c.status === 'incorrect'
          ? c.status
          : 'missing';
      return {
        claim: String(c.claim || 'Claim').slice(0, 240),
        field: String(c.field || 'Detail').slice(0, 80),
        postValue: String(c.postValue || '').slice(0, 240),
        officialValue: String(c.officialValue || '').slice(0, 240),
        status,
        sourceUrl: pickVerifiedUrl(c.sourceUrl),
        pageReference: c.pageReference ? String(c.pageReference).slice(0, 40) : '',
        supportingText: String(c.supportingText || '').slice(0, 500)
      };
    });

  const corrections: AutoVerifyCorrection[] = (
    Array.isArray(rawResult.corrections) ? rawResult.corrections : []
  )
    .slice(0, 15)
    .filter((cor) => cor && cor.field && cor.newValue)
    .map((cor) => ({
      field: String(cor.field).slice(0, 80),
      oldValue: String(cor.oldValue || '').slice(0, 240),
      newValue: String(cor.newValue || '').slice(0, 240),
      reason: String(cor.reason || 'Aligned with official notification').slice(0, 300),
      sourceUrl: pickVerifiedUrl(cor.sourceUrl)
    }));

  const checklist = makeEmptyChecklist();
  for (const key of ALL_CHECK_KEYS) {
    const val = rawResult.checklist?.[key];
    if (val === 'confirmed') {
      checklist[key] = 'confirmed';
    } else if (val === 'not_applicable' && ALLOW_NA_CHECKS.has(key)) {
      checklist[key] = 'not_applicable';
    } else {
      checklist[key] = 'unconfirmed';
    }
  }

  if (nonHomepageOfficialDocs.some((d) => d.kind === 'pdf')) {
    checklist.official_pdf = 'confirmed';
  }

  let classification: AutoVerifyClassification =
    rawResult.classification === 'verified'
      ? 'verified'
      : rawResult.classification === 'incorrect'
      ? 'incorrect'
      : 'hold';

  const unresolvedIssues: string[] = Array.isArray(rawResult.unresolvedIssues)
    ? rawResult.unresolvedIssues.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 12)
    : [];

  // Hard guard 1: Never allow VERIFIED if any claim is missing, conflict, or incorrect
  const badClaims = claims.filter(
    (c) => c.status === 'missing' || c.status === 'conflict' || c.status === 'incorrect'
  );
  if (classification === 'verified' && badClaims.length > 0) {
    classification = 'hold';
    unresolvedIssues.push(
      `Unresolved claim(s) found: ${badClaims.map((b) => `${b.field} (${b.status})`).join(', ')}.`
    );
  }

  // Hard guard 2: Never allow VERIFIED if claims array is empty or lacks supporting quote text
  if (classification === 'verified' && claims.length === 0) {
    classification = 'hold';
    unresolvedIssues.push('AI did not return structured claim-by-claim evidence.');
  } else if (
    classification === 'verified' &&
    claims.some((c) => !c.supportingText || c.supportingText.trim().length < 8)
  ) {
    classification = 'hold';
    unresolvedIssues.push('One or more verified claims lacked supporting quotation text from the official source.');
  }

  // Hard guard 3: Mandatory 8-point checklist verification
  const incompleteChecks = ALL_CHECK_KEYS.filter((k) => {
    if (REQUIRED_NON_NA_CHECKS.includes(k)) {
      return checklist[k] !== 'confirmed';
    }
    return checklist[k] === 'unconfirmed';
  });
  if (classification === 'verified' && incompleteChecks.length > 0) {
    classification = 'hold';
    unresolvedIssues.push(`Mandatory checklist check(s) unconfirmed: ${incompleteChecks.join(', ')}.`);
  }

  // Hard guard 4: Require valid core publication fields & valid slug/category
  const hasCoreFields =
    Boolean((post.titleEn || post.titleHi || '').trim()) &&
    Boolean((post.category || '').trim()) &&
    Boolean((post.slug || '').trim()) &&
    /^[a-z0-9-]+$/.test((post.slug || '').trim());
  if (classification === 'verified' && !hasCoreFields) {
    classification = 'hold';
    unresolvedIssues.push('Missing or invalid core publication fields (title, category, or slug).');
  }

  // Hard guard 5: Never mark INCORRECT unless a claim directly contradicts official evidence
  if (
    classification === 'incorrect' &&
    !claims.some((c) => c.status === 'incorrect' || c.status === 'conflict')
  ) {
    classification = 'hold';
    unresolvedIssues.push('Demoted INCORRECT → HOLD because no specific claim had direct contradictory evidence.');
  }

  // Hard guard 6: Never overwrite URLs with anything outside retrieved official docs
  const cfRaw = rawResult.correctedFields || {};
  const correctedFields: AutoVerifyCorrectedFields = {};
  const copyStr = (key: keyof AutoVerifyCorrectedFields, maxLen: number) => {
    const val = cfRaw[key];
    if (typeof val === 'string' && val.trim()) {
      correctedFields[key] = val.trim().slice(0, maxLen);
    }
  };
  if (classification === 'verified') {
    copyStr('titleHi', 300);
    copyStr('titleEn', 240);
    copyStr('shortSummaryHi', 1200);
    copyStr('shortSummaryEn', 1000);
    copyStr('fullContentHi', 60000);
    copyStr('advertisementNumber', 120);
    copyStr('totalVacancies', 120);
    copyStr('salaryPayScale', 200);
    copyStr('applicationStartDate', 120);
    copyStr('applicationLastDate', 120);
    copyStr('examDate', 120);
    copyStr('admitCardDate', 120);
    copyStr('resultDate', 120);
    copyStr('eligibility', 8000);
    copyStr('ageLimit', 1000);
    copyStr('applicationFee', 2000);

    const manualLinksLocked =
      (Array.isArray(post.reviewFlags) && post.reviewFlags.includes(MANUAL_LINKS_LOCK_FLAG)) ||
      (Array.isArray(post.sourceEvidence) &&
        post.sourceEvidence.some((ev) => ev?.field?.startsWith(MANUAL_LINK_FIELD_PREFIX)));

    if (!manualLinksLocked) {
      const postIdentity = {
        title: post.titleHi || post.titleEn || '',
        slug: post.slug || '',
        category: post.category || '',
        advertisementNumber: post.advertisementNumber || '',
        organization: post.organizationHi || post.organizationEn || ''
      };
      const topicKind = detectLinkTopicKind({
        title: postIdentity.title,
        slug: postIdentity.slug,
        category: postIdentity.category,
        url: post.officialSourceUrl || post.officialWebsiteUrl || ''
      });

      const maybeApply = safePublicHttpUrl(cfRaw.officialApplicationUrl);
      if (
        maybeApply &&
        isOfficialGovDomain(maybeApply) &&
        isLinkRelevantToTopic(
          topicKind,
          {
            url: maybeApply,
            type: 'apply',
            isOfficial: true
          },
          postIdentity
        )
      ) {
        correctedFields.officialApplicationUrl = maybeApply;
      }
      const pdfDoc = nonHomepageOfficialDocs.find(
        (d) =>
          d.kind === 'pdf' &&
          isLinkRelevantToTopic(
            topicKind,
            {
              url: d.url,
              label: d.title,
              type: 'pdf',
              isDirectPdf: true,
              isOfficial: true
            },
            postIdentity
          )
      );
      if (pdfDoc) {
        correctedFields.officialPdfUrl = pdfDoc.url;
      }
      if (
        fallbackOfficialUrl &&
        isOfficialGovDomain(fallbackOfficialUrl) &&
        isLinkRelevantToTopic(
          topicKind,
          {
            url: fallbackOfficialUrl,
            isOfficial: true
          },
          postIdentity
        )
      ) {
        correctedFields.officialSourceUrl = fallbackOfficialUrl;
      }
    }
  }

  const allWarnings = [
    ...warnings,
    ...(Array.isArray(rawResult.warnings)
      ? rawResult.warnings.map((w) => String(w || '').trim()).filter(Boolean)
      : [])
  ].slice(0, 16);

  const evidenceMode: AutoVerifyEvidenceMode = groundingUsed
    ? 'search_grounded_official_source'
    : nonHomepageOfficialDocs.some((d) => d.kind === 'pdf')
    ? 'direct_official_pdf'
    : 'direct_official_page';

  const currentStatus =
    rawResult.currentStatus === 'active' || rawResult.currentStatus === 'closed'
      ? rawResult.currentStatus
      : 'unknown';

  const autoPublishEligible =
    classification === 'verified' &&
    unresolvedIssues.length === 0 &&
    nonHomepageOfficialDocs.length > 0 &&
    hasCoreFields;

  const decisionReason =
    classification === 'verified'
      ? `VERIFIED — AI checked ${claims.length} claim(s) against ${nonHomepageOfficialDocs.length} official source(s) with supporting evidence and zero unresolved issues.`
      : classification === 'incorrect'
      ? `INCORRECT — Official source directly contradicted ${claims.filter((c) => c.status === 'incorrect' || c.status === 'conflict').length} claim(s).`
      : `HOLD — AI checked ${claims.length} claim(s), but ${unresolvedIssues.length || 1} material detail(s) remain unconfirmed or incomplete.`;

  return {
    postId: post.id,
    checkedAt,
    model: GEMINI_MODEL,
    aiCalled: true,
    groundingAttempted,
    groundingUsed,
    groundingUnavailable,
    groundingHitRateLimit,
    evidenceMode,
    classification,
    autoPublishEligible,
    currentStatus,
    explanation: String(rawResult.explanation || '').slice(0, 800),
    decisionReason,
    needsAction: String(
      rawResult.needsAction ||
        (classification === 'verified'
          ? 'Ready for manual publish or optional selective auto-publish.'
          : classification === 'incorrect'
          ? 'Correct or remove contradicted claims manually before republishing.'
          : 'Attach direct official notification/PDF confirming missing items.')
    ).slice(0, 500),
    retrievedOfficialUrls: nonHomepageOfficialDocs.map((d) => d.url),
    attemptedUrls,
    fetchAttempts,
    noticePagesScanned,
    discoveredPdfCandidatesChecked: discovery.discoveredPdfCandidatesChecked,
    fetchErrors: fetchErrors.slice(0, 8),
    claims,
    corrections,
    correctedFields,
    checklist,
    unresolvedIssues: unresolvedIssues.slice(0, 12),
    warnings: allWarnings
  };
}
