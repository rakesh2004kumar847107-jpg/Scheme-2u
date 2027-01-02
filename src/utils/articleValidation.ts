import { doesBannerMatchTopic, isPresenterAssetUrl, ORIGINAL_PRESENTER_ASSET_PATH } from './localAssets';
import { isSafeHttpUrl } from '../types/cms';
import { auditPublicPostForInternalLabels } from './publicContentCleaner';
import {
  computeArticleContentVersion,
  evaluateBannerTitleConsistency,
  type BannerConsistencyResult,
  type ValidationTier
} from './bannerConsistency';

export type { ValidationTier };

export interface ArticleValidationCheck {
  id:
    | 'topic_banner_match'
    | 'presenter_photo_present'
    | 'banner_text_matches_title'
    | 'title_present_and_clean'
    | 'verified_important_info'
    | 'no_competitor_branding'
    | 'scheme2u_branding_intact'
    | 'shared_template_ready'
    | 'source_coverage_complete'
    | 'hindi_language_quality'
    | 'clean_public_content';
  labelHi: string;
  labelEn: string;
  tier: ValidationTier;
  severity: 'error' | 'warning';
  passed: boolean;
  detailHi: string;
  fieldName?: string;
  fixHintHi?: string;
}

export interface ArticleValidationReport {
  canPublish: boolean;
  score: number;
  contentVersion: string;
  checks: ArticleValidationCheck[];
  /** Critical blocking errors (legacy alias kept for backward compatibility). */
  errors: ArticleValidationCheck[];
  /** Non-blocking warnings & info notes (legacy alias kept for backward compatibility). */
  warnings: ArticleValidationCheck[];
  criticalErrors: ArticleValidationCheck[];
  reviewWarnings: ArticleValidationCheck[];
  infoMessages: ArticleValidationCheck[];
  bannerConsistency: BannerConsistencyResult;
  autoCorrectedBannerHeadline?: string;
}

export interface ValidatableArticleInput {
  articleId?: string;
  bannerArticleId?: string;
  bannerContentVersion?: string;
  expectedContentVersion?: string;
  titleHi?: string;
  titleEn?: string;
  slug?: string;
  category?: string;
  bannerUrl?: string;
  bannerHeadlineHi?: string;
  bannerWidth?: number;
  bannerHeight?: number;
  presenterPhotoUrl?: string;
  shortSummaryHi?: string;
  fullContentHi?: string;
  organizationHi?: string;
  totalVacancies?: string;
  applicationStartDate?: string;
  applicationLastDate?: string;
  applicationFee?: string;
  ageLimit?: string;
  salaryPayScale?: string;
  officialSourceUrl?: string;
  officialWebsiteUrl?: string;
  officialApplicationUrl?: string;
  officialPdfUrl?: string;
  faqs?: Array<{ q: string; a: string }>;
  usesSharedTemplate?: boolean;
  sourceScanStatus?: 'COMPLETE' | 'PARTIAL' | 'FAILED';
  applicationFeeStatus?:
    | 'applicable_present'
    | 'applicable_missing'
    | 'not_applicable'
    | 'free'
    | 'not_mentioned'
    | 'unclear';
  missingCoverageLabels?: string[];
  nonBlockingMissingLabels?: string[];
  sourceConflictsCount?: number;
  ambiguousFactsCount?: number;
  missingImportantFactsCount?: number;
  hindiFlaggedCount?: number;
  hindiFactsPreserved?: boolean;
}

const COMPETITOR_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'SarkariResult', regex: /\bsarkari\s*result(\.com|\.tools)?\b/i },
  { label: 'FreeJobAlert', regex: /\bfree\s*job\s*alert(\.com)?\b/i },
  { label: 'FastJobSearchers', regex: /\bfast\s*job(\s*searchers|\.com)?\b/i },
  { label: 'BiharHelp', regex: /\bbihar\s*help(\.in)?\b/i },
  { label: 'OnlineUpdateSTM', regex: /\bonline\s*update\s*stm\b/i },
  { label: 'RojgarResult', regex: /\brojgar\s*result(\.com)?\b/i },
  { label: 'Testbook/Adda Promo', regex: /\b(use\s+code\s+[a-z0-9]{4,}|subscribe\s+our\s+youtube|join\s+our\s+whatsapp\s+group\s+at)\b/i }
];

const UNVERIFIED_GUESS_REGEX =
  /\b(tbd|tba|approx\.?|approximately|expected\s+soon|likely\s+to\s+be|estimated|guess|rumou?r)\b|लगभग\s*\d|अनुमानित|संभावित\s*\d|जल्द\s+बताया\s+जाएगा/i;

function detectCompetitorMentions(text: string): string[] {
  const hits: string[] = [];
  for (const item of COMPETITOR_PATTERNS) {
    if (item.regex.test(text)) {
      hits.push(item.label);
    }
  }
  return hits;
}

/**
 * Single centralized mapper ensuring Admin Preview, Publish Button, Editor,
 * and Auto-Publish Service feed identical normalized inputs into validation.
 */
export function buildValidationInputFromArticle(params: {
  articleId?: string;
  bannerMeta?: { articleId?: string; contentVersion?: string } | null;
  bannerUrl?: string;
  bannerHeadlineHi?: string;
  bannerWidth?: number | null;
  bannerHeight?: number | null;
  presenterPhotoUrl?: string;
  article: {
    titleHi?: string;
    titleEn?: string;
    slug?: string;
    category?: string;
    bannerHeadlineHi?: string;
    shortSummaryHi?: string;
    fullContentHi?: string;
    organizationHi?: string;
    totalVacancies?: string;
    applicationStartDate?: string;
    applicationLastDate?: string;
    applicationFee?: string;
    ageLimit?: string;
    salaryPayScale?: string;
    officialSourceUrl?: string;
    officialWebsiteUrl?: string;
    officialApplicationUrl?: string;
    officialPdfUrl?: string;
    faqs?: Array<{ q: string; a: string }>;
    sourceScanReport?: { scanStatus?: 'COMPLETE' | 'PARTIAL' | 'FAILED' };
    applicationFeeStatus?: ValidatableArticleInput['applicationFeeStatus'];
    sourceCoverageCheck?: Array<{ status?: string; isBlocking?: boolean; labelHi?: string }>;
    sourceConflicts?: Array<unknown>;
    articleCoverageReport?: { ambiguousFacts?: number; missingFacts?: number };
    hindiProofreadReport?: { flaggedIssues?: Array<unknown>; factsPreserved?: boolean };
  };
}): ValidatableArticleInput {
  const { article, bannerMeta } = params;
  const expectedContentVersion = computeArticleContentVersion({
    titleHi: article.titleHi,
    titleEn: article.titleEn,
    slug: article.slug,
    category: article.category
  });
  const coverageItems = article.sourceCoverageCheck || [];
  const missingCoverageLabels = coverageItems
    .filter((c) => c.status === 'Missing' && c.isBlocking && c.labelHi)
    .map((c) => String(c.labelHi));
  const nonBlockingMissingLabels = coverageItems
    .filter((c) => c.status === 'Missing' && !c.isBlocking && c.labelHi)
    .map((c) => String(c.labelHi));

  return {
    articleId: params.articleId,
    bannerArticleId: bannerMeta?.articleId,
    bannerContentVersion: bannerMeta?.contentVersion,
    expectedContentVersion,
    titleHi: article.titleHi,
    titleEn: article.titleEn,
    slug: article.slug,
    category: article.category,
    bannerUrl: (params.bannerUrl || '').trim() || ORIGINAL_PRESENTER_ASSET_PATH,
    bannerHeadlineHi: (params.bannerHeadlineHi ?? article.bannerHeadlineHi ?? '').trim(),
    bannerWidth: params.bannerWidth && params.bannerWidth > 0 ? params.bannerWidth : 1280,
    bannerHeight: params.bannerHeight && params.bannerHeight > 0 ? params.bannerHeight : 720,
    presenterPhotoUrl: params.presenterPhotoUrl || ORIGINAL_PRESENTER_ASSET_PATH,
    shortSummaryHi: article.shortSummaryHi,
    fullContentHi: article.fullContentHi,
    organizationHi: article.organizationHi,
    totalVacancies: article.totalVacancies,
    applicationStartDate: article.applicationStartDate,
    applicationLastDate: article.applicationLastDate,
    applicationFee: article.applicationFee,
    ageLimit: article.ageLimit,
    salaryPayScale: article.salaryPayScale,
    officialSourceUrl: article.officialSourceUrl,
    officialWebsiteUrl: article.officialWebsiteUrl,
    officialApplicationUrl: article.officialApplicationUrl,
    officialPdfUrl: article.officialPdfUrl,
    faqs: article.faqs,
    usesSharedTemplate: true,
    sourceScanStatus: article.sourceScanReport?.scanStatus,
    applicationFeeStatus: article.applicationFeeStatus,
    missingCoverageLabels,
    nonBlockingMissingLabels,
    sourceConflictsCount: article.sourceConflicts?.length || 0,
    ambiguousFactsCount: article.articleCoverageReport?.ambiguousFacts || 0,
    missingImportantFactsCount: article.articleCoverageReport?.missingFacts || 0,
    hindiFlaggedCount: article.hindiProofreadReport?.flaggedIssues?.length,
    hindiFactsPreserved: article.hindiProofreadReport?.factsPreserved
  };
}

/**
 * Centralized 3-Tier Pre-Publish Validation for Scheme 2U articles & banners.
 * - critical: blocks publish (wrong topic banner, stale/cross-post banner, competitor branding,
 *   missing title/content/official source, critical missing facts, internal label leak, broken facts).
 * - warning: review status (wording diff on same-topic banner, source date conflicts, ambiguous facts,
 *   partial scan, unverified estimates). Does NOT auto-block publish.
 * - info: never blocks (empty banner fallback, optional metadata notes, SEO tips).
 */
export function validateArticleBeforePublish(input: ValidatableArticleInput): ArticleValidationReport {
  const titleHi = (input.titleHi || '').trim();
  const titleEn = (input.titleEn || '').trim();
  const combinedTitle = `${titleHi} ${titleEn}`.trim();
  const slug = (input.slug || '').trim();
  const category = (input.category || '').trim();
  const bannerUrl = (input.bannerUrl || '').trim();
  const bannerHeadlineHi = (input.bannerHeadlineHi || '').trim();
  const body = (input.fullContentHi || '').trim();

  const contentVersion =
    input.expectedContentVersion ||
    computeArticleContentVersion({ titleHi, titleEn, slug, category });

  const checks: ArticleValidationCheck[] = [];

  // 1. Topic & Banner Image Match (STRICT: blocks mismatched static topic banners & non-16:9 ratios)
  const topicCheck = doesBannerMatchTopic(bannerUrl, combinedTitle, category, slug);
  const ratioOk =
    !input.bannerWidth ||
    !input.bannerHeight ||
    Math.abs(input.bannerWidth / input.bannerHeight - 16 / 9) < 0.08;
  checks.push({
    id: 'topic_banner_match',
    labelHi: 'लेख और बैनर का विषय मेल',
    labelEn: 'Article & Banner Topic Match',
    tier: 'critical',
    severity: 'error',
    passed: topicCheck.matches && ratioOk,
    fieldName: 'featuredImageUrl',
    fixHintHi: !topicCheck.matches
      ? 'Original Presenter Photo बैनर चुनें या इस विषय से मेल खाने वाली 16:9 इमेज लगाएँ।'
      : !ratioOk
      ? 'बैनर को 1280×720 (16:9) अनुपात में तैयार करें।'
      : undefined,
    detailHi: !topicCheck.matches
      ? topicCheck.reason || 'बैनर का विषय लेख के शीर्षक से मेल नहीं खाता।'
      : !ratioOk
      ? `बैनर अनुपात 16:9 (1280×720) नहीं है (${input.bannerWidth}×${input.bannerHeight})।`
      : topicCheck.isPresenterPhoto
      ? 'Original Presenter Photo के साथ इस लेख का सटीक टॉपिक बैनर सक्रिय है।'
      : topicCheck.matchedAssetLabel
      ? `सत्यापित टॉपिक मिलान: ${topicCheck.matchedAssetLabel}`
      : 'कस्टम HTTPS बैनर चयनित है — कृपया दृश्य रूप से विषय मिलान की पुष्टि करें।'
  });

  // 2. Original Presenter Photo Present (info/warning tier, never blocks custom verified banners)
  const presenterPath = (input.presenterPhotoUrl || ORIGINAL_PRESENTER_ASSET_PATH).trim();
  const presenterOk = isPresenterAssetUrl(presenterPath) || isPresenterAssetUrl(bannerUrl);
  checks.push({
    id: 'presenter_photo_present',
    labelHi: 'Original Presenter Photo सुरक्षित',
    labelEn: 'Original Presenter Photo Preserved',
    tier: 'info',
    severity: 'warning',
    passed: presenterOk,
    fieldName: 'presenterPhotoUrl',
    fixHintHi: presenterOk ? undefined : 'Original Presenter Photo (/images/scheme2u-founder.png) का उपयोग सुरक्षित रखें।',
    detailHi: presenterOk
      ? 'मूल प्रस्तुतकर्ता फ़ोटो (/images/scheme2u-founder.png) बिना crop/distortion के सुरक्षित है।'
      : 'कस्टम बैनर सक्रिय है — Original Presenter Photo वैकल्पिक रूप से उपलब्ध है।'
  });

  // 3. Semantic Cross-Script Banner Headline <-> Article Title Consistency
  const bannerConsistency = evaluateBannerTitleConsistency({
    titleHi,
    titleEn,
    bannerHeadlineHi,
    category,
    shortSummaryHi: input.shortSummaryHi,
    fullContentHi: body,
    salaryPayScale: input.salaryPayScale,
    totalVacancies: input.totalVacancies,
    articleId: input.articleId,
    bannerArticleId: input.bannerArticleId,
    bannerContentVersion: input.bannerContentVersion,
    expectedContentVersion: contentVersion
  });

  const bannerCheckPassed = bannerConsistency.status === 'pass';
  const bannerCheckTier: ValidationTier = bannerConsistency.tier;
  checks.push({
    id: 'banner_text_matches_title',
    labelHi: 'बैनर टेक्स्ट और शीर्षक मिलान',
    labelEn: 'Banner Text Matches Title',
    tier: bannerCheckTier,
    severity: bannerCheckTier === 'critical' ? 'error' : 'warning',
    passed: bannerCheckPassed,
    fieldName: bannerConsistency.fieldName,
    fixHintHi: bannerConsistency.fixHintHi,
    detailHi: bannerConsistency.reasonHi
  });

  // 4. Title Present & Clean
  const titleCompetitors = detectCompetitorMentions(combinedTitle);
  const titleOk = combinedTitle.length >= 6 && titleCompetitors.length === 0;
  checks.push({
    id: 'title_present_and_clean',
    labelHi: 'शीर्षक पूर्ण और साफ़',
    labelEn: 'Title Valid & Clean',
    tier: 'critical',
    severity: 'error',
    passed: titleOk,
    fieldName: 'titleHi',
    fixHintHi:
      combinedTitle.length < 6
        ? 'कम से कम 6 अक्षरों का स्पष्ट लेख शीर्षक दर्ज करें।'
        : titleCompetitors.length > 0
        ? 'शीर्षक से बाहरी वेबसाइट का नाम हटाएँ।'
        : undefined,
    detailHi:
      combinedTitle.length < 6
        ? 'लेख का शीर्षक बहुत छोटा या खाली है।'
        : titleCompetitors.length > 0
        ? `शीर्षक में बाहरी ब्रांड मिला: ${titleCompetitors.join(', ')}`
        : 'शीर्षक सही, स्पष्ट और Scheme 2U मानक के अनुरूप है।'
  });

  // 5. Verified Important Information (warnings for estimates, source conflicts, ambiguous facts — no auto-block)
  const importantFields: Array<{ name: string; value: string }> = [
    { name: 'पद/लाभ', value: input.totalVacancies || '' },
    { name: 'प्रारंभ तिथि', value: input.applicationStartDate || '' },
    { name: 'अंतिम तिथि', value: input.applicationLastDate || '' },
    { name: 'शुल्क', value: input.applicationFee || '' },
    { name: 'आयु सीमा', value: input.ageLimit || '' },
    { name: 'वेतनमान', value: input.salaryPayScale || '' }
  ];
  const flaggedFields = importantFields
    .filter((f) => f.value.trim() && UNVERIFIED_GUESS_REGEX.test(f.value))
    .map((f) => f.name);
  const conflictCount = input.sourceConflictsCount || 0;
  const ambiguousCount = input.ambiguousFactsCount || 0;
  const infoWarningParts: string[] = [];
  if (flaggedFields.length > 0) {
    infoWarningParts.push(`अनुमानित/TBD मान (${flaggedFields.join(', ')})`);
  }
  if (conflictCount > 0) {
    infoWarningParts.push(`स्रोत में ${conflictCount} विरोधाभासी तिथि/तथ्य`);
  }
  if (ambiguousCount > 0) {
    infoWarningParts.push(`${ambiguousCount} अस्पष्ट राशि/तथ्य`);
  }
  checks.push({
    id: 'verified_important_info',
    labelHi: 'Important Information समीक्षा जाँच',
    labelEn: 'Important Info & Conflicts Review',
    tier: 'warning',
    severity: 'warning',
    passed: infoWarningParts.length === 0,
    fieldName: 'importantInfo',
    fixHintHi: infoWarningParts.length > 0 ? 'आधिकारिक नोटिस से तिथियाँ व राशि एक बार देख लें (स्वतः ब्लॉक नहीं होगा)।' : undefined,
    detailHi:
      infoWarningParts.length > 0
        ? `समीक्षा सुझाव: ${infoWarningParts.join(' • ')} — पब्लिश से पहले आधिकारिक नोटिस से पुष्टि कर लें।`
        : 'मुख्य जानकारी फ़ील्ड में कोई संदिग्ध अनुमानित मान या तिथि-विरोधाभास नहीं मिला।'
  });

  // 6. Competitor Branding / Promo Removed (critical)
  const fullTextToScan = [
    combinedTitle,
    input.shortSummaryHi || '',
    body,
    bannerHeadlineHi,
    ...(input.faqs || []).map((f) => `${f.q} ${f.a}`)
  ].join('\n');
  const competitorHits = detectCompetitorMentions(fullTextToScan);
  checks.push({
    id: 'no_competitor_branding',
    labelHi: 'प्रतिस्पर्धी ब्रांडिंग व प्रचार हटाया गया',
    labelEn: 'Competitor Branding Removed',
    tier: 'critical',
    severity: 'error',
    passed: competitorHits.length === 0,
    fieldName: 'fullContentHi',
    fixHintHi: competitorHits.length > 0 ? 'लेख, FAQ या बैनर से बाहरी ब्रांड/प्रचार नाम हटाएँ।' : undefined,
    detailHi:
      competitorHits.length > 0
        ? `लेख में बाहरी ब्रांड/प्रचार मिला: ${competitorHits.join(', ')}। कृपया पब्लिश से पहले हटाएँ।`
        : 'कोई बाहरी वेबसाइट प्रचार या कॉपीराइट ब्रांडिंग नहीं मिली।'
  });

  // 7. Scheme 2U Branding & Official Source Intact (critical)
  const hasOfficialSource = isSafeHttpUrl(input.officialSourceUrl);
  checks.push({
    id: 'scheme2u_branding_intact',
    labelHi: 'Scheme 2U ब्रांडिंग व आधिकारिक स्रोत',
    labelEn: 'Scheme 2U Branding & Official Source',
    tier: 'critical',
    severity: 'error',
    passed: hasOfficialSource,
    fieldName: 'officialSourceUrl',
    fixHintHi: hasOfficialSource ? undefined : 'एक मान्य आधिकारिक https:// स्रोत URL जोड़ें।',
    detailHi: hasOfficialSource
      ? 'Scheme 2U टेम्पलेट और मान्य आधिकारिक स्रोत URL (https://) मौजूद है।'
      : 'पब्लिश करने के लिए एक मान्य आधिकारिक स्रोत URL (https://...) आवश्यक है।'
  });

  // 8. Shared Scheme 2U Design Template & Core Body Ready
  // Missing body (<120 chars) is critical; missing extra link is warning.
  const hasBody = body.length >= 120;
  const hasLinksSection =
    isSafeHttpUrl(input.officialSourceUrl) ||
    isSafeHttpUrl(input.officialWebsiteUrl) ||
    isSafeHttpUrl(input.officialApplicationUrl) ||
    isSafeHttpUrl(input.officialPdfUrl);
  const templateOk = Boolean(input.usesSharedTemplate ?? true) && hasBody && hasLinksSection;
  checks.push({
    id: 'shared_template_ready',
    labelHi: 'Shared Design Template और सेक्शन क्रम',
    labelEn: 'Shared Design Template Ready',
    tier: !hasBody ? 'critical' : 'warning',
    severity: !hasBody ? 'error' : 'warning',
    passed: templateOk,
    fieldName: !hasBody ? 'fullContentHi' : 'officialLinks',
    fixHintHi: !hasBody ? 'कम से कम 120 अक्षरों की मुख्य लेख सामग्री जोड़ें।' : undefined,
    detailHi: !hasBody
      ? 'लेख की मुख्य सामग्री बहुत छोटी है (कम से कम 120 अक्षर आवश्यक)।'
      : !hasLinksSection
      ? 'Important Links सेक्शन के लिए कम से कम एक आधिकारिक लिंक जोड़ें।'
      : 'स्थायी Scheme 2U सेक्शन क्रम सक्रिय (Important Info → Complete Article → Important Links → FAQs)।'
  });

  // 9. Source Coverage Check Guard
  const blockingMissing = (input.missingCoverageLabels || []).filter(Boolean);
  const nonBlockingMissing = (input.nonBlockingMissingLabels || []).filter(Boolean);
  const missingImportantFactsCount = input.missingImportantFactsCount || 0;
  const scanStatus = input.sourceScanStatus;
  if (
    scanStatus ||
    blockingMissing.length > 0 ||
    nonBlockingMissing.length > 0 ||
    missingImportantFactsCount > 0
  ) {
    const coverageFailed =
      blockingMissing.length > 0 || missingImportantFactsCount > 0 || scanStatus === 'FAILED';
    const coveragePartial =
      !coverageFailed && (scanStatus === 'PARTIAL' || nonBlockingMissing.length > 0);
    const detailParts: string[] = [];
    if (scanStatus === 'FAILED') {
      detailParts.push('Original URL स्कैन FAILED हुआ है — लेख को अंतिम पब्लिश-रेडी नहीं माना जा सकता।');
    } else if (blockingMissing.length > 0) {
      detailParts.push(
        `स्रोत की मुख्य जानकारी लेख में छूटी है (${blockingMissing.join(', ')}) — पहले Review/Edit से जोड़ें।`
      );
    } else if (missingImportantFactsCount > 0) {
      detailParts.push(
        `स्रोत के ${missingImportantFactsCount} मुख्य तथ्य लेख में छूटे हुए हैं — पहले Review/Edit से जोड़ें।`
      );
    }
    if (nonBlockingMissing.length > 0) {
      detailParts.push(
        `वैकल्पिक समीक्षा (${nonBlockingMissing.join(', ')}) — यदि स्रोत में लागू हो तो Review/Edit से जोड़ लें (पब्लिश ब्लॉक नहीं होगा)।`
      );
    }
    if (!coverageFailed && scanStatus === 'PARTIAL') {
      detailParts.push('वेबपेज स्कैन PARTIAL था — पब्लिश करने से पहले छूटे हुए हिस्से की पुष्टि कर लें।');
    }
    checks.push({
      id: 'source_coverage_complete',
      labelHi: 'स्रोत कवरेज व स्कैन पूर्णता जाँच',
      labelEn: 'Source Coverage & Scan Completeness',
      tier: coverageFailed ? 'critical' : 'warning',
      severity: coverageFailed ? 'error' : 'warning',
      passed: !coverageFailed && !coveragePartial,
      fieldName: 'fullContentHi',
      fixHintHi: coverageFailed ? 'छूटे हुए मुख्य स्रोत तथ्य Review/Edit से लेख में जोड़ें या URL दोबारा स्कैन करें।' : undefined,
      detailHi: detailParts.length > 0 ? detailParts.join(' ') : 'सभी लागू वेबपेज जानकारी लेख में कवर की गई है।'
    });
  }

  // 10. Hindi Proofreading & Factual Integrity Check
  if (typeof input.hindiFlaggedCount === 'number' || typeof input.hindiFactsPreserved === 'boolean') {
    const factsBroken = input.hindiFactsPreserved === false;
    const flaggedCount = input.hindiFlaggedCount || 0;
    checks.push({
      id: 'hindi_language_quality',
      labelHi: 'हिंदी वर्तनी, व्याकरण और तथ्य सुरक्षा जाँच',
      labelEn: 'Hindi Proofreading & Fact Integrity',
      tier: factsBroken ? 'critical' : 'warning',
      severity: factsBroken ? 'error' : 'warning',
      passed: !factsBroken && flaggedCount === 0,
      fieldName: 'fullContentHi',
      fixHintHi: factsBroken ? 'प्रूफरीडिंग में बदली तिथि/संख्या/लिंक को स्रोत से मिलाकर सुधारें।' : undefined,
      detailHi: factsBroken
        ? 'प्रूफरीडिंग के बाद कुछ तिथि/संख्या/लिंक में अंतर मिला — कृपया पब्लिश से पहले मैन्युअल जाँच करें।'
        : flaggedCount > 0
        ? `${flaggedCount} संदिग्ध/रोमन-हिंदी शब्द Review/Edit के लिए चिह्नित हैं। इन्हें पब्लिश से पहले जाँचें।`
        : 'हिंदी वर्तनी, शब्दावली और सभी तथ्य (तिथि, राशि, रिक्ति, लिंक) पूरी तरह सुरक्षित हैं।'
    });
  }

  // 11. Public Content Cleanliness Check — zero internal verification/fact-checking labels (critical)
  const internalLabelAudit = auditPublicPostForInternalLabels({
    titleHi: input.titleHi,
    titleEn: input.titleEn,
    shortSummaryHi: input.shortSummaryHi,
    fullContentHi: input.fullContentHi,
    bannerHeadlineHi: input.bannerHeadlineHi,
    organizationHi: input.organizationHi,
    totalVacancies: input.totalVacancies,
    applicationStartDate: input.applicationStartDate,
    applicationLastDate: input.applicationLastDate,
    applicationFee: input.applicationFee,
    ageLimit: input.ageLimit,
    salaryPayScale: input.salaryPayScale,
    faqs: input.faqs
  });
  checks.push({
    id: 'clean_public_content',
    labelHi: 'Public लेख साफ़ (आंतरिक सत्यापन लेबल रहित)',
    labelEn: 'Clean Public Content (No Internal Labels)',
    tier: 'critical',
    severity: 'error',
    passed: !internalLabelAudit.hasLeaks,
    fieldName: 'fullContentHi',
    fixHintHi: internalLabelAudit.hasLeaks ? 'आंतरिक सत्यापन/तकनीकी लेबल हटाएँ।' : undefined,
    detailHi: internalLabelAudit.hasLeaks
      ? `Public लेख में ${internalLabelAudit.totalMatches} आंतरिक लेबल मिले (${Array.from(
          new Set(internalLabelAudit.matches.map((m) => m.label))
        )
          .slice(0, 4)
          .join(', ')})। कृपया Publish से पहले इन्हें हटाएँ।`
      : 'Public लेख, तिथियाँ, तालिकाएँ और FAQs पूरी तरह साफ़ और पाठकों के अनुकूल हैं।'
  });

  const criticalErrors = checks.filter((c) => c.tier === 'critical' && !c.passed);
  const reviewWarnings = checks.filter((c) => c.tier === 'warning' && !c.passed);
  const infoMessages = checks.filter((c) => c.tier === 'info' && !c.passed);
  const errors = criticalErrors;
  const warnings = [...reviewWarnings, ...infoMessages];
  const passedCount = checks.filter((c) => c.passed).length;

  return {
    canPublish: criticalErrors.length === 0,
    score: Math.round((passedCount / checks.length) * 100),
    contentVersion,
    checks,
    errors,
    warnings,
    criticalErrors,
    reviewWarnings,
    infoMessages,
    bannerConsistency,
    autoCorrectedBannerHeadline: bannerConsistency.shouldAutoCorrect
      ? bannerConsistency.suggestedHeadlineHi
      : undefined
  };
}

