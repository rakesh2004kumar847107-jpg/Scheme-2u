import { CmsPost, SourceEvidenceItem, isSafeHttpUrl } from '../types/cms';
import {
  detectLinkTopicKind,
  isLabelMismatchedForTopic,
  isThirdPartyNewsOrBlogUrl,
  validateLinkForPost,
  type LinkPostValidationDetail,
  type LinkTopicKind
} from './linkRelevance';

export const MANUAL_LINK_FIELD_PREFIX = 'MANUAL_LINK_';
export const MANUAL_LINKS_LOCK_FLAG = 'MANUAL_LINKS_LOCKED';
const MAX_MANUAL_LINKS = 10;

export type ManualLinkType =
  | 'official_website'
  | 'direct_pdf'
  | 'notification'
  | 'application_portal'
  | 'other';

export const MANUAL_LINK_TYPE_OPTIONS: {
  value: ManualLinkType;
  labelEn: string;
  labelHi: string;
}[] = [
  { value: 'official_website', labelEn: 'Official Website', labelHi: 'आधिकारिक वेबसाइट' },
  { value: 'direct_pdf', labelEn: 'Direct PDF', labelHi: 'डायरेक्ट PDF' },
  { value: 'notification', labelEn: 'Notification', labelHi: 'नोटिफिकेशन / सूचना' },
  { value: 'application_portal', labelEn: 'Application Portal', labelHi: 'आवेदन / डाउनलोड पोर्टल' },
  { value: 'other', labelEn: 'Other', labelHi: 'अन्य आधिकारिक लिंक' }
];

export interface ManagedImportantLink {
  id: string;
  label: string;
  url: string;
  linkType: ManualLinkType;
  isManual: boolean;
  protected: boolean;
}

export interface LinkValidationResult {
  valid: boolean;
  domain: string;
  isOfficialDomain: boolean;
  isDirectPdf: boolean;
  isTopicRelevant: boolean;
  isLabelMismatched: boolean;
  isThirdPartyNews: boolean;
  topicKind: LinkTopicKind;
  validationCode: LinkPostValidationDetail['code'];
  rejectionReason: string;
  errors: string[];
  warnings: string[];
}

const OFFICIAL_DOMAIN_RE = /\.(gov\.in|nic\.in|ac\.in|edu\.in|res\.in|gov)$/i;
const VALID_LINK_TYPES = new Set<ManualLinkType>([
  'official_website',
  'direct_pdf',
  'notification',
  'application_portal',
  'other'
]);

export function normalizeManualLinkType(raw?: string | null): ManualLinkType {
  const clean = (raw || '').trim().toLowerCase() as ManualLinkType;
  if (VALID_LINK_TYPES.has(clean)) return clean;
  if (clean.includes('pdf')) return 'direct_pdf';
  if (clean.includes('website') || clean.includes('official')) return 'official_website';
  if (clean.includes('notif') || clean.includes('notice') || clean.includes('guide')) return 'notification';
  if (clean.includes('apply') || clean.includes('portal') || clean.includes('app')) return 'application_portal';
  return 'other';
}

export function getManualLinkTypeLabel(type: ManualLinkType, isHindi = false): string {
  const found = MANUAL_LINK_TYPE_OPTIONS.find((o) => o.value === type);
  if (!found) return isHindi ? 'अन्य लिंक' : 'Other';
  return isHindi ? found.labelHi : found.labelEn;
}

export function mapManualLinkTypeToClassifierType(type: ManualLinkType): string {
  switch (type) {
    case 'direct_pdf':
      return 'pdf';
    case 'notification':
      return 'guideline';
    case 'official_website':
      return 'official';
    case 'application_portal':
      return 'apply';
    default:
      return 'other';
  }
}

export function normalizeUrlKeyForDedup(rawUrl?: string | null): string {
  if (!rawUrl) return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const path = parsed.pathname.replace(/\/+$/, '');
    return `${host}${path}${parsed.search}`;
  } catch {
    return trimmed.toLowerCase().replace(/\/+$/, '');
  }
}

export function hasManualLinksLock(post?: Pick<CmsPost, 'reviewFlags' | 'sourceEvidence'> | null): boolean {
  if (!post) return false;
  if (Array.isArray(post.reviewFlags) && post.reviewFlags.includes(MANUAL_LINKS_LOCK_FLAG)) {
    return true;
  }
  if (Array.isArray(post.sourceEvidence)) {
    return post.sourceEvidence.some((ev) => ev?.field?.startsWith(MANUAL_LINK_FIELD_PREFIX));
  }
  return false;
}

export function extractManagedLinksFromPost(
  post?: Partial<CmsPost> | null,
  defaults?: {
    officialWebsiteLabel?: string;
    officialApplicationLabel?: string;
    officialPdfLabel?: string;
  }
): { links: ManagedImportantLink[]; isLocked: boolean } {
  if (!post) return { links: [], isLocked: false };
  const isLocked =
    (Array.isArray(post.reviewFlags) && post.reviewFlags.includes(MANUAL_LINKS_LOCK_FLAG)) ||
    (Array.isArray(post.sourceEvidence) &&
      post.sourceEvidence.some((ev) => ev?.field?.startsWith(MANUAL_LINK_FIELD_PREFIX)));

  const manualEntries: ManagedImportantLink[] = [];
  const seenKeys = new Set<string>();

  if (Array.isArray(post.sourceEvidence)) {
    const sorted = post.sourceEvidence
      .filter((ev) => ev?.field?.startsWith(MANUAL_LINK_FIELD_PREFIX))
      .sort((a, b) => {
        const na = Number.parseInt(a.field.slice(MANUAL_LINK_FIELD_PREFIX.length), 10);
        const nb = Number.parseInt(b.field.slice(MANUAL_LINK_FIELD_PREFIX.length), 10);
        return (Number.isFinite(na) ? na : 999) - (Number.isFinite(nb) ? nb : 999);
      });

    for (let i = 0; i < sorted.length; i++) {
      const ev = sorted[i];
      const url = (ev.sourceUrl || '').trim();
      if (!isSafeHttpUrl(url)) continue;
      const key = normalizeUrlKeyForDedup(url);
      if (!key || seenKeys.has(key)) continue;
      seenKeys.add(key);
      manualEntries.push({
        id: `ml-${i + 1}-${key.slice(0, 16).replace(/[^a-z0-9]/g, '')}`,
        label: (ev.value || '').trim() || getManualLinkTypeLabel(normalizeManualLinkType(ev.pageReference)),
        url,
        linkType: normalizeManualLinkType(ev.pageReference),
        isManual: true,
        protected: true
      });
    }
  }

  // If the admin locked Important Links explicitly (including deleting all links),
  // trust manual entries only and do NOT resurrect deleted legacy fields.
  if (isLocked && manualEntries.length === 0) {
    // However, if locked flag was somehow set without any MANUAL_LINK_* rows
    // and top-level fields were manually populated, include them as protected.
    const topLevelUrls = [
      { url: post.officialPdfUrl, type: 'direct_pdf' as ManualLinkType, label: defaults?.officialPdfLabel || 'Official Notification PDF' },
      { url: post.officialApplicationUrl, type: 'application_portal' as ManualLinkType, label: defaults?.officialApplicationLabel || 'Official Portal Link' },
      { url: post.officialWebsiteUrl, type: 'official_website' as ManualLinkType, label: defaults?.officialWebsiteLabel || 'Official Website' }
    ];
    for (let i = 0; i < topLevelUrls.length; i++) {
      const item = topLevelUrls[i];
      if (!isSafeHttpUrl(item.url)) continue;
      const key = normalizeUrlKeyForDedup(item.url);
      if (!key || seenKeys.has(key)) continue;
      seenKeys.add(key);
      manualEntries.push({
        id: `locked-${i + 1}`,
        label: item.label,
        url: item.url!.trim(),
        linkType: item.type,
        isManual: true,
        protected: true
      });
    }
    return { links: manualEntries, isLocked: true };
  }

  // Include any legacy/AI top-level URLs not yet captured in manual entries
  const fallbackCandidates: { url?: string; linkType: ManualLinkType; label: string }[] = [
    {
      url: post.officialPdfUrl,
      linkType: 'direct_pdf',
      label: defaults?.officialPdfLabel || 'Official Notification PDF'
    },
    {
      url: post.officialApplicationUrl,
      linkType: 'application_portal',
      label: defaults?.officialApplicationLabel || 'Official Application / Portal Link'
    },
    {
      url: post.officialWebsiteUrl,
      linkType: 'official_website',
      label: defaults?.officialWebsiteLabel || 'Official Website'
    }
  ];

  const merged = [...manualEntries];
  for (let i = 0; i < fallbackCandidates.length; i++) {
    const c = fallbackCandidates[i];
    if (!isSafeHttpUrl(c.url)) continue;
    const key = normalizeUrlKeyForDedup(c.url);
    if (!key || seenKeys.has(key)) continue;
    seenKeys.add(key);
    if (!isLocked) {
      merged.push({
        id: `auto-${i + 1}-${key.slice(0, 16).replace(/[^a-z0-9]/g, '')}`,
        label: c.label,
        url: c.url!.trim(),
        linkType: c.linkType,
        isManual: false,
        protected: false
      });
    }
  }

  return { links: merged, isLocked };
}

/**
 * Persists managed links into existing Firestore CmsPost fields without modifying
 * firestore.rules or adding any new top-level schema field:
 * - Primary URLs sync into officialWebsiteUrl / officialApplicationUrl / officialPdfUrl
 * - Custom Label, Link Type & manual/protected status sync into sourceEvidence (MANUAL_LINK_*)
 * - Lock state syncs into reviewFlags (MANUAL_LINKS_LOCKED)
 */
export function syncManagedLinksToPostFields(params: {
  links: ManagedImportantLink[];
  lockManual: boolean;
  existingEvidence?: SourceEvidenceItem[];
  existingReviewFlags?: string[];
  nowIso?: string;
}): {
  officialWebsiteUrl: string;
  officialApplicationUrl: string;
  officialPdfUrl: string;
  sourceEvidence: SourceEvidenceItem[];
  reviewFlags: string[];
} {
  const nowIso = params.nowIso || new Date().toISOString();
  const deduped: ManagedImportantLink[] = [];
  const seen = new Set<string>();

  for (const link of params.links) {
    const url = (link.url || '').trim();
    if (!isSafeHttpUrl(url)) continue;
    const key = normalizeUrlKeyForDedup(url);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    deduped.push({
      ...link,
      url,
      label: (link.label || '').trim() || getManualLinkTypeLabel(link.linkType)
    });
    if (deduped.length >= MAX_MANUAL_LINKS) break;
  }

  const officialWebsiteUrl =
    deduped.find((l) => l.linkType === 'official_website')?.url || '';
  const officialPdfUrl =
    deduped.find((l) => l.linkType === 'direct_pdf')?.url || '';
  const officialApplicationUrl =
    deduped.find((l) => l.linkType === 'application_portal')?.url ||
    deduped.find((l) => l.linkType === 'notification' && l.url !== officialWebsiteUrl && l.url !== officialPdfUrl)?.url ||
    '';

  const nonManualEvidence = Array.isArray(params.existingEvidence)
    ? params.existingEvidence.filter((ev) => !ev?.field?.startsWith(MANUAL_LINK_FIELD_PREFIX))
    : [];

  const manualEvidenceEntries: SourceEvidenceItem[] = params.lockManual
    ? deduped.map((l, idx) => ({
        field: `${MANUAL_LINK_FIELD_PREFIX}${idx + 1}`,
        value: l.label.slice(0, 300),
        sourceUrl: l.url.slice(0, 1000),
        supportingText: 'Manual protected link edited by Admin (AI will not overwrite).',
        pageReference: l.linkType,
        extractedAt: nowIso,
        status: 'verified'
      }))
    : [];

  // Preserve SMART_CHECK_* rows + manual link rows strictly inside the 30-item Firestore cap
  const checkRows = nonManualEvidence.filter((ev) => ev?.field?.startsWith('SMART_CHECK_'));
  const otherRows = nonManualEvidence.filter((ev) => !ev?.field?.startsWith('SMART_CHECK_'));
  const maxOther = Math.max(0, 30 - checkRows.length - manualEvidenceEntries.length);
  const sourceEvidence = [
    ...checkRows,
    ...manualEvidenceEntries,
    ...otherRows.slice(0, maxOther)
  ].slice(0, 30);

  const baseFlags = Array.isArray(params.existingReviewFlags)
    ? params.existingReviewFlags.filter((f) => f && f !== MANUAL_LINKS_LOCK_FLAG)
    : [];
  const reviewFlags = params.lockManual
    ? [MANUAL_LINKS_LOCK_FLAG, ...baseFlags].slice(0, 12)
    : baseFlags.slice(0, 12);

  return {
    officialWebsiteUrl,
    officialApplicationUrl,
    officialPdfUrl,
    sourceEvidence,
    reviewFlags
  };
}

/**
 * Validates a manual link URL, extracts its real domain, and checks topic relevance
 * against the post category/title/slug using actual URL destination + type + label.
 */
export function validateImportantLinkInput(
  input: { label?: string; url?: string; linkType?: ManualLinkType },
  topicContext?: {
    category?: string | null;
    subcategory?: string | null;
    title?: string | null;
    slug?: string | null;
    tags?: string[] | null;
    advertisementNumber?: string | null;
    organization?: string | null;
  }
): LinkValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const rawUrl = (input.url || '').trim();
  const rawLabel = (input.label || '').trim();
  const linkType = input.linkType || 'other';

  const topicKind = detectLinkTopicKind({
    category: topicContext?.category,
    subcategory: topicContext?.subcategory,
    title: topicContext?.title,
    slug: topicContext?.slug,
    tags: topicContext?.tags
  });

  if (!rawUrl) {
    errors.push('लिंक URL खाली नहीं हो सकता। कृपया मान्य https:// URL दर्ज करें।');
    return {
      valid: false,
      domain: '',
      isOfficialDomain: false,
      isDirectPdf: false,
      isTopicRelevant: false,
      isLabelMismatched: false,
      isThirdPartyNews: false,
      topicKind,
      validationCode: 'EMPTY_URL',
      rejectionReason: errors[0] || '',
      errors,
      warnings
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    errors.push('अमान्य URL फ़ॉर्मेट। कृपया https:// से शुरू होने वाला पूरा लिंक दर्ज करें।');
    return {
      valid: false,
      domain: '',
      isOfficialDomain: false,
      isDirectPdf: false,
      isTopicRelevant: false,
      isLabelMismatched: false,
      isThirdPartyNews: false,
      topicKind,
      validationCode: 'INVALID_URL',
      rejectionReason: errors[0] || '',
      errors,
      warnings
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    errors.push('केवल http:// या https:// लिंक स्वीकार किए जाते हैं।');
    return {
      valid: false,
      domain: parsed.hostname || '',
      isOfficialDomain: false,
      isDirectPdf: false,
      isTopicRelevant: false,
      isLabelMismatched: false,
      isThirdPartyNews: false,
      topicKind,
      validationCode: 'INVALID_URL',
      rejectionReason: errors[0] || '',
      errors,
      warnings
    };
  }

  if (rawUrl.length > 1000) {
    errors.push('URL बहुत लंबा है (अधिकतम 1000 अक्षर)।');
  }

  const domain = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const isOfficialDomain = OFFICIAL_DOMAIN_RE.test(domain);
  const isDirectPdf =
    linkType === 'direct_pdf' || /\.pdf(?:$|[?#])/i.test(rawUrl);

  if (parsed.protocol === 'http:') {
    warnings.push('यह लिंक https के बजाय असुरक्षित http पर है।');
  }
  if (!isOfficialDomain) {
    warnings.push(
      `Domain "${domain}" सरकारी (.gov.in / .nic.in / .ac.in) नहीं है। Save करने से पहले सुनिश्चित करें कि यही आधिकारिक पोर्टल है।`
    );
  }
  if (linkType === 'direct_pdf' && !/\.pdf(?:$|[?#])/i.test(parsed.pathname + parsed.search)) {
    warnings.push('आपने लिंक प्रकार "Direct PDF" चुना है, लेकिन URL में .pdf नहीं दिख रहा।');
  }

  const classifierType = mapManualLinkTypeToClassifierType(linkType);
  const isThirdPartyNews = isThirdPartyNewsOrBlogUrl(rawUrl);
  const postCheck = validateLinkForPost(
    topicKind,
    {
      url: rawUrl,
      label: rawLabel,
      type: classifierType,
      isDirectPdf,
      isOfficial: isOfficialDomain
    },
    {
      category: topicContext?.category,
      subcategory: topicContext?.subcategory,
      title: topicContext?.title,
      slug: topicContext?.slug,
      tags: topicContext?.tags,
      advertisementNumber: topicContext?.advertisementNumber,
      organization: topicContext?.organization
    }
  );
  const isTopicRelevant = postCheck.ok;

  if (!postCheck.ok) {
    warnings.push(postCheck.reason);
  }

  const isLabelMismatched = isLabelMismatchedForTopic(topicKind, rawLabel);
  if (isLabelMismatched) {
    warnings.push(
      `चेतावनी: लिंक लेबल "${rawLabel}" इस पोस्ट के विषय (${topicKind.replace(/_/g, ' ')}) के लिए गलत लग रहा है।`
    );
  }

  return {
    valid: errors.length === 0,
    domain,
    isOfficialDomain,
    isDirectPdf,
    isTopicRelevant,
    isLabelMismatched,
    isThirdPartyNews,
    topicKind,
    validationCode: postCheck.code,
    rejectionReason: postCheck.reason,
    errors,
    warnings
  };
}
