import { CmsPost, SourceEvidenceItem, isSafeHttpUrl } from '../types/cms';
import {
  SMART_FLAG_HOLD,
  SMART_FLAG_INCORRECT,
  SMART_FLAG_VERIFIED,
  SourceChecklistMap,
  buildExistingPublishedLookup,
  classifyCmsPost,
  evaluatePublicationReadiness,
  mergeReviewFlags,
  normalizeSourceTitleKey,
  upsertChecklistIntoEvidence
} from './smartVerifyService';
import {
  MANUAL_LINK_FIELD_PREFIX,
  MANUAL_LINKS_LOCK_FLAG,
  hasManualLinksLock
} from '../utils/manualLinks';

export type AutoReviewEvidenceMode =
  | 'direct_official_pdf'
  | 'direct_official_page'
  | 'search_grounded_official_source'
  | 'homepage_only_no_matching_notice'
  | 'inaccessible_source'
  | 'no_official_source';

export interface AutoVerifyClaimRecord {
  claim: string;
  field: string;
  postValue: string;
  officialValue: string;
  status: 'verified' | 'corrected' | 'missing' | 'conflict' | 'incorrect';
  sourceUrl: string;
  pageReference?: string;
  supportingText: string;
}

export interface AutoVerifyCorrectionRecord {
  field: string;
  oldValue: string;
  newValue: string;
  reason: string;
  sourceUrl: string;
}

export interface AutoVerifyFetchAttemptRecord {
  url: string;
  kind: 'pdf' | 'webpage' | 'notice_index';
  ok: boolean;
  statusCode?: number;
  failureCode?: string;
  isCaptchaOrJsGate?: boolean;
  reason?: string;
  isScannedPdf?: boolean;
  pageCount?: number;
  textChars?: number;
}

export interface AutoVerifyApiResult {
  postId: string;
  checkedAt: string;
  model: string;
  aiCalled: boolean;
  groundingAttempted: boolean;
  groundingUsed: boolean;
  groundingUnavailable: boolean;
  groundingHitRateLimit: boolean;
  evidenceMode: AutoReviewEvidenceMode;
  classification: 'verified' | 'hold' | 'incorrect';
  autoPublishEligible: boolean;
  currentStatus: 'active' | 'closed' | 'unknown';
  explanation: string;
  decisionReason?: string;
  needsAction: string;
  retrievedOfficialUrls: string[];
  attemptedUrls: string[];
  fetchAttempts?: AutoVerifyFetchAttemptRecord[];
  primaryFailureCode?: string;
  noticePagesScanned?: string[];
  discoveredPdfCandidatesChecked?: number;
  fetchErrors: string[];
  claims: AutoVerifyClaimRecord[];
  corrections: AutoVerifyCorrectionRecord[];
  correctedFields: Partial<
    Pick<
      CmsPost,
      | 'titleHi'
      | 'titleEn'
      | 'shortSummaryHi'
      | 'shortSummaryEn'
      | 'fullContentHi'
      | 'advertisementNumber'
      | 'totalVacancies'
      | 'salaryPayScale'
      | 'applicationStartDate'
      | 'applicationLastDate'
      | 'examDate'
      | 'admitCardDate'
      | 'resultDate'
      | 'eligibility'
      | 'ageLimit'
      | 'applicationFee'
      | 'officialApplicationUrl'
      | 'officialPdfUrl'
      | 'officialWebsiteUrl'
      | 'officialSourceUrl'
    >
  >;
  checklist: SourceChecklistMap;
  unresolvedIssues: string[];
  warnings: string[];
}

export type AutoReviewItemOutcome =
  | 'published'
  | 'verified_draft'
  | 'hold_draft'
  | 'incorrect_draft'
  | 'skipped_duplicate'
  | 'protected_live'
  | 'failed';

export interface AutoReviewReportItem {
  postId: string;
  slug: string;
  title: string;
  processedAt: string;
  classification: 'verified' | 'hold' | 'incorrect' | 'unreviewed';
  outcome: AutoReviewItemOutcome;
  evidenceMode?: AutoReviewEvidenceMode;
  currentStatus?: 'active' | 'closed' | 'unknown';
  explanation: string;
  decisionReason?: string;
  needsAction?: string;
  sourceUrls: string[];
  fetchAttempts?: AutoVerifyFetchAttemptRecord[];
  primaryFailureCode?: string;
  noticePagesScanned?: string[];
  discoveredPdfCandidatesChecked?: number;
  corrections: AutoVerifyCorrectionRecord[];
  claimsCheckedCount: number;
  claimsEvidenceSample: {
    field: string;
    postValue?: string;
    officialValue?: string;
    status: string;
    sourceUrl: string;
    supportingText: string;
    pageReference?: string;
  }[];
  error?: string;
  aiCalled?: boolean;
}

export interface AutoReviewBatchReport {
  startedAt: string;
  finishedAt?: string;
  paused: boolean;
  pausedReason?: string;
  groundingUnavailableDetected: boolean;
  totalQueue: number;
  totalProcessed: number;
  verifiedCount: number;
  publishedCount: number;
  holdCount: number;
  incorrectCount: number;
  duplicateSkippedCount: number;
  protectedLiveCount: number;
  failedCount: number;
  items: AutoReviewReportItem[];
}

const CHECKPOINT_KEY = 'scheme2u_auto_review_checkpoint_v1';

export function loadAutoReviewCheckpoint(): AutoReviewBatchReport | null {
  try {
    const raw = window.localStorage.getItem(CHECKPOINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AutoReviewBatchReport;
    if (!parsed || !Array.isArray(parsed.items)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveAutoReviewCheckpoint(report: AutoReviewBatchReport): void {
  try {
    window.localStorage.setItem(CHECKPOINT_KEY, JSON.stringify(report));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearAutoReviewCheckpoint(): void {
  try {
    window.localStorage.removeItem(CHECKPOINT_KEY);
  } catch {
    // Ignore
  }
}

export function buildAutoReviewReportJson(report: AutoReviewBatchReport): string {
  return JSON.stringify(report, null, 2);
}

/**
 * Merges a verified/HOLD/INCORRECT AI auto-verification result onto a CmsPost
 * strictly preserving firestore.rules array/string caps and NEVER auto-publishing
 * HOLD, INCORRECT, or incomplete posts.
 */
export function buildPostPatchFromAutoVerify(
  post: CmsPost,
  result: AutoVerifyApiResult,
  options: {
    actorUid: string;
    actorEmail?: string;
    allowAutoPublish: boolean;
    isDuplicate?: boolean;
    duplicateReason?: string;
  }
): {
  patchedPost: CmsPost;
  willPublish: boolean;
} {
  const nowIso = result.checkedAt || new Date().toISOString();
  const todayStr = nowIso.split('T')[0];

  const isVerifiedCandidate =
    result.classification === 'verified' &&
    result.autoPublishEligible &&
    result.unresolvedIssues.length === 0 &&
    !options.isDuplicate &&
    post.publicationStatus !== 'published';

  const manualLocked = hasManualLinksLock(post);

  // Apply safe factual corrections ONLY for VERIFIED candidates
  const mergedFields: Partial<CmsPost> = {};
  if (isVerifiedCandidate && result.correctedFields) {
    const cf = result.correctedFields;
    const applyIfNonEmpty = <K extends keyof typeof cf>(key: K) => {
      const val = cf[key];
      if (typeof val === 'string' && val.trim()) {
        (mergedFields as Record<string, unknown>)[key] = val.trim();
      }
    };
    applyIfNonEmpty('titleHi');
    applyIfNonEmpty('titleEn');
    applyIfNonEmpty('shortSummaryHi');
    applyIfNonEmpty('shortSummaryEn');
    applyIfNonEmpty('fullContentHi');
    applyIfNonEmpty('advertisementNumber');
    applyIfNonEmpty('totalVacancies');
    applyIfNonEmpty('salaryPayScale');
    applyIfNonEmpty('applicationStartDate');
    applyIfNonEmpty('applicationLastDate');
    applyIfNonEmpty('examDate');
    applyIfNonEmpty('admitCardDate');
    applyIfNonEmpty('resultDate');
    applyIfNonEmpty('eligibility');
    applyIfNonEmpty('ageLimit');
    applyIfNonEmpty('applicationFee');
    // NEVER overwrite manually edited / locked official links during AI Auto Review
    if (!manualLocked) {
      applyIfNonEmpty('officialApplicationUrl');
      applyIfNonEmpty('officialPdfUrl');
      applyIfNonEmpty('officialWebsiteUrl');
      applyIfNonEmpty('officialSourceUrl');
    }
  }

  const effectiveSourceUrl = manualLocked
    ? post.officialSourceUrl || result.retrievedOfficialUrls[0] || ''
    : (mergedFields.officialSourceUrl as string) ||
      result.retrievedOfficialUrls[0] ||
      post.officialSourceUrl ||
      '';

  const existingManualEvidence = Array.isArray(post.sourceEvidence)
    ? post.sourceEvidence.filter((ev) => ev?.field?.startsWith(MANUAL_LINK_FIELD_PREFIX))
    : [];

  // Build claim evidence capped so 8 checklist items + manual links + claims strictly <= 30
  const maxClaims = Math.max(0, 22 - existingManualEvidence.length);
  const claimEvidence: SourceEvidenceItem[] = result.claims.slice(0, maxClaims).map((c) => ({
    field: String(c.field || c.claim || 'Claim').slice(0, 100),
    value: String(c.officialValue || c.postValue || '').slice(0, 300),
    sourceUrl: isSafeHttpUrl(c.sourceUrl) ? c.sourceUrl : '',
    supportingText: String(c.supportingText || '').slice(0, 500),
    pageReference: String(c.pageReference || '').slice(0, 40),
    extractedAt: nowIso,
    status:
      c.status === 'verified' || c.status === 'corrected'
        ? 'verified'
        : c.status === 'conflict'
        ? 'conflict'
        : c.status === 'missing'
        ? 'missing'
        : 'needs_review'
  }));

  const combinedEvidence = upsertChecklistIntoEvidence(
    [...existingManualEvidence, ...claimEvidence],
    result.checklist,
    effectiveSourceUrl,
    result.explanation.slice(0, 160),
    nowIso
  );

  // Merge AI warnings & exact action notes (capped <= 20)
  const warningNotes: string[] = [];
  if (options.isDuplicate && options.duplicateReason) {
    warningNotes.push(`Duplicate skipped: ${options.duplicateReason}`);
  }
  if (result.classification !== 'verified' && result.explanation) {
    warningNotes.push(`[AI ${result.classification.toUpperCase()}] ${result.explanation}`);
  }
  if (result.classification !== 'verified' && result.needsAction) {
    warningNotes.push(`Action needed: ${result.needsAction}`);
  }
  for (const cor of result.corrections.slice(0, 5)) {
    warningNotes.push(`Auto-corrected ${cor.field}: "${cor.oldValue}" → "${cor.newValue}"`);
  }
  for (const w of result.warnings) warningNotes.push(w);
  for (const u of result.unresolvedIssues) warningNotes.push(`Unresolved: ${u}`);
  const aiWarnings = Array.from(new Set(warningNotes))
    .map((w) => w.trim().slice(0, 240))
    .filter(Boolean)
    .slice(0, 20);

  const primaryFlag =
    result.classification === 'verified' && !options.isDuplicate
      ? SMART_FLAG_VERIFIED
      : result.classification === 'incorrect'
      ? SMART_FLAG_INCORRECT
      : SMART_FLAG_HOLD;

  const reviewFlags = mergeReviewFlags(
    post.reviewFlags,
    manualLocked ? [primaryFlag, MANUAL_LINKS_LOCK_FLAG] : [primaryFlag]
  );

  const verificationStatus: CmsPost['verificationStatus'] =
    isVerifiedCandidate
      ? 'verified'
      : result.classification === 'incorrect'
      ? 'unverified'
      : 'needs_review';

  // Build candidate post first, then double-check via existing readiness gate!
  const candidatePost: CmsPost = {
    ...post,
    ...mergedFields,
    officialSourceUrl: effectiveSourceUrl,
    verificationStatus,
    publicationStatus: post.publicationStatus === 'published' ? 'published' : 'draft',
    reviewFlags,
    sourceEvidence: combinedEvidence,
    aiWarnings,
    lastSourceCheckAt: nowIso,
    lastVerifiedDate: isVerifiedCandidate ? todayStr : post.lastVerifiedDate || '',
    verifiedBy: isVerifiedCandidate ? options.actorUid : post.verifiedBy || '',
    verifiedByEmail: isVerifiedCandidate ? options.actorEmail || '' : post.verifiedByEmail || '',
    editHistory: [
      {
        timestamp: nowIso,
        actorEmail: (options.actorEmail || 'ai-auto-review').slice(0, 120),
        action: `AI_${result.classification.toUpperCase()}`.slice(0, 40),
        summary: (
          options.isDuplicate
            ? `Skipped duplicate during AI Auto Review`
            : `${result.evidenceMode}: ${result.explanation || result.classification}`
        ).slice(0, 240)
      },
      ...(Array.isArray(post.editHistory) ? post.editHistory : [])
    ].slice(0, 20)
  };

  let willPublish = false;
  if (isVerifiedCandidate && options.allowAutoPublish) {
    const gate = evaluatePublicationReadiness(candidatePost);
    if (gate.eligible && gate.outcome === 'publish') {
      candidatePost.publicationStatus = 'published';
      willPublish = true;
    }
  }

  return {
    patchedPost: candidatePost,
    willPublish
  };
}

export interface RunAutoReviewBatchOptions {
  posts: CmsPost[];
  allPublishedPosts: CmsPost[];
  allowAutoPublish: boolean;
  actorUid: string;
  actorEmail?: string;
  existingReport?: AutoReviewBatchReport | null;
  retryFailedOnly?: boolean;
  delayBetweenAiCallsMs?: number;
  verifyOne: (
    post: CmsPost,
    ctx: { skipGrounding: boolean }
  ) => Promise<{
    success: boolean;
    result?: AutoVerifyApiResult;
    quotaExhausted?: boolean;
    error?: string;
  }>;
  persistPost: (
    patched: CmsPost,
    original: CmsPost,
    willPublish: boolean
  ) => Promise<void>;
  onLogBatchSummary?: (report: AutoReviewBatchReport) => Promise<void>;
  isPauseRequested?: () => boolean;
  onProgress?: (report: AutoReviewBatchReport, currentTitle: string) => void;
  sleep?: (ms: number) => Promise<void>;
}

function defaultSleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function recomputeCounters(report: AutoReviewBatchReport): void {
  report.totalProcessed = report.items.length;
  report.verifiedCount = report.items.filter((i) => i.classification === 'verified').length;
  report.publishedCount = report.items.filter((i) => i.outcome === 'published').length;
  report.holdCount = report.items.filter((i) => i.outcome === 'hold_draft').length;
  report.incorrectCount = report.items.filter((i) => i.outcome === 'incorrect_draft').length;
  report.duplicateSkippedCount = report.items.filter((i) => i.outcome === 'skipped_duplicate').length;
  report.protectedLiveCount = report.items.filter((i) => i.outcome === 'protected_live').length;
  report.failedCount = report.items.filter((i) => i.outcome === 'failed').length;
}

/**
 * Sequential, pause/resume-safe, duplicate-aware AI Auto Review & Selective Auto-Publish orchestrator.
 * Pure and fully unit-testable via dependency injection.
 */
export async function runAutoReviewBatch(
  opts: RunAutoReviewBatchOptions
): Promise<AutoReviewBatchReport> {
  const sleep = opts.sleep || defaultSleep;
  const delayMs = opts.delayBetweenAiCallsMs ?? 3500;
  const draftQueue = opts.posts.filter((p) => p.publicationStatus !== 'published');

  const priorItemsMap = new Map<string, AutoReviewReportItem>();
  if (opts.existingReport && Array.isArray(opts.existingReport.items)) {
    for (const item of opts.existingReport.items) {
      if (opts.retryFailedOnly && item.outcome === 'failed') continue;
      priorItemsMap.set(item.postId, item);
    }
  }

  const report: AutoReviewBatchReport = {
    startedAt: opts.existingReport?.startedAt || new Date().toISOString(),
    paused: false,
    groundingUnavailableDetected: Boolean(opts.existingReport?.groundingUnavailableDetected),
    totalQueue: draftQueue.length,
    totalProcessed: 0,
    verifiedCount: 0,
    publishedCount: 0,
    holdCount: 0,
    incorrectCount: 0,
    duplicateSkippedCount: 0,
    protectedLiveCount: 0,
    failedCount: 0,
    items: Array.from(priorItemsMap.values())
  };
  recomputeCounters(report);

  const publishedLookup = buildExistingPublishedLookup([
    ...opts.allPublishedPosts,
    ...opts.posts.filter((p) => p.publicationStatus === 'published')
  ]);

  let skipGrounding = report.groundingUnavailableDetected;

  const upsertReportItem = (item: AutoReviewReportItem) => {
    const idx = report.items.findIndex((i) => i.postId === item.postId);
    if (idx >= 0) report.items[idx] = item;
    else report.items.push(item);
    recomputeCounters(report);
  };

  for (const post of opts.posts) {
    if (opts.isPauseRequested && opts.isPauseRequested()) {
      report.paused = true;
      report.pausedReason = 'Paused by admin. Resume anytime without reprocessing completed posts.';
      break;
    }

    // Never touch already-published posts
    if (post.publicationStatus === 'published') {
      continue;
    }

    // Never reprocess an already-completed item unnecessarily
    const existing = priorItemsMap.get(post.id);
    if (existing && (!opts.retryFailedOnly || existing.outcome !== 'failed')) {
      continue;
    }

    const displayTitle = post.titleHi || post.titleEn || post.slug || post.id;
    if (opts.onProgress) opts.onProgress({ ...report, items: [...report.items] }, displayTitle);

    // Pre-check duplicate against already-published posts / earlier batch publishes
    const slugKey = (post.slug || '').trim().toLowerCase();
    const legacyKey = (post.legacySourceId || '').trim();
    const hashKey = (post.contentHash || '').trim().toLowerCase();
    const srcTitleKey = normalizeSourceTitleKey(post.officialSourceUrl, post.titleEn || post.titleHi);

    let duplicateReason: string | undefined;
    if (slugKey && publishedLookup.slugs.has(slugKey)) {
      duplicateReason = `Duplicate slug "${slugKey}" already published.`;
    } else if (legacyKey && publishedLookup.legacySourceIds.has(legacyKey)) {
      duplicateReason = `Duplicate legacySourceId "${legacyKey}" already published.`;
    } else if (hashKey && publishedLookup.contentHashes.has(hashKey)) {
      duplicateReason = 'Duplicate contentHash matches an already-published post.';
    } else if (srcTitleKey && publishedLookup.sourceTitleKeys.has(srcTitleKey)) {
      duplicateReason = 'Duplicate officialSourceUrl and title match an already-published post.';
    }

    if (duplicateReason) {
      // Save duplicate skip notice safely in Draft without calling AI (saves quota!)
      const holdFlags = mergeReviewFlags(post.reviewFlags, [SMART_FLAG_HOLD]);
      const dupPatched: CmsPost = {
        ...post,
        publicationStatus: 'draft',
        verificationStatus: 'needs_review',
        reviewFlags: holdFlags,
        aiWarnings: [`Duplicate skipped: ${duplicateReason}`, ...(post.aiWarnings || [])]
          .slice(0, 20),
        lastSourceCheckAt: new Date().toISOString()
      };
      try {
        await opts.persistPost(dupPatched, post, false);
      } catch {
        // Still record skipped duplicate cleanly in report
      }
      upsertReportItem({
        postId: post.id,
        slug: post.slug,
        title: displayTitle,
        processedAt: new Date().toISOString(),
        classification: classifyCmsPost(post) === 'incorrect' ? 'incorrect' : 'hold',
        outcome: 'skipped_duplicate',
        explanation: duplicateReason,
        needsAction: 'Review or delete duplicate draft; existing live post was left untouched.',
        sourceUrls: post.officialSourceUrl ? [post.officialSourceUrl] : [],
        corrections: [],
        claimsCheckedCount: 0,
        claimsEvidenceSample: [],
        aiCalled: false
      });
      continue;
    }

    // Call server-side live verification endpoint
    let resp;
    try {
      resp = await opts.verifyOne(post, { skipGrounding });
    } catch (err) {
      upsertReportItem({
        postId: post.id,
        slug: post.slug,
        title: displayTitle,
        processedAt: new Date().toISOString(),
        classification: classifyCmsPost(post),
        outcome: 'failed',
        explanation: err instanceof Error ? err.message : 'Network error during AI review.',
        sourceUrls: [],
        corrections: [],
        claimsCheckedCount: 0,
        claimsEvidenceSample: [],
        error: err instanceof Error ? err.message : 'Network error'
      });
      continue;
    }

    // Immediate safe pause on HTTP 429 / Quota Exhausted (never loop retrying quota!)
    if (!resp.success && resp.quotaExhausted) {
      report.paused = true;
      report.pausedReason =
        resp.error ||
        'Gemini API rate limit / quota reached (HTTP 429). Batch paused safely — resume after quota resets.';
      upsertReportItem({
        postId: post.id,
        slug: post.slug,
        title: displayTitle,
        processedAt: new Date().toISOString(),
        classification: classifyCmsPost(post),
        outcome: 'failed',
        explanation: report.pausedReason,
        sourceUrls: [],
        corrections: [],
        claimsCheckedCount: 0,
        claimsEvidenceSample: [],
        error: report.pausedReason
      });
      break;
    }

    if (!resp.success || !resp.result) {
      upsertReportItem({
        postId: post.id,
        slug: post.slug,
        title: displayTitle,
        processedAt: new Date().toISOString(),
        classification: classifyCmsPost(post),
        outcome: 'failed',
        explanation: resp.error || 'Verification endpoint returned an unexpected error.',
        sourceUrls: [],
        corrections: [],
        claimsCheckedCount: 0,
        claimsEvidenceSample: [],
        error: resp.error || 'Verification failed'
      });
      if (delayMs > 0) await sleep(Math.min(1500, delayMs));
      continue;
    }

    const result = resp.result;
    if (result.groundingHitRateLimit || result.groundingUnavailable) {
      report.groundingUnavailableDetected = true;
      if (result.groundingHitRateLimit) skipGrounding = true;
    }

    // Merge result safely onto post & check final publish readiness
    const { patchedPost, willPublish } = buildPostPatchFromAutoVerify(post, result, {
      actorUid: opts.actorUid,
      actorEmail: opts.actorEmail,
      allowAutoPublish: opts.allowAutoPublish
    });

    try {
      await opts.persistPost(patchedPost, post, willPublish);
    } catch (persistErr) {
      upsertReportItem({
        postId: post.id,
        slug: post.slug,
        title: displayTitle,
        processedAt: new Date().toISOString(),
        classification: result.classification,
        outcome: 'failed',
        evidenceMode: result.evidenceMode,
        explanation: `AI verified (${result.classification.toUpperCase()}) but Firestore save failed: ${
          persistErr instanceof Error ? persistErr.message : 'Write error'
        }`,
        sourceUrls: result.retrievedOfficialUrls,
        corrections: result.corrections,
        claimsCheckedCount: result.claims.length,
        claimsEvidenceSample: result.claims.slice(0, 6).map((c) => ({
          field: c.field,
          status: c.status,
          sourceUrl: c.sourceUrl,
          supportingText: c.supportingText,
          pageReference: c.pageReference
        })),
        error: persistErr instanceof Error ? persistErr.message : 'Firestore write failed',
        aiCalled: result.aiCalled
      });
      continue;
    }

    if (willPublish) {
      // Immediately register in published lookup so duplicates later in THIS SAME batch are skipped!
      if (patchedPost.id) publishedLookup.ids.add(patchedPost.id);
      if (patchedPost.slug) publishedLookup.slugs.add(patchedPost.slug.toLowerCase());
      if (patchedPost.legacySourceId) publishedLookup.legacySourceIds.add(patchedPost.legacySourceId);
      if (patchedPost.contentHash) publishedLookup.contentHashes.add(patchedPost.contentHash.toLowerCase());
      const k = normalizeSourceTitleKey(patchedPost.officialSourceUrl, patchedPost.titleEn || patchedPost.titleHi);
      if (k) publishedLookup.sourceTitleKeys.add(k);
    }

    const outcome: AutoReviewItemOutcome = willPublish
      ? 'published'
      : result.classification === 'verified'
      ? 'verified_draft'
      : result.classification === 'incorrect'
      ? 'incorrect_draft'
      : 'hold_draft';

    upsertReportItem({
      postId: post.id,
      slug: patchedPost.slug,
      title: patchedPost.titleHi || patchedPost.titleEn || displayTitle,
      processedAt: new Date().toISOString(),
      classification: result.classification,
      outcome,
      evidenceMode: result.evidenceMode,
      currentStatus: result.currentStatus,
      explanation: result.explanation,
      decisionReason: result.decisionReason,
      needsAction: result.needsAction,
      sourceUrls: result.retrievedOfficialUrls.length > 0
        ? result.retrievedOfficialUrls
        : result.attemptedUrls,
      fetchAttempts: result.fetchAttempts,
      primaryFailureCode: result.primaryFailureCode,
      noticePagesScanned: result.noticePagesScanned,
      discoveredPdfCandidatesChecked: result.discoveredPdfCandidatesChecked,
      corrections: result.corrections,
      claimsCheckedCount: result.claims.length,
      claimsEvidenceSample: result.claims.slice(0, 10).map((c) => ({
        field: c.field,
        postValue: c.postValue,
        officialValue: c.officialValue,
        status: c.status,
        sourceUrl: c.sourceUrl,
        supportingText: c.supportingText,
        pageReference: c.pageReference
      })),
      aiCalled: result.aiCalled
    });

    if (opts.onProgress) opts.onProgress({ ...report, items: [...report.items] }, displayTitle);

    // Respect API rate limits strictly when Gemini was actually called
    if (result.aiCalled && delayMs > 0) {
      await sleep(delayMs);
    }
  }

  if (!report.paused) {
    report.finishedAt = new Date().toISOString();
  }

  if (opts.onLogBatchSummary) {
    try {
      await opts.onLogBatchSummary(report);
    } catch {
      // Non-fatal audit log warning
    }
  }

  return report;
}
