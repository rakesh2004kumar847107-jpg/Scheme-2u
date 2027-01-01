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
        hasDates: /\b\d{1,2}[/-]\d{1,2}[/-]20\d{2}\b/i.test(clean),
        hasAmountsOrFees: /(?:₹|rs\.?|inr|fee|शुल्क|राशि|amount|scholarship)/i.test(clean)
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
      hasDates: /\b\d{1,2}[/-]\d{1,2}[/-]20\d{2}\b/i.test(trimmed),
      hasAmountsOrFees: /(?:₹|rs\.?|inr|fee|शुल्क|राशि|amount|scholarship)/i.test(trimmed)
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

function normalizeFactValue(raw: string): string {
  return raw
    .replace(/,/g, '')
    .replace(/\s+/g, ' ')
    .replace(/[.।]+$/, '')
    .trim()
    .toLowerCase();
}

function extractMatchesWithSnippet(
  text: string,
  regex: RegExp,
  maxPerSource = 4
): Array<{ value: string; snippet: string }> {
  const results: Array<{ value: string; snippet: string }> = [];
  const seen = new Set<string>();
  const globalRe = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : `${regex.flags}g`);
  let m: RegExpExecArray | null;
  while ((m = globalRe.exec(text)) !== null && results.length < maxPerSource) {
    const rawVal = (m[1] || m[0] || '').replace(/\s+/g, ' ').trim();
    if (!rawVal || rawVal.length < 2 || rawVal.length > 80) continue;
    const norm = normalizeFactValue(rawVal);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    const start = Math.max(0, m.index - 45);
    const end = Math.min(text.length, m.index + m[0].length + 65);
    results.push({
      value: rawVal,
      snippet: text.slice(start, end).replace(/\s+/g, ' ').trim()
    });
  }
  return results;
}

const FACT_RULES: Array<{
  field: SourceFactRecord['field'];
  labelHi: string;
  regex: RegExp;
  detectConflict: boolean;
}> = [
  {
    field: 'last_date',
    labelHi: 'आवेदन की अंतिम तिथि',
    regex: /(?:last\s+date(?:\s+to\s+apply)?|apply\s+last\s+date|closing\s+date|deadline|अंतिम\s+तिथि)[^0-9\n]{0,30}(\d{1,2}[/-]\d{1,2}[/-]20\d{2}|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+20\d{2})/i,
    detectConflict: true
  },
  {
    field: 'start_date',
    labelHi: 'आवेदन प्रारंभ तिथि',
    regex: /(?:start(?:ing)?\s+date|application\s+begins?|apply\s+start|प्रारंभ\s+तिथि|आवेदन\s+शुरू)[^0-9\n]{0,30}(\d{1,2}[/-]\d{1,2}[/-]20\d{2}|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+20\d{2})/i,
    detectConflict: true
  },
  {
    field: 'fee_last_date',
    labelHi: 'शुल्क जमा करने की अंतिम तिथि',
    regex: /(?:fee\s+last\s+date|last\s+date\s+for\s+fee|pay\s+exam\s+fee\s+last|शुल्क\s+जमा\s+करने\s+की\s+अंतिम\s+तिथि)[^0-9\n]{0,30}(\d{1,2}[/-]\d{1,2}[/-]20\d{2}|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+20\d{2})/i,
    detectConflict: true
  },
  {
    field: 'correction_date',
    labelHi: 'सुधार (Correction) तिथि',
    regex: /(?:correction\s+date|edit\s+window|form\s+correction|सुधार\s+तिथि|संशोधन\s+तिथि)[^0-9\n]{0,30}(\d{1,2}[/-]\d{1,2}[/-]20\d{2}(?:\s*(?:to|-|से)\s*\d{1,2}[/-]\d{1,2}[/-]20\d{2})?|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+20\d{2})/i,
    detectConflict: false
  },
  {
    field: 'exam_date',
    labelHi: 'परीक्षा तिथि',
    regex: /(?:exam(?:ination)?\s+date|परीक्षा\s+तिथि)[^0-9\n]{0,30}(\d{1,2}[/-]\d{1,2}[/-]20\d{2}|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+20\d{2})/i,
    detectConflict: false
  },
  {
    field: 'admit_card_date',
    labelHi: 'एडमिट कार्ड तिथि',
    regex: /(?:admit\s+card(?:\s+date|\s+release)?|hall\s+ticket\s+date|प्रवेश\s+पत्र\s+तिथि|एडमिट\s+कार्ड\s+तिथि)[^0-9\n]{0,30}(\d{1,2}[/-]\d{1,2}[/-]20\d{2}|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+20\d{2})/i,
    detectConflict: false
  },
  {
    field: 'result_date',
    labelHi: 'परिणाम (Result) तिथि',
    regex: /(?:result\s+date|result\s+declared|परिणाम\s+तिथि|रिजल्ट\s+तिथि)[^0-9\n]{0,30}(\d{1,2}[/-]\d{1,2}[/-]20\d{2}|\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+20\d{2})/i,
    detectConflict: false
  },
  {
    field: 'advertisement_no',
    labelHi: 'विज्ञापन संख्या (Advt. No.)',
    regex: /(?:advt\.?\s*no\.?|advertisement\s*(?:no\.?|number)|विज्ञापन\s*संख्या)[^a-z0-9\n]{0,15}([A-Z0-9][A-Z0-9/.\-_]{2,28})/i,
    detectConflict: true
  },
  {
    field: 'total_vacancies',
    labelHi: 'कुल पद (Total Vacancies)',
    regex: /(?:total\s+(?:vacanc(?:y|ies)|posts?)|कुल\s+(?:पद|रिक्तियाँ))[^0-9\n]{0,25}(\d{1,6}(?:,\d{3})*)\s*(?:posts?|vacanc|पद)?/i,
    detectConflict: true
  },
  {
    field: 'salary_pay_scale',
    labelHi: 'वेतनमान (Pay Scale)',
    regex: /(?:salary|pay\s*scale|pay\s*level|वेतनमान|मासिक\s*वेतन)[^₹\dA-Za-z\n]{0,20}((?:₹|rs\.?\s*|inr\s*)\d{1,7}(?:,\d{3})*(?:\s*[-–]\s*(?:₹|rs\.?\s*)?\d{1,7}(?:,\d{3})*)?|level[\s-]*\d{1,2})/i,
    detectConflict: false
  },
  {
    field: 'application_fee',
    labelHi: 'आवेदन शुल्क (Application Fee)',
    regex: /(?:general|ur|obc|ews|application\s+fee|आवेदन\s+शुल्क)[^₹\d\n]{0,28}((?:₹|rs\.?\s*|inr\s*)\d{1,5}(?:,\d{3})*)/i,
    detectConflict: false
  },
  {
    field: 'scholarship_amount',
    labelHi: 'छात्रवृत्ति / लाभ राशि',
    regex: /(?:scholarship\s+amount|financial\s+assistance|benefit\s+amount|grant\s+amount|छात्रवृत्ति\s+राशि|वित्तीय\s+सहायता)[^₹\d\n]{0,28}((?:₹|rs\.?\s*|inr\s*)\d{1,7}(?:,\d{3})*)/i,
    detectConflict: false
  },
  {
    field: 'age_limit',
    labelHi: 'आयु सीमा (Age Limit)',
    regex: /(?:age\s+limit|maximum\s+age|minimum\s+age|आयु\s+सीमा)[^0-9\n]{0,25}(\d{2}\s*(?:to|-|से)\s*\d{2}\s*(?:years?|वर्ष)?)/i,
    detectConflict: false
  },
  {
    field: 'qualification',
    labelHi: 'शैक्षणिक योग्यता (Qualification)',
    regex: /(?:educational\s+qualification|eligibility\s+criteria|शैक्षणिक\s+योग्यता|पात्रता)[^\n]{0,12}[:\-–]\s*([^\n|]{10,80})/i,
    detectConflict: false
  },
  {
    field: 'required_documents',
    labelHi: 'आवश्यक दस्तावेज़',
    regex: /(?:required\s+documents?|documents?\s+required|आवश्यक\s+दस्तावे[ज़ज])[^\n]{0,12}[:\-–]\s*([^\n|]{8,80})/i,
    detectConflict: false
  },
  {
    field: 'selection_process',
    labelHi: 'चयन प्रक्रिया (Selection Process)',
    regex: /(?:selection\s+process|mode\s+of\s+selection|चयन\s+प्रक्रिया)[^\n]{0,12}[:\-–]\s*([^\n|]{8,80})/i,
    detectConflict: false
  },
  {
    field: 'renewal_condition',
    labelHi: 'नवीनीकरण (Renewal) नियम',
    regex: /(?:renewal\s+(?:process|criteria|condition|eligibility)|नवीनीकरण\s+(?:नियम|प्रक्रिया|शर्तें))[^\n]{0,12}[:\-–]\s*([^\n|]{8,80})/i,
    detectConflict: false
  },
  {
    field: 'verification_dbt',
    labelHi: 'सत्यापन एवं DBT भुगतान',
    regex: /(?:verification\s+process|dbt\s+payment|pfms|institute\s+verification|district\s+nodal|सत्यापन\s+प्रक्रिया|डीबीटी\s+भुगतान)[^\n]{0,12}[:\-–]\s*([^\n|]{8,80})/i,
    detectConflict: false
  },
  {
    field: 'class_session',
    labelHi: 'कक्षा / कोर्स एवं सत्र',
    regex: /(?:class\s*(?:10th|12th|10|12|9th|11th|8th)|matric|intermediate|कक्षा\s*(?:10|12|10वीं|12वीं|मैट्रिक|इंटर))[^.\n|]{0,45}(?:20\d{2}(?:\s*[-–]\s*\d{2,4})?)/i,
    detectConflict: false
  },
  {
    field: 'subjects_info',
    labelHi: 'विषय सूची (Subjects)',
    regex: /(?:subjects?|available\s+subjects?|विषय(?:\s+सूची)?)[^\n]{0,12}[:\-–]\s*([^\n|]{8,100})/i,
    detectConflict: false
  },
  {
    field: 'important_instructions',
    labelHi: 'महत्वपूर्ण निर्देश',
    regex: /(?:important\s+instructions?|official\s+instructions?|महत्वपूर्ण\s+निर्देश|जरूरी\s+निर्देश)[^\n]{0,12}[:\-–]\s*([^\n|]{10,90})/i,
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
  const facts: SourceFactRecord[] = [];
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

    // Run deterministic fact extraction on the full cleaned text of this source
    for (const rule of FACT_RULES) {
      const hits = extractMatchesWithSnippet(src.text, rule.regex, 3);
      for (const hit of hits) {
        facts.push({
          field: rule.field,
          labelHi: rule.labelHi,
          value: hit.value,
          sourceUrl: src.url,
          sourceKind: src.kind,
          isOfficialSource: src.isOfficialSource,
          snippet: hit.snippet
        });
      }
    }

    // Collect official domain URLs referenced inside this source
    const govMatches = src.text.match(/https?:\/\/[a-z0-9.-]+\.(?:gov|nic|ac|edu|res)\.in[^\s)"'\]]*/gi) || [];
    const seenGov = new Set<string>();
    for (const u of govMatches.slice(0, 6)) {
      const clean = u.replace(/[.,;)]+$/, '');
      if (seenGov.has(clean.toLowerCase())) continue;
      seenGov.add(clean.toLowerCase());
      facts.push({
        field: 'official_url',
        labelHi: 'आधिकारिक URL संदर्भ',
        value: clean,
        sourceUrl: src.url,
        sourceKind: src.kind,
        isOfficialSource: src.isOfficialSource,
        snippet: clean
      });
    }
  }

  // Detect real conflicts (same field with clearly distinct normalized values)
  const conflicts: SourceConflictRecord[] = [];
  for (const rule of FACT_RULES) {
    if (!rule.detectConflict) continue;
    const relevant = facts.filter((f) => f.field === rule.field);
    if (relevant.length < 2) continue;
    const uniqueValues = new Map<string, { display: string; sources: Set<string> }>();
    for (const f of relevant) {
      const norm = normalizeFactValue(f.value);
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

  return {
    chunks: normalizedChunks,
    facts: facts.slice(0, 60),
    conflicts,
    totalChars,
    chunksProcessed: totalChunks
  };
}

/**
 * Formats extracted Fact Ledger + Conflicts into a concise block for the AI generation prompt
 * so Gemini verifies against ALL chunks (including middle sections of long articles).
 */
export function formatFactLedgerForPrompt(
  facts: SourceFactRecord[],
  conflicts: SourceConflictRecord[]
): string {
  const parts: string[] = [];
  const keyFacts = facts.filter((f) => f.field !== 'official_url').slice(0, 40);
  if (keyFacts.length > 0) {
    parts.push('EXTRACTED SOURCE FACT LEDGER (DO NOT CONTRADICT OR INVENT):');
    for (const f of keyFacts) {
      parts.push(
        `- [${f.isOfficialSource ? 'OFFICIAL' : 'REFERENCE'}] ${f.labelHi}: "${f.value}" (Source: ${f.sourceUrl})`
      );
    }
  }
  if (conflicts.length > 0) {
    parts.push('\nDETECTED SOURCE CONFLICTS (FLAG IN warnings[] & TRUST OFFICIAL SOURCE ONLY):');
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
