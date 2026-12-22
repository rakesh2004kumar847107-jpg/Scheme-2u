import React, { useState } from 'react';
import {
  Sparkles,
  Globe,
  FileText,
  Upload,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  ExternalLink
} from 'lucide-react';
import type { CategoryType } from '../types';
import type { CmsPost } from '../types/cms';
import { slugify } from '../types/cms';
import { generateDraftFromUrls, generateDraftFromPdfFile } from '../services/aiCmsService';
import { createCmsPost } from '../services/firestoreService';
import { auth } from '../firebase';

interface AiPostGeneratorProps {
  onDraftCreated: (post: CmsPost) => void;
  onCancel?: () => void;
}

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

export const AiPostGenerator: React.FC<AiPostGeneratorProps> = ({ onDraftCreated, onCancel }) => {
  const [officialWebsiteUrl, setOfficialWebsiteUrl] = useState('');
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [category, setCategory] = useState<CategoryType>('jobs');
  const [extraNotes, setExtraNotes] = useState('');

  const [isRunning, setIsRunning] = useState(false);
  const [stepLabel, setStepLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [discoveredPdfs, setDiscoveredPdfs] = useState<string[]>([]);
  const [insufficientMsg, setInsufficientMsg] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    setErrorMsg(null);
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

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInsufficientMsg(null);
    setDiscoveredPdfs([]);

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
          ? 'Reading uploaded Notification PDF...'
          : 'Fetching official website and notification content...'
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
        setErrorMsg(
          response.error ||
            'Could not read information from the supplied source. Please upload the official Notification PDF manually.'
        );
        if (response.discoveredPdfLinks && response.discoveredPdfLinks.length > 0) {
          setDiscoveredPdfs(response.discoveredPdfLinks);
        }
        return;
      }

      const d = response.draft;
      if (d.insufficientSource) {
        setInsufficientMsg(
          d.insufficientReason ||
            'The fetched source did not contain enough notification details. A draft has still been prepared with warnings so you can supply a clearer Notification PDF.'
        );
      }

      setStepLabel('Saving generated Hindi article as Draft...');

      const finalSlug = slugify(d.slug || d.titleEn || d.titleHi || `draft-${Date.now()}`);
      const draftPayload: Partial<CmsPost> = {
        slug: finalSlug,
        titleEn: d.titleEn || d.titleHi || 'Untitled Draft',
        titleHi: d.titleHi || '',
        shortSummaryEn: d.shortSummaryEn || '',
        shortSummaryHi: d.shortSummaryHi || '',
        fullContentEn: d.fullContentEn || '',
        fullContentHi: d.fullContentHi || '',
        category,
        stateScope: d.stateScope || 'Bihar',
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
        officialWebsiteUrl: d.officialWebsiteUrl || cleanWeb,
        officialPdfUrl: d.officialPdfUrl || cleanPdf,
        officialSourceName: d.officialSourceName || d.organizationEn || 'Official Government Source',
        officialSourceUrl: cleanWeb || cleanPdf || d.officialWebsiteUrl || '',
        seoTitle: d.seoTitle || d.titleEn || d.titleHi,
        seoDescription: d.seoDescription || d.shortSummaryEn || d.shortSummaryHi,
        focusKeywords: d.focusKeywords || '',
        imageAltText: d.imageAltText || d.titleEn || d.titleHi,
        tags: (d.focusKeywords || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 15),
        faqs: d.faqs || [],
        sourceEvidence: d.sourceEvidence || [],
        aiWarnings: d.warnings || [],
        aiGenerated: true,
        // STRICT SAFETY: AI always saves as unverified Draft. Never auto-published!
        verificationStatus: 'unverified',
        publicationStatus: 'draft',
        lastSourceCheckAt: new Date().toISOString()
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
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unexpected error while generating draft.');
    } finally {
      setIsRunning(false);
      setStepLabel('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-[#0B235B]" />
            <span>AI Post Generator</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Enter an official government URL or upload a notification PDF. AI writes a Hindi <strong>Draft</strong> — nothing is ever published automatically.
          </p>
        </div>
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

      {/* Safety reminder banner */}
      <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-[#0B235B]">
        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-blue-700" />
        <p>
          <strong>Strict Editorial Rule:</strong> AI always saves generated articles as <strong>Draft (Unverified)</strong>. Review the extracted source evidence and warnings, verify against the official notice, and click <strong>Publish</strong> only when satisfied.
        </p>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800 space-y-2">
          <div className="flex items-start gap-2 font-bold">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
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

      <form
        onSubmit={handleGenerate}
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
                placeholder="https://www.bpsc.bih.nic.in/ or https://ssc.gov.in/..."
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
            '3. Write Hindi Draft',
            '4. Admin Review & Publish'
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
              'Generated articles always open in the Editor as Draft.'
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
                <span>Generating Draft...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-yellow-300" />
                <span>Generate Post (Save as Draft)</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
