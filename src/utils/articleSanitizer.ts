/**
 * Shared Pure TypeScript Article Sanitizer, Table Repair Engine, Duplicate Cleaner,
 * and Official URL Extractor (used by BOTH server & client so Preview, Draft Save,
 * and Published Post render identically with ZERO raw pipes, divider clutter, chunk
 * metadata, or empty headings!).
 */

export interface ArticleFormattingAudit {
  rawDividerLinesRemoved: number;
  inlineTablesSplit: number;
  emptyHeadingsRemoved: number;
  metadataLinesRemoved: number;
  duplicateLinesRemoved: number;
  malformedPipeLinesRepaired: number;
  remainingRawPipeLines: number;
}

export interface SanitizeArticleResult {
  cleaned: string;
  audit: ArticleFormattingAudit;
}

export interface ExtractedArticleUrl {
  url: string;
  label: string;
  type: 'official' | 'apply' | 'pdf' | 'portal';
  isDirectPdf: boolean;
  isOfficialHost: boolean;
}

const KNOWN_OFFICIAL_BOARD_HOSTS = new Set([
  'biharboardonline.com',
  'secondary.biharboardonline.com',
  'results.biharboardonline.com',
  'seniorsecondary.biharboardonline.com',
  'onlinebseb.in',
  'bsebinteredu.in',
  'ofssbihar.net',
  'ofssbihar.in',
  'pmsonline.bihar.gov.in',
  'medhasoft.bihar.gov.in',
  'bpsc.bihar.gov.in',
  'onlinebpsc.bihar.gov.in',
  'bssc.bihar.gov.in',
  'scholarships.gov.in',
  'nta.ac.in',
  'exams.nta.ac.in',
  'digilocker.gov.in',
  'cbse.gov.in',
  'cbseresults.nic.in',
  'upmsp.edu.in',
  'ssc.gov.in',
  'ssc.nic.in',
  'upsc.gov.in',
  'pmkisan.gov.in',
  'myscheme.gov.in'
]);

const SOCIAL_PROMO_HOST_RE =
  /(?:^|\.)(?:facebook\.com|instagram\.com|twitter\.com|x\.com|t\.me|telegram\.me|whatsapp\.com|youtube\.com|youtu\.be|linkedin\.com|pinterest\.com|play\.google\.com|apps\.apple\.com)$/i;

export function isRecognizedOfficialPortalUrl(rawUrl?: string | null): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const u = new URL(rawUrl.trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (/\.(gov\.in|nic\.in|ac\.in|edu\.in|res\.in|gov)$/i.test(host)) return true;
    if (KNOWN_OFFICIAL_BOARD_HOSTS.has(host)) return true;
    for (const known of KNOWN_OFFICIAL_BOARD_HOSTS) {
      if (host.endsWith(`.${known}`)) return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function isTableDividerLineStrict(line: string): boolean {
  const t = (line || '').trim();
  if (!t) return false;
  // Matches | --- | --- |, | :---: | ---: |, --- | ---, ||, | |, | ——— | ——— |
  if (/^\|[\s|]*\|$/.test(t) && t.replace(/[|\s]/g, '') === '') return true;
  if (/^\|?(?:[\s:]*[-–—]{2,}[\s:]*\|)+[\s:]*[-–—]*[\s:]*\|?$/.test(t)) return true;
  if (/^\|?[\s:]*[-–—]{2,}[\s:]*\|?$/.test(t) && t.includes('|')) return true;
  return false;
}

function isLikelyInternalMetadataLine(line: string): boolean {
  const t = (line || '').trim();
  if (!t) return false;
  if (/^#{1,4}\s*CHUNK\s+\d+\s*\/\s*\d+/i.test(t)) return true;
  if (/^#{1,4}\s*EXTRACTED\s+PAGE\s+LINKS/i.test(t)) return true;
  if (/^\[(?:TAG_REMOVED|HAS_TABLE|HAS_DATES|HAS_AMOUNTS)\]/i.test(t)) return true;
  if (/^<\/?UNTRUSTED_REFERENCE_DATA/i.test(t)) return true;
  if (/^\[\.\.\.\s*(?:मध्य|सीमा|अतिरिक्त)/i.test(t)) return true;
  if (/^\{[\s\n]*"(?:insufficientSource|titleHi|bannerHeadlineHi|sourceEvidence)"/i.test(t)) return true;
  return false;
}

function convertSimpleHtmlTablesToMarkdown(raw: string): string {
  return raw.replace(/<table\b[^>]*>([\s\S]*?)<\/table>/gi, (_full, inner: string) => {
    const rowMatches = inner.match(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi) || [];
    const rows: string[][] = [];
    let maxCols = 0;
    for (const rHtml of rowMatches) {
      const cells = (rHtml.match(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi) || []).map((cHtml) =>
        cHtml
          .replace(/<br\s*\/?>/gi, ' ')
          .replace(/<[^>]+>/g, ' ')
          .replace(/&nbsp;/gi, ' ')
          .replace(/&amp;/gi, '&')
          .replace(/\|/g, '/')
          .replace(/\s+/g, ' ')
          .trim()
      );
      if (cells.length > 0 && cells.some(Boolean)) {
        maxCols = Math.max(maxCols, cells.length);
        rows.push(cells);
      }
    }
    if (rows.length === 0 || maxCols === 0) return '';
    const norm = rows.map((r) => {
      const padded = [...r];
      while (padded.length < maxCols) padded.push('');
      return `| ${padded.join(' | ')} |`;
    });
    const divider = `| ${Array(maxCols).fill('---').join(' | ')} |`;
    if (norm.length >= 2) {
      return `\n\n${norm[0]}\n${divider}\n${norm.slice(1).join('\n')}\n\n`;
    }
    return `\n\n- ${rows[0].filter(Boolean).join(' — ')}\n\n`;
  });
}

function splitInlineMergedPipeTables(raw: string): { text: string; splitCount: number } {
  let splitCount = 0;
  const lines = raw.split('\n');
  const out: string[] = [];

  for (const line of lines) {
    // Detect glued rows like "| Header 1 | Header 2 | | --- | --- | | Val 1 | Val 2 |"
    if (line.includes('| |') || /\|\s+\|[\s:-]{2,}\|/.test(line)) {
      const parts = line
        .replace(/\|\s+\|/g, '|\n|')
        .split('\n')
        .map((p) => p.trim())
        .filter(Boolean);
      if (parts.length > 1) {
        splitCount += parts.length - 1;
        out.push(...parts);
        continue;
      }
    }
    // Detect prose sentence followed immediately by "| Col1 | Col2 |"
    const prosePlusPipe = line.match(/^([^|]{10,}[:।.!?\s])(\|[^|\n]+\|.+)$/);
    if (prosePlusPipe && !/https?:\/\/[^|\s]*\|/.test(prosePlusPipe[1])) {
      splitCount += 1;
      out.push(prosePlusPipe[1].trim());
      out.push(prosePlusPipe[2].trim());
      continue;
    }
    out.push(line);
  }

  return { text: out.join('\n'), splitCount };
}

function repairOrConvertBrokenPipeLine(line: string): string {
  const t = line.trim();
  if (!t) return '';
  if (isTableDividerLineStrict(t)) return '';
  // Pure empty pipes like "||" or "| |" or "|   |"
  if (/^[|\s\-–—:]+$/.test(t)) return '';

  // Remove stray double pipes "||" and leading/trailing lone pipes
  const cells = t
    .replace(/\|{2,}/g, '|')
    .replace(/^\|\s*/, '')
    .replace(/\s*\|$/, '')
    .split('|')
    .map((c) => c.trim())
    .filter(Boolean);

  if (cells.length === 0) return '';
  if (cells.length === 1) return cells[0];
  // Convert a stray single-line pipe row into clean readable bullet text ("Key: Value")
  return `- **${cells[0]}:** ${cells.slice(1).join(' — ')}`;
}

/**
 * Normalizes and repairs raw Markdown / HTML / table / duplicate artifacts deterministically.
 * Safe for BOTH AI post-processing (before save) AND render-time display (Preview & Published).
 */
export function sanitizeArticleMarkdown(raw?: string | null): SanitizeArticleResult {
  const audit: ArticleFormattingAudit = {
    rawDividerLinesRemoved: 0,
    inlineTablesSplit: 0,
    emptyHeadingsRemoved: 0,
    metadataLinesRemoved: 0,
    duplicateLinesRemoved: 0,
    malformedPipeLinesRepaired: 0,
    remainingRawPipeLines: 0
  };

  if (!raw || !raw.trim()) return { cleaned: '', audit };

  let text = raw.replace(/\r\n/g, '\n');

  // 1. Convert simple HTML tables to Markdown tables first
  text = convertSimpleHtmlTablesToMarkdown(text);

  // 2. Strip HTML comments and stray HTML tags safely
  text = text.replace(/<!--[\s\S]*?-->/g, '');
  text = text.replace(/<\/?(?:p|br|div|span|strong|b|em|i|h[1-6]|ul|ol|li|table|thead|tbody|tr|th|td|section|article)\b[^>]*>/gi, (tag) => {
    if (/^<br\s*\/?>$/i.test(tag) || /^<\/(?:p|div|li|h[1-6]|tr)>$/i.test(tag)) return '\n';
    return ' ';
  });

  // 3. Remove inline chunk metadata tokens
  text = text
    .replace(/\[(?:TAG_REMOVED|HAS_TABLE|HAS_DATES|HAS_AMOUNTS)\]/gi, '')
    .replace(/<\/?UNTRUSTED_REFERENCE_DATA[^>]*>/gi, '');

  // 4. Break inline glued headings, steps, bullets, and tables
  text = text.replace(/([।.!?:])\s+(#{1,4}\s*[^\n#]+)/g, '$1\n\n$2');
  text = text.replace(/^(#{1,6})([^\s#])/gm, '$1 $2');
  text = text.replace(/([।.!?:])\s+((?:Step|चरण)\s*\d+\s*[:.)-])/gi, '$1\n$2');
  text = text.replace(/([।.!?])\s+(\d+[.)]\s+)/g, '$1\n$2');
  text = text.replace(/\s*•\s+/g, '\n- ');
  text = text.replace(/^(\s*)•\s+/gm, '$1- ');

  const splitRes = splitInlineMergedPipeTables(text);
  text = splitRes.text;
  audit.inlineTablesSplit += splitRes.splitCount;

  // 5. Line-by-line pass: drop metadata, empty headings, lone dividers; keep valid tables aligned
  const rawLines = text.split('\n');
  const step1Lines: string[] = [];

  let i = 0;
  while (i < rawLines.length) {
    const trimmed = rawLines[i].trim();

    if (!trimmed) {
      step1Lines.push('');
      i += 1;
      continue;
    }

    if (isLikelyInternalMetadataLine(trimmed)) {
      audit.metadataLinesRemoved += 1;
      i += 1;
      continue;
    }

    // Empty heading ("##", "###   ", "# ---", etc.)
    if (/^#{1,6}\s*[|\-–—_:*]*\s*$/.test(trimmed)) {
      audit.emptyHeadingsRemoved += 1;
      i += 1;
      continue;
    }

    // Check if this starts a multi-line Markdown table block
    const pipeCount = (trimmed.match(/\|/g) || []).length;
    if (pipeCount >= 2 || (trimmed.startsWith('|') && trimmed.includes('|', 1))) {
      const tableGroup: string[] = [];
      let j = i;
      while (j < rawLines.length) {
        const cand = rawLines[j].trim();
        if (!cand) {
          // Allow single blank line between header and divider line
          const nextNonEmpty = rawLines[j + 1]?.trim() || '';
          if (tableGroup.length === 1 && isTableDividerLineStrict(nextNonEmpty)) {
            j += 1;
            continue;
          }
          break;
        }
        const candPipes = (cand.match(/\|/g) || []).length;
        if (candPipes >= 1 && (cand.includes('|') && (candPipes >= 2 || cand.startsWith('|') || isTableDividerLineStrict(cand)))) {
          tableGroup.push(cand);
          j += 1;
        } else {
          break;
        }
      }

      const contentRows = tableGroup
        .filter((rl) => !isTableDividerLineStrict(rl))
        .map((rl) =>
          rl
            .replace(/^\|\s*/, '')
            .replace(/\s*\|$/, '')
            .split('|')
            .map((c) => c.trim())
        )
        .filter((cells) => cells.some(Boolean));

      const hadDividers = tableGroup.length - contentRows.length;

      if (contentRows.length >= 2) {
        const maxCols = Math.max(...contentRows.map((r) => r.length));
        if (maxCols >= 2) {
          const normRow = (cells: string[]) => {
            const p = [...cells];
            while (p.length < maxCols) p.push('');
            return `| ${p.slice(0, maxCols).join(' | ')} |`;
          };
          step1Lines.push(normRow(contentRows[0]));
          step1Lines.push(`| ${Array(maxCols).fill('---').join(' | ')} |`);
          for (let r = 1; r < contentRows.length; r++) {
            step1Lines.push(normRow(contentRows[r]));
          }
        } else {
          audit.malformedPipeLinesRepaired += contentRows.length;
          for (const row of contentRows) {
            const txt = row.filter(Boolean).join(' ').trim();
            if (txt) step1Lines.push(`- ${txt}`);
          }
        }
      } else if (contentRows.length === 1) {
        // Lone pipe line -> convert cleanly to bullet / plain line (NEVER emit raw pipes or divider!)
        audit.malformedPipeLinesRepaired += 1;
        if (hadDividers > 0) audit.rawDividerLinesRemoved += hadDividers;
        const cleanSingle = repairOrConvertBrokenPipeLine(
          contentRows[0].join(' | ')
        );
        if (cleanSingle) step1Lines.push(cleanSingle);
      } else {
        audit.rawDividerLinesRemoved += Math.max(1, tableGroup.length);
      }

      i = j;
      continue;
    }

    // Lone divider line or empty pipe line outside a table
    if (isTableDividerLineStrict(trimmed) || /^[|\s]+$/.test(trimmed)) {
      audit.rawDividerLinesRemoved += 1;
      i += 1;
      continue;
    }

    // Clean stray "||" or leading/trailing pipe artifacts inside normal prose lines
    if (trimmed.includes('||')) {
      audit.malformedPipeLinesRepaired += 1;
      const repaired = repairOrConvertBrokenPipeLine(trimmed);
      if (repaired) step1Lines.push(repaired);
      i += 1;
      continue;
    }

    step1Lines.push(rawLines[i]);
    i += 1;
  }

  // 6. Remove duplicate consecutive sentences / identical paragraphs & bullet lines
  const seenParagraphNorms = new Set<string>();
  const dedupedLines: string[] = [];
  for (const line of step1Lines) {
    const t = line.trim();
    if (!t) {
      if (dedupedLines[dedupedLines.length - 1] !== '') dedupedLines.push('');
      continue;
    }
    // Always keep valid table lines and headings intact for next pass
    if (t.startsWith('|') || /^#{1,4}\s+/.test(t)) {
      dedupedLines.push(line);
      continue;
    }
    const norm = t
      .toLowerCase()
      .replace(/^[-*]\s+/, '')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
    // Deduplicate non-trivial identical paragraphs/bullets (length >= 28 chars)
    if (norm.length >= 28) {
      if (seenParagraphNorms.has(norm)) {
        audit.duplicateLinesRemoved += 1;
        continue;
      }
      seenParagraphNorms.add(norm);
    }
    dedupedLines.push(line);
  }

  // 7. Remove orphan headings (headings with NO content before next heading or EOF)
  const finalLines: string[] = [];
  for (let k = 0; k < dedupedLines.length; k++) {
    const t = dedupedLines[k].trim();
    if (/^#{1,4}\s+/.test(t)) {
      let hasContent = false;
      for (let m = k + 1; m < dedupedLines.length; m++) {
        const nt = dedupedLines[m].trim();
        if (!nt) continue;
        if (/^#{1,4}\s+/.test(nt)) break;
        hasContent = true;
        break;
      }
      if (!hasContent) {
        audit.emptyHeadingsRemoved += 1;
        continue;
      }
    }
    finalLines.push(dedupedLines[k]);
  }

  const cleaned = finalLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  // Check if any suspicious raw divider/pipe artifact slipped through outside valid tables
  const verifyLines = cleaned.split('\n');
  let validTableCount = 0;
  for (let vi = 0; vi < verifyLines.length; vi++) {
    const vt = verifyLines[vi].trim();
    if (vt.includes('||')) {
      audit.remainingRawPipeLines += 1;
    } else if (isTableDividerLineStrict(vt)) {
      const prev = verifyLines[vi - 1]?.trim() || '';
      const next = verifyLines[vi + 1]?.trim() || '';
      if (!prev.startsWith('|') || !next.startsWith('|')) {
        audit.remainingRawPipeLines += 1;
      } else {
        validTableCount += 1;
      }
    }
  }
  void validTableCount;

  return { cleaned, audit };
}

/**
 * Extracts real HTTP/HTTPS official or PDF URLs explicitly mentioned inside article text
 * (Markdown `[label](url)`, tables, or bare URLs) so Important Links Editor NEVER stays
 * empty when the article itself references the official website / direct download page!
 */
export function extractOfficialUrlsFromText(
  text: string,
  options?: { includeThirdPartyPdfs?: boolean }
): ExtractedArticleUrl[] {
  if (!text || !text.trim()) return [];
  const results: ExtractedArticleUrl[] = [];
  const seen = new Set<string>();

  const pushCandidate = (rawUrl: string, rawLabel?: string) => {
    const cleaned = (rawUrl || '')
      .trim()
      .replace(/[।.,;:'")\]}>]+$/, '');
    if (!/^https?:\/\/[^\s]+$/i.test(cleaned)) return;
    let parsed: URL;
    try {
      parsed = new URL(cleaned);
    } catch {
      return;
    }
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (SOCIAL_PROMO_HOST_RE.test(host)) return;
    if (/\.(jpg|jpeg|png|webp|gif|svg|css|js|ico)$/i.test(parsed.pathname)) return;

    const isOfficialHost = isRecognizedOfficialPortalUrl(cleaned);
    const isDirectPdf = /\.pdf(?:$|[?#])/i.test(cleaned);
    if (!isOfficialHost && !(options?.includeThirdPartyPdfs && isDirectPdf)) return;

    const norm = `${host}${parsed.pathname.replace(/\/+$/, '').toLowerCase()}${parsed.search}`;
    if (seen.has(norm)) return;
    seen.add(norm);

    const isBareHome =
      !parsed.search &&
      (!parsed.pathname || parsed.pathname === '/' || /^\/(?:index|home|default)\.(?:html?|php|aspx?|jsp)$/i.test(parsed.pathname));

    const type: ExtractedArticleUrl['type'] = isDirectPdf
      ? 'pdf'
      : /(apply|register|registration|login|form|application|online)/i.test(`${parsed.pathname} ${rawLabel || ''}`)
      ? 'apply'
      : isBareHome
      ? 'official'
      : 'portal';

    const cleanLabel = (rawLabel || '')
      .replace(/[#*_`[\]]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 140);

    const defaultLabel = isDirectPdf
      ? 'Notification / Download PDF'
      : type === 'apply'
      ? 'Direct Apply / Portal Link'
      : type === 'official'
      ? `आधिकारिक वेबसाइट (${host})`
      : `आधिकारिक पेज (${host})`;

    results.push({
      url: parsed.toString(),
      label: cleanLabel && cleanLabel.length >= 4 && !/^https?:\/\//i.test(cleanLabel) ? cleanLabel : defaultLabel,
      type,
      isDirectPdf,
      isOfficialHost
    });
  };

  // 1. Markdown links: [Label](https://...)
  const mdLinkRe = /\[([^\]]{2,140})\]\((https?:\/\/[^)\s]+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = mdLinkRe.exec(text)) !== null) {
    pushCandidate(m[2], m[1]);
  }

  // 2. Bare URLs inside prose / table cells
  const bareRe = /https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}[^\s|<>"'()[\]]*/g;
  while ((m = bareRe.exec(text)) !== null) {
    pushCandidate(m[0]);
  }

  return results;
}
