export interface HindiProofreadFix {
  original: string;
  corrected: string;
  count: number;
  category: 'spelling' | 'grammar' | 'terminology' | 'english_word' | 'punctuation';
}

export interface HindiProofreadIssue {
  token: string;
  reason: string;
  severity: 'warning';
  field: string;
  context: string;
  suggestion?: string;
}

export interface HindiProofreadReport {
  totalFixesApplied: number;
  duplicateSentencesRemoved: number;
  fixes: HindiProofreadFix[];
  flaggedIssues: HindiProofreadIssue[];
  factsPreserved: boolean;
  missingFacts: string[];
  checkedAt: string;
  summaryHi: string;
}

export interface HindiProofreadResult {
  text: string;
  fixes: HindiProofreadFix[];
  duplicateSentencesRemoved: number;
  flaggedIssues: HindiProofreadIssue[];
  factsPreserved: boolean;
  missingFacts: string[];
}

export interface ProofreadableArticleFields {
  titleHi?: string;
  excerpt?: string;
  shortSummaryHi?: string;
  fullContentHi?: string;
  bannerHeadlineHi?: string;
  bannerSublineHi?: string;
  bannerBadgeHi?: string;
  faqs?: Array<{ q: string; a: string }>;
}

interface ReplacementRule {
  pattern: RegExp;
  replacement: string;
  displayOriginal: string;
  displayCorrected: string;
  category: HindiProofreadFix['category'];
}

// High-confidence Hindi spelling, matra, half-letter, phrasing, and official terminology rules.
// NOTE: Uses Unicode-safe Devanagari/whitespace boundary guards instead of ASCII \b where Devanagari appears.
const DEVA_START = '(?<![\\u0900-\\u097FA-Za-z0-9])';
const DEVA_END = '(?![\\u0900-\\u097FA-Za-z0-9])';

const EXACT_PHRASE_RULES: Array<{
  from: string;
  to: string;
  category: HindiProofreadFix['category'];
}> = [
  // Core grammar/phrasing errors explicitly highlighted by Scheme 2U
  { from: 'हालिया ही में', to: 'हाल ही में', category: 'grammar' },
  { from: 'हालिया ही', to: 'हाल ही में', category: 'grammar' },
  { from: 'हाल ही मे', to: 'हाल ही में', category: 'spelling' },
  { from: 'आवेदान परक्रिया', to: 'आवेदन प्रक्रिया', category: 'terminology' },
  { from: 'आवेदन परक्रिया', to: 'आवेदन प्रक्रिया', category: 'terminology' },
  { from: 'आवेदान प्रक्रिया', to: 'आवेदन प्रक्रिया', category: 'terminology' },
  { from: 'अन्तिम तिथी', to: 'अंतिम तिथि', category: 'terminology' },
  { from: 'अंतिम तिथी', to: 'अंतिम तिथि', category: 'spelling' },
  { from: 'अन्तिम तिथि', to: 'अंतिम तिथि', category: 'spelling' },
  { from: 'प्रारम्भ तिथी', to: 'प्रारंभ तिथि', category: 'terminology' },
  { from: 'प्रारंभ तिथी', to: 'प्रारंभ तिथि', category: 'spelling' },
  { from: 'प्रांभ तिथि', to: 'प्रारंभ तिथि', category: 'spelling' },
  { from: 'आवश्यक दस्तावेज़', to: 'आवश्यक दस्तावेज', category: 'terminology' },
  { from: 'आवश्यक दस्तवेज', to: 'आवश्यक दस्तावेज', category: 'spelling' },
  { from: 'विग्यापन संख्या', to: 'विज्ञापन संख्या', category: 'terminology' },
  { from: 'विज्ञापण संख्या', to: 'विज्ञापन संख्या', category: 'spelling' },
  { from: 'कुल रिक्तिया', to: 'कुल रिक्तियाँ', category: 'terminology' },
  { from: 'कुल रिक्तीयाँ', to: 'कुल रिक्तियाँ', category: 'spelling' },
  { from: 'कुल रिक्तियां', to: 'कुल रिक्तियाँ', category: 'terminology' },
  { from: 'चयन परक्रिया', to: 'चयन प्रक्रिया', category: 'terminology' },
  { from: 'परवेश पत्र', to: 'प्रवेश पत्र', category: 'terminology' },
  { from: 'परिवेश पत्र', to: 'प्रवेश पत्र', category: 'terminology' },
  { from: 'आधिकारक वेबसाईट', to: 'आधिकारिक वेबसाइट', category: 'terminology' },
  { from: 'अधिकारिक वेबसाइट', to: 'आधिकारिक वेबसाइट', category: 'spelling' },
  { from: 'आधिकारक वेबसाइट', to: 'आधिकारिक वेबसाइट', category: 'spelling' },
  { from: 'आधिकारिक वेबसाईट', to: 'आधिकारिक वेबसाइट', category: 'spelling' },
  { from: 'महत्वपूर्ण सुचना', to: 'महत्वपूर्ण सूचना', category: 'terminology' },
  { from: 'महतवपूर्ण सूचना', to: 'महत्वपूर्ण सूचना', category: 'spelling' },
  { from: 'महत्वपुर्ण सूचना', to: 'महत्वपूर्ण सूचना', category: 'spelling' },

  // Single-word high-confidence spelling & official terminology fixes
  { from: 'आवेदान', to: 'आवेदन', category: 'spelling' },
  { from: 'आवेदनकर्ताओ', to: 'आवेदनकर्ताओं', category: 'spelling' },
  { from: 'परक्रिया', to: 'प्रक्रिया', category: 'spelling' },
  { from: 'तिथी', to: 'तिथि', category: 'spelling' },
  { from: 'अन्तिम', to: 'अंतिम', category: 'spelling' },
  { from: 'प्रारम्भ', to: 'प्रारंभ', category: 'spelling' },
  { from: 'शूल्क', to: 'शुल्क', category: 'spelling' },
  { from: 'आधिकारक', to: 'आधिकारिक', category: 'spelling' },
  { from: 'अधिकारिक', to: 'आधिकारिक', category: 'spelling' },
  { from: 'अधीकारिक', to: 'आधिकारिक', category: 'spelling' },
  { from: 'वेबसाईट', to: 'वेबसाइट', category: 'spelling' },
  { from: 'बेवसाइट', to: 'वेबसाइट', category: 'spelling' },
  { from: 'ऑनलाईन', to: 'ऑनलाइन', category: 'spelling' },
  { from: 'आनलाइन', to: 'ऑनलाइन', category: 'spelling' },
  { from: 'ऑफ़लाइन', to: 'ऑफलाइन', category: 'spelling' },
  { from: 'पात्र्ता', to: 'पात्रता', category: 'spelling' },
  { from: 'पात्रत्ता', to: 'पात्रता', category: 'spelling' },
  { from: 'योग्यत', to: 'योग्यता', category: 'spelling' },
  { from: 'योग्ता', to: 'योग्यता', category: 'spelling' },
  { from: 'दस्तवेज', to: 'दस्तावेज', category: 'spelling' },
  { from: 'दस्तावेजो', to: 'दस्तावेजों', category: 'spelling' },
  { from: 'विग्यापन', to: 'विज्ञापन', category: 'spelling' },
  { from: 'विज्ञापण', to: 'विज्ञापन', category: 'spelling' },
  { from: 'रिक्तिया', to: 'रिक्तियाँ', category: 'spelling' },
  { from: 'रिक्तीयाँ', to: 'रिक्तियाँ', category: 'spelling' },
  { from: 'रिक्तियो', to: 'रिक्तियों', category: 'spelling' },
  { from: 'चयण', to: 'चयन', category: 'spelling' },
  { from: 'परिक्षा', to: 'परीक्षा', category: 'spelling' },
  { from: 'परीक्शा', to: 'परीक्षा', category: 'spelling' },
  { from: 'परिनाम', to: 'परिणाम', category: 'spelling' },
  { from: 'परीणाम', to: 'परिणाम', category: 'spelling' },
  { from: 'संसोधन', to: 'संशोधन', category: 'spelling' },
  { from: 'संशोधण', to: 'संशोधन', category: 'spelling' },
  { from: 'उपलब्द्ध', to: 'उपलब्ध', category: 'spelling' },
  { from: 'उपलब्द', to: 'उपलब्ध', category: 'spelling' },
  { from: 'उपलबध', to: 'उपलब्ध', category: 'spelling' },
  { from: 'सत्यापण', to: 'सत्यापन', category: 'spelling' },
  { from: 'सत्यपन', to: 'सत्यापन', category: 'spelling' },
  { from: 'अभ्यार्थी', to: 'अभ्यर्थी', category: 'spelling' },
  { from: 'अभ्यर्थि', to: 'अभ्यर्थी', category: 'spelling' },
  { from: 'अभ्यर्थियो', to: 'अभ्यर्थियों', category: 'spelling' },
  { from: 'लाभार्थि', to: 'लाभार्थी', category: 'spelling' },
  { from: 'लाभर्थि', to: 'लाभार्थी', category: 'spelling' },
  { from: 'लाभार्थियो', to: 'लाभार्थियों', category: 'spelling' },
  { from: 'सुचना', to: 'सूचना', category: 'spelling' },
  { from: 'महतवपूर्ण', to: 'महत्वपूर्ण', category: 'spelling' },
  { from: 'महत्वपुर्ण', to: 'महत्वपूर्ण', category: 'spelling' },
  { from: 'अधिसुचना', to: 'अधिसूचना', category: 'spelling' },
  { from: 'निम्नलिखितो', to: 'निम्नलिखित', category: 'spelling' },
  { from: 'निर्धारीत', to: 'निर्धारित', category: 'spelling' },
  { from: 'अनिवार्यतः', to: 'अनिवार्य रूप से', category: 'grammar' },
  { from: 'जाकरके', to: 'जाकर', category: 'grammar' },
  { from: 'करके के', to: 'करके', category: 'grammar' },
  { from: 'सकता है। है', to: 'सकता है।', category: 'grammar' },
  { from: 'जारी किया गया हैं', to: 'जारी किया गया है', category: 'grammar' },
  { from: 'दी गई हैं', to: 'दी गई है', category: 'grammar' },
  { from: 'किया जाता हैं', to: 'किया जाता है', category: 'grammar' },
  { from: 'रखा गया हैं', to: 'रखा गया है', category: 'grammar' },
  { from: 'हुआ हैं', to: 'हुआ है', category: 'grammar' },
  { from: 'जाती हैं', to: 'जाती है', category: 'grammar' },
  { from: 'सकती हैं', to: 'सकती है', category: 'grammar' },
  { from: 'सकता हैं', to: 'सकता है', category: 'grammar' },
];

// Unnecessary standalone lowercase English words mixed inside Hindi sentences.
// Acronyms/official uppercase names (BPSC, AEDO, PDF, OTP, SC, ST, OBC, EWS, HTML, URL) are untouched.
const ENGLISH_TO_HINDI_RULES: Array<{ from: string; to: string }> = [
  { from: 'photo', to: 'फोटो' },
  { from: 'photograph', to: 'फोटो' },
  { from: 'signature', to: 'हस्ताक्षर' },
  { from: 'sign', to: 'हस्ताक्षर' },
  { from: 'documents', to: 'दस्तावेज' },
  { from: 'document', to: 'दस्तावेज' },
  { from: 'eligibility', to: 'पात्रता' },
  { from: 'qualification', to: 'योग्यता' },
  { from: 'application fee', to: 'आवेदन शुल्क' },
  { from: 'last date', to: 'अंतिम तिथि' },
  { from: 'start date', to: 'प्रारंभ तिथि' },
  { from: 'admit card', to: 'प्रवेश पत्र' },
  { from: 'official website', to: 'आधिकारिक वेबसाइट' },
  { from: 'notification', to: 'अधिसूचना' },
  { from: 'verification', to: 'सत्यापन' },
  { from: 'selection process', to: 'चयन प्रक्रिया' },
  { from: 'correction', to: 'संशोधन' },
  { from: 'vacancies', to: 'रिक्तियाँ' },
  { from: 'vacancy', to: 'रिक्ति' },
  { from: 'available', to: 'उपलब्ध' },
  { from: 'released', to: 'जारी' },
  { from: 'salary', to: 'वेतन' },
  { from: 'candidates', to: 'अभ्यर्थी' },
  { from: 'candidate', to: 'अभ्यर्थी' },
  { from: 'beneficiaries', to: 'लाभार्थी' },
  { from: 'beneficiary', to: 'लाभार्थी' },
  { from: 'important notice', to: 'महत्वपूर्ण सूचना' },
  { from: 'recently', to: 'हाल ही में' },
];

// Suspicious Roman-Hindi words that MUST be flagged for manual review (never silently overwritten).
const ROMAN_HINDI_TOKENS: Record<string, string> = {
  hai: 'है',
  hain: 'हैं',
  nahi: 'नहीं',
  nahin: 'नहीं',
  kare: 'करें',
  karen: 'करें',
  kaise: 'कैसे',
  milta: 'मिलता',
  milega: 'मिलेगा',
  hoga: 'होगा',
  hogi: 'होगी',
  aavedan: 'आवेदन',
  yojana: 'योजना',
  bharti: 'भर्ती',
  sarkari: 'सरकारी',
  tarikh: 'तिथि',
  tareekh: 'तिथि',
  kagaj: 'दस्तावेज',
  paisa: 'राशि',
  paise: 'राशि',
  zaruri: 'आवश्यक',
  jaruri: 'आवश्यक',
  abhi: 'अभी',
  yahan: 'यहाँ',
  wahan: 'वहाँ',
  sabhi: 'सभी',
  apna: 'अपना',
  apni: 'अपनी',
  diya: 'दिया',
  gaya: 'गया',
  kiya: 'किया',
};

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const COMPILED_RULES: ReplacementRule[] = [
  ...EXACT_PHRASE_RULES.map((rule) => ({
    pattern: new RegExp(`${DEVA_START}${escapeRegExp(rule.from)}${DEVA_END}`, 'g'),
    replacement: rule.to,
    displayOriginal: rule.from,
    displayCorrected: rule.to,
    category: rule.category,
  })),
  ...ENGLISH_TO_HINDI_RULES.map((rule) => ({
    // Match lowercase/TitleCase standalone English word ONLY when NOT part of a URL/HTML/Markdown attribute.
    // Case-insensitive for multi-word/common prose tokens while preserving all-caps acronyms inside masking.
    pattern: new RegExp(`(?<![A-Za-z0-9_./:-])${escapeRegExp(rule.from)}(?![A-Za-z0-9_./:-])`, 'gi'),
    replacement: rule.to,
    displayOriginal: rule.from,
    displayCorrected: rule.to,
    category: 'english_word' as const,
  })),
];

// Protect sensitive tokens (URLs, markdown links, emails, dates, currency amounts, numbers, HTML tags)
// so proofreading can NEVER corrupt factual data or links.
function maskProtectedTokens(input: string): { masked: string; tokens: string[] } {
  const tokens: string[] = [];
  const store = (match: string): string => {
    const idx = tokens.length;
    tokens.push(match);
    return `[[S2U_PROTECT_${idx}]]`;
  };

  let masked = input;
  // Markdown link URL target: preserve (https://...) while allowing Devanagari label text if needed
  masked = masked.replace(/\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\)/g, (_m, url) => `](${store(url)})`);
  // Raw URLs
  masked = masked.replace(/https?:\/\/[^\s<>)"'\]।]+/g, (m) => store(m));
  // Email addresses
  masked = masked.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, (m) => store(m));
  // HTML tags (if any)
  masked = masked.replace(/<\/?[a-zA-Z][^>]*>/g, (m) => store(m));
  // Dates like 01/05/2026, 2026-05-01, 01-05-2026, 01.05.2026
  masked = masked.replace(/\b\d{1,4}[/-]\d{1,2}[/-]\d{1,4}\b/g, (m) => store(m));
  // Currency amounts (₹600, ₹1,250.50, Rs. 500, INR 1000)
  masked = masked.replace(/(?:₹\s*\d[\d,]*(?:\.\d+)?|(?:Rs\.?|INR)\s*\d[\d,]*(?:\.\d+)?)/gi, (m) => store(m));
  // Official uppercase acronyms / exam codes (BPSC, AEDO, UPSC, SSC, CTET, PDF, OTP, DBT, etc.)
  masked = masked.replace(/\b[A-Z][A-Z0-9&-]{1,}\b/g, (m) => store(m));
  // Numbers (preserve counts like 935, 2026, 18-37)
  masked = masked.replace(/\b\d[\d,]*(?:\.\d+)?\b/g, (m) => store(m));

  return { masked, tokens };
}

function unmaskProtectedTokens(masked: string, tokens: string[]): string {
  return masked.replace(/\[\[S2U_PROTECT_(\d+)\]\]/g, (_m, idxStr) => {
    const idx = Number(idxStr);
    return Number.isFinite(idx) && tokens[idx] !== undefined ? tokens[idx] : _m;
  });
}

function extractFactTokens(input: string): string[] {
  const facts = new Set<string>();
  const patterns = [
    /https?:\/\/[^\s<>)"'\]।]+/g,
    /\b\d{1,4}[/-]\d{1,2}[/-]\d{1,4}\b/g,
    /(?:₹\s*\d[\d,]*(?:\.\d+)?|(?:Rs\.?|INR)\s*\d[\d,]*(?:\.\d+)?)/gi,
    /\b\d{2,}[\d,]*(?:\.\d+)?\b/g,
    /\b(?:BPSC|AEDO|UPSC|SSC|CTET|STET|BTET|RRB|IBPS|NTA|UIDAI|PM-KISAN|PM-JAY|APAAR|DIGILOCKER)\b/gi,
  ];
  for (const pat of patterns) {
    const matches = input.match(pat);
    if (matches) {
      for (const m of matches) {
        const cleaned = m.replace(/[),.;]+$/, '');
        if (cleaned) facts.add(cleaned);
      }
    }
  }
  return Array.from(facts);
}

function removeDuplicateSentencesAndLines(
  text: string
): { text: string; removedCount: number } {
  const lines = text.split('\n');
  const seenParagraphs = new Set<string>();
  const outLines: string[] = [];
  let removedCount = 0;

  for (const line of lines) {
    const trimmed = line.trim();

    // Preserve blank lines, markdown headings, tables, horizontal rules, and protected-only markers
    if (
      !trimmed ||
      trimmed.startsWith('#') ||
      trimmed.startsWith('|') ||
      trimmed === '---' ||
      trimmed === '***' ||
      /^[-*]\s+/.test(trimmed) && trimmed.length < 30
    ) {
      outLines.push(line);
      continue;
    }

    const normLine = trimmed.replace(/\s+/g, ' ').replace(/[।.]+$/, '').toLowerCase();
    const isDeduplicatableLine = normLine.length >= 25 || (trimmed.endsWith('।') && normLine.length >= 18);
    // Deduplicate exact repeated full lines/sentences (avoid stripping short labels like "हाँ" / "नहीं")
    if (isDeduplicatableLine && seenParagraphs.has(normLine)) {
      removedCount += 1;
      continue;
    }
    if (isDeduplicatableLine) {
      seenParagraphs.add(normLine);
    }

    // Deduplicate exact repeated Hindi sentences within the same paragraph line
    if (trimmed.includes('।')) {
      const parts = trimmed.split(/(?<=।)/);
      const seenInLine = new Set<string>();
      const keptParts: string[] = [];
      for (const part of parts) {
        const normPart = part.trim().replace(/\s+/g, ' ').toLowerCase();
        if (normPart.length >= 18 && seenInLine.has(normPart)) {
          removedCount += 1;
          continue;
        }
        if (normPart.length >= 18) seenInLine.add(normPart);
        keptParts.push(part);
      }
      const leadingSpaces = line.match(/^\s*/)?.[0] ?? '';
      outLines.push(leadingSpaces + keptParts.join('').replace(/\s{2,}/g, ' ').trim());
    } else {
      outLines.push(line);
    }
  }

  return {
    text: outLines.join('\n').replace(/\n{3,}/g, '\n\n'),
    removedCount,
  };
}

function getContextSnippet(text: string, index: number, length: number): string {
  const start = Math.max(0, index - 24);
  const end = Math.min(text.length, index + length + 24);
  return text.slice(start, end).replace(/\s+/g, ' ').trim();
}

function detectFlaggedIssues(maskedText: string, tokens: string[], field: string): HindiProofreadIssue[] {
  const issues: HindiProofreadIssue[] = [];
  const seenKey = new Set<string>();
  const hasDevanagari = /[\u0900-\u097F]/.test(maskedText);

  const pushIssue = (issue: HindiProofreadIssue) => {
    const key = `${field}::${issue.reason}::${issue.token.toLowerCase()}`;
    if (!seenKey.has(key)) {
      seenKey.add(key);
      issues.push(issue);
    }
  };

  // 1. Flag Roman-Hindi words inside Devanagari prose for manual Review/Edit
  if (hasDevanagari) {
    const wordRegex = /(?<![A-Za-z0-9_./:-])([a-z]{3,12})(?![A-Za-z0-9_./:-])/g;
    let match: RegExpExecArray | null;
    while ((match = wordRegex.exec(maskedText)) !== null) {
      const word = match[1];
      if (ROMAN_HINDI_TOKENS[word]) {
        const ctx = unmaskProtectedTokens(getContextSnippet(maskedText, match.index, word.length), tokens);
        pushIssue({
          token: word,
          reason: 'रोमन हिंदी शब्द (मैन्युअल समीक्षा आवश्यक)',
          severity: 'warning',
          field,
          context: ctx,
          suggestion: ROMAN_HINDI_TOKENS[word],
        });
      }
    }
  }

  // 2. Flag repeated adjacent Hindi words (e.g., "की की", "में में", "है है")
  const dupWordRegex = new RegExp(
    `${DEVA_START}([\\u0900-\\u097F]{2,})\\s+\\1${DEVA_END}`,
    'g'
  );
  let dupMatch: RegExpExecArray | null;
  while ((dupMatch = dupWordRegex.exec(maskedText)) !== null) {
    const dupWord = dupMatch[1];
    // Allow intentional reduplicated Hindi words like धीरे धीरे, अलग अलग, बार बार, कभी कभी, समय समय
    const allowedReduplication = new Set([
      'अलग', 'धीरे', 'बार', 'कभी', 'समय', 'साथ', 'जल्द', 'जगह', 'तरह', 'अपना', 'अपने', 'अपनी', 'छोटे', 'बड़े', 'नए', 'घर', 'गाँव',
    ]);
    if (!allowedReduplication.has(dupWord)) {
      const ctx = unmaskProtectedTokens(getContextSnippet(maskedText, dupMatch.index, dupMatch[0].length), tokens);
      pushIssue({
        token: `${dupWord} ${dupWord}`,
        reason: 'एक ही शब्द दो बार दोहराया गया है',
        severity: 'warning',
        field,
        context: ctx,
        suggestion: dupWord,
      });
    }
  }

  // 3. Flag suspiciously incomplete sentences ending with dangling postpositions/conjunctions
  const danglingRegex = new RegExp(`(?<=\\s)(और|तथा|एवं|कि|लेकिन|परंतु|यदि|अगर|के|की|का|में|को|से|पर)\\s*।`, 'g');
  let dangleMatch: RegExpExecArray | null;
  while ((dangleMatch = danglingRegex.exec(maskedText)) !== null) {
    const ctx = unmaskProtectedTokens(getContextSnippet(maskedText, dangleMatch.index, dangleMatch[0].length), tokens);
    pushIssue({
      token: dangleMatch[0],
      reason: 'अधूरा वाक्य प्रतीत होता है — कृपया जाँचें',
      severity: 'warning',
      field,
      context: ctx,
    });
  }

  return issues;
}

export function proofreadHindiText(input: string, field = 'fullContentHi'): HindiProofreadResult {
  if (!input || !input.trim()) {
    return {
      text: input,
      fixes: [],
      duplicateSentencesRemoved: 0,
      flaggedIssues: [],
      factsPreserved: true,
      missingFacts: [],
    };
  }

  const originalFacts = extractFactTokens(input);
  const fixCounts = new Map<string, HindiProofreadFix>();

  const recordFix = (
    original: string,
    corrected: string,
    count: number,
    category: HindiProofreadFix['category']
  ) => {
    if (count <= 0) return;
    const key = `${category}::${original}=>${corrected}`;
    const existing = fixCounts.get(key);
    if (existing) {
      existing.count += count;
    } else {
      fixCounts.set(key, { original, corrected, count, category });
    }
  };

  // Mask URLs, dates, amounts, numbers, HTML, and official acronyms first
  const { masked: initialMasked, tokens } = maskProtectedTokens(input);
  let working = initialMasked;

  // Step 1: Apply high-confidence Hindi spelling, grammar, terminology & English word fixes
  const hasDevanagari = /[\u0900-\u097F]/.test(working);
  for (const rule of COMPILED_RULES) {
    // Only replace standalone English words when the text is actually Hindi content
    if (rule.category === 'english_word' && !hasDevanagari) continue;
    let count = 0;
    working = working.replace(rule.pattern, () => {
      count += 1;
      return rule.replacement;
    });
    if (count > 0) {
      recordFix(rule.displayOriginal, rule.displayCorrected, count, rule.category);
    }
  }

  // Step 2: Normalize repeated Hindi punctuation & excess horizontal spaces
  let puncCount = 0;
  working = working.replace(/।{2,}/g, () => {
    puncCount += 1;
    return '।';
  });
  if (puncCount > 0) {
    recordFix('।।', '।', puncCount, 'punctuation');
  }

  let spaceBeforePunc = 0;
  working = working.replace(/[ \t]+([।,])/g, (_m, p) => {
    spaceBeforePunc += 1;
    return p;
  });
  if (spaceBeforePunc > 0) {
    recordFix('शब्द ।', 'शब्द।', spaceBeforePunc, 'punctuation');
  }

  // Normalize multiple spaces inside lines without touching markdown table pipes or indentation
  working = working
    .split('\n')
    .map((line) => (line.trimStart().startsWith('|') ? line : line.replace(/([^\s])[ \t]{2,}(?=[^\s])/g, '$1 ')))
    .join('\n');

  // Step 3: Detect suspicious items to flag for manual Review/Edit (NO silent guessing)
  const flaggedIssues = detectFlaggedIssues(working, tokens, field);

  // Step 4: Restore all protected tokens verbatim
  const restoredWithDuplicates = unmaskProtectedTokens(working, tokens);

  // Step 5: Remove duplicate sentences & exact duplicate lines AFTER unmasking so
  // identical lines containing dates, numbers, or acronyms match identically (and spelling-fixed dupes match too)
  const deduped = removeDuplicateSentencesAndLines(restoredWithDuplicates);
  const restored = deduped.text;

  // Step 6: Factual integrity check — verify every original date, amount, count, URL, and exam code survived
  const missingFacts = originalFacts.filter((fact) => !restored.includes(fact));

  return {
    text: restored,
    fixes: Array.from(fixCounts.values()),
    duplicateSentencesRemoved: deduped.removedCount,
    flaggedIssues,
    factsPreserved: missingFacts.length === 0,
    missingFacts,
  };
}

export function proofreadArticleFields<T extends ProofreadableArticleFields>(
  article: T
): { article: T; report: HindiProofreadReport } {
  const allFixesMap = new Map<string, HindiProofreadFix>();
  const allFlaggedIssues: HindiProofreadIssue[] = [];
  const allMissingFacts = new Set<string>();
  let totalDuplicatesRemoved = 0;

  const mergeResult = (res: HindiProofreadResult) => {
    totalDuplicatesRemoved += res.duplicateSentencesRemoved;
    for (const fix of res.fixes) {
      const key = `${fix.category}::${fix.original}=>${fix.corrected}`;
      const existing = allFixesMap.get(key);
      if (existing) {
        existing.count += fix.count;
      } else {
        allFixesMap.set(key, { ...fix });
      }
    }
    allFlaggedIssues.push(...res.flaggedIssues);
    for (const fact of res.missingFacts) {
      allMissingFacts.add(fact);
    }
  };

  const updated: T = { ...article };
  const stringFields: Array<
    keyof Pick<
      ProofreadableArticleFields,
      | 'titleHi'
      | 'excerpt'
      | 'shortSummaryHi'
      | 'fullContentHi'
      | 'bannerHeadlineHi'
      | 'bannerSublineHi'
      | 'bannerBadgeHi'
    >
  > = [
    'titleHi',
    'excerpt',
    'shortSummaryHi',
    'fullContentHi',
    'bannerHeadlineHi',
    'bannerSublineHi',
    'bannerBadgeHi',
  ];

  for (const field of stringFields) {
    const val = updated[field];
    if (typeof val === 'string' && val.trim()) {
      const res = proofreadHindiText(val, field);
      (updated as Record<string, unknown>)[field] = res.text;
      mergeResult(res);
    }
  }

  if (Array.isArray(updated.faqs)) {
    updated.faqs = updated.faqs.map((faq, idx) => {
      const qRes = proofreadHindiText(faq.q || '', `faqs[${idx}].q`);
      const aRes = proofreadHindiText(faq.a || '', `faqs[${idx}].a`);
      mergeResult(qRes);
      mergeResult(aRes);
      return {
        ...faq,
        q: qRes.text,
        a: aRes.text,
      };
    });
  }

  const fixes = Array.from(allFixesMap.values());
  const totalFixesApplied = fixes.reduce((sum, f) => sum + f.count, 0);
  const missingFacts = Array.from(allMissingFacts);
  const factsPreserved = missingFacts.length === 0;

  let summaryHi = 'हिंदी वर्तनी और व्याकरण जांच पूरी — कोई त्रुटि नहीं मिली।';
  if (totalFixesApplied > 0 || totalDuplicatesRemoved > 0 || allFlaggedIssues.length > 0) {
    const parts: string[] = [];
    if (totalFixesApplied > 0) parts.push(`${totalFixesApplied} वर्तनी/शब्द सुधार`);
    if (totalDuplicatesRemoved > 0) parts.push(`${totalDuplicatesRemoved} दोहराए गए वाक्य हटाए गए`);
    if (allFlaggedIssues.length > 0) parts.push(`${allFlaggedIssues.length} संदिग्ध शब्द मैन्युअल समीक्षा हेतु चिह्नित`);
    summaryHi = `हिंदी प्रूफरीडिंग पूरी: ${parts.join(', ')}।`;
  }
  if (!factsPreserved) {
    summaryHi += ' चेतावनी: कुछ तथ्य/संख्याएँ मैन्युअल रूप से पुनः जाँचें।';
  }

  return {
    article: updated,
    report: {
      totalFixesApplied,
      duplicateSentencesRemoved: totalDuplicatesRemoved,
      fixes,
      flaggedIssues: allFlaggedIssues,
      factsPreserved,
      missingFacts,
      checkedAt: new Date().toISOString(),
      summaryHi,
    },
  };
}
