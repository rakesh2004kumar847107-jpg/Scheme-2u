import { INITIAL_POSTS } from '../data/posts';
import { PostItem } from '../types';
import { CmsPost, isSafeHttpUrl, isPostDateExpired, slugify } from '../types/cms';

export interface LegacyReviewItem {
  legacyId: string;
  post: PostItem;
  flags: string[];
  alreadyImported: boolean;
}

export function auditLegacyPosts(existingCmsPosts: CmsPost[]): LegacyReviewItem[] {
  const importedIds = new Set(existingCmsPosts.map((p) => p.legacySourceId).filter(Boolean));
  const seenSlugs = new Map<string, number>();

  for (const p of INITIAL_POSTS) {
    const key = slugify(p.slug || p.titleEn);
    seenSlugs.set(key, (seenSlugs.get(key) || 0) + 1);
  }

  return INITIAL_POSTS.map((post) => {
    const flags: string[] = [];
    const primaryUrl = post.primarySourceUrl || post.officialLinks?.officialWebsiteUrl || '';

    if (!isSafeHttpUrl(primaryUrl)) {
      flags.push('Missing Official Source URL');
    } else if (
      !primaryUrl.includes('.gov.in') &&
      !primaryUrl.includes('.nic.in') &&
      !primaryUrl.includes('.ac.in') &&
      !primaryUrl.includes('.edu.in')
    ) {
      flags.push('Non-.gov/.nic Source (Verify)');
    }

    if (post.isDemoData) {
      flags.push('Unverified Legacy Seed Data');
    }

    if (isPostDateExpired(post.importantDates?.applicationLastDate)) {
      flags.push('Deadline May Be Expired');
    }

    if (!post.importantDates?.applicationLastDate) {
      flags.push('No Deadline Listed');
    }

    const key = slugify(post.slug || post.titleEn);
    if ((seenSlugs.get(key) || 0) > 1) {
      flags.push('Possible Duplicate Slug');
    }

    return {
      legacyId: post.id,
      post,
      flags,
      alreadyImported: importedIds.has(post.id)
    };
  });
}

export function legacyPostToCmsDraft(
  item: LegacyReviewItem,
  targetStatus: 'pending_verification' | 'archived'
): Partial<CmsPost> {
  const p = item.post;
  const eligibilityText = (p.eligibility || [])
    .map((e) => `${e.postName}: ${e.qualification || e.eligibilityEn}`)
    .join('\n');

  const feeText = p.applicationFee
    ? [
        p.applicationFee.generalObcEws ? `Gen/OBC/EWS: ${p.applicationFee.generalObcEws}` : '',
        p.applicationFee.scStPwd ? `SC/ST/PwD: ${p.applicationFee.scStPwd}` : '',
        p.applicationFee.female ? `Female: ${p.applicationFee.female}` : '',
        p.applicationFee.paymentMode ? `Mode: ${p.applicationFee.paymentMode}` : ''
      ]
        .filter(Boolean)
        .join('\n')
    : '';

  const ageText = p.ageLimit
    ? [
        p.ageLimit.minAge ? `Min: ${p.ageLimit.minAge}` : '',
        p.ageLimit.maxAge ? `Max: ${p.ageLimit.maxAge}` : '',
        p.ageLimit.ageRelaxationRule || ''
      ]
        .filter(Boolean)
        .join(' | ')
    : '';

  return {
    slug: slugify(p.slug || p.titleEn),
    titleEn: p.titleEn,
    titleHi: p.titleHi || '',
    shortSummaryEn: p.shortSummaryEn || '',
    shortSummaryHi: p.shortSummaryHi || '',
    fullContentEn: p.longDescriptionEn || p.shortSummaryEn || '',
    fullContentHi: p.longDescriptionHi || p.shortSummaryHi || '',
    category: p.category,
    subcategory: p.subcategory || '',
    stateScope: p.stateScope || 'Bihar',
    year: p.year || 2026,
    organizationEn: p.organizationEn || '',
    organizationHi: p.organizationHi || '',
    postNameEn: p.postNameEn || '',
    postNameHi: p.postNameHi || '',
    advertisementNumber: p.advertisementNumber || '',
    totalVacancies: p.totalVacanciesOrAmount || '',
    salaryPayScale: p.salaryPayScale || '',
    applicationStartDate: p.importantDates?.applicationStart || '',
    applicationLastDate: p.importantDates?.applicationLastDate || '',
    examDate: p.importantDates?.examDate || '',
    admitCardDate: p.importantDates?.admitCardDate || '',
    resultDate: p.importantDates?.resultDate || '',
    eligibility: eligibilityText,
    ageLimit: ageText,
    applicationFee: feeText,
    requiredDocuments: (p.requiredDocuments?.en || []).join('\n'),
    selectionProcess: (p.selectionProcess?.en || []).join('\n'),
    howToApply: (p.howToApply?.en || []).join('\n'),
    officialApplicationUrl: isSafeHttpUrl(p.officialLinks?.applyOnlineUrl) ? p.officialLinks.applyOnlineUrl : '',
    officialPdfUrl: isSafeHttpUrl(p.officialLinks?.officialNotificationPdfUrl) ? p.officialLinks.officialNotificationPdfUrl : '',
    officialWebsiteUrl: isSafeHttpUrl(p.officialLinks?.officialWebsiteUrl) ? p.officialLinks.officialWebsiteUrl : '',
    importantInstructions: (p.importantInstructions?.en || []).join('\n'),
    officialSourceName: p.primarySourceName || '',
    officialSourceUrl: isSafeHttpUrl(p.primarySourceUrl) ? p.primarySourceUrl : '',
    lastVerifiedDate: '',
    // NEVER auto-verify legacy seed posts
    verificationStatus: 'needs_review',
    publicationStatus: targetStatus,
    seoTitle: p.seo?.seoTitle || p.titleEn,
    seoDescription: p.seo?.metaDescription || (p.shortSummaryEn || '').slice(0, 160),
    focusKeywords: (p.tags || []).slice(0, 5).join(', '),
    tags: (p.tags || []).slice(0, 15),
    legacySourceId: p.id,
    reviewFlags: item.flags
  };
}
