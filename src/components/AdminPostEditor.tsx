import React, { useState } from 'react';
import {
  Save,
  Eye,
  Send,
  ShieldCheck,
  Upload,
  Loader2,
  AlertCircle,
  Monitor,
  Smartphone,
  X,
  Calendar,
  ExternalLink
} from 'lucide-react';
import {
  CmsPost,
  CmsVerificationStatus,
  PublicationStatus,
  StateScope,
  isSafeHttpUrl,
  slugify
} from '../types/cms';
import { CategoryType } from '../types';
import {
  createCmsPost,
  updateCmsPost,
  uploadPostAsset
} from '../services/firestoreService';

interface AdminPostEditorProps {
  existingPost?: CmsPost | null;
  onSaved: (status: PublicationStatus) => void;
  onCancel: () => void;
}

const CATEGORY_OPTIONS: { value: CategoryType; label: string }[] = [
  { value: 'jobs', label: 'Government Jobs' },
  { value: 'bihar-jobs', label: 'Bihar Jobs' },
  { value: 'central-jobs', label: 'Central Jobs' },
  { value: 'admit-card', label: 'Admit Card' },
  { value: 'results', label: 'Results' },
  { value: 'answer-key', label: 'Answer Key' },
  { value: 'schemes', label: 'Government Schemes' },
  { value: 'bihar-yojana', label: 'Bihar Yojana' },
  { value: 'farmer-schemes', label: 'Farmer Schemes' },
  { value: 'scholarships', label: 'Scholarships' },
  { value: 'pms-scholarship', label: 'PMS Scholarship' },
  { value: 'nsp-scholarship', label: 'NSP Scholarship' },
  { value: 'kanya-utthan', label: 'Kanya Utthan' },
  { value: 'education', label: 'Education Updates' },
  { value: 'bihar-board', label: 'Bihar Board (BSEB)' },
  { value: 'university', label: 'University Updates' },
  { value: 'lnmu', label: 'LNMU' },
  { value: 'deled', label: 'DElEd' },
  { value: 'admission', label: 'Admission' },
  { value: 'services', label: 'Online Services' },
  { value: 'bihar', label: 'Bihar Special' },
  { value: 'central', label: 'Central Govt' }
];

const inputCls =
  'w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-600';
const labelCls = 'block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1';

export const AdminPostEditor: React.FC<AdminPostEditorProps> = ({
  existingPost,
  onSaved,
  onCancel
}) => {
  const today = new Date().toISOString().split('T')[0];

  const [titleEn, setTitleEn] = useState(existingPost?.titleEn || '');
  const [titleHi, setTitleHi] = useState(existingPost?.titleHi || '');
  const [shortSummaryEn, setShortSummaryEn] = useState(existingPost?.shortSummaryEn || '');
  const [shortSummaryHi, setShortSummaryHi] = useState(existingPost?.shortSummaryHi || '');
  const [fullContentEn, setFullContentEn] = useState(existingPost?.fullContentEn || '');
  const [fullContentHi, setFullContentHi] = useState(existingPost?.fullContentHi || '');
  const [category, setCategory] = useState<CategoryType>(existingPost?.category || 'jobs');
  const [stateScope, setStateScope] = useState<StateScope>(existingPost?.stateScope || 'Bihar');
  const [featuredImageUrl, setFeaturedImageUrl] = useState(existingPost?.featuredImageUrl || '');

  const [organizationEn, setOrganizationEn] = useState(existingPost?.organizationEn || '');
  const [organizationHi, setOrganizationHi] = useState(existingPost?.organizationHi || '');
  const [advertisementNumber, setAdvertisementNumber] = useState(existingPost?.advertisementNumber || '');
  const [totalVacancies, setTotalVacancies] = useState(existingPost?.totalVacancies || '');
  const [salaryPayScale, setSalaryPayScale] = useState(existingPost?.salaryPayScale || '');
  const [applicationStartDate, setApplicationStartDate] = useState(existingPost?.applicationStartDate || '');
  const [applicationLastDate, setApplicationLastDate] = useState(existingPost?.applicationLastDate || '');
  const [examDate, setExamDate] = useState(existingPost?.examDate || '');
  const [admitCardDate, setAdmitCardDate] = useState(existingPost?.admitCardDate || '');
  const [resultDate, setResultDate] = useState(existingPost?.resultDate || '');
  const [eligibility, setEligibility] = useState(existingPost?.eligibility || '');
  const [ageLimit, setAgeLimit] = useState(existingPost?.ageLimit || '');
  const [applicationFee, setApplicationFee] = useState(existingPost?.applicationFee || '');
  const [requiredDocuments, setRequiredDocuments] = useState(existingPost?.requiredDocuments || '');

  const [selectionProcess, setSelectionProcess] = useState(existingPost?.selectionProcess || '');
  const [howToApply, setHowToApply] = useState(existingPost?.howToApply || '');
  const [officialApplicationUrl, setOfficialApplicationUrl] = useState(existingPost?.officialApplicationUrl || '');
  const [officialWebsiteUrl, setOfficialWebsiteUrl] = useState(existingPost?.officialWebsiteUrl || '');
  const [officialPdfUrl, setOfficialPdfUrl] = useState(existingPost?.officialPdfUrl || '');
  const [importantInstructions, setImportantInstructions] = useState(existingPost?.importantInstructions || '');

  const [officialSourceName, setOfficialSourceName] = useState(existingPost?.officialSourceName || '');
  const [officialSourceUrl, setOfficialSourceUrl] = useState(existingPost?.officialSourceUrl || '');
  const [lastVerifiedDate, setLastVerifiedDate] = useState(existingPost?.lastVerifiedDate || today);
  const [verificationStatus, setVerificationStatus] = useState<CmsVerificationStatus>(
    existingPost?.verificationStatus || 'pending_verification'
  );

  const [seoTitle, setSeoTitle] = useState(existingPost?.seoTitle || '');
  const [seoDescription, setSeoDescription] = useState(existingPost?.seoDescription || '');
  const [focusKeywords, setFocusKeywords] = useState(existingPost?.focusKeywords || '');
  const [slug, setSlug] = useState(existingPost?.slug || '');

  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingImg, setIsUploadingImg] = useState(false);
  const [isUploadingPdf, setIsUploadingPdf] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'none' | 'desktop' | 'mobile'>('none');

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setIsUploadingImg(true);
    try {
      const url = await uploadPostAsset(file, 'image');
      setFeaturedImageUrl(url);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `${err.message} (If Firebase Storage is not enabled yet, enable Storage in Firebase Console or paste a direct HTTPS image URL.)`
          : 'Image upload failed.'
      );
    } finally {
      setIsUploadingImg(false);
      e.target.value = '';
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setIsUploadingPdf(true);
    try {
      const url = await uploadPostAsset(file, 'pdf');
      setOfficialPdfUrl(url);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `${err.message} (If Firebase Storage is not enabled yet, enable Storage in Firebase Console or paste an official HTTPS PDF URL.)`
          : 'PDF upload failed.'
      );
    } finally {
      setIsUploadingPdf(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (targetStatus: PublicationStatus) => {
    setErrorMsg(null);
    if (!titleEn.trim()) {
      setErrorMsg('Post Title (English) is required.');
      return;
    }

    const finalVerification: CmsVerificationStatus =
      targetStatus === 'published'
        ? verificationStatus
        : targetStatus === 'pending_verification'
        ? 'pending_verification'
        : verificationStatus;

    if (targetStatus === 'published') {
      if (finalVerification !== 'verified') {
        setErrorMsg('Before publishing, set Verification Status to "Verified" after checking the official source.');
        return;
      }
      if (!isSafeHttpUrl(officialSourceUrl)) {
        setErrorMsg('A valid Official Source URL (starting with https:// or http://) is mandatory before publishing.');
        return;
      }
    }

    const payload: Partial<CmsPost> = {
      slug: slugify(slug || titleEn),
      titleEn: titleEn.trim(),
      titleHi: titleHi.trim(),
      shortSummaryEn: shortSummaryEn.trim(),
      shortSummaryHi: shortSummaryHi.trim(),
      fullContentEn: fullContentEn.trim(),
      fullContentHi: fullContentHi.trim(),
      category,
      stateScope,
      year: new Date().getFullYear(),
      featuredImageUrl: featuredImageUrl.trim(),
      organizationEn: organizationEn.trim(),
      organizationHi: organizationHi.trim(),
      advertisementNumber: advertisementNumber.trim(),
      totalVacancies: totalVacancies.trim(),
      salaryPayScale: salaryPayScale.trim(),
      applicationStartDate: applicationStartDate.trim(),
      applicationLastDate: applicationLastDate.trim(),
      examDate: examDate.trim(),
      admitCardDate: admitCardDate.trim(),
      resultDate: resultDate.trim(),
      eligibility: eligibility.trim(),
      ageLimit: ageLimit.trim(),
      applicationFee: applicationFee.trim(),
      requiredDocuments: requiredDocuments.trim(),
      selectionProcess: selectionProcess.trim(),
      howToApply: howToApply.trim(),
      officialApplicationUrl: officialApplicationUrl.trim(),
      officialWebsiteUrl: officialWebsiteUrl.trim(),
      officialPdfUrl: officialPdfUrl.trim(),
      importantInstructions: importantInstructions.trim(),
      officialSourceName: officialSourceName.trim(),
      officialSourceUrl: officialSourceUrl.trim(),
      lastVerifiedDate: lastVerifiedDate.trim(),
      verificationStatus: finalVerification,
      publicationStatus: targetStatus,
      seoTitle: seoTitle.trim(),
      seoDescription: seoDescription.trim(),
      focusKeywords: focusKeywords.trim(),
      tags: focusKeywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean)
        .slice(0, 15)
    };

    setIsSaving(true);
    try {
      if (existingPost?.id) {
        await updateCmsPost(existingPost.id, payload, existingPost);
      } else {
        await createCmsPost(payload);
      }
      onSaved(targetStatus);
    } catch (err) {
      let friendly = err instanceof Error ? err.message : 'Failed to save post.';
      try {
        const parsed = JSON.parse(friendly);
        if (parsed?.error) friendly = parsed.error;
      } catch {}
      setErrorMsg(friendly);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            {existingPost ? 'Edit Post' : 'Add New Post'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Fill only relevant sections. Posts never auto-publish without manual verification &amp; official source URL.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          Cancel
        </button>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 1. Basic Information */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-extrabold text-[#0B235B] dark:text-yellow-400 uppercase tracking-wide">
          1. Basic Information
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Title (English) *</label>
            <input
              type="text"
              value={titleEn}
              onChange={(e) => {
                setTitleEn(e.target.value);
                if (!existingPost && !slug) setSlug(slugify(e.target.value));
              }}
              placeholder="e.g., BPSC 71st CCE Recruitment 2026"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Title (Hindi)</label>
            <input
              type="text"
              value={titleHi}
              onChange={(e) => setTitleHi(e.target.value)}
              placeholder="उदाहरण: बीपीएससी 71वीं संयुक्त परीक्षा 2026"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Category *</label>
            <select value={category} onChange={(e) => setCategory(e.target.value as CategoryType)} className={inputCls}>
              {CATEGORY_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Scope</label>
            <select value={stateScope} onChange={(e) => setStateScope(e.target.value as StateScope)} className={inputCls}>
              <option value="Bihar">Bihar</option>
              <option value="Central">Central</option>
              <option value="All India">All India</option>
              <option value="State Specific">State Specific</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Short Description (English)</label>
            <textarea rows={2} value={shortSummaryEn} onChange={(e) => setShortSummaryEn(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Short Description (Hindi)</label>
            <textarea rows={2} value={shortSummaryHi} onChange={(e) => setShortSummaryHi(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Full Content (English)</label>
            <textarea rows={5} value={fullContentEn} onChange={(e) => setFullContentEn(e.target.value)} placeholder="Supports '## Heading' and '- bullet' lines" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Full Content (Hindi)</label>
            <textarea rows={5} value={fullContentHi} onChange={(e) => setFullContentHi(e.target.value)} placeholder="हिंदी में विस्तृत विवरण लिखें" className={inputCls} />
          </div>
          <div className="md:col-span-2">
            <label className={labelCls}>Featured Image (HTTPS URL or Upload JPG/PNG/WebP ≤ 5 MB)</label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={featuredImageUrl}
                onChange={(e) => setFeaturedImageUrl(e.target.value)}
                placeholder="https://..."
                className={inputCls}
              />
              <label className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-white cursor-pointer whitespace-nowrap shrink-0">
                {isUploadingImg ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                <span>Upload Image</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleImageUpload} />
              </label>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Important Details */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-extrabold text-[#0B235B] dark:text-yellow-400 uppercase tracking-wide">
          2. Important Details (Leave blank if not applicable)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>Organization / Department (EN)</label>
            <input type="text" value={organizationEn} onChange={(e) => setOrganizationEn(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Organization / Department (HI)</label>
            <input type="text" value={organizationHi} onChange={(e) => setOrganizationHi(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Advt. / Notice Number</label>
            <input type="text" value={advertisementNumber} onChange={(e) => setAdvertisementNumber(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Total Vacancies / Amount</label>
            <input type="text" value={totalVacancies} onChange={(e) => setTotalVacancies(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Salary / Pay Scale</label>
            <input type="text" value={salaryPayScale} onChange={(e) => setSalaryPayScale(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Application Start Date</label>
            <input type="text" value={applicationStartDate} onChange={(e) => setApplicationStartDate(e.target.value)} placeholder="YYYY-MM-DD or text" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Application Last Date</label>
            <input type="text" value={applicationLastDate} onChange={(e) => setApplicationLastDate(e.target.value)} placeholder="YYYY-MM-DD or text" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Exam Date</label>
            <input type="text" value={examDate} onChange={(e) => setExamDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Admit Card Date</label>
            <input type="text" value={admitCardDate} onChange={(e) => setAdmitCardDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Result Date</label>
            <input type="text" value={resultDate} onChange={(e) => setResultDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Age Limit</label>
            <input type="text" value={ageLimit} onChange={(e) => setAgeLimit(e.target.value)} className={inputCls} />
          </div>
          <div className="sm:col-span-2 lg:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>Eligibility</label>
              <textarea rows={3} value={eligibility} onChange={(e) => setEligibility(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Application Fee</label>
              <textarea rows={3} value={applicationFee} onChange={(e) => setApplicationFee(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Required Documents</label>
              <textarea rows={3} value={requiredDocuments} onChange={(e) => setRequiredDocuments(e.target.value)} placeholder="One document per line" className={inputCls} />
            </div>
          </div>
        </div>
      </section>

      {/* 3. Application & Links */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-extrabold text-[#0B235B] dark:text-yellow-400 uppercase tracking-wide">
          3. Application &amp; Official Links
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Selection Process</label>
            <textarea rows={3} value={selectionProcess} onChange={(e) => setSelectionProcess(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>How to Apply</label>
            <textarea rows={3} value={howToApply} onChange={(e) => setHowToApply(e.target.value)} placeholder="One step per line" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Official Application URL</label>
            <input type="url" value={officialApplicationUrl} onChange={(e) => setOfficialApplicationUrl(e.target.value)} placeholder="https://..." className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Official Website URL</label>
            <input type="url" value={officialWebsiteUrl} onChange={(e) => setOfficialWebsiteUrl(e.target.value)} placeholder="https://..." className={inputCls} />
          </div>
          <div className="md:col-span-2">
            <label className={labelCls}>Official Notification PDF (HTTPS URL or Upload PDF ≤ 10 MB)</label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={officialPdfUrl}
                onChange={(e) => setOfficialPdfUrl(e.target.value)}
                placeholder="https://...pdf"
                className={inputCls}
              />
              <label className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-white cursor-pointer whitespace-nowrap shrink-0">
                {isUploadingPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                <span>Upload PDF</span>
                <input type="file" accept="application/pdf" className="hidden" onChange={handlePdfUpload} />
              </label>
            </div>
          </div>
          <div className="md:col-span-2">
            <label className={labelCls}>Important Instructions</label>
            <textarea rows={2} value={importantInstructions} onChange={(e) => setImportantInstructions(e.target.value)} className={inputCls} />
          </div>
        </div>
      </section>

      {/* 4. Verification */}
      <section className="bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900 rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400 uppercase tracking-wide flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4" />
          <span>4. Official Source Verification (Required to Publish)</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Official Source Name</label>
            <input type="text" value={officialSourceName} onChange={(e) => setOfficialSourceName(e.target.value)} placeholder="e.g., BPSC Official Portal" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Official Source URL *</label>
            <input type="url" value={officialSourceUrl} onChange={(e) => setOfficialSourceUrl(e.target.value)} placeholder="https://www.bpsc.bih.nic.in/..." className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Last Verified Date</label>
            <input type="date" value={lastVerifiedDate} onChange={(e) => setLastVerifiedDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Verification Status</label>
            <select value={verificationStatus} onChange={(e) => setVerificationStatus(e.target.value as CmsVerificationStatus)} className={inputCls}>
              <option value="unverified">Unverified</option>
              <option value="pending_verification">Pending Verification</option>
              <option value="needs_review">Needs Review</option>
              <option value="verified">Verified (Official Source Checked)</option>
            </select>
          </div>
        </div>
      </section>

      {/* 5. SEO */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-extrabold text-[#0B235B] dark:text-yellow-400 uppercase tracking-wide">
          5. SEO Metadata
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>URL Slug</label>
            <input type="text" value={slug} onChange={(e) => setSlug(slugify(e.target.value))} placeholder="auto-generated-from-title" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Focus Keywords (comma separated)</label>
            <input type="text" value={focusKeywords} onChange={(e) => setFocusKeywords(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>SEO Title</label>
            <input type="text" value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>SEO Description</label>
            <input type="text" value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} className={inputCls} />
          </div>
        </div>
      </section>

      {/* Action Buttons */}
      <div className="sticky bottom-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200 dark:border-slate-700 rounded-2xl p-4 shadow-lg flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSubmit('draft')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-900 dark:text-white cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>Save Draft</span>
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode('desktop')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            <span>Preview</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSubmit('pending_verification')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            <span>Submit for Verification</span>
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSubmit('published')}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm cursor-pointer disabled:opacity-60"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            <span>Publish</span>
          </button>
        </div>
      </div>

      {/* Desktop / Mobile Preview Modal */}
      {previewMode !== 'none' && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[90vh] bg-slate-100 dark:bg-slate-950 rounded-2xl border border-slate-300 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#071535] text-white">
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold">Live Post Preview</span>
                <button
                  type="button"
                  onClick={() => setPreviewMode('desktop')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${previewMode === 'desktop' ? 'bg-yellow-400 text-[#071535]' : 'bg-white/10 text-white'}`}
                >
                  <Monitor className="w-3.5 h-3.5" /> Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMode('mobile')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${previewMode === 'mobile' ? 'bg-yellow-400 text-[#071535]' : 'bg-white/10 text-white'}`}
                >
                  <Smartphone className="w-3.5 h-3.5" /> Mobile
                </button>
              </div>
              <button type="button" onClick={() => setPreviewMode('none')} className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex justify-center">
              <div
                className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 w-full ${
                  previewMode === 'mobile' ? 'max-w-[375px]' : 'max-w-3xl'
                }`}
              >
                {isSafeHttpUrl(featuredImageUrl) && (
                  <img src={featuredImageUrl} alt={titleEn} className="w-full h-48 object-cover rounded-xl" />
                )}
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700">{category}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">{stateScope}</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white leading-snug">
                  {titleHi || titleEn || 'Untitled Post'}
                </h1>
                {shortSummaryHi || shortSummaryEn ? (
                  <p className="text-sm text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 p-3 rounded-xl border-l-4 border-[#0B235B]">
                    {shortSummaryHi || shortSummaryEn}
                  </p>
                ) : null}
                {(applicationStartDate || applicationLastDate || examDate) && (
                  <div className="text-xs space-y-1 p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                    <p className="font-bold flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> Important Dates</p>
                    {applicationStartDate && <p>Start: {applicationStartDate}</p>}
                    {applicationLastDate && <p className="text-red-600 font-bold">Last Date: {applicationLastDate}</p>}
                    {examDate && <p>Exam Date: {examDate}</p>}
                  </div>
                )}
                {(fullContentHi || fullContentEn) && (
                  <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line">
                    {fullContentHi || fullContentEn}
                  </p>
                )}
                {isSafeHttpUrl(officialSourceUrl) && (
                  <p className="text-xs text-blue-700 font-bold flex items-center gap-1">
                    <ExternalLink className="w-3.5 h-3.5" /> Source: {officialSourceName || officialSourceUrl}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
