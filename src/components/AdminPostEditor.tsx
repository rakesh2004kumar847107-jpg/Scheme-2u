import React, { useState, useRef } from 'react';
import {
  Save,
  Eye,
  Send,
  ShieldCheck,
  Upload,
  Loader2,
  AlertCircle,
  AlertTriangle,
  Monitor,
  Smartphone,
  X,
  Calendar,
  ExternalLink,
  Sparkles,
  RefreshCw,
  Trash2,
  Plus,
  History,
  CheckCircle2,
  Ban,
  Youtube,
  Pencil,
  Lock,
  Unlock,
  Link2
} from 'lucide-react';
import {
  CmsPost,
  CmsVerificationStatus,
  PublicationStatus,
  StateScope,
  PostFaqItem,
  isSafeHttpUrl,
  normalizeYouTubeUrl,
  getSafeYouTubeEmbedUrl,
  slugify,
  hasFactualChanges
} from '../types/cms';
import { CategoryType } from '../types';
import {
  createCmsPost,
  updateCmsPost,
  deleteCmsPost,
  getSafeFirestoreErrorMessage
} from '../services/firestoreService';
import { FreeImageManager } from './FreeImageManager';
import { Scheme2uPresenterBanner } from './Scheme2uArticleTemplate';
import { doesBannerMatchTopic, isPresenterAssetUrl, toFirestoreSafeImageUrl } from '../utils/localAssets';
import {
  runAiEditorAction,
  recheckOfficialSource,
  generateArticlePart,
  type EditorAiAction,
  type ArticlePartMode
} from '../services/aiCmsService';
import {
  getPostContentProfile,
  auditPostMissingInfo,
  getJobArticleTemplate,
  getScholarshipArticleTemplate,
  getAdmissionArticleTemplate,
  getSchemeArticleTemplate,
  getOnlineServiceArticleTemplate,
  getHowToApplyTemplate,
  getFollowUpUpdateTemplate,
  parseStructuredHowToApply,
  isMissingConfirmationText
} from '../utils/postStructure';
import {
  analyzeArticleQuality,
  mergeArticleParts,
  mergeUniqueFaqs
} from '../utils/articleQuality';
import {
  RichMarkdownArticle,
  buildCleanImportantLinks,
  deduplicateArticleContent,
  renderInlineFormatted
} from '../utils/markdownRenderer';
import {
  MANUAL_LINK_TYPE_OPTIONS,
  extractManagedLinksFromPost,
  getManualLinkTypeLabel,
  mapManualLinkTypeToClassifierType,
  normalizeUrlKeyForDedup,
  syncManagedLinksToPostFields,
  validateImportantLinkInput,
  type LinkValidationResult,
  type ManagedImportantLink,
  type ManualLinkType
} from '../utils/manualLinks';
import {
  discoverPostOfficialLinks,
  inspectOfficialLinkDestination,
  type OfficialLinkSlot,
  type VerifiedLinkSlotResult
} from '../services/officialLinkService';

interface AdminPostEditorProps {
  existingPost?: CmsPost | null;
  onSaved: (status: PublicationStatus) => void;
  onCancel: () => void;
}

const CATEGORY_OPTIONS: { value: CategoryType; label: string }[] = [
  { value: 'jobs', label: 'Government Jobs' },
  { value: 'latest-jobs', label: 'Latest Jobs' },
  { value: 'bihar-jobs', label: 'Bihar Jobs' },
  { value: 'central-jobs', label: 'Central Jobs' },
  { value: 'admit-card', label: 'Admit Card' },
  { value: 'results', label: 'Results' },
  { value: 'answer-key', label: 'Answer Key' },
  { value: 'schemes', label: 'Government Schemes' },
  { value: 'bihar-yojana', label: 'Bihar Yojana' },
  { value: 'agriculture', label: 'Agriculture' },
  { value: 'farmer-schemes', label: 'Farmer Schemes' },
  { value: 'scholarships', label: 'Scholarship' },
  { value: 'pms-scholarship', label: 'PMS Scholarship' },
  { value: 'nsp-scholarship', label: 'NSP Scholarship' },
  { value: 'kanya-utthan', label: 'Kanya Utthan' },
  { value: 'admission', label: 'Admission' },
  { value: 'services', label: 'Online Services' },
  { value: 'rtps', label: 'RTPS Services' },
  { value: 'aadhaar', label: 'Aadhaar Services' },
  { value: 'pan-card', label: 'PAN Card' },
  { value: 'voter-id', label: 'Voter ID' },
  { value: 'ration-card', label: 'Ration Card' },
  { value: 'ayushman-bharat', label: 'Ayushman Bharat' },
  { value: 'e-shram', label: 'E-Shram / Labour' },
  { value: 'education', label: 'Educational Updates' },
  { value: 'bihar-board', label: 'Bihar Board (BSEB)' },
  { value: 'university', label: 'University Updates' },
  { value: 'lnmu', label: 'LNMU' },
  { value: 'deled', label: 'DElEd' },
  { value: 'bihar', label: 'Other Bihar Updates' },
  { value: 'central', label: 'Central Govt' }
];

const inputCls =
  'w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600';
const labelCls = 'block text-xs font-bold text-slate-700 mb-1';

export const AdminPostEditor: React.FC<AdminPostEditorProps> = ({
  existingPost,
  onSaved,
  onCancel
}) => {
  const today = new Date().toISOString().split('T')[0];

  const [titleHi, setTitleHi] = useState(existingPost?.titleHi || '');
  const [titleEn, setTitleEn] = useState(existingPost?.titleEn || '');
  const [shortSummaryHi, setShortSummaryHi] = useState(existingPost?.shortSummaryHi || '');
  const [shortSummaryEn, setShortSummaryEn] = useState(existingPost?.shortSummaryEn || '');
  const [fullContentHi, setFullContentHi] = useState(existingPost?.fullContentHi || '');
  const [fullContentEn, setFullContentEn] = useState(existingPost?.fullContentEn || '');
  const [category, setCategory] = useState<CategoryType>(existingPost?.category || 'jobs');
  const [subcategory, setSubcategory] = useState(existingPost?.subcategory || '');
  const [stateScope, setStateScope] = useState<StateScope>(existingPost?.stateScope || 'Bihar');
  const [featuredImageUrl, setFeaturedImageUrl] = useState(existingPost?.featuredImageUrl || '');
  const [bannerWidth, setBannerWidth] = useState<number | null>(
    typeof existingPost?.bannerWidth === 'number' ? existingPost.bannerWidth : null
  );
  const [bannerHeight, setBannerHeight] = useState<number | null>(
    typeof existingPost?.bannerHeight === 'number' ? existingPost.bannerHeight : null
  );
  const [imageAltText, setImageAltText] = useState(existingPost?.imageAltText || '');
  const [youtubeVideoUrl, setYoutubeVideoUrl] = useState(existingPost?.youtubeVideoUrl || '');

  const handleFeaturedImageChange = (nextUrl: string) => {
    setFeaturedImageUrl(nextUrl);
    const clean = nextUrl.trim();
    if (!clean) {
      setBannerWidth(null);
      setBannerHeight(null);
      return;
    }
    if (clean === (existingPost?.featuredImageUrl || '').trim()) {
      setBannerWidth(typeof existingPost?.bannerWidth === 'number' ? existingPost.bannerWidth : null);
      setBannerHeight(typeof existingPost?.bannerHeight === 'number' ? existingPost.bannerHeight : null);
      return;
    }
    setBannerWidth(null);
    setBannerHeight(null);
    if (typeof window !== 'undefined' && (isSafeHttpUrl(clean) || clean.startsWith('/images/') || clean.startsWith('/assets/'))) {
      const probe = new Image();
      probe.onload = () => {
        if (probe.naturalWidth > 0 && probe.naturalHeight > 0) {
          setBannerWidth(Math.min(4096, Math.round(probe.naturalWidth)));
          setBannerHeight(Math.min(4096, Math.round(probe.naturalHeight)));
        }
      };
      probe.src = clean;
    }
  };

  const [organizationEn, setOrganizationEn] = useState(existingPost?.organizationEn || '');
  const [organizationHi, setOrganizationHi] = useState(existingPost?.organizationHi || '');
  const [postNameEn, setPostNameEn] = useState(existingPost?.postNameEn || '');
  const [postNameHi, setPostNameHi] = useState(existingPost?.postNameHi || '');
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
  const [importantInstructions, setImportantInstructions] = useState(existingPost?.importantInstructions || '');

  const initialManaged = extractManagedLinksFromPost(existingPost);
  const [managedLinks, setManagedLinks] = useState<ManagedImportantLink[]>(initialManaged.links);
  const [manualLinksLocked, setManualLinksLocked] = useState<boolean>(initialManaged.isLocked);
  const [editingLinkId, setEditingLinkId] = useState<string | 'new' | null>(null);
  const [linkDraftLabel, setLinkDraftLabel] = useState('');
  const [linkDraftUrl, setLinkDraftUrl] = useState('');
  const [linkDraftType, setLinkDraftType] = useState<ManualLinkType>('official_website');
  const [linkDraftError, setLinkDraftError] = useState<string | null>(null);
  const [linkDraftCheck, setLinkDraftCheck] = useState<LinkValidationResult | null>(null);
  const [linkDraftInspection, setLinkDraftInspection] = useState<VerifiedLinkSlotResult | null>(null);
  const [linkDraftInspecting, setLinkDraftInspecting] = useState(false);
  const [linksFeedback, setLinksFeedback] = useState<string | null>(null);
  const [slotInspecting, setSlotInspecting] = useState<Partial<Record<OfficialLinkSlot, boolean>>>({});
  const [slotResults, setSlotResults] = useState<Partial<Record<OfficialLinkSlot, VerifiedLinkSlotResult>>>({});
  const [discoveringLinks, setDiscoveringLinks] = useState(false);
  const [discoveryLimitations, setDiscoveryLimitations] = useState<string[]>([]);

  const [officialApplicationUrl, setOfficialApplicationUrl] = useState(existingPost?.officialApplicationUrl || '');
  const [officialWebsiteUrl, setOfficialWebsiteUrl] = useState(existingPost?.officialWebsiteUrl || '');
  const [officialPdfUrl, setOfficialPdfUrl] = useState(existingPost?.officialPdfUrl || '');
  const [officialSourceName, setOfficialSourceName] = useState(existingPost?.officialSourceName || '');
  const [officialSourceUrl, setOfficialSourceUrl] = useState(existingPost?.officialSourceUrl || '');
  const [lastVerifiedDate, setLastVerifiedDate] = useState(existingPost?.lastVerifiedDate || today);
  const [verificationStatus, setVerificationStatus] = useState<CmsVerificationStatus>(
    existingPost?.verificationStatus || 'unverified'
  );
  const [adminConfirmedFacts, setAdminConfirmedFacts] = useState(
    existingPost?.verificationStatus === 'verified'
  );

  const syncLegacyUrlStatesFromManaged = (nextLinks: ManagedImportantLink[]) => {
    const webUrl = nextLinks.find((l) => l.linkType === 'official_website')?.url || '';
    const pdfUrl = nextLinks.find((l) => l.linkType === 'direct_pdf')?.url || '';
    const appUrl =
      nextLinks.find((l) => l.linkType === 'application_portal')?.url ||
      nextLinks.find((l) => l.linkType === 'notification' && l.url !== webUrl && l.url !== pdfUrl)?.url ||
      '';
    setOfficialWebsiteUrl(webUrl);
    setOfficialPdfUrl(pdfUrl);
    setOfficialApplicationUrl(appUrl);
  };

  const openEditLink = (lnk: ManagedImportantLink) => {
    setEditingLinkId(lnk.id);
    setLinkDraftLabel(lnk.label);
    setLinkDraftUrl(lnk.url);
    setLinkDraftType(lnk.linkType);
    setLinkDraftError(null);
    setLinkDraftCheck(null);
    setLinkDraftInspection(null);
    setLinksFeedback(null);
  };

  const openAddLink = () => {
    setEditingLinkId('new');
    setLinkDraftLabel('');
    setLinkDraftUrl('');
    setLinkDraftType('direct_pdf');
    setLinkDraftError(null);
    setLinkDraftCheck(null);
    setLinkDraftInspection(null);
    setLinksFeedback(null);
  };

  const cancelLinkDraft = () => {
    setEditingLinkId(null);
    setLinkDraftError(null);
    setLinkDraftCheck(null);
    setLinkDraftInspection(null);
  };

  const handleCheckLinkDraft = () => {
    setLinkDraftError(null);
    const check = validateImportantLinkInput(
      { label: linkDraftLabel, url: linkDraftUrl, linkType: linkDraftType },
      {
        category,
        subcategory,
        title: titleHi || titleEn,
        slug,
        tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean),
        advertisementNumber,
        organization: organizationHi || organizationEn
      }
    );
    setLinkDraftCheck(check);
    if (!check.valid) {
      setLinkDraftError(check.errors.join(' '));
    } else if (!check.isTopicRelevant && check.rejectionReason) {
      setLinkDraftError(check.rejectionReason);
    }
  };

  const handleSaveLinkDraft = () => {
    setLinkDraftError(null);
    const cleanUrl = linkDraftUrl.trim();
    const check = validateImportantLinkInput(
      { label: linkDraftLabel, url: cleanUrl, linkType: linkDraftType },
      {
        category,
        subcategory,
        title: titleHi || titleEn,
        slug,
        tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean),
        advertisementNumber,
        organization: organizationHi || organizationEn
      }
    );
    setLinkDraftCheck(check);
    if (!check.valid) {
      setLinkDraftError(check.errors.join(' '));
      return;
    }

    if (
      check.validationCode === 'THIRD_PARTY_NEWS' ||
      check.validationCode === 'RECRUITMENT_MISMATCH' ||
      check.validationCode === 'ADVT_NUMBER_MISMATCH' ||
      check.validationCode === 'TOPIC_MISMATCH'
    ) {
      setLinkDraftError(
        check.rejectionReason || 'यह लिंक इस पोस्ट के विषय या भर्ती से मेल नहीं खाता, इसलिए जोड़ा नहीं जा सकता।'
      );
      return;
    }

    const dedupKey = normalizeUrlKeyForDedup(cleanUrl);
    const duplicate = managedLinks.some(
      (l) => l.id !== editingLinkId && normalizeUrlKeyForDedup(l.url) === dedupKey
    );
    if (duplicate) {
      setLinkDraftError('यह URL पहले से Important Links सूची में मौजूद है।');
      return;
    }

    const finalLabel = linkDraftLabel.trim() || getManualLinkTypeLabel(linkDraftType, true);
    let nextLinks: ManagedImportantLink[];
    if (editingLinkId === 'new') {
      nextLinks = [
        ...managedLinks,
        {
          id: `ml-${Date.now()}`,
          label: finalLabel,
          url: cleanUrl,
          linkType: linkDraftType,
          isManual: true,
          protected: true
        }
      ];
      setLinksFeedback('नया लिंक जोड़ा गया और Manual Protection चालू है। पोस्ट Save करने पर Firestore में सुरक्षित होगा।');
    } else {
      nextLinks = managedLinks.map((l) =>
        l.id === editingLinkId
          ? {
              ...l,
              label: finalLabel,
              url: cleanUrl,
              linkType: linkDraftType,
              isManual: true,
              protected: true
            }
          : l
      );
      setLinksFeedback('लिंक अपडेट किया गया और Manual Protection चालू है। पोस्ट Save करने पर Firestore में सुरक्षित होगा।');
    }

    setManagedLinks(nextLinks);
    setManualLinksLocked(true);
    syncLegacyUrlStatesFromManaged(nextLinks);
    setEditingLinkId(null);
    setLinkDraftCheck(null);
  };

  const handleDeleteManagedLink = (id: string) => {
    const nextLinks = managedLinks.filter((l) => l.id !== id);
    setManagedLinks(nextLinks);
    setManualLinksLocked(true);
    syncLegacyUrlStatesFromManaged(nextLinks);
    if (editingLinkId === id) {
      cancelLinkDraft();
    }
    setLinksFeedback('लिंक हटा दिया गया है। पोस्ट Save करने पर यह परिवर्तन लागू होगा (AI इसे दोबारा नहीं जोड़ेगा)।');
  };

  const setPrimarySlotUrl = (slot: OfficialLinkSlot, nextUrl: string, preserveResult = false) => {
    const clean = nextUrl;
    const trimmed = clean.trim();
    const defaultLabel =
      slot === 'official_website'
        ? 'Official Website'
        : slot === 'application_portal'
        ? 'Apply Online Portal'
        : 'Official Notification PDF';

    // Update top-level input state immediately
    if (slot === 'official_website') setOfficialWebsiteUrl(clean);
    if (slot === 'application_portal') setOfficialApplicationUrl(clean);
    if (slot === 'direct_pdf') setOfficialPdfUrl(clean);

    // Clear stale verification result when URL is edited manually
    if (!preserveResult) {
      setSlotResults((prev) => {
        const copy = { ...prev };
        delete copy[slot];
        return copy;
      });
    }

    setManagedLinks((prev) => {
      const existingIdx = prev.findIndex((l) => l.linkType === slot);
      if (!trimmed) {
        if (existingIdx === -1) return prev;
        return prev.filter((_, i) => i !== existingIdx);
      }
      if (existingIdx >= 0) {
        return prev.map((item, i) =>
          i === existingIdx
            ? { ...item, url: trimmed, isManual: true, protected: true }
            : item
        );
      }
      return [
        ...prev,
        {
          id: `slot-${slot}-${Date.now()}`,
          label: defaultLabel,
          url: trimmed,
          linkType: slot,
          isManual: true,
          protected: true
        }
      ];
    });
    setManualLinksLocked(true);
  };

  const handleTestPrimarySlot = async (slot: OfficialLinkSlot) => {
    const targetUrl =
      slot === 'official_website'
        ? officialWebsiteUrl.trim()
        : slot === 'application_portal'
        ? officialApplicationUrl.trim()
        : officialPdfUrl.trim();

    if (!targetUrl) {
      setSlotResults((prev) => ({
        ...prev,
        [slot]: {
          slot,
          url: '',
          finalUrl: '',
          destinationTitle: '',
          domain: '',
          isOfficialDomain: false,
          isDirectPdf: false,
          status: 'admin_verification_required',
          verified: false,
          reason: 'Admin verification required — URL खाली है।',
          matchedSignals: [],
          checkedAt: new Date().toISOString()
        }
      }));
      return;
    }

    setSlotInspecting((prev) => ({ ...prev, [slot]: true }));
    setLinksFeedback(null);
    try {
      const res = await inspectOfficialLinkDestination({
        url: targetUrl,
        slot,
        title: titleHi || titleEn,
        slug,
        category,
        subcategory,
        tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean),
        organization: organizationHi || organizationEn,
        postName: postNameHi || postNameEn,
        advertisementNumber,
        sourceArticleUrl: officialSourceUrl
      });
      setSlotResults((prev) => ({ ...prev, [slot]: res }));
    } catch (err) {
      setSlotResults((prev) => ({
        ...prev,
        [slot]: {
          slot,
          url: targetUrl,
          finalUrl: targetUrl,
          destinationTitle: '',
          domain: '',
          isOfficialDomain: false,
          isDirectPdf: slot === 'direct_pdf',
          status: 'unreachable',
          verified: false,
          reason: `Admin verification required — ${err instanceof Error ? err.message : 'Test failed'}`,
          matchedSignals: [],
          checkedAt: new Date().toISOString()
        }
      }));
    } finally {
      setSlotInspecting((prev) => ({ ...prev, [slot]: false }));
    }
  };

  const handleTestDraftLink = async () => {
    const targetUrl = linkDraftUrl.trim();
    if (!targetUrl) {
      setLinkDraftError('कृपया जाँच करने से पहले URL दर्ज करें।');
      return;
    }
    const mappedSlot: OfficialLinkSlot =
      linkDraftType === 'direct_pdf'
        ? 'direct_pdf'
        : linkDraftType === 'application_portal'
        ? 'application_portal'
        : 'official_website';
    setLinkDraftInspecting(true);
    setLinkDraftError(null);
    try {
      const res = await inspectOfficialLinkDestination({
        url: targetUrl,
        slot: mappedSlot,
        title: titleHi || titleEn,
        slug,
        category,
        subcategory,
        tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean),
        organization: organizationHi || organizationEn,
        postName: postNameHi || postNameEn,
        advertisementNumber,
        sourceArticleUrl: officialSourceUrl
      });
      setLinkDraftInspection(res);
      if (!res.verified && (res.status === 'mismatch' || res.status === 'blocked_third_party')) {
        setLinkDraftError(res.reason);
      }
    } catch (err) {
      setLinkDraftError(err instanceof Error ? err.message : 'Link inspection failed.');
    } finally {
      setLinkDraftInspecting(false);
    }
  };

  const handleDiscoverOfficialLinks = async () => {
    if (!titleHi.trim() && !titleEn.trim() && !organizationHi.trim() && !organizationEn.trim()) {
      setErrorMsg('कृपया पहले Article Title या Department/Organization दर्ज करें।');
      return;
    }
    setDiscoveringLinks(true);
    setLinksFeedback(null);
    setDiscoveryLimitations([]);
    try {
      const result = await discoverPostOfficialLinks({
        title: titleHi || titleEn,
        slug,
        category,
        subcategory,
        tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean),
        organization: organizationHi || organizationEn,
        postName: postNameHi || postNameEn,
        advertisementNumber,
        sourceArticleUrl: officialSourceUrl,
        existingOfficialWebsiteUrl: officialWebsiteUrl,
        existingApplyUrl: officialApplicationUrl,
        existingPdfUrl: officialPdfUrl
      });
      setDiscoveryLimitations(result.limitations || []);
      const nextSlotResults: Partial<Record<OfficialLinkSlot, VerifiedLinkSlotResult>> = { ...slotResults };
      let filledCount = 0;

      // Never overwrite an already filled manual link when locked; fill empty slots ONLY with verified URLs!
      const applySlotIfAllowed = (
        slot: OfficialLinkSlot,
        currentVal: string,
        discovered: VerifiedLinkSlotResult
      ) => {
        const hasExistingManual = Boolean(currentVal.trim()) && manualLinksLocked;
        if (hasExistingManual) return;
        nextSlotResults[slot] = discovered;
        if (discovered.verified && discovered.finalUrl) {
          setPrimarySlotUrl(slot, discovered.finalUrl, true);
          filledCount += 1;
        }
      };

      applySlotIfAllowed('official_website', officialWebsiteUrl, result.officialWebsite);
      applySlotIfAllowed('application_portal', officialApplicationUrl, result.applyOnline);
      applySlotIfAllowed('direct_pdf', officialPdfUrl, result.notificationPdf);

      setSlotResults(nextSlotResults);
      if (filledCount > 0) {
        setLinksFeedback(
          `${filledCount} आधिकारिक लिंक वास्तविक गंतव्य निरीक्षण के बाद सत्यापित होकर भरे गए। जिन फ़ील्ड का सत्यापन नहीं हुआ वे खाली हैं ("Admin verification required")।`
        );
      } else {
        setLinksFeedback(
          'कोई नया स्वचालित रूप से सत्यापित लिंक नहीं मिला — अमान्य या असत्यापित लिंक नहीं जोड़ा गया। जिन फ़ील्ड की पुष्टि नहीं हुई उन्हें खाली रखा गया है ("Admin verification required")।'
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Official link discovery failed.');
    } finally {
      setDiscoveringLinks(false);
    }
  };

  const [seoTitle, setSeoTitle] = useState(existingPost?.seoTitle || '');
  const [seoDescription, setSeoDescription] = useState(existingPost?.seoDescription || '');
  const [focusKeywords, setFocusKeywords] = useState(existingPost?.focusKeywords || '');
  const [tagsInput, setTagsInput] = useState(
    Array.isArray(existingPost?.tags) ? existingPost!.tags!.join(', ') : ''
  );
  const [slug, setSlug] = useState(existingPost?.slug || '');
  const [faqs, setFaqs] = useState<PostFaqItem[]>(existingPost?.faqs || []);

  const [isSaving, setIsSaving] = useState(false);
  const [inlineImgOpen, setInlineImgOpen] = useState(false);
  const [inlineImgUrl, setInlineImgUrl] = useState('');
  const [inlineImgCaption, setInlineImgCaption] = useState('');
  const [aiBusyAction, setAiBusyAction] = useState<EditorAiAction | ArticlePartMode | 'recheck' | null>(null);
  const [aiStatusMsg, setAiStatusMsg] = useState<string | null>(null);
  const [recheckResult, setRecheckResult] = useState<{
    checkedAt: string;
    sourceChanged: boolean;
    summary: string;
    changes: { field: string; oldValue: string; newValue: string; supportingText: string }[];
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'none' | 'desktop' | 'mobile'>('none');

  const hiEditorRef = useRef<HTMLTextAreaElement>(null);

  const insertFormat = (snippet: string) => {
    const el = hiEditorRef.current;
    if (!el) {
      setFullContentHi((prev) => `${prev}\n${snippet}`);
      return;
    }
    const start = el.selectionStart || 0;
    const end = el.selectionEnd || 0;
    const next = fullContentHi.slice(0, start) + snippet + fullContentHi.slice(end);
    setFullContentHi(next);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + snippet.length, start + snippet.length);
    }, 0);
  };

  const handleInsertInlineImage = () => {
    const clean = inlineImgUrl.trim();
    if (!clean) return;
    const caption = inlineImgCaption.trim() || 'नोटिस छवि';
    insertFormat(`\n\n![${caption}|${caption}](${clean})\n\n`);
    setInlineImgUrl('');
    setInlineImgCaption('');
    setInlineImgOpen(false);
    setAiStatusMsg('छवि URL लेख में जोड़ दिया गया है। आप नीचे कैप्शन और टेक्स्ट को एडिट कर सकते हैं।');
  };

  const handleAiAssist = async (action: EditorAiAction) => {
    setErrorMsg(null);
    setAiStatusMsg(null);
    setAiBusyAction(action);
    try {
      const sourceContext = (existingPost?.sourceEvidence || [])
        .map((e) => `${e.field}: ${e.value} (${e.supportingText})`)
        .join('\n');
      const res = await runAiEditorAction({
        action,
        titleHi,
        titleEn,
        shortSummaryHi,
        contentHi: fullContentHi,
        category,
        sourceContext
      });
      if (!res.success || !res.result) {
        setErrorMsg(res.error || 'AI assist failed.');
        return;
      }
      if (action === 'regenerate_title') {
        if (res.result.titleHi) setTitleHi(res.result.titleHi);
        if (res.result.titleEn) setTitleEn(res.result.titleEn);
      } else {
        if (res.result.contentHi) setFullContentHi(res.result.contentHi);
        if (res.result.shortSummaryHi) setShortSummaryHi(res.result.shortSummaryHi);
      }
      setAdminConfirmedFacts(false);
      setAiStatusMsg(
        `AI update applied (${res.result.notes || action}). Please review the changes before saving or publishing.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI assist failed.');
    } finally {
      setAiBusyAction(null);
    }
  };

  const handleAppendPart = async (mode: ArticlePartMode) => {
    setErrorMsg(null);
    setAiStatusMsg(null);
    if (!titleHi.trim() && !titleEn.trim()) {
      setErrorMsg('Please enter an article title before generating continuation sections.');
      return;
    }
    setAiBusyAction(mode);
    try {
      const sourceContext = (existingPost?.sourceEvidence || [])
        .map((e) => `${e.field}: ${e.value} (${e.supportingText})`)
        .join('\n');
      const currentQuality = analyzeArticleQuality({
        category,
        titleHi,
        titleEn,
        shortSummaryHi,
        fullContentHi,
        fullContentEn,
        eligibility,
        requiredDocuments,
        howToApply,
        selectionProcess,
        faqs
      });
      const res = await generateArticlePart({
        topic: titleHi || titleEn,
        category,
        mode,
        stateScope,
        existingContentHi: fullContentHi,
        missingSections:
          mode === 'expand_missing'
            ? currentQuality.missingSections.map((s) => `${s.headingHi} (${s.headingEn})`)
            : undefined,
        sourceContext
      });
      if (!res.success || !res.result) {
        setErrorMsg(res.error || 'Could not generate continuation part. Existing content is untouched.');
        return;
      }
      const merged = mergeArticleParts(fullContentHi, res.result.sectionContentHi || '');
      const nextFaqs = mergeUniqueFaqs(faqs, res.result.additionalFaqs || [], 12);
      const addedFaqs = nextFaqs.length - faqs.length;
      setFullContentHi(merged.merged);
      if (addedFaqs > 0) setFaqs(nextFaqs);
      setAdminConfirmedFacts(false);
      setAiStatusMsg(
        `Safely merged ${merged.addedSectionsCount} new section(s)` +
          (merged.skippedDuplicateCount > 0 ? ` (${merged.skippedDuplicateCount} duplicate skipped)` : '') +
          (addedFaqs > 0 ? ` and ${addedFaqs} new FAQ(s)` : '') +
          '. Existing content was NOT overwritten. Please review before saving.'
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `${err.message} (Existing article content was NOT modified.)`
          : 'Could not generate part. Existing content was NOT modified.'
      );
    } finally {
      setAiBusyAction(null);
    }
  };

  const handleRecheckSource = async () => {
    if (!existingPost) return;
    setErrorMsg(null);
    setAiStatusMsg(null);
    setAiBusyAction('recheck');
    try {
      const res = await recheckOfficialSource({
        ...existingPost,
        officialSourceUrl: officialSourceUrl || existingPost.officialSourceUrl,
        officialWebsiteUrl: officialWebsiteUrl || existingPost.officialWebsiteUrl,
        officialPdfUrl: officialPdfUrl || existingPost.officialPdfUrl
      });
      if (!res.success) {
        setErrorMsg(res.error || 'Could not recheck official source.');
        return;
      }
      setRecheckResult({
        checkedAt: res.checkedAt || new Date().toISOString(),
        sourceChanged: Boolean(res.sourceChanged),
        summary: res.summary || '',
        changes: res.changes || []
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Source recheck failed.');
    } finally {
      setAiBusyAction(null);
    }
  };

  const buildPayload = (targetStatus: PublicationStatus): Partial<CmsPost> => {
    const explicitTags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const keywordTags = focusKeywords
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
    const mergedTags = Array.from(new Set([...explicitTags, ...keywordTags]))
      .map((t) => t.slice(0, 40))
      .slice(0, 20);

    const syncedLinks = syncManagedLinksToPostFields({
      links: managedLinks,
      lockManual: manualLinksLocked,
      existingEvidence: existingPost?.sourceEvidence || [],
      existingReviewFlags: existingPost?.reviewFlags || []
    });

    return {
      slug: slugify(slug || titleEn || titleHi),
      titleEn: (titleEn || titleHi).trim(),
      titleHi: titleHi.trim(),
      shortSummaryEn: shortSummaryEn.trim(),
      shortSummaryHi: shortSummaryHi.trim(),
      fullContentEn: fullContentEn.trim(),
      fullContentHi: fullContentHi.trim(),
      category,
      subcategory: subcategory.trim().slice(0, 80),
      stateScope,
      year: existingPost?.year || new Date().getFullYear(),
      featuredImageUrl: toFirestoreSafeImageUrl(featuredImageUrl) || featuredImageUrl.trim(),
      bannerWidth,
      bannerHeight,
      imageAltText: imageAltText.trim(),
      youtubeVideoUrl: youtubeVideoUrl.trim() ? normalizeYouTubeUrl(youtubeVideoUrl) : '',
      organizationEn: organizationEn.trim(),
      organizationHi: organizationHi.trim(),
      postNameEn: postNameEn.trim().slice(0, 240),
      postNameHi: postNameHi.trim().slice(0, 300),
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
      officialApplicationUrl: syncedLinks.officialApplicationUrl,
      officialWebsiteUrl: syncedLinks.officialWebsiteUrl,
      officialPdfUrl: syncedLinks.officialPdfUrl,
      importantInstructions: importantInstructions.trim(),
      officialSourceName: officialSourceName.trim(),
      officialSourceUrl: officialSourceUrl.trim(),
      lastVerifiedDate: lastVerifiedDate.trim(),
      seoTitle: seoTitle.trim(),
      seoDescription: seoDescription.trim(),
      focusKeywords: focusKeywords.trim(),
      tags: mergedTags,
      faqs: faqs.filter((f) => f.q.trim() && f.a.trim()),
      sourceEvidence: syncedLinks.sourceEvidence,
      reviewFlags: syncedLinks.reviewFlags,
      aiWarnings: existingPost?.aiWarnings || [],
      aiGenerated: existingPost?.aiGenerated || false,
      lastSourceCheckAt: recheckResult?.checkedAt || existingPost?.lastSourceCheckAt || '',
      sourceChangedFlag: recheckResult ? recheckResult.sourceChanged : existingPost?.sourceChangedFlag || false,
      sourceChangeSummary: recheckResult?.summary || existingPost?.sourceChangeSummary || '',
      publicationStatus: targetStatus
    };
  };

  const handleSubmit = async (targetStatus: PublicationStatus) => {
    setErrorMsg(null);
    if (!titleHi.trim() && !titleEn.trim()) {
      setErrorMsg('Please enter an article title (Hindi or English).');
      return;
    }

    if (youtubeVideoUrl.trim() && !getSafeYouTubeEmbedUrl(youtubeVideoUrl)) {
      setErrorMsg('कृपया मान्य YouTube वीडियो URL दर्ज करें (उदा. https://www.youtube.com/watch?v=VIDEO_ID) या इस फ़ील्ड को खाली छोड़ दें।');
      return;
    }

    if (editingLinkId !== null) {
      setErrorMsg('कृपया पहले खुली हुई लिंक एडिट फ़ॉर्म को Save Link करें या Cancel करें।');
      return;
    }

    for (const lnk of managedLinks) {
      if (!isSafeHttpUrl(lnk.url)) {
        setErrorMsg(`अमान्य या खाली लिंक URL पाया गया (${lnk.label || 'Important Link'})। कृपया Edit करके सही https:// URL डालें या Delete करें।`);
        return;
      }
    }

    const payload = buildPayload(targetStatus);
    const factualEdited =
      existingPost?.verificationStatus === 'verified' && hasFactualChanges(existingPost, payload);

    let finalVerification: CmsVerificationStatus = verificationStatus;
    if (factualEdited && !adminConfirmedFacts) {
      finalVerification = 'needs_review';
      setVerificationStatus('needs_review');
    }

    if (targetStatus === 'published') {
      if (!adminConfirmedFacts || finalVerification !== 'verified') {
        setErrorMsg(
          factualEdited
            ? 'Important factual details were edited. Please review the changes, check the confirmation box, and set Verification Status to Verified before publishing.'
            : 'Please verify official source details, set Verification Status to "Verified", and tick the Admin Confirmation box before publishing.'
        );
        return;
      }
      if (!isSafeHttpUrl(officialSourceUrl)) {
        setErrorMsg('A valid Official Source URL (https://...) is required before publishing.');
        return;
      }
      // Never auto-publish mismatched, third-party, or failed/unreachable links
      const postTags = tagsInput.split(',').map((t) => t.trim()).filter(Boolean);
      for (const lnk of managedLinks) {
        const vCheck = validateImportantLinkInput(
          { label: lnk.label, url: lnk.url, linkType: lnk.linkType },
          {
            category,
            subcategory,
            title: titleHi || titleEn,
            slug,
            tags: postTags,
            advertisementNumber,
            organization: organizationHi || organizationEn
          }
        );
        if (
          vCheck.validationCode === 'THIRD_PARTY_NEWS' ||
          vCheck.validationCode === 'RECRUITMENT_MISMATCH' ||
          vCheck.validationCode === 'ADVT_NUMBER_MISMATCH' ||
          vCheck.validationCode === 'TOPIC_MISMATCH'
        ) {
          setErrorMsg(`पब्लिश रोका गया — गलत/असंबंधित लिंक (${lnk.label}): ${vCheck.rejectionReason}`);
          return;
        }
      }
      for (const slotKey of ['official_website', 'application_portal', 'direct_pdf'] as OfficialLinkSlot[]) {
        const sRes = slotResults[slotKey];
        if (sRes && !sRes.verified && sRes.url && (sRes.status === 'mismatch' || sRes.status === 'blocked_third_party')) {
          setErrorMsg(`पब्लिश रोका गया — ${slotKey.replace(/_/g, ' ')} सत्यापन में विफल है: ${sRes.reason}`);
          return;
        }
      }
    }

    payload.verificationStatus = finalVerification;
    if (targetStatus === 'ready_for_approval' && finalVerification === 'unverified') {
      payload.verificationStatus = 'pending_verification';
    }

    setIsSaving(true);
    try {
      if (existingPost?.id) {
        await updateCmsPost(existingPost.id, payload, existingPost);
      } else {
        await createCmsPost(payload);
      }
      onSaved(targetStatus);
    } catch (err) {
      setErrorMsg(getSafeFirestoreErrorMessage(err, 'save-draft'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!existingPost?.id) return;
    setIsSaving(true);
    try {
      await deleteCmsPost(existingPost.id, existingPost.titleHi || existingPost.titleEn);
      onSaved('archived');
    } catch (err) {
      setErrorMsg(getSafeFirestoreErrorMessage(err, 'general'));
    } finally {
      setIsSaving(false);
    }
  };

  const factualChangedNotice =
    Boolean(existingPost) &&
    existingPost?.verificationStatus === 'verified' &&
    hasFactualChanges(existingPost, buildPayload(existingPost.publicationStatus));

  const warnings = existingPost?.aiWarnings || [];
  const evidence = existingPost?.sourceEvidence || [];
  const editHistory = existingPost?.editHistory || [];
  const profile = getPostContentProfile(category);
  const missingAudit = auditPostMissingInfo({
    category,
    titleHi,
    titleEn,
    shortSummaryHi,
    fullContentHi,
    fullContentEn,
    postNameEn,
    postNameHi,
    advertisementNumber,
    totalVacancies,
    salaryPayScale,
    applicationStartDate,
    applicationLastDate,
    examDate,
    admitCardDate,
    resultDate,
    eligibility,
    ageLimit,
    applicationFee,
    requiredDocuments,
    selectionProcess,
    howToApply,
    officialApplicationUrl,
    officialPdfUrl,
    officialWebsiteUrl,
    officialSourceUrl
  });
  const qualityReport = analyzeArticleQuality({
    category,
    titleHi,
    titleEn,
    shortSummaryHi,
    shortSummaryEn,
    fullContentHi,
    fullContentEn,
    eligibility,
    ageLimit,
    applicationFee,
    requiredDocuments,
    selectionProcess,
    howToApply,
    importantInstructions,
    applicationStartDate,
    applicationLastDate,
    examDate,
    admitCardDate,
    resultDate,
    totalVacancies,
    salaryPayScale,
    officialApplicationUrl,
    officialPdfUrl,
    officialWebsiteUrl,
    officialSourceUrl,
    seoTitle,
    seoDescription,
    focusKeywords,
    slug,
    featuredImageUrl,
    imageAltText,
    tags: tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean),
    faqs,
    verificationStatus,
    publicationStatus: existingPost?.publicationStatus || 'draft',
    sourceChangedFlag: recheckResult ? recheckResult.sourceChanged : existingPost?.sourceChangedFlag
  });
  const previewSteps = parseStructuredHowToApply(howToApply);
  const previewSummary = shortSummaryHi || shortSummaryEn;
  const previewBodyRaw = fullContentHi || fullContentEn;
  const previewBodyDeduped = previewBodyRaw.trim()
    ? deduplicateArticleContent(previewBodyRaw, {
        shortSummary: previewSummary,
        hasStructuredDates: Boolean(applicationStartDate || applicationLastDate || examDate),
        hasStructuredEligibility: Boolean(eligibility.trim()) && !isMissingConfirmationText(eligibility),
        hasStructuredAge: Boolean(ageLimit.trim()) && !isMissingConfirmationText(ageLimit),
        hasStructuredFee: Boolean(applicationFee.trim()) && !isMissingConfirmationText(applicationFee),
        hasStructuredDocs: Boolean(requiredDocuments.trim()) && !isMissingConfirmationText(requiredDocuments),
        hasStructuredSelection: Boolean(selectionProcess.trim()) && !isMissingConfirmationText(selectionProcess),
        hasStructuredHowToApply: previewSteps.length > 0,
        hasStructuredOfficialLinks:
          managedLinks.some((l) => isSafeHttpUrl(l.url)) ||
          isSafeHttpUrl(officialApplicationUrl) ||
          isSafeHttpUrl(officialPdfUrl) ||
          isSafeHttpUrl(officialWebsiteUrl),
        hasStructuredFaqs: faqs.some((f) => f.q?.trim() && f.a?.trim()),
        structuredRawTexts: {
          dates: [applicationStartDate, applicationLastDate, examDate].filter(Boolean).join(' '),
          eligibility,
          docs: requiredDocuments,
          howToApply,
          selection: selectionProcess
        }
      })
    : '';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-xl font-extrabold text-slate-900">
              {existingPost ? 'Edit Article' : 'Create New Post'}
            </h2>
            {existingPost?.aiGenerated && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-[11px] font-bold text-[#0B235B]">
                <Sparkles className="w-3 h-3" /> AI Draft
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Every section is editable. Only verified posts with an official source URL can be published.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {existingPost?.id && (
            <button
              type="button"
              disabled={aiBusyAction !== null}
              onClick={handleRecheckSource}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-bold text-[#0B235B] cursor-pointer disabled:opacity-60"
            >
              {aiBusyAction === 'recheck' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>Recheck Official Source</span>
            </button>
          )}
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            Back to List
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-800">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {aiStatusMsg && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{aiStatusMsg}</span>
        </div>
      )}

      {factualChangedNotice && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            <strong>Re-verification Required:</strong> Important factual details changed on a verified post. Please review all fields and re-confirm verification before publishing.
          </span>
        </div>
      )}

      {/* Source Updated Warning */}
      {recheckResult && (
        <div
          className={`p-4 rounded-xl border text-xs space-y-2 ${
            recheckResult.sourceChanged
              ? 'bg-amber-50 border-amber-300 text-amber-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <p className="font-extrabold flex items-center gap-1.5">
            {recheckResult.sourceChanged ? (
              <AlertTriangle className="w-4 h-4 text-amber-600" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            )}
            <span>
              {recheckResult.sourceChanged
                ? 'Source Updated — Admin Review Required (Live article NOT modified automatically)'
                : 'No factual changes detected on the official source.'}
            </span>
          </p>
          {recheckResult.summary && <p>{recheckResult.summary}</p>}
          {recheckResult.changes.length > 0 && (
            <div className="space-y-1.5 pt-1">
              {recheckResult.changes.map((c, idx) => (
                <div key={idx} className="bg-white/90 border border-amber-200 rounded-lg p-2.5">
                  <p className="font-bold text-slate-900">{c.field}</p>
                  <p className="text-slate-600">
                    Old: <span className="line-through">{c.oldValue || '—'}</span> → New:{' '}
                    <span className="font-bold text-amber-800">{c.newValue}</span>
                  </p>
                  {c.supportingText && (
                    <p className="text-[11px] text-slate-500 mt-0.5 italic">"{c.supportingText}"</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* AI Warnings Panel */}
      {warnings.length > 0 && (
        <section className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2">
          <h3 className="text-xs font-extrabold text-amber-900 uppercase tracking-wide flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <span>Accuracy Warnings ({warnings.length}) — Check Before Publishing</span>
          </h3>
          <ul className="list-disc ml-5 space-y-1 text-xs text-amber-900">
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </section>
      )}

      {/* AI Assist Toolbar */}
      <section className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-[#0B235B] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            <span>AI Writing Assist (never auto-publishes):</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'expand_to_longform', label: 'Expand to Long-Form' },
                { id: 'regenerate_article', label: 'Regenerate Article' },
                { id: 'regenerate_title', label: 'Regenerate Title' },
                { id: 'improve_hindi', label: 'Improve Hindi' },
                { id: 'correct_grammar', label: 'Correct Grammar' }
              ] as { id: EditorAiAction; label: string }[]
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                disabled={aiBusyAction !== null}
                onClick={() => handleAiAssist(btn.id)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer disabled:opacity-60 ${
                  btn.id === 'expand_to_longform'
                    ? 'bg-[#0B235B] hover:bg-blue-800 border-[#0B235B] text-white'
                    : 'bg-slate-100 hover:bg-blue-50 border-slate-300 text-slate-800'
                }`}
              >
                {aiBusyAction === btn.id && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>{btn.label}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
          <span className="text-[11px] font-bold text-slate-600 mr-1">
            Safe Multi-Part Append (keeps existing text intact):
          </span>
          <button
            type="button"
            disabled={aiBusyAction !== null || qualityReport.missingSections.length === 0}
            onClick={() => handleAppendPart('expand_missing')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[11px] font-bold text-[#0B235B] cursor-pointer disabled:opacity-50"
          >
            {aiBusyAction === 'expand_missing' && <Loader2 className="w-3 h-3 animate-spin" />}
            <span>+ Missing Sections ({qualityReport.missingSections.length})</span>
          </button>
          <button
            type="button"
            disabled={aiBusyAction !== null}
            onClick={() => handleAppendPart('part2')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-300 text-[11px] font-bold text-slate-700 cursor-pointer disabled:opacity-50"
          >
            {aiBusyAction === 'part2' && <Loader2 className="w-3 h-3 animate-spin" />}
            <span>+ Part 2 (Docs/Steps)</span>
          </button>
          <button
            type="button"
            disabled={aiBusyAction !== null}
            onClick={() => handleAppendPart('part3')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-300 text-[11px] font-bold text-slate-700 cursor-pointer disabled:opacity-50"
          >
            {aiBusyAction === 'part3' && <Loader2 className="w-3 h-3 animate-spin" />}
            <span>+ Part 3 (Status/FAQs)</span>
          </button>
        </div>
      </section>

      {/* Live Quality, Length, Section & SEO Audit Card */}
      <section className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-1 rounded-lg bg-[#0B235B] text-yellow-400 text-[11px] font-extrabold uppercase tracking-wide">
              {profile.badgeEn}
            </span>
            <span className={`px-2 py-0.5 rounded border text-[10px] font-extrabold ${qualityReport.verificationBadge.colorClass}`}>
              {qualityReport.verificationBadge.code}
            </span>
            <span className="text-xs font-bold text-slate-700">
              Fields: {missingAudit.readinessPercent}% · Sections: {qualityReport.sectionCoveragePercent}%
            </span>
          </div>
          <span className="text-[11px] text-slate-500">
            Diagnostic only — never auto-fills or invents missing official facts.
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
          <div className="p-2.5 rounded-xl bg-white border border-slate-200">
            <span className="block text-[10px] font-bold text-slate-500 uppercase">Word Count</span>
            <span className="text-sm font-extrabold text-slate-900 tabular-nums">
              {qualityReport.wordCount.toLocaleString('en-IN')}
            </span>
            <span className="block text-[10px] text-slate-500">
              Target {qualityReport.targetMinWords.toLocaleString('en-IN')}–{qualityReport.targetMaxWords.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-white border border-slate-200">
            <span className="block text-[10px] font-bold text-slate-500 uppercase">Characters</span>
            <span className="text-sm font-extrabold text-slate-900 tabular-nums">
              {qualityReport.charCount.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-white border border-slate-200">
            <span className="block text-[10px] font-bold text-slate-500 uppercase">Reading Time</span>
            <span className="text-sm font-extrabold text-slate-900 tabular-nums">
              {qualityReport.readingMinutes} min
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-white border border-slate-200">
            <span className="block text-[10px] font-bold text-slate-500 uppercase">Article Sections</span>
            <span className="text-sm font-extrabold text-slate-900 tabular-nums">
              {qualityReport.presentSections.length} / {qualityReport.presentSections.length + qualityReport.missingSections.length}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-white border border-slate-200">
            <span className="block text-[10px] font-bold text-slate-500 uppercase">Official Sources</span>
            <span className={`text-sm font-extrabold ${qualityReport.hasOfficialSource ? 'text-emerald-700' : 'text-rose-700'}`}>
              {qualityReport.hasOfficialSource ? 'Added' : 'Missing'}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-white border border-slate-200">
            <span className="block text-[10px] font-bold text-slate-500 uppercase">SEO Status</span>
            <span className="text-sm font-extrabold text-[#0B235B]">
              {qualityReport.seoStatus.score}% ({qualityReport.seoStatus.label})
            </span>
            <span className="block text-[10px] text-slate-500">
              FAQs: {qualityReport.faqCount} {qualityReport.seoStatus.faqSchemaReady ? '· Schema Ready' : ''}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <span
            className={`px-2.5 py-1 rounded-lg border font-bold ${
              qualityReport.lengthStatus === 'comprehensive' || qualityReport.lengthStatus === 'good'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : qualityReport.lengthStatus === 'partial'
                ? 'bg-amber-50 text-amber-900 border-amber-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            {qualityReport.lengthLabelHi}
          </span>
          {qualityReport.seoStatus.issues.length > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700">
              <strong>SEO:</strong> {qualityReport.seoStatus.issues.slice(0, 4).join(', ')}
            </span>
          )}
        </div>

        {qualityReport.missingSections.length > 0 && (
          <div className="text-xs text-slate-800 bg-white border border-slate-200 rounded-xl p-2.5">
            <strong className="font-bold text-[#0B235B]">
              Missing Guide Sections ({qualityReport.missingSections.length}):{' '}
            </strong>
            <span>{qualityReport.missingSections.map((s) => s.headingHi).join(' · ')}</span>
          </div>
        )}

        {missingAudit.missingImportant.length > 0 ? (
          <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
            <strong className="font-bold">Missing Key Fields ({missingAudit.missingImportant.length}): </strong>
            <span>{missingAudit.missingImportant.map((m) => m.labelEn).join(', ')}</span>
          </div>
        ) : (
          <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 font-semibold">
            All key fields for {profile.badgeEn} have content. Still verify every fact against the official source before publishing.
          </div>
        )}
        {missingAudit.placeholderFieldLabels.length > 0 && (
          <div className="text-[11px] text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
            <strong>Marked &ldquo;Official confirmation not available&rdquo;:</strong>{' '}
            {missingAudit.placeholderFieldLabels.join(', ')}
          </div>
        )}
      </section>

      {/* 1. Basic & Article Editor */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <h3 className="text-sm font-extrabold text-[#0B235B] uppercase tracking-wide">
          1. Article Content &amp; Titles
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Title (Hindi — Main Reader Headline)</label>
            <input
              type="text"
              value={titleHi}
              onChange={(e) => setTitleHi(e.target.value)}
              placeholder="हिंदी में स्पष्ट और सटीक शीर्षक लिखें"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Title (English — SEO / Default View) *</label>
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
            <label className={labelCls}>Category *</label>
            <select value={category} onChange={(e) => setCategory(e.target.value as CategoryType)} className={inputCls}>
              {CATEGORY_OPTIONS.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Subcategory / Update Stage (optional)</label>
            <input
              type="text"
              value={subcategory}
              onChange={(e) => setSubcategory(e.target.value)}
              placeholder="e.g., OTR / Renewal / Admit Card / Result / DV"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Coverage Scope</label>
            <select value={stateScope} onChange={(e) => setStateScope(e.target.value as StateScope)} className={inputCls}>
              <option value="Bihar">Bihar</option>
              <option value="Central">Central</option>
              <option value="All India">All India</option>
              <option value="State Specific">State Specific</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Related Topic Tags (comma separated, max 20)</label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="e.g., nsp, otr, renewal, bihar-police, admit-card"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Short Description (Hindi)</label>
            <textarea rows={2} value={shortSummaryHi} onChange={(e) => setShortSummaryHi(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Short Description (English)</label>
            <textarea rows={2} value={shortSummaryEn} onChange={(e) => setShortSummaryEn(e.target.value)} className={inputCls} />
          </div>

          <div className="md:col-span-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className={labelCls}>Full Hindi Article Editor (मुख्य हिंदी लेख)</label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'H2 शीर्षक', snippet: '\n\n## नया मुख्य शीर्षक\n' },
                  { label: 'H3', snippet: '\n### उप-शीर्षक\n' },
                  { label: 'Bold', snippet: '**महत्वपूर्ण**' },
                  { label: 'Italic', snippet: '*नोट*' },
                  { label: 'Bullet', snippet: '\n- बिंदु 1\n- बिंदु 2\n' },
                  { label: 'Steps', snippet: '\n1. चरण 1\n2. चरण 2\n' },
                  {
                    label: 'Table',
                    snippet:
                      '\n\n| विवरण | जानकारी |\n| --- | --- |\n| पद / योजना | विवरण लिखें |\n| पात्रता | विवरण लिखें |\n| अंतिम तिथि | DD-MM-YYYY |\n\n'
                  },
                  {
                    label: 'Info Box',
                    snippet: '\n\n> **महत्वपूर्ण नोट:** यहाँ पाठकों के लिए मुख्य अपडेट या निर्देश लिखें।\n\n'
                  },
                  { label: 'Link', snippet: '[आधिकारिक पोर्टल](https://example.gov.in)' },
                  { label: 'Image URL', snippet: '\n\n![छवि विवरण|कैप्शन लिखें](https://example.com/notice.webp)\n\n' },
                  { label: 'Job Template', snippet: `\n\n${getJobArticleTemplate()}\n` },
                  { label: 'Scholarship Template', snippet: `\n\n${getScholarshipArticleTemplate()}\n` },
                  { label: 'Admission Template', snippet: `\n\n${getAdmissionArticleTemplate()}\n` },
                  { label: 'Scheme Template', snippet: `\n\n${getSchemeArticleTemplate()}\n` },
                  { label: 'Service Template', snippet: `\n\n${getOnlineServiceArticleTemplate()}\n` },
                  { label: 'Follow-Up Template', snippet: `\n\n${getFollowUpUpdateTemplate()}\n` }
                ].map((tool) => (
                  <button
                    key={tool.label}
                    type="button"
                    onClick={() => insertFormat(tool.snippet)}
                    className="px-2 py-1 rounded-md bg-slate-100 hover:bg-blue-50 border border-slate-300 text-[11px] font-bold text-slate-700 cursor-pointer"
                  >
                    {tool.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setInlineImgOpen((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0B235B] hover:bg-[#071535] text-white text-[11px] font-bold cursor-pointer"
                >
                  <Upload className="w-3 h-3 text-yellow-400" />
                  <span>+ Image URL</span>
                </button>
              </div>
            </div>
            {inlineImgOpen && (
              <div className="mb-2 p-3 rounded-xl bg-slate-50 border border-slate-300 space-y-2">
                <FreeImageManager
                  value={inlineImgUrl}
                  onChange={setInlineImgUrl}
                  label="Insert Article Image (HTTPS URL or /public/images/ Asset)"
                  compact
                />
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={inlineImgCaption}
                    onChange={(e) => setInlineImgCaption(e.target.value)}
                    placeholder="छवि कैप्शन (Optional)"
                    className={`${inputCls} flex-1`}
                  />
                  <button
                    type="button"
                    disabled={!inlineImgUrl.trim()}
                    onClick={handleInsertInlineImage}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    Insert into Article
                  </button>
                </div>
              </div>
            )}
            <textarea
              ref={hiEditorRef}
              rows={12}
              value={fullContentHi}
              onChange={(e) => setFullContentHi(e.target.value)}
              placeholder="## संक्षिप्त परिचय&#10;हिंदी में सरल और सटीक लेख...&#10;&#10;| विवरण | जानकारी |&#10;| --- | --- |&#10;| अंतिम तिथि | आधिकारिक अधिसूचना देखें |"
              className={`${inputCls} font-medium leading-relaxed`}
            />
            <p className="text-[11px] text-slate-500">
              नियम: तिथियां, योग्यता, दस्तावेज़ और आवेदन प्रक्रिया नीचे अलग फ़ील्ड में भरें ताकि लेख में जानकारी दोहराई (Duplicate) न जाए। फ़ॉर्मेटिंग: <code>## H2</code>, <code>### H3</code>, <code>**बोल्ड**</code>, <code>| तालिका |</code>, <code>&gt; इन्फो बॉक्स</code>, <code>Step 1: ...</code>।
            </p>
          </div>

          <div className="md:col-span-2">
            <label className={labelCls}>Full English Article (optional)</label>
            <textarea rows={4} value={fullContentEn} onChange={(e) => setFullContentEn(e.target.value)} className={inputCls} />
          </div>

          <div className="md:col-span-2 space-y-1.5">
            <FreeImageManager
              value={featuredImageUrl}
              onChange={handleFeaturedImageChange}
              label="Featured Banner / Thumbnail (1280×720 / 16:9 — HTTPS URL या Existing /public/images/ Assets)"
              altText={imageAltText || titleEn || titleHi || 'Featured image preview'}
              onSelectLocal={(_path, label) => {
                if (!imageAltText) setImageAltText(label);
              }}
            />
            <p className="text-[11px] text-slate-500">
              सुझावित आकार: <strong>1280×720 (16:9)</strong>। खाली छोड़ने या न बदलने पर मौजूदा Banner सुरक्षित रहेगा।
              {bannerWidth && bannerHeight ? ` · वर्तमान माप: ${bannerWidth}×${bannerHeight}` : ''}
            </p>
          </div>

          <div className="md:col-span-2">
            <label className={labelCls}>Featured Image ALT Text (SEO)</label>
            <input
              type="text"
              value={imageAltText}
              onChange={(e) => setImageAltText(e.target.value)}
              placeholder="Describe the image clearly for search engines"
              className={inputCls}
            />
          </div>

          <div className="md:col-span-2 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="admin-youtube-video-url" className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Youtube className="w-3.5 h-3.5 text-[#CC0000]" />
                <span>YouTube Video URL (Optional)</span>
              </label>
              {youtubeVideoUrl.trim() && (
                <button
                  type="button"
                  onClick={() => setYoutubeVideoUrl('')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-bold text-slate-700 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  <span>Remove Video</span>
                </button>
              )}
            </div>
            <input
              id="admin-youtube-video-url"
              type="url"
              value={youtubeVideoUrl}
              onChange={(e) => setYoutubeVideoUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=VIDEO_ID"
              className={inputCls}
            />
            {youtubeVideoUrl.trim() && !getSafeYouTubeEmbedUrl(youtubeVideoUrl) && (
              <p className="text-[11px] font-bold text-red-700 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>कृपया मान्य YouTube लिंक दर्ज करें (youtube.com/watch?v=... या youtu.be/...)।</span>
              </p>
            )}
            {getSafeYouTubeEmbedUrl(youtubeVideoUrl) && (
              <div className="w-full max-w-md aspect-video rounded-xl overflow-hidden border border-slate-300 bg-[#071535]">
                <iframe
                  src={getSafeYouTubeEmbedUrl(youtubeVideoUrl)!}
                  title={titleHi || titleEn || 'YouTube Video Preview'}
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                  sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="w-full h-full border-0 block"
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. Key Facts & Dates (labels adapt by category; all existing legacy values stay visible) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-[#0B235B] uppercase tracking-wide">
            2. {profile.badgeEn} Details, Dates &amp; Eligibility
          </h3>
          <span className="text-[11px] text-slate-500">
            Leave unconfirmed fields empty — do not guess values.
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className={labelCls}>Organization / Board (EN)</label>
            <input type="text" value={organizationEn} onChange={(e) => setOrganizationEn(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Organization / Board (HI)</label>
            <input type="text" value={organizationHi} onChange={(e) => setOrganizationHi(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>{profile.fields.advertisementNumber.labelEn}</label>
            <input
              type="text"
              value={advertisementNumber}
              onChange={(e) => setAdvertisementNumber(e.target.value)}
              placeholder={profile.fields.advertisementNumber.placeholderEn || ''}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{profile.fields.postName.labelEn}</label>
            <input
              type="text"
              value={postNameEn}
              onChange={(e) => setPostNameEn(e.target.value)}
              placeholder={profile.fields.postName.placeholderEn || ''}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{profile.fields.postName.labelHi}</label>
            <input type="text" value={postNameHi} onChange={(e) => setPostNameHi(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>{profile.fields.totalVacancies.labelEn}</label>
            <input
              type="text"
              value={totalVacancies}
              onChange={(e) => setTotalVacancies(e.target.value)}
              placeholder={profile.fields.totalVacancies.placeholderEn || ''}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{profile.fields.salaryPayScale.labelEn}</label>
            <input
              type="text"
              value={salaryPayScale}
              onChange={(e) => setSalaryPayScale(e.target.value)}
              placeholder={profile.fields.salaryPayScale.placeholderEn || ''}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{profile.fields.applicationStartDate.labelEn}</label>
            <input type="text" value={applicationStartDate} onChange={(e) => setApplicationStartDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>{profile.fields.applicationLastDate.labelEn}</label>
            <input type="text" value={applicationLastDate} onChange={(e) => setApplicationLastDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>{profile.fields.examDate.labelEn}</label>
            <input type="text" value={examDate} onChange={(e) => setExamDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>{profile.fields.admitCardDate.labelEn}</label>
            <input type="text" value={admitCardDate} onChange={(e) => setAdmitCardDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>{profile.fields.resultDate.labelEn}</label>
            <input type="text" value={resultDate} onChange={(e) => setResultDate(e.target.value)} className={inputCls} />
          </div>
          {(profile.fields.ageLimit.showByDefault || ageLimit.trim()) && (
            <div className="sm:col-span-2 lg:col-span-3">
              <label className={labelCls}>{profile.fields.ageLimit.labelEn}</label>
              <input type="text" value={ageLimit} onChange={(e) => setAgeLimit(e.target.value)} className={inputCls} />
            </div>
          )}
          <div className="sm:col-span-2 lg:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>{profile.fields.eligibility.labelEn}</label>
              <textarea
                rows={3}
                value={eligibility}
                onChange={(e) => setEligibility(e.target.value)}
                placeholder={profile.fields.eligibility.placeholderEn || ''}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>{profile.fields.applicationFee.labelEn}</label>
              <textarea
                rows={3}
                value={applicationFee}
                onChange={(e) => setApplicationFee(e.target.value)}
                placeholder={profile.fields.applicationFee.placeholderEn || ''}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>{profile.fields.requiredDocuments.labelEn}</label>
              <textarea
                rows={3}
                value={requiredDocuments}
                onChange={(e) => setRequiredDocuments(e.target.value)}
                placeholder={profile.fields.requiredDocuments.placeholderEn || 'One per line'}
                className={inputCls}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. Selection / Payment, How to Apply & Official Links */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <h3 className="text-sm font-extrabold text-[#0B235B] uppercase tracking-wide">
          3. {profile.type === 'scholarship' || profile.type === 'scheme' ? 'Verification, Payment, How to Apply & Links' : 'Selection, How to Apply & Official Links'}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>{profile.fields.selectionProcess.labelEn}</label>
            <textarea
              rows={4}
              value={selectionProcess}
              onChange={(e) => setSelectionProcess(e.target.value)}
              placeholder={profile.fields.selectionProcess.placeholderEn || ''}
              className={inputCls}
            />
          </div>
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="text-xs font-bold text-slate-700">{profile.fields.howToApply.labelEn}</label>
              <button
                type="button"
                onClick={() => {
                  if (!howToApply.trim()) {
                    setHowToApply(getHowToApplyTemplate(profile.type));
                  }
                }}
                className="text-[11px] font-bold text-[#0B235B] hover:underline cursor-pointer"
                title="Insert blank numbered step structure (only when empty)"
              >
                Insert Step Template
              </button>
            </div>
            <textarea
              rows={4}
              value={howToApply}
              onChange={(e) => setHowToApply(e.target.value)}
              placeholder="One concise verified step per line"
              className={inputCls}
            />
          </div>
          <div className="md:col-span-2 rounded-xl border border-blue-200 bg-blue-50/40 p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h4 className="text-xs sm:text-sm font-extrabold text-[#0B235B] flex items-center gap-1.5">
                  <Link2 className="w-4 h-4" />
                  <span>Important Links Manager (महत्वपूर्ण आधिकारिक लिंक)</span>
                </h4>
                <p className="text-[11px] text-slate-600">
                  हर लिंक को मैनुअली Edit / Delete करें या नया लिंक जोड़ें। Manual Edit किए गए लिंक को AI overwrite नहीं करेगा।
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setManualLinksLocked((prev) => !prev)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    manualLinksLocked
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : 'bg-white border-slate-300 text-slate-700'
                  }`}
                  title="Toggle AI overwrite protection for Important Links"
                >
                  {manualLinksLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  <span>{manualLinksLocked ? 'Protected (AI Locked)' : 'Auto Mode'}</span>
                </button>
                <button
                  type="button"
                  disabled={discoveringLinks}
                  onClick={handleDiscoverOfficialLinks}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {discoveringLinks ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                  <span>{discoveringLinks ? 'Checking Portals...' : 'Discover & Verify Links'}</span>
                </button>
                <button
                  type="button"
                  onClick={openAddLink}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B235B] hover:bg-[#071535] text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add New Link</span>
                </button>
              </div>
            </div>

            {discoveryLimitations.length > 0 && (
              <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-950 space-y-1">
                {discoveryLimitations.map((lim, i) => (
                  <p key={i}>• {lim}</p>
                ))}
              </div>
            )}

            {/* 3 Dedicated Editable Official Link Fields (Independent per post) */}
            <div className="grid grid-cols-1 gap-3">
              {(
                [
                  {
                    slot: 'official_website' as OfficialLinkSlot,
                    label: 'Official Website URL (आधिकारिक वेबसाइट)',
                    value: officialWebsiteUrl,
                    placeholder: 'https://bpssc.bihar.gov.in/'
                  },
                  {
                    slot: 'application_portal' as OfficialLinkSlot,
                    label: 'Apply Online URL (ऑनलाइन आवेदन पोर्टल)',
                    value: officialApplicationUrl,
                    placeholder: 'https://...'
                  },
                  {
                    slot: 'direct_pdf' as OfficialLinkSlot,
                    label: 'Notification PDF URL (अधिसूचना / विज्ञापन PDF)',
                    value: officialPdfUrl,
                    placeholder: 'https://.../notification.pdf'
                  }
                ] as const
              ).map((field) => {
                const res = slotResults[field.slot];
                const isBusy = Boolean(slotInspecting[field.slot]);
                const hasUrl = Boolean(field.value.trim());
                return (
                  <div
                    key={field.slot}
                    className={`p-3 rounded-xl border bg-white space-y-2 ${
                      res?.verified
                        ? 'border-emerald-300'
                        : res && (res.status === 'mismatch' || res.status === 'blocked_third_party')
                        ? 'border-red-300 bg-red-50/20'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-extrabold text-slate-800">{field.label}</label>
                      {res?.verified ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-800">
                          Verified
                        </span>
                      ) : res?.status === 'blocked_third_party' ? (
                        <span className="px-2 py-0.5 rounded bg-red-50 border border-red-200 text-[10px] font-bold text-red-700">
                          Blocked (Third-Party)
                        </span>
                      ) : res?.status === 'mismatch' ? (
                        <span className="px-2 py-0.5 rounded bg-red-50 border border-red-200 text-[10px] font-bold text-red-700">
                          Mismatch
                        </span>
                      ) : res?.status === 'unreachable' ? (
                        <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-300 text-[10px] font-bold text-amber-900">
                          Unreachable · Admin verification required
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-600">
                          Admin verification required
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        value={field.value}
                        onChange={(e) => setPrimarySlotUrl(field.slot, e.target.value)}
                        placeholder={field.placeholder}
                        className={inputCls}
                      />
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy || !hasUrl}
                          onClick={() => handleTestPrimarySlot(field.slot)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-bold text-[#0B235B] cursor-pointer disabled:opacity-50"
                        >
                          {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ExternalLink className="w-3.5 h-3.5" />}
                          <span>Test Link</span>
                        </button>
                        {hasUrl && (
                          <button
                            type="button"
                            onClick={() => setPrimarySlotUrl(field.slot, '')}
                            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-xs font-bold text-red-700 cursor-pointer"
                            title="Clear / Delete URL"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                    {res && (
                      <div className="text-[11px] text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 space-y-0.5">
                        {res.destinationTitle && (
                          <p className="font-bold text-slate-900">
                            Destination Title: <span className="font-semibold">{res.destinationTitle}</span>
                          </p>
                        )}
                        <p className={res.verified ? 'text-emerald-800 font-semibold' : 'text-amber-900 font-medium'}>
                          {res.reason}
                        </p>
                        {(res.domain || res.httpStatus || res.matchedSignals.length > 0) && (
                          <p className="text-[10px] text-slate-500">
                            {[
                              res.domain ? `Domain: ${res.domain}` : '',
                              res.httpStatus ? `HTTP ${res.httpStatus}` : '',
                              res.inspectedContentType && res.inspectedContentType !== 'unknown'
                                ? `Type: ${res.inspectedContentType.toUpperCase()}`
                                : '',
                              ...res.matchedSignals
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {linksFeedback && (
              <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
                {linksFeedback}
              </div>
            )}

            {editingLinkId !== null && (
              <div className="p-3.5 rounded-xl bg-white border-2 border-[#0B235B] space-y-3">
                <p className="text-xs font-extrabold text-[#0B235B]">
                  {editingLinkId === 'new' ? 'Add New Official Link (नया लिंक जोड़ें)' : 'Edit Official Link (लिंक बदलें)'}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className={labelCls}>Link Title / Label</label>
                    <input
                      type="text"
                      value={linkDraftLabel}
                      onChange={(e) => setLinkDraftLabel(e.target.value)}
                      placeholder="उदा. BSEB Class 12 Model Paper PDF"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Link URL (https://...) *</label>
                    <input
                      type="url"
                      value={linkDraftUrl}
                      onChange={(e) => {
                        setLinkDraftUrl(e.target.value);
                        setLinkDraftError(null);
                      }}
                      placeholder="https://biharboardonline.bihar.gov.in/..."
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Link Type</label>
                    <select
                      value={linkDraftType}
                      onChange={(e) => setLinkDraftType(e.target.value as ManualLinkType)}
                      className={inputCls}
                    >
                      {MANUAL_LINK_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.labelEn} ({opt.labelHi})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {linkDraftError && (
                  <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs font-bold text-red-700 flex items-start gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{linkDraftError}</span>
                  </div>
                )}

                {linkDraftCheck && linkDraftCheck.valid && (
                  <div
                    className={`px-3 py-2 rounded-lg border text-xs space-y-1 ${
                      linkDraftCheck.isTopicRelevant && !linkDraftCheck.isLabelMismatched && linkDraftCheck.isOfficialDomain
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-amber-50 border-amber-300 text-amber-950'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-bold">
                      <span>Domain: {linkDraftCheck.domain}</span>
                      <span>{linkDraftCheck.isOfficialDomain ? 'Official (.gov/.nic/.ac)' : 'Non-Official Domain'}</span>
                      <span>{linkDraftCheck.isDirectPdf ? 'Direct PDF' : 'Webpage / Portal'}</span>
                      <span>Topic Check ({linkDraftCheck.topicKind.replace(/_/g, ' ')}): {linkDraftCheck.isTopicRelevant ? 'Match' : 'Mismatch!'}</span>
                    </div>
                    {linkDraftCheck.warnings.map((w, wi) => (
                      <p key={wi} className="text-[11px] font-medium">• {w}</p>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleCheckLinkDraft}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-bold text-[#0B235B] cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Verify Domain &amp; Topic</span>
                    </button>
                    <button
                      type="button"
                      disabled={linkDraftInspecting || !linkDraftUrl.trim()}
                      onClick={handleTestDraftLink}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-xs font-bold text-indigo-800 cursor-pointer disabled:opacity-50"
                    >
                      {linkDraftInspecting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ExternalLink className="w-3.5 h-3.5" />}
                      <span>Test Link</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={cancelLinkDraft}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveLinkDraft}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Save Link</span>
                    </button>
                  </div>
                </div>
                {linkDraftInspection && (
                  <div
                    className={`px-3 py-2 rounded-lg border text-xs space-y-0.5 ${
                      linkDraftInspection.verified
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-amber-50 border-amber-300 text-amber-950'
                    }`}
                  >
                    <p className="font-bold">
                      Destination Title: {linkDraftInspection.destinationTitle || '—'} ({linkDraftInspection.verified ? 'Verified' : 'Admin verification required'})
                    </p>
                    <p className="text-[11px]">{linkDraftInspection.reason}</p>
                  </div>
                )}
              </div>
            )}

            {managedLinks.length === 0 ? (
              <p className="text-xs text-slate-500 bg-white border border-dashed border-slate-300 rounded-xl p-3">
                अभी कोई Official Link जुड़ा नहीं है। नया लिंक जोड़ने के लिए "Add New Link" पर क्लिक करें।
              </p>
            ) : (
              <div className="space-y-2">
                {managedLinks.map((lnk) => {
                  const v = validateImportantLinkInput(
                    { label: lnk.label, url: lnk.url, linkType: lnk.linkType },
                    {
                      category,
                      subcategory,
                      title: titleHi || titleEn,
                      slug,
                      tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean),
                      advertisementNumber,
                      organization: organizationHi || organizationEn
                    }
                  );
                  return (
                    <div
                      key={lnk.id}
                      className={`p-3 rounded-xl bg-white border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                        !v.valid || !v.isTopicRelevant ? 'border-amber-300 bg-amber-50/30' : 'border-slate-200'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs sm:text-sm font-extrabold text-slate-900 break-words">
                            {lnk.label}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-bold text-slate-700">
                            {getManualLinkTypeLabel(lnk.linkType)}
                          </span>
                          {lnk.protected && (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-800 inline-flex items-center gap-0.5">
                              <Lock className="w-2.5 h-2.5" /> Manual
                            </span>
                          )}
                          {!v.isTopicRelevant && (
                            <span
                              title={v.rejectionReason || undefined}
                              className="px-2 py-0.5 rounded bg-red-50 border border-red-200 text-[10px] font-bold text-red-700 inline-flex items-center gap-0.5"
                            >
                              <AlertTriangle className="w-2.5 h-2.5" />{' '}
                              {v.validationCode === 'RECRUITMENT_MISMATCH'
                                ? 'Wrong Recruitment'
                                : v.validationCode === 'ADVT_NUMBER_MISMATCH'
                                ? 'Wrong Advt No.'
                                : v.validationCode === 'THIRD_PARTY_NEWS'
                                ? 'Third-Party Site'
                                : 'Topic Mismatch'}
                            </span>
                          )}
                          {v.valid && v.isTopicRelevant && !v.isOfficialDomain && (
                            <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-800">
                              External Domain
                            </span>
                          )}
                        </div>
                        <a
                          href={isSafeHttpUrl(lnk.url) ? lnk.url : undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] text-blue-700 hover:underline break-all inline-flex items-center gap-1"
                        >
                          <span>{lnk.url}</span>
                          {v.domain && <span className="text-slate-500">({v.domain})</span>}
                        </a>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditLink(lnk)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-xs font-bold text-[#0B235B] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit Link</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteManagedLink(lnk.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-xs font-bold text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <p className="text-[11px] text-slate-500">
              Firebase Starter Tier में सीधे आधिकारिक सरकारी वेबसाइट के PDF का HTTPS URL जोड़ें। Save करने पर ये लिंक Preview और Published Article दोनों में तुरंत अपडेट होंगे।
            </p>
          </div>
          <div className="md:col-span-2">
            <label className={labelCls}>Important Instructions</label>
            <textarea rows={2} value={importantInstructions} onChange={(e) => setImportantInstructions(e.target.value)} className={inputCls} />
          </div>
        </div>
      </section>

      {/* 4. Source Evidence Panel (read-only audit evidence from official source) */}
      {evidence.length > 0 && (
        <section className="bg-white border border-blue-200 rounded-2xl p-4 sm:p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-[#0B235B] uppercase tracking-wide">
            4. Source Evidence ({evidence.length} extracted items — manually verify each fact)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2">Field</th>
                  <th className="px-3 py-2">Extracted Value</th>
                  <th className="px-3 py-2">Supporting Source Text</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {evidence.map((ev, idx) => (
                  <tr key={idx} className="align-top">
                    <td className="px-3 py-2 font-bold text-slate-800 whitespace-nowrap">
                      {ev.field}
                      {ev.pageReference && (
                        <span className="block text-[10px] font-medium text-slate-500">{ev.pageReference}</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-slate-900">{ev.value}</td>
                    <td className="px-3 py-2 text-slate-600 max-w-sm">
                      <p>{ev.supportingText || '—'}</p>
                      {isSafeHttpUrl(ev.sourceUrl) && (
                        <a
                          href={ev.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-blue-700 font-semibold hover:underline mt-0.5"
                        >
                          <ExternalLink className="w-3 h-3" /> Source
                        </a>
                      )}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          ev.status === 'conflict'
                            ? 'bg-red-100 text-red-800'
                            : ev.status === 'missing'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {ev.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 5. FAQs */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-[#0B235B] uppercase tracking-wide">
            5. Frequently Asked Questions (FAQs)
          </h3>
          <button
            type="button"
            onClick={() => setFaqs((prev) => [...prev, { q: '', a: '' }])}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add FAQ
          </button>
        </div>
        {faqs.length === 0 ? (
          <p className="text-xs text-slate-500">No FAQs added yet.</p>
        ) : (
          <div className="space-y-3">
            {faqs.map((faq, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={faq.q}
                    onChange={(e) =>
                      setFaqs((prev) => prev.map((it, i) => (i === idx ? { ...it, q: e.target.value } : it)))
                    }
                    placeholder="Question"
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={() => setFaqs((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                    aria-label="Remove FAQ"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={faq.a}
                  onChange={(e) =>
                    setFaqs((prev) => prev.map((it, i) => (i === idx ? { ...it, a: e.target.value } : it)))
                  }
                  placeholder="Answer"
                  className={inputCls}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 6. SEO */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <h3 className="text-sm font-extrabold text-[#0B235B] uppercase tracking-wide">
          6. SEO Metadata
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>SEO URL Slug</label>
            <input type="text" value={slug} onChange={(e) => setSlug(slugify(e.target.value))} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>SEO Keywords (comma separated)</label>
            <input type="text" value={focusKeywords} onChange={(e) => setFocusKeywords(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>SEO Title ({seoTitle.length}/60 recommended)</label>
            <input type="text" value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Meta Description ({seoDescription.length}/160 recommended)</label>
            <input type="text" value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} className={inputCls} />
          </div>
        </div>
      </section>

      {/* 7. Admin Verification Gate */}
      <section className="bg-white border border-emerald-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <h3 className="text-sm font-extrabold text-emerald-800 uppercase tracking-wide flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4" />
          <span>7. Manual Verification &amp; Official Source (Required to Publish)</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Official Source Name</label>
            <input type="text" value={officialSourceName} onChange={(e) => setOfficialSourceName(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Official Source URL *</label>
            <input type="url" value={officialSourceUrl} onChange={(e) => setOfficialSourceUrl(e.target.value)} placeholder="https://..." className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Last Verified Date</label>
            <input type="date" value={lastVerifiedDate} onChange={(e) => setLastVerifiedDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Verification Status</label>
            <select
              value={verificationStatus}
              onChange={(e) => setVerificationStatus(e.target.value as CmsVerificationStatus)}
              className={inputCls}
            >
              <option value="unverified">Unverified</option>
              <option value="pending_verification">Pending Verification</option>
              <option value="needs_review">Needs Review</option>
              <option value="verified">Verified (Admin Checked Official Source)</option>
            </select>
          </div>
        </div>

        <label className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-950 cursor-pointer">
          <input
            type="checkbox"
            checked={adminConfirmedFacts}
            onChange={(e) => {
              const checked = e.target.checked;
              setAdminConfirmedFacts(checked);
              if (checked) setVerificationStatus('verified');
            }}
            className="mt-0.5 w-4 h-4 accent-emerald-700"
          />
          <span>
            I have personally checked all dates, fees, vacancies, eligibility, and official links against the official government source.
          </span>
        </label>
      </section>

      {/* Edit History */}
      {editHistory.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-2.5">
          <h3 className="text-xs font-extrabold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
            <History className="w-4 h-4" />
            <span>Article Edit &amp; Publishing History</span>
          </h3>
          <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto text-xs">
            {editHistory.map((h, i) => (
              <div key={i} className="py-2 flex flex-wrap justify-between gap-2">
                <span className="font-semibold text-slate-800">{h.action} — {h.summary}</span>
                <span className="text-slate-500">{h.actorEmail} · {h.timestamp.split('T')[0]}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Sticky Action Bar */}
      <div className="sticky bottom-3 bg-white/95 backdrop-blur border border-slate-300 rounded-2xl p-3.5 shadow-lg flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSubmit('draft')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-900 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>Save Draft</span>
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode('desktop')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            <span>Preview</span>
          </button>
          {existingPost?.publicationStatus === 'published' && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleSubmit('unpublished')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-100 hover:bg-orange-200 text-xs font-bold text-orange-900 cursor-pointer"
            >
              <Ban className="w-4 h-4" />
              <span>Unpublish</span>
            </button>
          )}
          {existingPost?.id && (
            <button
              type="button"
              disabled={isSaving}
              onClick={handleDelete}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSubmit('ready_for_approval')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ready for Approval</span>
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSubmit('published')}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs cursor-pointer disabled:opacity-60"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            <span>Publish Article</span>
          </button>
        </div>
      </div>

      {/* Preview Modal */}
      {previewMode !== 'none' && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[90vh] bg-slate-100 rounded-2xl border border-slate-300 shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#071535] text-white">
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold">Live Preview</span>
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
              <div className={`bg-white border border-slate-200 rounded-2xl p-5 space-y-4 w-full ${previewMode === 'mobile' ? 'max-w-[375px]' : 'max-w-3xl'}`}>
                {(() => {
                  const previewImg = featuredImageUrl.trim();
                  const isUsablePreviewImg =
                    isSafeHttpUrl(previewImg) ||
                    previewImg.startsWith('/images/') ||
                    previewImg.startsWith('/assets/');
                  const previewTopicMatch = isUsablePreviewImg
                    ? doesBannerMatchTopic(previewImg, `${titleHi} ${titleEn}`, category, slug)
                    : { matches: false, isPresenterPhoto: false };
                  const verifiedCustomUrl =
                    isUsablePreviewImg &&
                    previewTopicMatch.matches &&
                    !isPresenterAssetUrl(previewImg) &&
                    !previewTopicMatch.isPresenterPhoto
                      ? previewImg
                      : undefined;
                  return (
                    <Scheme2uPresenterBanner
                      title={existingPost?.bannerHeadlineHi?.trim() || titleHi || titleEn || 'Untitled Post'}
                      badgeLabel={profile.badgeHi}
                      isHindi
                      verifiedTopicBannerUrl={verifiedCustomUrl}
                      bannerWidth={bannerWidth || 1280}
                      bannerHeight={bannerHeight || 720}
                      imageAltText={imageAltText || titleHi || titleEn}
                    />
                  );
                })()}
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="px-2 py-0.5 rounded bg-blue-50 text-[#0B235B] border border-blue-100">
                    {profile.badgeEn}
                  </span>
                  {verificationStatus === 'verified' ? (
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Source Verified
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                      {verificationStatus.replace('_', ' ')}
                    </span>
                  )}
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug break-words">
                  {titleHi || titleEn || 'Untitled Post'}
                </h1>
                {previewSummary && (
                  <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 break-words">
                    <RichMarkdownArticle content={previewSummary} />
                  </div>
                )}
                {(totalVacancies || salaryPayScale || advertisementNumber) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    {totalVacancies && (
                      <div className="p-2.5 rounded-lg bg-blue-50/70 border border-blue-100">
                        <span className="text-blue-700 font-bold block">{profile.fields.totalVacancies.labelEn}</span>
                        <span className="text-slate-900 font-extrabold">{totalVacancies}</span>
                      </div>
                    )}
                    {salaryPayScale && (
                      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                        <span className="text-slate-600 font-bold block">{profile.fields.salaryPayScale.labelEn}</span>
                        <span className="text-slate-900 font-bold">{salaryPayScale}</span>
                      </div>
                    )}
                    {advertisementNumber && (
                      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                        <span className="text-slate-600 font-bold block">{profile.fields.advertisementNumber.labelEn}</span>
                        <span className="text-slate-900 font-bold">{advertisementNumber}</span>
                      </div>
                    )}
                  </div>
                )}
                {(applicationStartDate || applicationLastDate || examDate) && (
                  <div className="text-xs space-y-1 p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="font-bold flex items-center gap-1 text-[#0B235B]"><Calendar className="w-3.5 h-3.5" /> Important Dates</p>
                    {applicationStartDate && <p>Start: {applicationStartDate}</p>}
                    {applicationLastDate && <p className="text-red-600 font-bold">Last Date: {applicationLastDate}</p>}
                    {examDate && <p>Exam Date: {examDate}</p>}
                  </div>
                )}
                {previewBodyDeduped ? (
                  <RichMarkdownArticle content={previewBodyDeduped} />
                ) : null}
                {howToApply.trim() && !isMissingConfirmationText(howToApply) && previewSteps.length > 0 && (
                  <div className="space-y-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-xs font-extrabold text-[#0B235B]">How to Apply / आवेदन कैसे करें</p>
                    <div className="space-y-2.5">
                      {previewSteps.map((step) => (
                        <div
                          key={step.stepNumber}
                          className="p-3 rounded-xl bg-white border border-slate-200 space-y-1.5"
                        >
                          <div className="flex items-start gap-2.5">
                            <span className="px-2 py-0.5 rounded-md bg-[#0B235B] text-yellow-400 text-[10px] font-extrabold shrink-0 mt-0.5">
                              Step {step.stepNumber}
                            </span>
                            <p className="text-xs font-bold text-slate-900 leading-snug">
                              {renderInlineFormatted(step.title)}
                            </p>
                          </div>
                          {step.details.length > 0 && (
                            <ul className="pl-3 space-y-1 text-xs text-slate-700 list-disc list-inside leading-relaxed">
                              {step.details.map((detail, dIdx) => (
                                <li key={dIdx}>{renderInlineFormatted(detail)}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {(() => {
                  const manualWebsite = managedLinks.find((l) => l.linkType === 'official_website');
                  const manualWebsiteIsOfficial = Boolean(
                    manualWebsite &&
                      (() => {
                        try {
                          const host = new URL(manualWebsite.url).hostname.toLowerCase().replace(/^www\./, '');
                          return /\.(gov\.in|nic\.in|ac\.in|edu\.in|res\.in|gov)$/i.test(host);
                        } catch {
                          return false;
                        }
                      })()
                  );
                  const previewLinksResult = buildCleanImportantLinks({
                    officialWebsiteUrl: manualLinksLocked
                      ? manualWebsiteIsOfficial
                        ? manualWebsite?.url || ''
                        : ''
                      : officialWebsiteUrl,
                    officialApplicationUrl: manualLinksLocked ? '' : officialApplicationUrl,
                    officialPdfUrl: manualLinksLocked ? '' : officialPdfUrl,
                    officialSourceUrl,
                    officialSourceName: manualWebsiteIsOfficial ? manualWebsite?.label || officialSourceName : officialSourceName,
                    extraLinks: manualLinksLocked
                      ? managedLinks
                          .filter((l) => !(manualWebsiteIsOfficial && l.id === manualWebsite?.id))
                          .map((l) => ({
                            label: l.label,
                            url: l.url,
                            type: mapManualLinkTypeToClassifierType(l.linkType),
                            isDirectPdf: l.linkType === 'direct_pdf',
                            isManualProtected: true
                          }))
                      : managedLinks.map((l) => ({
                          label: l.label,
                          url: l.url,
                          type: mapManualLinkTypeToClassifierType(l.linkType),
                          isDirectPdf: l.linkType === 'direct_pdf',
                          isManualProtected: l.protected
                        })),
                    category,
                    subcategory,
                    title: titleHi || titleEn,
                    slug,
                    tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean),
                    advertisementNumber,
                    organization: organizationHi || organizationEn,
                    isHindi: true,
                    maxLinks: Math.max(1, Math.min(manualLinksLocked ? 5 : 3, managedLinks.length || 3)),
                    manualLinksLocked
                  });

                  if (!previewLinksResult.officialWebsite && previewLinksResult.links.length === 0) {
                    return null;
                  }

                  return (
                    <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200 space-y-2.5">
                      <p className="text-xs font-extrabold text-[#0B235B]">Important Official Links / आधिकारिक लिंक</p>
                      {previewLinksResult.officialWebsite && (
                        <p className="text-xs text-slate-800">
                          <span className="font-bold">Official Website:</span>{' '}
                          {previewLinksResult.officialWebsite.name} ({previewLinksResult.officialWebsite.displayUrl})
                        </p>
                      )}
                      {previewLinksResult.links.length > 0 && (
                        <div className="divide-y divide-slate-200 bg-white rounded-xl border border-slate-200 overflow-hidden">
                          {previewLinksResult.links.map((lnk) => (
                            <div key={lnk.key} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-bold text-slate-900 break-words">{lnk.label}</span>
                              <a
                                href={lnk.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-[11px] font-extrabold ${
                                  lnk.isPdf
                                    ? 'bg-red-600 text-white'
                                    : 'bg-[#0B235B] text-white'
                                }`}
                              >
                                <span>{lnk.actionLabel}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
                {getSafeYouTubeEmbedUrl(youtubeVideoUrl) && (
                  <div className="rounded-xl border border-[#CBD5E1] bg-white overflow-hidden">
                    <div className="px-3.5 py-2.5 bg-[#0B235B] text-white text-xs font-extrabold flex items-center gap-2">
                      <Youtube className="w-4 h-4 text-[#FACC15]" />
                      <span>इस विषय पर वीडियो देखें</span>
                    </div>
                    <div className="w-full aspect-video bg-[#071535]">
                      <iframe
                        src={getSafeYouTubeEmbedUrl(youtubeVideoUrl)!}
                        title={titleHi || titleEn || 'YouTube Video'}
                        loading="lazy"
                        referrerPolicy="strict-origin-when-cross-origin"
                        sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                        className="w-full h-full border-0 block"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
