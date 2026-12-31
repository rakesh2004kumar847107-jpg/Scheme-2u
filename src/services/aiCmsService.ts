import { auth } from '../firebase';
import type { CmsPost, SourceEvidenceItem, PostFaqItem } from '../types/cms';
import type { AutoVerifyApiResult } from './autoReviewBatchService';

export interface AiGeneratedDraft {
  titleHi: string;
  titleEn: string;
  slug: string;
  seoTitle: string;
  seoDescription: string;
  focusKeywords: string;
  tags?: string[];
  imageAltText: string;
  featuredImageSuggestion?: string;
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
  faqs: PostFaqItem[];
  sourceEvidence: SourceEvidenceItem[];
  warnings: string[];
  insufficientSource: boolean;
  insufficientReason?: string;
}

export interface GenerateResponse {
  success: boolean;
  stage?: string;
  errorCode?: string;
  draft?: AiGeneratedDraft;
  error?: string;
  blockedBySite?: boolean;
  needsManualPdf?: boolean;
  needsManualSource?: boolean;
  discoveredPdfLinks?: string[];
  sourceMeta?: {
    websiteFetched?: boolean;
    websiteUrl?: string;
    websiteTitle?: string;
    discoveredPdfLinks?: string[];
    discoveredApplyLinks?: string[];
    pdfFetched?: boolean;
    pdfUrl?: string;
    pdfFileName?: string;
    pdfPages?: number;
    pdfScannedMultimodal?: boolean;
    extractedAt?: string;
  };
}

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

export interface ResearchSummaryPayload {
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

export interface TopicResearchResponse {
  success: boolean;
  stage?: string;
  errorCode?: string;
  draft?: AiGeneratedDraft;
  researchSummary?: ResearchSummaryPayload;
  priorityDomains?: string[];
  groundingUnsupported?: boolean;
  quotaExhausted?: boolean;
  needsManualSource?: boolean;
  error?: string;
}

export interface AiEngineHealth {
  ok: boolean;
  aiEngineAvailable: boolean;
  aiConfigMessage?: string;
  model?: string;
  googleSearchGroundingEnabled?: boolean;
  directOfficialFetchEnabled?: boolean;
  priorityOfficialDomainsCount?: number;
  groundingLimitationNote?: string;
}

export interface ManualSourceExtractResponse {
  success: boolean;
  mode?: 'manual_no_ai';
  extractedAt?: string;
  warnings?: string[];
  needsManualPdf?: boolean;
  discoveredPdfLinks?: string[];
  error?: string;
  website?: {
    finalUrl: string;
    title: string;
    description: string;
    textSnippet: string;
    pdfLinks: string[];
    applyLinks: string[];
  } | null;
  pdf?: {
    finalUrl: string;
    pageCount: number;
    textSnippet: string;
  } | null;
}

export const PRIORITY_OFFICIAL_DOMAINS_LIST = [
  'bihar.gov.in',
  'state.bihar.gov.in',
  'bpsc.bihar.gov.in',
  'bssc.bihar.gov.in',
  'csbc.bihar.gov.in',
  'lnmu.ac.in',
  'scholarships.gov.in',
  'uidai.gov.in',
  'pmkisan.gov.in',
  'pib.gov.in',
  'ssc.gov.in',
  'upsc.gov.in',
  'nta.ac.in'
] as const;

async function getAdminAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in as Master Admin first.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  };
}

async function safeFetchJson<T extends { success: boolean; error?: string }>(
  url: string,
  init: RequestInit,
  timeoutMs = 90000
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  let resp: Response;
  try {
    resp = await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    window.clearTimeout(timer);
    if ((err as { name?: string })?.name === 'AbortError') {
      return {
        success: false,
        error: 'The AI generation request timed out. Please retry or upload a smaller official Notification PDF.'
      } as T;
    }
    return {
      success: false,
      error:
        err instanceof Error
          ? `Network error contacting server: ${err.message}`
          : 'Could not reach the server. Please check your internet connection and retry.'
    } as T;
  } finally {
    window.clearTimeout(timer);
  }

  let rawText = '';
  try {
    rawText = await resp.text();
  } catch {
    return {
      success: false,
      error: `Server closed the connection unexpectedly (HTTP ${resp.status}). Please retry.`
    } as T;
  }

  const trimmed = rawText.trim();
  if (!trimmed) {
    if (resp.status === 504 || resp.status === 408) {
      return {
        success: false,
        error: `Request timed out at the gateway (HTTP ${resp.status}). Please retry or upload a smaller PDF.`
      } as T;
    }
    if (resp.status === 413) {
      return {
        success: false,
        error: 'Uploaded PDF is too large for the server gateway (HTTP 413). Please upload a PDF under 10 MB.'
      } as T;
    }
    if (resp.status === 404) {
      return {
        success: false,
        error: 'AI backend API endpoint was not found (HTTP 404). Make sure the app is running with its Node.js server.'
      } as T;
    }
    return {
      success: false,
      error: `Server returned an empty response (HTTP ${resp.status || 'unknown'}). Please check server availability or GEMINI_API_KEY configuration.`
    } as T;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    const looksLikeHtml = trimmed.startsWith('<!') || trimmed.toLowerCase().startsWith('<html');
    if (resp.status === 413) {
      return {
        success: false,
        error: 'Uploaded PDF is too large for the server gateway (HTTP 413). Please upload a PDF under 10 MB.'
      } as T;
    }
    if (resp.status === 502 || resp.status === 504) {
      return {
        success: false,
        error: `Server gateway error while generating article (HTTP ${resp.status}). Please retry in a moment.`
      } as T;
    }
    if (looksLikeHtml && resp.status === 404) {
      return {
        success: false,
        error: 'AI backend API endpoint returned a webpage instead of JSON (HTTP 404). Make sure the app is running with its Node.js server.'
      } as T;
    }
    return {
      success: false,
      error: looksLikeHtml
        ? `Server returned an unexpected HTML error page (HTTP ${resp.status}). Please verify the backend server and try again.`
        : `Server returned an incomplete or non-JSON response (HTTP ${resp.status}). Please try again.`
    } as T;
  }

  if (!parsed || typeof parsed !== 'object') {
    return {
      success: false,
      error: `Unexpected API response format (HTTP ${resp.status}).`
    } as T;
  }

  const typed = parsed as T;
  if (!resp.ok && typed.success !== false) {
    return {
      ...typed,
      success: false,
      error: typed.error || `Request failed with HTTP ${resp.status}.`
    };
  }
  return typed;
}

export async function checkAiEngineHealth(): Promise<AiEngineHealth> {
  try {
    const resp = await fetch('/api/health', { method: 'GET', cache: 'no-store' });
    const text = await resp.text();
    const data = JSON.parse(text) as {
      status?: string;
      aiEngineAvailable?: boolean;
      aiConfigMessage?: string;
      model?: string;
      googleSearchGroundingEnabled?: boolean;
      directOfficialFetchEnabled?: boolean;
      priorityOfficialDomainsCount?: number;
      groundingLimitationNote?: string;
    };
    return {
      ok: resp.ok && data?.status === 'ok',
      aiEngineAvailable: Boolean(data?.aiEngineAvailable),
      aiConfigMessage: data?.aiConfigMessage,
      model: data?.model,
      googleSearchGroundingEnabled: Boolean(data?.googleSearchGroundingEnabled),
      directOfficialFetchEnabled: Boolean(data?.directOfficialFetchEnabled),
      priorityOfficialDomainsCount: data?.priorityOfficialDomainsCount,
      groundingLimitationNote: data?.groundingLimitationNote
    };
  } catch {
    return {
      ok: false,
      aiEngineAvailable: false,
      aiConfigMessage: 'Could not reach the backend server health check.'
    };
  }
}

export async function extractOfficialSourceWithoutAi(params: {
  officialWebsiteUrl?: string;
  pdfUrl?: string;
  file?: File | null;
}): Promise<ManualSourceExtractResponse> {
  let pdfBase64 = '';
  let fileName = 'notification.pdf';
  if (params.file) {
    if (params.file.type !== 'application/pdf') {
      return { success: false, error: 'Only official PDF files (.pdf) are allowed.' };
    }
    if (params.file.size > 10 * 1024 * 1024) {
      return { success: false, error: 'PDF file size must be 10 MB or smaller.' };
    }
    fileName = params.file.name;
    pdfBase64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read the selected PDF file.'));
      reader.readAsDataURL(params.file as File);
    });
  }

  const headers = await getAdminAuthHeaders();
  return safeFetchJson<ManualSourceExtractResponse>(
    '/api/sources/extract-manual',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        officialWebsiteUrl: params.officialWebsiteUrl || '',
        pdfUrl: params.pdfUrl || '',
        pdfBase64,
        fileName
      })
    },
    60000
  );
}

export async function researchAndGenerateDraft(params: {
  topic: string;
  category: string;
  statePriority?: 'Bihar First' | 'All India';
  extraNotes?: string;
}): Promise<TopicResearchResponse> {
  const headers = await getAdminAuthHeaders();
  return safeFetchJson<TopicResearchResponse>(
    '/api/ai/research-and-generate',
    {
      method: 'POST',
      headers,
      body: JSON.stringify(params)
    },
    115000
  );
}

export async function generateDraftFromUrls(params: {
  officialWebsiteUrl: string;
  pdfUrl?: string;
  category: string;
  extraNotes?: string;
}): Promise<GenerateResponse> {
  const headers = await getAdminAuthHeaders();
  return safeFetchJson<GenerateResponse>(
    '/api/ai/fetch-and-generate',
    {
      method: 'POST',
      headers,
      body: JSON.stringify(params)
    },
    90000
  );
}

export async function generateDraftFromPdfFile(params: {
  file: File;
  officialWebsiteUrl?: string;
  category: string;
  extraNotes?: string;
}): Promise<GenerateResponse> {
  if (params.file.type !== 'application/pdf') {
    return {
      success: false,
      error: 'Only official PDF files (.pdf) are allowed.'
    };
  }
  if (params.file.size > 10 * 1024 * 1024) {
    return {
      success: false,
      error: 'PDF file size must be 10 MB or smaller.'
    };
  }

  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected PDF file.'));
    reader.readAsDataURL(params.file);
  });

  const headers = await getAdminAuthHeaders();
  return safeFetchJson<GenerateResponse>(
    '/api/ai/upload-pdf-and-generate',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        pdfBase64: base64,
        fileName: params.file.name,
        officialWebsiteUrl: params.officialWebsiteUrl || '',
        category: params.category,
        extraNotes: params.extraNotes || ''
      })
    },
    90000
  );
}

export type EditorAiAction =
  | 'regenerate_article'
  | 'regenerate_title'
  | 'improve_hindi'
  | 'correct_grammar'
  | 'expand_to_longform';

export type ArticlePartMode = 'part1' | 'part2' | 'part3' | 'expand_missing';

export async function runAiEditorAction(params: {
  action: EditorAiAction;
  titleHi: string;
  titleEn: string;
  shortSummaryHi: string;
  contentHi: string;
  category: string;
  sourceContext?: string;
}): Promise<{
  success: boolean;
  result?: {
    titleHi?: string;
    titleEn?: string;
    shortSummaryHi?: string;
    contentHi?: string;
    notes?: string;
  };
  error?: string;
}> {
  const headers = await getAdminAuthHeaders();
  return safeFetchJson(
    '/api/ai/editor-action',
    {
      method: 'POST',
      headers,
      body: JSON.stringify(params)
    },
    params.action === 'expand_to_longform' ? 115000 : 75000
  );
}

export async function generateArticlePart(params: {
  topic: string;
  category: string;
  mode: ArticlePartMode;
  stateScope?: string;
  existingContentHi?: string;
  missingSections?: string[];
  sourceContext?: string;
  extraNotes?: string;
}): Promise<{
  success: boolean;
  result?: {
    sectionContentHi: string;
    additionalFaqs: PostFaqItem[];
    notes: string;
    warnings: string[];
  };
  error?: string;
}> {
  const headers = await getAdminAuthHeaders();
  return safeFetchJson(
    '/api/ai/generate-article-part',
    {
      method: 'POST',
      headers,
      body: JSON.stringify(params)
    },
    115000
  );
}

export async function recheckOfficialSource(post: CmsPost): Promise<{
  success: boolean;
  checkedAt?: string;
  sourceChanged?: boolean;
  summary?: string;
  changes?: { field: string; oldValue: string; newValue: string; supportingText: string }[];
  error?: string;
}> {
  const headers = await getAdminAuthHeaders();
  return safeFetchJson(
    '/api/ai/recheck-source',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        officialWebsiteUrl: post.officialSourceUrl || post.officialWebsiteUrl || '',
        pdfUrl: post.officialPdfUrl || '',
        existingPost: {
          titleHi: post.titleHi,
          titleEn: post.titleEn,
          applicationStartDate: post.applicationStartDate,
          applicationLastDate: post.applicationLastDate,
          examDate: post.examDate,
          admitCardDate: post.admitCardDate,
          resultDate: post.resultDate,
          applicationFee: post.applicationFee,
          totalVacancies: post.totalVacancies,
          eligibility: post.eligibility,
          officialApplicationUrl: post.officialApplicationUrl
        }
      })
    },
    60000
  );
}

export async function autoVerifyPostWithAi(
  post: CmsPost,
  options: { skipGrounding?: boolean } = {}
): Promise<{
  success: boolean;
  result?: AutoVerifyApiResult;
  quotaExhausted?: boolean;
  retryable?: boolean;
  retryAfterMs?: number;
  error?: string;
}> {
  const headers = await getAdminAuthHeaders();
  return safeFetchJson(
    '/api/ai/auto-verify-post',
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        skipGrounding: Boolean(options.skipGrounding),
        post: {
          id: post.id,
          slug: post.slug,
          titleEn: post.titleEn,
          titleHi: post.titleHi,
          shortSummaryEn: post.shortSummaryEn,
          shortSummaryHi: post.shortSummaryHi,
          fullContentEn: post.fullContentEn,
          fullContentHi: post.fullContentHi,
          category: post.category,
          stateScope: post.stateScope,
          year: post.year,
          organizationEn: post.organizationEn,
          organizationHi: post.organizationHi,
          advertisementNumber: post.advertisementNumber,
          totalVacancies: post.totalVacancies,
          salaryPayScale: post.salaryPayScale,
          applicationStartDate: post.applicationStartDate,
          applicationLastDate: post.applicationLastDate,
          examDate: post.examDate,
          admitCardDate: post.admitCardDate,
          resultDate: post.resultDate,
          eligibility: post.eligibility,
          ageLimit: post.ageLimit,
          applicationFee: post.applicationFee,
          requiredDocuments: post.requiredDocuments,
          selectionProcess: post.selectionProcess,
          howToApply: post.howToApply,
          importantInstructions: post.importantInstructions,
          officialApplicationUrl: post.officialApplicationUrl,
          officialPdfUrl: post.officialPdfUrl,
          officialWebsiteUrl: post.officialWebsiteUrl,
          officialSourceUrl: post.officialSourceUrl,
          officialSourceName: post.officialSourceName,
          seoTitle: post.seoTitle,
          seoDescription: post.seoDescription,
          publicationStatus: post.publicationStatus,
          sourceChangedFlag: post.sourceChangedFlag,
          reviewFlags: Array.isArray(post.reviewFlags) ? post.reviewFlags.slice(0, 12) : [],
          sourceEvidence: Array.isArray(post.sourceEvidence)
            ? post.sourceEvidence.slice(0, 30).map((ev) => ({ field: ev.field }))
            : []
        }
      })
    },
    95000
  );
}

