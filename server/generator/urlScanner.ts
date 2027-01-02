/**
 * Standalone Step 1 URL Scanner & Source Information Extractor (0 AI tokens!).
 *
 * STRICT SINGLE-WEBPAGE MODE:
 * - SSRF-protected fetch of ONLY the supplied webpage URL (1 fetch per URL)
 * - NEVER opens, downloads, or scans PDFs, official websites, apply portals, or external links
 * - Preserves all important extracted links (including PDF URLs) as clickable unscanned references
 * - Deterministic competitor branding / social-link scrubbing
 * - Section-aware overlapping chunking + Fact Ledger & Conflict Detection
 * - SHA-256 contentHash for URL + content caching
 */

import { assertSafePublicUrl } from '../security';
import {
  isOfficialGovDomain,
  matchesPriorityDomain
} from '../geminiService';
import {
  fetchOfficialWebpageCached,
  computeWebpageContentHash,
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
  contentHash?: string;
  singlePageMode?: boolean;
}

export interface UrlSourceScanBundle {
  scanId: string;
  summary: UrlSourceScanSummary;
  inputUrl: string;
  resolvedPrimaryUrl: string;
  officialDomainConfirmed: boolean;
  contentHash: string;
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
    { key: 'pdfs', labelHi: 'Official PDF / Notification Link (संरक्षित)', regex: /\.pdf\b/i, extra: pdfsReadCount > 0 }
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
  const primaryPdf: PdfExtract | null = null;
  const pdfAttempts: Array<{ url: string; ok: boolean; error?: string; isLikelyScanned?: boolean }> = [];
  const paginationExtraPages: WebpageExtract[] = [];
  const linkedOfficialPages: WebpageExtract[] = [];
  const linkedPdfExtracts: PdfExtract[] = [];

  // STRICT SINGLE-WEBPAGE MODE: Reject direct PDF URLs instead of downloading/scanning PDFs.
  const looksLikePdf = /\.pdf($|\?)/i.test(inputUrl);
  if (looksLikePdf) {
    sourceChecks.push({
      url: inputUrl,
      kind: 'primary_input',
      ok: false,
      title: 'Direct PDF URL (Not Scanned)',
      isOfficialDomain: isOfficialGovDomain(inputUrl),
      isPriorityDomain: Boolean(matchesPriorityDomain(inputUrl)),
      error: 'PDF फाइल स्कैन नहीं की जाती। कृपया उस वेबपेज का URL दें जिस पर पूरा लेख और PDF लिंक उपलब्ध है।',
      extractedChars: 0
    });
  } else {
    // Step 1: Fetch ONLY the supplied webpage URL (single cached fetch — zero external/PDF calls!)
    primaryWeb = await fetchOfficialWebpageCached(inputUrl);
    const isDirectPdfResponse = !primaryWeb.ok && Boolean(primaryWeb.pdfLinks?.includes(primaryWeb.finalUrl));
    sourceChecks.push({
      url: primaryWeb.finalUrl || inputUrl,
      kind: 'primary_input',
      ok: primaryWeb.ok,
      statusCode: primaryWeb.statusCode,
      title: primaryWeb.title || (isDirectPdfResponse ? 'Direct PDF URL (Not Scanned)' : ''),
      isOfficialDomain: isOfficialGovDomain(primaryWeb.finalUrl || inputUrl),
      isPriorityDomain: Boolean(matchesPriorityDomain(primaryWeb.finalUrl || inputUrl)),
      error: isDirectPdfResponse
        ? 'यह URL सीधे PDF फ़ाइल पर जाता है। PDF स्कैन करना बंद है — कृपया लेख वाला वेबपेज URL दर्ज करें।'
        : primaryWeb.error,
      extractedChars: primaryWeb.textContent.length
    });
  }

  // STRICT NO-EXTERNAL-SCAN RULE:
  // Pagination links, linked official websites, application portals, and linked PDFs are
  // NEVER fetched, downloaded, or scanned. All relevant links found on the supplied webpage
  // remain preserved below as clickable unscanned reference links.

  // Step 2: Scrub competitor branding & social links from the supplied webpage text
  const brandingReports: BrandingRemovalReport[] = [];
  let cleanedPrimaryText = '';
  if (primaryWeb?.ok) {
    const scrub = scrubThirdPartyBranding(primaryWeb.textContent, primaryWeb.finalUrl || inputUrl);
    cleanedPrimaryText = scrub.cleanedText;
    brandingReports.push(scrub.report);
  }
  const cleanedPrimaryPdfText = '';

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

  const brandingReport = mergeBrandingReports(brandingReports);
  const cleanedCombinedSourceText = chunkSources.map((s) => s.text).filter(Boolean).join('\n\n');

  // Step 3: Overlapping chunking + deterministic Fact Ledger + Contradiction Detection
  const chunkBundle = extractSourceFactsAndConflicts(chunkSources);

  // Step 4: Collect & preserve ALL important links from the supplied webpage WITHOUT opening them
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
  for (const imp of primaryWeb?.importantLinks || []) addLink(imp);
  for (const pdfUrl of primaryWeb?.pdfLinks || []) {
    addLink({
      label: 'Official Notification / Document PDF',
      url: pdfUrl,
      type: 'pdf',
      isDirectPdf: true
    });
  }

  const contentHash =
    primaryWeb?.contentHash ||
    computeWebpageContentHash(primaryWeb?.title || '', cleanedCombinedSourceText, allRealImportantLinks);

  // Step 5: Build honest SourceScanReport (single-webpage mode; zero external/PDF attempts)
  const sourceScanReport = buildSourceScanReport({
    sourceUrl: inputUrl,
    primaryWeb,
    primaryPdf: null,
    extraPages: [],
    pdfAttempts: []
  });

  const resolvedPrimaryUrl = primaryWeb?.finalUrl || inputUrl;
  const officialDomainConfirmed =
    isOfficialOrRecognizedBoard(resolvedPrimaryUrl) ||
    sourceChecks.some((c) => c.ok && (c.isOfficialDomain || isRecognizedOfficialPortalUrl(c.url)));

  const sectionPreview = buildPreGenSectionPreview(
    cleanedCombinedSourceText,
    sourceScanReport.scanStatus,
    sourceScanReport.tablesCount,
    sourceScanReport.pdfsFoundCount
  );

  // Build 3-State Verified Fact Ledger & initial Research Brief right at Scan time
  const verifiedFactLedger = buildVerifiedFactLedger({
    facts: chunkBundle.facts,
    conflicts: chunkBundle.conflicts
  });
  const researchBrief = buildResearchBrief({
    topicTitle: primaryWeb?.title || inputUrl,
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
      pageTitle: primaryWeb?.title || '',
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
      pdfsReadCount: 0,
      contentHash,
      singlePageMode: true
    },
    inputUrl,
    resolvedPrimaryUrl,
    officialDomainConfirmed,
    contentHash,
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

  if (primaryWeb?.ok) {
    saveScanSession(bundle);
  }
  return bundle;
}
