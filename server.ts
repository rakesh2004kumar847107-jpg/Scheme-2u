import express from 'express';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { OFFICIAL_SOURCES } from './src/data/sources';
import {
  requireMasterAdmin,
  diagnoseDraftPermission,
  type AuthenticatedRequest
} from './server/security';
import {
  fetchOfficialWebpage,
  fetchAndExtractPdf,
  extractPdfFromBuffer,
  type WebpageExtract,
  type PdfExtract
} from './server/sourceFetcher';
import {
  GEMINI_MODEL,
  GEMINI_FREE_TIER_GROUNDING_ENABLED,
  GEMINI_INTERACTION_REQUEST_OPTIONS,
  PRIORITY_OFFICIAL_DOMAINS,
  getGeminiClient,
  extractInteractionText,
  formatGeminiError,
  generateHindiArticleFromSources,
  researchTopicAndGenerateDraft,
  runEditorAiAction,
  generateArticleContinuationPart,
  recheckSourceForChanges,
  type ClassifiedGeminiError,
  type EditorAiAction,
  type ArticlePartMode
} from './server/geminiService';
import {
  autoVerifySinglePost,
  type AutoVerifyPostInput
} from './server/autoVerifyService';
import {
  generateCompleteArticleFromUrl,
  verifyRemoteImageUrl,
  verifyLocalPublishedRoute
} from './server/autoPublishService';
import {
  discoverAndVerifyPostOfficialLinks,
  inspectAndVerifyOfficialLink,
  type OfficialLinkSlot
} from './server/officialLinkService';
import {
  buildDynamicSitemapXml,
  buildRobotsTxt,
  resolveServerSeoForPath,
  injectSeoIntoHtml
} from './server/sitemapService';
import type { OfficialSourceRegistry } from './src/types';

dotenv.config();

const sourceRegistry: OfficialSourceRegistry[] = [...OFFICIAL_SOURCES];

function getProto(req: express.Request): string {
  const fwd = req.headers['x-forwarded-proto'];
  if (typeof fwd === 'string') return fwd.split(',')[0].trim();
  return req.protocol || 'https';
}

function getHost(req: express.Request): string | undefined {
  const fwd = req.headers['x-forwarded-host'];
  if (typeof fwd === 'string') return fwd.split(',')[0].trim();
  return req.headers.host;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.set('trust proxy', 1);
  // 14mb accommodates up to a 10 MB PDF uploaded as base64 (~13.3 MB)
  app.use(express.json({ limit: '14mb' }));

  // Prevent search indexing of all API routes
  app.use('/api', (_req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  });

  // Dynamic SEO endpoints (always live from public published/verified Firestore posts)
  app.get('/sitemap.xml', async (req, res) => {
    try {
      const xml = await buildDynamicSitemapXml(getHost(req), getProto(req));
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.send(xml);
    } catch {
      res.status(500).send('Could not generate sitemap.');
    }
  });

  app.get('/robots.txt', (req, res) => {
    const txt = buildRobotsTxt(getHost(req), getProto(req));
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(txt);
  });

  // Legacy OTP endpoints remain disabled (Firebase Authentication is used exclusively)
  app.post('/api/admin/send-otp', (_req, res) => {
    res.status(410).json({
      success: false,
      error: 'OTP login is disabled. Please sign in using Firebase Admin Authentication.'
    });
  });

  app.post('/api/admin/verify-otp', (_req, res) => {
    res.status(410).json({
      success: false,
      error: 'OTP login is disabled. Please sign in using Firebase Admin Authentication.'
    });
  });

  // Safe non-PII diagnostic for signed-in Admin Save Draft permission checks (uses caller Bearer token only)
  app.post('/api/admin/diagnose-draft-permission', diagnoseDraftPermission);

  // --- Health Status (no secrets exposed) ---
  app.get('/api/health', (_req, res) => {
    const aiEngineAvailable = Boolean(getGeminiClient());
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      year: new Date().getFullYear(),
      aiEngineAvailable,
      aiConfigMessage: aiEngineAvailable
        ? 'Gemini API key is configured on the server.'
        : 'सर्वर पर GEMINI_API_KEY कॉन्फ़िगर नहीं है। कृपया Settings → Secrets में GEMINI_API_KEY जोड़ें और सर्वर रीस्टार्ट करें।',
      model: GEMINI_MODEL,
      googleSearchGroundingEnabled: GEMINI_FREE_TIER_GROUNDING_ENABLED,
      directOfficialFetchEnabled: true,
      priorityOfficialDomainsCount: PRIORITY_OFFICIAL_DOMAINS.length,
      groundingLimitationNote: GEMINI_FREE_TIER_GROUNDING_ENABLED
        ? 'Google Search grounding is enabled for discovering official notices when direct links are missing.'
        : 'Google Search grounding is disabled on this Free Tier Gemini key (returns HTTP 429). Live verification uses direct SSRF-protected official URL / PDF retrieval only; homepage-only posts without a matching PDF are safely held in Draft.',
      retryPolicy: {
        retryOn429: false,
        maxTransientServerRetries: 1
      },
      sourcesCount: sourceRegistry.length,
      activeSources: sourceRegistry.filter((s) => s.active).length,
      engineRules: {
        manualVerificationRequired: true,
        autoPublishAllowed: false,
        ssrfProtectionActive: true
      }
    });
  });

  // --- Official Source Registry ---
  app.get('/api/sources', (_req, res) => {
    res.json({
      success: true,
      total: sourceRegistry.length,
      sources: sourceRegistry
    });
  });

  app.post('/api/sources', requireMasterAdmin, (req: AuthenticatedRequest, res) => {
    const newSource = req.body as Partial<OfficialSourceRegistry>;
    if (!newSource?.name || !newSource?.url) {
      return res.status(400).json({ success: false, error: 'Source name and official URL are required.' });
    }
    try {
      const parsed = new URL(newSource.url);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new Error('bad protocol');
      }
    } catch {
      return res.status(400).json({ success: false, error: 'Invalid official source URL.' });
    }
    const created: OfficialSourceRegistry = {
      id: newSource.id || `src-custom-${Date.now()}`,
      name: String(newSource.name).slice(0, 160),
      url: String(newSource.url).slice(0, 500),
      type: newSource.type || 'Govt Department',
      organization: String(newSource.organization || newSource.name).slice(0, 160),
      state: newSource.state || 'Bihar',
      category: newSource.category || 'jobs',
      active: newSource.active !== undefined ? Boolean(newSource.active) : true,
      lastChecked: new Date().toISOString().split('T')[0],
      status: 'ACTIVE',
      officialDomainVerified:
        newSource.url.includes('.gov.in') ||
        newSource.url.includes('.nic.in') ||
        newSource.url.includes('.ac.in')
    };
    sourceRegistry.push(created);
    return res.json({ success: true, message: 'Official source added to registry.', source: created });
  });

  // --- NO-AI MANUAL OFFICIAL SOURCE EXTRACTOR (Admin Only, works even when GEMINI_API_KEY is missing) ---
  app.post('/api/sources/extract-manual', requireMasterAdmin, async (req: AuthenticatedRequest, res) => {
    const {
      officialWebsiteUrl = '',
      pdfUrl = '',
      pdfBase64 = '',
      fileName = 'notification.pdf'
    } = req.body || {};

    const cleanWebUrl = typeof officialWebsiteUrl === 'string' ? officialWebsiteUrl.trim() : '';
    const cleanPdfUrl = typeof pdfUrl === 'string' ? pdfUrl.trim() : '';
    const hasUploadedPdf = typeof pdfBase64 === 'string' && pdfBase64.trim().length > 0;

    if (!cleanWebUrl && !cleanPdfUrl && !hasUploadedPdf) {
      return res.status(400).json({
        success: false,
        error: 'Please enter an Official Website URL, Notification PDF URL, or upload a PDF file.'
      });
    }

    let websiteExtract: WebpageExtract | null = null;
    let pdfExtract: PdfExtract | null = null;
    const warnings: string[] = [];

    if (cleanWebUrl) {
      websiteExtract = await fetchOfficialWebpage(cleanWebUrl);
      if (!websiteExtract.ok && websiteExtract.error) {
        warnings.push(`Website: ${websiteExtract.error}`);
      }
    }

    if (hasUploadedPdf) {
      const cleanBase64 = pdfBase64.replace(/^data:application\/pdf;base64,/i, '').trim();
      try {
        const buffer = Buffer.from(cleanBase64, 'base64');
        const safeLabel = String(fileName || 'notification.pdf').replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 80);
        pdfExtract = await extractPdfFromBuffer(buffer, `uploaded://${safeLabel}`);
        if (!pdfExtract.ok && pdfExtract.error) {
          warnings.push(`PDF: ${pdfExtract.error}`);
        }
      } catch {
        warnings.push('Uploaded PDF data could not be decoded.');
      }
    } else if (cleanPdfUrl) {
      pdfExtract = await fetchAndExtractPdf(cleanPdfUrl);
      if (!pdfExtract.ok && pdfExtract.error) {
        warnings.push(`PDF: ${pdfExtract.error}`);
      }
    }

    if (!websiteExtract?.ok && !pdfExtract?.ok) {
      return res.status(422).json({
        success: false,
        needsManualPdf: true,
        discoveredPdfLinks: websiteExtract?.pdfLinks || [],
        error:
          warnings.join(' | ') ||
          'Could not read accessible information from the supplied URL or PDF. You can still open the blank Manual Editor.'
      });
    }

    return res.json({
      success: true,
      mode: 'manual_no_ai',
      extractedAt: new Date().toISOString(),
      warnings,
      website: websiteExtract?.ok
        ? {
            finalUrl: websiteExtract.finalUrl || cleanWebUrl,
            title: websiteExtract.title || '',
            description: websiteExtract.description || '',
            textSnippet: (websiteExtract.textContent || '').slice(0, 12000),
            pdfLinks: websiteExtract.pdfLinks || [],
            applyLinks: websiteExtract.applyLinks || []
          }
        : null,
      pdf: pdfExtract?.ok
        ? {
            finalUrl: pdfExtract.finalUrl || cleanPdfUrl,
            pageCount: pdfExtract.pageCount || 0,
            textSnippet: (pdfExtract.textContent || '').slice(0, 12000)
          }
        : null
    });
  });

  // --- AI POST GENERATOR (Admin Only): Free-First Topic Research with Google Search Grounding ---
  app.post('/api/ai/research-and-generate', requireMasterAdmin, async (req: AuthenticatedRequest, res) => {
    const {
      topic = '',
      category = 'jobs',
      statePriority = 'Bihar First',
      extraNotes = ''
    } = req.body || {};

    const cleanTopic = typeof topic === 'string' ? topic.trim().slice(0, 240) : '';
    const cleanCategory = typeof category === 'string' && category.trim() ? category.trim().slice(0, 60) : 'jobs';
    const cleanPriority = statePriority === 'All India' ? 'All India' : 'Bihar First';

    if (!cleanTopic) {
      return res.status(400).json({
        success: false,
        stage: 'VALIDATE_TOPIC',
        error: 'Please enter a topic (scheme, job, exam, admit card, result, or scholarship) to research.'
      });
    }

    if (!getGeminiClient()) {
      return res.status(503).json({
        success: false,
        stage: 'CONFIG_CHECK',
        errorCode: 'MISSING_API_KEY',
        needsManualSource: true,
        error: 'Gemini API Key कॉन्फ़िगर नहीं है।'
      });
    }

    try {
      const result = await researchTopicAndGenerateDraft({
        topic: cleanTopic,
        category: cleanCategory,
        statePriority: cleanPriority,
        extraNotes: typeof extraNotes === 'string' ? extraNotes : ''
      });

      return res.json({
        success: true,
        stage: 'RESEARCH_READY',
        draft: result.draft,
        researchSummary: result.researchSummary,
        priorityDomains: PRIORITY_OFFICIAL_DOMAINS
      });
    } catch (err: unknown) {
      const e = formatGeminiError(err, 'research-and-generate') as ClassifiedGeminiError;
      const status =
        typeof e?.statusCode === 'number' && e.statusCode >= 400 && e.statusCode <= 599
          ? e.statusCode
          : 500;
      return res.status(status).json({
        success: false,
        stage: process.env.ENABLE_GOOGLE_SEARCH_GROUNDING === 'true'
          ? 'GOOGLE_SEARCH_RESEARCH'
          : 'FREE_TIER_TOPIC_DRAFT',
        errorCode: e?.errorCode || 'UNKNOWN',
        httpStatus: status,
        retryable: status === 500 || status === 502 || status === 503 || status === 504,
        groundingUnsupported: Boolean((err as ClassifiedGeminiError)?.groundingUnsupported || e?.groundingUnsupported),
        quotaExhausted: Boolean((err as ClassifiedGeminiError)?.quotaExhausted || e?.quotaExhausted),
        needsManualSource: Boolean(
          (err as ClassifiedGeminiError)?.needsManualSource ||
            e?.needsManualSource ||
            (err as ClassifiedGeminiError)?.groundingUnsupported ||
            (err as ClassifiedGeminiError)?.quotaExhausted ||
            status === 429 ||
            status === 503
        ),
        error: e.message || 'आधिकारिक स्रोतों की जांच पूरी नहीं हो सकी।'
      });
    }
  });

  // --- AI POST GENERATOR (Admin Only): Official Website URL + Optional PDF URL ---
  app.post('/api/ai/fetch-and-generate', requireMasterAdmin, async (req: AuthenticatedRequest, res) => {
    const {
      officialWebsiteUrl = '',
      pdfUrl = '',
      category = 'jobs',
      extraNotes = ''
    } = req.body || {};

    const cleanWebUrl = typeof officialWebsiteUrl === 'string' ? officialWebsiteUrl.trim() : '';
    const cleanPdfUrl = typeof pdfUrl === 'string' ? pdfUrl.trim() : '';
    const cleanCategory = typeof category === 'string' && category.trim() ? category.trim().slice(0, 60) : 'jobs';

    if (!cleanWebUrl && !cleanPdfUrl) {
      return res.status(400).json({
        success: false,
        stage: 'VALIDATE_INPUT',
        error: 'Please enter an Official Website URL or a Notification PDF URL.'
      });
    }

    if (!getGeminiClient()) {
      return res.status(503).json({
        success: false,
        stage: 'CONFIG_CHECK',
        errorCode: 'MISSING_API_KEY',
        needsManualSource: true,
        error: 'Gemini API Key कॉन्फ़िगर नहीं है।'
      });
    }

    let websiteExtract: WebpageExtract | null = null;
    let pdfExtract: PdfExtract | null = null;
    const extractionErrors: string[] = [];

    if (cleanWebUrl) {
      websiteExtract = await fetchOfficialWebpage(cleanWebUrl);
      if (!websiteExtract.ok && websiteExtract.error) {
        extractionErrors.push(`Website: ${websiteExtract.error}`);
      }
    }

    if (cleanPdfUrl) {
      pdfExtract = await fetchAndExtractPdf(cleanPdfUrl);
      if (!pdfExtract.ok && pdfExtract.error) {
        extractionErrors.push(`PDF: ${pdfExtract.error}`);
      }
    }

    const hasUsableWeb = Boolean(websiteExtract?.ok && websiteExtract.textContent.length >= 60);
    const hasUsablePdf = Boolean(
      pdfExtract?.ok && (pdfExtract.textContent.length >= 40 || pdfExtract.base64ForMultimodal)
    );

    if (!hasUsableWeb && !hasUsablePdf) {
      const blockedBySite = Boolean(websiteExtract?.blockedBySite);
      return res.status(422).json({
        success: false,
        stage: 'FETCH_SOURCE',
        blockedBySite,
        needsManualPdf: true,
        discoveredPdfLinks: websiteExtract?.pdfLinks || [],
        error:
          extractionErrors.join(' | ') ||
          'Could not read accessible information from the provided URL(s). Please upload the official Notification PDF manually.'
      });
    }

    try {
      const draft = await generateHindiArticleFromSources({
        category: cleanCategory,
        websiteUrl: cleanWebUrl,
        websiteExtract,
        pdfUrl: cleanPdfUrl,
        pdfExtract,
        extraNotes: typeof extraNotes === 'string' ? extraNotes : ''
      });

      if (extractionErrors.length > 0) {
        draft.warnings = [...extractionErrors, ...draft.warnings].slice(0, 20);
      }

      return res.json({
        success: true,
        stage: 'DRAFT_READY',
        draft,
        sourceMeta: {
          websiteFetched: hasUsableWeb,
          websiteUrl: websiteExtract?.finalUrl || cleanWebUrl,
          websiteTitle: websiteExtract?.title || '',
          discoveredPdfLinks: websiteExtract?.pdfLinks || [],
          discoveredApplyLinks: websiteExtract?.applyLinks || [],
          pdfFetched: hasUsablePdf,
          pdfUrl: pdfExtract?.finalUrl || cleanPdfUrl,
          pdfPages: pdfExtract?.pageCount || 0,
          pdfScannedMultimodal: Boolean(pdfExtract?.base64ForMultimodal),
          extractedAt: new Date().toISOString()
        }
      });
    } catch (err: unknown) {
      const e = formatGeminiError(err);
      const status =
        typeof e?.statusCode === 'number' && e.statusCode >= 400 && e.statusCode <= 599
          ? e.statusCode
          : 500;
      return res.status(status).json({
        success: false,
        stage: 'GEMINI_GENERATE',
        errorCode: e.errorCode || 'UNKNOWN',
        needsManualSource: Boolean(e.needsManualSource),
        error: e.message || 'Failed to generate Hindi draft article.'
      });
    }
  });

  // --- AI POST GENERATOR (Admin Only): Manual Official Notification PDF Upload ---
  app.post('/api/ai/upload-pdf-and-generate', requireMasterAdmin, async (req: AuthenticatedRequest, res) => {
    const {
      pdfBase64 = '',
      fileName = 'notification.pdf',
      officialWebsiteUrl = '',
      category = 'jobs',
      extraNotes = ''
    } = req.body || {};

    if (!pdfBase64 || typeof pdfBase64 !== 'string') {
      return res.status(400).json({
        success: false,
        stage: 'VALIDATE_PDF',
        error: 'Please select a valid official PDF file to upload.'
      });
    }

    if (!getGeminiClient()) {
      return res.status(503).json({
        success: false,
        stage: 'CONFIG_CHECK',
        errorCode: 'MISSING_API_KEY',
        needsManualSource: true,
        error: 'Gemini API Key कॉन्फ़िगर नहीं है।'
      });
    }

    const cleanBase64 = pdfBase64.replace(/^data:application\/pdf;base64,/i, '').trim();
    let buffer: Buffer;
    try {
      buffer = Buffer.from(cleanBase64, 'base64');
    } catch {
      return res.status(400).json({
        success: false,
        stage: 'VALIDATE_PDF',
        error: 'Uploaded PDF data could not be decoded.'
      });
    }

    const safeLabel = String(fileName || 'notification.pdf').replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 80);
    const pdfExtract = await extractPdfFromBuffer(buffer, `uploaded://${safeLabel}`);
    if (!pdfExtract.ok) {
      return res.status(422).json({
        success: false,
        stage: 'EXTRACT_PDF',
        error: pdfExtract.error || 'Could not extract readable text from the uploaded PDF.'
      });
    }

    let websiteExtract: WebpageExtract | null = null;
    const cleanWebUrl = typeof officialWebsiteUrl === 'string' ? officialWebsiteUrl.trim() : '';
    if (cleanWebUrl) {
      websiteExtract = await fetchOfficialWebpage(cleanWebUrl);
    }

    try {
      const draft = await generateHindiArticleFromSources({
        category: typeof category === 'string' && category.trim() ? category.trim().slice(0, 60) : 'jobs',
        websiteUrl: cleanWebUrl,
        websiteExtract,
        pdfUrl: '',
        pdfExtract,
        extraNotes: typeof extraNotes === 'string' ? extraNotes : ''
      });

      if (websiteExtract && !websiteExtract.ok && websiteExtract.error) {
        draft.warnings = [`Website note: ${websiteExtract.error}`, ...draft.warnings].slice(0, 20);
      }

      return res.json({
        success: true,
        stage: 'DRAFT_READY',
        draft,
        sourceMeta: {
          websiteFetched: Boolean(websiteExtract?.ok),
          websiteUrl: websiteExtract?.finalUrl || cleanWebUrl,
          pdfFetched: true,
          pdfFileName: safeLabel,
          pdfPages: pdfExtract.pageCount,
          pdfScannedMultimodal: Boolean(pdfExtract.base64ForMultimodal),
          extractedAt: pdfExtract.extractedAt
        }
      });
    } catch (err: unknown) {
      const e = formatGeminiError(err);
      const status =
        typeof e?.statusCode === 'number' && e.statusCode >= 400 && e.statusCode <= 599
          ? e.statusCode
          : 500;
      return res.status(status).json({
        success: false,
        stage: 'GEMINI_GENERATE',
        errorCode: e.errorCode || 'UNKNOWN',
        needsManualSource: Boolean(e.needsManualSource),
        error: e.message || 'Failed to generate Hindi draft article from PDF.'
      });
    }
  });

  // --- ADMIN EDITOR AI ASSIST (Admin Only) ---
  app.post('/api/ai/editor-action', requireMasterAdmin, async (req: AuthenticatedRequest, res) => {
    const { action, titleHi = '', titleEn = '', shortSummaryHi = '', contentHi = '', category = 'jobs', sourceContext = '' } = req.body || {};
    const validActions: EditorAiAction[] = [
      'regenerate_article',
      'regenerate_title',
      'improve_hindi',
      'correct_grammar',
      'expand_to_longform'
    ];
    if (!validActions.includes(action)) {
      return res.status(400).json({ success: false, error: 'Unsupported editor AI action.' });
    }
    if (!String(contentHi).trim() && !String(titleHi).trim()) {
      return res.status(400).json({ success: false, error: 'Please add a title or article content first.' });
    }

    if (!getGeminiClient()) {
      return res.status(503).json({
        success: false,
        errorCode: 'MISSING_API_KEY',
        error: 'Gemini API Key कॉन्फ़िगर नहीं है।'
      });
    }

    try {
      const result = await runEditorAiAction({
        action,
        titleHi: String(titleHi),
        titleEn: String(titleEn),
        shortSummaryHi: String(shortSummaryHi),
        contentHi: String(contentHi),
        category: String(category),
        sourceContext: typeof sourceContext === 'string' ? sourceContext : ''
      });
      return res.json({ success: true, result });
    } catch (err: unknown) {
      const e = formatGeminiError(err);
      const status =
        typeof e?.statusCode === 'number' && e.statusCode >= 400 && e.statusCode <= 599
          ? e.statusCode
          : 500;
      return res.status(status).json({
        success: false,
        errorCode: e.errorCode || 'UNKNOWN',
        error: e.message || 'AI editor action failed.'
      });
    }
  });

  // --- MULTI-PART LONG-FORM ARTICLE CONTINUATION (Admin Only, safe non-overwriting append) ---
  app.post('/api/ai/generate-article-part', requireMasterAdmin, async (req: AuthenticatedRequest, res) => {
    const {
      topic = '',
      category = 'jobs',
      mode = 'part2',
      stateScope = 'Bihar',
      existingContentHi = '',
      missingSections = [],
      sourceContext = '',
      extraNotes = ''
    } = req.body || {};

    const validModes: ArticlePartMode[] = ['part1', 'part2', 'part3', 'expand_missing'];
    const cleanMode: ArticlePartMode = validModes.includes(mode) ? mode : 'part2';
    const cleanTopic = typeof topic === 'string' ? topic.trim().slice(0, 260) : '';

    if (!cleanTopic) {
      return res.status(400).json({
        success: false,
        error: 'Topic or article title is required to generate continuation sections.'
      });
    }

    if (!getGeminiClient()) {
      return res.status(503).json({
        success: false,
        errorCode: 'MISSING_API_KEY',
        error: 'Gemini API Key कॉन्फ़िगर नहीं है।'
      });
    }

    const cleanMissing = Array.isArray(missingSections)
      ? missingSections.map((s) => String(s || '').trim().slice(0, 120)).filter(Boolean).slice(0, 12)
      : [];

    try {
      const result = await generateArticleContinuationPart({
        topic: cleanTopic,
        category: typeof category === 'string' && category.trim() ? category.trim().slice(0, 60) : 'jobs',
        mode: cleanMode,
        stateScope: typeof stateScope === 'string' ? stateScope.trim().slice(0, 40) : 'Bihar',
        existingContentHi: typeof existingContentHi === 'string' ? existingContentHi : '',
        missingSections: cleanMissing,
        sourceContext: typeof sourceContext === 'string' ? sourceContext : '',
        extraNotes: typeof extraNotes === 'string' ? extraNotes : ''
      });
      return res.json({ success: true, result });
    } catch (err: unknown) {
      const e = formatGeminiError(err);
      const status =
        typeof e?.statusCode === 'number' && e.statusCode >= 400 && e.statusCode <= 599
          ? e.statusCode
          : 500;
      return res.status(status).json({
        success: false,
        errorCode: e.errorCode || 'UNKNOWN',
        error: e.message || 'Could not generate article continuation part.'
      });
    }
  });

  // --- OLD POST RECHECK & CHANGE DETECTION (Admin Only, never mutates DB automatically) ---
  app.post('/api/ai/recheck-source', requireMasterAdmin, async (req: AuthenticatedRequest, res) => {
    const { existingPost, officialWebsiteUrl = '', pdfUrl = '' } = req.body || {};
    if (!existingPost) {
      return res.status(400).json({ success: false, error: 'Existing post data is required.' });
    }
    const cleanWeb = typeof officialWebsiteUrl === 'string' ? officialWebsiteUrl.trim() : '';
    const cleanPdf = typeof pdfUrl === 'string' ? pdfUrl.trim() : '';
    if (!cleanWeb && !cleanPdf) {
      return res.status(400).json({
        success: false,
        error: 'This post has no saved Official Source URL or PDF URL to recheck.'
      });
    }

    if (!getGeminiClient()) {
      return res.status(503).json({
        success: false,
        error: 'Gemini API Key कॉन्फ़िगर नहीं है।'
      });
    }

    const websiteExtract = cleanWeb ? await fetchOfficialWebpage(cleanWeb) : null;
    const pdfExtract = cleanPdf ? await fetchAndExtractPdf(cleanPdf) : null;

    if (!websiteExtract?.ok && !pdfExtract?.ok) {
      return res.status(422).json({
        success: false,
        error:
          [websiteExtract?.error, pdfExtract?.error].filter(Boolean).join(' | ') ||
          'Could not reach the saved official source URL to recheck for updates.'
      });
    }

    try {
      const comparison = await recheckSourceForChanges({
        existingPost,
        websiteExtract,
        pdfExtract
      });
      return res.json({
        success: true,
        checkedAt: new Date().toISOString(),
        ...comparison
      });
    } catch (err: unknown) {
      const e = formatGeminiError(err);
      const status =
        typeof e?.statusCode === 'number' && e.statusCode >= 400 && e.statusCode <= 599
          ? e.statusCode
          : 500;
      return res.status(status).json({
        success: false,
        errorCode: e.errorCode || 'UNKNOWN',
        error: e.message || 'Could not compare source changes.'
      });
    }
  });

  // --- AI AUTO REVIEW SINGLE POST (Admin Only): Live Official Fetch + Optional Grounding + Claim Check ---
  app.post('/api/ai/auto-verify-post', requireMasterAdmin, async (req: AuthenticatedRequest, res) => {
    const { post, skipGrounding = false } = req.body || {};
    if (!post || typeof post !== 'object' || !post.id || !post.category) {
      return res.status(400).json({
        success: false,
        error: 'Valid post data (id, category, title, slug) is required for AI auto-verification.'
      });
    }

    if (post.publicationStatus === 'published') {
      return res.status(409).json({
        success: false,
        errorCode: 'ALREADY_PUBLISHED',
        error: 'Published posts are protected and skipped by AI auto-verification.'
      });
    }

    if (!getGeminiClient()) {
      return res.status(503).json({
        success: false,
        errorCode: 'MISSING_API_KEY',
        quotaExhausted: false,
        error: 'Gemini API Key is not configured on the server.'
      });
    }

    try {
      const sanitizedInput: AutoVerifyPostInput = {
        id: String(post.id).slice(0, 128),
        slug: String(post.slug || '').slice(0, 160),
        titleEn: typeof post.titleEn === 'string' ? post.titleEn.slice(0, 240) : '',
        titleHi: typeof post.titleHi === 'string' ? post.titleHi.slice(0, 300) : '',
        shortSummaryEn: typeof post.shortSummaryEn === 'string' ? post.shortSummaryEn.slice(0, 1000) : '',
        shortSummaryHi: typeof post.shortSummaryHi === 'string' ? post.shortSummaryHi.slice(0, 1200) : '',
        fullContentEn: typeof post.fullContentEn === 'string' ? post.fullContentEn.slice(0, 30000) : '',
        fullContentHi: typeof post.fullContentHi === 'string' ? post.fullContentHi.slice(0, 30000) : '',
        category: String(post.category).slice(0, 60),
        stateScope: typeof post.stateScope === 'string' ? post.stateScope.slice(0, 40) : 'Bihar',
        year: typeof post.year === 'number' ? post.year : undefined,
        organizationEn: typeof post.organizationEn === 'string' ? post.organizationEn.slice(0, 240) : '',
        organizationHi: typeof post.organizationHi === 'string' ? post.organizationHi.slice(0, 300) : '',
        advertisementNumber: typeof post.advertisementNumber === 'string' ? post.advertisementNumber.slice(0, 120) : '',
        totalVacancies: typeof post.totalVacancies === 'string' ? post.totalVacancies.slice(0, 120) : '',
        salaryPayScale: typeof post.salaryPayScale === 'string' ? post.salaryPayScale.slice(0, 200) : '',
        applicationStartDate: typeof post.applicationStartDate === 'string' ? post.applicationStartDate.slice(0, 120) : '',
        applicationLastDate: typeof post.applicationLastDate === 'string' ? post.applicationLastDate.slice(0, 120) : '',
        examDate: typeof post.examDate === 'string' ? post.examDate.slice(0, 120) : '',
        admitCardDate: typeof post.admitCardDate === 'string' ? post.admitCardDate.slice(0, 120) : '',
        resultDate: typeof post.resultDate === 'string' ? post.resultDate.slice(0, 120) : '',
        eligibility: typeof post.eligibility === 'string' ? post.eligibility.slice(0, 6000) : '',
        ageLimit: typeof post.ageLimit === 'string' ? post.ageLimit.slice(0, 1000) : '',
        applicationFee: typeof post.applicationFee === 'string' ? post.applicationFee.slice(0, 2000) : '',
        requiredDocuments: typeof post.requiredDocuments === 'string' ? post.requiredDocuments.slice(0, 4000) : '',
        selectionProcess: typeof post.selectionProcess === 'string' ? post.selectionProcess.slice(0, 3000) : '',
        howToApply: typeof post.howToApply === 'string' ? post.howToApply.slice(0, 5000) : '',
        importantInstructions: typeof post.importantInstructions === 'string' ? post.importantInstructions.slice(0, 4000) : '',
        officialApplicationUrl: typeof post.officialApplicationUrl === 'string' ? post.officialApplicationUrl.slice(0, 1000) : '',
        officialPdfUrl: typeof post.officialPdfUrl === 'string' ? post.officialPdfUrl.slice(0, 1000) : '',
        officialWebsiteUrl: typeof post.officialWebsiteUrl === 'string' ? post.officialWebsiteUrl.slice(0, 1000) : '',
        officialSourceUrl: typeof post.officialSourceUrl === 'string' ? post.officialSourceUrl.slice(0, 1000) : '',
        officialSourceName: typeof post.officialSourceName === 'string' ? post.officialSourceName.slice(0, 240) : '',
        seoTitle: typeof post.seoTitle === 'string' ? post.seoTitle.slice(0, 200) : '',
        seoDescription: typeof post.seoDescription === 'string' ? post.seoDescription.slice(0, 400) : '',
        publicationStatus: typeof post.publicationStatus === 'string' ? post.publicationStatus : 'draft',
        sourceChangedFlag: Boolean(post.sourceChangedFlag),
        reviewFlags: Array.isArray(post.reviewFlags)
          ? post.reviewFlags.filter((f): f is string => typeof f === 'string').slice(0, 12)
          : [],
        sourceEvidence: Array.isArray(post.sourceEvidence)
          ? post.sourceEvidence
              .filter((ev) => ev && typeof ev.field === 'string')
              .slice(0, 30)
              .map((ev) => ({ field: String(ev.field).slice(0, 100) }))
          : []
      };

      const result = await autoVerifySinglePost(sanitizedInput, {
        skipGrounding: Boolean(skipGrounding)
      });

      return res.json({
        success: true,
        result
      });
    } catch (err: unknown) {
      const e = formatGeminiError(err, 'auto-verify-post') as ClassifiedGeminiError;
      const status =
        typeof e?.statusCode === 'number' && e.statusCode >= 400 && e.statusCode <= 599
          ? e.statusCode
          : 500;
      return res.status(status).json({
        success: false,
        errorCode: e.errorCode || 'UNKNOWN',
        quotaExhausted: Boolean(e.quotaExhausted || status === 429),
        retryable: status === 500 || status === 502 || status === 503 || status === 504,
        retryAfterMs: status === 429 ? 30000 : 4000,
        error: e.message || 'AI auto-verification failed for this post.'
      });
    }
  });

  // --- Translation helper upgraded to Interactions API (gemini-helium) ---
  app.post('/api/translate-text', requireMasterAdmin, async (req, res) => {
    const { text, sourceLang = 'en', targetLang = 'hi' } = req.body || {};
    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.json({ success: true, translatedText: '' });
    }
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        success: false,
        errorCode: 'MISSING_API_KEY',
        error: 'Gemini API Key कॉन्फ़िगर नहीं है।'
      });
    }
    try {
      const interaction = await ai.interactions.create(
        {
          model: GEMINI_MODEL,
          system_instruction: `Translate accurately from ${sourceLang === 'hi' ? 'Hindi' : 'English'} to ${
            targetLang === 'hi' ? 'Hindi (Devanagari script)' : 'English'
          }. Keep all dates, numbers, fees, abbreviations, and URLs unchanged. Output only the translated text.`,
          input: text.slice(0, 8000),
          generation_config: {
            thinking_level: 'low'
          },
          store: false
        },
        GEMINI_INTERACTION_REQUEST_OPTIONS
      );
      const translatedText = extractInteractionText(interaction) || text;
      return res.json({
        success: true,
        translatedText
      });
    } catch (err: unknown) {
      const e = formatGeminiError(err, 'translate-text');
      const status =
        typeof e?.statusCode === 'number' && e.statusCode >= 400 && e.statusCode <= 599
          ? e.statusCode
          : 500;
      return res.status(status).json({
        success: false,
        errorCode: e.errorCode || 'UNKNOWN',
        error: e.message || 'अनुवाद पूरा नहीं हो सका।'
      });
    }
  });

  // Block removed unauthenticated legacy endpoints cleanly
  app.post('/api/scan-live-sources', requireMasterAdmin, (_req, res) => {
    res.status(410).json({
      success: false,
      error: 'Use the AI Post Generator inside Admin Dashboard with an official URL or Notification PDF.'
    });
  });

  app.post('/api/research-topic', requireMasterAdmin, (_req, res) => {
    res.status(410).json({
      success: false,
      error: 'Use the AI Post Generator inside Admin Dashboard with an official URL or Notification PDF.'
    });
  });

  // --- ONE-CLICK AI AUTO PUBLISH: Generate complete Hindi article + banner copy from ANY article URL ---
  app.post('/api/ai/auto-generate-from-url', requireMasterAdmin, async (req: AuthenticatedRequest, res) => {
    const {
      articleUrl = '',
      preferredCategory = '',
      extraNotes = '',
      forceRefresh = false
    } = req.body || {};

    const cleanUrl = typeof articleUrl === 'string' ? articleUrl.trim() : '';
    if (!cleanUrl) {
      return res.status(400).json({
        success: false,
        stage: 'VALIDATE_URL',
        error: 'कृपया एक मान्य लेख URL (https://...) पेस्ट करें।'
      });
    }

    try {
      const article = await generateCompleteArticleFromUrl({
        articleUrl: cleanUrl,
        preferredCategory: typeof preferredCategory === 'string' ? preferredCategory.trim() : '',
        extraNotes: typeof extraNotes === 'string' ? extraNotes : '',
        forceRefresh: Boolean(forceRefresh)
      });
      return res.json({
        success: true,
        stage: 'ARTICLE_GENERATED',
        fromCache: Boolean(article.fromCache),
        article
      });
    } catch (err: unknown) {
      const e = formatGeminiError(err, 'auto-generate-from-url') as ClassifiedGeminiError;
      const status =
        typeof e?.statusCode === 'number' && e.statusCode >= 400 && e.statusCode <= 599
          ? e.statusCode
          : 500;
      return res.status(status).json({
        success: false,
        stage: 'AUTO_GENERATE',
        errorCode: e.errorCode || 'UNKNOWN',
        error: e.message || 'URL से लेख तैयार नहीं किया जा सका। कृपया URL जाँचकर पुनः प्रयास करें।'
      });
    }
  });

  // --- Verify HTTPS featured banner URL accessibility (SSRF-protected, Admin Only) ---
  app.post('/api/verify-image-url', requireMasterAdmin, async (req: AuthenticatedRequest, res) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!rawUrl) {
      return res.status(400).json({ success: false, accessible: false, error: 'Image URL is required.' });
    }
    const result = await verifyRemoteImageUrl(rawUrl);
    return res.status(result.accessible ? 200 : 422).json({
      success: result.accessible,
      ...result
    });
  });

  // --- Verify published article route returns HTTP 200 locally (strict slug allowlist, Admin Only) ---
  app.post('/api/verify-published-url', requireMasterAdmin, async (req: AuthenticatedRequest, res) => {
    const slug = typeof req.body?.slug === 'string' ? req.body.slug.trim() : '';
    if (!slug) {
      return res.status(400).json({ success: false, live: false, error: 'Article slug is required.' });
    }
    const result = await verifyLocalPublishedRoute(slug, PORT);
    return res.json({
      success: result.live,
      ...result
    });
  });

  // Explicitly return HTTP 405 Method Not Allowed (with Allow: POST) for wrong HTTP methods on POST-only endpoints
  app.all('/api/ai/auto-generate-from-url', (_req, res) => {
    res.set('Allow', 'POST');
    return res.status(405).json({
      success: false,
      errorCode: 'METHOD_NOT_ALLOWED',
      error: 'HTTP 405: This endpoint only accepts POST requests.'
    });
  });

  // --- Smart Official Link Inspection (actually opens HTML/PDF destination, Admin Only, SSRF-protected) ---
  app.post('/api/links/inspect', requireMasterAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const rawUrl = typeof body.url === 'string' ? body.url.trim().slice(0, 1000) : '';
      const rawSlot = typeof body.slot === 'string' ? body.slot.trim() : '';
      const slot: OfficialLinkSlot =
        rawSlot === 'official_website' || rawSlot === 'application_portal' || rawSlot === 'direct_pdf'
          ? rawSlot
          : 'official_website';
      if (!rawUrl) {
        return res.status(400).json({ success: false, error: 'Link URL is required.' });
      }
      const tags = Array.isArray(body.tags)
        ? body.tags.map((t) => String(t || '').trim().slice(0, 40)).filter(Boolean).slice(0, 20)
        : [];
      const result = await inspectAndVerifyOfficialLink({
        url: rawUrl,
        slot,
        title: typeof body.title === 'string' ? body.title.trim().slice(0, 300) : '',
        slug: typeof body.slug === 'string' ? body.slug.trim().slice(0, 160) : '',
        category: typeof body.category === 'string' ? body.category.trim().slice(0, 60) : '',
        subcategory: typeof body.subcategory === 'string' ? body.subcategory.trim().slice(0, 80) : '',
        tags,
        organization: typeof body.organization === 'string' ? body.organization.trim().slice(0, 240) : '',
        postName: typeof body.postName === 'string' ? body.postName.trim().slice(0, 240) : '',
        advertisementNumber:
          typeof body.advertisementNumber === 'string' ? body.advertisementNumber.trim().slice(0, 120) : '',
        sourceArticleUrl:
          typeof body.sourceArticleUrl === 'string' ? body.sourceArticleUrl.trim().slice(0, 1000) : ''
      });
      return res.json({ success: result.verified, result });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Could not inspect link destination.'
      });
    }
  });

  // --- Smart Official Link Discovery & Verification (3 independent slots, per-post isolated, Admin Only) ---
  app.post('/api/links/discover', requireMasterAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 300) : '';
      const organization = typeof body.organization === 'string' ? body.organization.trim().slice(0, 240) : '';
      if (!title && !organization) {
        return res.status(400).json({
          success: false,
          error: 'Post title or department/organization is required to discover official links.'
        });
      }
      const tags = Array.isArray(body.tags)
        ? body.tags.map((t) => String(t || '').trim().slice(0, 40)).filter(Boolean).slice(0, 20)
        : [];
      const result = await discoverAndVerifyPostOfficialLinks({
        title,
        slug: typeof body.slug === 'string' ? body.slug.trim().slice(0, 160) : '',
        category: typeof body.category === 'string' ? body.category.trim().slice(0, 60) : '',
        subcategory: typeof body.subcategory === 'string' ? body.subcategory.trim().slice(0, 80) : '',
        tags,
        organization,
        postName: typeof body.postName === 'string' ? body.postName.trim().slice(0, 240) : '',
        advertisementNumber:
          typeof body.advertisementNumber === 'string' ? body.advertisementNumber.trim().slice(0, 120) : '',
        sourceArticleUrl:
          typeof body.sourceArticleUrl === 'string' ? body.sourceArticleUrl.trim().slice(0, 1000) : '',
        existingOfficialWebsiteUrl:
          typeof body.existingOfficialWebsiteUrl === 'string'
            ? body.existingOfficialWebsiteUrl.trim().slice(0, 1000)
            : '',
        existingApplyUrl:
          typeof body.existingApplyUrl === 'string' ? body.existingApplyUrl.trim().slice(0, 1000) : '',
        existingPdfUrl:
          typeof body.existingPdfUrl === 'string' ? body.existingPdfUrl.trim().slice(0, 1000) : ''
      });
      return res.json({ success: true, result });
    } catch (err) {
      return res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Could not discover official links.'
      });
    }
  });

  app.all(['/api/verify-image-url', '/api/verify-published-url', '/api/links/inspect', '/api/links/discover'], (_req, res) => {
    res.set('Allow', 'POST');
    return res.status(405).json({
      success: false,
      errorCode: 'METHOD_NOT_ALLOWED',
      error: 'HTTP 405: This endpoint only accepts POST requests.'
    });
  });

  // Always return structured JSON for unknown /api routes (never SPA HTML)
  app.all('/api/*', (_req, res) => {
    res.status(404).json({
      success: false,
      error: 'Requested API endpoint was not found.'
    });
  });

  // Global JSON error handler for body-parser errors (e.g., 413 payload too large, malformed JSON) & unexpected API failures
  app.use((err: Error & { status?: number; statusCode?: number; type?: string }, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (res.headersSent) {
      return next(err);
    }
    if (req.path.startsWith('/api')) {
      if (err?.type === 'entity.too.large' || err?.status === 413) {
        return res.status(413).json({
          success: false,
          error: 'Uploaded PDF payload is too large. Please upload a PDF smaller than 10 MB.'
        });
      }
      if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && err?.status === 400)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid JSON request payload received by the server.'
        });
      }
      const status =
        typeof err?.status === 'number' && err.status >= 400 && err.status <= 599
          ? err.status
          : typeof err?.statusCode === 'number' && err.statusCode >= 400 && err.statusCode <= 599
          ? err.statusCode
          : 500;
      return res.status(status).json({
        success: false,
        error: err?.message || 'Unexpected server error occurred while processing the API request.'
      });
    }
    return next(err);
  });

  const isSeoHtmlRoute = (reqPath: string): boolean =>
    reqPath === '/' ||
    reqPath.startsWith('/post/') ||
    reqPath.startsWith('/category/') ||
    reqPath.startsWith('/page/') ||
    reqPath === '/admin' ||
    reqPath.startsWith('/admin/') ||
    reqPath === '/admin-login' ||
    reqPath === '/search' ||
    reqPath.startsWith('/search/');

  // Vite middleware for development; static SPA build for production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });

    // Inject dynamic SEO/OG/Twitter/canonical/JSON-LD tags on HTML navigation routes
    app.get('*', async (req, res, next) => {
      if (!isSeoHtmlRoute(req.path)) return next();
      try {
        const templatePath = path.join(process.cwd(), 'index.html');
        const rawTemplate = fs.readFileSync(templatePath, 'utf-8');
        const seo = await resolveServerSeoForPath(req.path, getHost(req), getProto(req));
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const finalHtml = injectSeoIntoHtml(transformed, seo);
        if (seo.robots.includes('noindex')) {
          res.setHeader('X-Robots-Tag', seo.robots);
        }
        res.status(seo.statusCode || 200).setHeader('Content-Type', 'text/html; charset=utf-8').send(finalHtml);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath, { index: false }));
    app.get('*', async (req, res, next) => {
      try {
        const templatePath = path.join(distPath, 'index.html');
        const rawTemplate = fs.readFileSync(templatePath, 'utf-8');
        const seo = await resolveServerSeoForPath(req.path, getHost(req), getProto(req));
        const finalHtml = injectSeoIntoHtml(rawTemplate, seo);
        if (seo.robots.includes('noindex')) {
          res.setHeader('X-Robots-Tag', seo.robots);
        }
        res.status(seo.statusCode || 200).setHeader('Content-Type', 'text/html; charset=utf-8').send(finalHtml);
      } catch (err) {
        next(err);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Scheme 2U Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
