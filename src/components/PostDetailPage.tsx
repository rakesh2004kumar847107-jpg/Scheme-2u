import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Calendar,
  Share2,
  ExternalLink,
  FileDown,
  Eye,
  ShieldCheck,
  Check,
  Copy,
  AlertCircle,
  Building2,
  Users,
  GraduationCap,
  CreditCard,
  FileText,
  ListChecks,
  Send,
  MessageCircle,
  HelpCircle,
  Info,
  Clock,
  ChevronRight,
  ChevronDown,
  Loader2,
  List,
  X,
  Languages,
  CheckSquare,
  Square,
  Youtube
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getCategoryById } from '../data/categories';
import { SOCIAL_LINKS } from '../data/social';
import {
  CmsPost,
  CmsImportantLinkEntry,
  formatFirestoreDate,
  getSafeYouTubeEmbedUrl,
  isSafeHttpUrl
} from '../types/cms';
import { fetchPublishedPostBySlug, fetchPostLinks } from '../services/firestoreService';
import { getPostDateInfo, getRelatedCmsPosts } from '../utils/postDisplay';
import {
  getPostContentProfile,
  isMissingConfirmationText,
  parseStructuredHowToApply,
  stripMissingConfirmationLines
} from '../utils/postStructure';
import {
  RichMarkdownArticle,
  buildCleanImportantLinks,
  deduplicateArticleContent,
  estimateReadingTimeMinutes,
  extractTocFromMarkdown,
  renderInlineFormatted,
  stripRawMarkdownSymbols
} from '../utils/markdownRenderer';
import { PostSidebar } from './PostSidebar';
import {
  Scheme2uPresenterBanner,
  SCHEME2U_DESIGN
} from './Scheme2uArticleTemplate';
import { doesBannerMatchTopic, isPresenterAssetUrl } from '../utils/localAssets';
import { cleanPublicDateField, cleanPublicText } from '../utils/publicContentCleaner';

const parseDocumentLines = (raw: string): string[] => {
  return raw
    .split(/\r?\n|•|;/)
    .map((line) => line.replace(/^[-*\d.)\s]+/, '').trim())
    .filter((line) => line.length >= 2 && !isMissingConfirmationText(line));
};

const parseTextLines = (raw: string): string[] =>
  raw
    .split(/\r?\n/)
    .map((l) => l.replace(/^[-*•]\s*/, '').trim())
    .filter((l) => l.length > 0 && !isMissingConfirmationText(l));

interface PostDetailPageProps {
  slug: string;
}

export const PostDetailPage: React.FC<PostDetailPageProps> = ({ slug }) => {
  const {
    language,
    toggleLanguage,
    publishedCmsPosts,
    navigateToHome,
    navigateToCategory,
    navigateToPost,
    navigateToPolicy,
    showToast,
    siteSettings
  } = useApp();
  const isHindi = language === 'hi';

  const [post, setPost] = useState<CmsPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [featuredImgFailed, setFeaturedImgFailed] = useState(false);
  const [showImageZoom, setShowImageZoom] = useState(false);
  const [showPdfPreview, setShowPdfPreview] = useState(false);
  const [tocOpen, setTocOpen] = useState(true);
  const [checkedDocs, setCheckedDocs] = useState<Record<number, boolean>>({});
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [postLinks, setPostLinks] = useState<CmsImportantLinkEntry[]>([]);

  // Reset interactive state on slug change
  useEffect(() => {
    setFeaturedImgFailed(false);
    setShowImageZoom(false);
    setShowPdfPreview(false);
    setCheckedDocs({});
  }, [slug]);

  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 420);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowImageZoom(false);
        setShowPdfPreview(false);
      }
    };
    if (showImageZoom || showPdfPreview) {
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }
  }, [showImageZoom, showPdfPreview]);

  useEffect(() => {
    let active = true;
    const fromCache = publishedCmsPosts.find((p) => p.slug === slug);
    if (fromCache) {
      setPost(fromCache);
      setLoading(false);
      return;
    }

    setLoading(true);
    fetchPublishedPostBySlug(slug)
      .then((fetched) => {
        if (!active) return;
        setPost(fetched);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, publishedCmsPosts]);

  // Load unlimited custom Important Links from /posts/{postId}/links subcollection
  useEffect(() => {
    let active = true;
    if (!post?.id) {
      setPostLinks([]);
      return;
    }
    fetchPostLinks(post.id).then((loaded) => {
      if (active) setPostLinks(loaded);
    });
    return () => {
      active = false;
    };
  }, [post?.id]);

  const relatedPosts = useMemo(
    () => (post ? getRelatedCmsPosts(post, publishedCmsPosts, 4) : []),
    [post, publishedCmsPosts]
  );

  // Choose Hindi-first content cleanly and strip any accidental raw symbols or internal labels
  const title = post
    ? stripRawMarkdownSymbols(
        cleanPublicText(isHindi ? post.titleHi || post.titleEn : post.titleEn || post.titleHi, {
          fieldKind: 'title'
        }).cleaned
      )
    : '';
  const summary = post
    ? stripMissingConfirmationLines(
        cleanPublicText(
          isHindi ? post.shortSummaryHi || post.shortSummaryEn : post.shortSummaryEn || post.shortSummaryHi,
          { fieldKind: 'summary' }
        ).cleaned
      ).trim()
    : '';
  const rawBodyContent = post
    ? cleanPublicText(
        isHindi ? post.fullContentHi || post.fullContentEn : post.fullContentEn || post.fullContentHi,
        { fieldKind: 'body' }
      ).cleaned
    : '';
  const hasBothLanguages = Boolean(
    post &&
      ((post.titleHi && post.titleEn && post.titleHi !== post.titleEn) ||
        (post.fullContentHi && post.fullContentEn && post.fullContentHi !== post.fullContentEn))
  );

  const validDates = useMemo(() => {
    if (!post) return [];
    const profile = getPostContentProfile(post.category);
    return [
      {
        label: isHindi ? profile.fields.applicationStartDate.labelHi : profile.fields.applicationStartDate.labelEn,
        value: cleanPublicDateField(post.applicationStartDate).cleaned,
        urgent: false
      },
      {
        label: isHindi ? profile.fields.applicationLastDate.labelHi : profile.fields.applicationLastDate.labelEn,
        value: cleanPublicDateField(post.applicationLastDate, { isLastDate: true }).cleaned,
        urgent: true
      },
      {
        label: isHindi ? profile.fields.examDate.labelHi : profile.fields.examDate.labelEn,
        value: cleanPublicDateField(post.examDate).cleaned,
        urgent: false
      },
      {
        label: isHindi ? profile.fields.admitCardDate.labelHi : profile.fields.admitCardDate.labelEn,
        value: cleanPublicDateField(post.admitCardDate).cleaned,
        urgent: false
      },
      {
        label: isHindi ? profile.fields.resultDate.labelHi : profile.fields.resultDate.labelEn,
        value: cleanPublicDateField(post.resultDate).cleaned,
        urgent: false
      }
    ].filter((d) => d.value && d.value.trim().length > 0 && !isMissingConfirmationText(d.value));
  }, [post, isHindi]);

  const docItems = useMemo(
    () =>
      post?.requiredDocuments
        ? parseDocumentLines(cleanPublicText(post.requiredDocuments, { fieldKind: 'field' }).cleaned).map((d) =>
            stripRawMarkdownSymbols(d)
          )
        : [],
    [post?.requiredDocuments]
  );

  const applySteps = useMemo(
    () =>
      post?.howToApply && !isMissingConfirmationText(post.howToApply)
        ? parseStructuredHowToApply(cleanPublicText(post.howToApply, { fieldKind: 'field' }).cleaned)
        : [],
    [post?.howToApply]
  );

  const validFaqs = useMemo(
    () =>
      (post?.faqs || [])
        .map((f) => ({
          q: cleanPublicText(f?.q || '', { fieldKind: 'faq' }).cleaned,
          a: cleanPublicText(f?.a || '', { fieldKind: 'faq' }).cleaned
        }))
        .filter((f) => f.q.trim() && f.a.trim() && !isMissingConfirmationText(f.a)),
    [post?.faqs]
  );

  const eligibilityLines = useMemo(
    () =>
      post?.eligibility?.trim()
        ? parseTextLines(cleanPublicText(post.eligibility, { fieldKind: 'field' }).cleaned)
        : [],
    [post?.eligibility]
  );

  const ageLimitLines = useMemo(
    () =>
      post?.ageLimit?.trim()
        ? cleanPublicText(post.ageLimit, { fieldKind: 'field' })
            .cleaned.split(/\r?\n|;|•/)
            .map((l) => l.replace(/^[-*•]\s*/, '').trim())
            .filter((l) => l.length > 0 && !isMissingConfirmationText(l))
        : [],
    [post?.ageLimit]
  );

  const feeLines = useMemo(
    () =>
      post?.applicationFee?.trim()
        ? cleanPublicText(post.applicationFee, { fieldKind: 'field' })
            .cleaned.split(/\r?\n|;|•/)
            .map((l) => l.replace(/^[-*•]\s*/, '').trim())
            .filter((l) => l.length > 0 && !isMissingConfirmationText(l))
        : [],
    [post?.applicationFee]
  );

  const selectionProcessText = useMemo(
    () =>
      post?.selectionProcess?.trim()
        ? stripMissingConfirmationLines(cleanPublicText(post.selectionProcess, { fieldKind: 'field' }).cleaned)
        : '',
    [post?.selectionProcess]
  );

  const importantInstructionsText = useMemo(
    () =>
      post?.importantInstructions?.trim()
        ? stripMissingConfirmationLines(cleanPublicText(post.importantInstructions, { fieldKind: 'field' }).cleaned)
        : '',
    [post?.importantInstructions]
  );

  const importantLinksResult = useMemo(() => {
    if (!post) return { officialWebsite: null, links: [] };
    const profileForLinks = getPostContentProfile(post.category);
    return buildCleanImportantLinks({
      officialWebsiteUrl: post.officialWebsiteUrl,
      officialSourceUrl: post.officialSourceUrl,
      officialSourceName: post.officialSourceName,
      officialApplicationUrl: post.officialApplicationUrl,
      officialApplicationLabel: isHindi
        ? profileForLinks.fields.officialApplicationUrl.labelHi
        : profileForLinks.fields.officialApplicationUrl.labelEn,
      officialPdfUrl: post.officialPdfUrl,
      officialPdfLabel: isHindi
        ? profileForLinks.fields.officialPdfUrl.labelHi
        : profileForLinks.fields.officialPdfUrl.labelEn,
      customLinks: postLinks.length > 0 ? postLinks : undefined,
      topicTitle: isHindi ? post.titleHi || post.titleEn : post.titleEn || post.titleHi,
      isHindi
    });
  }, [post, postLinks, isHindi]);

  // Deduplicate redundant sections inside fullContentHi/En without modifying stored DB data
  const bodyContent = useMemo(() => {
    if (!post || !rawBodyContent.trim()) return '';
    return deduplicateArticleContent(rawBodyContent, {
      shortSummary: summary,
      hasStructuredDates: validDates.length > 0,
      hasStructuredEligibility: eligibilityLines.length > 0,
      hasStructuredAge: ageLimitLines.length > 0,
      hasStructuredFee: feeLines.length > 0,
      hasStructuredDocs: docItems.length > 0,
      hasStructuredSelection: Boolean(selectionProcessText.trim()),
      hasStructuredHowToApply: applySteps.length > 0,
      hasStructuredOfficialLinks:
        importantLinksResult.links.length > 0 || Boolean(importantLinksResult.officialWebsite),
      hasStructuredFaqs: validFaqs.length > 0,
      structuredRawTexts: {
        dates: validDates.map((d) => `${d.label} ${d.value}`).join(' '),
        eligibility: eligibilityLines.join(' '),
        docs: post.requiredDocuments || '',
        howToApply: post.howToApply || '',
        selection: selectionProcessText
      }
    });
  }, [
    post,
    rawBodyContent,
    summary,
    validDates,
    eligibilityLines,
    ageLimitLines.length,
    feeLines.length,
    docItems.length,
    selectionProcessText,
    applySteps.length,
    importantLinksResult,
    validFaqs.length
  ]);

  const readingMinutes = useMemo(
    () =>
      post
        ? estimateReadingTimeMinutes(
            title,
            summary,
            bodyContent,
            post.eligibility,
            post.requiredDocuments,
            post.howToApply,
            post.selectionProcess,
            post.importantInstructions
          )
        : 1,
    [post, title, summary, bodyContent]
  );

  const tocItems = useMemo(() => {
    if (!post) return [];
    const list: { id: string; text: string }[] = [];
    if (bodyContent.trim()) {
      for (const h of extractTocFromMarkdown(bodyContent)) {
        list.push({ id: h.id, text: h.text });
      }
    }
    if (validDates.length > 0) {
      list.push({
        id: 'sec-important-dates',
        text: isHindi ? 'महत्वपूर्ण तिथियाँ' : 'Important Dates'
      });
    }
    if (eligibilityLines.length > 0 || ageLimitLines.length > 0 || feeLines.length > 0) {
      list.push({
        id: 'sec-eligibility',
        text: isHindi ? 'पात्रता एवं योग्यता' : 'Eligibility Criteria'
      });
    }
    if (docItems.length > 0) {
      list.push({
        id: 'sec-documents',
        text: isHindi ? 'आवश्यक दस्तावेज़' : 'Required Documents'
      });
    }
    if (applySteps.length > 0) {
      list.push({
        id: 'sec-how-to-apply',
        text: isHindi ? 'आवेदन / जांच प्रक्रिया' : 'How to Apply / Check'
      });
    }
    if (importantLinksResult.links.length > 0) {
      list.push({
        id: 'sec-official-links',
        text: isHindi ? 'महत्वपूर्ण लिंक' : 'Important Links'
      });
    }
    if (validFaqs.length > 0) {
      list.push({
        id: 'sec-faqs',
        text: isHindi ? 'अक्सर पूछे जाने वाले प्रश्न' : 'FAQs'
      });
    }
    return list;
  }, [
    post,
    bodyContent,
    validDates.length,
    eligibilityLines.length,
    ageLimitLines.length,
    feeLines.length,
    docItems.length,
    applySteps.length,
    importantLinksResult.links.length,
    validFaqs.length,
    isHindi
  ]);

  const handleCopyLink = async () => {
    const shareUrl = window.location.href;
    let ok = false;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(shareUrl);
        ok = true;
      } catch {
        ok = false;
      }
    }
    if (!ok) {
      try {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        ta.style.pointerEvents = 'none';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopied(true);
      showToast(isHindi ? 'पोस्ट का लिंक कॉपी हो गया!' : 'Post link copied!');
      setTimeout(() => setCopied(false), 2000);
    } else {
      showToast(isHindi ? 'लिंक कॉपी नहीं हो सका।' : 'Could not copy link.');
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: title || 'Scheme 2U', url: shareUrl });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await handleCopyLink();
  };

  if (loading) {
    return (
      <div className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 py-16 flex flex-col items-center gap-3 text-slate-600 dark:text-slate-400">
        <Loader2 className="w-7 h-7 animate-spin text-[#0B235B] dark:text-yellow-400" />
        <p className="text-sm font-semibold">
          {isHindi ? 'सत्यापित लेख लोड हो रहा है...' : 'Loading verified article...'}
        </p>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-amber-500 mx-auto" />
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          {isHindi ? 'यह लेख अभी उपलब्ध नहीं है' : 'Article Not Available'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {isHindi
            ? 'यह पोस्ट या तो हटाई जा चुकी है या आधिकारिक सत्यापन (Verification) के लिए ड्राफ्ट में रखी गई है।'
            : 'This article is either removed or pending official verification in draft mode.'}
        </p>
        <button
          type="button"
          onClick={navigateToHome}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B235B] text-white text-sm font-bold cursor-pointer hover:bg-[#071535]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isHindi ? 'होम पेज पर जाएं' : 'Back to Home'}</span>
        </button>
      </div>
    );
  }

  const profile = getPostContentProfile(post.category);
  const categoryInfo = getCategoryById(post.category);
  const orgName = isHindi
    ? post.organizationHi || post.organizationEn
    : post.organizationEn || post.organizationHi;
  const postRoleName = isHindi ? post.postNameHi || post.postNameEn : post.postNameEn || post.postNameHi;
  const dateInfo = getPostDateInfo({
    publishedDate: formatFirestoreDate(post.publishedAt),
    updatedDate: formatFirestoreDate(post.updatedAt)
  });
  const verifiedDateStr = formatFirestoreDate(post.lastVerifiedDate);
  const isVerifiedPost = post.verificationStatus === 'verified';

  const hasPdfUrl = isSafeHttpUrl(post.officialPdfUrl);
  const hasFeaturedImage = isSafeHttpUrl(post.featuredImageUrl) && !featuredImgFailed;
  const bannerTopicCheck = hasFeaturedImage
    ? doesBannerMatchTopic(
        post.featuredImageUrl,
        `${post.titleHi || ''} ${post.titleEn || ''}`,
        post.category,
        post.slug
      )
    : { matches: false, isPresenterPhoto: false, isPreMadeEditorial: false };
  const isVerifiedCustomTopicBanner =
    hasFeaturedImage &&
    bannerTopicCheck.matches &&
    !isPresenterAssetUrl(post.featuredImageUrl) &&
    !bannerTopicCheck.isPresenterPhoto;
  const safeYouTubeEmbedUrl = getSafeYouTubeEmbedUrl(post.youtubeVideoUrl);

  const hasVacancies = Boolean(post.totalVacancies?.trim()) && !isMissingConfirmationText(post.totalVacancies);
  const hasSalaryOrBenefit = Boolean(post.salaryPayScale?.trim()) && !isMissingConfirmationText(post.salaryPayScale);
  const hasAdvtNo = Boolean(post.advertisementNumber?.trim()) && !isMissingConfirmationText(post.advertisementNumber);
  const hasEligibility = eligibilityLines.length > 0;
  const hasAgeLimit = ageLimitLines.length > 0;
  const hasFee = feeLines.length > 0;
  const hasSelection = Boolean(selectionProcessText.trim());
  const hasInstructions = Boolean(importantInstructionsText.trim());

  const officialWebsiteDisplay = importantLinksResult.officialWebsite;

  const rawSummaryHighlights: Array<{ label: string; value: string; highlight?: boolean; urgent?: boolean } | null> = [
    orgName ? { label: isHindi ? 'विभाग / संस्था' : 'Organization', value: orgName } : null,
    postRoleName
      ? {
          label: isHindi ? profile.fields.postName.labelHi : profile.fields.postName.labelEn,
          value: postRoleName
        }
      : null,
    hasAdvtNo && post.advertisementNumber
      ? {
          label: isHindi ? profile.fields.advertisementNumber.labelHi : profile.fields.advertisementNumber.labelEn,
          value: post.advertisementNumber
        }
      : null,
    hasVacancies && post.totalVacancies
      ? {
          label: isHindi ? profile.fields.totalVacancies.labelHi : profile.fields.totalVacancies.labelEn,
          value: post.totalVacancies,
          highlight: true
        }
      : null,
    hasSalaryOrBenefit && post.salaryPayScale
      ? {
          label: isHindi ? profile.fields.salaryPayScale.labelHi : profile.fields.salaryPayScale.labelEn,
          value: post.salaryPayScale
        }
      : null,
    post.applicationLastDate && !isMissingConfirmationText(post.applicationLastDate)
      ? {
          label: isHindi ? profile.fields.applicationLastDate.labelHi : profile.fields.applicationLastDate.labelEn,
          value: cleanPublicDateField(post.applicationLastDate, { isLastDate: true }).cleaned,
          urgent: true
        }
      : null,
    officialWebsiteDisplay
      ? {
          label: isHindi ? 'आधिकारिक वेबसाइट' : 'Official Website',
          value:
            officialWebsiteDisplay.name &&
            officialWebsiteDisplay.name.toLowerCase() !== officialWebsiteDisplay.displayUrl.toLowerCase()
              ? `${officialWebsiteDisplay.name} (${officialWebsiteDisplay.displayUrl})`
              : officialWebsiteDisplay.displayUrl
        }
      : null
  ];
  const summaryHighlights = rawSummaryHighlights.filter(
    (x): x is { label: string; value: string; highlight?: boolean; urgent?: boolean } => x !== null
  );

  const checkedCount = docItems.filter((_, idx) => checkedDocs[idx]).length;
  const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
  const whatsappShareHref = `https://wa.me/?text=${encodeURIComponent(`${title}\n${shareUrl}`)}`;
  const telegramShareHref = `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(title)}`;

  const youtubeUrl = isSafeHttpUrl(siteSettings.youtubeUrl)
    ? siteSettings.youtubeUrl
    : SOCIAL_LINKS.youtube.url;
  const telegramUrl = isSafeHttpUrl(siteSettings.telegramUrl)
    ? siteSettings.telegramUrl
    : SOCIAL_LINKS.telegram.url;
  const whatsappUrl = isSafeHttpUrl(siteSettings.whatsappUrl)
    ? siteSettings.whatsappUrl
    : SOCIAL_LINKS.whatsapp.url;
  const instagramUrl = isSafeHttpUrl(siteSettings.instagramUrl)
    ? siteSettings.instagramUrl
    : SOCIAL_LINKS.instagram.url;
  const contactEmail = (siteSettings.contactEmail || 'schemeofficialinfo@gmail.com').trim();

  return (
    <div className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-5">
      {/* 1. PERMANENT PRESENTER BANNER (Topic-exact; rejects mismatched editorial JPGs & preserves original Hero presenter photo ratio) */}
      <Scheme2uPresenterBanner
        title={post.bannerHeadlineHi?.trim() || title}
        badgeLabel={isHindi ? profile.badgeHi : profile.badgeEn}
        subline={
          orgName
            ? `${orgName} · ${isHindi ? 'पात्रता • तिथियाँ • आधिकारिक लिंक' : 'Eligibility • Dates • Official Links'}`
            : undefined
        }
        isHindi={isHindi}
        tagline={siteSettings.tagline}
        verifiedTopicBannerUrl={isVerifiedCustomTopicBanner ? post.featuredImageUrl : undefined}
        bannerWidth={post.bannerWidth || 1280}
        bannerHeight={post.bannerHeight || 720}
        imageAltText={post.imageAltText}
        onBrandClick={navigateToHome}
        onZoom={isVerifiedCustomTopicBanner ? () => setShowImageZoom(true) : undefined}
        onBannerError={() => setFeaturedImgFailed(true)}
      />

      {/* Main 70 / 30 Desktop Split (Article first on mobile, Sidebar below) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,7fr)_minmax(290px,3fr)] xl:grid-cols-[minmax(0,7fr)_minmax(310px,3fr)] gap-6 lg:gap-7 items-start">
        {/* LEFT: Main Article Column (~70%) */}
        <article
          data-article-theme="permanent-light"
          className="print-article min-w-0 bg-white text-black border border-[#CBD5E1] rounded-2xl p-4 sm:p-6 lg:p-8 space-y-6 shadow-xs"
        >
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="no-print flex flex-wrap items-center gap-1.5 text-xs text-[#374151]"
          >
            <button
              type="button"
              onClick={navigateToHome}
              className="hover:text-[#0B235B] font-semibold cursor-pointer"
            >
              {isHindi ? 'होम' : 'Home'}
            </button>
            <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#374151]" />
            <button
              type="button"
              onClick={() => navigateToCategory(post.category)}
              className="hover:text-[#0B235B] font-semibold cursor-pointer"
            >
              {isHindi ? categoryInfo?.labelHi || post.category : categoryInfo?.labelEn || post.category}
            </button>
            <ChevronRight className="w-3.5 h-3.5 shrink-0 text-[#374151]" />
            <span className="text-black font-medium truncate py-0.5 max-w-[260px] sm:max-w-[420px]">
              {title}
            </span>
          </nav>

          {/* 2. Article Title & Meta */}
          <header className="space-y-3.5 border-b-2 border-[#E2E8F0] pb-5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-[#374151]">
              <button
                type="button"
                onClick={() => navigateToCategory(post.category)}
                className="text-[#0B235B] font-extrabold hover:underline cursor-pointer"
              >
                {isHindi ? profile.badgeHi : profile.badgeEn}
              </button>
              <span aria-hidden="true">·</span>
              <span className="text-[#374151]">{post.stateScope || 'Bihar'}</span>
              {isVerifiedPost && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>{isHindi ? 'आधिकारिक स्रोत सत्यापित' : 'Verified Source'}</span>
                  </span>
                </>
              )}
              {dateInfo.badge === 'NEW' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="px-1.5 py-0.5 rounded bg-[#FACC15] text-[#071535] font-extrabold uppercase tracking-wide text-[10px]">
                    {isHindi ? 'नया अपडेट' : 'NEW'}
                  </span>
                </>
              )}
              {dateInfo.badge === 'UPDATED' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="px-1.5 py-0.5 rounded bg-[#FACC15] text-[#071535] font-extrabold uppercase tracking-wide text-[10px]">
                    {isHindi ? 'अपडेटेड' : 'UPDATED'}
                  </span>
                </>
              )}
            </div>

            <h1 className="text-[22px] sm:text-[28px] lg:text-[32px] font-extrabold text-[#0B235B] leading-[1.3] [text-wrap:balance] break-words">
              {title}
            </h1>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#374151] tabular-nums">
                <span className="font-semibold text-black">
                  {post.author?.trim()
                    ? isHindi
                      ? `लेखक: ${post.author}`
                      : `By ${post.author}`
                    : isHindi
                    ? 'लेखक: Scheme 2U टीम'
                    : 'By Scheme 2U Team'}
                </span>
                {dateInfo.hasPublishedDate && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#0B235B]" />
                    <span>
                      {isHindi ? 'प्रकाशन:' : 'Published:'} {dateInfo.publishedDate}
                    </span>
                  </span>
                )}
                {dateInfo.hasDistinctUpdatedDate && (
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {isHindi ? 'अपडेट:' : 'Updated:'} {dateInfo.updatedDate}
                    </span>
                  </span>
                )}
                {verifiedDateStr && (
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                    <span>
                      {isHindi ? 'जाँच तिथि:' : 'Checked:'} {verifiedDateStr}
                    </span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#0B235B]" />
                  <span>
                    {readingMinutes} {isHindi ? 'मिनट पढ़ें' : 'min read'}
                  </span>
                </span>
              </div>

              {/* Quick reader action buttons */}
              <div className="no-print flex flex-wrap items-center gap-1.5">
                {hasBothLanguages && (
                  <button
                    type="button"
                    onClick={toggleLanguage}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#EFF6FF] text-xs font-bold text-[#0B235B] cursor-pointer"
                  >
                    <Languages className="w-3.5 h-3.5" />
                    <span>{isHindi ? 'English में पढ़ें' : 'हिंदी में पढ़ें'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#EFF6FF] text-xs font-bold text-black cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5 text-[#0B235B]" />
                  <span className="hidden sm:inline">{isHindi ? 'शेयर' : 'Share'}</span>
                </button>
              </div>
            </div>
          </header>

          {/* 3. Short Introduction */}
          {summary && (
            <div data-section="short-introduction" className={SCHEME2U_DESIGN.introBox}>
              <p className="text-xs font-extrabold text-[#0B235B] uppercase tracking-wide flex items-center gap-1.5">
                <Info className="w-4 h-4 shrink-0" />
                <span>{isHindi ? 'संक्षिप्त परिचय (Short Introduction)' : 'Short Introduction'}</span>
              </p>
              <div className={SCHEME2U_DESIGN.paragraphText}>
                <RichMarkdownArticle content={summary} />
              </div>
            </div>
          )}

          {/* 4. Important Information */}
          {summaryHighlights.length > 0 && (
            <section
              data-section="important-information"
              aria-label={isHindi ? 'महत्वपूर्ण जानकारी' : 'Important Information'}
              className={SCHEME2U_DESIGN.card}
            >
              <div className={SCHEME2U_DESIGN.navyHeaderBar}>
                <span className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#FACC15] shrink-0" />
                  <span>{isHindi ? 'महत्वपूर्ण जानकारी (Important Information)' : 'Important Information'}</span>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#E2E8F0] tabular-nums">
                {summaryHighlights.map((item, idx) => (
                  <div
                    key={idx}
                    className={`p-3.5 ${
                      item.urgent
                        ? 'bg-[#FACC15]/18 border-l-4 border-[#FACC15]'
                        : item.highlight
                        ? 'bg-[#EFF6FF]'
                        : 'bg-white'
                    }`}
                  >
                    <p className="text-[11px] font-bold text-[#374151]">
                      {item.label}
                    </p>
                    <p
                      className={`mt-1 text-sm font-extrabold break-words ${
                        item.urgent
                          ? 'text-[#071535]'
                          : item.highlight
                          ? 'text-[#0B235B]'
                          : 'text-black'
                      }`}
                    >
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 5. Complete Detailed Article (TOC + Body + Dates + Eligibility/Fee + Selection + Documents + Process + Instructions) */}
          {tocItems.length >= 2 && (
            <nav
              aria-label={isHindi ? 'विषय सूची' : 'Table of contents'}
              className="no-print rounded-xl border border-[#CBD5E1] bg-[#EFF6FF] overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setTocOpen((o) => !o)}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left text-xs sm:text-sm font-extrabold text-[#0B235B] cursor-pointer"
                aria-expanded={tocOpen}
              >
                <span className="flex items-center gap-2">
                  <List className="w-4 h-4 shrink-0" />
                  <span>{isHindi ? 'इस लेख में (Table of Contents)' : 'In This Article'}</span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${tocOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {tocOpen && (
                <ol className="px-4 pb-3.5 pt-1 space-y-2 text-[13px] sm:text-sm border-t border-[#CBD5E1] bg-white">
                  {tocItems.map((item, idx) => (
                    <li key={item.id} className="pt-1.5">
                      <a
                        href={`#${item.id}`}
                        className="flex items-start gap-2 text-black hover:text-[#0B235B] font-semibold leading-snug"
                      >
                        <span className="text-[#0B235B] font-bold tabular-nums shrink-0">
                          {idx + 1}.
                        </span>
                        <span className="break-words">{item.text}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              )}
            </nav>
          )}

          {/* 6a. Full Article Body (Rich Markdown) */}
          {bodyContent.trim() && (
            <section data-section="detailed-article" className="space-y-2 text-black">
              <RichMarkdownArticle content={bodyContent} />
            </section>
          )}

          {/* 6b. Important Dates — Vertical list on mobile, responsive table on sm+ */}
          {validDates.length > 0 && (
            <section id="sec-important-dates" className="scroll-mt-24 space-y-3">
              <h2 className={SCHEME2U_DESIGN.sectionTitle}>
                <Calendar className="w-5 h-5 shrink-0" />
                <span>{isHindi ? 'महत्वपूर्ण तिथियाँ (Important Dates)' : 'Important Dates'}</span>
              </h2>
              <ul className="sm:hidden divide-y divide-[#E2E8F0] rounded-xl border border-[#CBD5E1] overflow-hidden tabular-nums bg-white">
                {validDates.map((d, idx) => (
                  <li
                    key={idx}
                    className={`p-3.5 space-y-0.5 ${
                      d.urgent
                        ? 'bg-[#FACC15]/18 border-l-4 border-[#FACC15]'
                        : 'bg-white'
                    }`}
                  >
                    <p className="text-xs font-bold text-[#374151]">{d.label}</p>
                    <p
                      className={`text-sm font-extrabold break-words ${
                        d.urgent ? 'text-[#071535]' : 'text-black'
                      }`}
                    >
                      {d.value}
                    </p>
                  </li>
                ))}
              </ul>
              <div className="hidden sm:block w-full overflow-x-auto overscroll-x-contain rounded-xl border border-[#CBD5E1] bg-white">
                <table className="w-full min-w-[340px] text-left text-xs sm:text-sm tabular-nums border-collapse">
                  <thead>
                    <tr className={SCHEME2U_DESIGN.tableHeaderRow}>
                      <th className="px-4 py-2.5 font-extrabold">
                        {isHindi ? 'कार्यक्रम / चरण' : 'Event / Stage'}
                      </th>
                      <th className="px-4 py-2.5 font-extrabold">
                        {isHindi ? 'तिथि' : 'Date'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {validDates.map((d, idx) => (
                      <tr
                        key={idx}
                        className={
                          d.urgent
                            ? 'bg-[#FACC15]/18'
                            : idx % 2 === 1
                            ? 'bg-[#F8FAFC]'
                            : 'bg-white'
                        }
                      >
                        <td className="px-4 py-2.5 font-semibold text-[#374151]">
                          {d.label}
                        </td>
                        <td
                          className={`px-4 py-2.5 font-extrabold ${
                            d.urgent ? 'text-[#071535]' : 'text-black'
                          }`}
                        >
                          {d.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* 6c. Eligibility, Age Limit & Application Fee */}
          {(hasEligibility || hasAgeLimit || hasFee) && (
            <section id="sec-eligibility" className="scroll-mt-24 space-y-4">
              <h2 className={SCHEME2U_DESIGN.sectionTitle}>
                <GraduationCap className="w-5 h-5 shrink-0" />
                <span>{isHindi ? 'पात्रता, आयु सीमा एवं आवेदन शुल्क' : 'Eligibility, Age Limit & Fee'}</span>
              </h2>
              <div className="space-y-4">
                {hasEligibility && (
                  <div className="p-4 sm:p-5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-2.5">
                    <h3 className="text-sm font-extrabold text-[#0B235B] flex items-center gap-1.5">
                      <GraduationCap className="w-4 h-4 text-[#0B235B]" />
                      <span>{isHindi ? profile.fields.eligibility.labelHi : profile.fields.eligibility.labelEn}</span>
                    </h3>
                    <ol className="space-y-2 text-sm text-black leading-relaxed">
                      {eligibilityLines.map((line, i) => (
                        <li key={i} className="flex items-start gap-2.5 break-words">
                          <span className="w-5 h-5 rounded-md bg-[#0B235B] text-[#FACC15] text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                            {i + 1}
                          </span>
                          <span>{renderInlineFormatted(line)}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {hasAgeLimit && (
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-2">
                    <h3 className="text-sm font-extrabold text-[#0B235B] flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-[#0B235B]" />
                      <span>{isHindi ? profile.fields.ageLimit.labelHi : profile.fields.ageLimit.labelEn}</span>
                    </h3>
                    <ul className="space-y-1.5 text-sm text-black leading-relaxed tabular-nums">
                      {ageLimitLines.map((line, i) => (
                        <li key={i} className="flex items-start gap-2 break-words">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#0B235B] shrink-0 mt-2" />
                          <span>{renderInlineFormatted(line)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {hasFee && (
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-2">
                    <h3 className="text-sm font-extrabold text-[#0B235B] flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-[#0B235B]" />
                      <span>{isHindi ? profile.fields.applicationFee.labelHi : profile.fields.applicationFee.labelEn}</span>
                    </h3>
                    <ul className="space-y-1.5 text-sm text-black leading-relaxed tabular-nums">
                      {feeLines.map((line, i) => (
                        <li key={i} className="flex items-start gap-2 break-words">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#0B235B] shrink-0 mt-2" />
                          <span>{renderInlineFormatted(line)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 6d. Selection / Verification / Payment Process */}
          {hasSelection && (
            <section className="space-y-2.5">
              <h2 className={SCHEME2U_DESIGN.sectionTitle}>
                <ShieldCheck className="w-5 h-5 shrink-0" />
                <span>
                  {isHindi ? profile.fields.selectionProcess.labelHi : profile.fields.selectionProcess.labelEn}
                </span>
              </h2>
              <RichMarkdownArticle content={selectionProcessText} />
            </section>
          )}

          {/* 6e. Interactive Documents Checklist */}
          {docItems.length > 0 && (
            <section id="sec-documents" className="scroll-mt-24 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b-2 border-[#E2E8F0]">
                <h2 className="text-lg sm:text-xl font-extrabold text-[#0B235B] flex items-center gap-2">
                  <FileText className="w-5 h-5 shrink-0" />
                  <span>{isHindi ? 'आवश्यक दस्तावेज़ चेकलिस्ट' : 'Required Documents Checklist'}</span>
                </h2>
                <span className="no-print text-xs font-bold text-emerald-700 tabular-nums">
                  {checkedCount}/{docItems.length} {isHindi ? 'तैयार' : 'ready'}
                </span>
              </div>
              <p className="no-print text-xs text-[#374151]">
                {isHindi
                  ? 'आवेदन करने से पहले अपने तैयार दस्तावेज़ों पर टिक लगाकर जांच लें।'
                  : 'Tap each document below to check off what you already have ready.'}
              </p>
              <ul className="space-y-2.5">
                {docItems.map((doc, idx) => {
                  const isChecked = Boolean(checkedDocs[idx]);
                  return (
                    <li key={idx}>
                      <button
                        type="button"
                        onClick={() =>
                          setCheckedDocs((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                        className={`w-full min-h-[44px] flex items-start gap-2.5 p-3 rounded-xl border text-left text-sm transition-colors cursor-pointer ${
                          isChecked
                            ? 'bg-emerald-50 border-emerald-300 text-black'
                            : 'bg-[#F8FAFC] border-[#CBD5E1] text-black hover:border-[#0B235B]'
                        }`}
                      >
                        {isChecked ? (
                          <CheckSquare className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-[#374151] shrink-0 mt-0.5" />
                        )}
                        <span className={`break-words ${isChecked ? 'line-through opacity-80' : ''}`}>
                          {doc}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* 6f. Detailed Vertical Step-by-Step Application Process */}
          {applySteps.length > 0 && (
            <section id="sec-how-to-apply" className="scroll-mt-24 space-y-3.5">
              <h2 className={SCHEME2U_DESIGN.sectionTitle}>
                <ListChecks className="w-5 h-5 shrink-0" />
                <span>{isHindi ? profile.fields.howToApply.labelHi : profile.fields.howToApply.labelEn}</span>
              </h2>
              <ol className="space-y-3">
                {applySteps.map((step) => (
                  <li
                    key={step.stepNumber}
                    className="rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] p-4 space-y-2"
                  >
                    <div className="flex items-start gap-3">
                      <span className="px-2.5 py-1 rounded-lg bg-[#0B235B] text-[#FACC15] text-xs font-extrabold shrink-0 tabular-nums">
                        Step {step.stepNumber}
                      </span>
                      <h3 className="text-sm sm:text-[15.5px] font-extrabold text-[#0B235B] leading-snug break-words">
                        {renderInlineFormatted(step.title)}
                      </h3>
                    </div>
                    {step.details.length > 0 && (
                      <ul className="list-disc pl-6 sm:pl-12 space-y-1.5 text-sm text-black leading-relaxed break-words marker:text-[#0B235B]">
                        {step.details.map((detail, di) => (
                          <li key={di}>{renderInlineFormatted(detail)}</li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* 6g. Important Instructions (inside Complete Detailed Article, before Important Links) */}
          {hasInstructions && (
            <section className="p-4 sm:p-5 rounded-xl bg-[#FACC15]/15 border border-[#FACC15] space-y-2">
              <h2 className="text-sm sm:text-base font-extrabold text-[#071535] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-[#0B235B] shrink-0" />
                <span>{isHindi ? 'महत्वपूर्ण निर्देश (Important Instructions)' : 'Important Instructions'}</span>
              </h2>
              <div className="text-sm text-black leading-[1.75] break-words">
                <RichMarkdownArticle content={importantInstructionsText} />
              </div>
            </section>
          )}

          {/* 7. Important Links — single deduplicated section (1–3 useful links) ALWAYS immediately above FAQs */}
          {importantLinksResult.links.length > 0 && (
            <section
              id="sec-official-links"
              data-section="important-links"
              className="scroll-mt-24 rounded-2xl border border-[#CBD5E1] bg-[#EFF6FF] overflow-hidden"
            >
              <div className="px-4 py-3 bg-[#0B235B] text-white text-sm font-extrabold flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <ExternalLink className="w-4 h-4 text-[#FACC15] shrink-0" />
                  <span>{isHindi ? 'महत्वपूर्ण लिंक (Important Links)' : 'Important Links'}</span>
                </span>
              </div>
              <div className="divide-y divide-[#E2E8F0] bg-white">
                {importantLinksResult.links.map((lnk) => {
                  const canPreviewPdf = lnk.isPdf && hasPdfUrl && lnk.url === (post.officialPdfUrl || '').trim();
                  return (
                    <div
                      key={lnk.key}
                      className="p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <span className="text-sm font-bold text-black flex flex-wrap items-center gap-2 break-words min-w-0">
                        <span>{lnk.label}</span>
                        {lnk.linkType && (
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-extrabold shrink-0 ${
                              lnk.isPdf
                                ? 'bg-red-100 text-red-800 border border-red-200'
                                : lnk.kind === 'official'
                                ? 'bg-blue-50 text-[#0B235B] border border-blue-200'
                                : 'bg-slate-100 text-slate-800 border border-slate-300'
                            }`}
                          >
                            {lnk.linkType}
                          </span>
                        )}
                      </span>
                      <div className="flex flex-wrap gap-2 shrink-0">
                        {canPreviewPdf && (
                          <button
                            type="button"
                            onClick={() => setShowPdfPreview(true)}
                            className="no-print min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#EFF6FF] text-black text-xs sm:text-sm font-bold cursor-pointer"
                          >
                            <Eye className="w-4 h-4 text-[#0B235B]" />
                            <span>{isHindi ? 'PDF देखें' : 'Preview PDF'}</span>
                          </button>
                        )}
                        <a
                          href={lnk.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={
                            lnk.isPdf
                              ? 'min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-extrabold transition-colors'
                              : lnk.kind === 'official'
                              ? 'min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border-2 border-[#0B235B] bg-white text-[#0B235B] hover:bg-[#EFF6FF] text-xs sm:text-sm font-extrabold transition-colors'
                              : lnk.kind === 'primary'
                              ? 'min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#0B235B] hover:bg-[#071535] text-white text-xs sm:text-sm font-extrabold transition-colors'
                              : 'min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-[#0B235B] bg-white text-[#0B235B] hover:bg-[#EFF6FF] text-xs sm:text-sm font-extrabold transition-colors'
                          }
                        >
                          {lnk.isPdf && <FileDown className="w-4 h-4" />}
                          <span>{lnk.actionLabel}</span>
                          {!lnk.isPdf && (
                            <ExternalLink
                              className={`w-3.5 h-3.5 ${lnk.kind === 'primary' ? 'text-[#FACC15]' : ''}`}
                            />
                          )}
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 8. FAQs — All answers displayed open by default (no click required) */}
          {validFaqs.length > 0 && (
            <section id="sec-faqs" data-section="faqs" className="scroll-mt-24 space-y-3">
              <h2 className={SCHEME2U_DESIGN.sectionTitle}>
                <HelpCircle className="w-5 h-5 shrink-0" />
                <span>{isHindi ? 'अक्सर पूछे जाने वाले प्रश्न (FAQs)' : 'Frequently Asked Questions'}</span>
              </h2>
              <div className="space-y-2.5">
                {validFaqs.map((faq, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] overflow-hidden"
                  >
                    <h3 className="px-4 py-3 text-sm font-bold text-[#0B235B] break-words leading-snug">
                      {stripRawMarkdownSymbols(faq.q)}
                    </h3>
                    <div className="px-4 pb-3.5 pt-2.5 text-sm text-black bg-white leading-relaxed border-t border-[#E2E8F0] break-words">
                      {renderInlineFormatted(faq.a)}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 8b. Optional YouTube Video Section (rendered ONLY when a valid YouTube URL exists) */}
          {safeYouTubeEmbedUrl && (
            <section
              id="sec-video"
              data-section="youtube-video"
              aria-label={isHindi ? 'इस विषय पर वीडियो देखें' : 'Watch Video on This Topic'}
              className="no-print scroll-mt-24 rounded-2xl border border-[#CBD5E1] bg-white overflow-hidden"
            >
              <div className={SCHEME2U_DESIGN.navyHeaderBar}>
                <span className="flex items-center gap-2">
                  <Youtube className="w-4 h-4 text-[#FACC15] shrink-0" />
                  <span>{isHindi ? 'इस विषय पर वीडियो देखें' : 'Watch Video on This Topic'}</span>
                </span>
              </div>
              <div className="w-full aspect-video bg-[#071535]">
                <iframe
                  src={safeYouTubeEmbedUrl}
                  title={title || (isHindi ? 'Scheme 2U वीडियो गाइड' : 'Scheme 2U Video Guide')}
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                  sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="w-full h-full border-0 block"
                />
              </div>
            </section>
          )}

          {/* Transparency Disclaimer */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#374151] leading-relaxed">
            <strong className="text-[#0B235B]">
              {isHindi ? 'अस्वीकरण (Disclaimer): ' : 'Disclaimer: '}
            </strong>
            {isHindi
              ? 'Scheme 2U एक स्वतंत्र शैक्षणिक व सूचना पोर्टल है। यह किसी सरकारी विभाग या आयोग से संबद्ध नहीं है। अंतिम आवेदन, शुल्क भुगतान या दस्तावेज़ सत्यापन से पूर्व ऊपर दिए गए आधिकारिक पोर्टल / PDF नोटिस पर मूल विवरण अवश्य जाँचें।'
              : 'Scheme 2U is an independent informational portal and is not affiliated with any government department or commission. Always verify final dates, fees, and eligibility on the official portal / PDF notice above before applying.'}
          </div>

          {/* Professional Author / Editor Profile Card (shown once below every post) */}
          <section
            data-section="editor-profile"
            aria-label="Rahul Kumar — Founder & Editor, Scheme 2U"
            className="rounded-2xl border border-[#CBD5E1] bg-white overflow-hidden shadow-xs"
          >
            <div className="px-4 py-2 bg-[#0B235B] border-b-2 border-[#FACC15] flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#FACC15]">
                {isHindi ? 'लेखक एवं संपादक (Author & Editor)' : 'Author & Editor Profile'}
              </span>
              <span className="text-[11px] font-bold text-white/85">
                Scheme 2U
              </span>
            </div>
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left">
              <div className="w-[84px] sm:w-[96px] aspect-[5/6] rounded-xl p-0.5 bg-gradient-to-br from-[#FACC15] to-[#0B235B] shrink-0 overflow-hidden shadow-xs">
                <img
                  src="/images/scheme2u-founder.png"
                  width={1200}
                  height={1440}
                  alt="Rahul Kumar — Founder & Editor, Scheme 2U"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full rounded-[10px] object-contain bg-[#0A1D47] block"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <div className="space-y-1.5">
                  <h2 className="text-base sm:text-lg font-extrabold text-[#0B235B] leading-tight">
                    Rahul Kumar
                  </h2>
                  <p className="inline-block px-2.5 py-0.5 rounded-md bg-[#FACC15]/20 text-[#071535] border border-[#FACC15]/75 text-xs font-bold leading-snug">
                    Founder &amp; Editor | SEO Specialist | Content Quality &amp; Fact-Checking
                  </p>
                </div>
                <p
                  lang="en"
                  className="text-xs sm:text-[13.5px] text-[#374151] leading-relaxed"
                >
                  Rahul Kumar is the Founder and Editor of Scheme 2U. He works on creating, reviewing and improving informative content related to Bihar government schemes, jobs, education, scholarships and online public services. His focus is on content accuracy, SEO quality, clear presentation and making important information easier for readers to understand.
                </p>
                <p
                  lang="hi"
                  className="pt-2 border-t border-slate-100 text-xs sm:text-[13.5px] text-[#1F2937] leading-relaxed"
                >
                  राहुल कुमार, Scheme 2U के Founder एवं Editor हैं। वे बिहार की सरकारी योजनाओं, सरकारी नौकरियों, शिक्षा, स्कॉलरशिप और ऑनलाइन सेवाओं से जुड़ी जानकारियों को तैयार करने एवं उनकी गुणवत्ता जाँचने का काम करते हैं। उनका उद्देश्य पाठकों तक उपयोगी, स्पष्ट और तथ्य-जाँची हुई जानकारी पहुँचाना है।
                </p>
              </div>
            </div>
          </section>

          {/* Share & Join Community Bar */}
          <div className="no-print pt-4 border-t border-[#E2E8F0] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold text-[#0B235B] mr-1">
                  {isHindi ? 'इस जानकारी को शेयर करें:' : 'Share this update:'}
                </span>
                <a
                  href={whatsappShareHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
                <a
                  href={telegramShareHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0088CC] hover:bg-[#0077B3] text-white text-xs font-bold"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Telegram</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-black text-xs font-bold cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5 text-[#0B235B]" />}
                  <span>{copied ? (isHindi ? 'कॉपी हो गया' : 'Copied') : isHindi ? 'लिंक कॉपी' : 'Copy Link'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#EFF6FF] text-[#0B235B] text-xs font-bold cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                  <span>{isHindi ? 'ऊपर जाएं' : 'Top'}</span>
                </button>
              </div>
            </div>

            {/* Compact mobile/footer community strip */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 p-3.5 rounded-xl bg-[#EFF6FF] border border-[#CBD5E1] text-xs">
              <span className="font-bold text-black">
                {isHindi
                  ? 'सरकारी अपडेट सबसे पहले पाने के लिए जुड़ें:'
                  : 'Get verified updates instantly:'}
              </span>
              <div className="flex flex-wrap gap-2">
                <a
                  href={telegramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#0088CC] hover:underline"
                >
                  Telegram
                </a>
                <span aria-hidden="true" className="text-[#374151]">·</span>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#16A34A] hover:underline"
                >
                  WhatsApp
                </a>
                <span aria-hidden="true" className="text-[#374151]">·</span>
                <a
                  href={youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#CC0000] hover:underline"
                >
                  YouTube (@Scheme2U)
                </a>
                <span aria-hidden="true" className="text-[#374151]">·</span>
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#E1306C] hover:underline"
                >
                  Instagram
                </a>
                <span aria-hidden="true" className="text-[#374151]">·</span>
                <a
                  href={`mailto:${contactEmail}`}
                  className="font-bold text-[#0B235B] hover:underline"
                >
                  {contactEmail}
                </a>
              </div>
            </div>
          </div>

          {/* 9. Related Posts Rich Grid (only shown when genuinely matching posts exist) */}
          {relatedPosts.length > 0 && (
            <section data-section="related-posts" className="no-print pt-5 border-t-2 border-[#E2E8F0] space-y-4">
              <h2 className={SCHEME2U_DESIGN.sectionTitle}>
                {isHindi ? 'संबंधित महत्वपूर्ण पोस्ट (Related Posts)' : 'Related Updates'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {relatedPosts.map((item) => {
                  const itemTitle = isHindi
                    ? item.titleHi || item.titleEn
                    : item.titleEn || item.titleHi;
                  const itemCat = getCategoryById(item.category);
                  const itemDate =
                    formatFirestoreDate(item.publishedAt) ||
                    formatFirestoreDate(item.updatedAt);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigateToPost(item.slug)}
                      className="text-left rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#0B235B] hover:bg-[#EFF6FF] p-3.5 flex flex-col gap-1 transition-colors cursor-pointer group"
                    >
                      <div className="space-y-1 min-w-0">
                        <p className="text-[11px] font-bold text-[#0B235B]">
                          {isHindi ? itemCat?.labelHi || item.category : itemCat?.labelEn || item.category}
                          {itemDate ? ` · ${itemDate}` : ''}
                        </p>
                        <h3 className="text-sm font-bold text-black group-hover:text-[#0B235B] line-clamp-2 leading-snug">
                          {itemTitle}
                        </h3>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </article>

        {/* RIGHT: Sticky Sidebar (~30%, stacks below article on mobile — NO direct apply link) */}
        <PostSidebar
          currentPost={post}
          allPublishedPosts={publishedCmsPosts}
          isHindi={isHindi}
          siteSettings={siteSettings}
          onNavigatePost={navigateToPost}
          onNavigateCategory={navigateToCategory}
          onNavigateHome={navigateToHome}
          onNavigatePolicy={navigateToPolicy}
        />
      </div>

      {/* Floating Back to Top */}
      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label={isHindi ? 'ऊपर जाएं' : 'Back to top'}
          className="no-print fixed bottom-5 left-5 sm:left-auto sm:right-6 z-40 w-11 h-11 rounded-full bg-[#0B235B] hover:bg-[#071535] text-yellow-400 border border-yellow-400/50 shadow-lg flex items-center justify-center cursor-pointer transition-transform active:scale-95"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}

      {/* Fullscreen Featured Image Zoom Modal */}
      {showImageZoom && hasFeaturedImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={post.imageAltText || title}
          onClick={() => setShowImageZoom(false)}
          className="no-print fixed inset-0 z-50 bg-slate-950/85 p-4 flex flex-col items-center justify-center gap-3"
        >
          <button
            type="button"
            onClick={() => setShowImageZoom(false)}
            aria-label={isHindi ? 'बंद करें' : 'Close'}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={post.featuredImageUrl}
            alt={post.imageAltText || title}
            onClick={(e) => e.stopPropagation()}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[82vh] object-contain rounded-xl bg-white"
          />
          {post.imageAltText?.trim() && (
            <p className="text-xs sm:text-sm text-slate-200 text-center max-w-2xl">
              {post.imageAltText}
            </p>
          )}
        </div>
      )}

      {/* Official Notification PDF Preview Modal */}
      {showPdfPreview && hasPdfUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isHindi ? 'आधिकारिक PDF प्रीव्यू' : 'Official PDF Preview'}
          className="no-print fixed inset-0 z-50 bg-slate-950/80 p-3 sm:p-6 flex items-center justify-center"
          onClick={() => setShowPdfPreview(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl h-[88vh] max-h-full min-h-0 bg-white dark:bg-slate-900 rounded-2xl border border-slate-300 dark:border-slate-700 overflow-hidden flex flex-col shadow-2xl"
          >
            <div className="shrink-0 px-4 py-3 bg-[#071535] text-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-yellow-400 shrink-0" />
                <span className="text-xs sm:text-sm font-extrabold truncate">
                  {isHindi ? 'आधिकारिक PDF प्रीव्यू' : 'Official Notification PDF'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={post.officialPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-yellow-400 text-[#071535] text-xs font-extrabold hover:bg-yellow-300"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>{isHindi ? 'नए टैब में खोलें / डाउनलोड' : 'Open / Download'}</span>
                </a>
                <button
                  type="button"
                  onClick={() => setShowPdfPreview(false)}
                  aria-label={isHindi ? 'बंद करें' : 'Close'}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="shrink-0 px-4 py-2 bg-amber-50 dark:bg-amber-950/35 border-b border-amber-200 dark:border-amber-900/50 text-[11px] sm:text-xs text-amber-900 dark:text-amber-200">
              {isHindi
                ? 'कुछ सरकारी पोर्टल (.gov.in) और मोबाइल ब्राउज़र (Chrome Android / Safari iOS) पेज के अंदर PDF प्रीव्यू रोकते हैं। यदि नीचे खाली दिखे या पूरा न खुले तो ऊपर "नए टैब में खोलें / डाउनलोड" बटन दबाएँ।'
                : 'Some government portals (.gov.in) and mobile browsers (Chrome Android / Safari iOS) block embedded PDF previews. If the viewer below is blank, click "Open / Download" above.'}
            </div>
            <iframe
              src={post.officialPdfUrl}
              title={isHindi ? 'आधिकारिक PDF अधिसूचना' : 'Official PDF Notification'}
              referrerPolicy="no-referrer"
              className="w-full flex-1 min-h-0 border-0 bg-slate-100 dark:bg-slate-950"
            />
          </div>
        </div>
      )}
    </div>
  );
};
