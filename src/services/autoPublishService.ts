import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  collection,
  getDocs,
  query,
  orderBy,
  limit
} from 'firebase/firestore';
import { db, auth } from '../firebase';
import {
  type CmsPost,
  type CmsImportantLinkEntry,
  type PostFaqItem,
  type SourceEvidenceItem,
  buildInitialLinkEntriesFromPost,
  mergeAiAndManualLinks,
  isSafeHttpUrl,
  slugify
} from '../types/cms';
import {
  logAdminActivity,
  createCmsPost,
  updateCmsPost,
  syncPostLinksSubcollection
} from './firestoreService';
import {
  ORIGINAL_PRESENTER_ASSET_PATH,
  toFirestoreSafeImageUrl,
  isLocalAssetPath
} from '../utils/localAssets';
import type { BannerCompositeOutput } from '../utils/bannerCompositor';
import {
  buildValidationInputFromArticle,
  validateArticleBeforePublish
} from '../utils/articleValidation';

export interface AutoSourceFetchRecord {
  url: string;
  kind: 'primary_input' | 'official_linked_page' | 'official_linked_pdf' | 'grounded_search';
  ok: boolean;
  statusCode?: number;
  title?: string;
  isOfficialDomain: boolean;
  isPriorityDomain: boolean;
  error?: string;
  extractedChars: number;
}

export type AutoSourceScanStatus = 'COMPLETE' | 'PARTIAL' | 'FAILED';

export interface AutoSourceScanReport {
  sourceUrl: string;
  finalUrl: string;
  scanStatus: AutoSourceScanStatus;
  pageOpened: boolean;
  statusCode?: number;
  headingsCount: number;
  paragraphsCount: number;
  tablesCount: number;
  tableRowsCount: number;
  tableColsMax: number;
  listItemsCount: number;
  relevantLinksCount: number;
  pdfsFoundCount: number;
  pdfsAccessedCount: number;
  expandableSectionsCount: number;
  paginationPagesFound: number;
  paginationPagesScanned: number;
  extractedChars: number;
  truncated: boolean;
  missedContent: string[];
  incompleteReason: string;
  checkedAt: string;
  coveragePercent?: number;
  sectionsTotal?: number;
  sectionsRead?: number;
  sectionsUnread?: number;
  tablesRead?: boolean;
  listsRead?: boolean;
  linkedPdfsAttempted?: number;
  linkedPdfsRead?: number;
  linkedPdfsFailed?: number;
  linkedPdfNotes?: string[];
  accessIssues?: string[];
}

export type AutoSourceCoverageStatus =
  | 'Included'
  | 'Missing'
  | 'Unverified'
  | 'Source में उपलब्ध नहीं'
  | 'लागू नहीं';

export type AutoExtractionStatus =
  | 'Successfully Extracted'
  | 'Partially Extracted'
  | 'Not Extracted'
  | 'Not Available in Source'
  | 'Unable to Verify';

export type ApplicationFeeStatus =
  | 'applicable_present'
  | 'applicable_missing'
  | 'not_applicable'
  | 'free'
  | 'not_mentioned'
  | 'unclear';

export type ImportantLinkType =
  | 'pdf'
  | 'apply'
  | 'admit_card'
  | 'result'
  | 'model_paper'
  | 'answer_key'
  | 'portal'
  | 'guideline'
  | 'official'
  | 'other';

export interface ExtractedImportantLink {
  label: string;
  url: string;
  type: ImportantLinkType;
  isDirectPdf?: boolean;
  verified?: boolean;
}

export interface AutoSourceCoverageItem {
  key: string;
  labelHi: string;
  status: AutoSourceCoverageStatus;
  extractionStatus?: AutoExtractionStatus;
  foundInSource: boolean;
  includedInArticle: boolean;
  noteHi: string;
  sourceHintHi?: string;
  isBlocking?: boolean;
}

export interface AutoPublishGeneratedArticle {
  titleHi: string;
  titleEn: string;
  slug: string;
  excerpt: string;
  shortSummaryHi: string;
  shortSummaryEn: string;
  fullContentHi: string;
  fullContentEn: string;
  category: string;
  subcategory: string;
  stateScope: 'Bihar' | 'Central' | 'All India' | 'State Specific';
  tags: string[];
  seoTitle: string;
  seoDescription: string;
  focusKeywords: string;
  imageAltText: string;
  bannerHeadlineHi: string;
  bannerSublineHi: string;
  bannerBadgeHi: string;
  author: string;
  organizationHi: string;
  organizationEn: string;
  advertisementNumber: string;
  totalVacancies: string;
  salaryPayScale: string;
  applicationStartDate: string;
  applicationLastDate: string;
  feeLastDate?: string;
  correctionDate?: string;
  examDate: string;
  admitCardDate: string;
  resultDate: string;
  otherImportantDates?: string;
  applicationFee: string;
  applicationFeeStatus?: ApplicationFeeStatus;
  applicationFeeNoteHi?: string;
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
  officialSourceUrl: string;
  importantLinks?: ExtractedImportantLink[];
  detectedTopicKind?: string;
  sourceUrls: string[];
  faqs: PostFaqItem[];
  sourceEvidence: SourceEvidenceItem[];
  warnings: string[];
  verificationStatus: 'needs_review' | 'unverified';
  officialDomainConfirmed: boolean;
  sourceChecks: AutoSourceFetchRecord[];
  sourceScanReport?: AutoSourceScanReport;
  sourceCoverageCheck?: AutoSourceCoverageItem[];
  hindiProofreadReport?: import('../utils/hindiProofreader').HindiProofreadReport;
  sourceFacts?: AutoSourceFactRecord[];
  sourceConflicts?: AutoSourceConflictRecord[];
  brandingReport?: AutoBrandingRemovalReport;
  qualityAudit?: AutoFinalQualityAuditResult;
  chunksProcessed?: number;
  chunksSentToAi?: number;
  promptTruncated?: boolean;
  fourStageStatus?: AutoFourStagePipelineStatus;
  articleCoverageReport?: AutoArticleCoverageReport;
  missingCategorized?: AutoMissingInfoCategorized;
  scanId?: string;
  reusedScannedSession?: boolean;
  researchBrief?: AutoAiResearchBrief;
  verifiedFactLedger?: AutoVerifiedFactRecord[];
  editorReport?: AutoProfessionalEditorReport;
  generationIncomplete?: boolean;
  groundingUsed: boolean;
  insufficientSource: boolean;
  insufficientReason?: string;
  generatedAt: string;
  fromCache?: boolean;
}

export type AutoFactVerificationLabel =
  | 'Source Confirmed'
  | 'Unverified'
  | 'Conflicting Information';

export interface AutoVerifiedFactRecord {
  field: string;
  labelHi: string;
  value: string;
  sourceUrl: string;
  sourceKind: string;
  isOfficialSource: boolean;
  verificationStatus: AutoFactVerificationLabel;
  reasonHi: string;
  snippet: string;
}

export interface AutoDynamicSectionPlanItem {
  key: string;
  headingHi: string;
  requiredByCategory: boolean;
  presentInSource: boolean;
  action: 'include' | 'include_if_verified' | 'omit_not_in_source';
  noteHi: string;
}

export interface AutoAiResearchBrief {
  categoryKey: string;
  categoryLabelHi: string;
  topicTitle: string;
  readerQuestionsHi: string[];
  availableHighlightsHi: string[];
  missingOrIncompleteHi: string[];
  needsOfficialVerificationHi: string[];
  sectionPlan: AutoDynamicSectionPlanItem[];
  sourceConfirmedCount: number;
  unverifiedCount: number;
  conflictingCount: number;
}

export interface AutoEditorIssueItem {
  code: string;
  severity: 'high' | 'medium' | 'info';
  messageHi: string;
}

export interface AutoProfessionalEditorReport {
  checkedAt: string;
  issuesBeforeRepair: AutoEditorIssueItem[];
  issuesAfterRepair: AutoEditorIssueItem[];
  movedPdfUrlsFromProse: string[];
  autoEditAttempted: boolean;
  autoEditApplied: boolean;
  autoEditNoteHi: string;
  generationIncomplete: boolean;
  incompleteReasonHi?: string;
}

export type AutoMissingBucketCode =
  | 'A_MISSING_IN_ARTICLE'
  | 'B_SCANNER_UNREAD'
  | 'C_NOT_IN_SOURCE';

export interface AutoFactCoverageEntry {
  field: string;
  labelHi: string;
  value: string;
  sourceUrl: string;
  isOfficialSource: boolean;
  status: 'included' | 'partial' | 'missing' | 'ambiguous' | 'conflict' | 'not_applicable' | 'unverified';
  noteHi: string;
  snippet?: string;
  sectionHintHi?: string;
  sourceHeading?: string;
  tableRow?: string;
  articleSectionRefHi?: string;
  classificationStatus?: 'classified' | 'ambiguous';
}

export interface AutoArticleCoverageReport {
  totalFacts: number;
  includedFacts: number;
  partiallyIncludedFacts: number;
  missingFacts: number;
  ambiguousFacts?: number;
  conflictFacts?: number;
  notApplicableFacts?: number;
  unverifiedFacts: number;
  coveragePercent: number;
  entries: AutoFactCoverageEntry[];
}

export interface AutoMissingInfoItem {
  key: string;
  labelHi: string;
  bucket: AutoMissingBucketCode;
  reasonHi: string;
  sourceHintHi?: string;
}

export interface AutoMissingInfoCategorized {
  missingInArticle: AutoMissingInfoItem[];
  scannerUnread: AutoMissingInfoItem[];
  notInSource: AutoMissingInfoItem[];
}

export interface AutoFourStagePipelineStatus {
  pageFetchStatus: {
    status: 'OPENED' | 'BLOCKED' | 'FAILED';
    labelHi: string;
    detailHi: string;
    httpStatus?: number;
  };
  contentExtractionStatus: {
    status: 'COMPLETE' | 'PARTIAL' | 'FAILED';
    percent: number;
    labelHi: string;
    detailHi: string;
    sectionsTotal: number;
    sectionsRead: number;
    sectionsPartial: number;
    sectionsUnread: number;
    tablesFound: number;
    tablesRead: boolean;
    listItemsFound: number;
    listsRead: boolean;
    pdfsFound: number;
    pdfsRead: number;
    extractedChars: number;
    chunksProcessed: number;
    chunksSentToAi: number;
    promptTruncated: boolean;
  };
  factExtractionStatus: {
    status: 'COMPLETE' | 'PARTIAL' | 'LIMITED' | 'NONE';
    percent: number;
    totalFacts: number;
    conflictsCount: number;
    labelHi: string;
    detailHi: string;
  };
  articleCoverageStatus: {
    status: 'COMPLETE' | 'PARTIAL' | 'NEEDS_REVIEW';
    percent: number;
    totalFacts: number;
    includedFacts: number;
    partiallyIncludedFacts: number;
    missingFacts: number;
    ambiguousFacts?: number;
    conflictFacts?: number;
    notApplicableFacts?: number;
    unverifiedFacts: number;
    labelHi: string;
    detailHi: string;
  };
  finalQualityStatus?: {
    status: 'READY_FOR_REVIEW' | 'NEEDS_REVIEW' | 'INCOMPLETE';
    labelHi: string;
    detailHi: string;
    rawPipeIssues: number;
    duplicateLinesRemoved: number;
    linksCount: number;
    unsyncedArticleUrlsCount: number;
    publishEligible?: boolean;
    publishBlockReasonsHi?: string[];
  };
}

export interface AutoSourceFactRecord {
  field: string;
  labelHi: string;
  value: string;
  sourceUrl: string;
  sourceKind: string;
  isOfficialSource: boolean;
  snippet: string;
  sourceHeading?: string;
  tableRow?: string;
  factType?: string;
  classificationStatus?: 'classified' | 'ambiguous';
}

export interface AutoSourceConflictRecord {
  field: string;
  labelHi: string;
  values: string[];
  sources: string[];
  messageHi: string;
  severity: 'warning' | 'high';
}

export interface AutoBrandingRemovalReport {
  removedLinesCount: number;
  removedLinksCount: number;
  removedSocialMentions: string[];
  competitorDomainFiltered: string;
  sampleRemovedItems: string[];
}

export interface AutoQualityAuditCheck {
  id: string;
  labelHi: string;
  status: 'pass' | 'warning' | 'fail';
  detailHi: string;
}

export interface AutoFinalQualityAuditResult {
  passed: boolean;
  score: number;
  blockingCount: number;
  warningCount: number;
  summaryHi: string;
  checks: AutoQualityAuditCheck[];
}

export interface AutoDetectedSectionPreview {
  key: string;
  labelHi: string;
  status: 'Successfully Extracted' | 'Partially Extracted' | 'Not Available in Source' | 'Unable to Verify';
  hintHi: string;
}

export interface AutoUrlSourceScanSummary {
  scanId?: string;
  inputUrl: string;
  finalUrl: string;
  pageTitle: string;
  officialDomainConfirmed: boolean;
  scanReport: AutoSourceScanReport;
  sourceChecks: AutoSourceFetchRecord[];
  sectionPreview: AutoDetectedSectionPreview[];
  facts: AutoSourceFactRecord[];
  verifiedFactLedger?: AutoVerifiedFactRecord[];
  researchBrief?: AutoAiResearchBrief;
  conflicts: AutoSourceConflictRecord[];
  brandingReport: AutoBrandingRemovalReport;
  chunksProcessed: number;
  totalCleanedChars: number;
  relevantLinksCount: number;
  pdfsFoundCount: number;
  pdfsReadCount: number;
}

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  reason?: 'id' | 'slug' | 'title' | 'source_url';
  message?: string;
  matchedPost?: {
    id: string;
    slug: string;
    title: string;
    url: string;
    publicationStatus: string;
  };
}

export interface UploadedBannerResult {
  featuredImageUrl: string;
  bannerStoragePath: string;
  bannerContentType: string;
  bannerWidth: number;
  bannerHeight: number;
  sizeBytes: number;
  accessible: boolean;
  statusCode?: number;
  usedFallbackPath: boolean;
  mode: 'local_asset' | 'external_url' | 'presenter_dynamic';
  localAssetLabel?: string;
}

export interface PublishNowResult {
  articleId: string;
  slug: string;
  publishedUrl: string;
  relativePath: string;
  publishedAt: string;
  liveVerified: boolean;
  publicHttpStatus: number;
}

async function getAdminAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('कृपया पहले Master Admin खाते से साइन इन करें।');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  };
}

export function normalizeTextForDuplicate(input?: string): string {
  return (input || '')
    .toLowerCase()
    .replace(/[\u200b-\u200f\ufeff]/g, '')
    .replace(/[^a-z0-9\u0900-\u097f]+/g, ' ')
    .trim();
}

export function normalizeUrlForDuplicate(raw?: string): string {
  const t = (raw || '').trim();
  if (!t) return '';
  try {
    const u = new URL(t);
    u.hash = '';
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid']) {
      u.searchParams.delete(key);
    }
    const cleanPath = u.pathname.replace(/\/+$/, '');
    const search = u.searchParams.toString();
    return `${u.protocol}//${u.hostname.toLowerCase().replace(/^www\./, '')}${cleanPath}${search ? `?${search}` : ''}`;
  } catch {
    return t.toLowerCase().replace(/\/+$/, '');
  }
}

export function makeUniqueArticleId(slug: string): string {
  const safeSlug = slugify(slug || 'article').slice(0, 72);
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${safeSlug}-${stamp}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
}

/**
 * Checks Firestore for duplicate article ID, slug, normalized title, or normalized source URL.
 * Pure helper check exported separately for unit testing too.
 */
export function evaluateDuplicateAgainstList(
  candidate: {
    id?: string;
    slug: string;
    titleHi?: string;
    titleEn?: string;
    sourceUrls?: string[];
    officialSourceUrl?: string;
  },
  existingPosts: Array<{
    id: string;
    slug?: string;
    titleHi?: string;
    titleEn?: string;
    officialSourceUrl?: string;
    sourceUrls?: string[];
    publicationStatus?: string;
  }>,
  excludeId?: string
): DuplicateCheckResult {
  const targetSlug = slugify(candidate.slug).toLowerCase();
  const targetTitleHi = normalizeTextForDuplicate(candidate.titleHi);
  const targetTitleEn = normalizeTextForDuplicate(candidate.titleEn);
  const targetUrls = new Set(
    [candidate.officialSourceUrl, ...(candidate.sourceUrls || [])]
      .map((u) => normalizeUrlForDuplicate(u))
      .filter((u) => u && u.length > 10)
  );

  for (const post of existingPosts) {
    if (excludeId && post.id === excludeId) continue;

    const existingTitle = post.titleHi || post.titleEn || post.id;
    const postUrl = `/post/${post.slug || post.id}`;
    const matchedInfo = {
      id: post.id,
      slug: post.slug || post.id,
      title: existingTitle,
      url: postUrl,
      publicationStatus: post.publicationStatus || 'draft'
    };

    if (candidate.id && post.id === candidate.id) {
      return {
        isDuplicate: true,
        reason: 'id',
        message: `एक ही Article ID (${post.id}) पहले से मौजूद है।`,
        matchedPost: matchedInfo
      };
    }

    if (targetSlug && post.slug && post.slug.trim().toLowerCase() === targetSlug) {
      return {
        isDuplicate: true,
        reason: 'slug',
        message: `यह URL Slug (/${post.slug}) पहले से "${existingTitle}" के लिए उपयोग में है।`,
        matchedPost: matchedInfo
      };
    }

    const exTitleHi = normalizeTextForDuplicate(post.titleHi);
    const exTitleEn = normalizeTextForDuplicate(post.titleEn);
    if (
      (targetTitleHi && targetTitleHi.length >= 12 && (targetTitleHi === exTitleHi || targetTitleHi === exTitleEn)) ||
      (targetTitleEn && targetTitleEn.length >= 12 && (targetTitleEn === exTitleEn || targetTitleEn === exTitleHi))
    ) {
      return {
        isDuplicate: true,
        reason: 'title',
        message: `समान शीर्षक वाला लेख पहले से मौजूद है: "${existingTitle}"।`,
        matchedPost: matchedInfo
      };
    }

    if (targetUrls.size > 0) {
      const existingUrls = [post.officialSourceUrl, ...(post.sourceUrls || [])]
        .map((u) => normalizeUrlForDuplicate(u))
        .filter((u) => u && u.length > 10);
      // Only treat as exact duplicate when the URL looks like a specific article/notice path (not just a portal homepage)
      for (const eu of existingUrls) {
        if (targetUrls.has(eu)) {
          try {
            const pathLen = new URL(eu).pathname.replace(/\/+$/, '').length;
            if (pathLen >= 8) {
              return {
                isDuplicate: true,
                reason: 'source_url',
                message: `इस स्रोत URL से लेख पहले ही बनाया जा चुका है: "${existingTitle}"।`,
                matchedPost: matchedInfo
              };
            }
          } catch {
            // skip malformed
          }
        }
      }
    }
  }

  return { isDuplicate: false };
}

export async function checkDuplicateInFirestore(
  candidate: {
    id?: string;
    slug: string;
    titleHi?: string;
    titleEn?: string;
    sourceUrls?: string[];
    officialSourceUrl?: string;
  },
  excludeId?: string
): Promise<DuplicateCheckResult> {
  if (!auth.currentUser) {
    throw new Error('डुप्लिकेट जाँच के लिए Master Admin लॉगिन आवश्यक है।');
  }

  const snap = await getDocs(
    query(collection(db, 'posts'), orderBy('updatedAt', 'desc'), limit(500))
  );
  const existing = snap.docs.map((d) => ({
    ...(d.data() as Partial<CmsPost>),
    id: d.id
  }));
  return evaluateDuplicateAgainstList(candidate, existing, excludeId);
}

/**
 * Step 1 (0 AI tokens): Scans a source URL via /api/ai/scan-url-source,
 * returning real coverage metrics, detected sections, facts, conflicts, and branding scrub summary.
 */
export async function requestUrlSourceScan(articleUrl: string): Promise<AutoUrlSourceScanSummary> {
  const headers = await getAdminAuthHeaders();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 90000);
  try {
    const resp = await fetch('/api/ai/scan-url-source', {
      method: 'POST',
      headers,
      body: JSON.stringify({ articleUrl }),
      signal: controller.signal
    });
    const rawText = await resp.text();
    let parsed: { success?: boolean; scan?: AutoUrlSourceScanSummary; error?: string } = {};
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new Error(`सर्वर से अमान्य स्कैन उत्तर मिला (HTTP ${resp.status})।`);
    }
    if (!resp.ok || !parsed.success || !parsed.scan) {
      throw new Error(parsed.error || `URL स्कैन विफल हुआ (HTTP ${resp.status})।`);
    }
    return parsed.scan;
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') {
      throw new Error('URL स्कैन का समय समाप्त हो गया (Timeout)। कृपया पुनः प्रयास करें।');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Calls server-side /api/ai/auto-generate-from-url (protected by Master Admin ID token).
 */
export async function requestAutoArticleFromUrl(params: {
  articleUrl: string;
  preferredCategory?: string;
  extraNotes?: string;
  forceRefresh?: boolean;
  scanId?: string;
}): Promise<AutoPublishGeneratedArticle> {
  const headers = await getAdminAuthHeaders();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 120000);
  try {
    const resp = await fetch('/api/ai/auto-generate-from-url', {
      method: 'POST',
      headers,
      body: JSON.stringify(params),
      signal: controller.signal
    });
    const rawText = await resp.text();
    let parsed: {
      success?: boolean;
      fromCache?: boolean;
      article?: AutoPublishGeneratedArticle;
      error?: string;
      errorCode?: string;
    } = {};
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new Error(`सर्वर से अमान्य उत्तर मिला (HTTP ${resp.status})। कृपया पुनः प्रयास करें।`);
    }
    if (!resp.ok || !parsed.success || !parsed.article) {
      const err = new Error(parsed.error || `AI लेख जनरेशन विफल हुआ (HTTP ${resp.status})।`) as Error & {
        code?: string;
        status?: number;
      };
      err.code = parsed.errorCode;
      err.status = resp.status;
      throw err;
    }
    return {
      ...parsed.article,
      fromCache: Boolean(parsed.fromCache ?? parsed.article.fromCache)
    };
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') {
      throw new Error('अनुरोध का समय समाप्त हो गया (Timeout)। कृपया URL जाँचकर पुनः प्रयास करें।');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function verifyImageUrlAccessible(url: string): Promise<{
  accessible: boolean;
  statusCode?: number;
  contentType?: string;
  error?: string;
}> {
  const headers = await getAdminAuthHeaders();
  const resp = await fetch('/api/verify-image-url', {
    method: 'POST',
    headers,
    body: JSON.stringify({ url })
  });
  const data = (await resp.json().catch(() => ({}))) as {
    accessible?: boolean;
    statusCode?: number;
    contentType?: string;
    error?: string;
  };
  return {
    accessible: Boolean(resp.ok && data.accessible),
    statusCode: data.statusCode,
    contentType: data.contentType,
    error: data.error
  };
}

/**
 * Free Starter-Tier banner resolver — ZERO Firebase Storage required, ZERO fake uploads.
 * Resolves either a user-supplied HTTPS image URL or the best matching existing local
 * /public/images/editorial/ asset (converted to an absolute HTTP(S) URL compatible with
 * existing Firestore rules) and verifies real accessibility via /api/verify-image-url.
 */
export async function resolveFreeBannerAsset(params: {
  category: string;
  topicHint?: string;
  customImageUrl?: string;
  bannerPreview?: BannerCompositeOutput | null;
}): Promise<UploadedBannerResult> {
  const rawCustom = (params.customImageUrl || '').trim();

  if (rawCustom) {
    const resolvedUrl = toFirestoreSafeImageUrl(rawCustom);
    if (!resolvedUrl) {
      throw new Error('कृपया मान्य HTTPS Image URL (https://...) या /images/... लोकल पाथ दर्ज करें।');
    }
    const isLocal = isLocalAssetPath(rawCustom);
    const verification = await verifyImageUrlAccessible(resolvedUrl);
    if (!verification.accessible) {
      throw new Error(
        `छवि URL सत्यापित नहीं हो सका: ${verification.error || 'Unreachable URL'}। कृपया दूसरा HTTPS URL या Local Asset चुनें।`
      );
    }
    return {
      featuredImageUrl: resolvedUrl,
      bannerStoragePath: isLocal ? rawCustom : 'external-https-url',
      bannerContentType: verification.contentType || 'image/jpeg',
      bannerWidth: params.bannerPreview?.width || 1280,
      bannerHeight: params.bannerPreview?.height || 720,
      sizeBytes: params.bannerPreview?.sizeBytes || 0,
      accessible: true,
      statusCode: verification.statusCode || 200,
      usedFallbackPath: isLocal,
      mode: isLocal ? 'local_asset' : 'external_url'
    };
  }

  // STRICT SINGLE BANNER RULE: Always anchor generated posts to the untouched Original Presenter Photo
  // paired with this article's single 1280×720 (16:9) topic-exact Scheme 2U banner.
  // Never silently reuse an old static editorial JPG from /public/images/editorial/.
  const presenterUrl = toFirestoreSafeImageUrl(ORIGINAL_PRESENTER_ASSET_PATH);
  const verification = await verifyImageUrlAccessible(presenterUrl);
  if (!verification.accessible) {
    throw new Error(
      `मूल प्रस्तुतकर्ता फ़ोटो (${ORIGINAL_PRESENTER_ASSET_PATH}) सर्वर पर उपलब्ध नहीं मिली। कृपया HTTPS Image URL पेस्ट करें।`
    );
  }
  return {
    featuredImageUrl: presenterUrl,
    bannerStoragePath: ORIGINAL_PRESENTER_ASSET_PATH,
    bannerContentType: verification.contentType || 'image/png',
    bannerWidth: 1280,
    bannerHeight: 720,
    sizeBytes: params.bannerPreview?.sizeBytes || 0,
    accessible: true,
    statusCode: verification.statusCode || 200,
    usedFallbackPath: false,
    mode: 'presenter_dynamic',
    localAssetLabel: 'Scheme 2U Single 16:9 Presenter Banner (Topic-Exact)'
  };
}

/**
 * Saves generated article + permanent banner URL to Firestore as DRAFT (default safe state).
 */
export async function saveAutoGeneratedDraft(params: {
  articleId: string;
  article: AutoPublishGeneratedArticle;
  uploadedBanner: UploadedBannerResult;
  linkEntries?: CmsImportantLinkEntry[];
}): Promise<CmsPost> {
  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
  }
  const user = auth.currentUser;
  if (!user) {
    throw new Error('ड्राफ्ट सेव करने के लिए Master Admin लॉगिन आवश्यक है।');
  }
  const { articleId, article, uploadedBanner, linkEntries } = params;

  let existingData: CmsPost | null = null;
  try {
    const existingSnap = await getDoc(doc(db, 'posts', articleId));
    if (existingSnap.exists()) {
      existingData = existingSnap.data() as CmsPost;
    }
  } catch (readErr) {
    const msg = readErr instanceof Error ? readErr.message : String(readErr || '');
    if (!msg.toLowerCase().includes('not-found')) {
      throw readErr;
    }
  }
  if (existingData && existingData.publicationStatus === 'published') {
    throw new Error('यह लेख पहले से प्रकाशित है; इसे ऑटो-ड्राफ्ट से ओवरराइट नहीं किया जा सकता।');
  }

  const draftPayload: Partial<CmsPost> = {
    id: articleId,
    slug: slugify(article.slug || article.titleEn || article.titleHi),
    titleHi: article.titleHi,
    titleEn: article.titleEn || article.titleHi,
    excerpt: article.excerpt,
    shortSummaryHi: article.shortSummaryHi,
    shortSummaryEn: article.shortSummaryEn,
    fullContentHi: article.fullContentHi,
    fullContentEn: article.fullContentEn,
    category: article.category as CmsPost['category'],
    subcategory: article.subcategory,
    stateScope: article.stateScope,
    year: new Date().getFullYear(),
    tags: article.tags,
    seoTitle: article.seoTitle,
    seoDescription: article.seoDescription,
    focusKeywords: article.focusKeywords,
    featuredImageUrl: uploadedBanner.featuredImageUrl,
    imageAltText: article.imageAltText,
    bannerWidth: uploadedBanner.bannerWidth,
    bannerHeight: uploadedBanner.bannerHeight,
    bannerStoragePath: uploadedBanner.bannerStoragePath,
    bannerContentType: uploadedBanner.bannerContentType,
    bannerHeadlineHi: article.bannerHeadlineHi,
    author: article.author || 'Scheme 2U Editorial Team',
    organizationHi: article.organizationHi,
    organizationEn: article.organizationEn,
    advertisementNumber: article.advertisementNumber,
    totalVacancies: article.totalVacancies,
    salaryPayScale: article.salaryPayScale,
    applicationStartDate: article.applicationStartDate,
    applicationLastDate: article.applicationLastDate,
    examDate: article.examDate,
    admitCardDate: article.admitCardDate,
    resultDate: article.resultDate,
    applicationFee: article.applicationFee,
    ageLimit: article.ageLimit,
    eligibility: article.eligibility,
    requiredDocuments: article.requiredDocuments,
    selectionProcess: article.selectionProcess,
    howToApply: article.howToApply,
    importantInstructions: article.importantInstructions,
    officialApplicationUrl: article.officialApplicationUrl,
    officialWebsiteUrl: article.officialWebsiteUrl,
    officialPdfUrl: article.officialPdfUrl,
    officialSourceName: article.officialSourceName,
    officialSourceUrl: article.officialSourceUrl,
    sourceUrls: article.sourceUrls,
    faqs: article.faqs,
    sourceEvidence: article.sourceEvidence,
    aiWarnings: article.warnings,
    aiGenerated: true,
    verificationStatus: article.verificationStatus === 'needs_review' ? 'needs_review' : 'unverified',
    publicationStatus: 'draft',
    lastSourceCheckAt: article.generatedAt
  };

  const entriesToPersist: CmsImportantLinkEntry[] = Array.isArray(linkEntries)
    ? linkEntries
    : Array.isArray(article.importantLinks) && article.importantLinks.length > 0
    ? mergeAiAndManualLinks(
        [],
        article.importantLinks.map((l) => ({
          label: l.label,
          type: l.type,
          url: l.url,
          isDirectPdf: l.isDirectPdf
        }))
      )
    : buildInitialLinkEntriesFromPost(article);

  // CRITICAL FIX: When updating an existing draft/unpublished document, call updateCmsPost
  // so Firestore preserves immutable createdBy & createdAt fields (matching firestore.rules).
  // Calling setDoc/createCmsPost on an existing doc overwrites createdAt and triggers permission-denied!
  if (existingData) {
    await updateCmsPost(articleId, draftPayload, existingData);
    await syncPostLinksSubcollection(articleId, entriesToPersist);
    return {
      ...existingData,
      ...(draftPayload as CmsPost),
      id: articleId,
      createdBy: existingData.createdBy || user.uid,
      createdAt: existingData.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  }

  await createCmsPost(draftPayload);
  await syncPostLinksSubcollection(articleId, entriesToPersist);

  return {
    ...(draftPayload as CmsPost),
    id: articleId,
    createdBy: user.uid,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

/**
 * Atomic PUBLISH NOW workflow:
 * 1. Validates required content, SEO, official source URL, and banner accessibility.
 * 2. Checks duplicates (slug, normalized title, source URL) excluding this draft ID.
 * 3. Runs a Firestore transaction to atomically flip draft -> published & verified with server timestamps.
 * 4. Verifies the live public route /post/:slug responds HTTP 200.
 */
export async function publishAutoDraftNow(params: {
  articleId: string;
  article: AutoPublishGeneratedArticle;
  uploadedBanner: UploadedBannerResult;
  linkEntries?: CmsImportantLinkEntry[];
}): Promise<PublishNowResult> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('पब्लिश करने के लिए Master Admin लॉगिन आवश्यक है।');
  }

  const { articleId, article, uploadedBanner, linkEntries } = params;
  const cleanSlug = slugify(article.slug || article.titleEn || article.titleHi);

  // 1. Strict pre-publish validation
  if (!article.titleHi?.trim() && !article.titleEn?.trim()) {
    throw new Error('पब्लिश करने से पहले लेख का शीर्षक आवश्यक है।');
  }
  if (!cleanSlug || !/^[a-z0-9-]+$/.test(cleanSlug)) {
    throw new Error('अमान्य URL Slug। कृपया अंग्रेजी अक्षरों और डैश का उपयोग करें।');
  }
  if (!article.fullContentHi?.trim() || article.fullContentHi.trim().length < 120) {
    throw new Error('लेख की सामग्री बहुत छोटी या खाली है। कृपया पूर्ण लेख तैयार होने के बाद पब्लिश करें।');
  }
  if (!article.seoTitle?.trim() || !article.seoDescription?.trim()) {
    throw new Error('पब्लिश करने से पहले SEO Title और SEO Description आवश्यक हैं।');
  }
  if (!isSafeHttpUrl(article.officialSourceUrl)) {
    throw new Error('पब्लिश करने से पहले एक मान्य आधिकारिक स्रोत URL (https://...) आवश्यक है।');
  }
  if (!isSafeHttpUrl(uploadedBanner.featuredImageUrl)) {
    throw new Error('मान्य बैनर Image URL उपलब्ध नहीं है। कृपया HTTPS URL या Local Asset चुनें।');
  }

  // Centralized validation guard (prevents stale/wrong-topic banner or critical errors from bypassing UI)
  const serverSafeCheck = validateArticleBeforePublish(
    buildValidationInputFromArticle({
      articleId,
      bannerUrl: uploadedBanner.featuredImageUrl,
      bannerHeadlineHi: article.bannerHeadlineHi,
      bannerWidth: uploadedBanner.bannerWidth,
      bannerHeight: uploadedBanner.bannerHeight,
      presenterPhotoUrl: ORIGINAL_PRESENTER_ASSET_PATH,
      article
    })
  );
  if (!serverSafeCheck.canPublish) {
    const first = serverSafeCheck.criticalErrors[0];
    throw new Error(
      `पब्लिश रोका गया (${first?.fieldName || 'validation'}): ${serverSafeCheck.criticalErrors
        .map((e) => e.detailHi)
        .join(' | ')}`
    );
  }

  // 2. Re-verify banner image accessibility
  const imgCheck = await verifyImageUrlAccessible(uploadedBanner.featuredImageUrl);
  if (!imgCheck.accessible) {
    throw new Error(
      `बैनर इमेज URL सार्वजनिक रूप से उपलब्ध नहीं है (${imgCheck.error || 'access failed'})। पब्लिश रोका गया।`
    );
  }

  // 3. Duplicate guard across existing Firestore articles (excluding this draft)
  const dup = await checkDuplicateInFirestore(
    {
      id: articleId,
      slug: cleanSlug,
      titleHi: article.titleHi,
      titleEn: article.titleEn,
      sourceUrls: article.sourceUrls,
      officialSourceUrl: article.officialSourceUrl
    },
    articleId
  );
  if (dup.isDuplicate) {
    throw new Error(
      `डुप्लिकेट लेख मिला — पब्लिश रोका गया: ${dup.message || ''} (${dup.matchedPost?.url || ''})`
    );
  }

  // 4. Atomic Firestore transaction
  const publishedIso = new Date().toISOString();
  const todayStr = publishedIso.split('T')[0];
  const postRef = doc(db, 'posts', articleId);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(postRef);
    if (!snap.exists()) {
      throw new Error('ड्राफ्ट दस्तावेज़ Firestore में नहीं मिला। कृपया पहले ड्राफ्ट सेव करें।');
    }
    const current = snap.data() as CmsPost;
    if (current.publicationStatus === 'published') {
      return;
    }

    const cleanOptionalHttpUrl = (val?: string | null): string => {
      const t = (val || '').trim();
      if (!t || !isSafeHttpUrl(t) || t.length > 1000 || /\s/.test(t)) return '';
      return t;
    };

    const safeBannerW =
      typeof uploadedBanner.bannerWidth === 'number' && uploadedBanner.bannerWidth > 0 && uploadedBanner.bannerWidth <= 4096
        ? Math.floor(uploadedBanner.bannerWidth)
        : 1280;
    const safeBannerH =
      typeof uploadedBanner.bannerHeight === 'number' && uploadedBanner.bannerHeight > 0 && uploadedBanner.bannerHeight <= 4096
        ? Math.floor(uploadedBanner.bannerHeight)
        : 720;

    tx.update(postRef, {
      slug: cleanSlug,
      titleHi: (article.titleHi || '').trim().slice(0, 300),
      titleEn: (article.titleEn || article.titleHi || '').trim().slice(0, 240),
      excerpt: (article.excerpt || '').trim().slice(0, 800),
      shortSummaryHi: (article.shortSummaryHi || '').trim().slice(0, 1200),
      shortSummaryEn: (article.shortSummaryEn || '').trim().slice(0, 1000),
      fullContentHi: (article.fullContentHi || '').trim().slice(0, 60000),
      fullContentEn: (article.fullContentEn || '').trim().slice(0, 60000),
      category: (article.category || 'jobs').trim().slice(0, 60),
      subcategory: (article.subcategory || '').trim().slice(0, 80),
      stateScope: article.stateScope || 'Bihar',
      tags: Array.isArray(article.tags)
        ? article.tags.map((t) => String(t || '').trim().slice(0, 40)).filter(Boolean).slice(0, 20)
        : [],
      seoTitle: (article.seoTitle || '').trim().slice(0, 200),
      seoDescription: (article.seoDescription || '').trim().slice(0, 400),
      focusKeywords: (article.focusKeywords || '').trim().slice(0, 500),
      featuredImageUrl: cleanOptionalHttpUrl(uploadedBanner.featuredImageUrl),
      imageAltText: (article.imageAltText || '').trim().slice(0, 240),
      bannerWidth: safeBannerW,
      bannerHeight: safeBannerH,
      bannerStoragePath: (uploadedBanner.bannerStoragePath || '').trim().slice(0, 300),
      bannerContentType: (uploadedBanner.bannerContentType || '').trim().slice(0, 60),
      bannerHeadlineHi: (article.bannerHeadlineHi || '').trim().slice(0, 200),
      author: (article.author || 'Scheme 2U Editorial Team').trim().slice(0, 160),
      organizationHi: (article.organizationHi || '').trim().slice(0, 300),
      organizationEn: (article.organizationEn || '').trim().slice(0, 240),
      advertisementNumber: (article.advertisementNumber || '').trim().slice(0, 120),
      totalVacancies: (article.totalVacancies || '').trim().slice(0, 120),
      salaryPayScale: (article.salaryPayScale || '').trim().slice(0, 200),
      applicationStartDate: (article.applicationStartDate || '').trim().slice(0, 120),
      applicationLastDate: (article.applicationLastDate || '').trim().slice(0, 120),
      examDate: (article.examDate || '').trim().slice(0, 120),
      admitCardDate: (article.admitCardDate || '').trim().slice(0, 120),
      resultDate: (article.resultDate || '').trim().slice(0, 120),
      applicationFee: (article.applicationFee || '').trim().slice(0, 2000),
      ageLimit: (article.ageLimit || '').trim().slice(0, 1000),
      eligibility: (article.eligibility || '').trim().slice(0, 8000),
      requiredDocuments: (article.requiredDocuments || '').trim().slice(0, 6000),
      selectionProcess: (article.selectionProcess || '').trim().slice(0, 4000),
      howToApply: (article.howToApply || '').trim().slice(0, 8000),
      importantInstructions: (article.importantInstructions || '').trim().slice(0, 6000),
      officialApplicationUrl: cleanOptionalHttpUrl(article.officialApplicationUrl),
      officialWebsiteUrl: cleanOptionalHttpUrl(article.officialWebsiteUrl),
      officialPdfUrl: cleanOptionalHttpUrl(article.officialPdfUrl),
      officialSourceName: (article.officialSourceName || '').trim().slice(0, 200),
      officialSourceUrl: cleanOptionalHttpUrl(article.officialSourceUrl),
      sourceUrls: Array.isArray(article.sourceUrls)
        ? article.sourceUrls.map((u) => cleanOptionalHttpUrl(u)).filter(Boolean).slice(0, 20)
        : [],
      faqs: Array.isArray(article.faqs)
        ? article.faqs
            .filter((f) => f && f.q && f.a)
            .slice(0, 12)
            .map((f) => ({
              q: String(f.q).trim().slice(0, 240),
              a: String(f.a).trim().slice(0, 600)
            }))
        : [],
      publicationStatus: 'published',
      verificationStatus: 'verified',
      lastVerifiedDate: todayStr,
      verifiedBy: user.uid,
      verifiedByEmail: (user.email || '').trim().slice(0, 254),
      publishedAt: publishedIso,
      updatedBy: user.uid,
      updatedAt: serverTimestamp()
    });
  });

  if (Array.isArray(linkEntries)) {
    await syncPostLinksSubcollection(articleId, linkEntries);
  }

  await logAdminActivity(
    'AUTO_PUBLISH_POST',
    'post',
    `One-Click Auto Published "${article.titleHi || article.titleEn}" (/post/${cleanSlug})`,
    articleId
  );

  // 5. Verify public route actually serves HTTP 200
  const headers = await getAdminAuthHeaders();
  let liveVerified = false;
  let publicHttpStatus = 0;
  try {
    const verifyResp = await fetch('/api/verify-published-url', {
      method: 'POST',
      headers,
      body: JSON.stringify({ slug: cleanSlug })
    });
    const verifyData = (await verifyResp.json().catch(() => ({}))) as {
      live?: boolean;
      statusCode?: number;
    };
    liveVerified = Boolean(verifyData.live);
    publicHttpStatus = Number(verifyData.statusCode || 0);
  } catch {
    liveVerified = false;
  }

  const relativePath = `/post/${cleanSlug}`;
  const publishedUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${relativePath}`
      : `https://scheme-2u.webscheme.workers.dev${relativePath}`;

  return {
    articleId,
    slug: cleanSlug,
    publishedUrl,
    relativePath,
    publishedAt: publishedIso,
    liveVerified,
    publicHttpStatus
  };
}

/**
 * Safely publishes an existing unpublished article from the unified Post Library.
 * Preserves all existing content, images, SEO, categories, and source links untouched.
 */
export async function publishExistingLibraryPost(post: CmsPost): Promise<{
  articleId: string;
  slug: string;
  publishedAt: string;
}> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('पब्लिश करने के लिए Master Admin लॉगिन आवश्यक है।');
  }

  const title = (post.titleHi || post.titleEn || '').trim();
  if (!title) {
    throw new Error('पब्लिश करने से पहले लेख का शीर्षक आवश्यक है।');
  }

  const body = (post.fullContentHi || post.fullContentEn || '').trim();
  if (body.length < 40) {
    throw new Error('लेख की सामग्री अधूरी है। कृपया पहले Edit खोलकर सामग्री जाँचें।');
  }

  const candidateOfficialUrl =
    (isSafeHttpUrl(post.officialSourceUrl) && post.officialSourceUrl) ||
    (isSafeHttpUrl(post.officialWebsiteUrl) && post.officialWebsiteUrl) ||
    (isSafeHttpUrl(post.officialApplicationUrl) && post.officialApplicationUrl) ||
    (Array.isArray(post.sourceUrls) ? post.sourceUrls.find((u) => isSafeHttpUrl(u)) : '') ||
    '';

  if (!candidateOfficialUrl) {
    throw new Error(
      'पब्लिश करने के लिए कम से कम एक मान्य आधिकारिक स्रोत URL (https://...) आवश्यक है। कृपया Edit खोलकर जोड़ें।'
    );
  }

  const libCheck = validateArticleBeforePublish(
    buildValidationInputFromArticle({
      articleId: post.id,
      bannerUrl: post.featuredImageUrl || ORIGINAL_PRESENTER_ASSET_PATH,
      bannerHeadlineHi: post.bannerHeadlineHi,
      bannerWidth: post.bannerWidth,
      bannerHeight: post.bannerHeight,
      presenterPhotoUrl: ORIGINAL_PRESENTER_ASSET_PATH,
      article: {
        titleHi: post.titleHi,
        titleEn: post.titleEn,
        slug: post.slug,
        category: post.category,
        bannerHeadlineHi: post.bannerHeadlineHi,
        shortSummaryHi: post.shortSummaryHi,
        fullContentHi: body,
        organizationHi: post.organizationHi,
        totalVacancies: post.totalVacancies,
        applicationStartDate: post.applicationStartDate,
        applicationLastDate: post.applicationLastDate,
        applicationFee: post.applicationFee,
        ageLimit: post.ageLimit,
        salaryPayScale: post.salaryPayScale,
        officialSourceUrl: candidateOfficialUrl,
        officialWebsiteUrl: post.officialWebsiteUrl,
        officialApplicationUrl: post.officialApplicationUrl,
        officialPdfUrl: post.officialPdfUrl,
        faqs: post.faqs
      }
    })
  );
  if (!libCheck.canPublish) {
    // Allow library publish to auto-sync stale banner headline safely if that is the only issue
    const nonBannerCritical = libCheck.criticalErrors.filter(
      (e) => e.id !== 'banner_text_matches_title'
    );
    if (nonBannerCritical.length > 0) {
      throw new Error(
        `पब्लिश रोका गया — कृपया Edit खोलकर ये समस्या सुधारें: ${nonBannerCritical
          .map((e) => e.detailHi)
          .join(' | ')}`
      );
    }
  }
  const safeLibraryBannerHeadline = libCheck.autoCorrectedBannerHeadline
    ? libCheck.autoCorrectedBannerHeadline
    : (post.bannerHeadlineHi || '').trim();

  const cleanSlug = slugify(post.slug || title);
  const publishedIso = new Date().toISOString();
  const todayStr = publishedIso.split('T')[0];
  const postRef = doc(db, 'posts', post.id);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(postRef);
    if (!snap.exists()) {
      throw new Error('यह लेख डेटाबेस में नहीं मिला।');
    }
    const current = snap.data() as CmsPost;
    if (current.publicationStatus === 'published') {
      throw new Error('यह लेख पहले से प्रकाशित है।');
    }

    tx.update(postRef, {
      officialSourceUrl: candidateOfficialUrl.trim(),
      bannerHeadlineHi: safeLibraryBannerHeadline.slice(0, 200),
      publicationStatus: 'published',
      verificationStatus: 'verified',
      lastVerifiedDate: todayStr,
      verifiedBy: user.uid,
      verifiedByEmail: (user.email || '').trim().slice(0, 254),
      publishedAt: publishedIso,
      updatedBy: user.uid,
      updatedAt: serverTimestamp()
    });
  });

  await logAdminActivity(
    'PUBLISH_LIBRARY_POST',
    'post',
    `Published "${title}" from Post Library (/post/${cleanSlug})`,
    post.id
  );

  return {
    articleId: post.id,
    slug: cleanSlug,
    publishedAt: publishedIso
  };
}

