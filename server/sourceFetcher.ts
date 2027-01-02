import { createHash } from 'node:crypto';
import * as cheerio from 'cheerio';
import { PDFParse } from 'pdf-parse';
import { assertSafePublicUrl } from './security';

export type SourceFailureCode =
  | 'http_401'
  | 'http_403'
  | 'http_404'
  | 'http_405'
  | 'http_429'
  | 'http_502'
  | 'http_503'
  | 'http_504'
  | 'http_other'
  | 'timeout'
  | 'captcha_or_js_gate'
  | 'tls_cert_expired'
  | 'tls_untrusted_chain'
  | 'tls_hostname_mismatch'
  | 'tls_error'
  | 'connection_reset'
  | 'dns_error'
  | 'ssrf_blocked'
  | 'invalid_pdf'
  | 'oversized_file'
  | 'redirect_error'
  | 'network_error';

export interface DiscoveredLink {
  url: string;
  text: string;
  contextText: string;
  isPdf: boolean;
  isNoticeSubpage: boolean;
}

export type ImportantLinkType =
  | 'pdf'
  | 'apply'
  | 'admit_card'
  | 'result'
  | 'model_paper'
  | 'answer_key'
  | 'portal'
  | 'guideline'
  | 'official'
  | 'other';

export interface ExtractedImportantLink {
  label: string;
  url: string;
  type: ImportantLinkType;
  isDirectPdf?: boolean;
  verified?: boolean;
}

export type SourceScanStatus = 'COMPLETE' | 'PARTIAL' | 'FAILED';

export interface SourceScanMetrics {
  headingsCount: number;
  paragraphsCount: number;
  tablesCount: number;
  tableRowsCount: number;
  tableColsMax: number;
  listItemsCount: number;
  relevantLinksCount: number;
  pdfsFoundCount: number;
  pdfsAccessedCount: number;
  expandableSectionsCount: number;
  paginationPagesFound: number;
  paginationPagesScanned: number;
  extractedChars: number;
  rawDomChars: number;
  truncated: boolean;
  loginOrPaywallDetected: boolean;
  jsRenderedShellSuspected: boolean;
  missingElements: string[];
}

export interface SourceScanReport {
  sourceUrl: string;
  finalUrl: string;
  scanStatus: SourceScanStatus;
  pageOpened: boolean;
  statusCode?: number;
  headingsCount: number;
  paragraphsCount: number;
  tablesCount: number;
  tableRowsCount: number;
  tableColsMax: number;
  listItemsCount: number;
  relevantLinksCount: number;
  pdfsFoundCount: number;
  pdfsAccessedCount: number;
  expandableSectionsCount: number;
  paginationPagesFound: number;
  paginationPagesScanned: number;
  extractedChars: number;
  truncated: boolean;
  missedContent: string[];
  incompleteReason: string;
  checkedAt: string;
  // Real, honest scan coverage metrics (never artificially rounded to 100% on partial/failed scans)
  coveragePercent?: number;
  sectionsTotal?: number;
  sectionsRead?: number;
  sectionsUnread?: number;
  tablesRead?: boolean;
  listsRead?: boolean;
  linkedPdfsAttempted?: number;
  linkedPdfsRead?: number;
  linkedPdfsFailed?: number;
  linkedPdfNotes?: string[];
  accessIssues?: string[];
}

export interface WebpageExtract {
  ok: boolean;
  finalUrl: string;
  statusCode?: number;
  failureCode?: SourceFailureCode;
  isCaptchaOrJsGate?: boolean;
  title?: string;
  description?: string;
  textContent: string;
  pdfLinks: string[];
  applyLinks: string[];
  importantLinks?: ExtractedImportantLink[];
  paginationLinks?: string[];
  discoveredLinks?: DiscoveredLink[];
  scanMetrics?: SourceScanMetrics;
  contentHash?: string;
  extractedAt: string;
  error?: string;
  blockedBySite?: boolean;
}

export interface PdfExtract {
  ok: boolean;
  finalUrl: string;
  statusCode?: number;
  failureCode?: SourceFailureCode;
  isCaptchaOrJsGate?: boolean;
  pageCount: number;
  textContent: string;
  truncated?: boolean;
  base64ForMultimodal?: string;
  isLikelyScanned: boolean;
  extractedAt: string;
  byteLength: number;
  error?: string;
}

const MAX_REDIRECTS = 4;
const FETCH_TIMEOUT_MS = 14000;
const MAX_HTML_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_INLINE_GEMINI_PDF_BYTES = 4 * 1024 * 1024; // 4 MB inline base64 cap

const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

// Polite short-lived cache for HTML notice-board index pages during batch runs
const PAGE_CACHE_TTL_MS = 3 * 60 * 1000;
const PAGE_CACHE_MAX_ENTRIES = 30;
const pageCache = new Map<string, { expiresAt: number; data: WebpageExtract }>();

export function clearSourcePageCache(): void {
  pageCache.clear();
}

export function describeFailureCode(code?: SourceFailureCode, statusCode?: number): string {
  switch (code) {
    case 'http_401':
      return 'HTTP 401 — portal requires login/authentication';
    case 'http_403':
      return 'HTTP 403 — portal blocked automated access (WAF/bot protection)';
    case 'http_404':
      return 'HTTP 404 — page or PDF not found at this URL';
    case 'http_405':
      return 'HTTP 405 — Method Not Allowed (remote server rejected the HTTP request method)';
    case 'http_429':
      return 'HTTP 429 — portal rate-limited requests (try again later)';
    case 'http_502':
      return 'HTTP 502 — temporary bad gateway on official server';
    case 'http_503':
      return 'HTTP 503 — official server temporarily unavailable';
    case 'http_504':
      return 'HTTP 504 — official server gateway timeout';
    case 'http_other':
      return `HTTP ${statusCode || 'error'} — official server returned an error response`;
    case 'timeout':
      return 'Timeout — official server did not respond in time';
    case 'captcha_or_js_gate':
      return 'CAPTCHA / JavaScript gate — page requires a browser or human verification';
    case 'tls_cert_expired':
      return 'TLS certificate expired on the official portal (cannot verify securely)';
    case 'tls_untrusted_chain':
      return 'TLS intermediate certificate missing/untrusted on the official portal (cannot verify securely)';
    case 'tls_hostname_mismatch':
      return 'TLS certificate hostname mismatch on the official portal (cannot verify securely)';
    case 'tls_error':
      return 'TLS handshake failed on the official portal';
    case 'connection_reset':
      return 'Connection reset by the official server before response completed';
    case 'dns_error':
      return 'DNS lookup failed — domain could not be resolved';
    case 'ssrf_blocked':
      return 'URL blocked by private/internal network safety policy';
    case 'invalid_pdf':
      return 'Downloaded file was not a valid PDF document';
    case 'oversized_file':
      return 'Remote file exceeded the maximum allowed download size';
    case 'redirect_error':
      return 'Too many or invalid redirects on the official URL';
    case 'network_error':
      return 'Network error while connecting to the official portal';
    default:
      return statusCode ? `HTTP ${statusCode}` : 'Source could not be accessed';
  }
}

export function classifyHttpStatus(statusCode: number): SourceFailureCode {
  if (statusCode === 401) return 'http_401';
  if (statusCode === 403) return 'http_403';
  if (statusCode === 404) return 'http_404';
  if (statusCode === 405) return 'http_405';
  if (statusCode === 429) return 'http_429';
  if (statusCode === 502) return 'http_502';
  if (statusCode === 503) return 'http_503';
  if (statusCode === 504) return 'http_504';
  return 'http_other';
}

export function classifyFetchError(err: unknown): {
  statusCode?: number;
  failureCode: SourceFailureCode;
  blockedBySite: boolean;
  isCaptchaOrJsGate: boolean;
  message: string;
} {
  const e = err as {
    name?: string;
    message?: string;
    statusCode?: number;
    cause?: { code?: string; message?: string };
  };
  const status = typeof e?.statusCode === 'number' ? e.statusCode : undefined;
  if (status) {
    const code = classifyHttpStatus(status);
    return {
      statusCode: status,
      failureCode: code,
      blockedBySite: status === 401 || status === 403 || status === 429,
      isCaptchaOrJsGate: false,
      message: describeFailureCode(code, status)
    };
  }

  const msg = String(e?.message || '');
  const lowerMsg = msg.toLowerCase();
  const causeCode = String(e?.cause?.code || '').toUpperCase();
  const causeMsg = String(e?.cause?.message || '').toLowerCase();
  const combined = `${lowerMsg} ${causeMsg} ${causeCode.toLowerCase()}`;

  if (
    lowerMsg.includes('local or internal') ||
    lowerMsg.includes('private, loopback') ||
    lowerMsg.includes('restricted private') ||
    lowerMsg.includes('only http:// and https://') ||
    lowerMsg.includes('embedded credentials')
  ) {
    return {
      failureCode: 'ssrf_blocked',
      blockedBySite: false,
      isCaptchaOrJsGate: false,
      message: describeFailureCode('ssrf_blocked')
    };
  }

  if (lowerMsg.includes('maximum allowed size')) {
    return {
      failureCode: 'oversized_file',
      blockedBySite: false,
      isCaptchaOrJsGate: false,
      message: describeFailureCode('oversized_file')
    };
  }

  if (lowerMsg.includes('redirect')) {
    return {
      failureCode: 'redirect_error',
      blockedBySite: false,
      isCaptchaOrJsGate: false,
      message: describeFailureCode('redirect_error')
    };
  }

  if (
    e?.name === 'TimeoutError' ||
    e?.name === 'AbortError' ||
    combined.includes('timeout') ||
    combined.includes('aborted')
  ) {
    return {
      failureCode: 'timeout',
      blockedBySite: false,
      isCaptchaOrJsGate: false,
      message: describeFailureCode('timeout')
    };
  }

  if (causeCode === 'CERT_HAS_EXPIRED' || combined.includes('certificate has expired')) {
    return {
      failureCode: 'tls_cert_expired',
      blockedBySite: false,
      isCaptchaOrJsGate: false,
      message: describeFailureCode('tls_cert_expired')
    };
  }

  if (
    causeCode === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' ||
    causeCode === 'SELF_SIGNED_CERT_IN_CHAIN' ||
    causeCode === 'DEPTH_ZERO_SELF_SIGNED_CERT' ||
    causeCode === 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY' ||
    combined.includes('unable to verify the first certificate')
  ) {
    return {
      failureCode: 'tls_untrusted_chain',
      blockedBySite: false,
      isCaptchaOrJsGate: false,
      message: describeFailureCode('tls_untrusted_chain')
    };
  }

  if (causeCode === 'ERR_TLS_CERT_ALTNAME_INVALID' || combined.includes('altname')) {
    return {
      failureCode: 'tls_hostname_mismatch',
      blockedBySite: false,
      isCaptchaOrJsGate: false,
      message: describeFailureCode('tls_hostname_mismatch')
    };
  }

  if (causeCode.includes('TLS') || causeCode.includes('SSL') || causeCode.includes('CERT')) {
    return {
      failureCode: 'tls_error',
      blockedBySite: false,
      isCaptchaOrJsGate: false,
      message: describeFailureCode('tls_error')
    };
  }

  if (
    causeCode === 'ECONNRESET' ||
    causeCode === 'UND_ERR_SOCKET' ||
    causeCode === 'EPIPE' ||
    combined.includes('socket disconnected') ||
    combined.includes('socket hang up')
  ) {
    return {
      failureCode: 'connection_reset',
      blockedBySite: false,
      isCaptchaOrJsGate: false,
      message: describeFailureCode('connection_reset')
    };
  }

  if (
    causeCode === 'ENOTFOUND' ||
    causeCode === 'EAI_AGAIN' ||
    lowerMsg.includes('could not resolve domain')
  ) {
    return {
      failureCode: 'dns_error',
      blockedBySite: false,
      isCaptchaOrJsGate: false,
      message: describeFailureCode('dns_error')
    };
  }

  return {
    failureCode: 'network_error',
    blockedBySite: false,
    isCaptchaOrJsGate: false,
    message: msg ? `${describeFailureCode('network_error')} (${msg.slice(0, 120)})` : describeFailureCode('network_error')
  };
}

function detectCaptchaOrJsGate(htmlLower: string, textLower: string, textLen: number): boolean {
  const captchaSignals = [
    'cf-browser-verification',
    'cf_chl_opt',
    'just a moment...',
    'attention required! | cloudflare',
    'g-recaptcha',
    'hcaptcha',
    'captcha verification',
    'verify you are human',
    'bot verification',
    'access denied - sucuri'
  ];
  if (textLen < 600 && captchaSignals.some((s) => htmlLower.includes(s) || textLower.includes(s))) {
    return true;
  }
  if (
    textLen < 160 &&
    (textLower.includes('enable javascript') ||
      textLower.includes('please enable cookies') ||
      textLower.includes('access denied') ||
      textLower.includes('captcha') ||
      textLower.includes('cloudflare'))
  ) {
    return true;
  }
  return false;
}

async function readBodyWithLimit(response: Response, maxBytes: number): Promise<Buffer> {
  const contentLength = response.headers.get('content-length');
  if (contentLength) {
    const declared = parseInt(contentLength, 10);
    if (!Number.isNaN(declared) && declared > maxBytes) {
      throw new Error(`Remote file exceeds maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB.`);
    }
  }

  const reader = response.body?.getReader();
  if (!reader) {
    const arr = await response.arrayBuffer();
    if (arr.byteLength > maxBytes) {
      throw new Error(`Remote file exceeds maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB.`);
    }
    return Buffer.from(arr);
  }

  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel();
          throw new Error(`Remote file exceeds maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB.`);
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks);
}

function isRetryableTransientError(err: unknown): boolean {
  const info = classifyFetchError(err);
  return (
    info.failureCode === 'http_502' ||
    info.failureCode === 'http_503' ||
    info.failureCode === 'http_504' ||
    info.failureCode === 'connection_reset'
  );
}

async function safeFetchUrlOnce(
  rawUrl: string,
  opts: { accept: string; maxBytes: number }
): Promise<{ response: Response; finalUrl: string; buffer: Buffer; contentType: string }> {
  let currentUrl = (await assertSafePublicUrl(rawUrl)).toString();

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const resp = await fetch(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': BROWSER_USER_AGENT,
        Accept: opts.accept,
        'Accept-Language': 'hi-IN,hi;q=0.9,en-IN;q=0.8,en;q=0.7',
        'Cache-Control': 'no-cache',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Upgrade-Insecure-Requests': '1',
        Connection: 'keep-alive'
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    });

    if (resp.status >= 300 && resp.status < 400) {
      const location = resp.headers.get('location');
      if (!location) {
        throw new Error(`Redirect response (${resp.status}) did not include a target Location header.`);
      }
      if (hop === MAX_REDIRECTS) {
        throw new Error('Too many redirects while trying to reach the official URL.');
      }
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = (await assertSafePublicUrl(nextUrl)).toString();
      continue;
    }

    if (!resp.ok) {
      const err = new Error(`Website returned HTTP ${resp.status} ${resp.statusText || ''}`.trim()) as Error & {
        statusCode?: number;
      };
      err.statusCode = resp.status;
      throw err;
    }

    const contentType = (resp.headers.get('content-type') || '').toLowerCase();
    const buffer = await readBodyWithLimit(resp, opts.maxBytes);
    return { response: resp, finalUrl: currentUrl, buffer, contentType };
  }

  throw new Error('Failed to fetch URL after following redirects.');
}

export async function safeFetchUrl(
  rawUrl: string,
  opts: { accept: string; maxBytes: number }
): Promise<{ response: Response; finalUrl: string; buffer: Buffer; contentType: string }> {
  try {
    return await safeFetchUrlOnce(rawUrl, opts);
  } catch (err) {
    // At most 1 polite retry strictly for transient 502/503/504 or connection reset.
    // Never retry 401, 403, 404, 429, TLS errors, timeouts, or SSRF blocks.
    if (isRetryableTransientError(err)) {
      await new Promise((r) => setTimeout(r, 1200));
      return await safeFetchUrlOnce(rawUrl, opts);
    }
    throw err;
  }
}

function resolveAbsoluteUrl(href: string | undefined, baseUrl: string): string | null {
  if (!href) return null;
  const trimmed = href.trim();
  if (
    !trimmed ||
    trimmed.startsWith('javascript:') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:') ||
    trimmed.startsWith('#')
  ) {
    return null;
  }
  try {
    const abs = new URL(trimmed, baseUrl);
    if (abs.protocol === 'https:' || abs.protocol === 'http:') {
      abs.hash = '';
      return abs.toString();
    }
    return null;
  } catch {
    return null;
  }
}

const PDF_PATH_REGEX =
  /(\.pdf($|\?)|\/download\/|download\.php|viewpdf|viewfile|viewdocument|getfile|getdocument|download\?|\/circulars\/.*\.pdf|drive\.google\.com\/file\/|drive\.google\.com\/uc\?)/i;
const IMPORTANT_LINK_REGEX =
  /(download|pdf|apply\s*online|apply\s*link|online\s*form|application\s*portal|registration|register|login|admit\s*card|hall\s*ticket|result|merit\s*list|model\s*paper|question\s*paper|sample\s*paper|answer\s*key|syllabus|notification|official\s*notice|notice|guideline|instruction|department|scholarship|official\s*website|official\s*portal|official\s*link|status\s*check|check\s*status|govt?\s*service|आवेदन|रजिस्ट्रेशन|पंजीकरण|डाउनलोड|प्रवेश\s*पत्र|रिजल्ट|परिणाम|मॉडल\s*पेपर|उत्तर\s*कुंजी|आधिकारिक|वेबसाइट|पोर्टल|लॉगिन|सूचना|गाइडलाइन|निर्देश|विभाग|सेवा)/i;
const NOTICE_SUBPAGE_REGEX =
  /(notice|notif|important-notice|latest-update|whats-?new|circular|recruitment|vacancy|advt|advertisement|result|admit|model-?paper|answer-?key|exam-?calendar|calendar|archived-news|archive|scholar|press-release|corrigendum|\/node\/\d+)/i;

const IGNORE_SUBPAGE_REGEX =
  /(logout|sitemap|contact|about-us|\/about|tender|rti|gallery|photo|video|feedback|privacy|disclaimer|terms|accessibility|screen-?reader|facebook\.com|twitter\.com|x\.com|youtube\.com|instagram\.com|linkedin\.com|play\.google\.com|t\.me|whatsapp\.com|api\.whatsapp|pinterest\.com|share\?)/i;

function classifyImportantLinkType(label: string, url: string, isDirectPdf: boolean): ImportantLinkType {
  const combined = `${label} ${url}`.toLowerCase();
  if (/model[\s_-]*paper|question[\s_-]*paper|sample[\s_-]*paper|मॉडल[\s]*पेपर/.test(combined)) {
    return 'model_paper';
  }
  if (/admit[\s_-]*card|hall[\s_-]*ticket|call[\s_-]*letter|प्रवेश[\s]*पत्र/.test(combined)) {
    return 'admit_card';
  }
  if (/answer[\s_-]*key|उत्तर[\s]*कुंजी/.test(combined)) {
    return 'answer_key';
  }
  if (/result|merit[\s_-]*list|cut[\s_-]*off|रिजल्ट|परिणाम/.test(combined)) {
    return 'result';
  }
  if (/apply|registration|online[\s_-]*form|आवेदन/.test(combined)) {
    return 'apply';
  }
  if (/guideline|instruction|prospectus|brochure|syllabus|notification|गाइडलाइन|दिशा/.test(combined)) {
    return isDirectPdf ? 'pdf' : 'guideline';
  }
  if (isDirectPdf) {
    return 'pdf';
  }
  if (/(\.gov\.in|\.nic\.in|\.ac\.in|\.edu\.in)/.test(url.toLowerCase())) {
    if (/portal|login|status|dashboard|student|scholarship/.test(combined)) return 'portal';
    return 'official';
  }
  if (/आधिकारिक\s*वेबसाइट|official\s*website/.test(combined)) return 'official';
  if (/portal|login|status|official|पोर्टल|आधिकारिक/.test(combined)) return 'portal';
  return 'other';
}

export function smartChunkExtractedText(text: string, maxChars: number): string {
  const clean = (text || '').trim();
  if (clean.length <= maxChars) return clean;
  if (maxChars < 4000) return clean.slice(0, maxChars);

  // Always preserve any trailing EXTRACTED PAGE LINKS section intact when present
  const linksMarker = '\n\n## EXTRACTED PAGE LINKS\n';
  const markerIdx = clean.lastIndexOf(linksMarker);
  let body = clean;
  let linksBlock = '';
  if (markerIdx > 0) {
    body = clean.slice(0, markerIdx).trim();
    linksBlock = clean.slice(markerIdx).trim();
    const maxLinksLen = Math.min(linksBlock.length, Math.floor(maxChars * 0.18));
    if (linksBlock.length > maxLinksLen) {
      linksBlock = linksBlock.slice(0, maxLinksLen);
    }
  }

  const budget = maxChars - (linksBlock ? linksBlock.length + 2 : 0) - 220;
  if (body.length <= budget) {
    return linksBlock ? `${body}\n\n${linksBlock}` : body;
  }

  const headLen = Math.floor(budget * 0.5);
  const midLen = Math.floor(budget * 0.22);
  const tailLen = Math.max(0, budget - headLen - midLen);

  const head = body.slice(0, headLen).trim();
  const midStart = Math.max(headLen, Math.floor((body.length - midLen) / 2));
  const mid = body.slice(midStart, midStart + midLen).trim();
  const tail = body.slice(Math.max(midStart + midLen, body.length - tailLen)).trim();

  const stitched = [
    head,
    `\n\n[... मध्य भाग का सारांश (कुल ${body.length} अक्षर) ...]\n\n`,
    mid,
    `\n\n[... पेज का अंतिम महत्वपूर्ण भाग (Instructions / Links / FAQs) ...]\n\n`,
    tail
  ].join('');

  return linksBlock ? `${stitched}\n\n${linksBlock}` : stitched;
}

function getHostnameSafe(urlStr: string): string {
  try {
    return new URL(urlStr).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function computeWebpageContentHash(
  title: string,
  textContent: string,
  importantLinks: ExtractedImportantLink[]
): string {
  const normalizedLinks = importantLinks
    .map((l) => `${l.type}|${l.url.trim()}|${l.label.trim()}`)
    .sort()
    .join('\n');
  return createHash('sha256')
    .update(`${title.trim()}\n---\n${textContent.trim()}\n---\n${normalizedLinks}`)
    .digest('hex');
}

export function extractWebpageContentFromHtml(
  html: string,
  finalUrl: string,
  statusCode = 200
): WebpageExtract {
  const extractedAt = new Date().toISOString();
  const htmlLower = html.toLowerCase();
  const $ = cheerio.load(html);
  const pageHost = getHostnameSafe(finalUrl);
  const isOfficialPageHost = /\.(gov\.in|nic\.in|ac\.in|edu\.in|res\.in)$/i.test(pageHost);

  // FIRST: Strip scripts, styles, ads, popups, comments, related posts, TOC & promo widgets
  // ALWAYS — even when nested inside <main>, <article>, or .entry-content!
  const embeddedNoiseSelector = [
    'script',
    'style',
    'noscript',
    'iframe',
    'svg',
    'canvas',
    'form input[type="hidden"]',
    '.adsbygoogle',
    '.advertisement',
    '.ad-container',
    '.ad-slot',
    '.ad-banner',
    '.share-buttons',
    '.social-share',
    '.sharedaddy',
    '.comments',
    '#comments',
    '.comment-list',
    '.comment-respond',
    '.related-posts',
    '.related-articles',
    '.yarpp-related',
    '.crp_related',
    '.jp-relatedposts',
    '.wp-block-latest-posts',
    '.post-navigation',
    '.prev-next-posts',
    '.author-box',
    '.entry-author',
    '.ez-toc-container',
    '[class*="ez-toc"]',
    '[id*="ez-toc"]',
    '[class*="app-stores"]',
    '[class*="app-widget"]',
    '[class*="preferred-source-widget"]',
    '.popup',
    '.modal-backdrop',
    '.cookie-banner',
    '[aria-hidden="true"]'
  ].join(', ');
  $(embeddedNoiseSelector).remove();

  // Strip outer nav/header/footer/aside/sidebar elements only when not wrapping main/article
  $('nav, aside, .sidebar, .widget-area, footer, header').each((_i, el) => {
    const $node = $(el);
    if ($node.find('main, article').length > 0) return;
    if ($node.closest('main, article').length > 0) return;
    $node.remove();
  });

  // Collect rich official PDF, notice, apply, portal, department & related govt service links
  // WITH anchor + row context — strictly from the cleaned main article!
  const discoveredMap = new Map<string, DiscoveredLink>();
  const importantLinkMap = new Map<string, ExtractedImportantLink>();
  const pdfLinkSet = new Set<string>();
  const applyLinkSet = new Set<string>();

  const $primaryScope = $('article .entry-content, .entry-content, article, main').first();
  const $linkScope = $primaryScope.length > 0 ? $primaryScope : $('body');
  const linkNoiseSelector =
    'nav, header, footer, aside, .sidebar, .widget-area, .related-posts, .related-articles, .comments, #comments, .comment-list, .comment-respond, .adsbygoogle, .advertisement, .ad-container, .ad-banner, .popup, .modal, .share-buttons, .social-share, .breadcrumb, .byline, .entry-meta, .post-meta, .cat-links, .tags-links';

  const promoHostRegex =
    /(link\.biharhelp\.in|google\.com\/preferences|news\.google\.com|play\.google\.com|apps\.apple\.com|t\.me|telegram\.me|whatsapp\.com|api\.whatsapp\.com|chat\.whatsapp\.com|facebook\.com|twitter\.com|x\.com|instagram\.com|youtube\.com|linkedin\.com|pinterest\.com)/i;
  const promoTextRegex =
    /(download\s+(?:our\s+)?android\s+app|download\s+.*mobile\s+app|join\s+(?:our\s+)?telegram|join\s+(?:our\s+)?whatsapp|follow\s+us\s+on|available\s+as\s+preferred\s+source|bihar\s*help\s*mobile\s*app|jobs\s*&\s*शिक्षा\s*से\s*जुड़ी)/i;

  $linkScope.find('a[href]').each((_idx, el) => {
    const $el = $(el);
    // NEVER bypass noise selector even inside <article> or <main>!
    if ($el.closest(linkNoiseSelector).length > 0) {
      return;
    }
    const href = $el.attr('href');
    const abs = resolveAbsoluteUrl(href, finalUrl);
    if (!abs) return;

    const anchorText = $el.text().replace(/\s+/g, ' ').trim();
    const titleAttr = ($el.attr('title') || $el.attr('aria-label') || '').replace(/\s+/g, ' ').trim();
    const linkText = (anchorText || titleAttr).slice(0, 220);

    // Skip promo apps, social channels, Google Preferences, author/home links
    const lowerUrl = abs.toLowerCase();
    if (promoHostRegex.test(lowerUrl) || promoTextRegex.test(linkText)) return;

    // Capture enclosing row/item text so generic "Download" / "Click Here" links keep their label!
    let contextText = '';
    const container = $el.closest('tr, li, .views-row, .notice-item, .list-group-item, p');
    if (container.length > 0) {
      contextText = container.text().replace(/\s+/g, ' ').trim().slice(0, 320);
    }
    if (promoTextRegex.test(contextText) && !/\.(gov\.in|nic\.in|org|edu\.in|ac\.in)\b/i.test(lowerUrl)) {
      return;
    }

    const combined = `${linkText} ${contextText} ${lowerUrl}`.toLowerCase();
    const isDirectPdf =
      /\.pdf($|\?)/i.test(lowerUrl) ||
      PDF_PATH_REGEX.test(lowerUrl);
    const isPdf = isDirectPdf;
    const linkHost = getHostnameSafe(abs);
    const sameHost = linkHost === pageHost;
    const isIgnoredSocial = IGNORE_SUBPAGE_REGEX.test(lowerUrl);

    // CRITICAL ISOLATION: On third-party blog/news sites (non-.gov/.nic/.ac/.edu),
    // skip same-host unrelated article/category/author links unless it's a PDF!
    const isThirdPartySameHostArticle =
      !isOfficialPageHost &&
      !isPdf &&
      (sameHost || (pageHost && linkHost.endsWith(`.${pageHost}`)));
    if (isThirdPartySameHostArticle) {
      return;
    }

    const isNoticeSubpage =
      !isPdf &&
      sameHost &&
      isOfficialPageHost &&
      NOTICE_SUBPAGE_REGEX.test(`${linkText} ${lowerUrl}`) &&
      !isIgnoredSocial;
    const isImportant =
      !isIgnoredSocial &&
      (isPdf ||
        IMPORTANT_LINK_REGEX.test(`${linkText} ${contextText}`) ||
        /\.(gov\.in|nic\.in|ac\.in|edu\.in)\b/i.test(lowerUrl) ||
        (!sameHost && !isThirdPartySameHostArticle && $el.closest('table').length > 0));

    if (isPdf) {
      pdfLinkSet.add(abs);
    }

    if (
      !isIgnoredSocial &&
      (combined.includes('apply online') ||
        combined.includes('online form') ||
        combined.includes('आवेदन') ||
        lowerUrl.includes('apply'))
    ) {
      applyLinkSet.add(abs);
    }

      if (isImportant && abs !== finalUrl) {
        // Build clean human-readable label (prefer meaningful row label over bare "Click Here")
        const isGenericClick = /^(click\s*here|here|link|open|view|download|क्लिक\s*करें|यहाँ\s*क्लिक\s*करें)$/i.test(linkText);
        let cleanLabel = linkText;
        if ((!cleanLabel || isGenericClick) && contextText) {
          cleanLabel = contextText
            .replace(/click\s*here|क्लिक\s*करें/gi, '')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 120);
        }
        if (!cleanLabel) cleanLabel = isPdf ? 'Download PDF' : 'Important Link';
        if (!importantLinkMap.has(abs)) {
          importantLinkMap.set(abs, {
            label: cleanLabel.slice(0, 140),
            url: abs,
            type: classifyImportantLinkType(`${cleanLabel} ${linkText}`, abs, isDirectPdf),
            isDirectPdf: isDirectPdf || undefined
          });
        } else {
          const existingImp = importantLinkMap.get(abs)!;
          if (existingImp.label.length < 10 && cleanLabel.length > existingImp.label.length) {
            existingImp.label = cleanLabel.slice(0, 140);
          }
        }
      }

      if (isPdf || isNoticeSubpage || (isImportant && /model|admit|result|scholarship|guideline|apply/i.test(combined))) {
        const existing = discoveredMap.get(abs);
        if (!existing) {
          discoveredMap.set(abs, {
            url: abs,
            text: linkText,
            contextText,
            isPdf,
            isNoticeSubpage
          });
        } else if (contextText.length > existing.contextText.length) {
          existing.contextText = contextText;
          if (!existing.text && linkText) existing.text = linkText;
        }
      }
    });

    // Prioritize direct PDFs first, then apply/model_paper/admit_card/result/official, capped cleanly
    const priorityOrder: Record<ImportantLinkType, number> = {
      pdf: 1,
      model_paper: 2,
      admit_card: 2,
      result: 2,
      answer_key: 2,
      apply: 3,
      guideline: 4,
      official: 5,
      portal: 5,
      other: 7
    };
    const importantLinks = Array.from(importantLinkMap.values())
      .sort((a, b) => {
        const pDiff = (priorityOrder[a.type] || 8) - (priorityOrder[b.type] || 8);
        if (pDiff !== 0) return pDiff;
        if (Boolean(a.isDirectPdf) !== Boolean(b.isDirectPdf)) return a.isDirectPdf ? -1 : 1;
        return 0;
      })
      .slice(0, 60);

    // Separate PDF links (up to 250) and notice subpage links (up to 45)
    const pdfDiscovered: DiscoveredLink[] = [];
    const subpageDiscovered: DiscoveredLink[] = [];
    for (const item of discoveredMap.values()) {
      if (item.isPdf && pdfDiscovered.length < 250) {
        pdfDiscovered.push(item);
      } else if (item.isNoticeSubpage && subpageDiscovered.length < 45) {
        subpageDiscovered.push(item);
      }
    }
    const discoveredLinks = [...pdfDiscovered, ...subpageDiscovered];

    const title = $('title').first().text().replace(/\s+/g, ' ').trim();
    const description =
      $('meta[name="description"]').attr('content')?.trim() ||
      $('meta[property="og:description"]').attr('content')?.trim() ||
      '';

    // Detect expandable / accordion / tab sections BEFORE extraction (Cheerio reads closed HTML nodes too!)
    const expandableSectionsCount = $(
      'details, [aria-expanded], .accordion-item, .accordion-collapse, .tab-pane, [role="tabpanel"]'
    ).length;

    // Discover same-origin pagination continuation links (never follow login/search/logout)
    const paginationSet = new Set<string>();
    const currentClean = finalUrl.split('#')[0].replace(/\/+$/, '');
    $(
      'a[rel="next"], .pagination a[href], nav[aria-label*="page" i] a[href], .nav-links a[href], .pager a[href], a.next[href]'
    ).each((_i, el) => {
      const $el = $(el);
      const href = $el.attr('href');
      const abs = resolveAbsoluteUrl(href, finalUrl);
      if (!abs) return;
      const absClean = abs.split('#')[0].replace(/\/+$/, '');
      if (absClean === currentClean) return;
      if (getHostnameSafe(abs) !== pageHost) return;
      if (IGNORE_SUBPAGE_REGEX.test(abs.toLowerCase())) return;
      const txt = $el.text().replace(/\s+/g, ' ').trim();
      const rel = ($el.attr('rel') || '').toLowerCase();
      if (
        rel === 'next' ||
        /^(next|next\s*page|अगला|आगे|page\s*[2-9]|[2-5])$/i.test(txt) ||
        /[?&](page|p|paged)=[2-5]\b/i.test(abs)
      ) {
        paginationSet.add(abs);
      }
    });
    const paginationLinks = Array.from(paginationSet).slice(0, 3);

    // Detect login wall / paywall cues & JS-rendered SPA shells honestly (never bypass!)
    const rawScriptCount = $('script').length;
    const hasSpaRootMount =
      $('#root, #__next, #app, [data-reactroot]').filter((_i, el) => $(el).text().trim().length < 120)
        .length > 0;

    // Noise widgets were already stripped above before link extraction; keep <details>, accordions, tables & bottom content intact.

    const missingElements: string[] = [];
    let headingsCount = 0;
    let paragraphsCount = 0;
    let tablesCount = 0;
    let tableRowsCount = 0;
    let tableColsMax = 0;
    let listItemsCount = 0;

    // Build structured text preserving headings, ALL tables/rows/cols, lists, blockquotes & expandable content
    const extractStructuredText = (
      $root: ReturnType<typeof $>,
      trackCounts: boolean
    ): {
      text: string;
      counts: {
        headings: number;
        paragraphs: number;
        tables: number;
        tableRows: number;
        tableColsMax: number;
        listItems: number;
        oversizedTables: number;
      };
    } => {
      const blocks: string[] = [];
      let hCount = 0;
      let pCount = 0;
      let tCount = 0;
      let trCount = 0;
      let tcMax = 0;
      let liCount = 0;
      let oversizedTables = 0;

      $root.find('h1, h2, h3, h4, h5, h6, p, li, dt, dd, figcaption, table, tr, blockquote, summary').each((_i, el) => {
        const tag = (el.tagName || '').toLowerCase();
        const $el = $(el);
        // Skip rows inside tables we already format via the <table> block
        if (tag === 'tr' && $el.closest('table').length > 0) return;
        // Skip paragraphs/lists/definitions nested inside table cells (captured inside table row)
        if ((tag === 'p' || tag === 'li' || tag === 'dt' || tag === 'dd') && $el.closest('table').length > 0) return;
        if (tag === 'table') {
          const allTrs = $el.find('tr');
          const rows: string[] = [];
          allTrs.each((_ri, tr) => {
            const cells: string[] = [];
            $(tr)
              .find('th, td')
              .each((_ci, cell) => {
                const $cell = $(cell);
                let txt = $cell.text().replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
                // Preserve direct <a href="..."> links inside Important Links / Download tables!
                const cellUrls: string[] = [];
                $cell.find('a[href]').each((_ai, aEl) => {
                  const abs = resolveAbsoluteUrl($(aEl).attr('href'), finalUrl);
                  if (abs && !IGNORE_SUBPAGE_REGEX.test(abs.toLowerCase()) && !cellUrls.includes(abs)) {
                    cellUrls.push(abs);
                  }
                });
                if (cellUrls.length > 0) {
                  const urlSuffix = cellUrls.slice(0, 2).join(', ');
                  txt = txt ? `${txt.slice(0, 200)} (${urlSuffix})` : urlSuffix;
                }
                // Preserve positional empty cells so column alignment never shifts!
                cells.push(txt.slice(0, 320));
              });
            if (cells.length > 0 && cells.some(Boolean)) {
              if (cells.length > tcMax) tcMax = cells.length;
              rows.push(cells.join('\u001F'));
            }
          });
          if (rows.length > 0) {
            tCount += 1;
            trCount += rows.length;
            const parsedRows = rows.map((r) => r.split('\u001F'));
            const colWidth = Math.max(1, ...parsedRows.map((r) => r.length));
            const formatRow = (r: string[]) => {
              const padded = [...r];
              while (padded.length < colWidth) padded.push('');
              return `| ${padded.join(' | ')} |`;
            };
            const formatted = parsedRows.map(formatRow);
            const dividerRow = `| ${Array(colWidth).fill('---').join(' | ')} |`;
            const withDivider =
              formatted.length >= 2 && colWidth >= 2
                ? [formatted[0], dividerRow, ...formatted.slice(1)]
                : formatted;
            if (rows.length > 300) {
              oversizedTables += 1;
              blocks.push(withDivider.slice(0, 301).join('\n'));
              blocks.push(`[... ${rows.length - 300} अतिरिक्त तालिका पंक्तियाँ सीमा के कारण छोड़ी गईं]`);
            } else {
              blocks.push(withDivider.join('\n'));
            }
          }
          return;
        }
        const txt = $el.text().replace(/\s+/g, ' ').trim();
        if (!txt || txt.length < 2) return;
        // Skip third-party promotional app/telegram/google-news blocks inside article body
        if (promoTextRegex.test(txt) && txt.length < 180) return;
        if (tag === 'h1') {
          hCount += 1;
          blocks.push(`# ${txt}`);
        } else if (tag === 'h2') {
          hCount += 1;
          blocks.push(`## ${txt}`);
        } else if (tag === 'h3' || tag === 'h4' || tag === 'h5' || tag === 'h6' || tag === 'summary') {
          hCount += 1;
          blocks.push(`### ${txt}`);
        } else if (tag === 'li') {
          liCount += 1;
          blocks.push(`- ${txt}`);
        } else if (tag === 'dt') {
          blocks.push(`**${txt}:**`);
        } else if (tag === 'dd' || tag === 'figcaption') {
          pCount += 1;
          blocks.push(txt);
        } else if (tag === 'blockquote') {
          blocks.push(`> ${txt}`);
        } else {
          pCount += 1;
          blocks.push(txt);
        }
      });
      // Deduplicate immediately repeated consecutive lines
      const deduped: string[] = [];
      for (const b of blocks) {
        if (deduped[deduped.length - 1] !== b) {
          deduped.push(b);
        }
      }
      if (trackCounts) {
        headingsCount = hCount;
        paragraphsCount = pCount;
        tablesCount = tCount;
        tableRowsCount = trCount;
        tableColsMax = tcMax;
        listItemsCount = liCount;
      }
      const joinedParts: string[] = [];
      for (let bi = 0; bi < deduped.length; bi++) {
        const cur = deduped[bi];
        const prev = bi > 0 ? deduped[bi - 1] : '';
        const sep = prev.startsWith('- ') && cur.startsWith('- ') ? '\n' : '\n\n';
        joinedParts.push(bi === 0 ? cur : `${sep}${cur}`);
      }
      return {
        text: joinedParts.join('').trim(),
        counts: {
          headings: hCount,
          paragraphs: pCount,
          tables: tCount,
          tableRows: trCount,
          tableColsMax: tcMax,
          listItems: liCount,
          oversizedTables
        }
      };
    };

    const $main = $('main').first();
    const $article = $('article').first();
    const $entry = $('article .entry-content, .entry-content').first();
    const bodyRes = extractStructuredText($('body'), false);
    const mainRes = $main.length ? extractStructuredText($main, false) : null;
    const articleRes = $article.length ? extractStructuredText($article, false) : null;
    const entryRes = $entry.length ? extractStructuredText($entry, false) : null;

    // Prefer the cleanest complete main article container (.entry-content / <article> / <main>)
    // so sidebars/headers/footers are never mixed in, while ensuring ALL tables stay intact!
    let chosenRes = bodyRes;
    if (
      entryRes &&
      entryRes.text.length >= 400 &&
      entryRes.counts.tables >= (articleRes?.counts.tables ?? 0) &&
      entryRes.counts.tables >= Math.max(1, bodyRes.counts.tables - 0)
    ) {
      chosenRes = entryRes;
    } else if (
      articleRes &&
      articleRes.text.length >= Math.max(400, bodyRes.text.length * 0.65) &&
      articleRes.counts.tables >= bodyRes.counts.tables
    ) {
      chosenRes = articleRes;
    } else if (
      mainRes &&
      mainRes.text.length >= Math.max(400, bodyRes.text.length * 0.7) &&
      mainRes.counts.tables >= bodyRes.counts.tables
    ) {
      chosenRes = mainRes;
    }
    headingsCount = chosenRes.counts.headings;
    paragraphsCount = chosenRes.counts.paragraphs;
    tablesCount = chosenRes.counts.tables;
    tableRowsCount = chosenRes.counts.tableRows;
    tableColsMax = chosenRes.counts.tableColsMax;
    listItemsCount = chosenRes.counts.listItems;

    if (chosenRes.counts.oversizedTables > 0) {
      missingElements.push(
        `${chosenRes.counts.oversizedTables} तालिका(ओं) में 300 से अधिक पंक्तियाँ थीं (अतिरिक्त पंक्तियाँ छोड़ी गईं)`
      );
    }

    const fallbackFlat = ($('body').text() || '')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    // Handle div-heavy Blogspot/ASP.NET/WordPress pages where <p> tags are sparse
    let bodyText =
      chosenRes.text.length >= Math.max(200, fallbackFlat.length * 0.45)
        ? chosenRes.text
        : `${chosenRes.text}\n\n${fallbackFlat}`.trim();

    // Append structured list of discovered official/apply/PDF/download links from the full page (including bottom sections)
    const bottomOfficialLinks: string[] = [];
    for (const item of importantLinks.slice(0, 50)) {
      if (item.url) {
        bottomOfficialLinks.push(
          `- [${item.type.toUpperCase()}${item.isDirectPdf ? '/PDF' : ''}] ${item.label}: ${item.url}`
        );
      }
    }
    if (bottomOfficialLinks.length > 0) {
      bodyText = `${bodyText}\n\n## EXTRACTED PAGE LINKS\n${bottomOfficialLinks.join('\n')}`;
    }

    const MAX_EXTRACTED_CHARS = 120000;
    const rawExtractedLen = bodyText.length;
    const truncated = rawExtractedLen > MAX_EXTRACTED_CHARS;
    if (truncated) {
      missingElements.push(
        `पेज सामग्री बहुत बड़ी थी (${rawExtractedLen} अक्षर) — अधिकतम ${MAX_EXTRACTED_CHARS} अक्षर स्कैन हुए (${rawExtractedLen - MAX_EXTRACTED_CHARS} अक्षर सीमा के बाहर रहे)`
      );
      bodyText = smartChunkExtractedText(bodyText, MAX_EXTRACTED_CHARS);
    }

    const textLower = bodyText.toLowerCase();
    const isCaptchaOrJsGate = detectCaptchaOrJsGate(htmlLower, textLower, bodyText.length);
    const loginOrPaywallDetected =
      /(subscribe to read|sign in to continue|log in to continue|login to view full|members only|paywall|premium content|unlock full article|captcha|verify you are human)/i.test(
        textLower
      ) && bodyText.length < 2500;
    const jsRenderedShellSuspected =
      (hasSpaRootMount && bodyText.length < 280) || (rawScriptCount >= 8 && bodyText.length < 180);

    if (loginOrPaywallDetected) {
      missingElements.push('पेज पर Login / Paywall / CAPTCHA प्रतिबंध का संकेत मिला (बायपास नहीं किया गया)');
    }
    if (jsRenderedShellSuspected) {
      missingElements.push('पेज संभवतः JavaScript (SPA) से रेंडर होता है — पूरा टेक्स्ट स्टैटिक HTML में उपलब्ध नहीं था');
    }

    const scanMetrics: SourceScanMetrics = {
      headingsCount,
      paragraphsCount,
      tablesCount,
      tableRowsCount,
      tableColsMax,
      listItemsCount,
      relevantLinksCount: importantLinks.length,
      pdfsFoundCount: pdfLinkSet.size,
      pdfsAccessedCount: 0,
      expandableSectionsCount,
      paginationPagesFound: paginationLinks.length,
      paginationPagesScanned: 1,
      extractedChars: Math.min(rawExtractedLen, MAX_EXTRACTED_CHARS),
      rawDomChars: fallbackFlat.length,
      truncated,
      loginOrPaywallDetected,
      jsRenderedShellSuspected,
      missingElements
    };

    if (
      isCaptchaOrJsGate ||
      (bodyText.length < 60 && pdfDiscovered.length === 0 && subpageDiscovered.length === 0)
    ) {
      const failCode: SourceFailureCode = 'captcha_or_js_gate';
      return {
        ok: false,
        finalUrl,
        statusCode,
        failureCode: failCode,
        isCaptchaOrJsGate: true,
        title,
        description,
        textContent: bodyText,
        pdfLinks: Array.from(pdfLinkSet).slice(0, 60),
        applyLinks: Array.from(applyLinkSet).slice(0, 15),
        importantLinks,
        paginationLinks,
        discoveredLinks,
        scanMetrics: {
          ...scanMetrics,
          missingElements: [
            ...missingElements,
            'CAPTCHA, JavaScript गेट या खाली पेज के कारण मुख्य सामग्री लोड नहीं हुई'
          ]
        },
        extractedAt,
        blockedBySite: true,
        error: describeFailureCode(failCode, statusCode)
      };
    }

    const finalExtractedText = bodyText.slice(0, MAX_EXTRACTED_CHARS);
    const contentHash = computeWebpageContentHash(title, finalExtractedText, importantLinks);

    return {
      ok: true,
      finalUrl,
      statusCode,
      title,
      description,
      textContent: finalExtractedText,
      pdfLinks: Array.from(pdfLinkSet).slice(0, 100),
      applyLinks: Array.from(applyLinkSet).slice(0, 20),
      importantLinks,
      paginationLinks,
      discoveredLinks,
      scanMetrics,
      contentHash,
      extractedAt
    };
}

export async function fetchOfficialWebpage(rawUrl: string): Promise<WebpageExtract> {
  const extractedAt = new Date().toISOString();
  try {
    const { response, finalUrl, buffer, contentType } = await safeFetchUrl(rawUrl, {
      accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1',
      maxBytes: MAX_HTML_BYTES
    });

    if (contentType.includes('application/pdf') || buffer.slice(0, 5).toString('ascii') === '%PDF-') {
      return {
        ok: false,
        finalUrl,
        statusCode: response.status,
        textContent: '',
        pdfLinks: [finalUrl],
        applyLinks: [],
        discoveredLinks: [
          { url: finalUrl, text: 'Direct PDF', contextText: '', isPdf: true, isNoticeSubpage: false }
        ],
        extractedAt,
        error: 'The provided Website URL points directly to a PDF file. PDF scanning is disabled — please submit the article webpage URL instead.'
      };
    }

    const html = buffer.toString('utf8');
    return extractWebpageContentFromHtml(html, finalUrl, response.status);
  } catch (err: unknown) {
    const info = classifyFetchError(err);
    return {
      ok: false,
      finalUrl: rawUrl,
      statusCode: info.statusCode,
      failureCode: info.failureCode,
      isCaptchaOrJsGate: info.isCaptchaOrJsGate,
      textContent: '',
      pdfLinks: [],
      applyLinks: [],
      importantLinks: [],
      paginationLinks: [],
      discoveredLinks: [],
      extractedAt,
      blockedBySite: info.blockedBySite,
      error: info.message
    };
  }
}

/**
 * Builds an honest SourceScanReport. NEVER marks HTTP 200 alone as COMPLETE —
 * checks truncation, login/paywall/JS gates, skipped pagination, and failed PDFs.
 */
export function buildSourceScanReport(params: {
  sourceUrl: string;
  primaryWeb: WebpageExtract | null;
  primaryPdf: PdfExtract | null;
  extraPages?: WebpageExtract[];
  pdfAttempts?: Array<{ url: string; ok: boolean; error?: string; isLikelyScanned?: boolean }>;
}): SourceScanReport {
  const checkedAt = new Date().toISOString();
  const extraPages = (params.extraPages || []).filter((p) => p.ok);
  const pdfAttempts = params.pdfAttempts || [];
  const pdfsAccessedCount =
    (params.primaryPdf?.ok ? 1 : 0) + pdfAttempts.filter((p) => p.ok).length;

  // Direct PDF source
  if (params.primaryPdf && !params.primaryWeb) {
    const ok = params.primaryPdf.ok && (params.primaryPdf.textContent.length >= 40 || Boolean(params.primaryPdf.base64ForMultimodal));
    const missedContent: string[] = [];
    const accessIssues: string[] = [];
    if (!params.primaryPdf.ok) {
      const msg = params.primaryPdf.error || 'PDF डाउनलोड या पढ़ा नहीं जा सका';
      missedContent.push(msg);
      accessIssues.push(msg);
    } else if (params.primaryPdf.isLikelyScanned && !params.primaryPdf.base64ForMultimodal) {
      missedContent.push('यह स्कैन की गई PDF है — OCR टेक्स्ट पूरा उपलब्ध नहीं है');
    }
    if (params.primaryPdf.truncated) {
      const truncMsg = 'PDF बहुत बड़ी थी — अधिकतम 64,000 अक्षर ही पढ़े जा सके (शेष पृष्ठ सीमा के बाहर रहे)';
      missedContent.push(truncMsg);
      accessIssues.push(truncMsg);
    }
    const scanStatus: SourceScanStatus = !ok
      ? 'FAILED'
      : missedContent.length > 0
      ? 'PARTIAL'
      : 'COMPLETE';
    const totalPages = Math.max(1, params.primaryPdf.pageCount || 1);
    const readPages = !ok
      ? 0
      : params.primaryPdf.isLikelyScanned && !params.primaryPdf.base64ForMultimodal
      ? Math.floor(totalPages * 0.3)
      : params.primaryPdf.truncated
      ? Math.max(1, Math.floor(totalPages * 0.75))
      : totalPages;
    const rawPct = !ok ? 0 : Math.round((readPages / totalPages) * 100);
    const coveragePercent = scanStatus === 'COMPLETE' ? Math.min(100, rawPct) : Math.min(95, rawPct);
    return {
      sourceUrl: params.sourceUrl,
      finalUrl: params.primaryPdf.finalUrl || params.sourceUrl,
      scanStatus,
      pageOpened: params.primaryPdf.ok,
      statusCode: params.primaryPdf.statusCode,
      headingsCount: 0,
      paragraphsCount: params.primaryPdf.textContent ? params.primaryPdf.textContent.split(/\n{2,}/).length : 0,
      tablesCount: 0,
      tableRowsCount: 0,
      tableColsMax: 0,
      listItemsCount: 0,
      relevantLinksCount: 0,
      pdfsFoundCount: 1,
      pdfsAccessedCount: params.primaryPdf.ok ? 1 : 0,
      expandableSectionsCount: 0,
      paginationPagesFound: totalPages,
      paginationPagesScanned: readPages,
      extractedChars: params.primaryPdf.textContent.length,
      truncated: Boolean(params.primaryPdf.truncated),
      missedContent,
      incompleteReason: missedContent.join(' | '),
      checkedAt,
      coveragePercent,
      sectionsTotal: totalPages,
      sectionsRead: readPages,
      sectionsUnread: Math.max(0, totalPages - readPages),
      tablesRead: false,
      listsRead: false,
      linkedPdfsAttempted: 1,
      linkedPdfsRead: params.primaryPdf.ok ? 1 : 0,
      linkedPdfsFailed: params.primaryPdf.ok ? 0 : 1,
      linkedPdfNotes: params.primaryPdf.ok
        ? ['मुख्य आधिकारिक PDF दस्तावेज़ सफलतापूर्वक पढ़ा गया।']
        : [params.primaryPdf.error || 'मुख्य PDF दस्तावेज़ पढ़ा नहीं जा सका।'],
      accessIssues
    };
  }

  const web = params.primaryWeb;
  if (!web || !web.ok) {
    const reason = web?.error || 'पेज खोला नहीं जा सका या कंटेंट एक्सेस ब्लॉक था';
    return {
      sourceUrl: params.sourceUrl,
      finalUrl: web?.finalUrl || params.sourceUrl,
      scanStatus: 'FAILED',
      pageOpened: Boolean(web?.statusCode && web.statusCode >= 200 && web.statusCode < 400),
      statusCode: web?.statusCode,
      headingsCount: web?.scanMetrics?.headingsCount || 0,
      paragraphsCount: web?.scanMetrics?.paragraphsCount || 0,
      tablesCount: web?.scanMetrics?.tablesCount || 0,
      tableRowsCount: web?.scanMetrics?.tableRowsCount || 0,
      tableColsMax: web?.scanMetrics?.tableColsMax || 0,
      listItemsCount: web?.scanMetrics?.listItemsCount || 0,
      relevantLinksCount: web?.scanMetrics?.relevantLinksCount || 0,
      pdfsFoundCount: web?.scanMetrics?.pdfsFoundCount || 0,
      pdfsAccessedCount,
      expandableSectionsCount: web?.scanMetrics?.expandableSectionsCount || 0,
      paginationPagesFound: web?.scanMetrics?.paginationPagesFound || 0,
      paginationPagesScanned: 0,
      extractedChars: web?.textContent?.length || 0,
      truncated: Boolean(web?.scanMetrics?.truncated),
      missedContent: web?.scanMetrics?.missingElements?.length
        ? web.scanMetrics.missingElements
        : [reason],
      incompleteReason: reason,
      checkedAt,
      coveragePercent: 0,
      sectionsTotal: web?.scanMetrics?.headingsCount || 1,
      sectionsRead: 0,
      sectionsUnread: Math.max(1, web?.scanMetrics?.headingsCount || 1),
      tablesRead: false,
      listsRead: false,
      linkedPdfsAttempted: pdfAttempts.length,
      linkedPdfsRead: pdfAttempts.filter((p) => p.ok).length,
      linkedPdfsFailed: pdfAttempts.filter((p) => !p.ok).length,
      linkedPdfNotes: pdfAttempts.map((p) =>
        p.ok ? `पढ़ा गया: ${p.url}` : `पढ़ा नहीं जा सका: ${p.url} (${p.error || 'access failed'})`
      ),
      accessIssues: [reason]
    };
  }

  const m = web.scanMetrics;
  let headingsCount = m?.headingsCount || 0;
  let paragraphsCount = m?.paragraphsCount || 0;
  let tablesCount = m?.tablesCount || 0;
  let tableRowsCount = m?.tableRowsCount || 0;
  let tableColsMax = m?.tableColsMax || 0;
  let listItemsCount = m?.listItemsCount || 0;
  let relevantLinksCount = m?.relevantLinksCount || 0;
  let expandableSectionsCount = m?.expandableSectionsCount || 0;
  let extractedChars = web.textContent.length;
  let truncated = Boolean(m?.truncated);
  const missedContent: string[] = [...(m?.missingElements || [])];
  const accessIssues: string[] = [];

  for (const ep of extraPages) {
    headingsCount += ep.scanMetrics?.headingsCount || 0;
    paragraphsCount += ep.scanMetrics?.paragraphsCount || 0;
    tablesCount += ep.scanMetrics?.tablesCount || 0;
    tableRowsCount += ep.scanMetrics?.tableRowsCount || 0;
    tableColsMax = Math.max(tableColsMax, ep.scanMetrics?.tableColsMax || 0);
    listItemsCount += ep.scanMetrics?.listItemsCount || 0;
    relevantLinksCount += ep.scanMetrics?.relevantLinksCount || 0;
    expandableSectionsCount += ep.scanMetrics?.expandableSectionsCount || 0;
    extractedChars += ep.textContent.length;
    if (ep.scanMetrics?.truncated) truncated = true;
  }

  const paginationPagesFound = m?.paginationPagesFound || 0;
  const paginationPagesScanned = 1 + extraPages.length;
  const unreadPaginationPages = Math.max(0, paginationPagesFound - extraPages.length);
  if (unreadPaginationPages > 0) {
    const msg = `${unreadPaginationPages} पेजिनेशन (Next Page) लिंक स्कैन नहीं हो पाए`;
    missedContent.push(msg);
    accessIssues.push(msg);
  }

  const pdfsFoundCount = m?.pdfsFoundCount || web.pdfLinks?.length || 0;
  const linkedPdfsAttempted = pdfAttempts.length;
  const linkedPdfsRead = pdfAttempts.filter((p) => p.ok).length;
  const linkedPdfsFailed = pdfAttempts.filter((p) => !p.ok).length;
  const linkedPdfNotes: string[] = [];
  for (const att of pdfAttempts) {
    if (att.ok) {
      linkedPdfNotes.push(`लिंक्ड PDF पढ़ा गया: ${att.url}`);
    } else {
      const note = `लिंक्ड PDF पढ़ा नहीं जा सका: ${att.url}${att.error ? ` (${att.error})` : ''}`;
      linkedPdfNotes.push(note);
      accessIssues.push(note);
    }
  }
  if (pdfsFoundCount > 0 && linkedPdfsAttempted === 0) {
    linkedPdfNotes.push(`${pdfsFoundCount} PDF लिंक पेज पर संदर्भ के रूप में मिले (ऑटो-OCR नहीं किया गया)।`);
  }

  if (m?.loginOrPaywallDetected) {
    accessIssues.push('Login / Paywall / CAPTCHA प्रतिबंध का संकेत मिला');
  }
  if (m?.jsRenderedShellSuspected) {
    accessIssues.push('JavaScript (SPA) आधारित पेज — स्टैटिक HTML में पूरा कंटेंट नहीं था');
  }
  if (truncated) {
    accessIssues.push('पेज सामग्री बहुत बड़ी होने के कारण आंशिक (Head + Middle + Bottom) हिस्सा ही पढ़ा गया');
  }

  const hasLowContent = extractedChars < 200 && headingsCount === 0 && paragraphsCount === 0 && tablesCount === 0;
  if (hasLowContent) {
    const msg = 'पेज पर बहुत कम पठनीय टेक्स्ट मिला — हो सकता है मुख्य जानकारी डायनामिक JS/इमेज में हो';
    missedContent.push(msg);
    accessIssues.push(msg);
  }

  // Honest section accounting based on actual DOM headings/tables/pagination read vs missed/truncated
  const hasOversizedTableIssue = missedContent.some((s) => /(?:150|300) से अधिक पंक्तियाँ/i.test(s));
  const rawSectionsTotal = Math.max(
    1,
    headingsCount + unreadPaginationPages + (hasOversizedTableIssue ? 1 : 0)
  );
  let sectionsUnread = unreadPaginationPages + (hasOversizedTableIssue ? 1 : 0);
  if (m?.loginOrPaywallDetected || m?.jsRenderedShellSuspected || hasLowContent) {
    sectionsUnread = Math.max(sectionsUnread, Math.ceil(rawSectionsTotal * 0.5));
  } else if (truncated && headingsCount > 0) {
    sectionsUnread = Math.max(sectionsUnread, Math.max(1, Math.round(headingsCount * 0.15)));
  }
  sectionsUnread = Math.min(rawSectionsTotal, sectionsUnread);
  const sectionsRead = Math.max(0, rawSectionsTotal - sectionsUnread);

  const tablesRead =
    tablesCount > 0 &&
    tableRowsCount > 0 &&
    !hasOversizedTableIssue &&
    !m?.jsRenderedShellSuspected;
  const listsRead = listItemsCount > 0 && !m?.jsRenderedShellSuspected;

  // Weighted real extraction score (0–100) — never blindly 100%
  let score = 0;
  let weightSum = 0;

  // 1. Page open & readable text (weight 35)
  weightSum += 35;
  if (m?.jsRenderedShellSuspected || hasLowContent) {
    score += 10;
  } else if (m?.loginOrPaywallDetected) {
    score += 15;
  } else if (truncated) {
    score += 27;
  } else {
    score += extractedChars >= 400 ? 35 : Math.max(12, Math.round((extractedChars / 400) * 35));
  }

  // 2. Sections/headings read ratio (weight 30)
  weightSum += 30;
  score += Math.round((sectionsRead / rawSectionsTotal) * 30);

  // 3. Tables & lists extraction when present on source page (weight 20)
  if (tablesCount > 0 || listItemsCount > 0) {
    weightSum += 20;
    const tPart = tablesCount > 0 ? (tablesRead ? 10 : 5) : 10;
    const lPart = listItemsCount > 0 ? (listsRead ? 10 : 4) : 10;
    score += tPart + lPart;
  }

  // 4. Linked PDFs attempted (weight 15 when attempted)
  if (linkedPdfsAttempted > 0) {
    weightSum += 15;
    score += Math.round((linkedPdfsRead / linkedPdfsAttempted) * 15);
  }

  const hasUnreadableTable = tablesCount > 0 && !tablesRead;
  const isPartial =
    truncated ||
    Boolean(m?.loginOrPaywallDetected) ||
    Boolean(m?.jsRenderedShellSuspected) ||
    sectionsUnread > 0 ||
    linkedPdfsFailed > 0 ||
    hasUnreadableTable ||
    missedContent.length > 0;

  let coveragePercent = weightSum > 0 ? Math.round((score / weightSum) * 100) : 0;
  coveragePercent = Math.max(0, Math.min(100, coveragePercent));
  // Strict honesty rule: NEVER claim 100% if anything was unread, truncated, failed, or partial!
  if (isPartial) {
    coveragePercent = Math.min(95, coveragePercent);
  }

  return {
    sourceUrl: params.sourceUrl,
    finalUrl: web.finalUrl || params.sourceUrl,
    scanStatus: isPartial ? 'PARTIAL' : 'COMPLETE',
    pageOpened: true,
    statusCode: web.statusCode,
    headingsCount,
    paragraphsCount,
    tablesCount,
    tableRowsCount,
    tableColsMax,
    listItemsCount,
    relevantLinksCount,
    pdfsFoundCount,
    pdfsAccessedCount,
    expandableSectionsCount,
    paginationPagesFound,
    paginationPagesScanned,
    extractedChars,
    truncated,
    missedContent,
    incompleteReason: isPartial ? (missedContent.length > 0 ? missedContent.join(' | ') : accessIssues.join(' | ')) : '',
    checkedAt,
    coveragePercent,
    sectionsTotal: rawSectionsTotal,
    sectionsRead,
    sectionsUnread,
    tablesRead,
    listsRead,
    linkedPdfsAttempted,
    linkedPdfsRead,
    linkedPdfsFailed,
    linkedPdfNotes,
    accessIssues
  };
}

export async function fetchOfficialWebpageCached(rawUrl: string): Promise<WebpageExtract> {
  const key = rawUrl.trim().toLowerCase().replace(/\/+$/, '');
  const now = Date.now();
  const hit = pageCache.get(key);
  if (hit && hit.expiresAt > now) {
    return hit.data;
  }

  const data = await fetchOfficialWebpage(rawUrl);
  // Only cache successful reads and hard TLS/403/404 blocks briefly; do not cache 429/5xx/timeouts
  if (
    data.ok ||
    data.failureCode === 'http_403' ||
    data.failureCode === 'http_404' ||
    data.failureCode === 'tls_cert_expired' ||
    data.failureCode === 'tls_untrusted_chain' ||
    data.failureCode === 'tls_hostname_mismatch'
  ) {
    if (pageCache.size >= PAGE_CACHE_MAX_ENTRIES) {
      const oldest = pageCache.keys().next().value;
      if (oldest) pageCache.delete(oldest);
    }
    pageCache.set(key, { expiresAt: now + PAGE_CACHE_TTL_MS, data });
  }
  return data;
}

export async function extractPdfFromBuffer(buffer: Buffer, sourceLabel: string): Promise<PdfExtract> {
  const extractedAt = new Date().toISOString();
  if (buffer.length > MAX_PDF_BYTES) {
    return {
      ok: false,
      finalUrl: sourceLabel,
      failureCode: 'oversized_file',
      pageCount: 0,
      textContent: '',
      isLikelyScanned: false,
      extractedAt,
      byteLength: buffer.length,
      error: 'Notification PDF exceeds the 10 MB maximum allowed size.'
    };
  }

  // Verify genuine PDF file signature (%PDF-)
  const header = buffer.slice(0, 5).toString('ascii');
  if (header !== '%PDF-') {
    const sampleLower = buffer.slice(0, 2000).toString('utf8').toLowerCase();
    const isGate =
      sampleLower.includes('cloudflare') ||
      sampleLower.includes('captcha') ||
      sampleLower.includes('enable javascript') ||
      sampleLower.includes('access denied');
    return {
      ok: false,
      finalUrl: sourceLabel,
      failureCode: isGate ? 'captcha_or_js_gate' : 'invalid_pdf',
      isCaptchaOrJsGate: isGate,
      pageCount: 0,
      textContent: '',
      isLikelyScanned: false,
      extractedAt,
      byteLength: buffer.length,
      error: isGate
        ? describeFailureCode('captcha_or_js_gate')
        : 'The supplied file or URL is not a valid PDF document.'
    };
  }

  let pageCount = 0;
  let textContent = '';

  let pdfTruncated = false;
  let parser: PDFParse | null = null;
  try {
    parser = new PDFParse({ data: buffer });
    const parsed = await parser.getText();
    pageCount = parsed.total || parsed.pages?.length || 0;
    const formattedPages =
      Array.isArray(parsed.pages) && parsed.pages.length > 0
        ? parsed.pages.map((p) => `[Page ${p.num}]\n${p.text}`).join('\n\n')
        : parsed.text || '';
    const cleanedPdfText = formattedPages
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    pdfTruncated = cleanedPdfText.length > 64000;
    textContent = cleanedPdfText.slice(0, 64000);
  } catch {
    textContent = '';
  } finally {
    if (parser) {
      await parser.destroy().catch(() => {});
    }
  }

  const isLikelyScanned = textContent.replace(/\s+/g, '').length < 180;
  const base64ForMultimodal =
    isLikelyScanned && buffer.length <= MAX_INLINE_GEMINI_PDF_BYTES
      ? buffer.toString('base64')
      : undefined;

  if (isLikelyScanned && !base64ForMultimodal) {
    return {
      ok: false,
      finalUrl: sourceLabel,
      failureCode: 'oversized_file',
      pageCount,
      textContent,
      truncated: pdfTruncated,
      isLikelyScanned: true,
      extractedAt,
      byteLength: buffer.length,
      error:
        'This PDF appears to be scanned/image-only and larger than 4 MB for direct visual reading. Please upload a smaller or text-searchable official notification PDF.'
    };
  }

  return {
    ok: true,
    finalUrl: sourceLabel,
    pageCount,
    textContent,
    truncated: pdfTruncated,
    base64ForMultimodal,
    isLikelyScanned,
    extractedAt,
    byteLength: buffer.length
  };
}

export async function fetchAndExtractPdf(rawUrl: string): Promise<PdfExtract> {
  const extractedAt = new Date().toISOString();
  try {
    const { response, finalUrl, buffer, contentType } = await safeFetchUrl(rawUrl, {
      accept: 'application/pdf,*/*;q=0.1',
      maxBytes: MAX_PDF_BYTES
    });

    if (
      !contentType.includes('application/pdf') &&
      buffer.slice(0, 5).toString('ascii') !== '%PDF-'
    ) {
      const sampleLower = buffer.slice(0, 2000).toString('utf8').toLowerCase();
      const isGate =
        sampleLower.includes('cloudflare') ||
        sampleLower.includes('captcha') ||
        sampleLower.includes('enable javascript') ||
        sampleLower.includes('access denied');
      return {
        ok: false,
        finalUrl,
        statusCode: response.status,
        failureCode: isGate ? 'captcha_or_js_gate' : 'invalid_pdf',
        isCaptchaOrJsGate: isGate,
        pageCount: 0,
        textContent: '',
        isLikelyScanned: false,
        extractedAt,
        byteLength: buffer.length,
        error: isGate
          ? describeFailureCode('captcha_or_js_gate', response.status)
          : 'The Notification PDF URL did not return a valid PDF document.'
      };
    }

    const extracted = await extractPdfFromBuffer(buffer, finalUrl);
    return {
      ...extracted,
      statusCode: response.status
    };
  } catch (err: unknown) {
    const info = classifyFetchError(err);
    return {
      ok: false,
      finalUrl: rawUrl,
      statusCode: info.statusCode,
      failureCode: info.failureCode,
      isCaptchaOrJsGate: info.isCaptchaOrJsGate,
      pageCount: 0,
      textContent: '',
      isLikelyScanned: false,
      extractedAt,
      byteLength: 0,
      error: info.message
    };
  }
}
