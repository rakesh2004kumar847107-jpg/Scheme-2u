/**
 * Section-aware overlapping chunker + deterministic Fact Ledger & Contradiction Detector
 * for long source articles and official notification PDFs.
 *
 * Ensures middle sections (renewal conditions, verification steps, payment details,
 * salary/vacancy tables, bottom notes) are NEVER silently dropped due to character limits.
 */

export interface SourceTextChunk {
  index: number;
  total: number;
  headingContext: string;
  charStart: number;
  charEnd: number;
  text: string;
  hasTable: boolean;
  hasDates: boolean;
  hasAmountsOrFees: boolean;
  sourceUrl?: string;
  sourceKind?: SourceFactRecord['sourceKind'];
  isOfficialSource?: boolean;
}

export interface SourceFactRecord {
  field:
    | 'last_date'
    | 'start_date'
    | 'fee_last_date'
    | 'correction_date'
    | 'exam_date'
    | 'admit_card_date'
    | 'result_date'
    | 'advertisement_no'
    | 'application_fee'
    | 'total_vacancies'
    | 'salary_pay_scale'
    | 'scholarship_amount'
    | 'age_limit'
    | 'qualification'
    | 'required_documents'
    | 'selection_process'
    | 'renewal_condition'
    | 'verification_dbt'
    | 'class_session'
    | 'subjects_info'
    | 'important_instructions'
    | 'official_url';
  labelHi: string;
  value: string;
  sourceUrl: string;
  sourceKind: 'primary_webpage' | 'primary_pdf' | 'pagination_page' | 'official_linked_page' | 'official_linked_pdf';
  isOfficialSource: boolean;
  snippet: string;
  sectionHintHi?: string;
  sourceHeading?: string;
  tableRow?: string;
  factType?: 'date' | 'amount_fee' | 'amount_benefit' | 'amount_ambiguous' | 'count' | 'text' | 'url';
  classificationStatus?: 'classified' | 'ambiguous';
  charOffset?: number;
}

export interface SourceConflictRecord {
  field: string;
  labelHi: string;
  values: string[];
  sources: string[];
  messageHi: string;
  severity: 'warning' | 'high';
}

export interface ChunkExtractionBundle {
  chunks: SourceTextChunk[];
  facts: SourceFactRecord[];
  conflicts: SourceConflictRecord[];
  totalChars: number;
  chunksProcessed: number;
}

const DEFAULT_CHUNK_SIZE = 12000;
const DEFAULT_OVERLAP = 800;

const DEVANAGARI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];

export function toAsciiDigits(raw: string): string {
  return (raw || '').replace(/[०-९]/g, (ch) => {
    const idx = DEVANAGARI_DIGITS.indexOf(ch);
    return idx >= 0 ? String(idx) : ch;
  });
}

const MONTH_MAP: Record<string, number> = {
  jan: 1, january: 1, 'जनवरी': 1,
  feb: 2, february: 2, 'फरवरी': 2, 'फ़रवरी': 2,
  mar: 3, march: 3, 'मार्च': 3,
  apr: 4, april: 4, 'अप्रैल': 4,
  may: 5, 'मई': 5,
  jun: 6, june: 6, 'जून': 6,
  jul: 7, july: 7, 'जुलाई': 7,
  aug: 8, august: 8, 'अगस्त': 8,
  sep: 9, sept: 9, september: 9, 'सितंबर': 9, 'सितम्बर': 9,
  oct: 10, october: 10, 'अक्टूबर': 10, 'अक्तूबर': 10,
  nov: 11, november: 11, 'नवंबर': 11, 'नवम्बर': 11,
  dec: 12, december: 12, 'दिसंबर': 12, 'दिसम्बर': 12
};

export const EN_MONTHS_SHORT = [
  '', 'jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'
];
export const EN_MONTHS_FULL = [
  '', 'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'
];
export const HI_MONTHS_STD = [
  '', 'जनवरी', 'फरवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'
];
export const HI_MONTHS_ALT: Record<number, string[]> = {
  2: ['फ़रवरी'],
  9: ['सितम्बर'],
  10: ['अक्तूबर'],
  11: ['नवम्बर'],
  12: ['दिसम्बर']
};

const DATE_MONTH_TOKEN =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|जनवरी|फरवरी|फ़रवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|सितम्बर|अक्टूबर|अक्तूबर|नवंबर|नवम्बर|दिसंबर|दिसम्बर)';

const SINGLE_DATE_PATTERN = `(?:\\d{1,2}[/.\\-]\\d{1,2}[/.\\-]20\\d{2}|\\d{1,2}\\s+${DATE_MONTH_TOKEN}[,\\s]+20\\d{2})`;

const DATE_DETECT_REGEX = new RegExp(SINGLE_DATE_PATTERN, 'i');

export function parseDateParts(raw: string): { day: number; month: number; year: number } | null {
  const s = toAsciiDigits(raw || '').toLowerCase().replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
  const numeric = s.match(/\b(\d{1,2})[./-](\d{1,2})[./-](20\d{2})\b/);
  if (numeric) {
    const d = Number(numeric[1]);
    const m = Number(numeric[2]);
    const y = Number(numeric[3]);
    if (d >= 1 && d <= 31 && m >= 1 && m <= 12) return { day: d, month: m, year: y };
  }
  const namedRe = new RegExp(`\\b(\\d{1,2})\\s+(${DATE_MONTH_TOKEN})\\s+(20\\d{2})`, 'i');
  const named = s.match(namedRe);
  if (named) {
    const d = Number(named[1]);
    const m = MONTH_MAP[named[2].toLowerCase()];
    const y = Number(named[3]);
    if (d >= 1 && d <= 31 && m) return { day: d, month: m, year: y };
  }
  const monthFirstRe = new RegExp(`(${DATE_MONTH_TOKEN})\\s+(\\d{1,2})\\s+(20\\d{2})`, 'i');
  const mf = s.match(monthFirstRe);
  if (mf) {
    const m = MONTH_MAP[mf[1].toLowerCase()];
    const d = Number(mf[2]);
    const y = Number(mf[3]);
    if (d >= 1 && d <= 31 && m) return { day: d, month: m, year: y };
  }
  return null;
}

/**
 * Canonical ISO key (YYYY-MM-DD) for single dates, or "YYYY-MM-DD..YYYY-MM-DD" for ranges.
 * Eliminates false conflicts when sources mix "31 December 2026", "31 दिसंबर 2026", and "31/12/2026".
 */
export function canonicalizeDateKey(raw: string): string | null {
  const s = toAsciiDigits(raw || '');
  const rangeSplit = s.split(/\s+(?:to|से)\s+|\s+[–—-]\s+/i);
  if (rangeSplit.length === 2) {
    const p1 = parseDateParts(rangeSplit[0]);
    const p2 = parseDateParts(rangeSplit[1]);
    if (p1 && p2) {
      return `${p1.year}-${String(p1.month).padStart(2, '0')}-${String(p1.day).padStart(2, '0')}..${p2.year}-${String(p2.month).padStart(2, '0')}-${String(p2.day).padStart(2, '0')}`;
    }
  }
  const p = parseDateParts(s);
  if (!p) return null;
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

export function getSectionHintForField(field: SourceFactRecord['field']): string {
  switch (field) {
    case 'start_date':
    case 'last_date':
    case 'fee_last_date':
    case 'correction_date':
    case 'exam_date':
    case 'admit_card_date':
    case 'result_date':
      return 'महत्वपूर्ण तिथियाँ (Important Dates)';
    case 'advertisement_no':
    case 'total_vacancies':
      return 'भर्ती का संक्षिप्त विवरण / कुल पद (Vacancy Details)';
    case 'salary_pay_scale':
      return 'वेतनमान / मानदेय (Salary / Pay Scale)';
    case 'application_fee':
      return 'आवेदन शुल्क (Application Fee)';
    case 'scholarship_amount':
      return 'छात्रवृत्ति / वित्तीय लाभ राशि';
    case 'age_limit':
      return 'आयु सीमा व छूट (Age Limit)';
    case 'qualification':
      return 'शैक्षणिक योग्यता / पात्रता (Eligibility & Qualification)';
    case 'required_documents':
      return 'आवश्यक दस्तावेज़ (Required Documents)';
    case 'selection_process':
      return 'चयन प्रक्रिया / परीक्षा पैटर्न (Selection Process)';
    case 'renewal_condition':
      return 'नवीनीकरण नियम (Fresh & Renewal)';
    case 'verification_dbt':
      return 'सत्यापन एवं DBT भुगतान स्थिति';
    case 'class_session':
      return 'कक्षा / कोर्स एवं सत्र (Overview)';
    case 'subjects_info':
      return 'विषय सूची व तालिका (Subjects)';
    case 'important_instructions':
      return 'महत्वपूर्ण निर्देश (Important Instructions)';
    case 'official_url':
      return 'महत्वपूर्ण लिंक (Important Links)';
    default:
      return 'संबंधित मुख्य सेक्शन';
  }
}

/**
 * Splits long structured text along heading/paragraph/table boundaries with overlap
 * so tables are never torn in half and every section of a long document is preserved.
 */
export function splitSourceIntoOverlappingChunks(
  text: string,
  chunkSize = DEFAULT_CHUNK_SIZE,
  overlap = DEFAULT_OVERLAP
): SourceTextChunk[] {
  const clean = (text || '').trim();
  if (!clean) return [];

  if (clean.length <= chunkSize) {
    return [
      {
        index: 0,
        total: 1,
        headingContext: extractFirstHeading(clean) || 'Main Content',
        charStart: 0,
        charEnd: clean.length,
        text: clean,
        hasTable: /\|[^|\n]+\|[^|\n]+\|/.test(clean),
        hasDates: DATE_DETECT_REGEX.test(toAsciiDigits(clean)),
        hasAmountsOrFees: /(?:₹|rs\.?|inr|रुपय|fee|शुल्क|राशि|amount|scholarship)/i.test(clean)
      }
    ];
  }

  const lines = clean.split('\n');
  const blocks: string[] = [];
  let buf: string[] = [];
  let inTable = false;

  for (const line of lines) {
    const isTableLine = /^\|.*\|$/.test(line.trim());
    if (isTableLine) {
      if (!inTable && buf.length > 0) {
        blocks.push(buf.join('\n'));
        buf = [];
      }
      inTable = true;
      buf.push(line);
      continue;
    }
    if (inTable) {
      blocks.push(buf.join('\n'));
      buf = [];
      inTable = false;
    }
    if (/^#{1,3}\s+/.test(line.trim()) && buf.length > 0) {
      blocks.push(buf.join('\n'));
      buf = [];
    }
    buf.push(line);
  }
  if (buf.length > 0) {
    blocks.push(buf.join('\n'));
  }

  const chunks: SourceTextChunk[] = [];
  let current = '';
  let charCursor = 0;
  let chunkStart = 0;
  let activeHeading = 'Main Content';

  const flushChunk = (content: string, start: number, end: number) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    const h = extractFirstHeading(trimmed);
    if (h) activeHeading = h;
    chunks.push({
      index: chunks.length,
      total: 0,
      headingContext: activeHeading,
      charStart: start,
      charEnd: end,
      text: trimmed,
      hasTable: /\|[^|\n]+\|[^|\n]+\|/.test(trimmed),
      hasDates: DATE_DETECT_REGEX.test(toAsciiDigits(trimmed)),
      hasAmountsOrFees: /(?:₹|rs\.?|inr|रुपय|fee|शुल्क|राशि|amount|scholarship)/i.test(trimmed)
    });
  };

  for (const block of blocks) {
    const nextAddition = current ? `\n\n${block}` : block;
    if (current && current.length + nextAddition.length > chunkSize) {
      flushChunk(current, chunkStart, charCursor);
      const tailOverlap = current.slice(Math.max(0, current.length - overlap));
      const nextHeading = extractFirstHeading(block);
      if (nextHeading) activeHeading = nextHeading;
      chunkStart = Math.max(0, charCursor - tailOverlap.length);
      current = `${tailOverlap}\n\n${block}`;
    } else {
      if (!current) chunkStart = charCursor;
      current = current ? `${current}\n\n${block}` : block;
    }
    charCursor += block.length + 1;
  }

  if (current.trim()) {
    flushChunk(current, chunkStart, clean.length);
  }

  const total = chunks.length;
  return chunks.map((c) => ({ ...c, total }));
}

function extractFirstHeading(text: string): string {
  const m = text.match(/^#{1,3}\s+(.{3,90})$/m);
  return m ? m[1].trim() : '';
}

function normalizeFactValue(raw: string, field?: SourceFactRecord['field']): string {
  const ascii = toAsciiDigits(raw || '');
  if (
    field === 'last_date' ||
    field === 'start_date' ||
    field === 'fee_last_date' ||
    field === 'correction_date' ||
    field === 'exam_date' ||
    field === 'admit_card_date' ||
    field === 'result_date'
  ) {
    const dateKey = canonicalizeDateKey(ascii);
    if (dateKey) return dateKey;
  }
  return ascii
    .replace(/,/g, '')
    .replace(/रुपये|रुपया|rs\.?|inr|₹/gi, '')
    .replace(/\/-/g, '')
    .replace(/\s+/g, ' ')
    .replace(/[.।]+$/, '')
    .trim()
    .toLowerCase();
}

function cleanExtractedCell(raw: string): string {
  return (raw || '')
    .replace(/^\*+|\*+$/g, '')
    .replace(/^[-–•:]\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function findHeadingAbove(text: string, index: number): string {
  const slice = text.slice(0, Math.max(0, index));
  const matches = slice.match(/^#{1,4}\s+(.{2,100})$/gm);
  if (!matches || matches.length === 0) return '';
  return matches[matches.length - 1].replace(/^#{1,4}\s+/, '').trim();
}

function getLineAt(text: string, index: number): string {
  const lineStart = text.lastIndexOf('\n', Math.max(0, index - 1)) + 1;
  const lineEndRaw = text.indexOf('\n', index);
  const lineEnd = lineEndRaw === -1 ? text.length : lineEndRaw;
  return text.slice(lineStart, lineEnd).trim();
}

function isLinkOrUrlSlugLine(line: string): boolean {
  const trimmed = (line || '').trim();
  if (!trimmed) return false;
  if (/^-\s*\[[A-Z_/]+\]/.test(trimmed)) return true;
  if (/https?:\/\/[^\s]+/i.test(trimmed) && !/^\|/.test(trimmed)) {
    const stripped = trimmed.replace(/https?:\/\/[^\s)]+/gi, '').trim();
    if (stripped.length < 25) return true;
  }
  return false;
}

function isIntroLeadInSentence(val: string): boolean {
  const s = (val || '').trim();
  if (!s) return true;
  if (/[–—:-]\s*$/.test(s)) return true;
  if (/(नीचे\s+दी\s+गई|निम्नलिखित|इस\s+प्रकार\s+हैं|तैयार\s+रखने\s+होंगे|पूरा\s+करना\s+आवश्यक\s+है|given\s+below|listed\s+below|as\s+follows)/i.test(s)) {
    return true;
  }
  return false;
}

function extractMatchesWithSnippet(
  text: string,
  regex: RegExp,
  field: SourceFactRecord['field'],
  maxPerSource = 5,
  excludeBeforeRegex?: RegExp,
  lineContextGuard?: (line: string, heading: string, matchVal: string) => boolean
): Array<{ value: string; snippet: string; sourceHeading: string; tableRow?: string; charOffset: number }> {
  const results: Array<{ value: string; snippet: string; sourceHeading: string; tableRow?: string; charOffset: number }> = [];
  const seen = new Set<string>();
  const globalRe = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : `${regex.flags}g`);
  let m: RegExpExecArray | null;
  while ((m = globalRe.exec(text)) !== null && results.length < maxPerSource) {
    const line = getLineAt(text, m.index);
    if (isLinkOrUrlSlugLine(line)) continue;
    if (excludeBeforeRegex) {
      const lineStart = text.lastIndexOf('\n', Math.max(0, m.index - 1)) + 1;
      const before = text.slice(Math.max(lineStart, m.index - 40), m.index);
      if (excludeBeforeRegex.test(before)) continue;
    }
    const rawVal = cleanExtractedCell(m[1] || m[0] || '');
    if (!rawVal || rawVal.length < 2 || rawVal.length > 160) continue;
    // Skip markdown divider rows like "---"
    if (/^[-:\s|]+$/.test(rawVal)) continue;
    const sourceHeading = findHeadingAbove(text, m.index);
    if (lineContextGuard && !lineContextGuard(line, sourceHeading, rawVal)) continue;
    const norm = normalizeFactValue(rawVal, field);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    const start = Math.max(0, m.index - 50);
    const end = Math.min(text.length, m.index + m[0].length + 85);
    results.push({
      value: rawVal,
      snippet: text.slice(start, end).replace(/\s+/g, ' ').trim(),
      sourceHeading,
      tableRow: /^\|.*\|$/.test(line) ? line.slice(0, 260) : undefined,
      charOffset: m.index
    });
  }
  return results;
}

/**
 * Extracts multi-line bullet lists sitting directly under a matching heading (e.g., `## आवश्यक दस्तावेज़\n- आधार कार्ड\n- आय प्रमाण पत्र`).
 * Skips any colon/dash intro sentence and preserves ALL list items cleanly!
 */
function extractHeadingBulletSummary(
  text: string,
  headingRegex: RegExp,
  maxItems = 15
): Array<{ value: string; snippet: string; sourceHeading: string; charOffset: number }> {
  const lines = text.split('\n');
  const results: Array<{ value: string; snippet: string; sourceHeading: string; charOffset: number }> = [];
  let runningOffset = 0;
  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = rawLine.trim();
    const lineOffset = runningOffset;
    runningOffset += rawLine.length + 1;
    if (!/^#{1,4}\s+/.test(line) && !/^\*\*[^*]+\*\*:?$/.test(line)) continue;
    const cleanHeading = line.replace(/^#{1,4}\s+/, '').replace(/\*+/g, '').trim();
    if (!headingRegex.test(cleanHeading)) continue;
    const items: string[] = [];
    let skippedIntro = false;
    for (let j = i + 1; j < Math.min(lines.length, i + 60); j++) {
      const next = lines[j].trim();
      if (!next) {
        continue;
      }
      if (/^#{1,4}\s+/.test(next) || /^\|/.test(next)) break;
      const bulletMatch = next.match(/^(?:[-•*]|\d+[.)])\s+(.{2,220})/);
      if (bulletMatch) {
        const cleanItem = bulletMatch[1].replace(/\*+/g, '').trim();
        if (cleanItem.length >= 2 && items.length < maxItems) {
          items.push(cleanItem);
        }
      } else if (items.length === 0 && !skippedIntro && isIntroLeadInSentence(next)) {
        skippedIntro = true;
        continue;
      } else if (items.length === 0 && next.length >= 10 && next.length <= 220) {
        items.push(next.replace(/\*+/g, '').trim());
        break;
      } else {
        break;
      }
    }
    if (items.length > 0) {
      const joined = items.join('; ').slice(0, 700);
      results.push({
        value: joined,
        snippet: `${cleanHeading}: ${joined}`.slice(0, 760),
        sourceHeading: cleanHeading,
        charOffset: lineOffset
      });
      if (results.length >= 2) break;
    }
  }
  return results;
}

const DATE_SEP = '[^0-9०-९\\n]{0,36}';
const DATE_RANGE_OR_SINGLE = `(${SINGLE_DATE_PATTERN}(?:\\s*(?:to|से|[-–—])\\s*${SINGLE_DATE_PATTERN})?)`;
const DATE_SINGLE_CAP = `(${SINGLE_DATE_PATTERN})`;
const AMOUNT_CAP = '((?:₹|rs\\.?\\s*|inr\\s*)[0-9०-९]{1,7}(?:,[0-9०-९]{2,3})*(?:\\s*[-–]\\s*(?:₹|rs\\.?\\s*)?[0-9०-९]{1,7}(?:,[0-9०-९]{2,3})*)?(?:\\s*/-)?|[0-9०-९]{1,7}(?:,[0-9०-९]{2,3})*\\s*(?:रुपये|रुपए|रुपया|₹)(?:\\s*(?:प्रति\\s*वर्ष|प्रतिवर्ष|सालाना|वार्षिक|per\\s*year|per\\s*annum|p\\.a\\.|प्रति\\s*माह|per\\s*month))?)';

const FEE_CONTEXT_RE =
  /(?:application\s+fee|exam(?:ination)?\s+fee|registration\s+fee|form\s+fee|fee\s+details|आवेदन\s+शुल्क|परीक्षा\s+शुल्क|पंजीकरण\s+शुल्क|शुल्क|फीस|चालान)/i;
const BENEFIT_CONTEXT_RE =
  /(?:scholarship|छात्रवृत्ति|स्कॉलरशिप|financial\s+assistance|benefit|लाभ|stipend|grant|वित्तीय\s+सहायता|सहायता\s+राशि|प्रोत्साहन\s+राशि|सब्सिडी|subsidy|किस्त|प्रति\s*वर्ष|प्रतिवर्ष|वार्षिक)/i;

const FACT_RULES: Array<{
  field: SourceFactRecord['field'];
  labelHi: string;
  factType: NonNullable<SourceFactRecord['factType']>;
  regex: RegExp;
  excludeBeforeRegex?: RegExp;
  headingBulletRegex?: RegExp;
  preferBullets?: boolean;
  lineContextGuard?: (line: string, heading: string, matchVal: string) => boolean;
  detectConflict: boolean;
}> = [
  {
    field: 'last_date',
    labelHi: 'आवेदन की अंतिम तिथि',
    factType: 'date',
    regex: new RegExp(
      `(?:last\\s+date(?:\\s+to\\s+apply|\\s+for\\s+apply|\\s+of\\s+application)?|apply\\s+last\\s+date|closing\\s+date|application\\s+deadline|आवेदन(?:\\s+करने)?\\s+की\\s+अंतिम\\s+तिथि|अंतिम\\s+तिथि)${DATE_SEP}${DATE_SINGLE_CAP}`,
      'i'
    ),
    excludeBeforeRegex: /(?:fee|payment|pay\s+exam|challan|hard\s*copy|print|objection|correction|admit|result|शुल्क|फीस|भुगतान|चालान|हार्ड\s*कॉपी|प्रिंट|आपत्ति|सुधार|संशोधन|करेक्शन|प्रवेश\s*पत्र)/i,
    detectConflict: true
  },
  {
    field: 'start_date',
    labelHi: 'आवेदन प्रारंभ तिथि',
    factType: 'date',
    regex: new RegExp(
      `(?:start(?:ing)?\\s+date|application\\s+begins?|apply\\s+start|registration\\s+start|प्रारंभ\\s+तिथि|आवेदन\\s+शुरू|ऑनलाइन\\s+आवेदन\\s+(?:करने\\s+की\\s+तिथि|प्रारंभ))${DATE_SEP}${DATE_SINGLE_CAP}`,
      'i'
    ),
    detectConflict: true
  },
  {
    field: 'fee_last_date',
    labelHi: 'शुल्क जमा करने की अंतिम तिथि',
    factType: 'date',
    regex: new RegExp(
      `(?:fee\\s+last\\s+date|last\\s+date\\s+(?:for|to\\s+pay)\\s+(?:exam\\s+)?fee|payment\\s+last\\s+date|fee\\s+payment\\s+deadline|शुल्क\\s+जमा\\s+करने\\s+की\\s+अंतिम\\s+तिथि|फीस\\s+जमा\\s+अंतिम\\s+तिथि|भुगतान\\s+की\\s+अंतिम\\s+तिथि)${DATE_SEP}${DATE_SINGLE_CAP}`,
      'i'
    ),
    detectConflict: true
  },
  {
    field: 'correction_date',
    labelHi: 'सुधार (Correction) तिथि',
    factType: 'date',
    regex: new RegExp(
      `(?:correction\\s+(?:date|window)|edit\\s+window|form\\s+correction|सुधार\\s+तिथि|संशोधन\\s+तिथि|करेक्शन\\s+(?:तिथि|विंडो))${DATE_SEP}${DATE_RANGE_OR_SINGLE}`,
      'i'
    ),
    detectConflict: false
  },
  {
    field: 'exam_date',
    labelHi: 'परीक्षा तिथि',
    factType: 'date',
    regex: new RegExp(
      `(?:exam(?:ination)?\\s+date|written\\s+exam\\s+date|परीक्षा\\s+तिथि|परीक्षा\\s+की\\s+तिथि)${DATE_SEP}${DATE_RANGE_OR_SINGLE}`,
      'i'
    ),
    detectConflict: false
  },
  {
    field: 'admit_card_date',
    labelHi: 'एडमिट कार्ड तिथि',
    factType: 'date',
    regex: new RegExp(
      `(?:admit\\s+card(?:\\s+date|\\s+release)?|hall\\s+ticket\\s+date|प्रवेश\\s+पत्र\\s+तिथि|एडमिट\\s+कार्ड\\s+तिथि)${DATE_SEP}${DATE_SINGLE_CAP}`,
      'i'
    ),
    detectConflict: false
  },
  {
    field: 'result_date',
    labelHi: 'परिणाम (Result) तिथि',
    factType: 'date',
    regex: new RegExp(
      `(?:result\\s+(?:date|declared|announcement)|merit\\s+list\\s+date|परिणाम\\s+तिथि|रिजल्ट\\s+तिथि|मेरिट\\s+लिस्ट\\s+तिथि)${DATE_SEP}${DATE_SINGLE_CAP}`,
      'i'
    ),
    detectConflict: false
  },
  {
    field: 'advertisement_no',
    labelHi: 'विज्ञापन संख्या (Advt. No.)',
    factType: 'text',
    regex: /(?:advt\.?\s*no\.?|advertisement\s*(?:no\.?|number)|विज्ञापन\s*संख्या)[^a-zA-Z0-9\n]{0,18}([A-Z0-9][A-Z0-9/.\-_]{2,30})/i,
    detectConflict: true
  },
  {
    field: 'total_vacancies',
    labelHi: 'कुल पद (Total Vacancies)',
    factType: 'count',
    regex: /(?:total\s+(?:vacanc(?:y|ies)|posts?)|no\.?\s*of\s*posts?|कुल\s+(?:पद|रिक्तियाँ|रिक्त\s+पद))[^0-9०-९\n]{0,25}([0-9०-९]{1,6}(?:,[0-9०-९]{2,3})*)\s*(?:posts?|vacanc|पद)?/i,
    detectConflict: true
  },
  {
    field: 'salary_pay_scale',
    labelHi: 'वेतनमान (Pay Scale)',
    factType: 'amount_benefit',
    regex: /(?:salary|pay\s*scale|pay\s*level|वेतनमान|मासिक\s*वेतन|मानदेय)[^₹\d०-९A-Za-z\n]{0,22}((?:₹|rs\.?\s*|inr\s*)[0-9०-९]{1,7}(?:,[0-9०-९]{2,3})*(?:\s*[-–]\s*(?:₹|rs\.?\s*)?[0-9०-९]{1,7}(?:,[0-9०-९]{2,3})*)?(?:\s*(?:रुपये|रुपए|\/-))?|level[\s-]*\d{1,2})/i,
    detectConflict: false
  },
  {
    field: 'application_fee',
    labelHi: 'आवेदन शुल्क (Application Fee)',
    factType: 'amount_fee',
    // STRICT: word boundaries on category acronyms AND explicit fee context guard (never misclassify ₹30k/₹75k scholarships!)
    regex: new RegExp(
      `(?:\\b(?:application\\s+fee|exam(?:ination)?\\s+fee|registration\\s+fee|form\\s+fee)\\b|आवेदन\\s+शुल्क|परीक्षा\\s+शुल्क|पंजीकरण\\s+शुल्क|सामान्य\\s*\\/\\s*ओबीसी|\\b(?:general|ur|obc|ebc|bc|ews|sc|st|female)\\b)[^₹0-9०-९\\n]{0,28}${AMOUNT_CAP}`,
      'i'
    ),
    lineContextGuard: (line, heading) => {
      const hasFeeCtx = FEE_CONTEXT_RE.test(line) || FEE_CONTEXT_RE.test(heading);
      if (!hasFeeCtx) return false;
      // Extra safety: if the line itself is about scholarship/benefit/income/salary and has no fee word, reject
      if (BENEFIT_CONTEXT_RE.test(line) && !FEE_CONTEXT_RE.test(line)) return false;
      return true;
    },
    detectConflict: false
  },
  {
    field: 'scholarship_amount',
    labelHi: 'छात्रवृत्ति / लाभ राशि',
    factType: 'amount_benefit',
    regex: new RegExp(
      `(?:scholarship\\s+amount|financial\\s+assistance|benefit\\s+amount|grant\\s+amount|stipend|छात्रवृत्ति(?:\\s+राशि)?|स्कॉलरशिप(?:\\s+राशि)?|वित्तीय\\s+सहायता|सहायता\\s+राशि|प्रोत्साहन\\s+राशि|लाभ\\s*(?:\\||[:\\-–])|वार्षिक\\s+छात्रवृत्ति)[^₹0-9०-९\\n]{0,45}${AMOUNT_CAP}`,
      'i'
    ),
    lineContextGuard: (line) => !FEE_CONTEXT_RE.test(line),
    detectConflict: false
  },
  {
    field: 'age_limit',
    labelHi: 'आयु सीमा (Age Limit)',
    factType: 'count',
    regex: /(?:age\s+limit|maximum\s+age|minimum\s+age|आयु\s+सीमा|न्यूनतम\s+आयु|अधिकतम\s+आयु)[^0-9०-९\n]{0,25}([0-9०-९]{2}\s*(?:to|-|से)\s*[0-9०-९]{2}\s*(?:years?|वर्ष)?|[0-9०-९]{2}\s*(?:years?|वर्ष))/i,
    detectConflict: false
  },
  {
    field: 'qualification',
    labelHi: 'शैक्षणिक योग्यता (Qualification)',
    factType: 'text',
    regex: /(?:educational\s+qualification|eligibility\s+criteria|qualification|शैक्षणिक\s+योग्यता|पात्रता|लाभार्थी)\s*(?:\|\s*|\s*[:\-–]\s*)([^\n|]{6,220})/i,
    headingBulletRegex: /(?:educational\s+qualification|eligibility|शैक्षणिक\s+योग्यता|पात्रता)/i,
    preferBullets: true,
    lineContextGuard: (_line, _heading, matchVal) => !isIntroLeadInSentence(matchVal),
    detectConflict: false
  },
  {
    field: 'required_documents',
    labelHi: 'आवश्यक दस्तावेज़',
    factType: 'text',
    regex: /(?:required\s+documents?|documents?\s+required|आवश्यक\s+दस्तावे[ज़ज]|जरूरी\s+दस्तावे[ज़ज])\s*(?:\|\s*|\s*[:\-–]\s*)([^\n|]{6,220})/i,
    headingBulletRegex: /(?:required\s+documents?|documents?\s+required|आवश्यक\s+दस्तावे[ज़ज]|जरूरी\s+दस्तावे[ज़ज])/i,
    preferBullets: true,
    lineContextGuard: (_line, _heading, matchVal) => !isIntroLeadInSentence(matchVal),
    detectConflict: false
  },
  {
    field: 'selection_process',
    labelHi: 'चयन प्रक्रिया (Selection Process)',
    factType: 'text',
    regex: /(?:selection\s+process|mode\s+of\s+selection|चयन\s+प्रक्रिया)\s*(?:\|\s*|\s*[:\-–]\s*)([^\n|]{8,220})/i,
    headingBulletRegex: /(?:selection\s+process|mode\s+of\s+selection|चयन\s+प्रक्रिया)/i,
    preferBullets: true,
    lineContextGuard: (_line, _heading, matchVal) => !isIntroLeadInSentence(matchVal),
    detectConflict: false
  },
  {
    field: 'renewal_condition',
    labelHi: 'नवीनीकरण (Renewal) नियम',
    factType: 'text',
    regex: /(?:renewal\s+(?:process|criteria|condition|eligibility|rules?)|नवीनीकरण\s+(?:नियम|प्रक्रिया|शर्तें))\s*(?:\|\s*|\s*[:\-–]\s*)([^\n|]{8,220})/i,
    headingBulletRegex: /(?:renewal|नवीनीकरण|रिन्यूअल)/i,
    preferBullets: true,
    lineContextGuard: (_line, _heading, matchVal) => !isIntroLeadInSentence(matchVal),
    detectConflict: false
  },
  {
    field: 'verification_dbt',
    labelHi: 'सत्यापन एवं DBT भुगतान',
    factType: 'text',
    regex: /(?:verification\s+process|dbt\s+payment|pfms|institute\s+verification|district\s+nodal|सत्यापन\s+प्रक्रिया|संस्थान\s+सत्यापन|डीबीटी\s+भुगतान)\s*(?:\|\s*|\s*[:\-–]\s*)([^\n|]{8,220})/i,
    headingBulletRegex: /(?:verification\s+process|dbt|pfms|सत्यापन\s+प्रक्रिया|भुगतान\s+स्थिति)/i,
    preferBullets: true,
    lineContextGuard: (_line, _heading, matchVal) => !isIntroLeadInSentence(matchVal),
    detectConflict: false
  },
  {
    field: 'class_session',
    labelHi: 'कक्षा / कोर्स एवं सत्र',
    factType: 'text',
    regex: /(?:शैक्षणिक\s+सत्र\s*(?:\|\s*|\s*[:\-–]\s*)(20\d{2}(?:\s*[-–]\s*\d{2,4})?)|(?:class\s*(?:10th|12th|10|12|9th|11th|8th)|कक्षा\s*(?:10|12|10वीं|12वीं|मैट्रिक|इंटर))[^.\n|]{0,40}(?:20\d{2}(?:\s*[-–]\s*\d{2,4})?))/i,
    lineContextGuard: (line, _heading, matchVal) =>
      // Never extract URL slugs like `matric-scholarship-2026-27`, while allowing `2025-26`!
      !/[a-z]+-[a-z0-9-]+/i.test(matchVal.trim()) && !/https?:\/\//i.test(line),
    detectConflict: false
  },
  {
    field: 'subjects_info',
    labelHi: 'विषय सूची (Subjects)',
    factType: 'text',
    regex: /(?:subjects?|available\s+subjects?|विषय(?:\s+सूची)?)\s*(?:\|\s*|\s*[:\-–]\s*)([^\n|]{6,160})/i,
    headingBulletRegex: /(?:subjects?|विषय(?:\s+सूची)?)/i,
    lineContextGuard: (_line, _heading, matchVal) =>
      // Never match table headers like `| विषय | विवरण |`
      !/^(विवरण|जानकारी|details|description|value|name|नाम)$/i.test(matchVal.trim()),
    detectConflict: false
  },
  {
    field: 'important_instructions',
    labelHi: 'महत्वपूर्ण निर्देश',
    factType: 'text',
    regex: /(?:important\s+instructions?|official\s+instructions?|महत्वपूर्ण\s+निर्देश|जरूरी\s+निर्देश)\s*(?:\|\s*|\s*[:\-–]\s*)([^\n|]{10,220})/i,
    headingBulletRegex: /(?:important\s+instructions?|महत्वपूर्ण\s+निर्देश|जरूरी\s+निर्देश)/i,
    preferBullets: true,
    lineContextGuard: (_line, _heading, matchVal) => !isIntroLeadInSentence(matchVal),
    detectConflict: false
  }
];

/**
 * Extracts key facts with source references across all chunks and flags genuine contradictions
 * (e.g. different last dates or vacancy counts in different sections/sources).
 */
export function extractSourceFactsAndConflicts(
  sources: Array<{
    url: string;
    kind: SourceFactRecord['sourceKind'];
    isOfficialSource: boolean;
    text: string;
  }>
): ChunkExtractionBundle {
  const allChunks: SourceTextChunk[] = [];
  const coreFacts: SourceFactRecord[] = [];
  const urlFacts: SourceFactRecord[] = [];
  let totalChars = 0;

  for (const src of sources) {
    if (!src.text || !src.text.trim()) continue;
    totalChars += src.text.length;
    const srcChunks = splitSourceIntoOverlappingChunks(src.text);
    for (const chunk of srcChunks) {
      allChunks.push({
        ...chunk,
        index: allChunks.length,
        sourceUrl: src.url,
        sourceKind: src.kind,
        isOfficialSource: src.isOfficialSource
      });
    }

    // CRITICAL: Strip trailing `## EXTRACTED PAGE LINKS` section before running fact extraction
    // so link labels/URL slugs NEVER produce bogus facts!
    const linksMarkerIdx = src.text.indexOf('## EXTRACTED PAGE LINKS');
    const factScanText = (linksMarkerIdx >= 0 ? src.text.slice(0, linksMarkerIdx) : src.text).trim();

    // Run deterministic fact extraction strictly on the cleaned main article text
    for (const rule of FACT_RULES) {
      const hits: Array<{ value: string; snippet: string; sourceHeading: string; tableRow?: string; charOffset: number }> = [];
      if (rule.preferBullets && rule.headingBulletRegex) {
        hits.push(...extractHeadingBulletSummary(factScanText, rule.headingBulletRegex));
      }
      if (hits.length === 0) {
        hits.push(
          ...extractMatchesWithSnippet(
            factScanText,
            rule.regex,
            rule.field,
            5,
            rule.excludeBeforeRegex,
            rule.lineContextGuard
          )
        );
      }
      // Fallback: check heading + bullet block if inline regex found nothing
      if (hits.length === 0 && !rule.preferBullets && rule.headingBulletRegex) {
        hits.push(...extractHeadingBulletSummary(factScanText, rule.headingBulletRegex));
      }
      for (const hit of hits) {
        coreFacts.push({
          field: rule.field,
          labelHi: rule.labelHi,
          value: hit.value,
          sourceUrl: src.url,
          sourceKind: src.kind,
          isOfficialSource: src.isOfficialSource,
          snippet: hit.snippet,
          sectionHintHi: getSectionHintForField(rule.field),
          sourceHeading: hit.sourceHeading,
          tableRow: hit.tableRow,
          factType: rule.factType,
          classificationStatus: 'classified',
          charOffset: hit.charOffset
        });
      }
    }

    // Explicit free/no-fee detection (so FAQ "कोई आवेदन शुल्क नहीं है / निःशुल्क" is preserved!)
    const hasFeeFact = coreFacts.some((f) => f.field === 'application_fee' && f.sourceUrl === src.url);
    if (!hasFeeFact) {
      const freeFeeMatch = factScanText.match(
        /(?:कोई\s+आवेदन\s+शुल्क\s+नहीं|आवेदन\s+(?:प्रक्रिया\s+)?(?:पूरी\s+तरह\s+)?निः?शुल्क|निशुल्क\s+आवेदन|no\s+application\s+fee|application\s+fee\s*[:\-–|]\s*(?:₹\s*0|0|nil|free|none))/i
      );
      if (freeFeeMatch && typeof freeFeeMatch.index === 'number') {
        const line = getLineAt(factScanText, freeFeeMatch.index);
        if (!isLinkOrUrlSlugLine(line)) {
          coreFacts.push({
            field: 'application_fee',
            labelHi: 'आवेदन शुल्क (Application Fee)',
            value: 'निःशुल्क (कोई आवेदन शुल्क नहीं)',
            sourceUrl: src.url,
            sourceKind: src.kind,
            isOfficialSource: src.isOfficialSource,
            snippet: line.slice(0, 220),
            sectionHintHi: getSectionHintForField('application_fee'),
            sourceHeading: findHeadingAbove(factScanText, freeFeeMatch.index),
            factType: 'amount_fee',
            classificationStatus: 'classified',
            charOffset: freeFeeMatch.index
          });
        }
      }
    }

    // Detect standalone prose round deadlines (e.g. "डेडलाइन 30 सितंबर 2025", "10 जनवरी से 30 जनवरी 2026 तक होता है")
    // so genuine internal discrepancies (e.g. 30 Jan vs 31 Jan) are caught honestly!
    const dateAtom = `(?:\\d{1,2}\\s+(?:जनवरी|फरवरी|फ़रवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|सितम्बर|अक्टूबर|नवंबर|दिसंबर|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\s+20\\d{2})`;
    const extraDeadlineRe = new RegExp(
      `(?:डेडलाइन|deadline|round\\s*\\d+[^.\\n]{0,30}(?:बंद|closes?|ends?)|अंतिम\\s+तारीख)[^0-9०-९\\n]{0,28}(${dateAtom})|से\\s+(${dateAtom})\\s+तक\\s+(?:होता|चलेगा|चलेगी|रहेगा|रहेगी|आवेदन)`,
      'gi'
    );
    let edm: RegExpExecArray | null;
    while ((edm = extraDeadlineRe.exec(factScanText)) !== null) {
      const line = getLineAt(factScanText, edm.index);
      if (isLinkOrUrlSlugLine(line)) continue;
      const val = cleanExtractedCell(edm[1] || edm[2] || '');
      if (!val) continue;
      coreFacts.push({
        field: 'last_date',
        labelHi: 'आवेदन की अंतिम तिथि (अतिरिक्त संदर्भ)',
        value: val,
        sourceUrl: src.url,
        sourceKind: src.kind,
        isOfficialSource: src.isOfficialSource,
        snippet: line.slice(0, 220),
        sectionHintHi: getSectionHintForField('last_date'),
        sourceHeading: findHeadingAbove(factScanText, edm.index),
        factType: 'date',
        classificationStatus: 'classified',
        charOffset: edm.index
      });
    }

    // Collect ambiguous ₹ amounts that matched NEITHER fee NOR scholarship/benefit NOR salary rules
    const classifiedAmountDigits = new Set(
      coreFacts
        .filter((f) => f.sourceUrl === src.url && (f.factType === 'amount_fee' || f.factType === 'amount_benefit'))
        .map((f) => toAsciiDigits(f.value).replace(/,/g, '').match(/\d+/)?.[0] || '')
        .filter(Boolean)
    );
    const anyAmountRe = /(?:₹|rs\.?\s*|inr\s*)([0-9०-९]{1,7}(?:,[0-9०-९]{2,3})*)|([0-9०-९]{1,7}(?:,[0-9०-९]{2,3})*)\s*(?:रुपये|रुपए|रुपया)/gi;
    let am: RegExpExecArray | null;
    let ambCount = 0;
    while ((am = anyAmountRe.exec(factScanText)) !== null && ambCount < 5) {
      const rawNum = toAsciiDigits(am[1] || am[2] || '').replace(/,/g, '');
      if (!rawNum || Number(rawNum) < 50 || classifiedAmountDigits.has(rawNum)) continue;
      const line = getLineAt(factScanText, am.index);
      if (isLinkOrUrlSlugLine(line)) continue;
      const heading = findHeadingAbove(factScanText, am.index);
      // Classify strictly only when context is crystal clear; otherwise keep Ambiguous!
      const isClearIncome = /(?:income|पारिवारिक\s+आय|वार्षिक\s+आय|family\s+income)/i.test(line);
      const isClearBenefit = BENEFIT_CONTEXT_RE.test(line) && !FEE_CONTEXT_RE.test(line);
      const isClearFee = FEE_CONTEXT_RE.test(line) && !BENEFIT_CONTEXT_RE.test(line);
      if (isClearBenefit) {
        classifiedAmountDigits.add(rawNum);
        coreFacts.push({
          field: 'scholarship_amount',
          labelHi: 'छात्रवृत्ति / लाभ राशि',
          value: `₹${rawNum}`,
          sourceUrl: src.url,
          sourceKind: src.kind,
          isOfficialSource: src.isOfficialSource,
          snippet: line.slice(0, 220),
          sectionHintHi: getSectionHintForField('scholarship_amount'),
          sourceHeading: heading,
          factType: 'amount_benefit',
          classificationStatus: 'classified',
          charOffset: am.index
        });
      } else if (isClearFee) {
        classifiedAmountDigits.add(rawNum);
        coreFacts.push({
          field: 'application_fee',
          labelHi: 'आवेदन शुल्क (Application Fee)',
          value: `₹${rawNum}`,
          sourceUrl: src.url,
          sourceKind: src.kind,
          isOfficialSource: src.isOfficialSource,
          snippet: line.slice(0, 220),
          sectionHintHi: getSectionHintForField('application_fee'),
          sourceHeading: heading,
          factType: 'amount_fee',
          classificationStatus: 'classified',
          charOffset: am.index
        });
      } else if (!isClearIncome) {
        classifiedAmountDigits.add(rawNum);
        ambCount += 1;
        coreFacts.push({
          field: 'important_instructions',
          labelHi: 'संदिग्ध राशि संदर्भ (Ambiguous)',
          value: `₹${rawNum}`,
          sourceUrl: src.url,
          sourceKind: src.kind,
          isOfficialSource: src.isOfficialSource,
          snippet: line.slice(0, 220),
          sectionHintHi: 'संबंधित मुख्य सेक्शन (संदर्भ जाँचें)',
          sourceHeading: heading,
          factType: 'amount_ambiguous',
          classificationStatus: 'ambiguous',
          charOffset: am.index
        });
      }
    }

    // Collect official domain URLs referenced inside this source (kept separate from core fact cap!)
    const govMatches = src.text.match(/https?:\/\/[a-z0-9.-]+\.(?:gov|nic|ac|edu|res)\.in[^\s)"'\]]*/gi) || [];
    const seenGov = new Set<string>();
    for (const u of govMatches.slice(0, 12)) {
      const clean = u.replace(/[.,;)]+$/, '');
      if (seenGov.has(clean.toLowerCase())) continue;
      seenGov.add(clean.toLowerCase());
      urlFacts.push({
        field: 'official_url',
        labelHi: 'आधिकारिक URL संदर्भ',
        value: clean,
        sourceUrl: src.url,
        sourceKind: src.kind,
        isOfficialSource: src.isOfficialSource,
        snippet: clean,
        sectionHintHi: 'महत्वपूर्ण लिंक (Important Links)',
        factType: 'url',
        classificationStatus: 'classified'
      });
    }
  }

  // Deduplicate identical normalized facts from the same source URL
  // For numeric amounts (scholarship_amount / salary_pay_scale), compare digits so "₹30,000" & "30,000 रुपए प्रतिवर्ष" merge cleanly!
  const dedupedCoreFacts: SourceFactRecord[] = [];
  const seenCore = new Set<string>();
  for (const f of coreFacts) {
    const rawNorm = normalizeFactValue(f.value, f.field);
    const dedupVal =
      f.field === 'scholarship_amount' || f.field === 'application_fee'
        ? (rawNorm.match(/\d+/)?.[0] || rawNorm)
        : rawNorm;
    const k = `${f.field}|${dedupVal}|${f.sourceUrl}`;
    if (seenCore.has(k)) continue;
    seenCore.add(k);
    dedupedCoreFacts.push(f);
  }

  // Detect real conflicts (same field with clearly distinct canonical values — NO false format conflicts!)
  const conflicts: SourceConflictRecord[] = [];
  for (const rule of FACT_RULES) {
    if (!rule.detectConflict) continue;
    const relevant = dedupedCoreFacts.filter((f) => f.field === rule.field);
    if (relevant.length < 2) continue;
    const uniqueValues = new Map<string, { display: string; sources: Set<string> }>();
    for (const f of relevant) {
      const norm = normalizeFactValue(f.value, rule.field);
      if (!uniqueValues.has(norm)) {
        uniqueValues.set(norm, { display: f.value, sources: new Set([f.sourceUrl]) });
      } else {
        uniqueValues.get(norm)!.sources.add(f.sourceUrl);
      }
    }
    if (uniqueValues.size > 1) {
      const values = Array.from(uniqueValues.values()).map((v) => v.display);
      const srcs = Array.from(
        new Set(Array.from(uniqueValues.values()).flatMap((v) => Array.from(v.sources)))
      );
      conflicts.push({
        field: rule.field,
        labelHi: rule.labelHi,
        values: values.slice(0, 5),
        sources: srcs.slice(0, 4),
        severity: rule.field === 'last_date' || rule.field === 'total_vacancies' ? 'high' : 'warning',
        messageHi: `${rule.labelHi} में विरोधाभासी मान मिले: ${values.slice(0, 4).join(' बनाम ')}। कृपया आधिकारिक नोटिफिकेशन PDF से पुष्टि करें।`
      });
    }
  }

  // Update total count across combined chunk list
  const totalChunks = allChunks.length;
  const normalizedChunks = allChunks.map((c, idx) => ({ ...c, index: idx, total: totalChunks }));

  // Keep up to 100 core facts and up to 20 unique official URL references so URLs never push out real facts
  const facts = [...dedupedCoreFacts.slice(0, 100), ...urlFacts.slice(0, 20)];

  return {
    chunks: normalizedChunks,
    facts,
    conflicts,
    totalChars,
    chunksProcessed: totalChunks
  };
}

/**
 * Formats extracted Fact Ledger + Conflicts into a concise block for the AI generation prompt
 * so Gemini verifies against ALL chunks (including middle and bottom sections of long articles).
 */
export function formatFactLedgerForPrompt(
  facts: SourceFactRecord[],
  conflicts: SourceConflictRecord[]
): string {
  const parts: string[] = [];
  const conflictFields = new Set(conflicts.map((c) => c.field));
  const keyFacts = facts.filter((f) => f.field !== 'official_url').slice(0, 100);
  if (keyFacts.length > 0) {
    parts.push('INTERNAL EXTRACTED SOURCE FACT LEDGER (ZERO OMISSION MANDATE — INCLUDE EVERY NON-CONFLICTING, NON-AMBIGUOUS FACT IN ITS TARGET SECTION; NEVER COPY [OFFICIAL]/[REFERENCE]/[AMBIGUOUS] TAGS INTO PUBLIC ARTICLE):');
    for (const f of keyFacts) {
      const conflictFlag = conflictFields.has(f.field) ? ' [CONFLICTING — DO NOT CONFIRM IN PUBLIC TEXT]' : '';
      const ambiguousFlag = f.classificationStatus === 'ambiguous' ? ' [AMBIGUOUS — DO NOT GUESS AS FEE OR BENEFIT]' : '';
      const hint = f.sectionHintHi ? ` → Target Section: ${f.sectionHintHi}` : '';
      const origin = f.sourceHeading ? ` | From: "${f.sourceHeading}"` : '';
      parts.push(
        `- [${f.isOfficialSource ? 'OFFICIAL' : 'REFERENCE'}] ${f.labelHi}: "${f.value}"${conflictFlag}${ambiguousFlag}${hint}${origin} (Source: ${f.sourceUrl})`
      );
    }
  }
  if (conflicts.length > 0) {
    parts.push('\nINTERNAL DETECTED SOURCE CONFLICTS (LOG DETAILS ONLY IN warnings[]/sourceEvidence[] — NEVER WRITE CONFLICT NOTES OR DISPUTED DATES AS CONFIRMED IN PUBLIC POST):');
    for (const c of conflicts) {
      parts.push(`- CONFLICT in ${c.labelHi}: ${c.values.join(' vs ')} (${c.sources.join(', ')})`);
    }
  }
  return parts.join('\n');
}

export interface FormattedChunksResult {
  text: string;
  chunksSent: number;
  chunksTotal: number;
  truncated: boolean;
  truncatedChars: number;
  skippedChunkIndices: number[];
}

/**
 * Formats ALL overlapping chunks in strict sequential order so NO middle sections
 * (renewal rules, verification steps, tables, instructions, notes) are silently cut!
 * Only truncates if total raw text truly exceeds `maxTotalChars`, and reports exact shortfall.
 */
export function formatOrderedChunksForPrompt(
  chunks: SourceTextChunk[],
  maxTotalChars = 140000
): FormattedChunksResult {
  if (!chunks || chunks.length === 0) {
    return {
      text: '',
      chunksSent: 0,
      chunksTotal: 0,
      truncated: false,
      truncatedChars: 0,
      skippedChunkIndices: []
    };
  }

  const totalCharsAll = chunks.reduce((sum, c) => sum + c.text.length, 0);
  const parts: string[] = [];
  const skippedChunkIndices: number[] = [];
  let usedChars = 0;
  let chunksSent = 0;

  for (let i = 0; i < chunks.length; i++) {
    const ch = chunks[i];
    const header = `### CHUNK ${i + 1}/${chunks.length} [${ch.headingContext || 'Content'}]${ch.hasTable ? ' [HAS_TABLE]' : ''}${ch.hasDates ? ' [HAS_DATES]' : ''}${ch.hasAmountsOrFees ? ' [HAS_AMOUNTS]' : ''}`;
    const safeBody = ch.text.replace(/<\/?UNTRUSTED_REFERENCE_DATA>/gi, '[TAG_REMOVED]');
    const block = `${header}\n${safeBody}`;

    if (usedChars + block.length <= maxTotalChars) {
      parts.push(block);
      usedChars += block.length + 2;
      chunksSent += 1;
    } else if (usedChars < maxTotalChars) {
      const remaining = Math.max(0, maxTotalChars - usedChars - header.length - 12);
      if (remaining >= 400) {
        parts.push(`${header}\n${safeBody.slice(0, remaining)}\n[... सीमा समाप्त: आगे का भाग शामिल नहीं हो सका]`);
        usedChars = maxTotalChars;
        chunksSent += 1;
      } else {
        skippedChunkIndices.push(i);
      }
    } else {
      skippedChunkIndices.push(i);
    }
  }

  const truncated = skippedChunkIndices.length > 0 || usedChars < totalCharsAll && totalCharsAll > maxTotalChars;
  const truncatedChars = Math.max(0, totalCharsAll - Math.min(totalCharsAll, maxTotalChars));

  return {
    text: parts.join('\n\n'),
    chunksSent,
    chunksTotal: chunks.length,
    truncated,
    truncatedChars,
    skippedChunkIndices
  };
}
