/**
 * Shared Public Content Cleanliness Utility for Scheme 2U.
 *
 * Removes internal fact-checking notes, verification status tags, conflict commentary,
 * confidence scores, and technical labels from READER-FACING public post content —
 * while NEVER modifying internal verification records (sourceEvidence, sourceConflicts,
 * verifiedFactLedger, warnings, researchBrief, verificationStatus).
 *
 * Important safety guarantees:
 * 1. NEVER blindly deletes legitimate government Hindi words like "दस्तावेज़ सत्यापन",
 *    "संस्थान सत्यापन", "जिला सत्यापन", "e-KYC सत्यापन", "OTP सत्यापन", or "सत्यापन प्रक्रिया".
 * 2. When a date line/cell/field carries an explicit conflict annotation (e.g. "विरोधाभास" /
 *    "conflict"), it does NOT strip the warning and falsely publish the disputed date as
 *    confirmed — it replaces the disputed public value with plain reader-friendly Hindi:
 *    "आधिकारिक अंतिम तिथि की पुष्टि उपलब्ध नहीं है। कृपया आधिकारिक नोटिस देखें।"
 * 3. Preserves all real dates, amounts, fees, vacancies, URLs, and Markdown table formatting.
 */

export const CONFLICT_LAST_DATE_PUBLIC_HI =
  'आधिकारिक अंतिम तिथि की पुष्टि उपलब्ध नहीं है। कृपया आधिकारिक नोटिस देखें।';
export const CONFLICT_DATE_PUBLIC_HI =
  'आधिकारिक तिथि की पुष्टि उपलब्ध नहीं है। कृपया आधिकारिक नोटिस देखें।';

/**
 * Reusable prompt instruction injected into ALL AI generation, continuation,
 * editor-assist, and repair prompts so future posts stay permanently clean.
 */
export const PUBLIC_CONTENT_CLEANLINESS_PROMPT_RULE = `PERMANENT PUBLIC CONTENT CLEANLINESS RULE (ABSOLUTE — APPLIES TO ALL PUBLIC FIELDS):
- Every reader-facing field (titleHi, titleEn, excerpt, shortSummaryHi, shortSummaryEn, fullContentHi, fullContentEn, bannerHeadlineHi, bannerSublineHi, all structured date/fee/age/eligibility/document/selection/howToApply/instruction fields, ALL Markdown tables, and ALL faqs[]) MUST contain ONLY clean, simple, natural, professional Hindi suitable for common readers.
- NEVER write ANY internal fact-checking note, source-verification tag, technical status label, or meta commentary inside public content or tables. Strictly FORBIDDEN in public fields:
  * "संदर्भ स्रोत अनुसार" / "संदर्भ स्रोत के अनुसार"
  * "असत्यापित" / "असत्यापित जानकारी" / "संदर्भ स्रोत अनुसार, असत्यापित"
  * "निष्कर्ष में विरोधाभास" / "स्रोत में विरोधाभास" / "विरोधाभास"
  * "Verification Pending" / "AI Verification Pending" / "Pending Verification"
  * "Source Says" / "Source Confirmed" / "Conflicting Information"
  * "Unverified" / "AI Verified" / "Confidence Score" / "Internal Review Note"
  * Bracketed tags like [OFFICIAL], [REFERENCE], [Source Confirmed], [Unverified], [Conflicting Information], [Fact-Check], [Internal Note], (Verification Pending), (Unverified), or any similar Hindi/English label.
- CLEAN DATE PRESENTATION:
  * If a date is confirmed from the official source, write it plainly with NO brackets or verification notes (e.g., "01 दिसंबर 2026").
  * If different sources show conflicting dates and official confirmation is NOT available, NEVER publish either disputed date as confirmed in the public post. Write plainly: "${CONFLICT_LAST_DATE_PUBLIC_HI}" (for last date) or "${CONFLICT_DATE_PUBLIC_HI}" (for other dates), or omit the disputed date from the public table.
- Keep ALL internal verification tags, conflict details, missing-info notes, and source-vs-official discrepancies STRICTLY inside internal fields ONLY (warnings[], sourceEvidence[]). NEVER delete or weaken internal fact-checking.`;

export interface InternalLabelMatch {
  label: string;
  snippet: string;
  kind: 'label' | 'conflict';
}

export interface CleanPublicTextResult {
  cleaned: string;
  removedLabels: string[];
  conflictNeutralized: boolean;
  changed: boolean;
}

export interface CleanPublicFieldChange {
  field: string;
  before: string;
  after: string;
  removedLabels: string[];
  conflictNeutralized: boolean;
}

export interface CleanPublicPostInput {
  titleHi?: string;
  titleEn?: string;
  excerpt?: string;
  shortSummaryHi?: string;
  shortSummaryEn?: string;
  fullContentHi?: string;
  fullContentEn?: string;
  bannerHeadlineHi?: string;
  bannerSublineHi?: string;
  bannerBadgeHi?: string;
  organizationHi?: string;
  organizationEn?: string;
  advertisementNumber?: string;
  totalVacancies?: string;
  salaryPayScale?: string;
  applicationStartDate?: string;
  applicationLastDate?: string;
  feeLastDate?: string;
  correctionDate?: string;
  examDate?: string;
  admitCardDate?: string;
  resultDate?: string;
  otherImportantDates?: string;
  applicationFee?: string;
  ageLimit?: string;
  eligibility?: string;
  requiredDocuments?: string;
  selectionProcess?: string;
  howToApply?: string;
  importantInstructions?: string;
  sourceChangeSummary?: string;
  faqs?: Array<{ q: string; a: string }>;
}

export interface CleanPublicPostReport {
  hadIssues: boolean;
  removedLabelsCount: number;
  uniqueRemovedLabels: string[];
  conflictDateFields: string[];
  changedFields: string[];
  changes: CleanPublicFieldChange[];
}

export interface CleanPublicPostResult<T extends CleanPublicPostInput> {
  cleaned: T;
  report: CleanPublicPostReport;
}

// Core internal/technical label tokens that trigger removal when inside brackets,
// prefixes, suffixes, or standalone verification notes.
const INTERNAL_TOKEN_CORE = [
  'संदर्भ\\s+स्रोत\\s*(?:के\\s*)?अनुसार',
  'संदर्भ\\s+वेबसाइट\\s*(?:के\\s*)?अनुसार',
  'अन्य\\s+स्रोत\\s*(?:के\\s*)?अनुसार',
  'स्रोत\\s+अनुसार',
  'निष्कर्ष\\s+में[^)\\]}।\\n]{0,60}विरोधाभास',
  'स्रोत(?:ों)?\\s+में[^)\\]}।\\n]{0,60}विरोधाभास',
  'तिथियों?\\s+में\\s+विरोधाभास',
  'विरोधाभासी\\s+(?:तथ्य|जानकारी|तिथि|तारीख)',
  'असत्यापित\\s*(?:जानकारी|तथ्य|तिथि|डेटा|स्रोत)?',
  'सत्यापित\\s+नहीं',
  'सत्यापन\\s+(?:लंबित|शेष|बाकी|अपूर्ण|पेंडिंग)',
  'आंतरिक\\s+(?:समीक्षा\\s+)?नोट',
  'फैक्ट[-\\s]?चेक(?:िंग)?\\s*नोट',
  'संपादकीय\\s+समीक्षा\\s+नोट',
  'कॉन्फिडेंस\\s*स्कोर',
  'आधिकारिक\\s+पुष्टि\\s+(?:शेष|लंबित|बाकी|पेंडिंग)',
  'verification\\s+pending',
  'pending\\s+verification',
  'ai\\s+verification\\s+pending',
  'ai\\s+verified',
  'ai\\s+fact[-\\s]?check(?:ed)?',
  'fact[-\\s]?check(?:ing)?\\s+note',
  'source\\s+says',
  'source\\s+confirmed',
  'according\\s+to\\s+reference\\s+source',
  'from\\s+reference\\s+source',
  'reference\\s+source\\s+only',
  'conflicting\\s+(?:information|dates?|facts?|data|sources?)',
  'conflict\\s+(?:detected|with|in\\s+conclusion|in\\s+source|found)',
  'unverified(?:\\s+(?:info|information|fact|date|data|source|claim))?',
  'not\\s+(?:officially\\s+)?verified',
  'confidence\\s+score',
  'internal\\s+(?:review\\s+|verification\\s+|fact[-\\s]?check\\s+)?note',
  'internal\\s+verification\\s+(?:pending|status|label)',
  'verification\\s+status\\s*:',
  'admin\\s+review\\s+(?:required|note|pending)',
  'needs\\s+(?:admin\\s+)?review',
  'editorial\\s+review\\s+note'
].join('|');

// Strict detector patterns for auditing public text (avoids false positives on
// "दस्तावेज़ सत्यापन", "संस्थान सत्यापन", "e-KYC सत्यापन", etc.)
const DETECTION_PATTERNS: Array<{ label: string; kind: 'label' | 'conflict'; regex: RegExp }> = [
  { label: 'संदर्भ स्रोत अनुसार', kind: 'label', regex: /संदर्भ\s+(?:स्रोत|वेबसाइट)\s*(?:के\s*)?अनुसार/gi },
  { label: 'असत्यापित', kind: 'label', regex: /असत्यापित/gi },
  { label: 'सत्यापित नहीं', kind: 'label', regex: /सत्यापित\s+नहीं(?:\s+है)?/gi },
  { label: 'निष्कर्ष/स्रोत में विरोधाभास', kind: 'conflict', regex: /(?:निष्कर्ष|स्रोत(?:ों)?|तिथि(?:यों)?)\s+में[^।.\n]{0,50}विरोधाभास|विरोधाभास(?:\s*[:;—\-]|(?=\s*[)\]}]))/gi },
  { label: 'विरोधाभासी जानकारी/तिथि', kind: 'conflict', regex: /विरोधाभासी\s+(?:तथ्य|जानकारी|तिथि|तारीख|डेटा)/gi },
  { label: 'सत्यापन लंबित/शेष', kind: 'label', regex: /सत्यापन\s+(?:लंबित|शेष|बाकी|पेंडिंग)/gi },
  { label: 'आंतरिक समीक्षा नोट', kind: 'label', regex: /आंतरिक\s+(?:समीक्षा\s+|सत्यापन\s+)?नोट/gi },
  { label: 'फैक्ट-चेक नोट', kind: 'label', regex: /फैक्ट[-\s]?चेक(?:िंग)?\s*नोट/gi },
  { label: 'AI Verification Pending', kind: 'label', regex: /\bAI\s+Verification\s+Pending\b/gi },
  { label: 'AI Verified', kind: 'label', regex: /\bAI\s+Verified\b/gi },
  { label: 'Verification Pending', kind: 'label', regex: /\b(?:Verification\s+Pending|Pending\s+Verification)\b/gi },
  { label: 'Source Says', kind: 'label', regex: /\bSource\s+Says\b/gi },
  { label: 'Source Confirmed', kind: 'label', regex: /\[\s*Source\s+Confirmed\s*\]|\(\s*Source\s+Confirmed\s*\)/gi },
  { label: 'Conflicting Information', kind: 'conflict', regex: /\bConflicting\s+(?:Information|Dates?|Facts?|Data)\b|\[\s*Conflicting\s+Information\s*\]/gi },
  { label: 'Unverified', kind: 'label', regex: /\[\s*Unverified\s*\]|\(\s*Unverified\b[^)]*\)|\bUnverified\s*(?:date|info|information|fact|data|source)\b|(?<=[:;—\-|]\s*)Unverified\b/gi },
  { label: 'Confidence Score', kind: 'label', regex: /\bConfidence\s+Score\b|\bकॉन्फिडेंस\s*स्कोर\b/gi },
  { label: 'Internal Review Note', kind: 'label', regex: /\bInternal\s+(?:Review\s+|Verification\s+|Fact[-\s]?Check\s+)?Note\b/gi },
  { label: 'Internal Tag [OFFICIAL]/[REFERENCE]', kind: 'label', regex: /\[\s*(?:OFFICIAL|REFERENCE|INTERNAL|REVIEW)\s*\]/gi },
  { label: 'Fact-Check Note', kind: 'label', regex: /\bFact[-\s]?Check(?:ing)?\s+Note\b/gi },
  { label: 'Admin Review Note', kind: 'label', regex: /\bAdmin\s+Review\s+(?:Note|Pending|Required)\b/gi },
  { label: 'Verification Status', kind: 'label', regex: /\bVerification\s+Status\s*:/gi }
];

// Explicit conflict indicator regex (used for safe date conflict handling)
const CONFLICT_INDICATOR_RE =
  /विरोधाभास|विरोधाभासी|conflicting\s+(?:information|dates?|facts?|sources?)|conflict\s+(?:detected|with|in|found)|(?:अलग[- ]अलग|दो)\s+(?:तिथियाँ|तिथियां|तारीखें|तारीख)|डिस्प्यूट|disputed\s+date/i;

// Date context keywords
const DATE_LABEL_RE =
  /तिथि|तारीख|date|deadline|अंतिम\s*दिन|last\s*day|exam|परीक्षा|आवेदन\s*प्रारंभ|प्रारंभ|start|last|अंतिम|correction|सुधार|counselling|काउंसलिंग|merit\s*list|मेरिट|admit\s*card|एडमिट|result|परिणाम|रिजल्ट/i;

const LAST_DATE_LABEL_RE =
  /अंतिम\s*(?:तिथि|तारीख|दिन)|last\s*date|deadline|closing\s*date|fee\s*last\s*date|शुल्क.*अंतिम/i;

// Parenthetical/bracketed annotation matcher containing at least one internal label token
const PAREN_ANNOTATION_RE = new RegExp(
  `\\s*\\(([^()\\n]{0,220}?(?:${INTERNAL_TOKEN_CORE})[^()\\n]{0,220})\\)`,
  'gi'
);
const BRACKET_ANNOTATION_RE = new RegExp(
  `\\s*\\[([^\\[\\]\\n]{0,180}?(?:${INTERNAL_TOKEN_CORE}|OFFICIAL|REFERENCE|INTERNAL)[^\\[\\]\\n]{0,180})\\]`,
  'gi'
);

// Inline standalone prefix/label tags (outside brackets)
const LINE_PREFIX_TAG_RE = new RegExp(
  `^([ \\t]*(?:[-*•]\\s+)?)(?:\\*\\*)?(?:Internal\\s+(?:Review\\s+|Verification\\s+|Fact[-\\s]?Check\\s+)?Note|Fact[-\\s]?Check(?:ing)?\\s+Note|Editorial\\s+Review\\s+Note|Verification\\s+Status|Confidence\\s+Score|Source\\s+Says|AI\\s+Verification\\s+Pending|Verification\\s+Pending|आंतरिक\\s+(?:समीक्षा\\s+|सत्यापन\\s+)?नोट|फैक्ट[-\\s]?चेक(?:िंग)?\\s*नोट|कॉन्फिडेंस\\s*स्कोर|सत्यापन\\s+स्थिति)(?:\\*\\*)?\\s*[:\\-—]?\\s*`,
  'i'
);

// Standalone whole internal-note line (remove line entirely)
const WHOLE_INTERNAL_LINE_RE = new RegExp(
  `^[ \\t]*(?:[-*•]\\s*)?(?:\\*\\*)?(?:Internal\\s+(?:Review\\s+|Verification\\s+)?Note|Fact[-\\s]?Check(?:ing)?\\s+Note|Confidence\\s+Score|Verification\\s+Status|AI\\s+Verification\\s+Pending|Verification\\s+Pending|आंतरिक\\s+(?:समीक्षा\\s+|सत्यापन\\s+)?नोट|फैक्ट[-\\s]?चेक(?:िंग)?\\s*नोट|कॉन्फिडेंस\\s*स्कोर|सत्यापन\\s+स्थिति)\\b`,
  'i'
);

// Inline trailing verification suffix separated by dash / em-dash / semicolon / comma
const TRAILING_TAG_RE = new RegExp(
  `\\s*(?:[;—–|]|\\s+-\\s+|,\\s*)(?:\\*\\*)?(?:${INTERNAL_TOKEN_CORE})(?:\\s*[:=]\\s*[0-9]+\\s*%)?(?:\\*\\*)?(?=\\s*(?:[।.|\\n]|$))`,
  'gi'
);

// Inline bare Hindi/English disclaimer phrase (e.g. "संदर्भ स्रोत अनुसार, असत्यापित।" or "संदर्भ स्रोत के अनुसार,")
const INLINE_REF_PHRASE_RE =
  /(?:संदर्भ\s+(?:स्रोत|वेबसाइट)\s*(?:के\s*)?अनुसार\s*[,;]?\s*(?:असत्यापित\s*)?[,;—\-]?\s*|Source\s+Says\s*:\s*)/gi;

// Bare "असत्यापित" suffix or prefix only when standalone (not embedded in another word)
const BARE_UNVERIFIED_SUFFIX_RE =
  /\s*(?:[,;—–\-:]\s*)?(?:\*\*)?(?:असत्यापित(?:\s+जानकारी|\s+तथ्य|\s+तिथि)?|सत्यापित\s+नहीं(?:\s+है)?|Verification\s+Pending|AI\s+Verification\s+Pending|AI\s+Verified|Unverified)(?:\*\*)?(?=\s*(?:[।.,;!?|)\]\n]|$))/gi;

// Inline confidence score e.g. "Confidence Score: 85%" or "Confidence Score 0.9"
const CONFIDENCE_INLINE_RE =
  /\s*(?:Confidence\s+Score|कॉन्फिडेंस\s*स्कोर)\s*[:=\-]?\s*[0-9]+(?:\.[0-9]+)?%?(?:\s*\/\s*100)?/gi;

// Inline "संदर्भ स्रोत अनुसार" / "Unverified" check helper for a single paren/bracket match
function looksPurelyInternalNote(innerText: string): boolean {
  const s = (innerText || '').trim();
  if (!s) return false;
  // Never strip legitimate document/institute verification phrases!
  if (/दस्तावे[ज़ज]\s+सत्यापन|संस्थान\s+सत्यापन|जिला\s+सत्यापन|OTP\s+सत्यापन|आधार\s+सत्यापन|e-?KYC\s+सत्यापन|बायोमेट्रिक\s+सत्यापन|आय\s+सत्यापन|मोबाइल\s+सत्यापन|ईमेल\s+सत्यापन/i.test(s)) {
    // Only strip if it ALSO carries an unmistakable internal tag like असत्यापित/विरोधाभास/unverified/pending/confidence
    return /असत्यापित|विरोधाभास|unverified|verification\s+pending|ai\s+verified|confidence\s+score|internal\s+review\s+note|source\s+says/i.test(s);
  }
  return true;
}

/**
 * Detects any leaked internal fact-checking / verification labels inside public text.
 * Returns empty array for clean reader-facing text (including legitimate phrases like
 * "दस्तावेज़ सत्यापन" or "संस्थान सत्यापन").
 */
export function detectInternalVerificationLabels(text?: string | null): InternalLabelMatch[] {
  if (!text || typeof text !== 'string') return [];
  const matches: InternalLabelMatch[] = [];
  const seen = new Set<string>();

  for (const pat of DETECTION_PATTERNS) {
    pat.regex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = pat.regex.exec(text)) !== null) {
      const snippet = m[0].trim();
      if (!snippet) continue;
      const key = `${pat.label}::${snippet.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      matches.push({
        label: pat.label,
        snippet: snippet.slice(0, 120),
        kind: pat.kind
      });
      if (matches.length >= 40) return matches;
    }
  }

  return matches;
}

function isMarkdownDividerRow(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  return /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?$/.test(trimmed);
}

function tidyLinePunctuation(raw: string): string {
  return raw
    .replace(/\(\s*\)/g, '')
    .replace(/\[\s*\]/g, '')
    .replace(/\s+([,।.;:!?])/g, '$1')
    .replace(/:\s*([,.;])/g, ': ')
    .replace(/,\s*,+/g, ', ')
    .replace(/[;—–]\s*(?=[।.\n]|$)/g, '')
    .replace(/:\s*$/g, (m) => m)
    .replace(/[ \t]{2,}/g, ' ')
    .trimEnd();
}

function stripInternalAnnotationsFromSegment(
  input: string,
  removedLabels: Set<string>
): { text: string; hadConflict: boolean } {
  let out = input;
  let hadConflict = false;

  // 1. Remove parenthetical internal notes: "(संदर्भ स्रोत अनुसार, असत्यापित)"
  out = out.replace(PAREN_ANNOTATION_RE, (full, inner: string) => {
    if (!looksPurelyInternalNote(inner)) return full;
    if (CONFLICT_INDICATOR_RE.test(inner)) {
      hadConflict = true;
      removedLabels.add('निष्कर्ष/स्रोत में विरोधाभास');
    } else {
      removedLabels.add(inner.trim().slice(0, 60));
    }
    return '';
  });

  // 2. Remove square-bracket internal tags: "[Unverified]", "[OFFICIAL]", "[REFERENCE]"
  out = out.replace(BRACKET_ANNOTATION_RE, (full, inner: string) => {
    if (!looksPurelyInternalNote(inner)) return full;
    if (CONFLICT_INDICATOR_RE.test(inner)) {
      hadConflict = true;
      removedLabels.add('Conflicting Information');
    } else {
      removedLabels.add(inner.trim().slice(0, 60));
    }
    return '';
  });

  // 3. Remove inline confidence score phrases
  out = out.replace(CONFIDENCE_INLINE_RE, (full) => {
    removedLabels.add('Confidence Score');
    return '';
  });

  // 4. Remove inline reference disclaimers ("संदर्भ स्रोत अनुसार, असत्यापित")
  out = out.replace(INLINE_REF_PHRASE_RE, (full) => {
    removedLabels.add(full.trim().replace(/[,;:\-—]+$/, ''));
    return '';
  });

  // 5. Remove trailing internal tags separated by dash/semicolon/comma
  out = out.replace(TRAILING_TAG_RE, (full) => {
    if (CONFLICT_INDICATOR_RE.test(full)) {
      hadConflict = true;
      removedLabels.add('निष्कर्ष/स्रोत में विरोधाभास');
    } else {
      removedLabels.add(full.replace(/^[\s,;—–\-|]+/, '').trim().slice(0, 60));
    }
    return '';
  });

  // 6. Remove bare standalone unverified/pending labels at phrase ends
  out = out.replace(BARE_UNVERIFIED_SUFFIX_RE, (full) => {
    const clean = full.replace(/^[\s,;—–\-:*]+/, '').replace(/\*+$/g, '').trim();
    if (!clean) return '';
    removedLabels.add(clean.slice(0, 60));
    return '';
  });

  // 7. Catch any remaining inline "विरोधाभास" note clause separated by colon/semicolon/comma
  if (CONFLICT_INDICATOR_RE.test(out)) {
    hadConflict = true;
    const before = out;
    out = out
      .replace(/[,;—–\-]?\s*(?:निष्कर्ष|स्रोत(?:ों)?|तिथि(?:यों)?)\s+में[^।.\n|]{0,90}विरोधाभास[^।.\n|]*/gi, '')
      .replace(/\bConflicting\s+(?:Information|Dates?|Facts?|Data)\b[^।.\n|]*/gi, '');
    if (out !== before) {
      removedLabels.add('निष्कर्ष/स्रोत में विरोधाभास');
    }
  }

  return { text: tidyLinePunctuation(out), hadConflict };
}

/**
 * Cleans a structured date field value (e.g. applicationStartDate, applicationLastDate, examDate).
 * - Confirmed date with leaked note -> plain date only ("01 दिसंबर 2026")
 * - Conflicting date -> neutral plain Hindi confirmation notice (never publishes disputed date as confirmed!)
 */
export function cleanPublicDateField(
  raw?: string | null,
  options?: { isLastDate?: boolean }
): CleanPublicTextResult {
  const original = String(raw || '');
  if (!original.trim()) {
    return { cleaned: original, removedLabels: [], conflictNeutralized: false, changed: false };
  }

  const removedLabels = new Set<string>();
  const hadConflictBefore = CONFLICT_INDICATOR_RE.test(original);
  const res = stripInternalAnnotationsFromSegment(original, removedLabels);
  const isConflict = hadConflictBefore || res.hadConflict;

  // Also detect two distinct conflicting dates separated by "vs" / "बनाम" inside a single date field
  const hasVsConflict =
    /\bvs\.?\b|बनाम/i.test(res.text) &&
    (res.text.match(/\b\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}\b|\b\d{1,2}\s+[A-Za-z\u0900-\u097f]+\s+\d{4}\b/g) || []).length >= 2;

  let cleaned: string;
  let conflictNeutralized = false;

  if (isConflict || hasVsConflict) {
    cleaned = options?.isLastDate ? CONFLICT_LAST_DATE_PUBLIC_HI : CONFLICT_DATE_PUBLIC_HI;
    conflictNeutralized = true;
    if (hasVsConflict && !isConflict) {
      removedLabels.add('विरोधाभासी तिथियाँ');
    }
  } else {
    cleaned = res.text.trim();
    // Avoid leaving dangling punctuation like "31 दिसंबर 2026," or ": 31 दिसंबर 2026"
    cleaned = cleaned.replace(/^[:;,—–\-\s]+/, '').replace(/[,;—–\-\s]+$/, '').trim();
  }

  return {
    cleaned,
    removedLabels: Array.from(removedLabels).filter(Boolean),
    conflictNeutralized,
    changed: cleaned !== original
  };
}

/**
 * Context-aware cleaner for public prose, lists, Markdown tables, FAQs, and single-line fields.
 */
export function cleanPublicText(
  raw?: string | null,
  options?: { fieldKind?: 'body' | 'title' | 'summary' | 'field' | 'faq' }
): CleanPublicTextResult {
  const original = String(raw || '');
  if (!original.trim()) {
    return { cleaned: original, removedLabels: [], conflictNeutralized: false, changed: false };
  }

  // Fast path: if neither detector matches AND no paren/bracket tag looks internal, skip heavy pass
  const hasPossibleMarker =
    /संदर्भ|असत्यापित|सत्यापित\s+नहीं|विरोधाभास|विरोधाभासी|सत्यापन\s+(?:लंबित|शेष|बाकी|पेंडिंग)|आंतरिक|फैक्ट|कॉन्फिडेंस|पुष्टि\s+(?:शेष|लंबित|बाकी)|unverified|verification|source\s+says|source\s+confirmed|confidence|internal\s+(?:review|verification|note)|fact[- ]?check|conflicting|conflict|ai\s+verified|\[(?:OFFICIAL|REFERENCE|INTERNAL|REVIEW)\]|admin\s+review/i.test(
      original
    );
  if (!hasPossibleMarker) {
    return { cleaned: original, removedLabels: [], conflictNeutralized: false, changed: false };
  }

  const removedLabels = new Set<string>();
  let anyConflictNeutralized = false;
  const lines = original.split(/\r?\n/);
  const cleanedLines: string[] = [];

  for (const rawLine of lines) {
    // Keep Markdown table divider rows untouched
    if (isMarkdownDividerRow(rawLine)) {
      cleanedLines.push(rawLine);
      continue;
    }

    const trimmed = rawLine.trim();

    // 1. Handle Markdown table rows cell-by-cell so pipes stay 100% intact
    if (trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.split('|').length >= 4) {
      const cells = rawLine.split('|');
      // cells[0] and cells[cells.length - 1] are empty outside outer pipes
      const rowLabel = (cells[1] || '').replace(/\*\*/g, '').trim();
      const rowIsDate = DATE_LABEL_RE.test(rowLabel);
      const rowIsLastDate = LAST_DATE_LABEL_RE.test(rowLabel);

      let rowHasContent = false;
      for (let i = 1; i < cells.length - 1; i++) {
        const cellRaw = cells[i];
        const cellHadConflict = CONFLICT_INDICATOR_RE.test(cellRaw);
        const seg = stripInternalAnnotationsFromSegment(cellRaw, removedLabels);
        let nextCell = seg.text.trim();
        if ((cellHadConflict || seg.hadConflict) && rowIsDate && i >= 2) {
          nextCell = rowIsLastDate ? CONFLICT_LAST_DATE_PUBLIC_HI : CONFLICT_DATE_PUBLIC_HI;
          anyConflictNeutralized = true;
        }
        cells[i] = ` ${nextCell} `;
        if (nextCell.length > 0) rowHasContent = true;
      }

      // Skip table row only if all data cells became completely empty after stripping a pure internal note row
      const labelAfter = (cells[1] || '').trim();
      if (!rowHasContent || (WHOLE_INTERNAL_LINE_RE.test(rowLabel) && !labelAfter)) {
        removedLabels.add(rowLabel.slice(0, 60));
        continue;
      }
      cleanedLines.push(cells.join('|').trimEnd());
      continue;
    }

    // 2. Drop whole standalone internal-note lines (e.g. "Internal Review Note: ...", "Confidence Score: 85%")
    if (WHOLE_INTERNAL_LINE_RE.test(rawLine) && !DATE_LABEL_RE.test(rawLine)) {
      removedLabels.add(trimmed.slice(0, 60));
      continue;
    }

    // 3. Handle "label: value" lines (especially date lines!) — match ONLY a colon outside () / []
    // so tags like "अंतिम तिथि क्या है? (Confidence Score: 90%)" are NOT broken on the inner colon!
    const kvMatch = rawLine.match(/^([ \t]*(?:[-*•]\s+)?(?:\*\*)?)([^:\n|()[\]]{2,90}?)(\*\*)?\s*:\s*(.+)$/);
    if (kvMatch) {
      const [, indentPrefix, rawKey, keyBoldEnd = '', rawVal] = kvMatch;
      const keyPlain = rawKey.replace(/\*/g, '').trim();
      const valHadConflict = CONFLICT_INDICATOR_RE.test(rawVal);

      if (DATE_LABEL_RE.test(keyPlain) && (valHadConflict || /निष्कर्ष\s+में.*विरोधाभास|conflicting/i.test(rawVal))) {
        const cleanedKey = stripInternalAnnotationsFromSegment(rawKey, removedLabels).text.trim();
        const neutralVal = LAST_DATE_LABEL_RE.test(keyPlain)
          ? CONFLICT_LAST_DATE_PUBLIC_HI
          : CONFLICT_DATE_PUBLIC_HI;
        removedLabels.add('निष्कर्ष/स्रोत में विरोधाभास');
        anyConflictNeutralized = true;
        cleanedLines.push(`${indentPrefix}${cleanedKey}${keyBoldEnd}: ${neutralVal}`);
        continue;
      }

      // Regular key: value line
      const cleanedKey = stripInternalAnnotationsFromSegment(rawKey, removedLabels).text.trim();
      const cleanedValRes = stripInternalAnnotationsFromSegment(rawVal, removedLabels);
      const cleanedVal = cleanedValRes.text.trim().replace(/^[,;—–\-\s]+/, '').trim();
      if (!cleanedKey && !cleanedVal) continue;
      if (!cleanedVal && WHOLE_INTERNAL_LINE_RE.test(keyPlain)) continue;
      if (!cleanedVal) {
        cleanedLines.push(`${indentPrefix}${cleanedKey}${keyBoldEnd}`);
      } else {
        cleanedLines.push(`${indentPrefix}${cleanedKey}${keyBoldEnd}: ${cleanedVal}`);
      }
      continue;
    }

    // 4. General prose / bullet / heading line
    let working = rawLine;
    // Strip explicit internal prefix tags if the line still has real reader info after it
    if (LINE_PREFIX_TAG_RE.test(working)) {
      const prefixMatch = working.match(LINE_PREFIX_TAG_RE);
      if (prefixMatch) {
        removedLabels.add(prefixMatch[0].replace(/^[\s\-*•]+/, '').trim().slice(0, 60));
        working = working.replace(LINE_PREFIX_TAG_RE, '$1');
      }
    }

    const res = stripInternalAnnotationsFromSegment(working, removedLabels);
    if (res.hadConflict && options?.fieldKind === 'field') {
      anyConflictNeutralized = true;
    }
    const nextLine = res.text;
    // Drop a bullet line that became completely empty (e.g. "- (असत्यापित)")
    if (rawLine.trim().length > 0 && /^[-*•\d.)\s]*$/.test(nextLine.trim())) {
      continue;
    }
    cleanedLines.push(nextLine);
  }

  let cleaned = cleanedLines.join('\n');
  // Collapse excessive blank lines created by removing pure internal-note lines
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n');
  if (options?.fieldKind !== 'body') {
    cleaned = cleaned.trim();
  } else {
    cleaned = cleaned.trim();
  }

  return {
    cleaned,
    removedLabels: Array.from(removedLabels).filter(Boolean),
    conflictNeutralized: anyConflictNeutralized,
    changed: cleaned !== original
  };
}

/**
 * Cleans ALL public reader-facing fields of a generated or edited article object
 * while preserving every internal fact-checking field untouched.
 *
 * Returns a fresh cleaned copy + a detailed report for Quality Audit, Admin warnings,
 * and Editor before/after review.
 */
export function cleanPublicPostContent<T extends CleanPublicPostInput>(post: T): CleanPublicPostResult<T> {
  const cleaned: T = { ...post };
  const changes: CleanPublicFieldChange[] = [];
  const uniqueLabels = new Set<string>();
  const conflictDateFields: string[] = [];

  const applyField = (
    field: keyof CleanPublicPostInput,
    mode: 'body' | 'title' | 'summary' | 'field' | 'date' | 'last_date'
  ) => {
    const rawVal = post[field];
    if (typeof rawVal !== 'string' || !rawVal.trim()) return;

    const result =
      mode === 'date' || mode === 'last_date'
        ? cleanPublicDateField(rawVal, { isLastDate: mode === 'last_date' })
        : cleanPublicText(rawVal, { fieldKind: mode });

    if (result.changed) {
      (cleaned as Record<string, unknown>)[field as string] = result.cleaned;
      changes.push({
        field: String(field),
        before: rawVal,
        after: result.cleaned,
        removedLabels: result.removedLabels,
        conflictNeutralized: result.conflictNeutralized
      });
      for (const lbl of result.removedLabels) uniqueLabels.add(lbl);
      if (result.conflictNeutralized && (mode === 'date' || mode === 'last_date')) {
        conflictDateFields.push(String(field));
      }
    }
  };

  applyField('titleHi', 'title');
  applyField('titleEn', 'title');
  applyField('excerpt', 'summary');
  applyField('shortSummaryHi', 'summary');
  applyField('shortSummaryEn', 'summary');
  applyField('fullContentHi', 'body');
  applyField('fullContentEn', 'body');
  applyField('bannerHeadlineHi', 'title');
  applyField('bannerSublineHi', 'title');
  applyField('bannerBadgeHi', 'title');
  applyField('organizationHi', 'field');
  applyField('organizationEn', 'field');
  applyField('advertisementNumber', 'field');
  applyField('totalVacancies', 'field');
  applyField('salaryPayScale', 'field');
  applyField('applicationStartDate', 'date');
  applyField('applicationLastDate', 'last_date');
  applyField('feeLastDate', 'last_date');
  applyField('correctionDate', 'date');
  applyField('examDate', 'date');
  applyField('admitCardDate', 'date');
  applyField('resultDate', 'date');
  applyField('otherImportantDates', 'date');
  applyField('applicationFee', 'field');
  applyField('ageLimit', 'field');
  applyField('eligibility', 'field');
  applyField('requiredDocuments', 'field');
  applyField('selectionProcess', 'field');
  applyField('howToApply', 'field');
  applyField('importantInstructions', 'field');
  applyField('sourceChangeSummary', 'summary');

  if (Array.isArray(post.faqs) && post.faqs.length > 0) {
    let faqsChanged = false;
    const cleanedFaqs = post.faqs.map((faq, idx) => {
      if (!faq || typeof faq !== 'object') return faq;
      const qRes = cleanPublicText(faq.q || '', { fieldKind: 'faq' });
      const aRes = cleanPublicText(faq.a || '', { fieldKind: 'faq' });
      if (qRes.changed || aRes.changed) {
        faqsChanged = true;
        for (const lbl of [...qRes.removedLabels, ...aRes.removedLabels]) uniqueLabels.add(lbl);
        changes.push({
          field: `faqs[${idx}]`,
          before: `${faq.q} | ${faq.a}`,
          after: `${qRes.cleaned} | ${aRes.cleaned}`,
          removedLabels: Array.from(new Set([...qRes.removedLabels, ...aRes.removedLabels])),
          conflictNeutralized: qRes.conflictNeutralized || aRes.conflictNeutralized
        });
      }
      return {
        ...faq,
        q: qRes.cleaned,
        a: aRes.cleaned
      };
    });
    if (faqsChanged) {
      cleaned.faqs = cleanedFaqs.filter((f) => f && f.q?.trim() && f.a?.trim());
    }
  }

  return {
    cleaned,
    report: {
      hadIssues: changes.length > 0,
      removedLabelsCount: changes.reduce((sum, c) => sum + Math.max(1, c.removedLabels.length), 0),
      uniqueRemovedLabels: Array.from(uniqueLabels),
      conflictDateFields,
      changedFields: changes.map((c) => c.field),
      changes
    }
  };
}

/**
 * Audits all public fields of a post and returns every remaining internal label leak.
 * Used by Quality Audit Gate #10 and Admin Editor review.
 */
export function auditPublicPostForInternalLabels(post: CleanPublicPostInput): {
  hasLeaks: boolean;
  totalMatches: number;
  matches: Array<{ field: string; label: string; snippet: string; kind: 'label' | 'conflict' }>;
} {
  const matches: Array<{ field: string; label: string; snippet: string; kind: 'label' | 'conflict' }> = [];

  const checkField = (field: string, value?: string | null) => {
    if (!value || typeof value !== 'string') return;
    const found = detectInternalVerificationLabels(value);
    for (const f of found) {
      matches.push({ field, ...f });
    }
  };

  checkField('titleHi', post.titleHi);
  checkField('titleEn', post.titleEn);
  checkField('excerpt', post.excerpt);
  checkField('shortSummaryHi', post.shortSummaryHi);
  checkField('shortSummaryEn', post.shortSummaryEn);
  checkField('fullContentHi', post.fullContentHi);
  checkField('fullContentEn', post.fullContentEn);
  checkField('bannerHeadlineHi', post.bannerHeadlineHi);
  checkField('bannerSublineHi', post.bannerSublineHi);
  checkField('organizationHi', post.organizationHi);
  checkField('advertisementNumber', post.advertisementNumber);
  checkField('totalVacancies', post.totalVacancies);
  checkField('salaryPayScale', post.salaryPayScale);
  checkField('applicationStartDate', post.applicationStartDate);
  checkField('applicationLastDate', post.applicationLastDate);
  checkField('feeLastDate', post.feeLastDate);
  checkField('correctionDate', post.correctionDate);
  checkField('examDate', post.examDate);
  checkField('admitCardDate', post.admitCardDate);
  checkField('resultDate', post.resultDate);
  checkField('otherImportantDates', post.otherImportantDates);
  checkField('applicationFee', post.applicationFee);
  checkField('ageLimit', post.ageLimit);
  checkField('eligibility', post.eligibility);
  checkField('requiredDocuments', post.requiredDocuments);
  checkField('selectionProcess', post.selectionProcess);
  checkField('howToApply', post.howToApply);
  checkField('importantInstructions', post.importantInstructions);
  checkField('sourceChangeSummary', post.sourceChangeSummary);

  if (Array.isArray(post.faqs)) {
    post.faqs.forEach((faq, idx) => {
      checkField(`faqs[${idx}].q`, faq?.q);
      checkField(`faqs[${idx}].a`, faq?.a);
    });
  }

  return {
    hasLeaks: matches.length > 0,
    totalMatches: matches.length,
    matches: matches.slice(0, 60)
  };
}
