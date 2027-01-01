/**
 * Real Post-Generation Article Coverage Verification, 4-Stage Pipeline Status,
 * and Honest A / B / C Missing Information Classification.
 *
 * Ensures ZERO contradiction between what the Scanner read, what Facts were extracted,
 * and what the generated Scheme 2U Hindi article actually contains.
 */

import type { SourceScanReport } from '../sourceFetcher';
import type { SourceFactRecord, SourceConflictRecord } from './chunkedExtractor';

export type MissingBucketCode =
  | 'A_MISSING_IN_ARTICLE'
  | 'B_SCANNER_UNREAD'
  | 'C_NOT_IN_SOURCE';

export interface FactCoverageEntry {
  field: string;
  labelHi: string;
  value: string;
  sourceUrl: string;
  isOfficialSource: boolean;
  status: 'included' | 'partial' | 'missing' | 'unverified';
  noteHi: string;
}

export interface ArticleCoverageReport {
  totalFacts: number;
  includedFacts: number;
  partiallyIncludedFacts: number;
  missingFacts: number;
  unverifiedFacts: number;
  coveragePercent: number;
  entries: FactCoverageEntry[];
}

export interface MissingInfoItem {
  key: string;
  labelHi: string;
  bucket: MissingBucketCode;
  reasonHi: string;
  sourceHintHi?: string;
}

export interface MissingInfoCategorized {
  missingInArticle: MissingInfoItem[];
  scannerUnread: MissingInfoItem[];
  notInSource: MissingInfoItem[];
}

export interface FourStagePipelineStatus {
  pageFetchStatus: {
    status: 'OPENED' | 'BLOCKED' | 'FAILED';
    labelHi: string;
    detailHi: string;
    httpStatus?: number;
  };
  contentExtractionStatus: {
    status: 'COMPLETE' | 'PARTIAL' | 'FAILED';
    percent: number;
    labelHi: string;
    detailHi: string;
    sectionsTotal: number;
    sectionsRead: number;
    sectionsPartial: number;
    sectionsUnread: number;
    tablesFound: number;
    tablesRead: boolean;
    listItemsFound: number;
    listsRead: boolean;
    pdfsFound: number;
    pdfsRead: number;
    extractedChars: number;
    chunksProcessed: number;
    chunksSentToAi: number;
    promptTruncated: boolean;
  };
  factExtractionStatus: {
    status: 'COMPLETE' | 'PARTIAL' | 'LIMITED' | 'NONE';
    percent: number;
    totalFacts: number;
    conflictsCount: number;
    labelHi: string;
    detailHi: string;
  };
  articleCoverageStatus: {
    status: 'COMPLETE' | 'PARTIAL' | 'NEEDS_REVIEW';
    percent: number;
    totalFacts: number;
    includedFacts: number;
    partiallyIncludedFacts: number;
    missingFacts: number;
    unverifiedFacts: number;
    labelHi: string;
    detailHi: string;
  };
  finalQualityStatus?: {
    status: 'READY_FOR_REVIEW' | 'NEEDS_REVIEW' | 'INCOMPLETE';
    labelHi: string;
    detailHi: string;
    rawPipeIssues: number;
    duplicateLinesRemoved: number;
    linksCount: number;
    unsyncedArticleUrlsCount: number;
  };
}

function normalizeForMatch(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .replace(/,/g, '')
    .replace(/rs\.?\s*/gi, '')
    .replace(/inr\s*/gi, '')
    .replace(/₹\s*/g, '')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractDateVariants(raw: string): string[] {
  const s = (raw || '').trim();
  const variants = new Set<string>();
  variants.add(normalizeForMatch(s));

  const numeric = s.match(/(\d{1,2})[/-](\d{1,2})[/-](20\d{2})/);
  if (numeric) {
    const d = String(Number(numeric[1]));
    const d2 = numeric[1].padStart(2, '0');
    const mNum = Number(numeric[2]);
    const m = String(mNum);
    const m2 = numeric[2].padStart(2, '0');
    const y = numeric[3];
    variants.add(`${d2}/${m2}/${y}`);
    variants.add(`${d2}-${m2}-${y}`);
    variants.add(`${d}/${m}/${y}`);
    variants.add(`${d}-${m}-${y}`);
    const monthNames = [
      '',
      'jan', 'feb', 'mar', 'apr', 'may', 'jun',
      'jul', 'aug', 'sep', 'oct', 'nov', 'dec'
    ];
    const hiMonths = [
      '',
      'जनवरी', 'फरवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
      'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'
    ];
    if (monthNames[mNum]) {
      variants.add(`${d} ${monthNames[mNum]}`);
      variants.add(`${d2} ${monthNames[mNum]}`);
      variants.add(`${d} ${hiMonths[mNum]}`);
      variants.add(`${d2} ${hiMonths[mNum]}`);
    }
  }
  return Array.from(variants).filter(Boolean);
}

function extractMeaningfulTokens(raw: string): string[] {
  return normalizeForMatch(raw)
    .replace(/[^a-z0-9\u0900-\u097f\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

/**
 * Compares EVERY extracted source fact against the generated article's full text + structured fields.
 */
export function verifyArticleCoverageAgainstFacts(params: {
  sourceFacts: SourceFactRecord[];
  articleTextBlob: string;
  articleImportantUrls: string[];
  officialDomainConfirmed: boolean;
}): ArticleCoverageReport {
  const haystack = normalizeForMatch(params.articleTextBlob);
  const urlHaystack = params.articleImportantUrls.map((u) => (u || '').toLowerCase().replace(/\/+$/, ''));

  const seenKey = new Set<string>();
  const entries: FactCoverageEntry[] = [];

  for (const fact of params.sourceFacts) {
    const valNorm = normalizeForMatch(fact.value);
    if (!valNorm) continue;
    const dedupKey = `${fact.field}|${valNorm}`;
    if (seenKey.has(dedupKey)) continue;
    seenKey.add(dedupKey);

    let matched = false;
    let partial = false;

    if (fact.field === 'official_url') {
      const target = fact.value.toLowerCase().replace(/\/+$/, '');
      let host = '';
      try {
        host = new URL(target).hostname.toLowerCase().replace(/^www\./, '');
      } catch {
        host = '';
      }
      if (urlHaystack.some((u) => u === target || (host && u.includes(host))) || haystack.includes(target) || (host && haystack.includes(host))) {
        matched = true;
      }
    } else if (
      fact.field === 'last_date' ||
      fact.field === 'start_date' ||
      fact.field === 'fee_last_date' ||
      fact.field === 'correction_date' ||
      fact.field === 'exam_date' ||
      fact.field === 'admit_card_date' ||
      fact.field === 'result_date'
    ) {
      const variants = extractDateVariants(fact.value);
      if (variants.some((v) => v.length >= 5 && haystack.includes(v))) {
        matched = true;
      } else {
        const yearMatch = fact.value.match(/20\d{2}/);
        const dayMatch = fact.value.match(/\b(\d{1,2})[/-]/);
        if (yearMatch && dayMatch && haystack.includes(yearMatch[0]) && haystack.includes(dayMatch[1])) {
          partial = true;
        }
      }
    } else if (
      fact.field === 'application_fee' ||
      fact.field === 'scholarship_amount' ||
      fact.field === 'total_vacancies' ||
      fact.field === 'advertisement_no' ||
      fact.field === 'salary_pay_scale'
    ) {
      const digitsOnly = valNorm.replace(/[^a-z0-9]/g, '');
      if (haystack.includes(valNorm) || (digitsOnly.length >= 2 && haystack.replace(/[^a-z0-9]/g, '').includes(digitsOnly))) {
        matched = true;
      }
    } else if (fact.field === 'age_limit') {
      const nums = fact.value.match(/\d{2}/g) || [];
      if (nums.length > 0 && nums.every((n) => haystack.includes(n))) {
        matched = true;
      } else if (nums.some((n) => haystack.includes(n))) {
        partial = true;
      }
    } else {
      // Textual facts: qualification, required_documents, selection_process, renewal_condition, verification_dbt
      if (haystack.includes(valNorm)) {
        matched = true;
      } else {
        const tokens = extractMeaningfulTokens(fact.value);
        if (tokens.length > 0) {
          const hitCount = tokens.filter((t) => haystack.includes(t)).length;
          const ratio = hitCount / tokens.length;
          if (ratio >= 0.65) matched = true;
          else if (ratio >= 0.35) partial = true;
        }
      }
    }

    let status: FactCoverageEntry['status'];
    let noteHi: string;
    if (matched) {
      if (!fact.isOfficialSource && !params.officialDomainConfirmed && fact.field !== 'official_url') {
        status = 'included';
        noteHi = 'लेख में शामिल है (स्रोत तृतीय-पक्ष रेफरेंस है — आधिकारिक पुष्टि अनुशंसित)।';
      } else {
        status = 'included';
        noteHi = 'स्रोत तथ्य लेख में सटीक रूप से शामिल है।';
      }
    } else if (partial) {
      status = 'partial';
      noteHi = 'स्रोत तथ्य का केवल आंशिक भाग लेख में मिला — कृपया Review/Edit से पूरा करें।';
    } else if (fact.field === 'official_url' && !fact.isOfficialSource) {
      status = 'unverified';
      noteHi = 'गैर-आधिकारिक URL को स्वतः नहीं जोड़ा गया।';
    } else {
      status = 'missing';
      noteHi = 'स्रोत में यह तथ्य मौजूद था लेकिन तैयार लेख में नहीं मिला — Review/Edit से जोड़ें।';
    }

    entries.push({
      field: fact.field,
      labelHi: fact.labelHi,
      value: fact.value,
      sourceUrl: fact.sourceUrl,
      isOfficialSource: fact.isOfficialSource,
      status,
      noteHi
    });
  }

  const totalFacts = entries.length;
  const includedFacts = entries.filter((e) => e.status === 'included').length;
  const partiallyIncludedFacts = entries.filter((e) => e.status === 'partial').length;
  const missingFacts = entries.filter((e) => e.status === 'missing').length;
  const unverifiedFacts = entries.filter((e) => e.status === 'unverified').length;

  const coveragePercent =
    totalFacts === 0
      ? 100
      : Math.round(((includedFacts + partiallyIncludedFacts * 0.5) / totalFacts) * 100);

  return {
    totalFacts,
    includedFacts,
    partiallyIncludedFacts,
    missingFacts,
    unverifiedFacts,
    coveragePercent: Math.max(0, Math.min(100, coveragePercent)),
    entries: entries.slice(0, 50)
  };
}

/**
 * Classifies missing / incomplete items cleanly into A / B / C buckets so there is ZERO ambiguity:
 * - A (`missingInArticle`): Source में जानकारी मौजूद थी लेकिन Article में छूट गई
 * - B (`scannerUnread`): Source में जानकारी मौजूद थी लेकिन Scanner पढ़ नहीं पाया (या truncation/PDF error)
 * - C (`notInSource`): Source में जानकारी उपलब्ध ही नहीं है
 */
export function buildCategorizedMissingReport(params: {
  sourceCoverageCheck: Array<{
    key: string;
    labelHi: string;
    status: string;
    extractionStatus?: string;
    foundInSource: boolean;
    includedInArticle: boolean;
    noteHi: string;
    sourceHintHi?: string;
  }>;
  scanReport: SourceScanReport;
  articleCoverage: ArticleCoverageReport;
  promptTruncated: boolean;
  chunksSentToAi: number;
  chunksTotal: number;
}): MissingInfoCategorized {
  const missingInArticle: MissingInfoItem[] = [];
  const scannerUnread: MissingInfoItem[] = [];
  const notInSource: MissingInfoItem[] = [];
  const seenA = new Set<string>();

  // 1. From category-aware section checks
  for (const chk of params.sourceCoverageCheck) {
    if (chk.status === 'लागू नहीं') continue;
    if (chk.foundInSource && !chk.includedInArticle) {
      seenA.add(chk.labelHi);
      missingInArticle.push({
        key: chk.key,
        labelHi: chk.labelHi,
        bucket: 'A_MISSING_IN_ARTICLE',
        reasonHi: chk.noteHi || 'स्रोत में जानकारी मौजूद थी लेकिन तैयार लेख में छूट गई।',
        sourceHintHi: chk.sourceHintHi
      });
    } else if (!chk.foundInSource) {
      if (params.scanReport.scanStatus !== 'COMPLETE') {
        scannerUnread.push({
          key: chk.key,
          labelHi: chk.labelHi,
          bucket: 'B_SCANNER_UNREAD',
          reasonHi: 'स्रोत का स्कैन अधूरा (PARTIAL/FAILED) होने के कारण इस सेक्शन की पुष्टि नहीं हो सकी।'
        });
      } else {
        notInSource.push({
          key: chk.key,
          labelHi: chk.labelHi,
          bucket: 'C_NOT_IN_SOURCE',
          reasonHi: chk.noteHi || 'पूरी पढ़ी गई स्रोत सामग्री में यह जानकारी उपलब्ध नहीं है।'
        });
      }
    }
  }

  // 2. From fact-by-fact article verification (missed or partial facts)
  for (const entry of params.articleCoverage.entries) {
    if (entry.status === 'missing' || entry.status === 'partial') {
      const k = `${entry.labelHi}: ${entry.value}`;
      if (seenA.has(k)) continue;
      seenA.add(k);
      missingInArticle.push({
        key: `fact_${entry.field}`,
        labelHi: `${entry.labelHi} (${entry.value})`,
        bucket: 'A_MISSING_IN_ARTICLE',
        reasonHi:
          entry.status === 'partial'
            ? 'यह स्रोत तथ्य लेख में केवल आंशिक रूप से आया है।'
            : 'यह तथ्य स्रोत से निकला था लेकिन तैयार लेख में शामिल नहीं हुआ।',
        sourceHintHi: entry.sourceUrl
      });
    }
  }

  // 3. Explicit Scanner-Unread items (pagination, failed PDFs, prompt chunk truncation, JS/paywall)
  for (const missed of params.scanReport.missedContent || []) {
    scannerUnread.push({
      key: 'scan_missed',
      labelHi: 'Scanner सीमा / अधूरा भाग',
      bucket: 'B_SCANNER_UNREAD',
      reasonHi: missed
    });
  }
  for (const note of params.scanReport.linkedPdfNotes || []) {
    if (note.includes('पढ़ा नहीं जा सका') || note.includes('ऑटो-OCR नहीं')) {
      scannerUnread.push({
        key: 'pdf_unread',
        labelHi: 'Linked PDF / दस्तावेज़',
        bucket: 'B_SCANNER_UNREAD',
        reasonHi: note
      });
    }
  }
  if (params.promptTruncated && params.chunksSentToAi < params.chunksTotal) {
    scannerUnread.push({
      key: 'prompt_chunks_skipped',
      labelHi: 'अतिरिक्त Source Chunks AI तक नहीं पहुँचे',
      bucket: 'B_SCANNER_UNREAD',
      reasonHi: `कुल ${params.chunksTotal} में से ${params.chunksSentToAi} chunks AI को भेजे जा सके (आकार सीमा के कारण शेष छोड़े गए)।`
    });
  }

  return {
    missingInArticle: missingInArticle.slice(0, 30),
    scannerUnread: scannerUnread.slice(0, 20),
    notInSource: notInSource.slice(0, 20)
  };
}

/**
 * Builds 4 SEPARATE, HONEST pipeline statuses (never blends everything into one misleading number!).
 */
export function buildFourStagePipelineStatus(params: {
  scanReport: SourceScanReport;
  chunksProcessed: number;
  chunksSentToAi: number;
  promptTruncated: boolean;
  sourceFacts: SourceFactRecord[];
  conflicts: SourceConflictRecord[];
  articleCoverage: ArticleCoverageReport;
  primaryOk: boolean;
  blockedBySite?: boolean;
  rawPipeIssues?: number;
  duplicateLinesRemoved?: number;
  linksCount?: number;
  unsyncedArticleUrlsCount?: number;
}): FourStagePipelineStatus {
  const sr = params.scanReport;

  // 1. Page Fetch Status
  const pageFetchStatus: FourStagePipelineStatus['pageFetchStatus'] = params.blockedBySite
    ? {
        status: 'BLOCKED',
        labelHi: 'पेज ब्लॉक (Blocked)',
        detailHi: sr.incompleteReason || 'वेबसाइट ने CAPTCHA / Paywall / 403 सुरक्षा से पहुँच रोकी।',
        httpStatus: sr.statusCode
      }
    : params.primaryOk && sr.pageOpened
    ? {
        status: 'OPENED',
        labelHi: 'पेज सफलतापूर्वक खुला',
        detailHi: `HTTP ${sr.statusCode || 200} • ${(sr.extractedChars || 0).toLocaleString('en-IN')} अक्षर प्राप्त`,
        httpStatus: sr.statusCode
      }
    : {
        status: 'FAILED',
        labelHi: 'पेज खोलना विफल',
        detailHi: sr.incompleteReason || 'URL लोड नहीं हो सका।',
        httpStatus: sr.statusCode
      };

  // 2. Content Extraction Status (pure DOM/PDF reading health — NOT blended with article quality!)
  const sectionsTotal = sr.sectionsTotal || Math.max(1, sr.headingsCount || 1);
  const sectionsRead = sr.sectionsRead ?? sectionsTotal;
  const sectionsUnread = sr.sectionsUnread ?? Math.max(0, sectionsTotal - sectionsRead);
  const sectionsPartial = params.promptTruncated ? Math.max(0, params.chunksProcessed - params.chunksSentToAi) : 0;

  const extractionIncomplete =
    sr.scanStatus !== 'COMPLETE' || params.promptTruncated || (sr.linkedPdfsFailed || 0) > 0;

  const contentExtractionStatus: FourStagePipelineStatus['contentExtractionStatus'] = {
    status: sr.scanStatus === 'FAILED' ? 'FAILED' : extractionIncomplete ? 'PARTIAL' : 'COMPLETE',
    percent: sr.scanStatus === 'FAILED' ? 0 : Math.min(extractionIncomplete ? 95 : 100, sr.coveragePercent ?? 0),
    labelHi:
      sr.scanStatus === 'FAILED'
        ? 'एक्सट्रैक्शन विफल'
        : extractionIncomplete
        ? 'आंशिक रूप से एक्सट्रैक्ट हुआ'
        : 'पूरी सामग्री एक्सट्रैक्ट हुई',
    detailHi: `सेक्शन: ${sectionsRead}/${sectionsTotal} पढ़े • तालिकाएँ: ${sr.tablesCount} • सूची आइटम: ${sr.listItemsCount} • PDF पढ़े: ${sr.linkedPdfsRead ?? 0}/${sr.pdfsFoundCount} • AI Chunks: ${params.chunksSentToAi}/${params.chunksProcessed}`,
    sectionsTotal,
    sectionsRead,
    sectionsPartial,
    sectionsUnread,
    tablesFound: sr.tablesCount || 0,
    tablesRead: Boolean(sr.tablesRead),
    listItemsFound: sr.listItemsCount || 0,
    listsRead: Boolean(sr.listsRead),
    pdfsFound: sr.pdfsFoundCount || 0,
    pdfsRead: sr.linkedPdfsRead ?? 0,
    extractedChars: sr.extractedChars || 0,
    chunksProcessed: params.chunksProcessed,
    chunksSentToAi: params.chunksSentToAi,
    promptTruncated: params.promptTruncated
  };

  // 3. Fact Extraction Status (based on structured facts + conflicts extracted from ALL chunks)
  const nonUrlFacts = params.sourceFacts.filter((f) => f.field !== 'official_url').length;
  const totalFacts = params.sourceFacts.length;
  const factStatus: FourStagePipelineStatus['factExtractionStatus']['status'] =
    totalFacts === 0 ? 'NONE' : nonUrlFacts >= 4 ? 'COMPLETE' : nonUrlFacts >= 1 ? 'PARTIAL' : 'LIMITED';
  const factPercent =
    totalFacts === 0 ? 0 : Math.min(100, Math.round((Math.min(nonUrlFacts, 8) / 8) * 100));

  const factExtractionStatus: FourStagePipelineStatus['factExtractionStatus'] = {
    status: factStatus,
    percent: factPercent,
    totalFacts,
    conflictsCount: params.conflicts.length,
    labelHi:
      factStatus === 'COMPLETE'
        ? 'मुख्य तथ्य सफलतापूर्वक मिले'
        : factStatus === 'PARTIAL'
        ? 'आंशिक तथ्य मिले'
        : factStatus === 'LIMITED'
        ? 'सीमित तथ्य मिले'
        : 'तथ्य नहीं मिले',
    detailHi: `कुल तथ्य: ${totalFacts} (${nonUrlFacts} मुख्य विवरण) • विरोधाभास: ${params.conflicts.length}`
  };

  // 4. Article Coverage Status (actual post-generation verification of Facts vs Generated Article!)
  const ac = params.articleCoverage;
  const artStatus: FourStagePipelineStatus['articleCoverageStatus']['status'] =
    ac.missingFacts === 0 && ac.partiallyIncludedFacts === 0
      ? 'COMPLETE'
      : ac.coveragePercent >= 70
      ? 'PARTIAL'
      : 'NEEDS_REVIEW';

  const articleCoverageStatus: FourStagePipelineStatus['articleCoverageStatus'] = {
    status: artStatus,
    percent: ac.coveragePercent,
    totalFacts: ac.totalFacts,
    includedFacts: ac.includedFacts,
    partiallyIncludedFacts: ac.partiallyIncludedFacts,
    missingFacts: ac.missingFacts,
    unverifiedFacts: ac.unverifiedFacts,
    labelHi:
      artStatus === 'COMPLETE'
        ? 'सभी स्रोत तथ्य लेख में शामिल'
        : artStatus === 'PARTIAL'
        ? 'अधिकांश तथ्य शामिल — समीक्षा करें'
        : 'कई तथ्य छूटे — संपादन आवश्यक',
    detailHi:
      ac.totalFacts === 0
        ? 'स्रोत से तुलना हेतु कोई निश्चित संख्यात्मक/तिथि तथ्य नहीं था।'
        : `शामिल: ${ac.includedFacts}/${ac.totalFacts} • आंशिक: ${ac.partiallyIncludedFacts} • छूटे: ${ac.missingFacts}`
  };

  const rawPipeIssues = params.rawPipeIssues ?? 0;
  const duplicateLinesRemoved = params.duplicateLinesRemoved ?? 0;
  const linksCount = params.linksCount ?? 0;
  const unsyncedArticleUrlsCount = params.unsyncedArticleUrlsCount ?? 0;

  const isQualityIncomplete =
    pageFetchStatus.status !== 'OPENED' ||
    rawPipeIssues > 0 ||
    ac.missingFacts >= 2 ||
    (linksCount === 0 && unsyncedArticleUrlsCount > 0);
  const needsQualityReview =
    isQualityIncomplete ||
    contentExtractionStatus.status !== 'COMPLETE' ||
    ac.missingFacts > 0 ||
    ac.partiallyIncludedFacts > 0 ||
    params.conflicts.length > 0 ||
    unsyncedArticleUrlsCount > 0;

  const finalQualityStatus: FourStagePipelineStatus['finalQualityStatus'] = isQualityIncomplete
    ? {
        status: 'INCOMPLETE',
        labelHi: 'अधूरा — सुधार आवश्यक',
        detailHi: [
          rawPipeIssues > 0 ? `Raw Pipe: ${rawPipeIssues}` : '',
          ac.missingFacts > 0 ? `छूटे तथ्य: ${ac.missingFacts}` : '',
          linksCount === 0 && unsyncedArticleUrlsCount > 0
            ? `लिंक असिंक्ड: ${unsyncedArticleUrlsCount}`
            : ''
        ]
          .filter(Boolean)
          .join(' • ') || 'प्रकाशन से पहले संपादन करें।',
        rawPipeIssues,
        duplicateLinesRemoved,
        linksCount,
        unsyncedArticleUrlsCount
      }
    : needsQualityReview
    ? {
        status: 'NEEDS_REVIEW',
        labelHi: 'समीक्षा आवश्यक (Needs Review)',
        detailHi: `लिंक: ${linksCount} • डुप्लिकेट हटाए: ${duplicateLinesRemoved} • अंतिम जांच के बाद पब्लिश करें।`,
        rawPipeIssues,
        duplicateLinesRemoved,
        linksCount,
        unsyncedArticleUrlsCount
      }
    : {
        status: 'READY_FOR_REVIEW',
        labelHi: 'स्वच्छ व समीक्षा हेतु तैयार',
        detailHi: `0 Raw Pipe • ${duplicateLinesRemoved} डुप्लिकेट हटे • ${linksCount} सिंक्ड लिंक`,
        rawPipeIssues,
        duplicateLinesRemoved,
        linksCount,
        unsyncedArticleUrlsCount
      };

  return {
    pageFetchStatus,
    contentExtractionStatus,
    factExtractionStatus,
    articleCoverageStatus,
    finalQualityStatus
  };
}
