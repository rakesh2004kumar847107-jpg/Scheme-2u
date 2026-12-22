import * as cheerio from 'cheerio';
import { PDFParse } from 'pdf-parse';
import { assertSafePublicUrl } from './security';

export interface WebpageExtract {
  ok: boolean;
  finalUrl: string;
  statusCode?: number;
  title?: string;
  description?: string;
  textContent: string;
  pdfLinks: string[];
  applyLinks: string[];
  extractedAt: string;
  error?: string;
  blockedBySite?: boolean;
}

export interface PdfExtract {
  ok: boolean;
  finalUrl: string;
  pageCount: number;
  textContent: string;
  base64ForMultimodal?: string;
  isLikelyScanned: boolean;
  extractedAt: string;
  byteLength: number;
  error?: string;
}

const MAX_REDIRECTS = 4;
const FETCH_TIMEOUT_MS = 16000;
const MAX_HTML_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_INLINE_GEMINI_PDF_BYTES = 4 * 1024 * 1024; // 4 MB inline base64 cap

const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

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

export async function safeFetchUrl(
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
        'Accept-Language': 'hi-IN,hi;q=0.9,en-IN;q=0.8,en;q=0.7'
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

function resolveAbsoluteUrl(href: string | undefined, baseUrl: string): string | null {
  if (!href) return null;
  const trimmed = href.trim();
  if (!trimmed || trimmed.startsWith('javascript:') || trimmed.startsWith('mailto:') || trimmed.startsWith('#')) {
    return null;
  }
  try {
    const abs = new URL(trimmed, baseUrl);
    if (abs.protocol === 'https:' || abs.protocol === 'http:') return abs.toString();
    return null;
  } catch {
    return null;
  }
}

export async function fetchOfficialWebpage(rawUrl: string): Promise<WebpageExtract> {
  const extractedAt = new Date().toISOString();
  try {
    const { finalUrl, buffer, contentType } = await safeFetchUrl(rawUrl, {
      accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1',
      maxBytes: MAX_HTML_BYTES
    });

    if (contentType.includes('application/pdf') || buffer.slice(0, 5).toString('ascii') === '%PDF-') {
      return {
        ok: false,
        finalUrl,
        textContent: '',
        pdfLinks: [finalUrl],
        applyLinks: [],
        extractedAt,
        error: 'The provided Website URL points directly to a PDF file. Please enter it in the Notification PDF URL field (or upload the PDF directly).'
      };
    }

    const html = buffer.toString('utf8');
    const $ = cheerio.load(html);

    // Collect useful official PDF & apply links BEFORE stripping DOM noise
    const pdfLinkSet = new Set<string>();
    const applyLinkSet = new Set<string>();
    $('a[href]').each((_idx, el) => {
      const href = $(el).attr('href');
      const linkText = $(el).text().replace(/\s+/g, ' ').trim().toLowerCase();
      const abs = resolveAbsoluteUrl(href, finalUrl);
      if (!abs) return;
      const lowerUrl = abs.toLowerCase();
      if (lowerUrl.includes('.pdf') || linkText.includes('notification') || linkText.includes('advertisement') || linkText.includes('advt')) {
        if (lowerUrl.includes('.pdf')) pdfLinkSet.add(abs);
      }
      if (
        linkText.includes('apply online') ||
        linkText.includes('registration') ||
        linkText.includes('online form') ||
        linkText.includes('आवेदन') ||
        lowerUrl.includes('apply')
      ) {
        applyLinkSet.add(abs);
      }
    });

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

    const lowered = bodyText.toLowerCase();
    const looksBlocked =
      bodyText.length < 120 &&
      (lowered.includes('captcha') ||
        lowered.includes('cloudflare') ||
        lowered.includes('access denied') ||
        lowered.includes('enable javascript'));

    if (looksBlocked || bodyText.length < 60) {
      return {
        ok: false,
        finalUrl,
        title,
        description,
        textContent: bodyText,
        pdfLinks: Array.from(pdfLinkSet).slice(0, 12),
        applyLinks: Array.from(applyLinkSet).slice(0, 8),
        extractedAt,
        blockedBySite: true,
        error:
          'This website did not return readable notification text (it may block automated access, require JavaScript, or show a CAPTCHA). Please provide or upload the official Notification PDF manually.'
      };
    }

    return {
      ok: true,
      finalUrl,
      title,
      description,
      textContent: bodyText.slice(0, 28000),
      pdfLinks: Array.from(pdfLinkSet).slice(0, 15),
      applyLinks: Array.from(applyLinkSet).slice(0, 10),
      extractedAt
    };
  } catch (err: unknown) {
    const e = err as Error & { statusCode?: number };
    const code = e?.statusCode;
    const blocked = code === 401 || code === 403 || code === 429 || code === 503;
    return {
      ok: false,
      finalUrl: rawUrl,
      statusCode: code,
      textContent: '',
      pdfLinks: [],
      applyLinks: [],
      extractedAt,
      blockedBySite: blocked,
      error: blocked
        ? `This official website blocked automated reading (HTTP ${code}). Please download the official Notification PDF and upload it manually or paste its direct PDF URL.`
        : e?.message || 'Could not access the provided official website URL.'
    };
  }
}

export async function extractPdfFromBuffer(buffer: Buffer, sourceLabel: string): Promise<PdfExtract> {
  const extractedAt = new Date().toISOString();
  if (buffer.length > MAX_PDF_BYTES) {
    return {
      ok: false,
      finalUrl: sourceLabel,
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
    return {
      ok: false,
      finalUrl: sourceLabel,
      pageCount: 0,
      textContent: '',
      isLikelyScanned: false,
      extractedAt,
      byteLength: buffer.length,
      error: 'The supplied file or URL is not a valid PDF document.'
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
    const { finalUrl, buffer, contentType } = await safeFetchUrl(rawUrl, {
      accept: 'application/pdf,*/*;q=0.1',
      maxBytes: MAX_PDF_BYTES
    });

    if (
      !contentType.includes('application/pdf') &&
      buffer.slice(0, 5).toString('ascii') !== '%PDF-'
    ) {
      return {
        ok: false,
        finalUrl,
        pageCount: 0,
        textContent: '',
        isLikelyScanned: false,
        extractedAt,
        byteLength: buffer.length,
        error: 'The Notification PDF URL did not return a valid PDF document.'
      };
    }

    return extractPdfFromBuffer(buffer, finalUrl);
  } catch (err: unknown) {
    const e = err as Error & { statusCode?: number };
    return {
      ok: false,
      finalUrl: rawUrl,
      pageCount: 0,
      textContent: '',
      isLikelyScanned: false,
      extractedAt,
      byteLength: 0,
      error: e?.statusCode
        ? `Could not download the PDF (HTTP ${e.statusCode}). Please download it manually and upload it directly in the AI Post Generator.`
        : e?.message || 'Could not download or read the provided PDF URL.'
    };
  }
}
