import {
  GEMINI_MODEL,
  GEMINI_FREE_TIER_GROUNDING_ENABLED,
  GEMINI_INTERACTION_REQUEST_OPTIONS,
  GEMINI_NO_RETRY_OPTIONS,
  OFFICIAL_UNCONFIRMED_HI,
  extractInteractionText,
  extractUrlCitations,
  formatGeminiError,
  getGeminiClient,
  isOfficialGovDomain,
  matchesPriorityDomain,
  type ClassifiedGeminiError,
  type GroundedCitation
} from './geminiService';
import {
  fetchOfficialWebpage,
  fetchAndExtractPdf,
  safeFetchUrl,
  type WebpageExtract,
  type PdfExtract
} from './sourceFetcher';
import { assertSafePublicUrl } from './security';

export interface SourceFetchRecord {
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

export interface AutoPublishGeneratedArticle {
  titleHi: string;
  titleEn: string;
  slug: string;
  excerpt: string;
  shortSummaryHi: string;
  shortSummaryEn: string;
  fullContentHi: string;
  fullContentEn: string;
  category: string;
  subcategory: string;
  stateScope: 'Bihar' | 'Central' | 'All India' | 'State Specific';
  tags: string[];
  seoTitle: string;
  seoDescription: string;
  focusKeywords: string;
  imageAltText: string;
  bannerHeadlineHi: string;
  bannerSublineHi: string;
  bannerBadgeHi: string;
  author: string;
  organizationHi: string;
  organizationEn: string;
  advertisementNumber: string;
  totalVacancies: string;
  salaryPayScale: string;
  applicationStartDate: string;
  applicationLastDate: string;
  examDate: string;
  admitCardDate: string;
  resultDate: string;
  applicationFee: string;
  ageLimit: string;
  eligibility: string;
  requiredDocuments: string;
  selectionProcess: string;
  howToApply: string;
  importantInstructions: string;
  officialApplicationUrl: string;
  officialWebsiteUrl: string;
  officialPdfUrl: string;
  officialSourceName: string;
  officialSourceUrl: string;
  sourceUrls: string[];
  faqs: Array<{ q: string; a: string }>;
  sourceEvidence: Array<{
    field: string;
    value: string;
    sourceUrl: string;
    supportingText: string;
    pageReference: string;
    extractedAt: string;
    status: 'unverified' | 'missing' | 'conflict' | 'needs_review';
  }>;
  warnings: string[];
  verificationStatus: 'needs_review' | 'unverified';
  officialDomainConfirmed: boolean;
  sourceChecks: SourceFetchRecord[];
  groundedCitations: GroundedCitation[];
  groundingUsed: boolean;
  insufficientSource: boolean;
  insufficientReason?: string;
  generatedAt: string;
}

const VALID_CATEGORIES = [
  'jobs',
  'schemes',
  'scholarships',
  'admit-card',
  'results',
  'answer-key',
  'admission',
  'education',
  'university',
  'services',
  'bihar',
  'central'
] as const;

const AUTO_ARTICLE_SCHEMA = {
  type: 'object',
  properties: {
    insufficientSource: { type: 'boolean' },
    insufficientReason: { type: 'string' },
    category: { type: 'string', enum: [...VALID_CATEGORIES] },
    subcategory: { type: 'string' },
    stateScope: { type: 'string', enum: ['Bihar', 'Central', 'All India', 'State Specific'] },
    titleHi: { type: 'string' },
    titleEn: { type: 'string' },
    slug: { type: 'string' },
    excerpt: { type: 'string' },
    shortSummaryHi: { type: 'string' },
    shortSummaryEn: { type: 'string' },
    fullContentHi: { type: 'string' },
    seoTitle: { type: 'string' },
    seoDescription: { type: 'string' },
    focusKeywords: { type: 'string' },
    tags: { type: 'array', items: { type: 'string' } },
    imageAltText: { type: 'string' },
    bannerHeadlineHi: { type: 'string' },
    bannerSublineHi: { type: 'string' },
    bannerBadgeHi: { type: 'string' },
    organizationHi: { type: 'string' },
    organizationEn: { type: 'string' },
    advertisementNumber: { type: 'string' },
    totalVacancies: { type: 'string' },
    salaryPayScale: { type: 'string' },
    applicationStartDate: { type: 'string' },
    applicationLastDate: { type: 'string' },
    examDate: { type: 'string' },
    admitCardDate: { type: 'string' },
    resultDate: { type: 'string' },
    applicationFee: { type: 'string' },
    ageLimit: { type: 'string' },
    eligibility: { type: 'string' },
    requiredDocuments: { type: 'string' },
    selectionProcess: { type: 'string' },
    howToApply: { type: 'string' },
    importantInstructions: { type: 'string' },
    officialApplicationUrl: { type: 'string' },
    officialWebsiteUrl: { type: 'string' },
    officialPdfUrl: { type: 'string' },
    officialSourceName: { type: 'string' },
    officialSourceUrl: { type: 'string' },
    faqs: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          q: { type: 'string' },
          a: { type: 'string' }
        },
        required: ['q', 'a']
      }
    },
    sourceEvidence: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          field: { type: 'string' },
          value: { type: 'string' },
          sourceUrl: { type: 'string' },
          supportingText: { type: 'string' },
          pageReference: { type: 'string' },
          status: { type: 'string', enum: ['unverified', 'missing', 'conflict', 'needs_review'] }
        },
        required: ['field', 'value', 'sourceUrl', 'supportingText', 'pageReference', 'status']
      }
    },
    warnings: { type: 'array', items: { type: 'string' } }
  },
  required: [
    'insufficientSource',
    'category',
    'titleHi',
    'titleEn',
    'slug',
    'excerpt',
    'fullContentHi',
    'seoTitle',
    'seoDescription',
    'bannerHeadlineHi',
    'bannerBadgeHi',
    'sourceEvidence',
    'warnings'
  ]
};

function safeHttp(url?: string): string {
  const t = (url || '').trim();
  if (!t) return '';
  try {
    const u = new URL(t);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
  } catch {
    return '';
  }
}

function normalizeSlug(raw: string, fallback: string): string {
  const cleaned = (raw || fallback || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 140);
  return cleaned || `scheme2u-update-${Date.now()}`;
}

function parseJsonResponse<T>(rawText: string): T {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    const err: ClassifiedGeminiError = new Error(
      'AI से खाली उत्तर मिला। कृपया पुनः प्रयास करें।'
    );
    err.statusCode = 502;
    err.errorCode = 'UNKNOWN';
    throw err;
  }
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (fenced?.[1]) {
      try {
        return JSON.parse(fenced[1].trim()) as T;
      } catch {
        // continue
      }
    }
    const first = trimmed.indexOf('{');
    const last = trimmed.lastIndexOf('}');
    if (first !== -1 && last > first) {
      try {
        return JSON.parse(trimmed.slice(first, last + 1)) as T;
      } catch {
        // continue
      }
    }
    const err: ClassifiedGeminiError = new Error(
      'AI से अमान्य या अधूरा JSON प्राप्त हुआ। कृपया पुनः प्रयास करें।'
    );
    err.statusCode = 502;
    err.errorCode = 'UNKNOWN';
    throw err;
  }
}

function extractOfficialLinksFromWebpage(extract: WebpageExtract): {
  officialPages: string[];
  officialPdfs: string[];
} {
  const officialPages = new Set<string>();
  const officialPdfs = new Set<string>();

  for (const pdf of extract.pdfLinks || []) {
    const clean = safeHttp(pdf);
    if (clean && isOfficialGovDomain(clean)) {
      officialPdfs.add(clean);
    }
  }
  for (const link of extract.applyLinks || []) {
    const clean = safeHttp(link);
    if (clean && isOfficialGovDomain(clean) && clean !== extract.finalUrl) {
      officialPages.add(clean);
    }
  }
  for (const item of extract.discoveredLinks || []) {
    const clean = safeHttp(item.url);
    if (!clean) continue;
    if (item.isPdf && isOfficialGovDomain(clean)) {
      officialPdfs.add(clean);
    } else if (item.isNoticeSubpage && isOfficialGovDomain(clean) && clean !== extract.finalUrl) {
      officialPages.add(clean);
    }
  }

  return {
    officialPages: Array.from(officialPages).slice(0, 3),
    officialPdfs: Array.from(officialPdfs).slice(0, 2)
  };
}

export async function generateCompleteArticleFromUrl(params: {
  articleUrl: string;
  preferredCategory?: string;
  extraNotes?: string;
}): Promise<AutoPublishGeneratedArticle> {
  const ai = getGeminiClient();
  if (!ai) {
    const err: ClassifiedGeminiError = new Error(
      'सर्वर पर GEMINI_API_KEY कॉन्फ़िगर नहीं है। कृपया Settings → Secrets में GEMINI_API_KEY जोड़ें और सर्वर रीस्टार्ट करें।'
    );
    err.statusCode = 503;
    err.errorCode = 'MISSING_API_KEY';
    throw err;
  }

  const parsedUrl = await assertSafePublicUrl(params.articleUrl);
  const inputUrl = parsedUrl.toString();
  const generatedAt = new Date().toISOString();

  const sourceChecks: SourceFetchRecord[] = [];
  let primaryWeb: WebpageExtract | null = null;
  let primaryPdf: PdfExtract | null = null;

  // Step 1: Read the supplied URL (webpage or direct PDF)
  const looksLikePdf = /\.pdf($|\?)/i.test(inputUrl);
  if (looksLikePdf) {
    primaryPdf = await fetchAndExtractPdf(inputUrl);
    sourceChecks.push({
      url: primaryPdf.finalUrl || inputUrl,
      kind: 'primary_input',
      ok: primaryPdf.ok,
      statusCode: primaryPdf.statusCode,
      isOfficialDomain: isOfficialGovDomain(primaryPdf.finalUrl || inputUrl),
      isPriorityDomain: Boolean(matchesPriorityDomain(primaryPdf.finalUrl || inputUrl)),
      error: primaryPdf.error,
      extractedChars: primaryPdf.textContent.length
    });
  } else {
    primaryWeb = await fetchOfficialWebpage(inputUrl);
    if (!primaryWeb.ok && primaryWeb.pdfLinks?.[0] === primaryWeb.finalUrl) {
      // Redirected straight to a PDF
      primaryPdf = await fetchAndExtractPdf(primaryWeb.finalUrl);
      sourceChecks.push({
        url: primaryPdf.finalUrl || inputUrl,
        kind: 'primary_input',
        ok: primaryPdf.ok,
        statusCode: primaryPdf.statusCode,
        isOfficialDomain: isOfficialGovDomain(primaryPdf.finalUrl || inputUrl),
        isPriorityDomain: Boolean(matchesPriorityDomain(primaryPdf.finalUrl || inputUrl)),
        error: primaryPdf.error,
        extractedChars: primaryPdf.textContent.length
      });
    } else {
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
    }
  }

  // Step 2: Cross-verify official .gov.in / .nic.in / .ac.in / .pdf links found inside the article
  const linkedOfficialPages: WebpageExtract[] = [];
  const linkedOfficialPdfs: PdfExtract[] = [];

  if (primaryWeb?.ok) {
    const discovered = extractOfficialLinksFromWebpage(primaryWeb);
    const pageTargets = discovered.officialPages.slice(0, 2);
    const pdfTargets = discovered.officialPdfs.slice(0, 1);

    const [pageResults, pdfResults] = await Promise.all([
      Promise.all(pageTargets.map((u) => fetchOfficialWebpage(u))),
      Promise.all(pdfTargets.map((u) => fetchAndExtractPdf(u)))
    ]);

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
      if (p.ok && p.textContent.length >= 60) {
        linkedOfficialPages.push(p);
      }
    }
    for (const pdf of pdfResults) {
      sourceChecks.push({
        url: pdf.finalUrl,
        kind: 'official_linked_pdf',
        ok: pdf.ok,
        statusCode: pdf.statusCode,
        isOfficialDomain: isOfficialGovDomain(pdf.finalUrl),
        isPriorityDomain: Boolean(matchesPriorityDomain(pdf.finalUrl)),
        error: pdf.error,
        extractedChars: pdf.textContent.length
      });
      if (pdf.ok && pdf.textContent.length >= 40) {
        linkedOfficialPdfs.push(pdf);
      }
    }
  }

  const hasAnyReadablePrimary =
    Boolean(primaryWeb?.ok && primaryWeb.textContent.length >= 60) ||
    Boolean(primaryPdf?.ok && (primaryPdf.textContent.length >= 40 || primaryPdf.base64ForMultimodal));
  const hasAnyOfficialLinked = linkedOfficialPages.length > 0 || linkedOfficialPdfs.length > 0;

  if (!hasAnyReadablePrimary && !hasAnyOfficialLinked) {
    const errReason =
      sourceChecks
        .map((c) => c.error)
        .filter(Boolean)
        .join(' | ') ||
      'इस URL से पठनीय सामग्री नहीं निकाली जा सकी। हो सकता है वेबसाइट ने बॉट/CAPTCHA सुरक्षा लगाई हो।';
    const err: ClassifiedGeminiError = new Error(errReason);
    err.statusCode = 422;
    err.errorCode = 'UNKNOWN';
    throw err;
  }

  // Step 3: Optional Google Search grounding pass if enabled on this API key
  let groundedCitations: GroundedCitation[] = [];
  let groundingNotes = '';
  let groundingUsed = false;

  if (GEMINI_FREE_TIER_GROUNDING_ENABLED) {
    const lookupTopic = (primaryWeb?.title || inputUrl).slice(0, 180);
    try {
      const groundInteraction = await ai.interactions.create(
        {
          model: GEMINI_MODEL,
          input: `Find the latest official Indian government / .gov.in / .nic.in / university notification for: "${lookupTopic}". Summarize ONLY verified official dates, eligibility, fee, vacancies, and official portal URLs. Never invent facts.`,
          tools: [{ type: 'google_search' as const }],
          store: false
        },
        GEMINI_NO_RETRY_OPTIONS
      );
      groundingUsed = true;
      groundingNotes = extractInteractionText(groundInteraction).slice(0, 5000);
      groundedCitations = extractUrlCitations(groundInteraction);
      for (const cit of groundedCitations.slice(0, 5)) {
        sourceChecks.push({
          url: cit.url,
          kind: 'grounded_search',
          ok: true,
          title: cit.title,
          isOfficialDomain: cit.isOfficialDomain,
          isPriorityDomain: cit.isPriorityDomain,
          extractedChars: 0
        });
      }
    } catch {
      // Do not block direct source generation if search grounding hits Free Tier 429
      groundingUsed = false;
    }
  }

  // Step 4: Build structured generation prompt
  const sourceBlocks: string[] = [];
  sourceBlocks.push(`INPUT ARTICLE URL: ${inputUrl}`);
  if (params.preferredCategory && VALID_CATEGORIES.includes(params.preferredCategory as (typeof VALID_CATEGORIES)[number])) {
    sourceBlocks.push(`PREFERRED CATEGORY HINT: ${params.preferredCategory}`);
  }
  if (params.extraNotes?.trim()) {
    sourceBlocks.push(`ADMIN NOTES: ${params.extraNotes.trim().slice(0, 1000)}`);
  }

  if (primaryWeb?.ok) {
    sourceBlocks.push(
      `=== PRIMARY SOURCE WEBPAGE (${primaryWeb.finalUrl}) ===\nOfficial Domain: ${isOfficialGovDomain(primaryWeb.finalUrl) ? 'YES' : 'NO (Cross-check with official links!)'}\nTitle: ${primaryWeb.title || ''}\nMeta Description: ${primaryWeb.description || ''}\nDiscovered PDF Links: ${(primaryWeb.pdfLinks || []).slice(0, 12).join(', ')}\nDiscovered Apply Links: ${(primaryWeb.applyLinks || []).slice(0, 12).join(', ')}\nExtracted Content:\n${primaryWeb.textContent.slice(0, 18000)}`
    );
  }
  if (primaryPdf?.ok && primaryPdf.textContent) {
    sourceBlocks.push(
      `=== PRIMARY SOURCE PDF (${primaryPdf.finalUrl}, ${primaryPdf.pageCount} pages) ===\n${primaryPdf.textContent.slice(0, 18000)}`
    );
  }
  for (const op of linkedOfficialPages) {
    sourceBlocks.push(
      `=== CROSS-CHECKED OFFICIAL WEBPAGE (${op.finalUrl}) ===\nTitle: ${op.title || ''}\n${op.textContent.slice(0, 9000)}`
    );
  }
  for (const opdf of linkedOfficialPdfs) {
    sourceBlocks.push(
      `=== CROSS-CHECKED OFFICIAL PDF (${opdf.finalUrl}, ${opdf.pageCount} pages) ===\n${opdf.textContent.slice(0, 10000)}`
    );
  }
  if (groundingNotes) {
    sourceBlocks.push(`=== OFFICIAL WEB SEARCH GROUNDING NOTES ===\n${groundingNotes}`);
  }

  const systemInstruction = `You are the Senior Hindi Editorial Director, Fact-Checker & SEO Specialist for **Scheme 2U** (Bihar First - All India Second), a trusted Indian education & government news publishing platform.

Your task is to analyze the provided article URL content (and any cross-checked official .gov.in / .nic.in / .ac.in / PDF sources) and generate a **COMPLETE, ORIGINAL, PROFESSIONAL HINDI ARTICLE** ready for Admin review and one-click publishing.

STRICT FACTUAL INTEGRITY RULES (ZERO HALLUCINATION):
1. Prioritize official .gov.in, .nic.in, .ac.in, .edu.in, and official notification PDFs over third-party blogs/news sites.
2. NEVER invent dates, fees, age limits, vacancies, benefit amounts, results, or application URLs.
3. If any important fact is not clearly confirmed by the provided sources, write EXACTLY: "${OFFICIAL_UNCONFIRMED_HI}".
4. If the supplied URL contradicts an official page/PDF, trust the official page/PDF, note the conflict in warnings[], and mark sourceEvidence[].status = "conflict".
5. NEVER copy sentences verbatim from the source article — write completely original, clear, human-friendly, mobile-readable Hindi (Devanagari).
6. For sourceEvidence[].status use ONLY: "unverified", "missing", "conflict", or "needs_review".

MANDATORY ARTICLE STRUCTURE inside fullContentHi (clean Markdown: "## ", "### ", "- ", Markdown tables; NO HTML tags):
Include ONLY sections that are genuinely relevant to the topic (never insert irrelevant/invented sections):
- संक्षिप्त परिचय (Introduction)
- मुख्य हाइलाइट्स (Important Highlights table or bullets)
- ताज़ा अपडेट (Latest Updates)
- महत्वपूर्ण तिथियाँ (Important Dates table, when applicable)
- पात्रता (Eligibility)
- शैक्षणिक योग्यता (Educational Qualification, when applicable)
- आयु सीमा (Age Limit, when applicable)
- आवेदन शुल्क (Application Fee, when applicable)
- पद / योजना विवरण (Vacancy or Scheme Details, when applicable)
- चयन प्रक्रिया (Selection Process, when applicable)
- आवश्यक दस्तावेज़ (Required Documents)
- आवेदन कैसे करें (Step-by-Step Application Instructions)
- महत्वपूर्ण आधिकारिक लिंक (Official Links — ONLY real verified URLs from the sources!)
- स्रोत संदर्भ (Source References)
- अस्वीकरण (Disclaimer: Scheme 2U स्वतंत्र सूचना पोर्टल है; आवेदन से पूर्व संबंधित आधिकारिक वेबसाइट पर पुष्टि अवश्य करें।)

BANNER COPY RULES (FOR PIXEL-EXACT 16:9 HINDI BANNER — CHECK SPELLING!):
- bannerHeadlineHi: Crisp, powerful, spelling-perfect Hindi headline (4 to 9 words max, e.g. "बिहार पुलिस सिपाही भर्ती 2026: ऑनलाइन आवेदन शुरू" or "पीएम किसान सम्मान निधि 2026: अगली किस्त की ताज़ा जानकारी").
- bannerSublineHi: Short 3–6 word Hindi summary (e.g. "पात्रता, अंतिम तिथि व आवेदन प्रक्रिया").
- bannerBadgeHi: Short 2–3 word Hindi category badge (e.g. "सरकारी नौकरी", "सरकारी योजना", "छात्रवृत्ति", "एडमिट कार्ड", "रिजल्ट", "ऑनलाइन सेवा", "शिक्षा अपडेट").

SEO & METADATA:
- slug: clean lowercase ASCII English hyphenated URL slug (max 90 chars).
- titleEn & shortSummaryEn: concise accurate English equivalents for dual-language support and indexing.
- seoTitle: <= 68 chars, compelling & accurate.
- seoDescription: 130–155 chars, keyword-rich & natural.
- excerpt: 2 clear Hindi sentences summarizing the update.
- focusKeywords: comma-separated relevant Hindi + English keywords.
- tags: 5–10 concise relevant tags.
- imageAltText: clear Hindi/English description for the 16:9 featured banner.
- faqs: 4–7 genuinely helpful unique Hindi Q&As based only on verified source facts.`;

  const promptText = `${sourceBlocks.join('\n\n')}\n\nGenerate the complete structured JSON response strictly following the schema above. Ensure zero spelling mistakes in Hindi bannerHeadlineHi, bannerSublineHi, bannerBadgeHi, and fullContentHi.`;

  const multimodalInput: string | Array<Record<string, unknown>> =
    primaryPdf?.base64ForMultimodal
      ? [
          {
            type: 'document',
            mime_type: 'application/pdf',
            data: primaryPdf.base64ForMultimodal
          },
          {
            type: 'text',
            text: `${promptText}\n(Note: Attached PDF is a scanned notification. Read carefully and do not guess blurry text.)`
          }
        ]
      : promptText;

  let parsedRaw: Partial<AutoPublishGeneratedArticle>;
  try {
    const interaction = await ai.interactions.create(
      {
        model: GEMINI_MODEL,
        system_instruction: systemInstruction,
        input: multimodalInput as never,
        generation_config: {
          thinking_level: 'medium'
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: AUTO_ARTICLE_SCHEMA
        },
        store: false
      },
      GEMINI_INTERACTION_REQUEST_OPTIONS
    );
    parsedRaw = parseJsonResponse<Partial<AutoPublishGeneratedArticle>>(
      extractInteractionText(interaction)
    );
  } catch (err) {
    throw formatGeminiError(err, 'auto-generate-from-url');
  }

  // Collect all genuinely verified/fetched source URLs
  const collectedSourceUrls = new Set<string>();
  for (const check of sourceChecks) {
    if (check.ok && safeHttp(check.url)) {
      collectedSourceUrls.add(check.url);
    }
  }
  const resolvedPrimaryUrl = primaryWeb?.finalUrl || primaryPdf?.finalUrl || inputUrl;
  if (safeHttp(resolvedPrimaryUrl)) {
    collectedSourceUrls.add(resolvedPrimaryUrl);
  }

  // Prefer a verified .gov.in/.nic.in/.ac.in/.edu.in URL as officialSourceUrl when available
  const allFetchedOfficial = sourceChecks
    .filter((c) => c.ok && c.isOfficialDomain && safeHttp(c.url))
    .map((c) => c.url);
  const aiOfficialCandidate = safeHttp(parsedRaw.officialSourceUrl);
  const officialSourceUrl =
    (aiOfficialCandidate && isOfficialGovDomain(aiOfficialCandidate) ? aiOfficialCandidate : '') ||
    allFetchedOfficial[0] ||
    aiOfficialCandidate ||
    safeHttp(parsedRaw.officialWebsiteUrl) ||
    resolvedPrimaryUrl;

  const officialDomainConfirmed = Boolean(officialSourceUrl && isOfficialGovDomain(officialSourceUrl));
  const titleHi = String(parsedRaw.titleHi || '').trim().slice(0, 300);
  const titleEn = String(parsedRaw.titleEn || titleHi).trim().slice(0, 240);
  const slug = normalizeSlug(parsedRaw.slug || '', titleEn || titleHi);

  const chosenCategory = VALID_CATEGORIES.includes(
    String(parsedRaw.category || '').trim() as (typeof VALID_CATEGORIES)[number]
  )
    ? String(parsedRaw.category).trim()
    : params.preferredCategory && VALID_CATEGORIES.includes(params.preferredCategory as (typeof VALID_CATEGORIES)[number])
    ? params.preferredCategory
    : 'education';

  const rawEvidence = Array.isArray(parsedRaw.sourceEvidence) ? parsedRaw.sourceEvidence : [];
  const sourceEvidence = rawEvidence.slice(0, 30).map((ev) => ({
    field: String(ev.field || 'Detail').slice(0, 100),
    value: String(ev.value || OFFICIAL_UNCONFIRMED_HI).slice(0, 300),
    sourceUrl: safeHttp(ev.sourceUrl) || officialSourceUrl,
    supportingText: String(ev.supportingText || '').slice(0, 500),
    pageReference: String(ev.pageReference || '').slice(0, 40),
    extractedAt: generatedAt,
    status:
      ev.status === 'missing' || ev.status === 'conflict' || ev.status === 'needs_review'
        ? ev.status
        : ('unverified' as const)
  }));

  const warnings: string[] = [];
  if (!officialDomainConfirmed) {
    warnings.push(
      'इनपुट URL किसी .gov.in / .nic.in / .ac.in आधिकारिक डोमेन पर नहीं है और कोई आधिकारिक लिंक ऑटो-फ़ेच नहीं हो सका — पब्लिश करने से पहले आधिकारिक पोर्टल पर तथ्यों की पुष्टि अवश्य करें।'
    );
  }
  if (!GEMINI_FREE_TIER_GROUNDING_ENABLED) {
    warnings.push(
      'Free Tier मोड: लाइव Google Search Grounding बंद है; सत्यापन केवल दिए गए URL और उससे मिले आधिकारिक लिंक/PDF से किया गया है।'
    );
  }
  if (Array.isArray(parsedRaw.warnings)) {
    for (const w of parsedRaw.warnings) {
      const clean = String(w || '').trim();
      if (clean && !warnings.includes(clean)) {
        warnings.push(clean);
      }
    }
  }

  const tags = Array.isArray(parsedRaw.tags)
    ? parsedRaw.tags.map((t) => String(t || '').trim()).filter(Boolean).slice(0, 15)
    : [];

  const faqs = Array.isArray(parsedRaw.faqs)
    ? parsedRaw.faqs
        .filter((f) => f && f.q && f.a)
        .slice(0, 12)
        .map((f) => ({ q: String(f.q).slice(0, 260), a: String(f.a).slice(0, 700) }))
    : [];

  const excerpt = String(parsedRaw.excerpt || parsedRaw.shortSummaryHi || '').trim().slice(0, 600);
  const shortSummaryHi = String(parsedRaw.shortSummaryHi || excerpt).trim().slice(0, 1200);
  const bannerHeadlineHi = String(parsedRaw.bannerHeadlineHi || titleHi || titleEn)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90);
  const bannerSublineHi = String(
    parsedRaw.bannerSublineHi || 'पात्रता • महत्वपूर्ण तिथियाँ • आवेदन प्रक्रिया'
  )
    .trim()
    .slice(0, 70);
  const bannerBadgeHi = String(parsedRaw.bannerBadgeHi || 'ताज़ा सरकारी अपडेट')
    .trim()
    .slice(0, 32);

  return {
    titleHi,
    titleEn,
    slug,
    excerpt,
    shortSummaryHi,
    shortSummaryEn: String(parsedRaw.shortSummaryEn || '').trim().slice(0, 1000),
    fullContentHi: String(parsedRaw.fullContentHi || '').trim().slice(0, 58000),
    fullContentEn: String(parsedRaw.shortSummaryEn || '').trim().slice(0, 10000),
    category: chosenCategory,
    subcategory: String(parsedRaw.subcategory || '').trim().slice(0, 80),
    stateScope:
      parsedRaw.stateScope === 'Central' ||
      parsedRaw.stateScope === 'All India' ||
      parsedRaw.stateScope === 'State Specific'
        ? parsedRaw.stateScope
        : 'Bihar',
    tags,
    seoTitle: String(parsedRaw.seoTitle || titleHi || titleEn).trim().slice(0, 160),
    seoDescription: String(parsedRaw.seoDescription || excerpt || shortSummaryHi)
      .trim()
      .slice(0, 220),
    focusKeywords: String(parsedRaw.focusKeywords || tags.join(', ')).trim().slice(0, 400),
    imageAltText: String(parsedRaw.imageAltText || `${titleHi} - Scheme 2U`)
      .trim()
      .slice(0, 220),
    bannerHeadlineHi,
    bannerSublineHi,
    bannerBadgeHi,
    author: 'Scheme 2U Editorial Team',
    organizationHi: String(parsedRaw.organizationHi || '').trim().slice(0, 250),
    organizationEn: String(parsedRaw.organizationEn || '').trim().slice(0, 220),
    advertisementNumber: String(parsedRaw.advertisementNumber || '').trim().slice(0, 120),
    totalVacancies: String(parsedRaw.totalVacancies || '').trim().slice(0, 120),
    salaryPayScale: String(parsedRaw.salaryPayScale || '').trim().slice(0, 180),
    applicationStartDate: String(parsedRaw.applicationStartDate || '').trim().slice(0, 120),
    applicationLastDate: String(parsedRaw.applicationLastDate || '').trim().slice(0, 120),
    examDate: String(parsedRaw.examDate || '').trim().slice(0, 120),
    admitCardDate: String(parsedRaw.admitCardDate || '').trim().slice(0, 120),
    resultDate: String(parsedRaw.resultDate || '').trim().slice(0, 120),
    applicationFee: String(parsedRaw.applicationFee || '').trim().slice(0, 1800),
    ageLimit: String(parsedRaw.ageLimit || '').trim().slice(0, 900),
    eligibility: String(parsedRaw.eligibility || '').trim().slice(0, 7500),
    requiredDocuments: String(parsedRaw.requiredDocuments || '').trim().slice(0, 5800),
    selectionProcess: String(parsedRaw.selectionProcess || '').trim().slice(0, 3800),
    howToApply: String(parsedRaw.howToApply || '').trim().slice(0, 7500),
    importantInstructions: String(parsedRaw.importantInstructions || '').trim().slice(0, 5800),
    officialApplicationUrl: safeHttp(parsedRaw.officialApplicationUrl),
    officialWebsiteUrl: safeHttp(parsedRaw.officialWebsiteUrl) || officialSourceUrl,
    officialPdfUrl: safeHttp(parsedRaw.officialPdfUrl) || (primaryPdf?.ok ? primaryPdf.finalUrl : ''),
    officialSourceName: String(
      parsedRaw.officialSourceName || parsedRaw.organizationHi || parsedRaw.organizationEn || 'Official Source'
    )
      .trim()
      .slice(0, 200),
    officialSourceUrl,
    sourceUrls: Array.from(collectedSourceUrls).slice(0, 15),
    faqs,
    sourceEvidence,
    warnings: warnings.slice(0, 20),
    verificationStatus: officialDomainConfirmed ? 'needs_review' : 'unverified',
    officialDomainConfirmed,
    sourceChecks,
    groundedCitations,
    groundingUsed,
    insufficientSource: Boolean(parsedRaw.insufficientSource),
    insufficientReason: parsedRaw.insufficientReason
      ? String(parsedRaw.insufficientReason).slice(0, 400)
      : undefined,
    generatedAt
  };
}

/**
 * Verifies an HTTPS image URL is actually accessible and serves an image MIME type.
 * Protected against SSRF via assertSafePublicUrl.
 */
export async function verifyRemoteImageUrl(rawUrl: string): Promise<{
  accessible: boolean;
  statusCode?: number;
  contentType?: string;
  contentLength?: number;
  error?: string;
}> {
  try {
    const parsed = await assertSafePublicUrl(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { accessible: false, error: 'Only HTTPS/HTTP image URLs are allowed.' };
    }
    const resp = await fetch(parsed.toString(), {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(8000)
    });
    if (resp.ok) {
      const ct = (resp.headers.get('content-type') || '').toLowerCase();
      const cl = Number(resp.headers.get('content-length') || 0) || undefined;
      if (ct.startsWith('image/')) {
        return { accessible: true, statusCode: resp.status, contentType: ct, contentLength: cl };
      }
      return {
        accessible: false,
        statusCode: resp.status,
        contentType: ct,
        error: `URL returned non-image content-type: ${ct || 'unknown'}`
      };
    }

    // Fallback to ranged GET if HEAD is blocked by CDN/Storage
    const { response, contentType, buffer } = await safeFetchUrl(parsed.toString(), {
      accept: 'image/*',
      maxBytes: 2 * 1024 * 1024
    });
    if (contentType.startsWith('image/') && buffer.length > 0) {
      return {
        accessible: true,
        statusCode: response.status,
        contentType,
        contentLength: buffer.length
      };
    }
    return {
      accessible: false,
      statusCode: response.status,
      contentType,
      error: `Image URL returned invalid content-type (${contentType || 'unknown'}).`
    };
  } catch (err) {
    return {
      accessible: false,
      error: err instanceof Error ? err.message : 'Could not verify image URL accessibility.'
    };
  }
}

/**
 * Verifies the published article route on THIS server returns HTTP 200 (zero SSRF risk — strictly local origin + safe slug).
 */
export async function verifyLocalPublishedRoute(slug: string, port = 3000): Promise<{
  live: boolean;
  statusCode: number;
  hasArticleSeo: boolean;
  error?: string;
}> {
  const cleanSlug = (slug || '').trim().toLowerCase();
  if (!/^[a-z0-9-]+$/.test(cleanSlug) || cleanSlug.length > 160) {
    return { live: false, statusCode: 400, hasArticleSeo: false, error: 'Invalid article slug.' };
  }
  try {
    const resp = await fetch(`http://127.0.0.1:${port}/post/${encodeURIComponent(cleanSlug)}`, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(7000)
    });
    const html = await resp.text();
    const hasArticleSeo =
      resp.status === 200 &&
      (html.includes('og:type" content="article"') || html.includes(`/post/${cleanSlug}`));
    return {
      live: resp.status === 200,
      statusCode: resp.status,
      hasArticleSeo
    };
  } catch (err) {
    return {
      live: false,
      statusCode: 0,
      hasArticleSeo: false,
      error: err instanceof Error ? err.message : 'Could not verify live article URL.'
    };
  }
}
