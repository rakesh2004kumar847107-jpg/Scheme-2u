import {
  CmsPost,
  CmsVerificationStatus,
  PublicationStatus,
  SourceEvidenceItem,
  isSafeHttpUrl
} from '../types/cms';

export type SmartReviewClassification = 'verified' | 'hold' | 'incorrect' | 'unreviewed';

export const SMART_FLAG_VERIFIED = 'SMART_REVIEW_VERIFIED';
export const SMART_FLAG_HOLD = 'SMART_REVIEW_HOLD';
export const SMART_FLAG_INCORRECT = 'SMART_REVIEW_INCORRECT';
export const SMART_FLAG_HOMEPAGE_ONLY = 'SOURCE_HOMEPAGE_ONLY';
export const SMART_FLAG_MISSING_FIELDS = 'MISSING_CRITICAL_FIELDS';
export const SMART_FLAG_NEEDS_CHECKLIST = 'CHECKLIST_INCOMPLETE';

const ALL_CLASSIFICATION_FLAGS = new Set([
  SMART_FLAG_VERIFIED,
  SMART_FLAG_HOLD,
  SMART_FLAG_INCORRECT
]);

export type SourceCheckKey =
  | 'official_notification'
  | 'official_pdf'
  | 'notification_date'
  | 'vacancy_corrigendum'
  | 'benefit_amount'
  | 'eligibility_income'
  | 'application_deadlines'
  | 'active_closed_status';

export type SourceCheckState = 'confirmed' | 'not_applicable' | 'unconfirmed';

export interface SourceVerificationCheckMeta {
  key: SourceCheckKey;
  label: string;
  labelHi: string;
  description: string;
  allowNotApplicable: boolean;
}

export const SOURCE_VERIFICATION_CHECKS: SourceVerificationCheckMeta[] = [
  {
    key: 'official_notification',
    label: 'Actual Government Notification',
    labelHi: 'वास्तविक सरकारी अधिसूचना',
    description: 'Confirmed from the actual official notification/advt/circular — not just the homepage.',
    allowNotApplicable: false
  },
  {
    key: 'official_pdf',
    label: 'Official PDF or Notice',
    labelHi: 'आधिकारिक PDF या नोटिस',
    description: 'Reviewed the direct official PDF or notice document (where published).',
    allowNotApplicable: true
  },
  {
    key: 'notification_date',
    label: 'Notification Date',
    labelHi: 'अधिसूचना की तिथि',
    description: 'Confirmed exact issue/release date stated on the official notice.',
    allowNotApplicable: false
  },
  {
    key: 'vacancy_corrigendum',
    label: 'Vacancy Count & Corrigendums',
    labelHi: 'रिक्ति संख्या और शुद्धिपत्र',
    description: 'Checked total vacancies and any later corrigendum or revised notice.',
    allowNotApplicable: true
  },
  {
    key: 'benefit_amount',
    label: 'Scholarship Amount or Benefit',
    labelHi: 'छात्रवृत्ति राशि या लाभ',
    description: 'Confirmed exact benefit/scholarship/fee amount from official guidelines.',
    allowNotApplicable: true
  },
  {
    key: 'eligibility_income',
    label: 'Eligibility & Income Limits',
    labelHi: 'पात्रता एवं आय सीमा',
    description: 'Verified qualification, age limit, domicile, and family income limits.',
    allowNotApplicable: true
  },
  {
    key: 'application_deadlines',
    label: 'Application Deadlines',
    labelHi: 'आवेदन की अंतिम तिथि',
    description: 'Confirmed start date, closing date, and any official deadline extension.',
    allowNotApplicable: false
  },
  {
    key: 'active_closed_status',
    label: 'Current Active / Closed Status',
    labelHi: 'वर्तमान सक्रिय / बंद स्थिति',
    description: 'Verified whether applications/scheme window is currently Active or Closed.',
    allowNotApplicable: false
  }
];

export type SourceChecklistMap = Partial<Record<SourceCheckKey, SourceCheckState>>;

const CHECK_FIELD_PREFIX = 'smart_check:';

export interface ExistingPublishedLookup {
  ids: Set<string>;
  slugs: Set<string>;
  legacySourceIds: Set<string>;
  contentHashes: Set<string>;
  sourceTitleKeys: Set<string>;
}

export type PublicationOutcome =
  | 'publish'
  | 'remain_draft'
  | 'skip_already_published'
  | 'skip_duplicate';

export interface PublicationEvaluation {
  postId: string;
  slug: string;
  title: string;
  classification: SmartReviewClassification;
  eligible: boolean;
  outcome: PublicationOutcome;
  reasons: string[];
  missingChecks: SourceCheckKey[];
  isHomepageOnlySource: boolean;
  duplicateReason?: string;
}

export interface BulkPublishPlan {
  totalReviewed: number;
  verifiedAndReady: number;
  holdCount: number;
  incorrectCount: number;
  unreviewedCount: number;
  willPublishCount: number;
  willRemainDraftCount: number;
  skippedAlreadyPublishedCount: number;
  skippedDuplicateCount: number;
  items: PublicationEvaluation[];
  postsToPublish: CmsPost[];
}

export interface RetryVerificationItem {
  postId: string;
  title: string;
  classification: SmartReviewClassification;
  isHomepageOnlySource: boolean;
  hasValidSourceUrl: boolean;
  hasDirectPdf: boolean;
  missingCoreFields: string[];
  missingChecks: SourceCheckKey[];
  suggestedFlags: string[];
  summary: string;
}

export interface SelectivePublishResult {
  publishedIds: string[];
  keptDraftIds: string[];
  skippedAlreadyPublishedIds: string[];
  skippedDuplicateIds: string[];
  failed: { postId: string; title: string; error: string }[];
}

export function normalizeSourceTitleKey(sourceUrl?: string, title?: string): string {
  const cleanUrl = (sourceUrl || '').trim().toLowerCase().replace(/\/+$/, '');
  const cleanTitle = (title || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f]+/g, ' ')
    .trim();
  if (!cleanUrl || !cleanTitle) return '';
  return `${cleanUrl}|${cleanTitle}`;
}

/**
 * Returns true if the URL looks like a generic portal homepage rather than a direct
 * notification, circular, PDF, or advertisement page.
 */
export function isLikelyHomepageOnlyUrl(url?: string | null): boolean {
  if (!isSafeHttpUrl(url)) return false;
  try {
    const parsed = new URL((url || '').trim());
    const pathname = parsed.pathname.toLowerCase().replace(/\/+$/, '');
    const hasMeaningfulQuery = Array.from(parsed.searchParams.keys()).some(
      (k) => k.trim().length > 0 && !['utm_source', 'utm_medium', 'utm_campaign', 'lang'].includes(k.toLowerCase())
    );
    if (hasMeaningfulQuery) return false;
    if (pathname.endsWith('.pdf')) return false;
    if (
      pathname === '' ||
      pathname === '/index' ||
      pathname === '/index.html' ||
      pathname === '/index.php' ||
      pathname === '/index.aspx' ||
      pathname === '/home' ||
      pathname === '/home.aspx' ||
      pathname === '/default.aspx' ||
      pathname === '/portal'
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function hasConfirmedDirectNotificationUrl(post: CmsPost): boolean {
  if (isSafeHttpUrl(post.officialPdfUrl)) return true;
  if (isSafeHttpUrl(post.officialSourceUrl) && !isLikelyHomepageOnlyUrl(post.officialSourceUrl)) {
    return true;
  }
  return false;
}

export function mergeReviewFlags(
  existing: string[] | undefined,
  primaryFlags: string[],
  removeFlags: Set<string> = ALL_CLASSIFICATION_FLAGS
): string[] {
  const ordered: string[] = [];
  const seen = new Set<string>();

  for (const flag of primaryFlags) {
    const clean = flag.trim().slice(0, 80);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    ordered.push(clean);
  }

  if (Array.isArray(existing)) {
    for (const flag of existing) {
      const clean = (flag || '').trim().slice(0, 80);
      if (!clean || removeFlags.has(clean) || seen.has(clean)) continue;
      seen.add(clean);
      ordered.push(clean);
    }
  }

  // Strictly obey firestore.rules reviewFlags <= 12 cap with SMART_REVIEW_* flags preserved first
  return ordered.slice(0, 12);
}

export function extractChecklistFromPost(post: CmsPost): SourceChecklistMap {
  const map: SourceChecklistMap = {};
  if (!Array.isArray(post.sourceEvidence)) return map;

  for (const item of post.sourceEvidence) {
    if (!item?.field?.startsWith(CHECK_FIELD_PREFIX)) continue;
    const key = item.field.slice(CHECK_FIELD_PREFIX.length) as SourceCheckKey;
    const validKey = SOURCE_VERIFICATION_CHECKS.some((c) => c.key === key);
    if (!validKey) continue;
    if (item.value === 'confirmed' && item.status === 'verified') {
      map[key] = 'confirmed';
    } else if (item.value === 'not_applicable' && item.status === 'verified') {
      map[key] = 'not_applicable';
    } else {
      map[key] = 'unconfirmed';
    }
  }
  return map;
}

export function getMissingVerificationChecks(
  checklist: SourceChecklistMap
): SourceCheckKey[] {
  const missing: SourceCheckKey[] = [];
  for (const meta of SOURCE_VERIFICATION_CHECKS) {
    const val = checklist[meta.key];
    if (val === 'confirmed') continue;
    if (val === 'not_applicable' && meta.allowNotApplicable) continue;
    missing.push(meta.key);
  }
  return missing;
}

export function getMissingCoreFields(post: CmsPost): string[] {
  const missing: string[] = [];
  if (!(post.titleEn || '').trim() && !(post.titleHi || '').trim()) {
    missing.push('Title');
  }
  if (!(post.category || '').trim()) {
    missing.push('Category');
  }
  if (!(post.shortSummaryEn || '').trim() && !(post.shortSummaryHi || '').trim()) {
    missing.push('Short Summary');
  }
  if (!(post.officialSourceUrl || '').trim() || !isSafeHttpUrl(post.officialSourceUrl)) {
    missing.push('Valid Official Source URL (https://...)');
  }
  return missing;
}

export function classifyCmsPost(post: CmsPost): SmartReviewClassification {
  const flags = Array.isArray(post.reviewFlags) ? post.reviewFlags : [];
  // Explicit safety flags always win over stale verificationStatus values
  if (flags.includes(SMART_FLAG_INCORRECT)) return 'incorrect';
  if (flags.includes(SMART_FLAG_HOLD)) return 'hold';
  if (post.verificationStatus === 'verified') return 'verified';
  return 'unreviewed';
}

export function getSmartClassificationMeta(classification: SmartReviewClassification): {
  label: string;
  labelHi: string;
  badgeClass: string;
  description: string;
} {
  switch (classification) {
    case 'verified':
      return {
        label: 'VERIFIED',
        labelHi: 'सत्यापित',
        badgeClass: 'bg-emerald-100 text-emerald-900 border border-emerald-300',
        description: 'All mandatory facts confirmed from official notification.'
      };
    case 'hold':
      return {
        label: 'HOLD',
        labelHi: 'समीक्षा/होल्ड',
        badgeClass: 'bg-amber-100 text-amber-900 border border-amber-300',
        description: 'Missing dates, PDF, figures, or uncertain facts — kept in Draft.'
      };
    case 'incorrect':
      return {
        label: 'INCORRECT',
        labelHi: 'गलत / अमान्य',
        badgeClass: 'bg-rose-100 text-rose-900 border border-rose-300',
        description: 'Wrong, outdated, misleading, or contradictory information — blocked from publish.'
      };
    default:
      return {
        label: 'UNREVIEWED',
        labelHi: 'असमीक्षित',
        badgeClass: 'bg-slate-200 text-slate-800 border border-slate-300',
        description: 'Awaiting manual review and official source verification.'
      };
  }
}

export function buildExistingPublishedLookup(
  allPosts: CmsPost[]
): ExistingPublishedLookup {
  const lookup: ExistingPublishedLookup = {
    ids: new Set(),
    slugs: new Set(),
    legacySourceIds: new Set(),
    contentHashes: new Set(),
    sourceTitleKeys: new Set()
  };
  for (const p of allPosts) {
    if (p.publicationStatus !== 'published') continue;
    addPostToPublishedLookup(p, lookup);
  }
  return lookup;
}

function addPostToPublishedLookup(post: CmsPost, lookup: ExistingPublishedLookup): void {
  if (post.id) lookup.ids.add(post.id);
  const slug = (post.slug || '').trim().toLowerCase();
  if (slug) lookup.slugs.add(slug);
  const legacyId = (post.legacySourceId || '').trim();
  if (legacyId) lookup.legacySourceIds.add(legacyId);
  const hash = (post.contentHash || '').trim().toLowerCase();
  if (hash) lookup.contentHashes.add(hash);
  const key = normalizeSourceTitleKey(post.officialSourceUrl, post.titleEn || post.titleHi);
  if (key) lookup.sourceTitleKeys.add(key);
}

function findDuplicateMatchReason(
  post: CmsPost,
  lookup: ExistingPublishedLookup
): string | undefined {
  const slug = (post.slug || '').trim().toLowerCase();
  if (slug && lookup.slugs.has(slug)) {
    return `Duplicate slug already published: "${slug}"`;
  }
  const legacyId = (post.legacySourceId || '').trim();
  if (legacyId && lookup.legacySourceIds.has(legacyId)) {
    return `Duplicate legacySourceId already published: "${legacyId}"`;
  }
  const hash = (post.contentHash || '').trim().toLowerCase();
  if (hash && lookup.contentHashes.has(hash)) {
    return 'Duplicate contentHash matches an already published post.';
  }
  const key = normalizeSourceTitleKey(post.officialSourceUrl, post.titleEn || post.titleHi);
  if (key && lookup.sourceTitleKeys.has(key)) {
    return 'Duplicate official source URL and title match an already published post.';
  }
  return undefined;
}

export function canApproveAsVerified(
  post: CmsPost,
  checklist: SourceChecklistMap,
  overrides?: { officialSourceUrl?: string; officialPdfUrl?: string }
): { allowed: boolean; reasons: string[]; missingChecks: SourceCheckKey[]; isHomepageOnly: boolean } {
  const effectiveSourceUrl = (overrides?.officialSourceUrl ?? post.officialSourceUrl ?? '').trim();
  const effectivePdfUrl = (overrides?.officialPdfUrl ?? post.officialPdfUrl ?? '').trim();
  const reasons: string[] = [];

  if (!isSafeHttpUrl(effectiveSourceUrl)) {
    reasons.push('A valid official source URL (https://...) is required before marking VERIFIED.');
  }

  const missingCore = getMissingCoreFields({
    ...post,
    officialSourceUrl: effectiveSourceUrl
  });
  for (const field of missingCore) {
    if (!field.includes('Official Source URL')) {
      reasons.push(`Missing required field: ${field}.`);
    }
  }

  const missingChecks = getMissingVerificationChecks(checklist);
  if (missingChecks.length > 0) {
    const labels = missingChecks
      .map((k) => SOURCE_VERIFICATION_CHECKS.find((c) => c.key === k)?.label || k)
      .join(', ');
    reasons.push(`Complete all mandatory verification checks: ${labels}.`);
  }

  const isHomepageOnly =
    isSafeHttpUrl(effectiveSourceUrl) &&
    isLikelyHomepageOnlyUrl(effectiveSourceUrl) &&
    !isSafeHttpUrl(effectivePdfUrl);

  return {
    allowed: reasons.length === 0,
    reasons,
    missingChecks,
    isHomepageOnly
  };
}

export function upsertChecklistIntoEvidence(
  existing: SourceEvidenceItem[] | undefined,
  checklist: SourceChecklistMap,
  sourceUrl: string,
  note?: string,
  timestampIso = new Date().toISOString()
): SourceEvidenceItem[] {
  const retained = Array.isArray(existing)
    ? existing.filter((ev) => !ev?.field?.startsWith(CHECK_FIELD_PREFIX))
    : [];
  const manualRows = retained.filter((ev) => ev?.field?.startsWith('MANUAL_LINK_'));
  const regularRows = retained.filter((ev) => !ev?.field?.startsWith('MANUAL_LINK_'));

  const checkEntries: SourceEvidenceItem[] = SOURCE_VERIFICATION_CHECKS.map((meta) => {
    const state: SourceCheckState = checklist[meta.key] || 'unconfirmed';
    const isVerified = state === 'confirmed' || (state === 'not_applicable' && meta.allowNotApplicable);
    return {
      field: `${CHECK_FIELD_PREFIX}${meta.key}`,
      value: state,
      sourceUrl: isSafeHttpUrl(sourceUrl) ? sourceUrl.trim() : '',
      supportingText:
        state === 'confirmed'
          ? (note ? `${meta.label} confirmed — ${note}` : `${meta.label} confirmed via official source.`).slice(0, 500)
          : state === 'not_applicable'
          ? `${meta.label} marked not applicable for this notice.`.slice(0, 500)
          : `${meta.label} not yet confirmed.`,
      pageReference: '',
      extractedAt: timestampIso,
      status: isVerified ? 'verified' : 'needs_review'
    };
  });

  // Always reserve space for the 8 checklist records + manual protected links inside the 30-item Firestore limit
  const maxRegular = Math.max(0, 30 - checkEntries.length - manualRows.length);
  return [...checkEntries, ...manualRows.slice(0, 10), ...regularRows.slice(0, maxRegular)].slice(0, 30);
}

export function buildClassificationPatch(
  post: CmsPost,
  target: SmartReviewClassification,
  options: {
    actorUid: string;
    actorEmail?: string;
    note?: string;
    checklist?: SourceChecklistMap;
    officialSourceUrl?: string;
    officialPdfUrl?: string;
    nowIso?: string;
  }
): Partial<CmsPost> {
  const nowIso = options.nowIso || new Date().toISOString();
  const todayStr = nowIso.split('T')[0];
  const effectiveSourceUrl = (options.officialSourceUrl ?? post.officialSourceUrl ?? '').trim();
  const effectivePdfUrl = (options.officialPdfUrl ?? post.officialPdfUrl ?? '').trim();
  const isHomepageOnly =
    isSafeHttpUrl(effectiveSourceUrl) &&
    isLikelyHomepageOnlyUrl(effectiveSourceUrl) &&
    !isSafeHttpUrl(effectivePdfUrl);

  const removeSet = new Set([
    ...ALL_CLASSIFICATION_FLAGS,
    SMART_FLAG_HOMEPAGE_ONLY,
    SMART_FLAG_MISSING_FIELDS,
    SMART_FLAG_NEEDS_CHECKLIST
  ]);

  let verificationStatus: CmsVerificationStatus = 'unverified';
  let publicationStatus: PublicationStatus =
    post.publicationStatus === 'published' ? 'published' : 'draft';
  let primaryFlags: string[] = [];

  if (target === 'verified') {
    const checklist = options.checklist ?? extractChecklistFromPost(post);
    const gate = canApproveAsVerified(post, checklist, {
      officialSourceUrl: effectiveSourceUrl,
      officialPdfUrl: effectivePdfUrl
    });
    if (!gate.allowed) {
      throw new Error(gate.reasons[0] || 'Post cannot be marked VERIFIED until all checks pass.');
    }
    verificationStatus = 'verified';
    // Keep as Draft until the admin explicitly clicks "Publish All Verified Posts"
    publicationStatus = post.publicationStatus === 'published' ? 'published' : 'draft';
    primaryFlags = isHomepageOnly
      ? [SMART_FLAG_VERIFIED, SMART_FLAG_HOMEPAGE_ONLY]
      : [SMART_FLAG_VERIFIED];
  } else if (target === 'hold') {
    verificationStatus = 'needs_review';
    publicationStatus = post.publicationStatus === 'published' ? 'published' : 'draft';
    primaryFlags = isHomepageOnly
      ? [SMART_FLAG_HOLD, SMART_FLAG_HOMEPAGE_ONLY]
      : [SMART_FLAG_HOLD];
  } else if (target === 'incorrect') {
    verificationStatus = 'unverified';
    publicationStatus = post.publicationStatus === 'published' ? 'published' : 'draft';
    primaryFlags = [SMART_FLAG_INCORRECT];
  } else {
    verificationStatus = 'unverified';
    publicationStatus = post.publicationStatus === 'published' ? 'published' : 'draft';
    primaryFlags = isHomepageOnly ? [SMART_FLAG_HOMEPAGE_ONLY] : [];
  }

  const nextChecklist =
    target === 'verified'
      ? options.checklist ?? extractChecklistFromPost(post)
      : options.checklist;

  const sourceEvidence = nextChecklist
    ? upsertChecklistIntoEvidence(
        post.sourceEvidence,
        nextChecklist,
        effectiveSourceUrl,
        options.note,
        nowIso
      )
    : post.sourceEvidence;

  const noteSummary = options.note?.trim()
    ? `Smart Review → ${target.toUpperCase()}: ${options.note.trim()}`
    : `Smart Review → ${target.toUpperCase()}`;

  const nextHistory = [
    {
      timestamp: nowIso,
      actorEmail: (options.actorEmail || options.actorUid || 'admin').slice(0, 120),
      action: `SMART_${target.toUpperCase()}`.slice(0, 40),
      summary: noteSummary.slice(0, 240)
    },
    ...(Array.isArray(post.editHistory) ? post.editHistory : [])
  ].slice(0, 20);

  return {
    ...post,
    officialSourceUrl: effectiveSourceUrl,
    officialPdfUrl: effectivePdfUrl,
    verificationStatus,
    publicationStatus,
    reviewFlags: mergeReviewFlags(post.reviewFlags, primaryFlags, removeSet),
    sourceEvidence,
    lastVerifiedDate: target === 'verified' ? todayStr : post.lastVerifiedDate || '',
    verifiedBy: target === 'verified' ? options.actorUid : post.verifiedBy || '',
    verifiedByEmail: target === 'verified' ? options.actorEmail || '' : post.verifiedByEmail || '',
    lastSourceCheckAt: nowIso,
    editHistory: nextHistory
  };
}

export function evaluatePublicationReadiness(
  post: CmsPost,
  existingPublishedLookup?: ExistingPublishedLookup,
  checklistOverride?: SourceChecklistMap
): PublicationEvaluation {
  const title = (post.titleHi || post.titleEn || post.slug || post.id).trim();
  const classification = classifyCmsPost(post);
  const checklist = checklistOverride ?? extractChecklistFromPost(post);
  const missingChecks = getMissingVerificationChecks(checklist);
  const isHomepageOnlySource =
    isSafeHttpUrl(post.officialSourceUrl) &&
    isLikelyHomepageOnlyUrl(post.officialSourceUrl) &&
    !isSafeHttpUrl(post.officialPdfUrl);
  const reasons: string[] = [];

  // Rule 1: Existing published posts must NEVER be overwritten
  if (post.publicationStatus === 'published') {
    return {
      postId: post.id,
      slug: post.slug,
      title,
      classification,
      eligible: false,
      outcome: 'skip_already_published',
      reasons: ['Already published — protected and left unchanged.'],
      missingChecks,
      isHomepageOnlySource
    };
  }

  // Rule 2: Explicit classification locks
  if (classification === 'incorrect') {
    reasons.push('Marked INCORRECT — blocked from publishing and kept in Draft.');
  } else if (classification === 'hold') {
    reasons.push('Marked HOLD — incomplete or uncertain facts, kept in Draft.');
  } else if (classification === 'unreviewed') {
    reasons.push('Unreviewed — must be manually checked and marked VERIFIED first.');
  }

  // Rule 3: Double-check underlying verificationStatus
  if (post.verificationStatus !== 'verified') {
    reasons.push(`Verification status is "${post.verificationStatus}" (must be "verified").`);
  }

  // Rule 4: Core mandatory fields + valid https:// official source URL
  const missingCore = getMissingCoreFields(post);
  for (const field of missingCore) {
    reasons.push(`Missing required field: ${field}.`);
  }

  // Rule 5: Unresolved source change flag
  if (post.sourceChangedFlag) {
    reasons.push('Official source changed flag is active — re-verify before publishing.');
  }

  // Rule 6: Source verification checklist guard
  // A post MUST NOT pass on homepage URL alone or missing mandatory checks.
  if (classification === 'verified' && missingChecks.length > 0) {
    const labels = missingChecks
      .map((k) => SOURCE_VERIFICATION_CHECKS.find((c) => c.key === k)?.label || k)
      .join(', ');
    reasons.push(`Incomplete 8-point source verification checklist: ${labels}.`);
  } else if (isHomepageOnlySource && classification !== 'verified') {
    reasons.push(
      'Official URL appears to be a homepage only — verify actual notification details first.'
    );
  }

  // Rule 7: Duplicate check against already-published posts / earlier batch items
  if (existingPublishedLookup) {
    const dupReason = findDuplicateMatchReason(post, existingPublishedLookup);
    if (dupReason) {
      return {
        postId: post.id,
        slug: post.slug,
        title,
        classification,
        eligible: false,
        outcome: 'skip_duplicate',
        reasons: [dupReason],
        missingChecks,
        isHomepageOnlySource,
        duplicateReason: dupReason
      };
    }
  }

  const eligible = reasons.length === 0 && classification === 'verified';
  return {
    postId: post.id,
    slug: post.slug,
    title,
    classification,
    eligible,
    outcome: eligible ? 'publish' : 'remain_draft',
    reasons,
    missingChecks,
    isHomepageOnlySource
  };
}

export function buildBulkPublishPlan(
  reviewPosts: CmsPost[],
  allPublishedPosts: CmsPost[] = []
): BulkPublishPlan {
  // Combine already-published posts from full DB list + any published posts inside reviewPosts
  const seenLookup = buildExistingPublishedLookup([
    ...allPublishedPosts,
    ...reviewPosts.filter((p) => p.publicationStatus === 'published')
  ]);

  let verifiedAndReady = 0;
  let holdCount = 0;
  let incorrectCount = 0;
  let unreviewedCount = 0;
  let willPublishCount = 0;
  let willRemainDraftCount = 0;
  let skippedAlreadyPublishedCount = 0;
  let skippedDuplicateCount = 0;

  const items: PublicationEvaluation[] = [];
  const postsToPublish: CmsPost[] = [];

  for (const post of reviewPosts) {
    const evalResult = evaluatePublicationReadiness(post, seenLookup);
    items.push(evalResult);

    if (evalResult.outcome === 'skip_already_published') {
      skippedAlreadyPublishedCount += 1;
      continue;
    }

    if (evalResult.classification === 'verified') {
      if (evalResult.outcome === 'publish') {
        verifiedAndReady += 1;
        willPublishCount += 1;
        postsToPublish.push(post);
        // Add to lookup immediately so any duplicate later in the SAME batch is skipped!
        addPostToPublishedLookup(post, seenLookup);
      } else if (evalResult.outcome === 'skip_duplicate') {
        skippedDuplicateCount += 1;
        willRemainDraftCount += 1;
      } else {
        // Verified flag set, but failed a mandatory gate (e.g., incomplete checklist / missing field)
        holdCount += 1;
        willRemainDraftCount += 1;
      }
    } else if (evalResult.outcome === 'skip_duplicate') {
      skippedDuplicateCount += 1;
      willRemainDraftCount += 1;
      if (evalResult.classification === 'hold') holdCount += 1;
      else if (evalResult.classification === 'incorrect') incorrectCount += 1;
      else unreviewedCount += 1;
    } else if (evalResult.classification === 'hold') {
      holdCount += 1;
      willRemainDraftCount += 1;
    } else if (evalResult.classification === 'incorrect') {
      incorrectCount += 1;
      willRemainDraftCount += 1;
    } else {
      unreviewedCount += 1;
      willRemainDraftCount += 1;
    }
  }

  return {
    totalReviewed: reviewPosts.length,
    verifiedAndReady,
    holdCount,
    incorrectCount,
    unreviewedCount,
    willPublishCount,
    willRemainDraftCount,
    skippedAlreadyPublishedCount,
    skippedDuplicateCount,
    items,
    postsToPublish
  };
}

/**
 * Re-audits posts without ever auto-promoting HOLD, INCORRECT, or Unreviewed posts to VERIFIED.
 */
export function auditPostsForRetryVerification(posts: CmsPost[]): RetryVerificationItem[] {
  return posts.map((post) => {
    const title = (post.titleHi || post.titleEn || post.slug || post.id).trim();
    const classification = classifyCmsPost(post);
    const hasValidSourceUrl = isSafeHttpUrl(post.officialSourceUrl);
    const hasDirectPdf = isSafeHttpUrl(post.officialPdfUrl);
    const isHomepageOnlySource =
      hasValidSourceUrl && isLikelyHomepageOnlyUrl(post.officialSourceUrl) && !hasDirectPdf;
    const missingCoreFields = getMissingCoreFields(post);
    const missingChecks = getMissingVerificationChecks(extractChecklistFromPost(post));

    const flags: string[] = [];
    if (classification === 'verified') flags.push(SMART_FLAG_VERIFIED);
    else if (classification === 'hold') flags.push(SMART_FLAG_HOLD);
    else if (classification === 'incorrect') flags.push(SMART_FLAG_INCORRECT);

    if (isHomepageOnlySource) flags.push(SMART_FLAG_HOMEPAGE_ONLY);
    if (missingCoreFields.length > 0) flags.push(SMART_FLAG_MISSING_FIELDS);
    if (missingChecks.length > 0 && classification !== 'incorrect') {
      flags.push(SMART_FLAG_NEEDS_CHECKLIST);
    }

    const notes: string[] = [];
    if (!hasValidSourceUrl) notes.push('missing valid official URL');
    else if (isHomepageOnlySource) notes.push('homepage-only URL (needs direct notice/PDF or checklist proof)');
    if (missingCoreFields.length > 0) notes.push(`missing fields: ${missingCoreFields.join(', ')}`);
    if (missingChecks.length > 0) notes.push(`${missingChecks.length} of 8 checks unconfirmed`);
    if (post.sourceChangedFlag) notes.push('source changed flag active');

    const summary =
      notes.length === 0
        ? classification === 'verified'
          ? 'All automated gates passed and 8-point checklist confirmed.'
          : 'Core fields present. Complete manual review to classify as VERIFIED.'
        : `Needs attention: ${notes.join('; ')}.`;

    return {
      postId: post.id,
      title,
      classification,
      isHomepageOnlySource,
      hasValidSourceUrl,
      hasDirectPdf,
      missingCoreFields,
      missingChecks,
      suggestedFlags: mergeReviewFlags(post.reviewFlags, flags, new Set([
        ...ALL_CLASSIFICATION_FLAGS,
        SMART_FLAG_HOMEPAGE_ONLY,
        SMART_FLAG_MISSING_FIELDS,
        SMART_FLAG_NEEDS_CHECKLIST
      ])),
      summary
    };
  });
}

/**
 * Executes a validated BulkPublishPlan in chunks of <= 25 via an injected batch writer.
 * Keeps business logic 100% pure and independently unit-testable.
 */
export async function executeSelectivePublishPlan(
  plan: BulkPublishPlan,
  writeChunk: (chunk: CmsPost[], chunkIndex: number, totalChunks: number) => Promise<string[]>,
  onProgress?: (done: number, total: number) => void
): Promise<SelectivePublishResult> {
  const result: SelectivePublishResult = {
    publishedIds: [],
    keptDraftIds: plan.items
      .filter((i) => i.outcome === 'remain_draft')
      .map((i) => i.postId),
    skippedAlreadyPublishedIds: plan.items
      .filter((i) => i.outcome === 'skip_already_published')
      .map((i) => i.postId),
    skippedDuplicateIds: plan.items
      .filter((i) => i.outcome === 'skip_duplicate')
      .map((i) => i.postId),
    failed: []
  };

  // Defense-in-depth re-filter before any write occurs
  const safeQueue = plan.postsToPublish.filter((post) => {
    const cls = classifyCmsPost(post);
    return (
      post.publicationStatus !== 'published' &&
      cls === 'verified' &&
      post.verificationStatus === 'verified' &&
      isSafeHttpUrl(post.officialSourceUrl) &&
      !post.sourceChangedFlag
    );
  });

  const CHUNK_SIZE = 25;
  const totalChunks = Math.ceil(safeQueue.length / CHUNK_SIZE);
  let completed = 0;

  for (let i = 0; i < totalChunks; i++) {
    const chunk = safeQueue.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
    try {
      const writtenIds = await writeChunk(chunk, i, totalChunks);
      result.publishedIds.push(...writtenIds);
      completed += chunk.length;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Batch write failed';
      for (const post of chunk) {
        result.failed.push({
          postId: post.id,
          title: post.titleHi || post.titleEn || post.id,
          error: message
        });
      }
      completed += chunk.length;
    }
    if (onProgress) onProgress(completed, safeQueue.length);
  }

  return result;
}
