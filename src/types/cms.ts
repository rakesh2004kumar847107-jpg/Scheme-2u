import { CategoryType, PostItem } from './index';

export type PublicationStatus =
  | 'draft'
  | 'processing'
  | 'review_required'
  | 'ready_for_approval'
  | 'pending_verification'
  | 'verified'
  | 'published'
  | 'unpublished'
  | 'rejected'
  | 'expired'
  | 'archived';

export type CmsVerificationStatus =
  | 'unverified'
  | 'pending_verification'
  | 'verified'
  | 'needs_review';

export type StateScope = 'Bihar' | 'Central' | 'All India' | 'State Specific';

export interface SourceEvidenceItem {
  field: string;
  value: string;
  sourceUrl: string;
  supportingText: string;
  pageReference?: string;
  extractedAt: string;
  status: 'unverified' | 'missing' | 'conflict' | 'needs_review' | 'verified';
}

export interface PostFaqItem {
  q: string;
  a: string;
}

export interface PostEditHistoryItem {
  timestamp: string;
  actorEmail: string;
  action: string;
  summary: string;
}

export type CmsImportantLinkOrigin = 'ai' | 'manual';

export interface CmsImportantLinkEntry {
  id: string;
  label: string;
  type: string;
  url: string;
  origin: CmsImportantLinkOrigin;
  isDirectPdf?: boolean;
  order: number;
}

export interface CmsPost {
  id: string;
  slug: string;
  titleEn: string;
  titleHi: string;
  shortSummaryEn: string;
  shortSummaryHi: string;
  fullContentEn: string;
  fullContentHi: string;
  category: CategoryType;
  subcategory?: string;
  stateScope: StateScope;
  year: number;
  featuredImageUrl?: string;
  imageAltText?: string;
  bannerWidth?: number | null;
  bannerHeight?: number | null;
  bannerStoragePath?: string;
  bannerContentType?: string;
  bannerHeadlineHi?: string;
  youtubeVideoUrl?: string;
  excerpt?: string;
  author?: string;
  sourceUrls?: string[];
  organizationEn: string;
  organizationHi: string;
  postNameEn?: string;
  postNameHi?: string;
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
  officialApplicationUrl?: string;
  officialPdfUrl?: string;
  officialWebsiteUrl?: string;
  importantInstructions?: string;
  officialSourceName?: string;
  officialSourceUrl?: string;
  lastVerifiedDate?: string;
  verifiedBy?: string;
  verifiedByEmail?: string;
  verificationStatus: CmsVerificationStatus;
  publicationStatus: PublicationStatus;
  seoTitle?: string;
  seoDescription?: string;
  focusKeywords?: string;
  tags?: string[];
  faqs?: PostFaqItem[];
  sourceEvidence?: SourceEvidenceItem[];
  aiWarnings?: string[];
  aiGenerated?: boolean;
  lastSourceCheckAt?: string;
  sourceChangedFlag?: boolean;
  sourceChangeSummary?: string;
  contentHash?: string;
  editHistory?: PostEditHistoryItem[];
  legacySourceId?: string;
  reviewFlags?: string[];
  publishedAt?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface SiteSettings {
  websiteName: string;
  tagline: string;
  logoUrl: string;
  homepageAnnouncement: string;
  youtubeUrl: string;
  telegramUrl: string;
  whatsappUrl: string;
  instagramUrl: string;
  facebookUrl: string;
  contactEmail: string;
  footerText: string;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface AdminUserProfile {
  uid: string;
  email: string;
  displayName?: string;
  role: 'master_admin';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ActivityLog {
  id: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  actorUid: string;
  actorEmail?: string;
  createdAt?: unknown;
  createdAtIso?: string;
}

export function isSafeHttpUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function extractYouTubeVideoId(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
  let id = '';
  if (host === 'youtu.be') {
    id = parsed.pathname.split('/').filter(Boolean)[0] || '';
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const segs = parsed.pathname.split('/').filter(Boolean);
    if (segs[0] === 'watch') {
      id = parsed.searchParams.get('v') || '';
    } else if (segs[0] === 'embed' || segs[0] === 'shorts' || segs[0] === 'live') {
      id = segs[1] || '';
    }
  } else {
    return null;
  }
  return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
}

export function normalizeYouTubeUrl(rawUrl?: string | null): string {
  const id = extractYouTubeVideoId(rawUrl);
  return id ? `https://www.youtube.com/watch?v=${id}` : '';
}

export function getSafeYouTubeEmbedUrl(rawUrl?: string | null): string | null {
  const id = extractYouTubeVideoId(rawUrl);
  return id ? `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1` : null;
}

export function slugify(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 140);
  return cleaned || `post-${Date.now()}`;
}

export function formatFirestoreDate(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val.split('T')[0];
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString().split('T')[0];
  }
  return '';
}

export function generateSafeLinkId(prefix = 'lnk'): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'lnk';
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 9);
  return `${safePrefix}_${ts}_${rand}`.slice(0, 100);
}

export function isPdfLinkEntry(entry: { type?: string; url?: string; isDirectPdf?: boolean }): boolean {
  if (entry.isDirectPdf) return true;
  const url = (entry.url || '').trim().toLowerCase();
  const type = (entry.type || '').trim().toLowerCase();
  if (/\.pdf(?:$|[?#])/i.test(url)) return true;
  if (/\bpdf\b|notification|guidelines|brochure|syllabus|undertaking|declaration|form\s*pdf|merit\s*list|exam\s*pattern|required\s*documents/i.test(type)) {
    return /\.pdf/i.test(url) || /\bpdf\b/i.test(type);
  }
  return false;
}

export function deriveLegacyLinkFields(entries: CmsImportantLinkEntry[]): {
  officialWebsiteUrl: string;
  officialApplicationUrl: string;
  officialPdfUrl: string;
} {
  const sorted = [...entries].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  let officialWebsiteUrl = '';
  let officialApplicationUrl = '';
  let officialPdfUrl = '';

  for (const item of sorted) {
    const cleanUrl = (item.url || '').trim();
    if (!isSafeHttpUrl(cleanUrl)) continue;
    const t = (item.type || '').toLowerCase();
    const isPdf = isPdfLinkEntry(item);
    if (!officialPdfUrl && isPdf) {
      officialPdfUrl = cleanUrl;
      continue;
    }
    if (!officialWebsiteUrl && (/official\s*website|website|मुख्य\s*पोर्टल|वेबसाइट/.test(t) || t === 'official')) {
      officialWebsiteUrl = cleanUrl;
      continue;
    }
    if (!officialApplicationUrl && (/apply|registration|आवेदन|admit\s*card|result|answer\s*key|correction/.test(t) || t === 'primary')) {
      officialApplicationUrl = cleanUrl;
    }
  }

  return { officialWebsiteUrl, officialApplicationUrl, officialPdfUrl };
}

export function buildInitialLinkEntriesFromPost(post?: {
  officialWebsiteUrl?: string;
  officialApplicationUrl?: string;
  officialPdfUrl?: string;
} | null): CmsImportantLinkEntry[] {
  if (!post) return [];
  const entries: CmsImportantLinkEntry[] = [];
  const pushIfValid = (
    rawUrl: string | undefined,
    id: string,
    label: string,
    type: string,
    isDirectPdf: boolean
  ) => {
    const url = (rawUrl || '').trim();
    if (!isSafeHttpUrl(url)) return;
    entries.push({
      id,
      label,
      type,
      url,
      origin: 'ai',
      isDirectPdf,
      order: entries.length
    });
  };

  pushIfValid(
    post.officialWebsiteUrl,
    'legacy_official_website',
    'आधिकारिक वेबसाइट (Official Website)',
    'Official Website',
    false
  );
  pushIfValid(
    post.officialApplicationUrl,
    'legacy_apply_online',
    'डायरेक्ट ऑनलाइन आवेदन (Apply Online)',
    'Direct Apply Online',
    false
  );
  pushIfValid(
    post.officialPdfUrl,
    'legacy_notification_pdf',
    'नोटिफिकेशन / गाइडलाइन्स PDF',
    'Notification PDF',
    true
  );

  return entries;
}

/**
 * Merges incoming AI-generated link entries with existing links WITHOUT ever
 * deleting or overwriting Admin manual links (`origin === 'manual'`).
 */
export function mergeAiAndManualLinks(
  existingEntries: CmsImportantLinkEntry[],
  incomingAiEntries: Array<{
    id?: string;
    label: string;
    type?: string;
    url: string;
    isDirectPdf?: boolean;
  }>
): CmsImportantLinkEntry[] {
  const manualEntries = existingEntries.filter((e) => e.origin === 'manual');
  const normKey = (raw: string): string => {
    try {
      const u = new URL(raw.trim());
      return `${u.hostname.toLowerCase().replace(/^www\./, '')}${u.pathname.replace(/\/+$/, '')}${u.search}`;
    } catch {
      return raw.trim().toLowerCase();
    }
  };
  const manualUrlKeys = new Set(manualEntries.map((e) => normKey(e.url)));
  const seenAiKeys = new Set<string>();

  const merged: CmsImportantLinkEntry[] = [];
  for (const aiItem of incomingAiEntries) {
    const url = (aiItem.url || '').trim();
    if (!isSafeHttpUrl(url)) continue;
    const key = normKey(url);
    if (!key || manualUrlKeys.has(key) || seenAiKeys.has(key)) continue;
    seenAiKeys.add(key);
    const rawType = (aiItem.type || '').trim();
    const isPdf = Boolean(aiItem.isDirectPdf || /\.pdf(?:$|[?#])/i.test(url));
    const displayType =
      rawType === 'official'
        ? 'Official Website'
        : rawType === 'apply'
        ? 'Direct Apply Online'
        : rawType === 'pdf'
        ? 'Notification PDF'
        : rawType === 'guideline'
        ? 'Guidelines PDF'
        : rawType === 'admit_card'
        ? 'Admit Card'
        : rawType === 'result'
        ? 'Result'
        : rawType === 'answer_key'
        ? 'Answer Key'
        : rawType === 'model_paper'
        ? 'Model Paper'
        : rawType === 'portal'
        ? 'Official Portal'
        : rawType || (isPdf ? 'PDF Document' : 'Important Link');

    merged.push({
      id: aiItem.id && /^[a-zA-Z0-9._-]+$/.test(aiItem.id) ? aiItem.id.slice(0, 100) : generateSafeLinkId('ai'),
      label: (aiItem.label || displayType).trim().slice(0, 240) || displayType,
      type: displayType.slice(0, 120),
      url: url.slice(0, 1000),
      origin: 'ai',
      isDirectPdf: isPdf,
      order: merged.length
    });
  }

  for (const m of manualEntries) {
    merged.push({
      ...m,
      origin: 'manual',
      order: merged.length
    });
  }

  return merged;
}

const MONTH_INDEX_MAP: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11
};

function makeStrictUtcDateMs(year: number, monthIndex: number, day: number): number | null {
  if (!Number.isInteger(year) || !Number.isInteger(monthIndex) || !Number.isInteger(day)) return null;
  if (monthIndex < 0 || monthIndex > 11 || day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, monthIndex, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== monthIndex || d.getUTCDate() !== day) {
    return null;
  }
  return d.getTime();
}

/**
 * Parses a date string identically across Chrome (V8), Firefox (SpiderMonkey),
 * Edge, and Safari (JavaScriptCore) without relying on non-standard Date.parse().
 * Returns UTC midnight timestamp in ms, or null for missing/ambiguous placeholders.
 */
export function parseStrictDateMs(raw?: string | null): number | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // ISO date or ISO datetime: YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/.exec(trimmed);
  if (isoMatch) {
    return makeStrictUtcDateMs(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  }

  // Indian standard DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    return makeStrictUtcDateMs(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1]));
  }

  // Named English month formats: "12 Jan 2026", "12th January, 2026", "12-Jan-2026"
  const dMonthY = /^(\d{1,2})(?:st|nd|rd|th)?[\s,-]+([A-Za-z]{3,9})[\s,-]+(\d{4})$/i.exec(trimmed);
  if (dMonthY) {
    const monthIndex = MONTH_INDEX_MAP[dMonthY[2].toLowerCase()];
    if (monthIndex !== undefined) {
      return makeStrictUtcDateMs(Number(dMonthY[3]), monthIndex, Number(dMonthY[1]));
    }
  }

  // Named English month formats: "January 12, 2026", "Jan 12 2026"
  const monthDY = /^([A-Za-z]{3,9})[\s,-]+(\d{1,2})(?:st|nd|rd|th)?[\s,-]+(\d{4})$/i.exec(trimmed);
  if (monthDY) {
    const monthIndex = MONTH_INDEX_MAP[monthDY[1].toLowerCase()];
    if (monthIndex !== undefined) {
      return makeStrictUtcDateMs(Number(monthDY[3]), monthIndex, Number(monthDY[2]));
    }
  }

  return null;
}

export function isPostDateExpired(lastDate?: string): boolean {
  if (!lastDate) return false;
  const parsed = parseStrictDateMs(lastDate);
  if (parsed === null) return false;
  const today = new Date();
  const todayUtcMs = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return parsed < todayUtcMs;
}

export const FACTUAL_REVERIFY_FIELDS: (keyof CmsPost)[] = [
  'titleEn',
  'titleHi',
  'totalVacancies',
  'salaryPayScale',
  'advertisementNumber',
  'applicationStartDate',
  'applicationLastDate',
  'examDate',
  'admitCardDate',
  'resultDate',
  'eligibility',
  'ageLimit',
  'applicationFee',
  'officialApplicationUrl',
  'officialPdfUrl',
  'officialWebsiteUrl',
  'officialSourceUrl'
];

export function hasFactualChanges(prev: CmsPost | null | undefined, next: Partial<CmsPost>): boolean {
  if (!prev) return false;
  return FACTUAL_REVERIFY_FIELDS.some((key) => {
    const oldVal = String(prev[key] ?? '').trim();
    const newVal = String(next[key] ?? '').trim();
    return oldVal !== newVal;
  });
}

export const PUBLICATION_STATUS_LABELS: Record<PublicationStatus, { en: string; hi: string; badge: string }> = {
  draft: { en: 'Draft', hi: 'ड्राफ्ट', badge: 'bg-slate-200 text-slate-800' },
  processing: { en: 'Processing', hi: 'प्रोसेसिंग', badge: 'bg-indigo-100 text-indigo-800' },
  review_required: { en: 'Review Required', hi: 'समीक्षा आवश्यक', badge: 'bg-amber-100 text-amber-800' },
  pending_verification: { en: 'Pending Review', hi: 'सत्यापन लंबित', badge: 'bg-amber-100 text-amber-800' },
  ready_for_approval: { en: 'Ready for Approval', hi: 'स्वीकृति हेतु तैयार', badge: 'bg-sky-100 text-sky-800' },
  verified: { en: 'Verified', hi: 'सत्यापित', badge: 'bg-blue-100 text-blue-800' },
  published: { en: 'Published', hi: 'प्रकाशित', badge: 'bg-emerald-100 text-emerald-800' },
  unpublished: { en: 'Unpublished', hi: 'अप्रकाशित', badge: 'bg-orange-100 text-orange-800' },
  rejected: { en: 'Rejected', hi: 'अस्वीकृत', badge: 'bg-rose-100 text-rose-800' },
  expired: { en: 'Expired', hi: 'समाप्त', badge: 'bg-red-100 text-red-800' },
  archived: { en: 'Archived', hi: 'संग्रहीत', badge: 'bg-slate-100 text-slate-600' }
};

export function cmsPostToPostItem(cms: CmsPost): PostItem {
  const updatedStr =
    formatFirestoreDate(cms.updatedAt) ||
    formatFirestoreDate(cms.publishedAt) ||
    new Date().toISOString().split('T')[0];
  const createdStr = formatFirestoreDate(cms.createdAt) || updatedStr;
  const lastDate = cms.applicationLastDate || undefined;
  const expired = cms.publicationStatus === 'expired' || isPostDateExpired(lastDate);

  const splitLines = (text?: string): string[] =>
    text
      ? text
          .split(/\r?\n/)
          .map((l) => l.replace(/^[-*•\d.]+\s*/, '').trim())
          .filter(Boolean)
      : [];

  const howToLines = splitLines(cms.howToApply);
  const docLines = splitLines(cms.requiredDocuments);
  const instructionLines = splitLines(cms.importantInstructions);
  const selectionLines = splitLines(cms.selectionProcess);

  const safeWebsite = isSafeHttpUrl(cms.officialWebsiteUrl)
    ? cms.officialWebsiteUrl!
    : isSafeHttpUrl(cms.officialSourceUrl)
    ? cms.officialSourceUrl!
    : '';

  return {
    id: cms.id,
    slug: cms.slug,
    year: cms.year || 2026,
    category: cms.category,
    subcategory: cms.subcategory,
    postStatus: cms.publicationStatus === 'published' ? 'published' : 'draft',
    stateScope: cms.stateScope || 'Bihar',
    organizationEn: cms.organizationEn || 'Official Department',
    organizationHi: cms.organizationHi || cms.organizationEn || 'आधिकारिक विभाग',
    postNameEn: cms.postNameEn || cms.titleEn,
    postNameHi: cms.postNameHi || cms.titleHi || cms.titleEn,
    titleEn: cms.titleEn,
    titleHi: cms.titleHi || cms.titleEn,
    shortSummaryEn: cms.shortSummaryEn || '',
    shortSummaryHi: cms.shortSummaryHi || cms.shortSummaryEn || '',
    longDescriptionEn: cms.fullContentEn || '',
    longDescriptionHi: cms.fullContentHi || cms.fullContentEn || '',
    advertisementNumber: cms.advertisementNumber,
    totalVacanciesOrAmount: cms.totalVacancies,
    salaryPayScale: cms.salaryPayScale,
    computedStatus: expired
      ? 'CLOSED'
      : cms.category === 'admit-card'
      ? 'ADMIT_CARD'
      : cms.category === 'results'
      ? 'RESULT'
      : cms.category === 'answer-key'
      ? 'ANSWER_KEY'
      : 'LIVE',
    verificationStatus:
      cms.verificationStatus === 'verified'
        ? 'OFFICIAL_VERIFIED'
        : cms.verificationStatus === 'needs_review'
        ? 'PARTIALLY_VERIFIED'
        : cms.verificationStatus === 'pending_verification'
        ? 'PENDING_VERIFICATION'
        : 'UNVERIFIED',
    isDemoData: false,
    isNew: !expired,
    lastUpdated: updatedStr,
    postedDate: cms.publishedAt ? cms.publishedAt.split('T')[0] : createdStr,
    lastVerifiedDate: cms.lastVerifiedDate || updatedStr,
    importantDates: {
      applicationStart: cms.applicationStartDate,
      applicationLastDate: cms.applicationLastDate,
      examDate: cms.examDate,
      admitCardDate: cms.admitCardDate,
      resultDate: cms.resultDate
    },
    applicationFee: cms.applicationFee
      ? {
          generalObcEws: cms.applicationFee,
          paymentMode: 'As per official notification'
        }
      : undefined,
    ageLimit: cms.ageLimit
      ? {
          ageRelaxationRule: cms.ageLimit
        }
      : undefined,
    eligibility: cms.eligibility
      ? [
          {
            postName: cms.postNameEn || cms.titleEn,
            qualification: cms.eligibility,
            eligibilityEn: cms.eligibility,
            eligibilityHi: cms.eligibility
          }
        ]
      : undefined,
    requiredDocuments: docLines.length > 0 ? { en: docLines, hi: docLines } : undefined,
    selectionProcess: selectionLines.length > 0 ? { en: selectionLines, hi: selectionLines } : undefined,
    howToApply: { en: howToLines, hi: howToLines },
    importantInstructions: instructionLines.length > 0 ? { en: instructionLines, hi: instructionLines } : undefined,
    faqs: Array.isArray(cms.faqs)
      ? cms.faqs.map((f) => ({ questionEn: f.q, questionHi: f.q, answerEn: f.a, answerHi: f.a }))
      : undefined,
    officialLinks: {
      officialWebsiteUrl: safeWebsite,
      applyOnlineUrl: isSafeHttpUrl(cms.officialApplicationUrl) ? cms.officialApplicationUrl : undefined,
      officialNotificationPdfUrl: isSafeHttpUrl(cms.officialPdfUrl) ? cms.officialPdfUrl : undefined
    },
    primarySourceName: cms.officialSourceName || cms.organizationEn || 'Official Source',
    primarySourceUrl: isSafeHttpUrl(cms.officialSourceUrl) ? cms.officialSourceUrl! : safeWebsite,
    tags: cms.tags || (cms.focusKeywords ? cms.focusKeywords.split(',').map((t) => t.trim()).filter(Boolean) : []),
    seo: {
      seoTitle: cms.seoTitle,
      metaDescription: cms.seoDescription,
      focusKeyword: cms.focusKeywords,
      slug: cms.slug
    },
    customBannerImage: isSafeHttpUrl(cms.featuredImageUrl) ? cms.featuredImageUrl : undefined,
    bannerType: isSafeHttpUrl(cms.featuredImageUrl) ? 'custom' : 'dynamic',
    publishedAt: cms.publishedAt
  };
}
