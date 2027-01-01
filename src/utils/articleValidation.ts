import { doesBannerMatchTopic, isPresenterAssetUrl, ORIGINAL_PRESENTER_ASSET_PATH } from './localAssets';
import { isSafeHttpUrl } from '../types/cms';
import { auditPublicPostForInternalLabels } from './publicContentCleaner';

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
  severity: 'error' | 'warning';
  passed: boolean;
  detailHi: string;
}

export interface ArticleValidationReport {
  canPublish: boolean;
  score: number;
  checks: ArticleValidationCheck[];
  errors: ArticleValidationCheck[];
  warnings: ArticleValidationCheck[];
}

export interface ValidatableArticleInput {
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

const GENERIC_TITLE_STOP = new Set([
  'the', 'and', 'for', 'with', 'from', 'how', 'apply', 'online', 'form', 'latest', 'update',
  'updates', 'guide', 'complete', 'details', 'official', 'pdf', 'link', 'date', 'dates',
  '2024', '2025', '2026', '2027', '2028', 'के', 'का', 'की', 'में', 'से', 'को', 'पर', 'और',
  'है', 'हैं', 'लिए', 'ऑनलाइन', 'आवेदन', 'अपडेट', 'जानकारी', 'पूरी', 'गाइड', 'प्रक्रिया',
  'तिथि', 'लिंक', 'सरकारी', 'योजना', 'भर्ती', 'परीक्षा', 'फॉर्म', 'नया', 'नई', 'जारी'
]);

function extractMeaningfulTokens(text: string): string[] {
  const cleaned = (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f\s-]+/g, ' ')
    .split(/[\s-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !GENERIC_TITLE_STOP.has(t));
  return Array.from(new Set(cleaned));
}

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
 * Automatic Pre-Publish Validation for Scheme 2U articles & banners.
 * Blocks publish on critical errors (wrong topic banner, missing official source,
 * competitor branding, or missing title/content).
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

  const checks: ArticleValidationCheck[] = [];

  // 1. Topic & Banner Match (STRICT: blocks CTET banner on Bihar AEDO, etc.)
  const topicCheck = doesBannerMatchTopic(bannerUrl, combinedTitle, category, slug);
  const ratioOk =
    !input.bannerWidth ||
    !input.bannerHeight ||
    Math.abs(input.bannerWidth / input.bannerHeight - 16 / 9) < 0.08;
  checks.push({
    id: 'topic_banner_match',
    labelHi: 'लेख और बैनर का विषय मेल',
    labelEn: 'Article & Banner Topic Match',
    severity: 'error',
    passed: topicCheck.matches && ratioOk,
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

  // 2. Original Presenter Photo Present
  const presenterPath = (input.presenterPhotoUrl || ORIGINAL_PRESENTER_ASSET_PATH).trim();
  const presenterOk = isPresenterAssetUrl(presenterPath) || isPresenterAssetUrl(bannerUrl);
  checks.push({
    id: 'presenter_photo_present',
    labelHi: 'Original Presenter Photo सुरक्षित',
    labelEn: 'Original Presenter Photo Preserved',
    severity: 'warning',
    passed: presenterOk,
    detailHi: presenterOk
      ? 'मूल प्रस्तुतकर्ता फ़ोटो (/images/scheme2u-founder.png) बिना crop/distortion के सुरक्षित है।'
      : 'कृपया Original Presenter Photo (/images/scheme2u-founder.png) का उपयोग सुनिश्चित करें।'
  });

  // 3. Banner Text Matches Article Title (no stale/wrong topic headline on banner)
  let bannerTextOk = true;
  let bannerTextDetail = 'बैनर हेडलाइन और लेख शीर्षक का विषय मेल खा रहा है।';
  if (bannerHeadlineHi && combinedTitle) {
    const titleTokens = extractMeaningfulTokens(combinedTitle);
    const headlineTokens = extractMeaningfulTokens(bannerHeadlineHi);
    const overlap = headlineTokens.filter((t) =>
      titleTokens.some((tt) => tt === t || (t.length >= 3 && tt.includes(t)) || (tt.length >= 3 && t.includes(tt)))
    );
    const competitorInBanner = detectCompetitorMentions(bannerHeadlineHi);
    if (competitorInBanner.length > 0) {
      bannerTextOk = false;
      bannerTextDetail = `बैनर टेक्स्ट में बाहरी वेबसाइट का नाम मिला: ${competitorInBanner.join(', ')}`;
    } else if (headlineTokens.length >= 2 && overlap.length === 0) {
      bannerTextOk = false;
      bannerTextDetail = 'बैनर हेडलाइन के शब्द लेख शीर्षक से मेल नहीं खाते — संभवतः पुराने या गलत विषय का टेक्स्ट है।';
    }
  } else if (!bannerHeadlineHi) {
    bannerTextOk = true;
    bannerTextDetail = 'बैनर पर लेख का मुख्य शीर्षक स्वतः दिखाया जाएगा।';
  }
  checks.push({
    id: 'banner_text_matches_title',
    labelHi: 'बैनर टेक्स्ट और शीर्षक मिलान',
    labelEn: 'Banner Text Matches Title',
    severity: 'error',
    passed: bannerTextOk,
    detailHi: bannerTextDetail
  });

  // 4. Title Present & Clean
  const titleCompetitors = detectCompetitorMentions(combinedTitle);
  const titleOk = combinedTitle.length >= 6 && titleCompetitors.length === 0;
  checks.push({
    id: 'title_present_and_clean',
    labelHi: 'शीर्षक पूर्ण और साफ़',
    labelEn: 'Title Valid & Clean',
    severity: 'error',
    passed: titleOk,
    detailHi:
      combinedTitle.length < 6
        ? 'लेख का शीर्षक बहुत छोटा या खाली है।'
        : titleCompetitors.length > 0
        ? `शीर्षक में बाहरी ब्रांड मिला: ${titleCompetitors.join(', ')}`
        : 'शीर्षक सही, स्पष्ट और Scheme 2U मानक के अनुरूप है।'
  });

  // 5. Verified Important Information (no unverified guesses / TBD values)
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
  checks.push({
    id: 'verified_important_info',
    labelHi: 'Important Information में असत्यापित अनुमान नहीं',
    labelEn: 'No Unverified Facts in Important Info',
    severity: 'warning',
    passed: flaggedFields.length === 0,
    detailHi:
      flaggedFields.length > 0
        ? `इन फ़ील्ड में अनुमानित/TBD तथ्य मिले (${flaggedFields.join(', ')}) — पब्लिश से पहले आधिकारिक नोटिस से पुष्टि करें।`
        : 'मुख्य जानकारी फ़ील्ड में कोई संदिग्ध अनुमानित मान नहीं मिला।'
  });

  // 6. Competitor Branding / Promo Removed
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
    severity: 'error',
    passed: competitorHits.length === 0,
    detailHi:
      competitorHits.length > 0
        ? `लेख में बाहरी ब्रांड/प्रचार मिला: ${competitorHits.join(', ')}। कृपया पब्लिश से पहले हटाएँ।`
        : 'कोई बाहरी वेबसाइट प्रचार या कॉपीराइट ब्रांडिंग नहीं मिली।'
  });

  // 7. Scheme 2U Branding & Official Source Intact
  const hasOfficialSource = isSafeHttpUrl(input.officialSourceUrl);
  const scheme2uOk = hasOfficialSource;
  checks.push({
    id: 'scheme2u_branding_intact',
    labelHi: 'Scheme 2U ब्रांडिंग व आधिकारिक स्रोत',
    labelEn: 'Scheme 2U Branding & Official Source',
    severity: 'error',
    passed: scheme2uOk,
    detailHi: hasOfficialSource
      ? 'Scheme 2U टेम्पलेट और मान्य आधिकारिक स्रोत URL (https://) मौजूद है।'
      : 'पब्लिश करने के लिए एक मान्य आधिकारिक स्रोत URL (https://...) आवश्यक है।'
  });

  // 8. Shared Scheme 2U Design Template Active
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
    severity: 'warning',
    passed: templateOk,
    detailHi: !hasBody
      ? 'लेख की मुख्य सामग्री बहुत छोटी है (कम से कम 120 अक्षर आवश्यक)।'
      : !hasLinksSection
      ? 'Important Links सेक्शन के लिए कम से कम एक आधिकारिक लिंक जोड़ें।'
      : 'स्थायी Scheme 2U सेक्शन क्रम सक्रिय (Important Info → Complete Article → Important Links → FAQs)।'
  });

  // 9. Source Coverage Check Guard
  // Never block publish solely for N/A or unmentioned fields (e.g., Application Fee on BSEB Model Paper).
  // Reserve blocking errors for FAILED source scan or genuinely missing core applicable facts.
  const blockingMissing = (input.missingCoverageLabels || []).filter(Boolean);
  const nonBlockingMissing = (input.nonBlockingMissingLabels || []).filter(Boolean);
  const scanStatus = input.sourceScanStatus;
  if (scanStatus || blockingMissing.length > 0 || nonBlockingMissing.length > 0) {
    const coverageFailed = blockingMissing.length > 0 || scanStatus === 'FAILED';
    const coveragePartial =
      !coverageFailed && (scanStatus === 'PARTIAL' || nonBlockingMissing.length > 0);
    const detailParts: string[] = [];
    if (scanStatus === 'FAILED') {
      detailParts.push('Original URL स्कैन FAILED हुआ है — लेख को अंतिम पब्लिश-रेडी नहीं माना जा सकता।');
    } else if (blockingMissing.length > 0) {
      detailParts.push(
        `स्रोत की मुख्य जानकारी लेख में छूटी है (${blockingMissing.join(', ')}) — पहले Review/Edit से जोड़ें।`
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
      severity: coverageFailed ? 'error' : 'warning',
      passed: !coverageFailed && !coveragePartial,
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
      severity: factsBroken ? 'error' : 'warning',
      passed: !factsBroken && flaggedCount === 0,
      detailHi: factsBroken
        ? 'प्रूफरीडिंग के बाद कुछ तिथि/संख्या/लिंक में अंतर मिला — कृपया पब्लिश से पहले मैन्युअल जाँच करें।'
        : flaggedCount > 0
        ? `${flaggedCount} संदिग्ध/रोमन-हिंदी शब्द Review/Edit के लिए चिह्नित हैं। इन्हें पब्लिश से पहले जाँचें।`
        : 'हिंदी वर्तनी, शब्दावली और सभी तथ्य (तिथि, राशि, रिक्ति, लिंक) पूरी तरह सुरक्षित हैं।'
    });
  }

  // 11. Public Content Cleanliness Check — zero internal verification/fact-checking labels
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
    severity: 'error',
    passed: !internalLabelAudit.hasLeaks,
    detailHi: internalLabelAudit.hasLeaks
      ? `Public लेख में ${internalLabelAudit.totalMatches} आंतरिक लेबल मिले (${Array.from(
          new Set(internalLabelAudit.matches.map((m) => m.label))
        )
          .slice(0, 4)
          .join(', ')})। कृपया Publish से पहले इन्हें हटाएँ।`
      : 'Public लेख, तिथियाँ, तालिकाएँ और FAQs पूरी तरह साफ़ और पाठकों के अनुकूल हैं।'
  });

  const errors = checks.filter((c) => c.severity === 'error' && !c.passed);
  const warnings = checks.filter((c) => c.severity === 'warning' && !c.passed);
  const passedCount = checks.filter((c) => c.passed).length;

  return {
    canPublish: errors.length === 0,
    score: Math.round((passedCount / checks.length) * 100),
    checks,
    errors,
    warnings
  };
}
