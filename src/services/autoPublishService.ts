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
  type PostFaqItem,
  type SourceEvidenceItem,
  isSafeHttpUrl,
  slugify
} from '../types/cms';
import { logAdminActivity, createCmsPost, updateCmsPost } from './firestoreService';
import {
  ORIGINAL_PRESENTER_ASSET_PATH,
  toFirestoreSafeImageUrl,
  isLocalAssetPath
} from '../utils/localAssets';
import type { BannerCompositeOutput } from '../utils/bannerCompositor';
import { hasManualLinksLock } from '../utils/manualLinks';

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
}

export type AutoSourceCoverageStatus =
  | 'Included'
  | 'Missing'
  | 'Unverified'
  | 'Source में उपलब्ध नहीं'
  | 'लागू नहीं';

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
  | 'admission'
  | 'scholarship'
  | 'recruitment'
  | 'scheme'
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
  groundingUsed: boolean;
  insufficientSource: boolean;
  insufficientReason?: string;
  generatedAt: string;
  fromCache?: boolean;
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
 * Calls server-side /api/ai/auto-generate-from-url (protected by Master Admin ID token).
 */
export async function requestAutoArticleFromUrl(params: {
  articleUrl: string;
  preferredCategory?: string;
  extraNotes?: string;
  forceRefresh?: boolean;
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
}): Promise<CmsPost> {
  if (typeof auth.authStateReady === 'function') {
    await auth.authStateReady();
  }
  const user = auth.currentUser;
  if (!user) {
    throw new Error('ड्राफ्ट सेव करने के लिए Master Admin लॉगिन आवश्यक है।');
  }
  const { articleId, article, uploadedBanner } = params;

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

  // CRITICAL FIX: When updating an existing draft/unpublished document, call updateCmsPost
  // so Firestore preserves immutable createdBy & createdAt fields (matching firestore.rules).
  // Calling setDoc/createCmsPost on an existing doc overwrites createdAt and triggers permission-denied!
  if (existingData) {
    if (hasManualLinksLock(existingData)) {
      draftPayload.officialApplicationUrl = existingData.officialApplicationUrl || '';
      draftPayload.officialWebsiteUrl = existingData.officialWebsiteUrl || '';
      draftPayload.officialPdfUrl = existingData.officialPdfUrl || '';
      draftPayload.officialSourceUrl = existingData.officialSourceUrl || draftPayload.officialSourceUrl;
      const lockedEvidence = Array.isArray(existingData.sourceEvidence)
        ? existingData.sourceEvidence.filter((ev) => ev?.field?.startsWith('MANUAL_LINK_'))
        : [];
      const newEvidence = Array.isArray(draftPayload.sourceEvidence)
        ? draftPayload.sourceEvidence.filter((ev) => !ev?.field?.startsWith('MANUAL_LINK_'))
        : [];
      draftPayload.sourceEvidence = [
        ...lockedEvidence,
        ...newEvidence.slice(0, Math.max(0, 30 - lockedEvidence.length))
      ].slice(0, 30);
      const existingFlags = Array.isArray(existingData.reviewFlags) ? existingData.reviewFlags : [];
      draftPayload.reviewFlags = existingFlags.includes('MANUAL_LINKS_LOCKED')
        ? existingFlags
        : ['MANUAL_LINKS_LOCKED', ...existingFlags].slice(0, 12);
    }
    await updateCmsPost(articleId, draftPayload, existingData);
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
}): Promise<PublishNowResult> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('पब्लिश करने के लिए Master Admin लॉगिन आवश्यक है।');
  }

  const { articleId, article, uploadedBanner } = params;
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
      applicationStartDate: (article.applicationStartDate || '').trim().slice(0, 120),
      applicationLastDate: (article.applicationLastDate || '').trim().slice(0, 120),
      examDate: (article.examDate || '').trim().slice(0, 120),
      admitCardDate: (article.admitCardDate || '').trim().slice(0, 120),
      resultDate: (article.resultDate || '').trim().slice(0, 120),
      ...(hasManualLinksLock(current)
        ? {
            officialApplicationUrl: current.officialApplicationUrl || '',
            officialWebsiteUrl: current.officialWebsiteUrl || '',
            officialPdfUrl: current.officialPdfUrl || '',
            officialSourceUrl: current.officialSourceUrl || ''
          }
        : {
            officialApplicationUrl: cleanOptionalHttpUrl(article.officialApplicationUrl),
            officialWebsiteUrl: cleanOptionalHttpUrl(article.officialWebsiteUrl),
            officialPdfUrl: cleanOptionalHttpUrl(article.officialPdfUrl),
            officialSourceUrl: cleanOptionalHttpUrl(article.officialSourceUrl)
          }),
      officialSourceName: (article.officialSourceName || '').trim().slice(0, 200),
      sourceUrls: Array.isArray(article.sourceUrls)
        ? article.sourceUrls.map((u) => cleanOptionalHttpUrl(u)).filter(Boolean).slice(0, 20)
        : [],
      faqs: Array.isArray(article.faqs) ? article.faqs.slice(0, 12) : [],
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

