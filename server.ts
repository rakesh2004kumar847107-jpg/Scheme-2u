import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { OFFICIAL_SOURCES } from './src/data/sources';
import { requireMasterAdmin, type AuthenticatedRequest } from './server/security';
import {
  fetchOfficialWebpage,
  fetchAndExtractPdf,
  extractPdfFromBuffer,
  type WebpageExtract,
  type PdfExtract
} from './server/sourceFetcher';
import {
  GEMINI_MODEL,
  getGeminiClient,
  generateHindiArticleFromSources,
  runEditorAiAction,
  recheckSourceForChanges,
  type EditorAiAction
} from './server/geminiService';
import { buildDynamicSitemapXml, buildRobotsTxt } from './server/sitemapService';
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

  // --- Health Status (no secrets exposed) ---
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      year: new Date().getFullYear(),
      aiEngineAvailable: Boolean(process.env.GEMINI_API_KEY),
      model: GEMINI_MODEL,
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
      const e = err as Error & { statusCode?: number };
      const status = e?.statusCode === 503 ? 503 : 500;
      const msg = e?.message || 'Failed to generate Hindi draft article.';
      return res.status(status).json({
        success: false,
        stage: 'GEMINI_GENERATE',
        error: msg.includes('GEMINI_API_KEY')
          ? 'Gemini AI is not configured yet in Settings → Secrets (GEMINI_API_KEY).'
          : msg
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
      const e = err as Error & { statusCode?: number };
      const status = e?.statusCode === 503 ? 503 : 500;
      return res.status(status).json({
        success: false,
        stage: 'GEMINI_GENERATE',
        error: e?.message || 'Failed to generate Hindi draft article from PDF.'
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
      'correct_grammar'
    ];
    if (!validActions.includes(action)) {
      return res.status(400).json({ success: false, error: 'Unsupported editor AI action.' });
    }
    if (!String(contentHi).trim() && !String(titleHi).trim()) {
      return res.status(400).json({ success: false, error: 'Please add a title or article content first.' });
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
      const e = err as Error & { statusCode?: number };
      return res.status(e?.statusCode === 503 ? 503 : 500).json({
        success: false,
        error: e?.message || 'AI editor action failed.'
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
      const e = err as Error & { statusCode?: number };
      return res.status(e?.statusCode === 503 ? 503 : 500).json({
        success: false,
        error: e?.message || 'Could not compare source changes.'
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
        error: 'GEMINI_API_KEY is not configured in the server environment.'
      });
    }
    try {
      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        system_instruction: `Translate accurately from ${sourceLang === 'hi' ? 'Hindi' : 'English'} to ${
          targetLang === 'hi' ? 'Hindi (Devanagari script)' : 'English'
        }. Keep all dates, numbers, fees, abbreviations, and URLs unchanged. Output only the translated text.`,
        input: text.slice(0, 8000),
        store: false
      });
      return res.json({
        success: true,
        translatedText: (interaction.output_text || text).trim()
      });
    } catch (err: unknown) {
      return res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Translation failed.'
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

  // Vite middleware for development; static SPA build for production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Scheme 2U Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
