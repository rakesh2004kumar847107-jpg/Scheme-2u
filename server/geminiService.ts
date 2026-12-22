import { GoogleGenAI } from '@google/genai';
import type { WebpageExtract, PdfExtract } from './sourceFetcher';

export const GEMINI_MODEL = 'gemini-helium';

let cachedClient: GoogleGenAI | null = null;
export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
    });
  }
  return cachedClient;
}

export interface GeneratedDraftResult {
  titleHi: string;
  titleEn: string;
  slug: string;
  seoTitle: string;
  seoDescription: string;
  focusKeywords: string;
  imageAltText: string;
  shortSummaryHi: string;
  shortSummaryEn: string;
  fullContentHi: string;
  fullContentEn: string;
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
  stateScope: 'Bihar' | 'Central' | 'All India' | 'State Specific';
  faqs: { q: string; a: string }[];
  sourceEvidence: {
    field: string;
    value: string;
    sourceUrl: string;
    supportingText: string;
    pageReference: string;
    extractedAt: string;
    status: 'unverified' | 'missing' | 'conflict' | 'needs_review';
  }[];
  warnings: string[];
  insufficientSource: boolean;
  insufficientReason?: string;
}

const MISSING_HINDI = 'इसकी जानकारी आधिकारिक नोटिफिकेशन में उपलब्ध नहीं है।';

const GENERATED_ARTICLE_SCHEMA = {
  type: 'object',
  properties: {
    insufficientSource: { type: 'boolean' },
    insufficientReason: { type: 'string' },
    titleHi: { type: 'string' },
    titleEn: { type: 'string' },
    slug: { type: 'string' },
    seoTitle: { type: 'string' },
    seoDescription: { type: 'string' },
    focusKeywords: { type: 'string' },
    imageAltText: { type: 'string' },
    shortSummaryHi: { type: 'string' },
    shortSummaryEn: { type: 'string' },
    fullContentHi: { type: 'string' },
    fullContentEn: { type: 'string' },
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
    stateScope: { type: 'string', enum: ['Bihar', 'Central', 'All India', 'State Specific'] },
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
    warnings: {
      type: 'array',
      items: { type: 'string' }
    }
  },
  required: [
    'insufficientSource',
    'titleHi',
    'titleEn',
    'slug',
    'seoTitle',
    'seoDescription',
    'fullContentHi',
    'sourceEvidence',
    'warnings'
  ]
};

function sanitizeGeneratedResult(
  raw: Partial<GeneratedDraftResult>,
  fallbackWebsiteUrl: string,
  fallbackPdfUrl: string,
  extractedAt: string
): GeneratedDraftResult {
  const onlyHttp = (val?: string) => {
    const t = (val || '').trim();
    if (!t) return '';
    try {
      const u = new URL(t);
      return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
    } catch {
      return '';
    }
  };

  const rawEvidence = Array.isArray(raw.sourceEvidence) ? raw.sourceEvidence : [];
  const evidence = rawEvidence.slice(0, 30).map((ev) => ({
    field: String(ev.field || 'Detail').slice(0, 100),
    value: String(ev.value || MISSING_HINDI).slice(0, 300),
    sourceUrl: onlyHttp(ev.sourceUrl) || fallbackPdfUrl || fallbackWebsiteUrl || '',
    supportingText: String(ev.supportingText || '').slice(0, 500),
    pageReference: String(ev.pageReference || '').slice(0, 40),
    extractedAt,
    // Strictly never let AI mark anything as 'verified'!
    status:
      ev.status === 'missing' || ev.status === 'conflict' || ev.status === 'needs_review'
        ? ev.status
        : 'unverified'
  })) as GeneratedDraftResult['sourceEvidence'];

  const warnings = Array.isArray(raw.warnings)
    ? raw.warnings.map((w) => String(w || '').trim()).filter(Boolean).slice(0, 20)
    : [];

  const faqs = Array.isArray(raw.faqs)
    ? raw.faqs
        .filter((f) => f && f.q && f.a)
        .slice(0, 10)
        .map((f) => ({ q: String(f.q).slice(0, 240), a: String(f.a).slice(0, 600) }))
    : [];

  return {
    insufficientSource: Boolean(raw.insufficientSource),
    insufficientReason: raw.insufficientReason ? String(raw.insufficientReason) : undefined,
    titleHi: String(raw.titleHi || '').trim(),
    titleEn: String(raw.titleEn || raw.titleHi || '').trim(),
    slug: String(raw.slug || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 140),
    seoTitle: String(raw.seoTitle || '').slice(0, 160),
    seoDescription: String(raw.seoDescription || '').slice(0, 220),
    focusKeywords: String(raw.focusKeywords || '').slice(0, 400),
    imageAltText: String(raw.imageAltText || raw.titleEn || raw.titleHi || '').slice(0, 200),
    shortSummaryHi: String(raw.shortSummaryHi || '').slice(0, 1000),
    shortSummaryEn: String(raw.shortSummaryEn || '').slice(0, 900),
    fullContentHi: String(raw.fullContentHi || '').slice(0, 50000),
    fullContentEn: String(raw.fullContentEn || '').slice(0, 50000),
    organizationHi: String(raw.organizationHi || '').slice(0, 250),
    organizationEn: String(raw.organizationEn || '').slice(0, 220),
    advertisementNumber: String(raw.advertisementNumber || '').slice(0, 100),
    totalVacancies: String(raw.totalVacancies || '').slice(0, 100),
    salaryPayScale: String(raw.salaryPayScale || '').slice(0, 180),
    applicationStartDate: String(raw.applicationStartDate || '').slice(0, 100),
    applicationLastDate: String(raw.applicationLastDate || '').slice(0, 100),
    examDate: String(raw.examDate || '').slice(0, 100),
    admitCardDate: String(raw.admitCardDate || '').slice(0, 100),
    resultDate: String(raw.resultDate || '').slice(0, 100),
    applicationFee: String(raw.applicationFee || '').slice(0, 1800),
    ageLimit: String(raw.ageLimit || '').slice(0, 900),
    eligibility: String(raw.eligibility || '').slice(0, 6000),
    requiredDocuments: String(raw.requiredDocuments || '').slice(0, 5000),
    selectionProcess: String(raw.selectionProcess || '').slice(0, 3500),
    howToApply: String(raw.howToApply || '').slice(0, 6000),
    importantInstructions: String(raw.importantInstructions || '').slice(0, 5000),
    officialApplicationUrl: onlyHttp(raw.officialApplicationUrl),
    officialWebsiteUrl: onlyHttp(raw.officialWebsiteUrl) || fallbackWebsiteUrl,
    officialPdfUrl: onlyHttp(raw.officialPdfUrl) || fallbackPdfUrl,
    officialSourceName: String(raw.officialSourceName || '').slice(0, 200),
    stateScope:
      raw.stateScope === 'Central' ||
      raw.stateScope === 'All India' ||
      raw.stateScope === 'State Specific'
        ? raw.stateScope
        : 'Bihar',
    faqs,
    sourceEvidence: evidence,
    warnings
  };
}

export async function generateHindiArticleFromSources(params: {
  category: string;
  websiteUrl?: string;
  websiteExtract?: WebpageExtract | null;
  pdfUrl?: string;
  pdfExtract?: PdfExtract | null;
  extraNotes?: string;
}): Promise<GeneratedDraftResult> {
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error('GEMINI_API_KEY is not configured in the server environment.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  const extractedAt = new Date().toISOString();
  const safeWebsiteUrl = params.websiteExtract?.finalUrl || params.websiteUrl || '';
  const safePdfUrl = params.pdfExtract?.finalUrl || params.pdfUrl || '';

  const systemInstruction = `You are the senior Hindi editorial writer for Scheme 2U (Bihar First, All India Second).
Your job is to prepare an accurate, original, human-friendly Hindi draft article strictly from the provided official source webpage and/or official notification PDF.

NON-NEGOTIABLE ACCURACY RULES:
1. NEVER invent, guess, or estimate ANY government notification, vacancy number, date, fee, age limit, eligibility rule, selection step, salary, or URL.
2. When any factual field is not clearly stated in the supplied official source, write EXACTLY: "${MISSING_HINDI}" in the article section (and leave the structured field blank or write "${MISSING_HINDI}" if clearly expected for that category).
3. Do NOT output any AI confidence score or claim the post is verified. Every evidence item status MUST be one of: "unverified", "missing", "conflict", or "needs_review".
4. If the supplied source content lacks enough genuine notification details to write a trustworthy draft, set insufficientSource: true and explain clearly in insufficientReason.
5. Write fullContentHi in clean, simple, natural Hindi (Devanagari) with short paragraphs and clear Markdown-style headings ("## Heading", "### Subheading", "- bullet point", "1. numbered step"). NEVER include HTML tags.
6. Only include relevant sections among:
   - Short Introduction (संक्षिप्त परिचय)
   - Important Information (महत्वपूर्ण जानकारी)
   - Important Dates (महत्वपूर्ण तिथियां)
   - Application Start Date & Last Date
   - Application Fee (आवेदन शुल्क)
   - Age Limit (आयु सीमा)
   - Educational Qualification & Eligibility (शैक्षणिक योग्यता एवं पात्रता)
   - Required Documents (आवश्यक दस्तावेज)
   - Selection Process (चयन प्रक्रिया)
   - How to Apply Online – Step by Step (ऑनलाइन आवेदन प्रक्रिया)
   - Official Notification / Website / Direct Application Link info
   - Important Instructions (महत्वपूर्ण निर्देश)
   - Conclusion (निष्कर्ष)
7. Retain exact supporting quotation text in sourceEvidence[].supportingText and PDF "[Page X]" reference in pageReference when available.
8. Identify missing dates, conflicting dates, unsupported/unclear fees, unclear eligibility, missing application links, incomplete info, or outdated notification year in warnings[].
9. Never copy third-party articles or use clickbait urgency.`;

  const sourceParts: string[] = [];
  sourceParts.push(`Target Category: ${params.category}`);
  if (safeWebsiteUrl) {
    sourceParts.push(`Official Website URL: ${safeWebsiteUrl}`);
  }
  if (params.websiteExtract?.ok) {
    sourceParts.push(
      `--- WEBPAGE EXTRACT (${params.websiteExtract.extractedAt}) ---\nTitle: ${params.websiteExtract.title || ''}\nDescription: ${params.websiteExtract.description || ''}\nDiscovered PDF Links: ${(params.websiteExtract.pdfLinks || []).join(', ')}\nDiscovered Apply Links: ${(params.websiteExtract.applyLinks || []).join(', ')}\nContent:\n${params.websiteExtract.textContent}`
    );
  }
  if (safePdfUrl) {
    sourceParts.push(`Notification PDF URL: ${safePdfUrl}`);
  }
  if (params.pdfExtract?.ok && params.pdfExtract.textContent) {
    sourceParts.push(
      `--- NOTIFICATION PDF EXTRACT (${params.pdfExtract.pageCount} pages, ${params.pdfExtract.extractedAt}) ---\n${params.pdfExtract.textContent}`
    );
  }
  if (params.extraNotes?.trim()) {
    sourceParts.push(`Admin Notes: ${params.extraNotes.trim().slice(0, 1000)}`);
  }

  const promptText = `${sourceParts.join('\n\n')}\n\nPrepare the complete structured Hindi draft article strictly from the official evidence above. Also generate concise English titleEn/shortSummaryEn/seoTitle/seoDescription/slug (lowercase hyphenated ASCII only) for SEO URLs.`;

  const input: string | Array<Record<string, unknown>> =
    params.pdfExtract?.base64ForMultimodal
      ? [
          {
            type: 'document',
            mime_type: 'application/pdf',
            data: params.pdfExtract.base64ForMultimodal
          },
          {
            type: 'text',
            text: `${promptText}\n(Note: Attached PDF is a scanned notification. Read visible text carefully, note page references, and do not guess blurry text.)`
          }
        ]
      : promptText;

  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    system_instruction: systemInstruction,
    input: input as never,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: GENERATED_ARTICLE_SCHEMA
    },
    store: false
  });

  const text = (interaction.output_text || '').trim();
  if (!text) {
    throw new Error('Gemini returned an empty response. Please try again.');
  }

  let parsed: Partial<GeneratedDraftResult>;
  try {
    parsed = JSON.parse(text);
  } catch {
    const match = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (!match) {
      throw new Error('Could not parse structured article JSON from Gemini.');
    }
    parsed = JSON.parse(match[1]);
  }

  return sanitizeGeneratedResult(parsed, safeWebsiteUrl, safePdfUrl, extractedAt);
}

export type EditorAiAction =
  | 'regenerate_article'
  | 'regenerate_title'
  | 'improve_hindi'
  | 'correct_grammar';

export async function runEditorAiAction(params: {
  action: EditorAiAction;
  titleHi: string;
  titleEn: string;
  shortSummaryHi: string;
  contentHi: string;
  category: string;
  sourceContext?: string;
}): Promise<{
  titleHi?: string;
  titleEn?: string;
  shortSummaryHi?: string;
  contentHi?: string;
  notes?: string;
}> {
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error('GEMINI_API_KEY is not configured in the server environment.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  const instructions: Record<EditorAiAction, string> = {
    regenerate_article:
      'Rewrite the Hindi article clearly with clean "## " headings, short paragraphs, and bullet lists. Preserve EVERY factual number, date, fee, URL, and missing-info notice verbatim. NEVER invent new facts.',
    regenerate_title:
      'Generate one clear, accurate, non-clickbait SEO-friendly Hindi title (titleHi) and matching concise English title (titleEn) strictly matching the existing facts.',
    improve_hindi:
      'Polish the Hindi wording to be natural, easy to read for Bihar & All-India readers, removing awkward phrasing or repetition while keeping EVERY factual number, date, fee, and link 100% unchanged.',
    correct_grammar:
      'Fix Hindi spelling, matra, punctuation, and grammar mistakes without changing meaning, numbers, dates, fees, or URLs.'
  };

  const schema = {
    type: 'object',
    properties: {
      titleHi: { type: 'string' },
      titleEn: { type: 'string' },
      shortSummaryHi: { type: 'string' },
      contentHi: { type: 'string' },
      notes: { type: 'string' }
    },
    required: ['notes']
  };

  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    system_instruction: `You are an accurate Hindi copy editor for Scheme 2U. ${instructions[params.action]} Never output HTML tags. Never invent facts.`,
    input: `Category: ${params.category}
Current Title (HI): ${params.titleHi}
Current Title (EN): ${params.titleEn}
Current Summary (HI): ${params.shortSummaryHi}
Current Article (HI):
${params.contentHi.slice(0, 28000)}
${params.sourceContext ? `\nSource Reference Context:\n${params.sourceContext.slice(0, 6000)}` : ''}`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema
    },
    store: false
  });

  const text = (interaction.output_text || '').trim();
  return JSON.parse(text || '{}');
}

export async function recheckSourceForChanges(params: {
  existingPost: {
    titleHi?: string;
    titleEn?: string;
    applicationStartDate?: string;
    applicationLastDate?: string;
    examDate?: string;
    admitCardDate?: string;
    resultDate?: string;
    applicationFee?: string;
    totalVacancies?: string;
    eligibility?: string;
    officialApplicationUrl?: string;
  };
  websiteExtract?: WebpageExtract | null;
  pdfExtract?: PdfExtract | null;
}): Promise<{
  sourceChanged: boolean;
  summary: string;
  changes: { field: string; oldValue: string; newValue: string; supportingText: string }[];
}> {
  const ai = getGeminiClient();
  if (!ai) {
    const err = new Error('GEMINI_API_KEY is not configured in the server environment.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  const schema = {
    type: 'object',
    properties: {
      sourceChanged: { type: 'boolean' },
      summary: { type: 'string' },
      changes: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            field: { type: 'string' },
            oldValue: { type: 'string' },
            newValue: { type: 'string' },
            supportingText: { type: 'string' }
          },
          required: ['field', 'oldValue', 'newValue', 'supportingText']
        }
      }
    },
    required: ['sourceChanged', 'summary', 'changes']
  };

  const fetched = [
    params.websiteExtract?.ok ? `WEBPAGE:\n${params.websiteExtract.textContent.slice(0, 14000)}` : '',
    params.pdfExtract?.ok ? `PDF:\n${params.pdfExtract.textContent.slice(0, 14000)}` : ''
  ]
    .filter(Boolean)
    .join('\n\n');

  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    system_instruction:
      'Compare the existing published Scheme 2U record against the freshly fetched official source content. Report ONLY concrete factual changes (extended dates, revised fees, new exam/admit-card/result dates, updated vacancies or eligibility). Never invent changes. If nothing changed or the source is unrelated/incomplete, set sourceChanged to false.',
    input: `EXISTING POST DATA:\n${JSON.stringify(params.existingPost, null, 2)}\n\nFRESH OFFICIAL SOURCE:\n${fetched}`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema
    },
    store: false
  });

  const raw = JSON.parse((interaction.output_text || '{}').trim());
  return {
    sourceChanged: Boolean(raw.sourceChanged && Array.isArray(raw.changes) && raw.changes.length > 0),
    summary: String(raw.summary || '').slice(0, 1000),
    changes: Array.isArray(raw.changes) ? raw.changes.slice(0, 15) : []
  };
}
