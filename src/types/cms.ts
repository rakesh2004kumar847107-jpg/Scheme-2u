import { CategoryType, PostItem } from './index';

export type PublicationStatus =
  | 'draft'
  | 'pending_verification'
  | 'verified'
  | 'published'
  | 'expired'
  | 'archived';

export type CmsVerificationStatus =
  | 'unverified'
  | 'pending_verification'
  | 'verified'
  | 'needs_review';

export type StateScope = 'Bihar' | 'Central' | 'All India' | 'State Specific';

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
  verificationStatus: CmsVerificationStatus;
  publicationStatus: PublicationStatus;
  seoTitle?: string;
  seoDescription?: string;
  focusKeywords?: string;
  tags?: string[];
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
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString().split('T')[0];
  }
  return '';
}

export function isPostDateExpired(lastDate?: string): boolean {
  if (!lastDate) return false;
  const trimmed = lastDate.trim();
  if (!trimmed) return false;
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return parsed < today.getTime();
}

export function cmsPostToPostItem(cms: CmsPost): PostItem {
  const updatedStr = formatFirestoreDate(cms.updatedAt) || formatFirestoreDate(cms.publishedAt) || new Date().toISOString().split('T')[0];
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
