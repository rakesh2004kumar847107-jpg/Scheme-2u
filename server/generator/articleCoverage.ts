/**
 * Real Post-Generation Article Coverage Verification, 4-Stage Pipeline Status,
 * and Honest A / B / C Missing Information Classification.
 *
 * Ensures ZERO contradiction between what the Scanner read, what Facts were extracted,
 * and what the generated Scheme 2U Hindi article actually contains.
 */

import type { SourceScanReport } from '../sourceFetcher';
import {
  type SourceFactRecord,
  type SourceConflictRecord,
  EN_MONTHS_SHORT,
  EN_MONTHS_FULL,
  HI_MONTHS_STD,
  HI_MONTHS_ALT,
  parseDateParts,
  toAsciiDigits,
  getSectionHintForField
} from './chunkedExtractor';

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
  status: 'included' | 'partial' | 'missing' | 'ambiguous' | 'conflict' | 'not_applicable' | 'unverified';
  noteHi: string;
  snippet?: string;
  sectionHintHi?: string;
  sourceHeading?: string;
  tableRow?: string;
  articleSectionRefHi?: string;
  classificationStatus?: 'classified' | 'ambiguous';
}

export interface ArticleCoverageReport {
  totalFacts: number;
  includedFacts: number;
  partiallyIncludedFacts: number;
  missingFacts: number;
  ambiguousFacts: number;
  conflictFacts: number;
  notApplicableFacts: number;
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
    ambiguousFacts?: number;
    conflictFacts: number;
    notApplicableFacts: number;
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
    publishEligible?: boolean;
    publishBlockReasonsHi?: string[];
  };
}

function normalizeForMatch(raw: string): string {
  return toAsciiDigits(raw || '')
    .toLowerCase()
    .replace(/,/g, '')
    .replace(/रुपये|रुपया/gi, '')
    .replace(/rs\.?\s*/gi, '')
    .replace(/inr\s*/gi, '')
    .replace(/₹\s*/g, '')
    .replace(/\/-/g, '')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractSingleDateVariants(raw: string): string[] {
  const variants = new Set<string>();
  const norm = normalizeForMatch(raw);
  if (norm) variants.add(norm);

  const p = parseDateParts(raw);
  if (p) {
    const d = String(p.day);
    const d2 = d.padStart(2, '0');
    const m = String(p.month);
    const m2 = m.padStart(2, '0');
    const y = String(p.year);
    variants.add(`${d2}/${m2}/${y}`);
    variants.add(`${d2}-${m2}-${y}`);
    variants.add(`${d2}.${m2}.${y}`);
    variants.add(`${d}/${m}/${y}`);
    variants.add(`${d}-${m}-${y}`);
    const enS = EN_MONTHS_SHORT[p.month];
    const enF = EN_MONTHS_FULL[p.month];
    const hiS = HI_MONTHS_STD[p.month];
    const hiAlts = HI_MONTHS_ALT[p.month] || [];
    for (const mName of [enS, enF, hiS, ...hiAlts].filter(Boolean)) {
      variants.add(`${d} ${mName} ${y}`);
      variants.add(`${d2} ${mName} ${y}`);
      variants.add(`${d} ${mName}`);
      variants.add(`${d2} ${mName}`);
    }
  }
  return Array.from(variants).filter(Boolean);
}

function extractDateVariants(raw: string): string[] {
  const s = toAsciiDigits(raw || '').trim();
  const variants = new Set<string>(extractSingleDateVariants(s));
  const rangeParts = s.split(/\s+(?:to|से)\s+|\s+[–—-]\s+/i);
  if (rangeParts.length === 2) {
    for (const part of rangeParts) {
      for (const v of extractSingleDateVariants(part)) {
        variants.add(v);
      }
    }
  }
  return Array.from(variants).filter(Boolean);
}

function isFieldNotApplicableForTopic(field: string, topicKind?: string): boolean {
  if (!topicKind) return false;
  const nonFeeTopic =
    topicKind === 'model_paper' ||
    topicKind === 'admit_card' ||
    topicKind === 'result' ||
    topicKind === 'answer_key';
  if (nonFeeTopic && ['application_fee', 'fee_last_date', 'correction_date', 'age_limit', 'salary_pay_scale', 'total_vacancies', 'renewal_condition', 'verification_dbt'].includes(field)) {
    return true;
  }
  if (topicKind === 'model_paper' && ['qualification', 'required_documents', 'selection_process'].includes(field)) {
    return true;
  }
  if ((topicKind === 'scholarship' || topicKind === 'scheme') && ['salary_pay_scale', 'total_vacancies', 'advertisement_no'].includes(field)) {
    return true;
  }
  if (topicKind === 'admission' && ['salary_pay_scale', 'age_limit', 'renewal_condition'].includes(field)) {
    return true;
  }
  if (topicKind === 'recruitment' && ['renewal_condition', 'verification_dbt', 'scholarship_amount'].includes(field)) {
    return true;
  }
  return false;
}

function extractMeaningfulTokens(raw: string): string[] {
  return normalizeForMatch(raw)
    .replace(/[^a-z0-9\u0900-\u097f\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

/**
 * Compares EVERY extracted source fact against the generated article's full text + structured fields.
 * Explicitly supports: included, partial, missing, conflict, not_applicable, unverified.
 */
function findArticleSectionHeading(rawArticleBlob: string, matchTerms: string[]): string {
  const cleanTerms = matchTerms.map((t) => normalizeForMatch(t)).filter((t) => t.length >= 2);
  if (cleanTerms.length === 0) return '';
  const lines = (rawArticleBlob || '').split('\n');
  let activeHeading = 'प्रारंभिक परिचय';
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^#{1,4}\s+/.test(line)) {
      activeHeading = line.replace(/^#{1,4}\s+/, '').trim();
      continue;
    }
    const normLine = normalizeForMatch(line);
    if (cleanTerms.some((term) => normLine.includes(term))) {
      return activeHeading;
    }
  }
  return '';
}

export function verifyArticleCoverageAgainstFacts(params: {
  sourceFacts: SourceFactRecord[];
  conflicts?: SourceConflictRecord[];
  topicKind?: string;
  articleTextBlob: string;
  articleImportantUrls: string[];
  officialDomainConfirmed: boolean;
  scanStatus?: SourceScanReport['scanStatus'];
}): ArticleCoverageReport {
  const haystack = normalizeForMatch(params.articleTextBlob);
  const haystackAlphaNum = haystack.replace(/[^a-z0-9\u0900-\u097f]/g, '');
  const urlHaystack = params.articleImportantUrls.map((u) => (u || '').toLowerCase().replace(/\/+$/, ''));
  const conflictFieldSet = new Set((params.conflicts || []).map((c) => c.field));

  const seenKey = new Set<string>();
  const entries: FactCoverageEntry[] = [];

  for (const fact of params.sourceFacts) {
    const valNorm = normalizeForMatch(fact.value);
    if (!valNorm) continue;
    const dedupKey = `${fact.field}|${valNorm}`;
    if (seenKey.has(dedupKey)) continue;
    seenKey.add(dedupKey);

    const sectionHintHi = fact.sectionHintHi || getSectionHintForField(fact.field);
    const commonMeta = {
      sourceHeading: fact.sourceHeading,
      tableRow: fact.tableRow,
      classificationStatus: fact.classificationStatus
    };

    // Explicitly mark topic-irrelevant facts as Not Applicable
    if (isFieldNotApplicableForTopic(fact.field, params.topicKind)) {
      entries.push({
        field: fact.field,
        labelHi: fact.labelHi,
        value: fact.value,
        sourceUrl: fact.sourceUrl,
        isOfficialSource: fact.isOfficialSource,
        status: 'not_applicable',
        noteHi: `यह तथ्य वर्तमान विषय (${params.topicKind}) पर लागू नहीं होता।`,
        snippet: fact.snippet,
        sectionHintHi,
        ...commonMeta
      });
      continue;
    }

    // Explicitly preserve ambiguous facts without guessing or marking them falsely as missing
    if (fact.classificationStatus === 'ambiguous') {
      entries.push({
        field: fact.field,
        labelHi: fact.labelHi,
        value: fact.value,
        sourceUrl: fact.sourceUrl,
        isOfficialSource: fact.isOfficialSource,
        status: 'ambiguous',
        noteHi: 'स्रोत में इस राशि/तथ्य का संदर्भ पूरी तरह स्पष्ट नहीं था — अनुमान से वर्गीकृत नहीं किया गया। Admin समीक्षा आवश्यक।',
        snippet: fact.snippet,
        sectionHintHi,
        ...commonMeta
      });
      continue;
    }

    // Explicitly mark genuinely conflicting facts as Conflict (never falsely demand confirmation!)
    if (conflictFieldSet.has(fact.field)) {
      entries.push({
        field: fact.field,
        labelHi: fact.labelHi,
        value: fact.value,
        sourceUrl: fact.sourceUrl,
        isOfficialSource: fact.isOfficialSource,
        status: 'conflict',
        noteHi: 'स्रोत के विभिन्न हिस्सों में इस तथ्य के अलग-अलग मान मिले — इसे बिना आधिकारिक पुष्टि के लेख में पक्का नहीं किया गया (Admin समीक्षा आवश्यक)।',
        snippet: fact.snippet,
        sectionHintHi,
        ...commonMeta
      });
      continue;
    }

    let matched = false;
    let partial = false;
    let matchTerms: string[] = [fact.value];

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
        matchTerms = [target, host].filter(Boolean);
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
      const rangeParts = toAsciiDigits(fact.value).split(/\s+(?:to|से)\s+|\s+[–—-]\s+/i);
      if (rangeParts.length === 2) {
        const v1 = extractSingleDateVariants(rangeParts[0]).filter((v) => v.length >= 5);
        const v2 = extractSingleDateVariants(rangeParts[1]).filter((v) => v.length >= 5);
        const hit1 = v1.some((v) => haystack.includes(v));
        const hit2 = v2.some((v) => haystack.includes(v));
        if (hit1 && hit2) matched = true;
        else if (hit1 || hit2) partial = true;
        matchTerms = [...v1, ...v2];
      } else {
        const variants = extractDateVariants(fact.value);
        matchTerms = variants.filter((v) => v.length >= 5);
        if (matchTerms.some((v) => haystack.includes(v))) {
          matched = true;
        } else {
          const p = parseDateParts(fact.value);
          if (p) {
            const dStr = String(p.day);
            const yStr = String(p.year);
            if (haystack.includes(yStr) && haystack.includes(HI_MONTHS_STD[p.month])) {
              partial = haystack.includes(dStr);
            }
          }
        }
      }
    } else if (
      fact.field === 'application_fee' ||
      fact.field === 'scholarship_amount' ||
      fact.field === 'total_vacancies' ||
      fact.field === 'advertisement_no' ||
      fact.field === 'salary_pay_scale'
    ) {
      if (fact.field === 'application_fee' && /निः?शुल्क|निशुल्क|कोई\s+आवेदन\s+शुल्क\s+नहीं|free|no\s+fee/i.test(fact.value)) {
        const freeTerms = ['निःशुल्क', 'निशुल्क', 'कोई आवेदन शुल्क नहीं', 'कोई शुल्क नहीं', 'free', '₹0'];
        matchTerms = freeTerms;
        if (freeTerms.some((ft) => haystack.includes(ft.toLowerCase()))) {
          matched = true;
        }
      } else {
        const digitsOnly = valNorm.replace(/[^a-z0-9]/g, '');
        const numMatch = digitsOnly.match(/\d{2,7}/)?.[0] || digitsOnly;
        matchTerms = [numMatch, valNorm].filter(Boolean);
        if (haystack.includes(valNorm) || (numMatch.length >= 2 && haystackAlphaNum.includes(numMatch))) {
          matched = true;
        } else if (fact.field === 'salary_pay_scale') {
          const nums = valNorm.match(/\d{4,7}/g) || [];
          matchTerms = nums;
          if (nums.length > 0 && nums.every((n) => haystack.includes(n))) matched = true;
          else if (nums.some((n) => haystack.includes(n))) partial = true;
        }
      }
    } else if (fact.field === 'age_limit') {
      const nums = toAsciiDigits(fact.value).match(/\d{2}/g) || [];
      matchTerms = nums;
      if (nums.length > 0 && nums.every((n) => haystack.includes(n))) {
        matched = true;
      } else if (nums.some((n) => haystack.includes(n))) {
        partial = true;
      }
    } else if (fact.value.includes(';')) {
      // STRICT ITEM-BY-ITEM check for multi-item bullet lists (Eligibility, Required Documents, etc.)
      const listItems = fact.value
        .split(';')
        .map((s) => s.trim())
        .filter((s) => s.length >= 3);
      if (listItems.length > 0) {
        let coveredItems = 0;
        const hitItemTerms: string[] = [];
        for (const li of listItems) {
          const toks = extractMeaningfulTokens(li);
          if (toks.length === 0) continue;
          const hit = toks.filter((t) => haystack.includes(t)).length;
          if (hit / toks.length >= 0.55) {
            coveredItems += 1;
            hitItemTerms.push(toks[0]);
          }
        }
        const ratio = coveredItems / listItems.length;
        matchTerms = hitItemTerms.length > 0 ? hitItemTerms : extractMeaningfulTokens(fact.value).slice(0, 4);
        if (ratio >= 0.7) matched = true;
        else if (ratio >= 0.3) partial = true;
      }
    } else {
      // Textual facts: check exact value OR strong token overlap (never a lone heading!)
      if (haystack.includes(valNorm)) {
        matched = true;
      } else {
        const tokens = extractMeaningfulTokens(fact.value);
        matchTerms = tokens.slice(0, 5);
        if (tokens.length > 0) {
          const hitCount = tokens.filter((t) => haystack.includes(t)).length;
          const ratio = hitCount / tokens.length;
          if (ratio >= 0.7) matched = true;
          else if (ratio >= 0.35) partial = true;
        }
      }
    }

    const articleSectionRefHi =
      matched || partial ? findArticleSectionHeading(params.articleTextBlob, matchTerms) : '';

    let status: FactCoverageEntry['status'];
    let noteHi: string;
    if (matched) {
      if (!fact.isOfficialSource && !params.officialDomainConfirmed && fact.field !== 'official_url') {
        status = 'included';
        noteHi = 'लेख में शामिल है (स्रोत तृतीय-पक्ष रेफरेंस है — आधिकारिक पुष्टि अलग से दिखाएँ)।';
      } else {
        status = 'included';
        noteHi = 'स्रोत तथ्य लेख में सटीक रूप से शामिल है।';
      }
    } else if (partial) {
      status = 'partial';
      noteHi = `स्रोत तथ्य का केवल आंशिक भाग लेख में मिला — सुझाया सेक्शन: ${sectionHintHi}।`;
    } else if (fact.field === 'official_url' && !fact.isOfficialSource) {
      status = 'unverified';
      noteHi = 'गैर-आधिकारिक URL को स्वतः नहीं जोड़ा गया।';
    } else {
      status = 'missing';
      noteHi = `स्रोत में यह तथ्य मौजूद था लेकिन तैयार लेख में नहीं मिला — सुझाया सेक्शन: ${sectionHintHi}।`;
    }

    entries.push({
      field: fact.field,
      labelHi: fact.labelHi,
      value: fact.value,
      sourceUrl: fact.sourceUrl,
      isOfficialSource: fact.isOfficialSource,
      status,
      noteHi,
      snippet: fact.snippet,
      sectionHintHi,
      articleSectionRefHi,
      ...commonMeta
    });
  }

  const totalFacts = entries.length;
  const includedFacts = entries.filter((e) => e.status === 'included').length;
  const partiallyIncludedFacts = entries.filter((e) => e.status === 'partial').length;
  const missingFacts = entries.filter((e) => e.status === 'missing').length;
  const ambiguousFacts = entries.filter((e) => e.status === 'ambiguous').length;
  const conflictFacts = entries.filter((e) => e.status === 'conflict').length;
  const notApplicableFacts = entries.filter((e) => e.status === 'not_applicable').length;
  const unverifiedFacts = entries.filter((e) => e.status === 'unverified').length;

  // Compute honest coverage strictly over applicable, classified, non-conflicting facts
  const denominator = includedFacts + partiallyIncludedFacts + missingFacts;
  const scanIncomplete = params.scanStatus && params.scanStatus !== 'COMPLETE';
  let coveragePercent =
    denominator === 0
      ? scanIncomplete
        ? 0
        : totalFacts === 0
        ? 0
        : 100
      : Math.round(((includedFacts + partiallyIncludedFacts * 0.5) / denominator) * 100);
  if (scanIncomplete || conflictFacts > 0 || missingFacts > 0) {
    coveragePercent = Math.min(95, coveragePercent);
  }

  return {
    totalFacts,
    includedFacts,
    partiallyIncludedFacts,
    missingFacts,
    ambiguousFacts,
    conflictFacts,
    notApplicableFacts,
    unverifiedFacts,
    coveragePercent: Math.max(0, Math.min(100, coveragePercent)),
    entries: entries.slice(0, 120)
  };
}

/**
 * Classifies missing / incomplete items cleanly into A / B / C buckets so there is ZERO ambiguity:
 * - A (`missingInArticle`): Source में जानकारी मौजूद थी लेकिन Article में छूट गई (या विवाद के कारण पुष्टि शेष है)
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

  // 2. From fact-by-fact article verification (missed, partial, or conflicting facts)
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
            ? `यह स्रोत तथ्य लेख में केवल आंशिक रूप से आया है (सुझाया सेक्शन: ${entry.sectionHintHi || 'संबंधित सेक्शन'})।`
            : `यह तथ्य स्रोत से निकला था लेकिन तैयार लेख में शामिल नहीं हुआ (सुझाया सेक्शन: ${entry.sectionHintHi || 'संबंधित सेक्शन'})।`,
        sourceHintHi: entry.sourceUrl
      });
    } else if (entry.status === 'conflict') {
      const k = `conflict_${entry.field}`;
      if (seenA.has(k)) continue;
      seenA.add(k);
      missingInArticle.push({
        key: `conflict_${entry.field}`,
        labelHi: `${entry.labelHi} (स्रोत विरोधाभास)`,
        bucket: 'A_MISSING_IN_ARTICLE',
        reasonHi: 'स्रोत में इस तथ्य के अलग-अलग मान मिले, इसलिए बिना आधिकारिक पुष्टि के इसे पक्का प्रकाशित नहीं किया गया। कृपया आधिकारिक PDF से सत्यापित करें।',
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
    missingInArticle: missingInArticle.slice(0, 60),
    scannerUnread: scannerUnread.slice(0, 30),
    notInSource: notInSource.slice(0, 30)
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
    detailHi: `सेक्शन: ${sectionsRead}/${sectionsTotal} पढ़े • तालिकाएँ: ${sr.tablesCount} • सूची आइटम: ${sr.listItemsCount} • PDF लिंक सुरक्षित: ${sr.pdfsFoundCount} (स्कैन नहीं) • AI Chunks: ${params.chunksSentToAi}/${params.chunksProcessed}`,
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

  // 4. Article Coverage Status (actual post-generation verification of Facts vs FINAL Article!)
  const ac = params.articleCoverage;
  const artHasNoGap =
    ac.missingFacts === 0 &&
    ac.partiallyIncludedFacts === 0 &&
    ac.conflictFacts === 0 &&
    !extractionIncomplete &&
    ac.totalFacts > 0;
  const artStatus: FourStagePipelineStatus['articleCoverageStatus']['status'] = artHasNoGap
    ? 'COMPLETE'
    : ac.coveragePercent >= 70 && ac.missingFacts <= 1
    ? 'PARTIAL'
    : 'NEEDS_REVIEW';

  const articleCoverageStatus: FourStagePipelineStatus['articleCoverageStatus'] = {
    status: artStatus,
    percent: artHasNoGap ? ac.coveragePercent : Math.min(95, ac.coveragePercent),
    totalFacts: ac.totalFacts,
    includedFacts: ac.includedFacts,
    partiallyIncludedFacts: ac.partiallyIncludedFacts,
    missingFacts: ac.missingFacts,
    ambiguousFacts: ac.ambiguousFacts,
    conflictFacts: ac.conflictFacts,
    notApplicableFacts: ac.notApplicableFacts,
    unverifiedFacts: ac.unverifiedFacts,
    labelHi:
      artStatus === 'COMPLETE'
        ? 'सभी स्रोत तथ्य लेख में शामिल'
        : artStatus === 'PARTIAL'
        ? 'अधिकांश तथ्य शामिल — समीक्षा करें'
        : 'तथ्य छूटे / अधूरा स्रोत — संपादन आवश्यक',
    detailHi:
      ac.totalFacts === 0
        ? 'स्रोत से तुलना हेतु कोई निश्चित संख्यात्मक/तिथि तथ्य नहीं मिला।'
        : `शामिल: ${ac.includedFacts}/${ac.totalFacts} • आंशिक: ${ac.partiallyIncludedFacts} • छूटे: ${ac.missingFacts}${ac.ambiguousFacts > 0 ? ` • संदिग्ध: ${ac.ambiguousFacts}` : ''}${ac.conflictFacts > 0 ? ` • विरोधाभास: ${ac.conflictFacts}` : ''}${ac.notApplicableFacts > 0 ? ` • लागू नहीं: ${ac.notApplicableFacts}` : ''}`
  };

  const rawPipeIssues = params.rawPipeIssues ?? 0;
  const duplicateLinesRemoved = params.duplicateLinesRemoved ?? 0;
  const linksCount = params.linksCount ?? 0;
  const unsyncedArticleUrlsCount = params.unsyncedArticleUrlsCount ?? 0;

  // STRICT PUBLISH ELIGIBILITY GATE:
  // If ANY important fact is missing, NEVER show READY_FOR_REVIEW or publishEligible = true!
  const publishBlockReasonsHi: string[] = [];
  if (pageFetchStatus.status !== 'OPENED') publishBlockReasonsHi.push('स्रोत पेज सफलतापूर्वक नहीं खुला।');
  if (rawPipeIssues > 0) publishBlockReasonsHi.push(`Raw pipe फ़ॉर्मेटिंग त्रुटियाँ: ${rawPipeIssues}`);
  if (ac.missingFacts > 0) publishBlockReasonsHi.push(`${ac.missingFacts} महत्वपूर्ण स्रोत तथ्य लेख में छूटे हैं।`);
  if (linksCount === 0 && unsyncedArticleUrlsCount > 0) publishBlockReasonsHi.push(`${unsyncedArticleUrlsCount} लिंक असिंक्ड हैं।`);

  const isQualityIncomplete = publishBlockReasonsHi.length > 0;
  const needsQualityReview =
    isQualityIncomplete ||
    contentExtractionStatus.status !== 'COMPLETE' ||
    ac.partiallyIncludedFacts > 0 ||
    ac.ambiguousFacts > 0 ||
    ac.conflictFacts > 0 ||
    params.conflicts.length > 0 ||
    unsyncedArticleUrlsCount > 0;

  const finalQualityStatus: FourStagePipelineStatus['finalQualityStatus'] = isQualityIncomplete
    ? {
        status: 'INCOMPLETE',
        labelHi: 'अधूरा — Publish Ready नहीं',
        detailHi: publishBlockReasonsHi.join(' • '),
        rawPipeIssues,
        duplicateLinesRemoved,
        linksCount,
        unsyncedArticleUrlsCount,
        publishEligible: false,
        publishBlockReasonsHi
      }
    : needsQualityReview
    ? {
        status: 'NEEDS_REVIEW',
        labelHi: 'समीक्षा आवश्यक (Needs Review)',
        detailHi: [
          ac.partiallyIncludedFacts > 0 ? `आंशिक तथ्य: ${ac.partiallyIncludedFacts}` : '',
          ac.ambiguousFacts > 0 ? `संदिग्ध तथ्य: ${ac.ambiguousFacts}` : '',
          ac.conflictFacts > 0 ? `विरोधाभास: ${ac.conflictFacts}` : '',
          `सिंक्ड लिंक: ${linksCount}`
        ]
          .filter(Boolean)
          .join(' • '),
        rawPipeIssues,
        duplicateLinesRemoved,
        linksCount,
        unsyncedArticleUrlsCount,
        publishEligible: false,
        publishBlockReasonsHi: ['समीक्षा के बाद पब्लिश करें (आंशिक/संदिग्ध/विरोधाभासी तथ्य मौजूद)।']
      }
    : {
        status: 'READY_FOR_REVIEW',
        labelHi: 'स्वच्छ व समीक्षा हेतु तैयार',
        detailHi: `0 Raw Pipe • ${ac.includedFacts}/${ac.totalFacts} तथ्य शामिल • ${linksCount} सिंक्ड लिंक`,
        rawPipeIssues,
        duplicateLinesRemoved,
        linksCount,
        unsyncedArticleUrlsCount,
        publishEligible: true,
        publishBlockReasonsHi: []
      };

  return {
    pageFetchStatus,
    contentExtractionStatus,
    factExtractionStatus,
    articleCoverageStatus,
    finalQualityStatus
  };
}
