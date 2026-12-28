import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Search,
  Globe,
  FileText,
  Upload,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  ExternalLink,
  Clock,
  ArrowRight,
  RotateCcw,
  AlertOctagon,
  Link2,
  RefreshCw,
  Edit3,
  Image as ImageIcon,
  Tag
} from 'lucide-react';
import type { CategoryType } from '../types';
import type { CmsPost } from '../types/cms';
import { slugify } from '../types/cms';
import { RichMarkdownArticle } from '../utils/markdownRenderer';
import {
  checkAiEngineHealth,
  extractOfficialSourceWithoutAi,
  researchAndGenerateDraft,
  generateDraftFromUrls,
  generateDraftFromPdfFile,
  generateArticlePart,
  PRIORITY_OFFICIAL_DOMAINS_LIST,
  type AiEngineHealth,
  type AiGeneratedDraft,
  type ArticlePartMode,
  type ResearchSummaryPayload
} from '../services/aiCmsService';
import {
  getTopicBlueprint,
  analyzeArticleQuality,
  mergeArticleParts,
  mergeUniqueFaqs
} from '../utils/articleQuality';
import {
  createCmsPost,
  getSafeFirestoreErrorMessage,
  runDraftPermissionDiagnosis
} from '../services/firestoreService';
import { auth } from '../firebase';

interface AiPostGeneratorProps {
  onDraftCreated: (post: CmsPost) => void;
  onCreateManualPost?: () => void;
  onCancel?: () => void;
}

type GeneratorMode = 'topic' | 'manual';

const GENERATOR_CATEGORIES: { value: CategoryType; label: string; labelHi: string }[] = [
  { value: 'jobs', label: 'Government Jobs', labelHi: 'सरकारी नौकरी' },
  { value: 'schemes', label: 'Government Schemes', labelHi: 'सरकारी योजना' },
  { value: 'scholarships', label: 'Scholarship', labelHi: 'छात्रवृत्ति' },
  { value: 'admit-card', label: 'Admit Card', labelHi: 'एडमिट कार्ड' },
  { value: 'results', label: 'Results', labelHi: 'रिजल्ट' },
  { value: 'admission', label: 'Admission', labelHi: 'एडमिशन' },
  { value: 'services', label: 'Online Services', labelHi: 'ऑनलाइन सेवाएं' },
  { value: 'education', label: 'Educational Updates', labelHi: 'शिक्षा अपडेट' },
  { value: 'bihar', label: 'Other Government Updates', labelHi: 'अन्य सरकारी अपडेट' }
];

function formatCheckedAt(iso?: string): string {
  if (!iso) return 'Just now';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
}

export const AiPostGenerator: React.FC<AiPostGeneratorProps> = ({
  onDraftCreated,
  onCreateManualPost,
  onCancel
}) => {
  const [mode, setMode] = useState<GeneratorMode>('topic');

  // Real server health check (never assumes Gemini is configured)
  const [aiHealth, setAiHealth] = useState<AiEngineHealth | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(true);

  const loadHealth = useCallback(async () => {
    setCheckingHealth(true);
    const status = await checkAiEngineHealth();
    setAiHealth(status);
    setCheckingHealth(false);
  }, []);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  // Topic research state (Free-First Google Search Grounding)
  const [topic, setTopic] = useState('');
  const [statePriority, setStatePriority] = useState<'Bihar First' | 'All India'>('Bihar First');

  // Manual URL / PDF fallback state (works with OR without AI)
  const [officialWebsiteUrl, setOfficialWebsiteUrl] = useState('');
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfFile, setPdfFile] = useState<File | null>(null);

  // Shared controls
  const [category, setCategory] = useState<CategoryType>('jobs');
  const [extraNotes, setExtraNotes] = useState('');

  // Status & review state
  const [isRunning, setIsRunning] = useState(false);
  const [isExtractingManual, setIsExtractingManual] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [stepLabel, setStepLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [suggestManualFallback, setSuggestManualFallback] = useState(false);
  const [discoveredPdfs, setDiscoveredPdfs] = useState<string[]>([]);
  const [insufficientMsg, setInsufficientMsg] = useState<string | null>(null);

  // Research Summary review stage (never auto-published!)
  const [pendingDraft, setPendingDraft] = useState<AiGeneratedDraft | null>(null);
  const [researchSummary, setResearchSummary] = useState<ResearchSummaryPayload | null>(null);
  const [pendingSourceUrl, setPendingSourceUrl] = useState('');
  const [pendingPdfUrl, setPendingPdfUrl] = useState('');
  const [partBusyMode, setPartBusyMode] = useState<ArticlePartMode | null>(null);
  const [partStatusMsg, setPartStatusMsg] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    setErrorMsg(null);
    setErrorCode(null);
    if (f) {
      if (f.type !== 'application/pdf') {
        setErrorMsg('Please select a valid PDF file (.pdf).');
        e.target.value = '';
        return;
      }
      if (f.size > 10 * 1024 * 1024) {
        setErrorMsg('PDF file must be 10 MB or smaller.');
        e.target.value = '';
        return;
      }
    }
    setPdfFile(f);
  };

  const buildAndSaveDraft = async (
    d: AiGeneratedDraft,
    meta: { sourceUrl: string; pdfUrl: string; checkedAt: string; summaryNote?: string }
  ) => {
    if (!auth.currentUser) {
      throw new Error('Master Admin sign-in required.');
    }
    const finalSlug = slugify(d.slug || d.titleEn || d.titleHi || `draft-${Date.now()}`);
    const derivedTags =
      Array.isArray(d.tags) && d.tags.length > 0
        ? d.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 15)
        : (d.focusKeywords || '')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 15);

    const extraWarnings: string[] = [];
    if (meta.summaryNote) extraWarnings.push(meta.summaryNote);
    if (d.featuredImageSuggestion?.trim()) {
      extraWarnings.push(`Featured Image Suggestion: ${d.featuredImageSuggestion.trim()}`);
    }

    const draftPayload: Partial<CmsPost> = {
      slug: finalSlug,
      titleEn: d.titleEn || d.titleHi || 'Untitled Draft',
      titleHi: d.titleHi || '',
      shortSummaryEn: d.shortSummaryEn || '',
      shortSummaryHi: d.shortSummaryHi || '',
      fullContentEn: d.fullContentEn || '',
      fullContentHi: d.fullContentHi || '',
      category,
      stateScope: d.stateScope || (statePriority === 'All India' ? 'All India' : 'Bihar'),
      year: new Date().getFullYear(),
      organizationEn: d.organizationEn || '',
      organizationHi: d.organizationHi || '',
      advertisementNumber: d.advertisementNumber || '',
      totalVacancies: d.totalVacancies || '',
      salaryPayScale: d.salaryPayScale || '',
      applicationStartDate: d.applicationStartDate || '',
      applicationLastDate: d.applicationLastDate || '',
      examDate: d.examDate || '',
      admitCardDate: d.admitCardDate || '',
      resultDate: d.resultDate || '',
      eligibility: d.eligibility || '',
      ageLimit: d.ageLimit || '',
      applicationFee: d.applicationFee || '',
      requiredDocuments: d.requiredDocuments || '',
      selectionProcess: d.selectionProcess || '',
      howToApply: d.howToApply || '',
      importantInstructions: d.importantInstructions || '',
      officialApplicationUrl: d.officialApplicationUrl || '',
      officialWebsiteUrl: d.officialWebsiteUrl || meta.sourceUrl,
      officialPdfUrl: d.officialPdfUrl || meta.pdfUrl,
      officialSourceName: d.officialSourceName || d.organizationEn || 'Official Government Source',
      officialSourceUrl: meta.sourceUrl || meta.pdfUrl || d.officialWebsiteUrl || '',
      seoTitle: d.seoTitle || d.titleEn || d.titleHi,
      seoDescription: d.seoDescription || d.shortSummaryEn || d.shortSummaryHi,
      focusKeywords: d.focusKeywords || '',
      imageAltText: d.imageAltText || d.titleEn || d.titleHi,
      tags: derivedTags,
      faqs: d.faqs || [],
      sourceEvidence: d.sourceEvidence || [],
      aiWarnings: [...extraWarnings, ...(d.warnings || [])].slice(0, 20),
      aiGenerated: true,
      // STRICT SAFETY: AI always saves as unverified Draft. Never auto-published!
      verificationStatus: 'unverified',
      publicationStatus: 'draft',
      lastSourceCheckAt: meta.checkedAt
    };

    const savedId = await createCmsPost(draftPayload);
    const createdPost: CmsPost = {
      ...(draftPayload as CmsPost),
      id: savedId,
      createdBy: auth.currentUser?.uid || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    onDraftCreated(createdPost);
  };

  // Manual No-AI Official Source Extractor (keeps system usable even when GEMINI_API_KEY is missing!)
  const handleManualExtractWithoutAi = async () => {
    setErrorMsg(null);
    setErrorCode(null);
    setDiscoveredPdfs([]);

    const cleanWeb = officialWebsiteUrl.trim();
    const cleanPdf = pdfUrl.trim();

    if (!cleanWeb && !cleanPdf && !pdfFile) {
      setErrorMsg('Please enter an Official Website URL, a Notification PDF URL, or upload a PDF file.');
      return;
    }

    setIsExtractingManual(true);
    setStepLabel('Extracting official source text without AI...');
    try {
      const result = await extractOfficialSourceWithoutAi({
        officialWebsiteUrl: cleanWeb,
        pdfUrl: cleanPdf,
        file: pdfFile
      });

      if (!result.success) {
        setErrorMsg(result.error || 'Could not read content from the provided URL or PDF.');
        if (result.discoveredPdfLinks && result.discoveredPdfLinks.length > 0) {
          setDiscoveredPdfs(result.discoveredPdfLinks);
        }
        return;
      }

      const sourceTitle =
        result.website?.title?.trim() ||
        (pdfFile ? pdfFile.name.replace(/\.pdf$/i, '') : '') ||
        'Official Notification Draft';

      const webText = result.website?.textSnippet || '';
      const pdfText = result.pdf?.textSnippet || '';
      const applyLinks = result.website?.applyLinks || [];
      const pdfLinks = result.website?.pdfLinks || [];

      const referenceBlocks: string[] = [];
      if (result.website?.finalUrl) {
        referenceBlocks.push(`## Official Source Reference (Extracted Without AI)\nSource URL: ${result.website.finalUrl}`);
      }
      if (result.website?.description) {
        referenceBlocks.push(`Summary from page: ${result.website.description}`);
      }
      if (pdfLinks.length > 0) {
        referenceBlocks.push(`## Discovered Official PDF Links\n${pdfLinks.slice(0, 6).map((u) => `- ${u}`).join('\n')}`);
      }
      if (applyLinks.length > 0) {
        referenceBlocks.push(`## Discovered Application Links\n${applyLinks.slice(0, 6).map((u) => `- ${u}`).join('\n')}`);
      }
      if (webText) {
        referenceBlocks.push(`## Extracted Official Webpage Text (Review & Rewrite Manually)\n${webText.slice(0, 8000)}`);
      }
      if (pdfText) {
        referenceBlocks.push(`## Extracted Official PDF Text (Pages: ${result.pdf?.pageCount || 'N/A'})\n${pdfText.slice(0, 8000)}`);
      }

      const draftPayload: Partial<CmsPost> = {
        slug: slugify(`${sourceTitle}-${Date.now().toString().slice(-4)}`),
        titleEn: sourceTitle.slice(0, 180),
        titleHi: '',
        shortSummaryEn: (result.website?.description || '').slice(0, 400),
        shortSummaryHi: '',
        fullContentEn: referenceBlocks.join('\n\n').slice(0, 45000),
        fullContentHi:
          '## संक्षिप्त परिचय\nयह ड्राफ्ट बिना AI के आधिकारिक स्रोत से निकाला गया है। कृपया नीचे दिए गए आधिकारिक टेक्स्ट और लिंक की जाँच करके अपना हिंदी लेख पूरा करें।\n\n## महत्वपूर्ण तिथियां\nअभी आधिकारिक पुष्टि उपलब्ध नहीं है।\n\n## पात्रता एवं योग्यता\nअभी आधिकारिक पुष्टि उपलब्ध नहीं है।\n\n## आवश्यक दस्तावेज\nअभी आधिकारिक पुष्टि उपलब्ध नहीं है।',
        category,
        stateScope: statePriority === 'All India' ? 'All India' : 'Bihar',
        year: new Date().getFullYear(),
        officialWebsiteUrl: result.website?.finalUrl || cleanWeb,
        officialPdfUrl: pdfLinks[0] || result.pdf?.finalUrl || cleanPdf,
        officialApplicationUrl: applyLinks[0] || '',
        officialSourceUrl: result.website?.finalUrl || cleanWeb || result.pdf?.finalUrl || cleanPdf,
        officialSourceName: sourceTitle.slice(0, 160),
        aiWarnings: [
          'Manual Extract (No AI used): Rewrite, verify every fact/date/fee against the official notice, and approve before publishing.',
          ...(result.warnings || [])
        ].slice(0, 20),
        sourceEvidence: [
          {
            field: 'Official Source Extract',
            value: (result.website?.title || pdfFile?.name || cleanPdf || cleanWeb).slice(0, 240),
            sourceUrl: result.website?.finalUrl || cleanWeb || cleanPdf,
            supportingText: (result.website?.description || webText || pdfText).slice(0, 400),
            pageReference: result.pdf?.pageCount ? `${result.pdf.pageCount} page(s)` : '',
            extractedAt: result.extractedAt || new Date().toISOString(),
            status: 'needs_review'
          }
        ],
        aiGenerated: false,
        verificationStatus: 'unverified',
        publicationStatus: 'draft',
        lastSourceCheckAt: result.extractedAt || new Date().toISOString()
      };

      if (!auth.currentUser) {
        setErrorMsg('ड्राफ्ट सेव करने के लिए कृपया अपने अधिकृत एडमिन खाते से फिर से लॉगिन करें।');
        return;
      }

      const savedId = await createCmsPost(draftPayload);
      onDraftCreated({
        ...(draftPayload as CmsPost),
        id: savedId,
        createdBy: auth.currentUser?.uid || '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    } catch (err) {
      const msg = getSafeFirestoreErrorMessage(err, 'save-draft');
      const raw = err instanceof Error ? err.message.toLowerCase() : '';
      if (raw.includes('permission')) {
        const diag = await runDraftPermissionDiagnosis({
          slug: slugify(`${officialWebsiteUrl || pdfFile?.name || 'manual-draft'}`),
          titleEn: (pdfFile ? pdfFile.name.replace(/\.pdf$/i, '') : 'Official Notification Draft').slice(0, 180),
          category,
          stateScope: statePriority === 'All India' ? 'All India' : 'Bihar',
          year: new Date().getFullYear(),
          officialWebsiteUrl: officialWebsiteUrl.trim(),
          officialPdfUrl: pdfUrl.trim(),
          officialSourceUrl: officialWebsiteUrl.trim() || pdfUrl.trim(),
          aiGenerated: false,
          verificationStatus: 'unverified',
          publicationStatus: 'draft'
        });
        setErrorMsg(diag.messageHi);
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setIsExtractingManual(false);
      setStepLabel('');
    }
  };

  const handleResearchTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setErrorCode(null);
    setInsufficientMsg(null);
    setSuggestManualFallback(false);
    setPendingDraft(null);
    setResearchSummary(null);

    const cleanTopic = topic.trim();
    if (!cleanTopic) {
      setErrorMsg('Please enter a government scheme, job, exam, admit card, result, or scholarship topic.');
      return;
    }

    setIsRunning(true);
    try {
      setStepLabel(
        aiHealth?.googleSearchGroundingEnabled
          ? 'Researching official government websites with Google Search...'
          : 'Free Tier मोड में हिंदी ड्राफ्ट तैयार हो रहा है...'
      );
      const response = await researchAndGenerateDraft({
        topic: cleanTopic,
        category,
        statePriority,
        extraNotes
      });

      if (!response.success || !response.draft || !response.researchSummary) {
        setErrorCode(response.errorCode || null);
        setErrorMsg(
          response.error ||
            'Could not complete official source research. You can switch to Manual Official URL / PDF upload.'
        );
        setSuggestManualFallback(
          Boolean(
            response.needsManualSource ||
              response.groundingUnsupported ||
              response.quotaExhausted ||
              response.errorCode === 'MISSING_API_KEY' ||
              response.errorCode === 'INVALID_API_KEY' ||
              response.errorCode === 'QUOTA_EXCEEDED' ||
              response.errorCode === 'NETWORK_ERROR' ||
              response.errorCode === 'SERVER_ERROR'
          )
        );
        if (response.errorCode === 'MISSING_API_KEY') {
          loadHealth();
        }
        return;
      }

      if (response.draft.insufficientSource) {
        setInsufficientMsg(
          response.draft.insufficientReason ||
            'Limited official information was found for this topic. Please review the summary below or upload the official Notification PDF manually.'
        );
      }

      setPendingSourceUrl(
        response.researchSummary.officialCitations[0]?.url ||
          response.researchSummary.otherCitations[0]?.url ||
          response.draft.officialWebsiteUrl ||
          ''
      );
      setPendingPdfUrl(response.draft.officialPdfUrl || '');
      setPendingDraft(response.draft);
      setResearchSummary(response.researchSummary);
    } catch (err) {
      setErrorCode('NETWORK_ERROR');
      setErrorMsg(err instanceof Error ? err.message : 'Unexpected error while researching official sources.');
      setSuggestManualFallback(true);
    } finally {
      setIsRunning(false);
      setStepLabel('');
    }
  };

  const handleGenerateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setErrorCode(null);
    setInsufficientMsg(null);
    setSuggestManualFallback(false);
    setDiscoveredPdfs([]);
    setPendingDraft(null);
    setResearchSummary(null);

    const cleanWeb = officialWebsiteUrl.trim();
    const cleanPdf = pdfUrl.trim();

    if (!cleanWeb && !cleanPdf && !pdfFile) {
      setErrorMsg('Please enter an Official Website URL, a Notification PDF URL, or upload a PDF file.');
      return;
    }

    setIsRunning(true);
    try {
      setStepLabel(
        pdfFile
          ? 'Reading uploaded Notification PDF with Gemini AI...'
          : 'Fetching official website and generating Hindi draft...'
      );

      const response = pdfFile
        ? await generateDraftFromPdfFile({
            file: pdfFile,
            officialWebsiteUrl: cleanWeb,
            category,
            extraNotes
          })
        : await generateDraftFromUrls({
            officialWebsiteUrl: cleanWeb,
            pdfUrl: cleanPdf,
            category,
            extraNotes
          });

      if (!response.success || !response.draft) {
        setErrorCode(response.errorCode || null);
        setErrorMsg(
          response.error ||
            'Could not read information from the supplied source. You can still use "Extract Source (No AI)" below.'
        );
        if (response.discoveredPdfLinks && response.discoveredPdfLinks.length > 0) {
          setDiscoveredPdfs(response.discoveredPdfLinks);
        }
        if (response.errorCode === 'MISSING_API_KEY') {
          loadHealth();
        }
        return;
      }

      const d = response.draft;
      if (d.insufficientSource) {
        setInsufficientMsg(
          d.insufficientReason ||
            'The fetched source did not contain enough notification details. A draft has still been prepared with warnings so you can verify manually.'
        );
      }

      // Show Review Summary before saving Draft (so official source evidence & AI output are clearly separated)
      const nowIso = response.sourceMeta?.extractedAt || new Date().toISOString();
      const sourceUrl = response.sourceMeta?.websiteUrl || cleanWeb || d.officialWebsiteUrl || '';
      const resolvedPdf = response.sourceMeta?.pdfUrl || cleanPdf || d.officialPdfUrl || '';

      const officialCitations = [sourceUrl, resolvedPdf]
        .filter((u): u is string => Boolean(u && /^https?:\/\//i.test(u)))
        .map((u) => {
          let host = u;
          try {
            host = new URL(u).hostname.replace(/^www\./, '');
          } catch {
            // keep raw
          }
          const isOfficial =
            host.endsWith('.gov.in') ||
            host.endsWith('.nic.in') ||
            host.endsWith('.ac.in') ||
            host.endsWith('.edu.in');
          return {
            url: u,
            title: response.sourceMeta?.websiteTitle || host,
            hostname: host,
            isOfficialDomain: isOfficial,
            isPriorityDomain: false
          };
        });

      const summary: ResearchSummaryPayload = {
        checkedAt: nowIso,
        model: aiHealth?.model || 'gemini-helium',
        groundingUsed: false,
        citationsCount: officialCitations.length,
        officialCitations: officialCitations.filter((c) => c.isOfficialDomain),
        otherCitations: officialCitations.filter((c) => !c.isOfficialDomain),
        priorityDomainsMatched: [],
        verifiedFacts: (d.sourceEvidence || [])
          .filter((ev) => ev.status !== 'missing')
          .map((ev) => ({
            field: ev.field,
            value: ev.value,
            sourceUrl: ev.sourceUrl,
            pageReference: ev.pageReference || undefined,
            supportingText: ev.supportingText,
            isOfficialSource: Boolean(
              ev.sourceUrl && /\.(gov|nic|ac|edu)\.in/i.test(ev.sourceUrl)
            ),
            status:
              ev.status === 'conflict'
                ? 'conflict'
                : ev.sourceUrl
                ? 'cited_needs_review'
                : 'unverified'
          })),
        unverifiedItems: (d.sourceEvidence || [])
          .filter((ev) => ev.status === 'missing')
          .map((ev) => `${ev.field}: अभी आधिकारिक पुष्टि उपलब्ध नहीं है।`),
        conflicts: (d.sourceEvidence || [])
          .filter((ev) => ev.status === 'conflict')
          .map((ev) => ({
            field: ev.field,
            summary: ev.value,
            sources: ev.sourceUrl ? [ev.sourceUrl] : []
          }))
      };

      setPendingSourceUrl(sourceUrl || resolvedPdf);
      setPendingPdfUrl(resolvedPdf);
      setPendingDraft(d);
      setResearchSummary(summary);
    } catch (err) {
      setErrorCode('NETWORK_ERROR');
      setErrorMsg(err instanceof Error ? err.message : 'Unexpected error while generating draft.');
    } finally {
      setIsRunning(false);
      setStepLabel('');
    }
  };

  const handleApproveSaveDraft = async () => {
    if (!pendingDraft || !researchSummary) return;
    setErrorMsg(null);
    setIsSavingDraft(true);
    try {
      await buildAndSaveDraft(pendingDraft, {
        sourceUrl: pendingSourceUrl,
        pdfUrl: pendingPdfUrl,
        checkedAt: researchSummary.checkedAt,
        summaryNote:
          researchSummary.conflicts.length > 0
            ? `Source review found ${researchSummary.conflicts.length} conflict(s). Verify before publishing.`
            : undefined
      });
    } catch (err) {
      const msg = getSafeFirestoreErrorMessage(err, 'save-draft');
      const raw = err instanceof Error ? err.message.toLowerCase() : '';
      if (raw.includes('permission')) {
        const diag = await runDraftPermissionDiagnosis({
          slug: slugify(pendingDraft.slug || pendingDraft.titleEn || pendingDraft.titleHi || `draft-${Date.now()}`),
          titleEn: pendingDraft.titleEn || pendingDraft.titleHi || 'Untitled Draft',
          titleHi: pendingDraft.titleHi || '',
          shortSummaryEn: pendingDraft.shortSummaryEn || '',
          shortSummaryHi: pendingDraft.shortSummaryHi || '',
          fullContentEn: pendingDraft.fullContentEn || '',
          fullContentHi: pendingDraft.fullContentHi || '',
          category,
          stateScope: pendingDraft.stateScope || (statePriority === 'All India' ? 'All India' : 'Bihar'),
          year: new Date().getFullYear(),
          organizationEn: pendingDraft.organizationEn || '',
          organizationHi: pendingDraft.organizationHi || '',
          advertisementNumber: pendingDraft.advertisementNumber || '',
          totalVacancies: pendingDraft.totalVacancies || '',
          salaryPayScale: pendingDraft.salaryPayScale || '',
          applicationStartDate: pendingDraft.applicationStartDate || '',
          applicationLastDate: pendingDraft.applicationLastDate || '',
          examDate: pendingDraft.examDate || '',
          admitCardDate: pendingDraft.admitCardDate || '',
          resultDate: pendingDraft.resultDate || '',
          eligibility: pendingDraft.eligibility || '',
          ageLimit: pendingDraft.ageLimit || '',
          applicationFee: pendingDraft.applicationFee || '',
          requiredDocuments: pendingDraft.requiredDocuments || '',
          selectionProcess: pendingDraft.selectionProcess || '',
          howToApply: pendingDraft.howToApply || '',
          importantInstructions: pendingDraft.importantInstructions || '',
          officialWebsiteUrl: pendingDraft.officialWebsiteUrl || pendingSourceUrl,
          officialPdfUrl: pendingDraft.officialPdfUrl || pendingPdfUrl,
          officialApplicationUrl: pendingDraft.officialApplicationUrl || '',
          officialSourceName: pendingDraft.officialSourceName || pendingDraft.organizationEn || 'Official Government Source',
          officialSourceUrl: pendingSourceUrl || pendingPdfUrl || pendingDraft.officialWebsiteUrl || '',
          seoTitle: pendingDraft.seoTitle || pendingDraft.titleEn || pendingDraft.titleHi,
          seoDescription: pendingDraft.seoDescription || pendingDraft.shortSummaryEn || pendingDraft.shortSummaryHi,
          focusKeywords: pendingDraft.focusKeywords || '',
          imageAltText: pendingDraft.imageAltText || pendingDraft.titleEn || pendingDraft.titleHi,
          tags: Array.isArray(pendingDraft.tags) ? pendingDraft.tags : [],
          faqs: pendingDraft.faqs || [],
          sourceEvidence: pendingDraft.sourceEvidence || [],
          aiWarnings: pendingDraft.aiWarnings || [],
          aiGenerated: true,
          verificationStatus: 'unverified',
          publicationStatus: 'draft',
          lastSourceCheckAt: researchSummary.checkedAt
        });
        setErrorMsg(diag.messageHi);
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setIsSavingDraft(false);
    }
  };

  const resetResearchReview = () => {
    setPendingDraft(null);
    setResearchSummary(null);
    setPendingSourceUrl('');
    setPendingPdfUrl('');
    setInsufficientMsg(null);
    setErrorMsg(null);
    setErrorCode(null);
    setPartStatusMsg(null);
    setPartBusyMode(null);
  };

  const selectedBlueprint = getTopicBlueprint(category);
  const pendingQuality = pendingDraft
    ? analyzeArticleQuality({
        ...pendingDraft,
        category,
        officialSourceUrl: pendingSourceUrl || pendingDraft.officialWebsiteUrl || '',
        officialWebsiteUrl: pendingDraft.officialWebsiteUrl || pendingSourceUrl || '',
        officialPdfUrl: pendingDraft.officialPdfUrl || pendingPdfUrl || '',
        verificationStatus: 'unverified',
        publicationStatus: 'draft'
      })
    : null;

  const handleGenerateContinuation = async (partMode: ArticlePartMode) => {
    if (!pendingDraft) return;
    setErrorMsg(null);
    setPartStatusMsg(null);
    setPartBusyMode(partMode);
    try {
      const sourceCtx = (pendingDraft.sourceEvidence || [])
        .map((e) => `${e.field}: ${e.value} (${e.supportingText || ''})`)
        .join('\n');
      const missingNames = pendingQuality
        ? pendingQuality.missingSections.map((s) => `${s.headingHi} (${s.headingEn})`)
        : [];
      const resp = await generateArticlePart({
        topic: pendingDraft.titleHi || pendingDraft.titleEn || topic,
        category,
        mode: partMode,
        stateScope: pendingDraft.stateScope || 'Bihar',
        existingContentHi: pendingDraft.fullContentHi || '',
        missingSections: partMode === 'expand_missing' ? missingNames : undefined,
        sourceContext: sourceCtx,
        extraNotes
      });
      if (!resp.success || !resp.result) {
        setErrorMsg(
          resp.error || 'Could not generate next part. Existing draft content was preserved safely.'
        );
        return;
      }
      const mergeRes = mergeArticleParts(
        pendingDraft.fullContentHi || '',
        resp.result.sectionContentHi || ''
      );
      const nextFaqs = mergeUniqueFaqs(
        pendingDraft.faqs || [],
        resp.result.additionalFaqs || [],
        12
      );
      const addedFaqCount = nextFaqs.length - (pendingDraft.faqs || []).length;
      setPendingDraft({
        ...pendingDraft,
        fullContentHi: mergeRes.merged,
        faqs: nextFaqs,
        warnings: Array.from(
          new Set([...(pendingDraft.warnings || []), ...(resp.result.warnings || [])])
        ).slice(0, 20)
      });
      setPartStatusMsg(
        `Safely merged ${mergeRes.addedSectionsCount} new section(s)` +
          (mergeRes.skippedDuplicateCount > 0 ? ` (${mergeRes.skippedDuplicateCount} duplicate skipped)` : '') +
          (addedFaqCount > 0 ? ` and ${addedFaqCount} new FAQ(s)` : '') +
          '. Already generated content was preserved intact.'
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `${err.message} (Existing draft content was NOT modified.)`
          : 'Continuation failed. Existing draft content was NOT modified.'
      );
    } finally {
      setPartBusyMode(null);
    }
  };

  const previewTags = pendingDraft
    ? Array.isArray(pendingDraft.tags) && pendingDraft.tags.length > 0
      ? pendingDraft.tags
      : (pendingDraft.focusKeywords || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-[#0B235B]" />
            <span>AI Post Generator</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Free-first government source research & Hindi draft writer. Review verified facts before saving — nothing is ever published automatically.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onCreateManualPost && (
            <button
              type="button"
              onClick={onCreateManualPost}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-[#0B235B] hover:bg-blue-50 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Write Manually</span>
            </button>
          )}
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Back
            </button>
          )}
        </div>
      </div>

      {/* Real Server GEMINI_API_KEY Configuration Notice (no fake status!) */}
      {!checkingHealth && aiHealth && !aiHealth.aiEngineAvailable && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-xs sm:text-sm text-amber-950 space-y-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-start gap-2 font-bold">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>
                Gemini AI is not configured yet on the server (<code>GEMINI_API_KEY</code> is missing).
              </span>
            </div>
            <button
              type="button"
              onClick={loadHealth}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-[11px] font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Re-check</span>
            </button>
          </div>
          <p className="text-xs text-amber-900 pl-6 leading-relaxed">
            AI generation requires adding your free Gemini API key in <strong>Settings → Secrets</strong> as <code>GEMINI_API_KEY</code> and restarting the server. Never paste your API key into frontend code or forms.
          </p>
          <div className="flex flex-wrap items-center gap-2 pl-6">
            <button
              type="button"
              onClick={() => {
                setMode('manual');
                setErrorMsg(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B235B] text-white text-xs font-bold hover:bg-blue-800 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Use Official URL / PDF (No AI Mode)</span>
            </button>
            {onCreateManualPost && (
              <button
                type="button"
                onClick={onCreateManualPost}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Open Blank Manual Editor</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Mode Switcher: Topic Research (Free-First) vs Manual Official URL / PDF Fallback */}
      <div className="inline-flex flex-wrap p-1 rounded-xl bg-slate-100 border border-slate-200 gap-1">
        <button
          type="button"
          onClick={() => {
            setMode('topic');
            setErrorMsg(null);
            setErrorCode(null);
            setSuggestManualFallback(false);
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            mode === 'topic'
              ? 'bg-[#0B235B] text-white shadow-xs'
              : 'text-slate-700 hover:bg-white'
          }`}
        >
          <Search className="w-3.5 h-3.5" />
          <span>Topic Research (Free Search)</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('manual');
            setErrorMsg(null);
            setErrorCode(null);
            setSuggestManualFallback(false);
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            mode === 'manual'
              ? 'bg-[#0B235B] text-white shadow-xs'
              : 'text-slate-700 hover:bg-white'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Official URL / PDF Upload</span>
        </button>
      </div>

      {/* Free Tier Grounding Notice (honest status when key is active but Google Search Grounding is disabled) */}
      {!checkingHealth && aiHealth?.aiEngineAvailable && !aiHealth.googleSearchGroundingEnabled && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <p>
            <strong>Free Tier मोड सक्रिय (No Billing):</strong> सामान्य Gemini हिंदी ड्राफ्ट (<code>gemini-helium</code>) चालू है, लेकिन लाइव <strong>Google Search Grounding</strong> बंद रखा गया है (क्योंकि Free Tier पर इससे HTTP 429 मिलता है)। सटीक तारीख, शुल्क, पात्रता और आधिकारिक लिंक के लिए <strong>Official URL / PDF Upload</strong> टैब का उपयोग करें।
          </p>
        </div>
      )}

      {/* Safety reminder banner */}
      <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-[#0B235B]">
        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-blue-700" />
        <p>
          <strong>Strict Editorial Rule:</strong> Uses server-side <code>GEMINI_API_KEY</code> with Free-Tier <code>gemini-helium</code> only (never exposed in browser, never auto-switches to paid models). Unavailable facts display <strong>&ldquo;अभी आधिकारिक पुष्टि उपलब्ध नहीं है।&rdquo;</strong> and drafts always require manual Admin approval before publishing.
        </p>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 space-y-2.5">
          <div className="flex items-start gap-2 font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <span>{errorMsg}</span>
              {errorCode && (
                <span className="ml-2 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-red-100 text-red-900">
                  {errorCode.replace(/_/g, ' ')}
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pl-6">
            {suggestManualFallback && mode === 'topic' && (
              <button
                type="button"
                onClick={() => {
                  setMode('manual');
                  setErrorMsg(null);
                  setErrorCode(null);
                  setSuggestManualFallback(false);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-red-300 text-xs font-bold text-[#0B235B] hover:bg-blue-50 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Switch to Manual Official URL / PDF</span>
              </button>
            )}
            {onCreateManualPost && (
              <button
                type="button"
                onClick={onCreateManualPost}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Open Manual Post Editor</span>
              </button>
            )}
          </div>
          {discoveredPdfs.length > 0 && (
            <div className="pl-6 space-y-1">
              <p className="text-xs font-semibold text-red-900">Discovered PDF links on the page (click to use):</p>
              <div className="flex flex-col gap-1">
                {discoveredPdfs.map((u) => (
                  <div key={u} className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setPdfUrl(u)}
                      className="text-blue-700 underline font-semibold truncate max-w-md cursor-pointer"
                    >
                      Use: {u}
                    </button>
                    <a href={u} target="_blank" rel="noopener noreferrer" className="text-slate-500">
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {insufficientMsg && (
        <div className="flex items-start gap-2 p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{insufficientMsg}</span>
        </div>
      )}

      {/* ---------------- RESEARCH SUMMARY REVIEW PANEL (FOR BOTH TOPIC & URL/PDF AI) ---------------- */}
      {pendingDraft && researchSummary && (
        <div className="bg-white border-2 border-[#0B235B]/20 rounded-2xl p-4 sm:p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-extrabold text-[#0B235B] flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <span>Review Before Saving Draft</span>
              </h2>
              <p className="text-xs text-slate-600 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  Last checked: {formatCheckedAt(researchSummary.checkedAt)}
                </span>
                <span>Model: {researchSummary.model}</span>
                <span>
                  Sources cited: {researchSummary.citationsCount} ({researchSummary.officialCitations.length} official)
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={resetResearchReview}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Start Over</span>
            </button>
          </div>

          {researchSummary.freeTierNote && (
            <div className="flex items-start gap-2 p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>{researchSummary.freeTierNote}</span>
            </div>
          )}

          {researchSummary.rawResearchNote && !researchSummary.freeTierNote && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{researchSummary.rawResearchNote}</span>
            </div>
          )}

          {/* Conflicts Highlighted */}
          {researchSummary.conflicts.length > 0 && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 space-y-2">
              <h3 className="text-xs sm:text-sm font-extrabold text-red-900 flex items-center gap-2">
                <AlertOctagon className="w-4 h-4 shrink-0" />
                <span>Conflicting Information Detected ({researchSummary.conflicts.length})</span>
              </h3>
              <ul className="space-y-2 text-xs text-red-800">
                {researchSummary.conflicts.map((c, idx) => (
                  <li key={`${c.field}-${idx}`} className="p-2.5 rounded-lg bg-white border border-red-200">
                    <div className="font-bold text-red-900">{c.field}</div>
                    <p className="mt-0.5">{c.summary}</p>
                    {c.sources.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-1.5">
                        {c.sources.map((src) => (
                          <a
                            key={src}
                            href={src}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-blue-700 underline text-[11px] font-semibold"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Source</span>
                          </a>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Official Source Data vs AI Content Separation */}
          <div className="space-y-2">
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
              Official Source Evidence ({researchSummary.verifiedFacts.length})
              <span className="ml-2 text-[11px] font-medium text-slate-500">
                (Distinct from AI-written draft — confirm before publishing)
              </span>
            </h3>
            {researchSummary.verifiedFacts.length === 0 ? (
              <p className="text-xs text-slate-500 p-3 rounded-xl bg-slate-50 border border-slate-200">
                अभी आधिकारिक पुष्टि उपलब्ध नहीं है।
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
                {researchSummary.verifiedFacts.map((fact, idx) => (
                  <div
                    key={`${fact.field}-${idx}`}
                    className={`p-3 rounded-xl border text-xs space-y-1 ${
                      fact.status === 'conflict'
                        ? 'bg-red-50 border-red-200'
                        : fact.isOfficialSource
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{fact.field}</span>
                      <span
                        className={`text-[10px] font-bold ${
                          fact.status === 'conflict'
                            ? 'text-red-700'
                            : fact.isOfficialSource
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {fact.status === 'conflict'
                          ? 'Conflict'
                          : fact.isOfficialSource
                          ? 'Official Source'
                          : 'Needs Official Check'}
                      </span>
                    </div>
                    <p className="text-slate-700">{fact.value}</p>
                    {fact.pageReference && (
                      <p className="text-[11px] font-semibold text-slate-600">
                        Document Ref: {fact.pageReference}
                      </p>
                    )}
                    {fact.sourceUrl && (
                      <a
                        href={fact.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline break-all"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="truncate max-w-[260px]">{fact.sourceUrl}</span>
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Unverified / Unavailable Info */}
          {researchSummary.unverifiedItems.length > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
              <h3 className="text-xs font-extrabold text-amber-900">
                Unverified / Unavailable Information ({researchSummary.unverifiedItems.length})
              </h3>
              <ul className="list-disc pl-5 space-y-0.5 text-xs text-amber-900">
                {researchSummary.unverifiedItems.map((item, idx) => (
                  <li key={`${idx}-${item.slice(0, 20)}`}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Official Source Links & Other Citations */}
          <div className="space-y-2">
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <Link2 className="w-4 h-4 text-[#0B235B]" />
              <span>Official Source Links & References</span>
            </h3>
            {researchSummary.officialCitations.length === 0 &&
            researchSummary.otherCitations.length === 0 ? (
              <p className="text-xs text-slate-500 p-3 rounded-xl bg-slate-50 border border-slate-200">
                No direct web citations were returned. Verify directly against the official notice before publishing.
              </p>
            ) : (
              <div className="space-y-2">
                {researchSummary.officialCitations.map((c) => (
                  <a
                    key={c.url}
                    href={c.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/70 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-emerald-900 truncate">
                        {c.isPriorityDomain ? '★ Priority Official · ' : 'Official Govt · '}
                        {c.title}
                      </div>
                      <div className="text-[11px] text-emerald-800 truncate">{c.url}</div>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0 text-emerald-700 mt-0.5" />
                  </a>
                ))}
                {researchSummary.otherCitations.slice(0, 8).map((c) => (
                  <a
                    key={c.url}
                    href={c.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-800 truncate">
                        Reference · {c.title}
                      </div>
                      <div className="text-[11px] text-slate-600 truncate">{c.url}</div>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-500 mt-0.5" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Long-Form Quality Metrics & Safe Multi-Part Continuation Controls */}
          {pendingQuality && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs sm:text-sm font-extrabold text-[#0B235B]">
                    Article Length, Sections &amp; Quality Audit ({pendingQuality.profileLabelHi})
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    Target: {pendingQuality.targetMinWords.toLocaleString('en-IN')}–{pendingQuality.targetMaxWords.toLocaleString('en-IN')} words (no filler/repetition)
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-extrabold ${
                    pendingQuality.lengthStatus === 'comprehensive' || pendingQuality.lengthStatus === 'good'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : pendingQuality.lengthStatus === 'partial'
                      ? 'bg-amber-50 text-amber-900 border-amber-200'
                      : 'bg-rose-50 text-rose-800 border-rose-200'
                  }`}
                >
                  {pendingQuality.lengthLabelHi}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <span className="block text-[10px] font-bold text-slate-500 uppercase">Word Count</span>
                  <span className="text-base font-extrabold text-slate-900 tabular-nums">
                    {pendingQuality.wordCount.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <span className="block text-[10px] font-bold text-slate-500 uppercase">Characters</span>
                  <span className="text-base font-extrabold text-slate-900 tabular-nums">
                    {pendingQuality.charCount.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <span className="block text-[10px] font-bold text-slate-500 uppercase">Reading Time</span>
                  <span className="text-base font-extrabold text-slate-900 tabular-nums">
                    {pendingQuality.readingMinutes} min
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <span className="block text-[10px] font-bold text-slate-500 uppercase">SEO Score / FAQs</span>
                  <span className="text-base font-extrabold text-slate-900 tabular-nums">
                    {pendingQuality.seoStatus.score}% · {pendingQuality.faqCount}
                  </span>
                </div>
              </div>

              {pendingQuality.missingSections.length > 0 && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950">
                  <strong>Missing Sections ({pendingQuality.missingSections.length}):</strong>{' '}
                  {pendingQuality.missingSections.map((s) => s.headingHi).join(' · ')}
                </div>
              )}

              {partStatusMsg && (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
                  {partStatusMsg}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[11px] font-bold text-slate-700">
                  Multi-Part Safe Append (never overwrites existing content):
                </span>
                {pendingQuality.missingSections.length > 0 && (
                  <button
                    type="button"
                    disabled={partBusyMode !== null}
                    onClick={() => handleGenerateContinuation('expand_missing')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B235B] hover:bg-blue-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {partBusyMode === 'expand_missing' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-yellow-300" />}
                    <span>Complete Missing Sections</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={partBusyMode !== null}
                  onClick={() => handleGenerateContinuation('part2')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-blue-50 border border-slate-300 text-xs font-bold text-slate-800 cursor-pointer disabled:opacity-60"
                >
                  {partBusyMode === 'part2' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>+ Generate Part 2 (Docs &amp; Steps)</span>
                </button>
                <button
                  type="button"
                  disabled={partBusyMode !== null}
                  onClick={() => handleGenerateContinuation('part3')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-blue-50 border border-slate-300 text-xs font-bold text-slate-800 cursor-pointer disabled:opacity-60"
                >
                  {partBusyMode === 'part3' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>+ Generate Part 3 (Status, FAQs &amp; Safety)</span>
                </button>
              </div>
            </div>
          )}

          {/* Generated AI Draft Content Preview (clearly labeled as AI-Generated) */}
          <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-[#0B235B] uppercase tracking-wide">
                AI-Generated Hindi Draft (Not Yet Published)
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                Unverified Draft
              </span>
            </div>
            <h4 className="text-base font-extrabold text-slate-900">
              {pendingDraft.titleHi || pendingDraft.titleEn}
            </h4>
            {pendingDraft.shortSummaryHi && (
              <div className="text-xs text-slate-700 leading-relaxed">
                <RichMarkdownArticle content={pendingDraft.shortSummaryHi} />
              </div>
            )}
            {pendingDraft.fullContentHi && (
              <div className="max-h-[420px] overflow-y-auto p-4 rounded-lg bg-white border border-blue-100 text-sm text-slate-800 leading-relaxed">
                <RichMarkdownArticle content={pendingDraft.fullContentHi} />
              </div>
            )}
            {Array.isArray(pendingDraft.faqs) && pendingDraft.faqs.length > 0 && (
              <div className="p-3 rounded-lg bg-white border border-blue-100 space-y-2">
                <p className="text-xs font-extrabold text-[#0B235B]">
                  Generated FAQs ({pendingDraft.faqs.length})
                </p>
                <div className="space-y-1.5 text-xs text-slate-700">
                  {pendingDraft.faqs.map((faq, idx) => (
                    <div key={idx} className="border-t border-slate-100 pt-1.5 first:border-t-0 first:pt-0">
                      <p className="font-bold text-slate-900">Q{idx + 1}. {faq.q}</p>
                      <p className="text-slate-600">{faq.a}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px] text-slate-700">
              <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                <strong className="text-slate-900">SEO Description:</strong>{' '}
                {pendingDraft.seoDescription || '—'}
              </div>
              <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                <strong className="text-slate-900">Keywords:</strong>{' '}
                {pendingDraft.focusKeywords || '—'}
              </div>
              <div className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-start gap-1.5">
                <Tag className="w-3.5 h-3.5 shrink-0 text-[#0B235B] mt-0.5" />
                <div>
                  <strong className="text-slate-900">Tags:</strong>{' '}
                  {previewTags.length > 0 ? previewTags.join(', ') : '—'}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-start gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 shrink-0 text-[#0B235B] mt-0.5" />
                <div>
                  <strong className="text-slate-900">Featured Image Suggestion:</strong>{' '}
                  {pendingDraft.featuredImageSuggestion || pendingDraft.imageAltText || '—'}
                </div>
              </div>
            </div>
          </div>

          {/* Explicit Human Approval Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => {
                resetResearchReview();
                setMode('manual');
              }}
              className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Switch to Manual URL / PDF
            </button>
            <button
              type="button"
              disabled={isSavingDraft}
              onClick={handleApproveSaveDraft}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white text-sm font-extrabold shadow-sm cursor-pointer disabled:opacity-60 w-full sm:w-auto"
            >
              {isSavingDraft ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-yellow-300" />
                  <span>Saving Draft...</span>
                </>
              ) : (
                <>
                  <span>Save as Draft & Open Editor</span>
                  <ArrowRight className="w-4 h-4 text-yellow-300" />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ---------------- MODE 1: TOPIC RESEARCH FORM ---------------- */}
      {mode === 'topic' && !pendingDraft && (
        <form
          onSubmit={handleResearchTopic}
          className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-xs space-y-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label htmlFor="ai-research-topic" className="block text-xs font-bold text-slate-800 mb-1.5">
                Government Update Topic *
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="ai-research-topic"
                  type="text"
                  maxLength={240}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g., BPSC 71st CCE Notification, Bihar Post Matric Scholarship, PM Kisan Next Installment..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="ai-topic-category" className="block text-xs font-bold text-slate-800 mb-1.5">
                Post Category *
              </label>
              <select
                id="ai-topic-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryType)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm font-medium text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
              >
                {GENERATOR_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label} ({c.labelHi})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ai-state-priority" className="block text-xs font-bold text-slate-800 mb-1.5">
                Search Priority
              </label>
              <select
                id="ai-state-priority"
                value={statePriority}
                onChange={(e) =>
                  setStatePriority(e.target.value === 'All India' ? 'All India' : 'Bihar First')
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm font-medium text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
              >
                <option value="Bihar First">Bihar First, then All India</option>
                <option value="All India">All India (include Bihar relevance)</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="ai-topic-notes" className="block text-xs font-bold text-slate-800 mb-1.5">
              Optional Notes (advt number, exam year, specific focus)
            </label>
            <textarea
              id="ai-topic-notes"
              rows={2}
              value={extraNotes}
              onChange={(e) => setExtraNotes(e.target.value)}
              placeholder="Optional: e.g., focus on 2026 official notification date, fee, and online application steps..."
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#0B235B]">
                Auto-Selected Template: {selectedBlueprint.labelHi}
              </span>
              <span className="px-2 py-0.5 rounded bg-[#0B235B] text-yellow-300 text-[10px] font-extrabold">
                Target: {selectedBlueprint.targetMinWords.toLocaleString('en-IN')}–{selectedBlueprint.targetMaxWords.toLocaleString('en-IN')} words
              </span>
            </div>
            <p className="text-[11px] text-slate-700 leading-relaxed">
              {selectedBlueprint.writingGuidanceHi} After generating Part 1 / draft, you can safely append Part 2, Part 3, or missing sections without losing any text.
            </p>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <p className="text-[11px] font-bold text-slate-700">
              Prioritized Official Government Sources:
            </p>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              {PRIORITY_OFFICIAL_DOMAINS_LIST.join(' · ')}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-semibold text-slate-600 pt-1">
            {[
              '1. Search Official Sites',
              '2. Verify Facts & Conflicts',
              '3. Review Summary',
              '4. Save Draft & Publish'
            ].map((label) => (
              <div key={label} className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-center">
                {label}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="text-xs text-slate-500">
              {isRunning && stepLabel ? (
                <span className="inline-flex items-center gap-2 font-bold text-blue-700">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {stepLabel}
                </span>
              ) : (
                'You will review the Research Summary before saving the Draft.'
              )}
            </div>
            <button
              type="submit"
              disabled={isRunning}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white text-sm font-extrabold shadow-sm cursor-pointer disabled:opacity-60 w-full sm:w-auto"
            >
              {isRunning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-yellow-300" />
                  <span>Researching Sources...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4 text-yellow-300" />
                  <span>Research & Prepare Hindi Draft</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* ---------------- MODE 2: MANUAL OFFICIAL URL / PDF FALLBACK (AI + NO-AI) ---------------- */}
      {mode === 'manual' && !pendingDraft && (
        <form
          onSubmit={handleGenerateManual}
          className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-xs space-y-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label htmlFor="ai-official-url" className="block text-xs font-bold text-slate-800 mb-1.5">
                Official Website URL
              </label>
              <div className="relative">
                <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="ai-official-url"
                  type="url"
                  value={officialWebsiteUrl}
                  onChange={(e) => setOfficialWebsiteUrl(e.target.value)}
                  placeholder="https://www.bpsc.bihar.gov.in/ or https://ssc.gov.in/..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="ai-pdf-url" className="block text-xs font-bold text-slate-800 mb-1.5">
                Notification PDF URL (optional)
              </label>
              <div className="relative">
                <FileText className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="ai-pdf-url"
                  type="url"
                  value={pdfUrl}
                  onChange={(e) => setPdfUrl(e.target.value)}
                  placeholder="https://...official-notification.pdf"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="ai-category" className="block text-xs font-bold text-slate-800 mb-1.5">
                Post Category *
              </label>
              <select
                id="ai-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryType)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm font-medium text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
              >
                {GENERATOR_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label} ({c.labelHi})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Manual PDF Upload Fallback */}
          <div className="border-t border-slate-200 pt-4 space-y-2">
            <p className="text-xs font-bold text-slate-800">
              Or Upload Official Notification PDF Manually (max 10 MB)
            </p>
            <p className="text-[11px] text-slate-500">
              Use this whenever a government website blocks automated access, requires CAPTCHA, or uses a scanned notice PDF.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-blue-50 border border-slate-300 text-xs font-bold text-slate-800 cursor-pointer">
                <Upload className="w-4 h-4 text-[#0B235B]" />
                <span>{pdfFile ? 'Change PDF File' : 'Select PDF File'}</span>
                <input
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </label>
              {pdfFile && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate max-w-[220px]">{pdfFile.name}</span>
                  <button
                    type="button"
                    onClick={() => setPdfFile(null)}
                    className="text-red-600 hover:underline font-bold ml-1 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="ai-extra-notes" className="block text-xs font-bold text-slate-800 mb-1.5">
              Optional Notes for Writer (e.g. specific post name to highlight)
            </label>
            <textarea
              id="ai-extra-notes"
              rows={2}
              value={extraNotes}
              onChange={(e) => setExtraNotes(e.target.value)}
              placeholder="Optional: focus only on Advt No. 25/2026 or specific district update..."
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* Workflow Summary Steps */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-semibold text-slate-600 pt-1">
            {[
              '1. Read Official Source',
              '2. Extract PDF & Evidence',
              '3. Review Draft Summary',
              '4. Admin Edit & Publish'
            ].map((label) => (
              <div key={label} className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-center">
                {label}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="text-xs text-slate-500">
              {(isRunning || isExtractingManual) && stepLabel ? (
                <span className="inline-flex items-center gap-2 font-bold text-blue-700">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {stepLabel}
                </span>
              ) : (
                'Both AI & Manual modes always open as Unverified Draft.'
              )}
            </div>
            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
              <button
                type="button"
                disabled={isRunning || isExtractingManual}
                onClick={handleManualExtractWithoutAi}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60 flex-1 sm:flex-none"
              >
                {isExtractingManual ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#0B235B]" />
                    <span>Extracting...</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4 text-[#0B235B]" />
                    <span>Extract Source (No AI)</span>
                  </>
                )}
              </button>
              <button
                type="submit"
                disabled={isRunning || isExtractingManual}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white text-sm font-extrabold shadow-sm cursor-pointer disabled:opacity-60 flex-1 sm:flex-none"
              >
                {isRunning ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-yellow-300" />
                    <span>Generating Draft...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-yellow-300" />
                    <span>Generate with AI (Draft)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
};
