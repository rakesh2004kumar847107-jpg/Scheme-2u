import * as cheerio from 'cheerio';
import { PDFParse } from 'pdf-parse';
import { assertSafePublicUrl } from './security';

export type SourceFailureCode =
  | 'http_401'
  | 'http_403'
  | 'http_404'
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
  discoveredLinks?: DiscoveredLink[];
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
        'Cache-Control': 'no-cache'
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

const PDF_PATH_REGEX = /(\.pdf($|\?)|\/download\/|download\.php|viewpdf|viewfile|getfile|getdocument|\/circulars\/.*\.pdf)/i;
const NOTICE_SUBPAGE_REGEX =
  /(notice|notif|important-notice|latest-update|whats-?new|circular|recruitment|vacancy|advt|advertisement|result|exam-?calendar|calendar|archived-news|archive|scholar|press-release|corrigendum|\/node\/\d+)/i;

const IGNORE_SUBPAGE_REGEX =
  /(login|signin|sign-in|register|logout|sitemap|contact|about|tender|rti|gallery|photo|video|feedback|faq|privacy|disclaimer|terms|accessibility|screen-?reader|facebook|twitter|youtube|instagram|linkedin|play\.google|t\.me|whatsapp)/i;

function getHostnameSafe(urlStr: string): string {
  try {
    return new URL(urlStr).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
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
        error: 'The provided Website URL points directly to a PDF file. Please read it via the PDF extractor.'
      };
    }

    const html = buffer.toString('utf8');
    const htmlLower = html.toLowerCase();
    const $ = cheerio.load(html);
    const pageHost = getHostnameSafe(finalUrl);

    // Collect rich official PDF, notice subpage & apply links WITH anchor + row context BEFORE stripping noise
    const discoveredMap = new Map<string, DiscoveredLink>();
    const pdfLinkSet = new Set<string>();
    const applyLinkSet = new Set<string>();

    $('a[href]').each((_idx, el) => {
      const $el = $(el);
      const href = $el.attr('href');
      const abs = resolveAbsoluteUrl(href, finalUrl);
      if (!abs) return;

      const anchorText = $el.text().replace(/\s+/g, ' ').trim();
      const titleAttr = ($el.attr('title') || $el.attr('aria-label') || '').replace(/\s+/g, ' ').trim();
      const linkText = (anchorText || titleAttr).slice(0, 220);

      // Capture enclosing row/item text so generic "Download" links keep their notice title & advt number!
      let contextText = '';
      const container = $el.closest('tr, li, .views-row, .notice-item, .list-group-item, article, p');
      if (container.length > 0) {
        contextText = container.text().replace(/\s+/g, ' ').trim().slice(0, 320);
      }

      const lowerUrl = abs.toLowerCase();
      const combined = `${linkText} ${contextText} ${lowerUrl}`.toLowerCase();
      const isPdf = PDF_PATH_REGEX.test(lowerUrl) || (lowerUrl.includes('.pdf'));
      const sameHost = getHostnameSafe(abs) === pageHost;
      const isNoticeSubpage =
        !isPdf &&
        sameHost &&
        NOTICE_SUBPAGE_REGEX.test(`${linkText} ${lowerUrl}`) &&
        !IGNORE_SUBPAGE_REGEX.test(lowerUrl);

      if (isPdf) {
        pdfLinkSet.add(abs);
      }

      if (
        combined.includes('apply online') ||
        combined.includes('online form') ||
        combined.includes('आवेदन') ||
        lowerUrl.includes('apply')
      ) {
        applyLinkSet.add(abs);
      }

      if (isPdf || isNoticeSubpage) {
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

    // Remove script/style/noisy elements
    $('script, style, noscript, iframe, svg, canvas, form input[type="hidden"]').remove();

    const bodyText = ($('main').text() || $('article').text() || $('body').text() || '')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    const textLower = bodyText.toLowerCase();
    const isCaptchaOrJsGate = detectCaptchaOrJsGate(htmlLower, textLower, bodyText.length);

    if (isCaptchaOrJsGate || (bodyText.length < 60 && pdfDiscovered.length === 0 && subpageDiscovered.length === 0)) {
      const failCode: SourceFailureCode = isCaptchaOrJsGate ? 'captcha_or_js_gate' : 'captcha_or_js_gate';
      return {
        ok: false,
        finalUrl,
        statusCode: response.status,
        failureCode: failCode,
        isCaptchaOrJsGate: true,
        title,
        description,
        textContent: bodyText,
        pdfLinks: Array.from(pdfLinkSet).slice(0, 60),
        applyLinks: Array.from(applyLinkSet).slice(0, 15),
        discoveredLinks,
        extractedAt,
        blockedBySite: true,
        error: describeFailureCode(failCode, response.status)
      };
    }

    return {
      ok: true,
      finalUrl,
      statusCode: response.status,
      title,
      description,
      textContent: bodyText.slice(0, 28000),
      pdfLinks: Array.from(pdfLinkSet).slice(0, 100),
      applyLinks: Array.from(applyLinkSet).slice(0, 15),
      discoveredLinks,
      extractedAt
    };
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
      discoveredLinks: [],
      extractedAt,
      blockedBySite: info.blockedBySite,
      error: info.message
    };
  }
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

  let parser: PDFParse | null = null;
  try {
    parser = new PDFParse({ data: buffer });
    const parsed = await parser.getText();
    pageCount = parsed.total || parsed.pages?.length || 0;
    const formattedPages =
      Array.isArray(parsed.pages) && parsed.pages.length > 0
        ? parsed.pages.map((p) => `[Page ${p.num}]\n${p.text}`).join('\n\n')
        : parsed.text || '';
    textContent = formattedPages
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .slice(0, 32000);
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
