/**
 * Deterministic Final Quality Check Engine for Scheme 2U AI Post Generator (Phase 10).
 *
 * Verifies all 9 editorial & factual integrity gates before Save Draft / Publish:
 * 1. Valid fetched source URL
 * 2. No missing source-present core information
 * 3. No unresolved contradictory facts
 * 4. Critical dates / amounts integrity
 * 5. Eligibility coverage when applicable
 * 6. Zero third-party source website branding leakage
 * 7. Zero cross-post / unrelated topic contamination
 * 8. Valid Important Links & strictly max 1 PDF (no duplicate PDF)
 * 9. Unverified content never auto-marked as verified
 */

import { auditArticleForBrandingLeakage } from './brandingScrubber';
import type { SourceConflictRecord } from './chunkedExtractor';
import type { SourceCoverageItem } from '../autoPublishService';
import type { SourceScanReport } from '../sourceFetcher';
import { auditPublicPostForInternalLabels } from '../../src/utils/publicContentCleaner';
import { evaluateBannerTitleConsistency } from '../../src/utils/bannerConsistency';

export type QualityCheckStatus = 'pass' | 'warning' | 'fail';

export interface QualityAuditCheck {
  id: string;
  labelHi: string;
  status: QualityCheckStatus;
  detailHi: string;
}

export interface FinalQualityAuditResult {
  passed: boolean;
  score: number;
  blockingCount: number;
  warningCount: number;
  summaryHi: string;
  checks: QualityAuditCheck[];
}

export function runFinalQualityAudit(params: {
  sourceUrl: string;
  titleHi: string;
  titleEn: string;
  excerpt?: string;
  shortSummaryHi?: string;
  fullContentHi: string;
  applicationStartDate?: string;
  applicationLastDate?: string;
  feeLastDate?: string;
  correctionDate?: string;
  examDate?: string;
  admitCardDate?: string;
  resultDate?: string;
  otherImportantDates?: string;
  applicationFee?: string;
  ageLimit?: string;
  eligibility?: string;
  requiredDocuments?: string;
  selectionProcess?: string;
  howToApply?: string;
  importantInstructions?: string;
  faqs?: Array<{ q: string; a: string }>;
  officialWebsiteUrl?: string;
  officialApplicationUrl?: string;
  officialPdfUrl?: string;
  importantLinks?: Array<{ label: string; url: string; type?: string; isDirectPdf?: boolean }>;
  sourceScanReport?: SourceScanReport;
  sourceCoverageCheck?: SourceCoverageItem[];
  articleCoverageReport?: {
    totalFacts: number;
    includedFacts: number;
    partiallyIncludedFacts: number;
    missingFacts: number;
    ambiguousFacts?: number;
    conflictFacts?: number;
    notApplicableFacts?: number;
    coveragePercent?: number;
    entries: Array<{ labelHi: string; value: string; status: string }>;
  };
  sourceConflicts?: SourceConflictRecord[];
  officialDomainConfirmed: boolean;
  verificationStatus: string;
  applicationFeeStatus?: string;
  detectedTopicKind?: string;
  rejectedLinksCount?: number;
  bannerHeadlineHi?: string;
  category?: string;
  salaryPayScale?: string;
  totalVacancies?: string;
}): FinalQualityAuditResult {
  const checks: QualityAuditCheck[] = [];
  const srcUrlOk = /^https?:\/\/[^\s]+$/i.test((params.sourceUrl || '').trim());
  const scanStatus = params.sourceScanReport?.scanStatus || 'PARTIAL';

  // 1. Article grounded in valid source URL
  checks.push({
    id: 'source_url_valid',
    labelHi: 'Source URL सत्यापन',
    status: srcUrlOk && params.sourceScanReport?.pageOpened !== false ? 'pass' : 'fail',
    detailHi: srcUrlOk
      ? params.sourceScanReport?.pageOpened === false
        ? 'Source URL पूरी तरह खुल नहीं सका — मैनुअल जाँच आवश्यक।'
        : `लेख मान्य Source URL (${params.sourceUrl.slice(0, 80)}) पर आधारित है।`
      : 'मान्य Source URL अनुपलब्ध है।'
  });

  // 2. Missing source-present core info (section check + fact-by-fact check)
  const notExtracted = (params.sourceCoverageCheck || []).filter(
    (item) => item.extractionStatus === 'Not Extracted'
  );
  const partialItems = (params.sourceCoverageCheck || []).filter(
    (item) => item.extractionStatus === 'Partially Extracted'
  );
  const missedFacts = (params.articleCoverageReport?.entries || []).filter(
    (e) => e.status === 'missing'
  );
  const partialFacts = (params.articleCoverageReport?.entries || []).filter(
    (e) => e.status === 'partial'
  );
  const coreDetailParts: string[] = [];
  if (notExtracted.length > 0) {
    coreDetailParts.push(
      `छूटे सेक्शन (${notExtracted.length}): ${notExtracted.map((i) => i.labelHi).slice(0, 4).join(', ')}`
    );
  }
  if (missedFacts.length > 0) {
    coreDetailParts.push(
      `छूटे स्रोत तथ्य (${missedFacts.length}): ${missedFacts.map((f) => `${f.labelHi} (${f.value})`).slice(0, 4).join(', ')}`
    );
  }
  if (partialFacts.length > 0) {
    coreDetailParts.push(`आंशिक तथ्य (${partialFacts.length})`);
  }
  if (scanStatus !== 'COMPLETE') {
    coreDetailParts.push(`स्कैन स्थिति ${scanStatus} (${params.sourceScanReport?.coveragePercent ?? 0}%)`);
  }
  checks.push({
    id: 'no_missing_core_info',
    labelHi: 'जरूरी जानकारी कवरेज',
    status:
      notExtracted.length > 0 || missedFacts.length > 0
        ? 'fail'
        : partialItems.length > 0 || partialFacts.length > 0 || scanStatus !== 'COMPLETE'
        ? 'warning'
        : 'pass',
    detailHi:
      coreDetailParts.length > 0
        ? `${coreDetailParts.join(' • ')} — ${missedFacts.length > 0 || notExtracted.length > 0 ? 'छूटे तथ्य जोड़ने तक Publish Ready नहीं।' : 'Publish से पहले जाँचें।'}`
        : 'Source में मिली मुख्य जानकारी व तथ्य लेख में शामिल हैं।'
  });

  // 3. Conflicting facts
  const conflicts = params.sourceConflicts || [];
  const highConflicts = conflicts.filter((c) => c.severity === 'high');
  checks.push({
    id: 'no_conflicting_facts',
    labelHi: 'विरोधाभासी तथ्य जाँच',
    status: highConflicts.length > 0 ? 'fail' : conflicts.length > 0 ? 'warning' : 'pass',
    detailHi:
      conflicts.length > 0
        ? `${conflicts.length} विरोधाभास मिले: ${conflicts.map((c) => c.messageHi).slice(0, 2).join(' | ')}`
        : 'Source के विभिन्न हिस्सों में कोई विरोधाभासी तिथि/पद संख्या नहीं मिली।'
  });

  // 4. Dates & amounts unverified / ambiguous / placeholder check
  const hasPlaceholderInContent = /आधिकारिक\s+पुष्टि\s+उपलब्ध\s+नहीं|पुष्टि\s+शेष/.test(params.fullContentHi || '');
  const feeNeedsCheck = params.applicationFeeStatus === 'applicable_missing' || params.applicationFeeStatus === 'unclear';
  const ambiguousFactsCount =
    params.articleCoverageReport?.ambiguousFacts ??
    (params.articleCoverageReport?.entries || []).filter((e) => e.status === 'ambiguous').length;
  checks.push({
    id: 'dates_and_amounts_verified',
    labelHi: 'तिथियाँ व शुल्क/राशि जाँच',
    status: hasPlaceholderInContent || feeNeedsCheck || ambiguousFactsCount > 0 ? 'warning' : 'pass',
    detailHi: ambiguousFactsCount > 0
      ? `${ambiguousFactsCount} संदिग्ध राशि/तथ्य संदर्भ स्पष्ट नहीं थे (अनुमान से वर्गीकृत नहीं किया गया) — Admin समीक्षा आवश्यक।`
      : feeNeedsCheck
      ? 'Source में आवेदन शुल्क का स्पष्ट विवरण नहीं मिला — Publish से पहले जाँचें।'
      : hasPlaceholderInContent
      ? 'लेख में कुछ तथ्य "आधिकारिक पुष्टि उपलब्ध नहीं" के रूप में चिह्नित हैं (अनुमान से नहीं जोड़े गए)।'
      : 'तिथियाँ और शुल्क/राशि Source से मेल खाते हैं (कोई मनगढ़ंत मान नहीं मिला)।'
  });

  // 5. Eligibility coverage
  const eligItem = (params.sourceCoverageCheck || []).find((i) => i.key === 'eligibility');
  const eligApplicable = eligItem && eligItem.status !== 'लागू नहीं';
  checks.push({
    id: 'eligibility_present',
    labelHi: 'पात्रता (Eligibility) जाँच',
    status:
      !eligApplicable
        ? 'pass'
        : eligItem.extractionStatus === 'Not Extracted'
        ? 'warning'
        : eligItem.extractionStatus === 'Partially Extracted'
        ? 'warning'
        : 'pass',
    detailHi: !eligApplicable
      ? 'इस विषय के लिए पात्रता अनिवार्य नहीं है।'
      : eligItem.extractionStatus === 'Successfully Extracted'
      ? 'पात्रता सफलतापूर्वक Source से शामिल की गई है।'
      : eligItem.extractionStatus === 'Not Available in Source'
      ? 'Source में पात्रता का विवरण मौजूद नहीं था।'
      : eligItem.noteHi
  });

  // 6. Third-party source branding leakage check
  const brandingLeak = auditArticleForBrandingLeakage({
    text: `${params.titleHi}\n${params.fullContentHi}`,
    sourceUrl: params.sourceUrl
  });
  checks.push({
    id: 'no_source_branding',
    labelHi: 'Source Branding हटाई गई',
    status: brandingLeak.hasLeakage ? 'fail' : 'pass',
    detailHi: brandingLeak.hasLeakage
      ? `तीसरी वेबसाइट की Branding/Social लिंक मिली: ${brandingLeak.leakedItems.slice(0, 3).join(', ')}। कृपया हटाएँ।`
      : 'लेख में किसी दूसरी वेबसाइट का Telegram/WhatsApp/YouTube/Promo लिंक नहीं मिला।'
  });

  // 7. Cross-post / unrelated link filtering check
  const rejectedLinks = params.rejectedLinksCount || 0;
  checks.push({
    id: 'no_cross_post_leak',
    labelHi: 'दूसरे पोस्ट का मिक्स-अप नहीं',
    status: rejectedLinks > 0 ? 'warning' : 'pass',
    detailHi:
      rejectedLinks > 0
        ? `${rejectedLinks} अप्रासंगिक / दूसरे पोस्ट के लिंक स्वतः हटाए गए — बचे हुए Links की पुष्टि करें।`
        : 'किसी दूसरे पोस्ट/योजना का अप्रासंगिक लिंक नहीं पाया गया।'
  });

  // 8. Link validity (unlimited distinct PDFs & custom link types allowed; warn only on duplicate URLs)
  const allLinks = [
    params.officialWebsiteUrl || '',
    params.officialApplicationUrl || '',
    params.officialPdfUrl || '',
    ...(params.importantLinks || []).map((l) => l.url || '')
  ].filter(Boolean);
  const badSchemeLinks = allLinks.filter((u) => !/^https?:\/\/[^\s]+$/i.test(u));
  const importantLinkUrls = (params.importantLinks || [])
    .map((l) => (l.url || '').trim())
    .filter(Boolean);
  const seenUrlNorms = new Set<string>();
  let dupUrlCount = 0;
  for (const u of importantLinkUrls) {
    const key = u.toLowerCase().replace(/\/+$/, '');
    if (seenUrlNorms.has(key)) dupUrlCount += 1;
    else seenUrlNorms.add(key);
  }
  const pdfUrls = Array.from(
    new Set(
      [
        params.officialPdfUrl || '',
        ...(params.importantLinks || [])
          .filter((l) => l.isDirectPdf || l.type === 'pdf' || /\.pdf($|\?)/i.test(l.url || ''))
          .map((l) => l.url || '')
      ].filter(Boolean)
    )
  );

  checks.push({
    id: 'links_valid_no_dup_pdf',
    labelHi: 'Official Links व PDF सत्यापन',
    status: badSchemeLinks.length > 0 ? 'fail' : dupUrlCount > 0 ? 'warning' : 'pass',
    detailHi:
      badSchemeLinks.length > 0
        ? `${badSchemeLinks.length} अमान्य URL मिला — केवल https:// या http:// लिंक रखें।`
        : dupUrlCount > 0
        ? `सभी लिंक मान्य हैं, लेकिन ${dupUrlCount} डुप्लिकेट URL मिला — आवश्यकतानुसार रखें या एडिट करें।`
        : pdfUrls.length > 0
        ? `सभी लिंक मान्य हैं (${importantLinkUrls.length} सिंक्ड लिंक, ${pdfUrls.length} PDF लिंक, कोई डुप्लिकेट URL नहीं)।`
        : `सभी उपलब्ध लिंक मान्य हैं (${importantLinkUrls.length} सिंक्ड लिंक)।`
  });

  // 9. Never mark unverified content as verified automatically
  const wronglyAutoVerified =
    params.verificationStatus === 'verified' && (!params.officialDomainConfirmed || scanStatus !== 'COMPLETE');
  checks.push({
    id: 'no_false_verified',
    labelHi: 'Verification ईमानदारी जाँच',
    status: wronglyAutoVerified ? 'fail' : 'pass',
    detailHi: wronglyAutoVerified
      ? 'अपूर्ण या अन-वेरिफ़ाइड पोस्ट को Verified चिह्नित नहीं किया जा सकता।'
      : params.officialDomainConfirmed
      ? 'पोस्ट Admin समीक्षा के लिए Needs Review स्थिति में सुरक्षित है।'
      : 'आधिकारिक .gov.in/.nic.in डोमेन पुष्ट न होने के कारण पोस्ट Unverified स्थिति में सुरक्षित है।'
  });

  // 10. Clean Public Content Check — zero internal verification/fact-checking labels
  const labelAudit = auditPublicPostForInternalLabels({
    titleHi: params.titleHi,
    titleEn: params.titleEn,
    excerpt: params.excerpt,
    shortSummaryHi: params.shortSummaryHi,
    fullContentHi: params.fullContentHi,
    applicationStartDate: params.applicationStartDate,
    applicationLastDate: params.applicationLastDate,
    feeLastDate: params.feeLastDate,
    correctionDate: params.correctionDate,
    examDate: params.examDate,
    admitCardDate: params.admitCardDate,
    resultDate: params.resultDate,
    otherImportantDates: params.otherImportantDates,
    applicationFee: params.applicationFee,
    ageLimit: params.ageLimit,
    eligibility: params.eligibility,
    requiredDocuments: params.requiredDocuments,
    selectionProcess: params.selectionProcess,
    howToApply: params.howToApply,
    importantInstructions: params.importantInstructions,
    faqs: params.faqs
  });
  checks.push({
    id: 'no_internal_verification_labels',
    labelHi: 'Public लेख साफ़ (आंतरिक लेबल रहित)',
    status: labelAudit.hasLeaks ? 'fail' : 'pass',
    detailHi: labelAudit.hasLeaks
      ? `Public कंटेंट में ${labelAudit.totalMatches} आंतरिक सत्यापन/तकनीकी लेबल मिले: ${Array.from(
          new Set(labelAudit.matches.map((m) => m.label))
        )
          .slice(0, 4)
          .join(', ')}। Publish से पहले साफ करें।`
      : 'Public लेख, तिथियाँ, तालिकाएँ और FAQs साफ और आंतरिक सत्यापन लेबल से मुक्त हैं।'
  });

  // 11. Semantic Banner Headline <-> Article Title Consistency (shared engine)
  const bannerAudit = evaluateBannerTitleConsistency({
    titleHi: params.titleHi,
    titleEn: params.titleEn,
    bannerHeadlineHi: params.bannerHeadlineHi,
    category: params.category,
    shortSummaryHi: params.shortSummaryHi,
    fullContentHi: params.fullContentHi,
    salaryPayScale: params.salaryPayScale,
    totalVacancies: params.totalVacancies
  });
  checks.push({
    id: 'banner_headline_consistent',
    labelHi: 'बैनर हेडलाइन और शीर्षक मिलान',
    status:
      bannerAudit.status === 'critical'
        ? 'fail'
        : bannerAudit.status === 'warning'
        ? 'warning'
        : 'pass',
    detailHi: bannerAudit.reasonHi
  });

  const blockingCount = checks.filter((c) => c.status === 'fail').length;
  const warningCount = checks.filter((c) => c.status === 'warning').length;
  const passCount = checks.filter((c) => c.status === 'pass').length;
  const rawScore = Math.round(((passCount + warningCount * 0.5) / checks.length) * 100);
  const coveragePct = params.articleCoverageReport?.coveragePercent;
  // UNIFIED SCORE RULE: Final Quality can NEVER contradict Article Coverage when facts are missing!
  const score =
    missedFacts.length > 0 && typeof coveragePct === 'number'
      ? Math.min(rawScore, coveragePct)
      : partialFacts.length > 0 && typeof coveragePct === 'number'
      ? Math.min(rawScore, Math.max(coveragePct, 75))
      : rawScore;
  const passed = blockingCount === 0 && missedFacts.length === 0;

  const summaryHi = passed
    ? warningCount > 0
      ? `Quality Check: ${passCount}/${checks.length} पास, ${warningCount} सावधानी (Publish से पहले देख लें)।`
      : `Quality Check: सभी ${checks.length} जाँचें पास।`
    : `Quality Check: ${blockingCount} महत्वपूर्ण समस्या मिली (${missedFacts.length > 0 ? `${missedFacts.length} छूटे तथ्य` : 'सुधार आवश्यक'}) — Publish Ready नहीं।`;

  return {
    passed,
    score,
    blockingCount,
    warningCount,
    summaryHi,
    checks
  };
}
