/**
 * Standalone Step 1 URL Scanner & Source Information Extractor (0 AI tokens!).
 *
 * Performs:
 * - SSRF-protected URL fetch (webpage OR direct PDF)
 * - Pagination reading (up to 3 pages)
 * - Official linked webpage & official PDF extraction (up to 2 pages + up to 2 PDFs)
 * - Deterministic competitor branding / social-link scrubbing
 * - Section-aware overlapping chunking + Fact Ledger & Conflict Detection
 * - Honest SourceScanReport & pre-generation Coverage Summary
 */

import { assertSafePublicUrl } from '../security';
import {
  isOfficialGovDomain,
  matchesPriorityDomain
} from '../geminiService';
import {
  fetchOfficialWebpageCached,
  fetchAndExtractPdf,
  buildSourceScanReport,
  type WebpageExtract,
  type PdfExtract,
  type SourceScanReport,
  type ExtractedImportantLink
} from '../sourceFetcher';
import {
  scrubThirdPartyBranding,
  isPromotionalOrSocialUrl,
  type BrandingRemovalReport
} from './brandingScrubber';
import { randomUUID } from 'node:crypto';
import {
  extractSourceFactsAndConflicts,
  type SourceFactRecord,
  type SourceConflictRecord,
  type SourceTextChunk
} from './chunkedExtractor';
import { isRecognizedOfficialPortalUrl } from '../../src/utils/articleSanitizer';
import {
  buildVerifiedFactLedger,
  buildResearchBrief,
  type VerifiedFactRecord,
  type AiResearchBrief
} from './researcherEngine';

export interface ScannedSourceCheck {
  url: string;
  kind: 'primary_input' | 'official_linked_page' | 'official_linked_pdf' | 'grounded_search';
  ok: boolean;
  statusCode?: number;
  title?: string;
  isOfficialDomain: boolean;
  isPriorityDomain: boolean;
  error?: string;
  extractedChars: number;
}

export interface DetectedSectionPreview {
  key: string;
  labelHi: string;
  status: 'Successfully Extracted' | 'Partially Extracted' | 'Not Available in Source' | 'Unable to Verify';
  hintHi: string;
}

export interface UrlSourceScanSummary {
  scanId?: string;
  inputUrl: string;
  finalUrl: string;
  pageTitle: string;
  officialDomainConfirmed: boolean;
  scanReport: SourceScanReport;
  sourceChecks: ScannedSourceCheck[];
  sectionPreview: DetectedSectionPreview[];
  facts: SourceFactRecord[];
  verifiedFactLedger?: VerifiedFactRecord[];
  researchBrief?: AiResearchBrief;
  conflicts: SourceConflictRecord[];
  brandingReport: BrandingRemovalReport;
  chunksProcessed: number;
  totalCleanedChars: number;
  relevantLinksCount: number;
  pdfsFoundCount: number;
  pdfsReadCount: number;
}

export interface UrlSourceScanBundle {
  scanId: string;
  summary: UrlSourceScanSummary;
  inputUrl: string;
  resolvedPrimaryUrl: string;
  officialDomainConfirmed: boolean;
  primaryWeb: WebpageExtract | null;
  primaryPdf: PdfExtract | null;
  paginationExtraPages: WebpageExtract[];
  linkedOfficialPages: WebpageExtract[];
  linkedPdfExtracts: PdfExtract[];
  cleanedPrimaryText: string;
  cleanedPrimaryPdfText: string;
  cleanedCombinedSourceText: string;
  pdfAttempts: Array<{ url: string; ok: boolean; error?: string; isLikelyScanned?: boolean }>;
  allRealImportantLinks: ExtractedImportantLink[];
  sourceChecks: ScannedSourceCheck[];
  sourceScanReport: SourceScanReport;
  facts: SourceFactRecord[];
  verifiedFactLedger: VerifiedFactRecord[];
  researchBrief: AiResearchBrief;
  conflicts: SourceConflictRecord[];
  brandingReport: BrandingRemovalReport;
  chunksProcessed: number;
  chunks: SourceTextChunk[];
}

// Short-lived in-memory Scan Session Store so "Generate Post" ALWAYS reuses the exact
// Step 1 scanned bundle instead of silently re-fetching different/incomplete source data.
const SCAN_SESSION_TTL_MS = 30 * 60 * 1000;
const SCAN_SESSION_MAX_ENTRIES = 25;
const scanSessionStore = new Map<string, { expiresAt: number; bundle: UrlSourceScanBundle }>();

function purgeExpiredScanSessions(): void {
  const now = Date.now();
  for (const [id, entry] of scanSessionStore.entries()) {
    if (now > entry.expiresAt) scanSessionStore.delete(id);
  }
}

export function saveScanSession(bundle: UrlSourceScanBundle): void {
  purgeExpiredScanSessions();
  if (scanSessionStore.size >= SCAN_SESSION_MAX_ENTRIES) {
    const oldestKey = scanSessionStore.keys().next().value;
    if (oldestKey) scanSessionStore.delete(oldestKey);
  }
  scanSessionStore.set(bundle.scanId, {
    expiresAt: Date.now() + SCAN_SESSION_TTL_MS,
    bundle
  });
}

export function getScanSessionById(scanId?: string, expectedUrl?: string): UrlSourceScanBundle | null {
  if (!scanId || typeof scanId !== 'string') return null;
  purgeExpiredScanSessions();
  const entry = scanSessionStore.get(scanId.trim());
  if (!entry) return null;
  if (expectedUrl) {
    const expectedNorm = normalizeLinkKey(expectedUrl);
    const actualNorm = normalizeLinkKey(entry.bundle.inputUrl);
    const resolvedNorm = normalizeLinkKey(entry.bundle.resolvedPrimaryUrl);
    if (expectedNorm && expectedNorm !== actualNorm && expectedNorm !== resolvedNorm) {
      return null;
    }
  }
  return entry.bundle;
}

export function getLatestScanSessionForUrl(articleUrl: string): UrlSourceScanBundle | null {
  purgeExpiredScanSessions();
  const targetNorm = normalizeLinkKey(articleUrl);
  if (!targetNorm) return null;
  let found: UrlSourceScanBundle | null = null;
  for (const entry of scanSessionStore.values()) {
    if (
      normalizeLinkKey(entry.bundle.inputUrl) === targetNorm ||
      normalizeLinkKey(entry.bundle.resolvedPrimaryUrl) === targetNorm
    ) {
      found = entry.bundle;
    }
  }
  return found;
}

function safeHttp(raw?: string | null): string {
  const s = (raw || '').trim();
  if (!s || !/^https?:\/\/[^\s]+$/i.test(s)) return '';
  try {
    const u = new URL(s);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    return u.toString();
  } catch {
    return '';
  }
}

function normalizeLinkKey(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    u.hash = '';
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid']) {
      u.searchParams.delete(key);
    }
    return `${u.protocol}//${u.hostname.toLowerCase().replace(/^www\./, '')}${u.pathname.replace(/\/+$/, '')}${u.searchParams.toString() ? `?${u.searchParams.toString()}` : ''}`;
  } catch {
    return rawUrl.trim().toLowerCase().replace(/\/+$/, '');
  }
}

function isOfficialOrRecognizedBoard(url: string): boolean {
  return isOfficialGovDomain(url) || isRecognizedOfficialPortalUrl(url);
}

function discoverOfficialTargets(web: WebpageExtract): {
  officialPages: string[];
  officialPdfs: string[];
} {
  const pages = new Set<string>();
  const pdfs = new Set<string>();
  const primaryNorm = normalizeLinkKey(web.finalUrl);

  for (const rawPdf of web.pdfLinks || []) {
    const clean = safeHttp(rawPdf);
    if (!clean || isPromotionalOrSocialUrl(clean)) continue;
    if (isOfficialOrRecognizedBoard(clean)) pdfs.add(clean);
  }
  for (const imp of web.importantLinks || []) {
    const clean = safeHttp(imp.url);
    if (!clean || isPromotionalOrSocialUrl(clean)) continue;
    if (normalizeLinkKey(clean) === primaryNorm) continue;
    if ((imp.isDirectPdf || /\.pdf($|\?)/i.test(clean)) && isOfficialOrRecognizedBoard(clean)) {
      pdfs.add(clean);
    } else if (isOfficialOrRecognizedBoard(clean) && !/\.(jpg|jpeg|png|webp|gif|svg|css|js|zip|rar)($|\?)/i.test(clean)) {
      pages.add(clean);
    }
  }
  // Prefer notification/guideline/advt/model-paper PDFs first
  const sortedPdfs = Array.from(pdfs).sort((a, b) => {
    const score = (u: string) =>
      /(notif|advt|advertisement|guideline|brochure|prospectus|circular|notice|syllabus|model)/i.test(u) ? 2 : 0;
    return score(b) - score(a);
  });

  return {
    officialPages: Array.from(pages),
    officialPdfs: sortedPdfs
  };
}

function buildPreGenSectionPreview(
  combinedText: string,
  scanStatus: SourceScanReport['scanStatus'],
  tablesCount: number,
  pdfsReadCount: number
): DetectedSectionPreview[] {
  const src = combinedText || '';
  const specs: Array<{ key: string; labelHi: string; regex: RegExp; extra?: boolean }> = [
    { key: 'dates', labelHi: 'Important Dates (महत्वपूर्ण तिथियाँ)', regex: /(last date|start date|exam date|deadline|अंतिम तिथि|आवेदन तिथि|\b\d{1,2}[/-]\d{1,2}[/-]20\d{2}\b)/i },
    { key: 'eligibility', labelHi: 'Eligibility / Qualification (पात्रता व योग्यता)', regex: /(eligib|qualification|criteria|education|पात्रता|योग्यता|उत्तीर्ण)/i },
    { key: 'age_limit', labelHi: 'Age Limit (आयु सीमा)', regex: /(age\s*limit|minimum\s*age|maximum\s*age|age\s*relax|आयु\s*सीमा|उम्र)/i },
    { key: 'fee', labelHi: 'Application Fee (आवेदन शुल्क)', regex: /(application\s*fee|exam\s*fee|registration\s*fee|आवेदन\s*शुल्क|फीस)/i },
    { key: 'benefits_vacancy', labelHi: 'Benefits / Amount / Vacancy (लाभ, राशि या पद)', regex: /(vacanc|total\s*post|scholarship\s*amount|benefit|stipend|salary|pay\s*scale|रिक्ति|कुल\s*पद|छात्रवृत्ति\s*राशि|वेतनमान|लाभ)/i },
    { key: 'documents', labelHi: 'Required Documents (आवश्यक दस्तावेज़)', regex: /(document|aadhaar|marksheet|certificate|photograph|signature|दस्तावेज़|आधार|प्रमाण\s*पत्र)/i },
    { key: 'process', labelHi: 'Application Process (आवेदन प्रक्रिया)', regex: /(how\s*to\s*apply|apply\s*online|step\s*by\s*step|registration\s*process|आवेदन\s*कैसे\s*करें|आवेदन\s*प्रक्रिया)/i },
    { key: 'selection', labelHi: 'Selection / Exam Process (चयन प्रक्रिया)', regex: /(selection\s*process|merit\s*list|written\s*exam|interview|syllabus|चयन\s*प्रक्रिया|लिखित\s*परीक्षा)/i },
    { key: 'renewal', labelHi: 'Renewal Conditions (नवीनीकरण नियम)', regex: /(renewal|renew\s*application|continue\s*scholarship|नवीनीकरण|रिन्यूअल)/i },
    { key: 'verification_payment', labelHi: 'Verification & Payment / DBT', regex: /(verification|dbt|payment\s*status|pfms|institute\s*verify|district\s*nodal|सत्यापन|भुगतान)/i },
    { key: 'instructions', labelHi: 'Important Instructions (जरूरी निर्देश)', regex: /(instruction|important\s*note|guideline|disclaimer|महत्वपूर्ण\s*निर्देश|जरूरी\s*सूचना)/i },
    { key: 'tables', labelHi: 'Tables (तालिकाएँ)', regex: /\|[^|\n]+\|[^|\n]+\|/, extra: tablesCount > 0 },
    { key: 'pdfs', labelHi: 'Official PDF / Notification', regex: /\.pdf\b/i, extra: pdfsReadCount > 0 }
  ];

  return specs.map((sp) => {
    const found = Boolean(sp.extra) || sp.regex.test(src);
    if (!found) {
      return {
        key: sp.key,
        labelHi: sp.labelHi,
        status: scanStatus === 'COMPLETE' ? 'Not Available in Source' : 'Unable to Verify',
        hintHi:
          scanStatus === 'COMPLETE'
            ? 'पूरी पढ़ी गई Source सामग्री में यह सेक्शन नहीं मिला।'
            : 'स्कैन अधूरा होने के कारण पुष्टि नहीं हो सकी।'
      };
    }
    const snippetMatch = src.match(sp.regex);
    let hintHi = 'Source में उपलब्ध है।';
    if (snippetMatch && typeof snippetMatch.index === 'number') {
      const s = Math.max(0, snippetMatch.index - 20);
      const e = Math.min(src.length, snippetMatch.index + 80);
      hintHi = src.slice(s, e).replace(/\s+/g, ' ').trim();
    }
    return {
      key: sp.key,
      labelHi: sp.labelHi,
      status: scanStatus === 'COMPLETE' ? 'Successfully Extracted' : 'Partially Extracted',
      hintHi
    };
  });
}

function mergeBrandingReports(reports: BrandingRemovalReport[]): BrandingRemovalReport {
  const socialSet = new Set<string>();
  const samples: string[] = [];
  let removedLinesCount = 0;
  let removedLinksCount = 0;
  let competitorDomainFiltered = '';

  for (const r of reports) {
    removedLinesCount += r.removedLinesCount;
    removedLinksCount += r.removedLinksCount;
    if (!competitorDomainFiltered && r.competitorDomainFiltered) {
      competitorDomainFiltered = r.competitorDomainFiltered;
    }
    for (const s of r.removedSocialMentions) socialSet.add(s);
    for (const sample of r.sampleRemovedItems) {
      if (samples.length < 10 && !samples.includes(sample)) samples.push(sample);
    }
  }

  return {
    removedLinesCount,
    removedLinksCount,
    removedSocialMentions: Array.from(socialSet),
    competitorDomainFiltered,
    sampleRemovedItems: samples
  };
}

/**
 * Main standalone URL scan & fact-extraction function (SSRF-safe, 0 AI tokens).
 */
export async function scanUrlSourceBundle(params: {
  articleUrl: string;
}): Promise<UrlSourceScanBundle> {
  const parsedUrl = await assertSafePublicUrl(params.articleUrl);
  const inputUrl = parsedUrl.toString();
  const sourceChecks: ScannedSourceCheck[] = [];
  let primaryWeb: WebpageExtract | null = null;
  let primaryPdf: PdfExtract | null = null;
  const pdfAttempts: Array<{ url: string; ok: boolean; error?: string; isLikelyScanned?: boolean }> = [];
  const linkedPdfExtracts: PdfExtract[] = [];

  // Step 1: Read primary URL (webpage OR direct PDF)
  const looksLikePdf = /\.pdf($|\?)/i.test(inputUrl);
  if (looksLikePdf) {
    primaryPdf = await fetchAndExtractPdf(inputUrl);
    pdfAttempts.push({
      url: primaryPdf.finalUrl || inputUrl,
      ok: primaryPdf.ok,
      error: primaryPdf.error,
      isLikelyScanned: primaryPdf.isLikelyScanned
    });
    sourceChecks.push({
      url: primaryPdf.finalUrl || inputUrl,
      kind: 'primary_input',
      ok: primaryPdf.ok,
      statusCode: primaryPdf.statusCode,
      title: 'Direct PDF Notification',
      isOfficialDomain: isOfficialGovDomain(primaryPdf.finalUrl || inputUrl),
      isPriorityDomain: Boolean(matchesPriorityDomain(primaryPdf.finalUrl || inputUrl)),
      error: primaryPdf.error,
      extractedChars: primaryPdf.textContent.length
    });
  } else {
    primaryWeb = await fetchOfficialWebpageCached(inputUrl);
    sourceChecks.push({
      url: primaryWeb.finalUrl || inputUrl,
      kind: 'primary_input',
      ok: primaryWeb.ok,
      statusCode: primaryWeb.statusCode,
      title: primaryWeb.title,
      isOfficialDomain: isOfficialGovDomain(primaryWeb.finalUrl || inputUrl),
      isPriorityDomain: Boolean(matchesPriorityDomain(primaryWeb.finalUrl || inputUrl)),
      error: primaryWeb.error,
      extractedChars: primaryWeb.textContent.length
    });
    if (!primaryWeb.ok && primaryWeb.pdfLinks?.includes(primaryWeb.finalUrl)) {
      primaryPdf = await fetchAndExtractPdf(primaryWeb.finalUrl);
      primaryWeb = null;
      pdfAttempts.push({
        url: primaryPdf.finalUrl || inputUrl,
        ok: primaryPdf.ok,
        error: primaryPdf.error,
        isLikelyScanned: primaryPdf.isLikelyScanned
      });
      sourceChecks.push({
        url: primaryPdf.finalUrl || inputUrl,
        kind: 'official_linked_pdf',
        ok: primaryPdf.ok,
        statusCode: primaryPdf.statusCode,
        title: 'Direct PDF Document',
        isOfficialDomain: isOfficialGovDomain(primaryPdf.finalUrl || inputUrl),
        isPriorityDomain: Boolean(matchesPriorityDomain(primaryPdf.finalUrl || inputUrl)),
        error: primaryPdf.error,
        extractedChars: primaryPdf.textContent.length
      });
    }
  }

  // Step 2: Follow pagination (up to 3), official linked pages (up to 2), and official PDFs (up to 2)
  const paginationExtraPages: WebpageExtract[] = [];
  const linkedOfficialPages: WebpageExtract[] = [];

  if (primaryWeb?.ok) {
    const nextPages = (primaryWeb.paginationLinks || []).slice(0, 3);
    if (nextPages.length > 0) {
      const pagResults = await Promise.all(nextPages.map((u) => fetchOfficialWebpageCached(u)));
      for (const pg of pagResults) {
        sourceChecks.push({
          url: pg.finalUrl,
          kind: 'official_linked_page',
          ok: pg.ok,
          statusCode: pg.statusCode,
          title: pg.title,
          isOfficialDomain: isOfficialGovDomain(pg.finalUrl),
          isPriorityDomain: Boolean(matchesPriorityDomain(pg.finalUrl)),
          error: pg.error,
          extractedChars: pg.textContent.length
        });
        if (pg.ok && pg.textContent.length >= 60) paginationExtraPages.push(pg);
      }
    }

    const discovered = discoverOfficialTargets(primaryWeb);
    const pageTargets = discovered.officialPages.slice(0, 2);
    if (pageTargets.length > 0) {
      const pageResults = await Promise.all(pageTargets.map((u) => fetchOfficialWebpageCached(u)));
      for (const p of pageResults) {
        sourceChecks.push({
          url: p.finalUrl,
          kind: 'official_linked_page',
          ok: p.ok,
          statusCode: p.statusCode,
          title: p.title,
          isOfficialDomain: isOfficialGovDomain(p.finalUrl),
          isPriorityDomain: Boolean(matchesPriorityDomain(p.finalUrl)),
          error: p.error,
          extractedChars: p.textContent.length
        });
        if (p.ok && p.textContent.length >= 60) linkedOfficialPages.push(p);
      }
    }

    // Attempt top official notification/guideline/syllabus/model-paper PDFs (up to 5 relevant PDFs)
    const maxPdfReads = 5;
    const pdfTargets = discovered.officialPdfs.slice(0, maxPdfReads);
    for (const pdfUrl of pdfTargets) {
      const pdfRes = await fetchAndExtractPdf(pdfUrl);
      pdfAttempts.push({
        url: pdfRes.finalUrl || pdfUrl,
        ok: pdfRes.ok,
        error: pdfRes.error,
        isLikelyScanned: pdfRes.isLikelyScanned
      });
      sourceChecks.push({
        url: pdfRes.finalUrl || pdfUrl,
        kind: 'official_linked_pdf',
        ok: pdfRes.ok,
        statusCode: pdfRes.statusCode,
        title: 'Official Notification PDF',
        isOfficialDomain: isOfficialGovDomain(pdfRes.finalUrl || pdfUrl),
        isPriorityDomain: Boolean(matchesPriorityDomain(pdfRes.finalUrl || pdfUrl)),
        error: pdfRes.error,
        extractedChars: pdfRes.textContent.length
      });
      if (pdfRes.ok && pdfRes.textContent.length >= 60) {
        linkedPdfExtracts.push(pdfRes);
      }
    }
  }

  // Step 3: Scrub competitor branding & social links from ALL extracted sources
  const brandingReports: BrandingRemovalReport[] = [];
  let cleanedPrimaryText = '';
  if (primaryWeb?.ok) {
    const scrub = scrubThirdPartyBranding(primaryWeb.textContent, primaryWeb.finalUrl || inputUrl);
    cleanedPrimaryText = scrub.cleanedText;
    brandingReports.push(scrub.report);
  }
  let cleanedPrimaryPdfText = '';
  if (primaryPdf?.ok) {
    const scrub = scrubThirdPartyBranding(primaryPdf.textContent, primaryPdf.finalUrl || inputUrl);
    cleanedPrimaryPdfText = scrub.cleanedText;
    brandingReports.push(scrub.report);
  }

  const chunkSources: Array<{
    url: string;
    kind: SourceFactRecord['sourceKind'];
    isOfficialSource: boolean;
    text: string;
  }> = [];

  if (cleanedPrimaryText) {
    chunkSources.push({
      url: primaryWeb!.finalUrl || inputUrl,
      kind: 'primary_webpage',
      isOfficialSource: isOfficialGovDomain(primaryWeb!.finalUrl || inputUrl),
      text: cleanedPrimaryText
    });
  }
  if (cleanedPrimaryPdfText) {
    chunkSources.push({
      url: primaryPdf!.finalUrl || inputUrl,
      kind: 'primary_pdf',
      isOfficialSource: isOfficialGovDomain(primaryPdf!.finalUrl || inputUrl),
      text: cleanedPrimaryPdfText
    });
  }
  for (const pg of paginationExtraPages) {
    const scrub = scrubThirdPartyBranding(pg.textContent, pg.finalUrl);
    brandingReports.push(scrub.report);
    chunkSources.push({
      url: pg.finalUrl,
      kind: 'pagination_page',
      isOfficialSource: isOfficialGovDomain(pg.finalUrl),
      text: scrub.cleanedText
    });
  }
  for (const op of linkedOfficialPages) {
    const scrub = scrubThirdPartyBranding(op.textContent, op.finalUrl);
    brandingReports.push(scrub.report);
    chunkSources.push({
      url: op.finalUrl,
      kind: 'official_linked_page',
      isOfficialSource: true,
      text: scrub.cleanedText
    });
  }
  for (const pdf of linkedPdfExtracts) {
    const scrub = scrubThirdPartyBranding(pdf.textContent, pdf.finalUrl);
    brandingReports.push(scrub.report);
    chunkSources.push({
      url: pdf.finalUrl,
      kind: 'official_linked_pdf',
      isOfficialSource: isOfficialGovDomain(pdf.finalUrl),
      text: scrub.cleanedText
    });
  }

  const brandingReport = mergeBrandingReports(brandingReports);
  const cleanedCombinedSourceText = chunkSources.map((s) => s.text).filter(Boolean).join('\n\n');

  // Step 4: Overlapping chunking + deterministic Fact Ledger + Contradiction Detection
  const chunkBundle = extractSourceFactsAndConflicts(chunkSources);

  // Step 5: Collect clean non-social important links
  const allRealImportantLinks: ExtractedImportantLink[] = [];
  const seenUrls = new Set<string>();
  const addLink = (item: ExtractedImportantLink) => {
    const clean = safeHttp(item.url);
    if (!clean || isPromotionalOrSocialUrl(clean)) return;
    const norm = normalizeLinkKey(clean);
    if (!norm || seenUrls.has(norm)) return;
    seenUrls.add(norm);
    allRealImportantLinks.push({
      label: (item.label || 'Important Link').replace(/\s+/g, ' ').trim().slice(0, 140),
      url: clean,
      type: item.type,
      isDirectPdf: item.isDirectPdf || /\.pdf($|\?)/i.test(clean) || undefined
    });
  };
  if (primaryPdf?.ok) {
    addLink({
      label: 'Direct Notification / Document PDF',
      url: primaryPdf.finalUrl || inputUrl,
      type: 'pdf',
      isDirectPdf: true
    });
  }
  for (const imp of primaryWeb?.importantLinks || []) addLink(imp);
  for (const pdf of linkedPdfExtracts) {
    addLink({ label: 'Official Notification PDF', url: pdf.finalUrl, type: 'pdf', isDirectPdf: true });
  }
  for (const pg of [...paginationExtraPages, ...linkedOfficialPages]) {
    for (const imp of (pg.importantLinks || []).slice(0, 10)) addLink(imp);
  }

  // Step 6: Build honest SourceScanReport
  const sourceScanReport = buildSourceScanReport({
    sourceUrl: inputUrl,
    primaryWeb,
    primaryPdf,
    extraPages: paginationExtraPages,
    pdfAttempts
  });

  const resolvedPrimaryUrl = primaryWeb?.finalUrl || primaryPdf?.finalUrl || inputUrl;
  const officialDomainConfirmed =
    isOfficialOrRecognizedBoard(resolvedPrimaryUrl) ||
    sourceChecks.some((c) => c.ok && (c.isOfficialDomain || isRecognizedOfficialPortalUrl(c.url)));

  const sectionPreview = buildPreGenSectionPreview(
    cleanedCombinedSourceText,
    sourceScanReport.scanStatus,
    sourceScanReport.tablesCount,
    sourceScanReport.linkedPdfsRead ?? linkedPdfExtracts.length
  );

  // Build 3-State Verified Fact Ledger & initial Research Brief right at Scan time
  const verifiedFactLedger = buildVerifiedFactLedger({
    facts: chunkBundle.facts,
    conflicts: chunkBundle.conflicts
  });
  const researchBrief = buildResearchBrief({
    topicTitle: primaryWeb?.title || (primaryPdf ? 'Direct PDF Notification' : inputUrl),
    combinedSourceText: cleanedCombinedSourceText,
    verifiedFacts: verifiedFactLedger,
    conflicts: chunkBundle.conflicts,
    scanStatus: sourceScanReport.scanStatus
  });

  const scanId = `scan_${randomUUID().slice(0, 12)}`;
  const bundle: UrlSourceScanBundle = {
    scanId,
    summary: {
      scanId,
      inputUrl,
      finalUrl: resolvedPrimaryUrl,
      pageTitle: primaryWeb?.title || (primaryPdf ? 'Direct PDF Notification' : ''),
      officialDomainConfirmed,
      scanReport: sourceScanReport,
      sourceChecks,
      sectionPreview,
      facts: chunkBundle.facts,
      verifiedFactLedger,
      researchBrief,
      conflicts: chunkBundle.conflicts,
      brandingReport,
      chunksProcessed: chunkBundle.chunksProcessed,
      totalCleanedChars: chunkBundle.totalChars,
      relevantLinksCount: allRealImportantLinks.length,
      pdfsFoundCount: sourceScanReport.pdfsFoundCount,
      pdfsReadCount: sourceScanReport.linkedPdfsRead ?? linkedPdfExtracts.length
    },
    inputUrl,
    resolvedPrimaryUrl,
    officialDomainConfirmed,
    primaryWeb,
    primaryPdf,
    paginationExtraPages,
    linkedOfficialPages,
    linkedPdfExtracts,
    cleanedPrimaryText,
    cleanedPrimaryPdfText,
    cleanedCombinedSourceText,
    pdfAttempts,
    allRealImportantLinks,
    sourceChecks,
    sourceScanReport,
    facts: chunkBundle.facts,
    verifiedFactLedger,
    researchBrief,
    conflicts: chunkBundle.conflicts,
    brandingReport,
    chunksProcessed: chunkBundle.chunksProcessed,
    chunks: chunkBundle.chunks
  };

  saveScanSession(bundle);
  return bundle;
}
