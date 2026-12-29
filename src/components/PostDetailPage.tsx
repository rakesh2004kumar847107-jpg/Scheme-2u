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
  ZoomIn,
  Languages,
  CheckSquare,
  Square
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getCategoryById } from '../data/categories';
import { SOCIAL_LINKS } from '../data/social';
import { CmsPost, formatFirestoreDate, isSafeHttpUrl } from '../types/cms';
import { fetchPublishedPostBySlug } from '../services/firestoreService';
import { getPostDateInfo, getRelatedCmsPosts } from '../utils/postDisplay';
import {
  getPostContentProfile,
  isMissingConfirmationText,
  parseStructuredHowToApply
} from '../utils/postStructure';
import {
  RichMarkdownArticle,
  deduplicateArticleContent,
  estimateReadingTimeMinutes,
  extractTocFromMarkdown,
  renderInlineFormatted,
  stripRawMarkdownSymbols
} from '../utils/markdownRenderer';
import { PostSidebar } from './PostSidebar';

const PRESENTER_PRIMARY_SRC = '/assets/aistudio/file_000000006908821183350f9a9c065704_734b3b7f.png';
const PRESENTER_FALLBACK_SRC = '/images/scheme2u-founder.png';

/**
 * Reuses the exact original Scheme 2U presenter photograph & HeroBanner visual
 * identity at the absolute top of every Post Detail Page (zero regeneration,
 * zero cropping on its native 3:2 aspect ratio, responsive mobile to desktop).
 */
const PostPresenterBanner: React.FC<{
  isHindi: boolean;
  tagline?: string;
  onBrandClick: () => void;
}> = ({ isHindi, tagline, onBrandClick }) => {
  const [imgSrc, setImgSrc] = useState(PRESENTER_PRIMARY_SRC);

  return (
    <section
      aria-label="Scheme 2U Presenter Banner"
      data-section="presenter-banner"
      className="no-print relative w-full overflow-hidden rounded-2xl bg-gradient-to-br from-[#061433] via-[#0B235B] to-[#1740A0] text-white border border-blue-900/60"
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #93C5FD 1px, transparent 1px), linear-gradient(to bottom, #93C5FD 1px, transparent 1px)',
          backgroundSize: '36px 36px'
        }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-16 -left-16 w-56 h-56 rounded-full bg-blue-400/20 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative px-4 py-4 sm:px-6 sm:py-5 lg:px-7 lg:py-5 flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
        <div className="shrink-0 w-full sm:w-[220px] md:w-[250px] lg:w-[270px] max-w-[300px] mx-auto sm:mx-0">
          <div className="w-full aspect-[3/2] rounded-xl p-1 bg-gradient-to-br from-yellow-300 via-yellow-400 to-white/80 shadow-[0_10px_26px_-10px_rgba(2,8,23,0.65)]">
            <div className="w-full h-full rounded-[9px] overflow-hidden border-2 border-[#0B235B] bg-[#0A1D47] flex items-center justify-center">
              <img
                src={imgSrc}
                width={1536}
                height={1024}
                onError={() => {
                  if (imgSrc !== PRESENTER_FALLBACK_SRC) {
                    setImgSrc(PRESENTER_FALLBACK_SRC);
                  }
                }}
                alt="Founder and Presenter of Scheme 2U"
                referrerPolicy="no-referrer"
                fetchPriority="high"
                loading="eager"
                className="w-full h-full object-contain object-center block"
              />
            </div>
          </div>
        </div>

        <div className="flex-1 min-w-0 text-center sm:text-left space-y-1.5">
          <button
            type="button"
            onClick={onBrandClick}
            className="text-2xl sm:text-[26px] lg:text-3xl font-extrabold tracking-tight text-white leading-none cursor-pointer hover:opacity-95 transition-opacity"
          >
            SCHEME <span className="text-yellow-400">2U</span>
          </button>
          <p className="text-xs sm:text-[13px] font-semibold text-yellow-300 break-words">
            Sarkari Yojana, Sarkari Update · {tagline || 'Bihar First - All India Second'}
          </p>
          <p className="text-xs sm:text-[13px] text-blue-100/95 leading-relaxed max-w-2xl mx-auto sm:mx-0 break-words">
            {isHindi
              ? 'बिहार और भारत की सरकारी भर्तियों, छात्रवृत्ति, योजना, एडमिट कार्ड, रिजल्ट और ऑनलाइन सेवाओं की आधिकारिक स्रोत आधारित सरल जानकारी।'
              : 'Source-checked updates for Bihar & All-India Government Jobs, Scholarships, Schemes, Admit Cards, Results & Online Services.'}
          </p>
          <p className="text-[11px] font-medium text-yellow-200/90 pt-0.5">
            {isHindi ? 'संस्थापक एवं प्रस्तुतकर्ता · @Scheme2U' : 'Founder & Presenter · @Scheme2U'}
          </p>
        </div>
      </div>
    </section>
  );
};

const RelatedPostThumbnail: React.FC<{
  src?: string;
  alt: string;
  categoryLabel: string;
}> = ({ src, alt, categoryLabel }) => {
  const [failed, setFailed] = useState(false);

  if (!isSafeHttpUrl(src) || failed) {
    return (
      <div className="w-full aspect-video rounded-xl bg-gradient-to-br from-[#061433] via-[#0B235B] to-[#1740A0] flex flex-col items-center justify-center p-3 text-center">
        <span className="text-sm font-extrabold tracking-tight text-white">
          SCHEME <span className="text-yellow-400">2U</span>
        </span>
        <span className="mt-1 text-[11px] font-semibold text-blue-100 line-clamp-1">
          {categoryLabel}
        </span>
      </div>
    );
  }

  return (
    <div className="w-full aspect-video rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 overflow-hidden">
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover block"
      />
    </div>
  );
};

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
    .filter(Boolean);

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

  const relatedPosts = useMemo(
    () => (post ? getRelatedCmsPosts(post, publishedCmsPosts, 4) : []),
    [post, publishedCmsPosts]
  );

  // Choose Hindi-first content cleanly and strip any accidental raw symbols from headline
  const title = post
    ? stripRawMarkdownSymbols(
        isHindi ? post.titleHi || post.titleEn : post.titleEn || post.titleHi
      )
    : '';
  const summary = post
    ? (isHindi ? post.shortSummaryHi || post.shortSummaryEn : post.shortSummaryEn || post.shortSummaryHi).trim()
    : '';
  const rawBodyContent = post
    ? isHindi
      ? post.fullContentHi || post.fullContentEn
      : post.fullContentEn || post.fullContentHi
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
        value: post.applicationStartDate,
        urgent: false
      },
      {
        label: isHindi ? profile.fields.applicationLastDate.labelHi : profile.fields.applicationLastDate.labelEn,
        value: post.applicationLastDate,
        urgent: true
      },
      {
        label: isHindi ? profile.fields.examDate.labelHi : profile.fields.examDate.labelEn,
        value: post.examDate,
        urgent: false
      },
      {
        label: isHindi ? profile.fields.admitCardDate.labelHi : profile.fields.admitCardDate.labelEn,
        value: post.admitCardDate,
        urgent: false
      },
      {
        label: isHindi ? profile.fields.resultDate.labelHi : profile.fields.resultDate.labelEn,
        value: post.resultDate,
        urgent: false
      }
    ].filter((d) => d.value && d.value.trim().length > 0 && !isMissingConfirmationText(d.value));
  }, [post, isHindi]);

  const docItems = useMemo(
    () =>
      post?.requiredDocuments
        ? parseDocumentLines(post.requiredDocuments).map((d) => stripRawMarkdownSymbols(d))
        : [],
    [post?.requiredDocuments]
  );

  const applySteps = useMemo(
    () =>
      post?.howToApply && !isMissingConfirmationText(post.howToApply)
        ? parseStructuredHowToApply(post.howToApply)
        : [],
    [post?.howToApply]
  );

  const validFaqs = useMemo(
    () => (post?.faqs || []).filter((f) => f.q?.trim() && f.a?.trim()),
    [post?.faqs]
  );

  // Deduplicate redundant sections inside fullContentHi/En without modifying stored DB data
  const bodyContent = useMemo(() => {
    if (!post || !rawBodyContent.trim()) return '';
    return deduplicateArticleContent(rawBodyContent, {
      shortSummary: summary,
      hasStructuredDates: validDates.length > 0,
      hasStructuredEligibility:
        Boolean(post.eligibility?.trim()) && !isMissingConfirmationText(post.eligibility),
      hasStructuredAge:
        Boolean(post.ageLimit?.trim()) && !isMissingConfirmationText(post.ageLimit),
      hasStructuredFee:
        Boolean(post.applicationFee?.trim()) && !isMissingConfirmationText(post.applicationFee),
      hasStructuredDocs: docItems.length > 0,
      hasStructuredSelection:
        Boolean(post.selectionProcess?.trim()) && !isMissingConfirmationText(post.selectionProcess),
      hasStructuredHowToApply: applySteps.length > 0,
      hasStructuredOfficialLinks:
        isSafeHttpUrl(post.officialApplicationUrl) ||
        isSafeHttpUrl(post.officialPdfUrl) ||
        isSafeHttpUrl(post.officialWebsiteUrl),
      hasStructuredFaqs: validFaqs.length > 0,
      structuredRawTexts: {
        dates: validDates.map((d) => `${d.label} ${d.value}`).join(' '),
        eligibility: post.eligibility || '',
        docs: post.requiredDocuments || '',
        howToApply: post.howToApply || '',
        selection: post.selectionProcess || ''
      }
    });
  }, [post, rawBodyContent, summary, validDates, docItems.length, applySteps.length, validFaqs.length]);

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
    if (post.eligibility && !isMissingConfirmationText(post.eligibility)) {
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
    if (
      isSafeHttpUrl(post.officialApplicationUrl) ||
      isSafeHttpUrl(post.officialPdfUrl) ||
      isSafeHttpUrl(post.officialWebsiteUrl)
    ) {
      list.push({
        id: 'sec-official-links',
        text: isHindi ? 'आधिकारिक लिंक एवं PDF' : 'Official Links & PDF'
      });
    }
    if (validFaqs.length > 0) {
      list.push({
        id: 'sec-faqs',
        text: isHindi ? 'अक्सर पूछे जाने वाले प्रश्न' : 'FAQs'
      });
    }
    return list;
  }, [post, bodyContent, validDates.length, docItems.length, applySteps.length, validFaqs.length, isHindi]);

  const handleCopyLink = async () => {
    const shareUrl = window.location.href;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      showToast(isHindi ? 'पोस्ट का लिंक कॉपी हो गया!' : 'Post link copied!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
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

  const hasApplyUrl = isSafeHttpUrl(post.officialApplicationUrl);
  const hasPdfUrl = isSafeHttpUrl(post.officialPdfUrl);
  const hasWebsiteUrl = isSafeHttpUrl(post.officialWebsiteUrl);
  const hasOfficialSourceUrl = isSafeHttpUrl(post.officialSourceUrl);
  const hasFeaturedImage = isSafeHttpUrl(post.featuredImageUrl) && !featuredImgFailed;
  const isComposited16by9Banner =
    hasFeaturedImage &&
    typeof post.bannerWidth === 'number' &&
    typeof post.bannerHeight === 'number' &&
    post.bannerWidth > 0 &&
    post.bannerHeight > 0 &&
    Math.abs(post.bannerWidth / post.bannerHeight - 16 / 9) < 0.08;

  const hasVacancies = Boolean(post.totalVacancies?.trim()) && !isMissingConfirmationText(post.totalVacancies);
  const hasSalaryOrBenefit = Boolean(post.salaryPayScale?.trim()) && !isMissingConfirmationText(post.salaryPayScale);
  const hasAdvtNo = Boolean(post.advertisementNumber?.trim()) && !isMissingConfirmationText(post.advertisementNumber);
  const hasEligibility = Boolean(post.eligibility?.trim()) && !isMissingConfirmationText(post.eligibility);
  const hasAgeLimit = Boolean(post.ageLimit?.trim()) && !isMissingConfirmationText(post.ageLimit);
  const hasFee = Boolean(post.applicationFee?.trim()) && !isMissingConfirmationText(post.applicationFee);
  const hasSelection = Boolean(post.selectionProcess?.trim()) && !isMissingConfirmationText(post.selectionProcess);
  const hasInstructions =
    Boolean(post.importantInstructions?.trim()) && !isMissingConfirmationText(post.importantInstructions);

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
          value: post.applicationLastDate,
          urgent: true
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

  return (
    <div className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-5">
      {/* 1. TOP BANNER: Show 16:9 composited featured banner at very top (no duplicate), or existing Presenter Banner */}
      {isComposited16by9Banner ? (
        <figure className="no-print space-y-2">
          <button
            type="button"
            onClick={() => setShowImageZoom(true)}
            className="group relative w-full aspect-video rounded-2xl border border-blue-900/40 bg-[#061433] overflow-hidden block shadow-md cursor-zoom-in"
            aria-label={isHindi ? 'बैनर बड़ा करके देखें' : 'Zoom featured banner'}
          >
            <img
              src={post.featuredImageUrl}
              width={post.bannerWidth}
              height={post.bannerHeight}
              alt={post.imageAltText || title}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setFeaturedImgFailed(true)}
              className="w-full h-full object-cover object-top block"
            />
            <span className="no-print opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-950/80 text-white text-[11px] font-semibold">
              <ZoomIn className="w-3.5 h-3.5" />
              <span>{isHindi ? 'ज़ूम' : 'Zoom'}</span>
            </span>
          </button>
          {post.imageAltText?.trim() && (
            <figcaption className="text-xs text-slate-500 dark:text-slate-400 text-center">
              {post.imageAltText}
            </figcaption>
          )}
        </figure>
      ) : (
        <PostPresenterBanner
          isHindi={isHindi}
          tagline={siteSettings.tagline}
          onBrandClick={navigateToHome}
        />
      )}

      {/* Main 70 / 30 Desktop Split (Article first on mobile, Sidebar below) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,7fr)_minmax(290px,3fr)] xl:grid-cols-[minmax(0,70%)_minmax(0,30%)] gap-6 lg:gap-7 items-start">
        {/* LEFT: Main Article Column (~70%) */}
        <article className="print-article min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 lg:p-8 space-y-6">
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="no-print flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"
          >
            <button
              type="button"
              onClick={navigateToHome}
              className="hover:text-[#0B235B] dark:hover:text-yellow-300 font-semibold cursor-pointer"
            >
              {isHindi ? 'होम' : 'Home'}
            </button>
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
            <button
              type="button"
              onClick={() => navigateToCategory(post.category)}
              className="hover:text-[#0B235B] dark:hover:text-yellow-300 font-semibold cursor-pointer"
            >
              {isHindi ? categoryInfo?.labelHi || post.category : categoryInfo?.labelEn || post.category}
            </button>
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
            <span className="text-slate-700 dark:text-slate-300 font-medium line-clamp-1 max-w-[260px] sm:max-w-[420px]">
              {title}
            </span>
          </nav>

          {/* 2. Post Meta, Title, Reading Time, Author & Actions */}
          <header className="space-y-3.5 border-b border-slate-200 dark:border-slate-800 pb-5">
            {/* Clean unboxed metadata strip (zero-pill discipline) */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-slate-600 dark:text-slate-400">
              <button
                type="button"
                onClick={() => navigateToCategory(post.category)}
                className="text-[#0B235B] dark:text-yellow-300 font-extrabold hover:underline cursor-pointer"
              >
                {isHindi ? profile.badgeHi : profile.badgeEn}
              </button>
              <span aria-hidden="true">·</span>
              <span>{post.stateScope || 'Bihar'}</span>
              {isVerifiedPost && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-bold">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>{isHindi ? 'आधिकारिक स्रोत सत्यापित' : 'Verified Source'}</span>
                  </span>
                </>
              )}
              {dateInfo.badge === 'NEW' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-red-600 dark:text-red-400 font-extrabold uppercase tracking-wide">
                    {isHindi ? 'नया अपडेट' : 'NEW'}
                  </span>
                </>
              )}
              {dateInfo.badge === 'UPDATED' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-700 dark:text-yellow-400 font-extrabold uppercase tracking-wide">
                    {isHindi ? 'अपडेटेड' : 'UPDATED'}
                  </span>
                </>
              )}
            </div>

            <h1 className="text-[22px] sm:text-[28px] lg:text-[32px] font-extrabold text-slate-900 dark:text-white leading-[1.3] [text-wrap:balance] break-words">
              {title}
            </h1>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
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
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      {isHindi ? 'प्रकाशन:' : 'Published:'} {dateInfo.publishedDate}
                    </span>
                  </span>
                )}
                {dateInfo.hasDistinctUpdatedDate && (
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {isHindi ? 'अपडेट:' : 'Updated:'} {dateInfo.updatedDate}
                    </span>
                  </span>
                )}
                {verifiedDateStr && (
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>
                      {isHindi ? 'जाँच तिथि:' : 'Checked:'} {verifiedDateStr}
                    </span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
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
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-[#0B235B] dark:text-yellow-300 cursor-pointer"
                  >
                    <Languages className="w-3.5 h-3.5" />
                    <span>{isHindi ? 'English में पढ़ें' : 'हिंदी में पढ़ें'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isHindi ? 'शेयर' : 'Share'}</span>
                </button>
              </div>
            </div>
          </header>

          {/* 3. Featured Image (skip when already shown as top 16:9 hero banner) */}
          {hasFeaturedImage && !isComposited16by9Banner && (
            <figure className="space-y-2">
              <button
                type="button"
                onClick={() => setShowImageZoom(true)}
                className="group relative w-full aspect-video rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 overflow-hidden block cursor-zoom-in"
                aria-label={isHindi ? 'तस्वीर बड़ी करके देखें' : 'Zoom featured image'}
              >
                <img
                  src={post.featuredImageUrl}
                  alt={post.imageAltText || title}
                  loading="eager"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setFeaturedImgFailed(true)}
                  className="w-full h-full object-contain block mx-auto"
                />
                <span className="no-print opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-950/80 text-white text-[11px] font-semibold">
                  <ZoomIn className="w-3.5 h-3.5" />
                  <span>{isHindi ? 'ज़ूम' : 'Zoom'}</span>
                </span>
              </button>
              {post.imageAltText?.trim() && (
                <figcaption className="text-xs text-slate-500 dark:text-slate-400 text-center">
                  {post.imageAltText}
                </figcaption>
              )}
            </figure>
          )}

          {/* 4. Important Update / Introduction */}
          {summary && (
            <div className="p-4 sm:p-5 rounded-xl bg-blue-50/65 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/70 space-y-1.5">
              <p className="text-xs font-extrabold text-[#0B235B] dark:text-yellow-300 uppercase tracking-wide flex items-center gap-1.5">
                <Info className="w-4 h-4 shrink-0" />
                <span>{isHindi ? 'मुख्य अपडेट / संक्षिप्त परिचय' : 'Main Update & Overview'}</span>
              </p>
              <div className="text-[15.5px] sm:text-[16.5px] text-slate-800 dark:text-slate-200 leading-[1.85] break-words">
                <RichMarkdownArticle content={summary} />
              </div>
            </div>
          )}

          {/* 5. Quick Summary / Highlights Grid */}
          {summaryHighlights.length > 0 && (
            <section
              aria-label={isHindi ? 'मुख्य सारांश' : 'Quick Summary'}
              className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
            >
              <div className="px-4 py-2.5 bg-[#0B235B] text-white text-xs sm:text-sm font-extrabold flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-yellow-400 shrink-0" />
                  <span>{isHindi ? 'एक नज़र में महत्वपूर्ण जानकारी' : 'Quick Summary at a Glance'}</span>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:gap-px bg-slate-200/70 dark:bg-slate-800 tabular-nums">
                {summaryHighlights.map((item, idx) => (
                  <div
                    key={idx}
                    className={`p-3.5 ${
                      item.urgent
                        ? 'bg-red-50/65 dark:bg-red-950/25'
                        : item.highlight
                        ? 'bg-blue-50/55 dark:bg-blue-950/25'
                        : 'bg-white dark:bg-slate-900'
                    }`}
                  >
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      {item.label}
                    </p>
                    <p
                      className={`mt-1 text-sm font-extrabold break-words ${
                        item.urgent
                          ? 'text-red-700 dark:text-red-300'
                          : item.highlight
                          ? 'text-[#0B235B] dark:text-yellow-300'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 6. Interactive Table of Contents */}
          {tocItems.length >= 2 && (
            <nav
              aria-label={isHindi ? 'विषय सूची' : 'Table of contents'}
              className="no-print rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/50 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setTocOpen((o) => !o)}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left text-xs sm:text-sm font-extrabold text-[#0B235B] dark:text-yellow-300 cursor-pointer"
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
                <ol className="px-4 pb-3.5 pt-1 space-y-2 text-[13px] sm:text-sm border-t border-slate-200/70 dark:border-slate-700/70">
                  {tocItems.map((item, idx) => (
                    <li key={item.id} className="pt-1.5">
                      <a
                        href={`#${item.id}`}
                        className="flex items-start gap-2 text-slate-700 dark:text-slate-200 hover:text-[#0B235B] dark:hover:text-yellow-300 font-semibold leading-snug"
                      >
                        <span className="text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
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

          {/* 7. Full Article Body (Rich Markdown) */}
          {bodyContent.trim() && (
            <section className="space-y-2">
              <RichMarkdownArticle content={bodyContent} />
            </section>
          )}

          {/* 8. Important Dates — Vertical list on mobile, responsive table on sm+ */}
          {validDates.length > 0 && (
            <section id="sec-important-dates" className="scroll-mt-24 space-y-3">
              <h2 className="text-lg sm:text-xl font-extrabold text-[#0B235B] dark:text-yellow-300 flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <Calendar className="w-5 h-5 shrink-0" />
                <span>{isHindi ? 'महत्वपूर्ण तिथियाँ (Important Dates)' : 'Important Dates'}</span>
              </h2>
              <ul className="sm:hidden divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden tabular-nums">
                {validDates.map((d, idx) => (
                  <li
                    key={idx}
                    className={`p-3.5 space-y-0.5 ${
                      d.urgent
                        ? 'bg-red-50/70 dark:bg-red-950/25'
                        : 'bg-white dark:bg-slate-900'
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-500 dark:text-slate-400">{d.label}</p>
                    <p
                      className={`text-sm font-extrabold break-words ${
                        d.urgent ? 'text-red-700 dark:text-red-300' : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {d.value}
                    </p>
                  </li>
                ))}
              </ul>
              <div className="hidden sm:block w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                <table className="w-full min-w-[340px] text-left text-xs sm:text-sm tabular-nums border-collapse">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800 text-[#0B235B] dark:text-yellow-300 border-b border-slate-200 dark:border-slate-700">
                      <th className="px-4 py-2.5 font-extrabold">
                        {isHindi ? 'कार्यक्रम / चरण' : 'Event / Stage'}
                      </th>
                      <th className="px-4 py-2.5 font-extrabold">
                        {isHindi ? 'तिथि' : 'Date'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                    {validDates.map((d, idx) => (
                      <tr
                        key={idx}
                        className={
                          d.urgent
                            ? 'bg-red-50/60 dark:bg-red-950/20'
                            : idx % 2 === 1
                            ? 'bg-slate-50/60 dark:bg-slate-900/50'
                            : 'bg-white dark:bg-slate-900'
                        }
                      >
                        <td className="px-4 py-2.5 font-semibold text-slate-700 dark:text-slate-300">
                          {d.label}
                        </td>
                        <td
                          className={`px-4 py-2.5 font-extrabold ${
                            d.urgent
                              ? 'text-red-700 dark:text-red-300'
                              : 'text-slate-900 dark:text-white'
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

          {/* 9. Eligibility, Age Limit & Application Fee */}
          {(hasEligibility || hasAgeLimit || hasFee) && (
            <section id="sec-eligibility" className="scroll-mt-24 space-y-4">
              <h2 className="text-lg sm:text-xl font-extrabold text-[#0B235B] dark:text-yellow-300 flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <GraduationCap className="w-5 h-5 shrink-0" />
                <span>{isHindi ? 'पात्रता, आयु सीमा एवं आवेदन शुल्क' : 'Eligibility, Age Limit & Fee'}</span>
              </h2>
              <div className="space-y-4">
                {hasEligibility && (
                  <div className="p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <GraduationCap className="w-4 h-4 text-[#0B235B] dark:text-yellow-400" />
                      <span>{isHindi ? profile.fields.eligibility.labelHi : profile.fields.eligibility.labelEn}</span>
                    </h3>
                    <ol className="space-y-2 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                      {parseTextLines(post.eligibility).map((line, i) => (
                        <li key={i} className="flex items-start gap-2.5 break-words">
                          <span className="w-5 h-5 rounded-md bg-[#0B235B]/10 dark:bg-yellow-400/15 text-[#0B235B] dark:text-yellow-300 text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                            {i + 1}
                          </span>
                          <span>{renderInlineFormatted(line)}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {hasAgeLimit && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-[#0B235B] dark:text-yellow-400" />
                      <span>{isHindi ? profile.fields.ageLimit.labelHi : profile.fields.ageLimit.labelEn}</span>
                    </h3>
                    <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed tabular-nums">
                      {(post.ageLimit || '')
                        .split(/\r?\n|;|•/)
                        .map((l) => l.replace(/^[-*•]\s*/, '').trim())
                        .filter(Boolean)
                        .map((line, i) => (
                          <li key={i} className="flex items-start gap-2 break-words">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#0B235B] dark:bg-yellow-400 shrink-0 mt-2" />
                            <span>{renderInlineFormatted(line)}</span>
                          </li>
                        ))}
                    </ul>
                  </div>
                )}

                {hasFee && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-[#0B235B] dark:text-yellow-400" />
                      <span>{isHindi ? profile.fields.applicationFee.labelHi : profile.fields.applicationFee.labelEn}</span>
                    </h3>
                    <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed tabular-nums">
                      {(post.applicationFee || '')
                        .split(/\r?\n|;|•/)
                        .map((l) => l.replace(/^[-*•]\s*/, '').trim())
                        .filter(Boolean)
                        .map((line, i) => (
                          <li key={i} className="flex items-start gap-2 break-words">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#0B235B] dark:bg-yellow-400 shrink-0 mt-2" />
                            <span>{renderInlineFormatted(line)}</span>
                          </li>
                        ))}
                    </ul>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 10. Selection / Verification / Payment Process */}
          {hasSelection && (
            <section className="space-y-2.5">
              <h2 className="text-lg sm:text-xl font-extrabold text-[#0B235B] dark:text-yellow-300 flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <ShieldCheck className="w-5 h-5 shrink-0" />
                <span>
                  {isHindi ? profile.fields.selectionProcess.labelHi : profile.fields.selectionProcess.labelEn}
                </span>
              </h2>
              <RichMarkdownArticle content={post.selectionProcess || ''} />
            </section>
          )}

          {/* 11. Interactive Documents Checklist */}
          {docItems.length > 0 && (
            <section id="sec-documents" className="scroll-mt-24 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-lg sm:text-xl font-extrabold text-[#0B235B] dark:text-yellow-300 flex items-center gap-2">
                  <FileText className="w-5 h-5 shrink-0" />
                  <span>{isHindi ? 'आवश्यक दस्तावेज़ चेकलिस्ट' : 'Required Documents Checklist'}</span>
                </h2>
                <span className="no-print text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {checkedCount}/{docItems.length} {isHindi ? 'तैयार' : 'ready'}
                </span>
              </div>
              <p className="no-print text-xs text-slate-500 dark:text-slate-400">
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
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-950 dark:text-emerald-200'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-[#0B235B] dark:hover:border-yellow-400'
                        }`}
                      >
                        {isChecked ? (
                          <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                        )}
                        <span className={`break-words ${isChecked ? 'line-through opacity-85' : ''}`}>
                          {doc}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* 12. Detailed Vertical Step-by-Step Application Process */}
          {applySteps.length > 0 && (
            <section id="sec-how-to-apply" className="scroll-mt-24 space-y-3.5">
              <h2 className="text-lg sm:text-xl font-extrabold text-[#0B235B] dark:text-yellow-300 flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <ListChecks className="w-5 h-5 shrink-0" />
                <span>{isHindi ? profile.fields.howToApply.labelHi : profile.fields.howToApply.labelEn}</span>
              </h2>
              <ol className="space-y-3">
                {applySteps.map((step) => (
                  <li
                    key={step.stepNumber}
                    className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/90 dark:border-slate-700 p-4 space-y-2"
                  >
                    <div className="flex items-start gap-3">
                      <span className="px-2.5 py-1 rounded-lg bg-[#0B235B] text-yellow-400 text-xs font-extrabold shrink-0 tabular-nums">
                        Step {step.stepNumber}
                      </span>
                      <h3 className="text-sm sm:text-[15.5px] font-extrabold text-slate-900 dark:text-white leading-snug break-words">
                        {renderInlineFormatted(step.title)}
                      </h3>
                    </div>
                    {step.details.length > 0 && (
                      <ul className="list-disc pl-6 sm:pl-12 space-y-1.5 text-sm text-slate-700 dark:text-slate-200 leading-relaxed break-words marker:text-[#0B235B] dark:marker:text-yellow-400">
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

          {/* 13. Official Links & Notification PDF (with inline Preview option) */}
          {(hasApplyUrl || hasPdfUrl || hasWebsiteUrl || hasOfficialSourceUrl) && (
            <section
              id="sec-official-links"
              className="scroll-mt-24 rounded-2xl border border-[#0B235B]/25 dark:border-blue-800/60 bg-slate-50/70 dark:bg-slate-800/40 overflow-hidden"
            >
              <div className="px-4 py-3 bg-[#071535] text-white text-sm font-extrabold flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <ExternalLink className="w-4 h-4 text-yellow-400 shrink-0" />
                  <span>{isHindi ? 'महत्वपूर्ण आधिकारिक लिंक (Official Links)' : 'Important Official Links'}</span>
                </span>
              </div>
              <div className="divide-y divide-slate-200 dark:divide-slate-700">
                {hasApplyUrl && (
                  <div className="p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {isHindi ? profile.fields.officialApplicationUrl.labelHi : profile.fields.officialApplicationUrl.labelEn}
                    </span>
                    <a
                      href={post.officialApplicationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#0B235B] hover:bg-[#071535] text-white text-xs sm:text-sm font-extrabold transition-colors"
                    >
                      <span>{isHindi ? 'यहाँ क्लिक करें' : 'Click Here'}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-yellow-400" />
                    </a>
                  </div>
                )}

                {hasPdfUrl && (
                  <div className="p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {isHindi ? 'आधिकारिक अधिसूचना / PDF नोटिस' : 'Official Notification PDF'}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setShowPdfPreview(true)}
                        className="no-print min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-bold cursor-pointer"
                      >
                        <Eye className="w-4 h-4 text-[#0B235B] dark:text-sky-400" />
                        <span>{isHindi ? 'PDF देखें' : 'Preview PDF'}</span>
                      </button>
                      <a
                        href={post.officialPdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-extrabold transition-colors"
                      >
                        <FileDown className="w-4 h-4" />
                        <span>{isHindi ? 'डाउनलोड PDF' : 'Download PDF'}</span>
                      </a>
                    </div>
                  </div>
                )}

                {hasWebsiteUrl && (
                  <div className="p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {isHindi ? 'आधिकारिक विभाग वेबसाइट' : 'Official Website'}
                    </span>
                    <a
                      href={post.officialWebsiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-[#0B235B] dark:border-sky-500 text-[#0B235B] dark:text-sky-300 hover:bg-blue-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-extrabold transition-colors"
                    >
                      <span>{isHindi ? 'वेबसाइट खोलें' : 'Visit Portal'}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}

                {hasOfficialSourceUrl && post.officialSourceUrl !== post.officialWebsiteUrl && (
                  <div className="p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">
                      {isHindi ? 'सत्यापित आधिकारिक स्रोत:' : 'Verified Official Source:'}{' '}
                      <strong className="text-slate-800 dark:text-slate-200">
                        {post.officialSourceName || 'Government Portal'}
                      </strong>
                    </span>
                    <a
                      href={post.officialSourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-blue-700 dark:text-sky-400 hover:underline"
                    >
                      <span>{isHindi ? 'स्रोत जांचें' : 'Check Source'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 14. Important Instructions */}
          {hasInstructions && (
            <section className="p-4 sm:p-5 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900/60 space-y-2">
              <h2 className="text-sm sm:text-base font-extrabold text-amber-950 dark:text-amber-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>{isHindi ? 'महत्वपूर्ण निर्देश (Important Instructions)' : 'Important Instructions'}</span>
              </h2>
              <div className="text-sm text-amber-950/90 dark:text-amber-100/90 leading-[1.75] break-words">
                <RichMarkdownArticle content={post.importantInstructions || ''} />
              </div>
            </section>
          )}

          {/* 15. FAQs Accordion */}
          {validFaqs.length > 0 && (
            <section id="sec-faqs" className="scroll-mt-24 space-y-3">
              <h2 className="text-lg sm:text-xl font-extrabold text-[#0B235B] dark:text-yellow-300 flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <HelpCircle className="w-5 h-5 shrink-0" />
                <span>{isHindi ? 'अक्सर पूछे जाने वाले प्रश्न (FAQs)' : 'Frequently Asked Questions'}</span>
              </h2>
              <div className="space-y-2.5">
                {validFaqs.map((faq, idx) => (
                  <details
                    key={idx}
                    open={idx === 0}
                    className="group rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 overflow-hidden"
                  >
                    <summary className="px-4 py-3.5 text-sm font-bold text-slate-900 dark:text-white cursor-pointer flex items-center justify-between gap-3 list-none">
                      <span className="break-words">{stripRawMarkdownSymbols(faq.q)}</span>
                      <ChevronDown className="w-4 h-4 text-slate-500 shrink-0 transition-transform group-open:rotate-180" />
                    </summary>
                    <div className="px-4 pb-3.5 pt-1 text-sm text-slate-700 dark:text-slate-300 leading-relaxed border-t border-slate-200/70 dark:border-slate-700/70 break-words">
                      {renderInlineFormatted(faq.a)}
                    </div>
                  </details>
                ))}
              </div>
            </section>
          )}

          {/* 16. Transparency Disclaimer */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <strong className="text-slate-900 dark:text-white">
              {isHindi ? 'अस्वीकरण (Disclaimer): ' : 'Disclaimer: '}
            </strong>
            {isHindi
              ? 'Scheme 2U एक स्वतंत्र शैक्षणिक व सूचना पोर्टल है। यह किसी सरकारी विभाग या आयोग से संबद्ध नहीं है। अंतिम आवेदन, शुल्क भुगतान या दस्तावेज़ सत्यापन से पूर्व ऊपर दिए गए आधिकारिक पोर्टल / PDF नोटिस पर मूल विवरण अवश्य जाँचें।'
              : 'Scheme 2U is an independent informational portal and is not affiliated with any government department or commission. Always verify final dates, fees, and eligibility on the official portal / PDF notice above before applying.'}
          </div>

          {/* 17. Share & Join Community Bar */}
          <div className="no-print pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold text-slate-700 dark:text-slate-300 mr-1">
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
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? (isHindi ? 'कॉपी हो गया' : 'Copied') : isHindi ? 'लिंक कॉपी' : 'Copy Link'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                  <span>{isHindi ? 'ऊपर जाएं' : 'Top'}</span>
                </button>
              </div>
            </div>

            {/* Compact mobile/footer community strip */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-200">
                {isHindi
                  ? 'सरकारी अपडेट सबसे पहले पाने के लिए जुड़ें:'
                  : 'Get verified updates instantly:'}
              </span>
              <div className="flex flex-wrap gap-2">
                <a
                  href={telegramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#0088CC] dark:text-sky-400 hover:underline"
                >
                  Telegram
                </a>
                <span aria-hidden="true">·</span>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#16A34A] dark:text-emerald-400 hover:underline"
                >
                  WhatsApp
                </a>
                <span aria-hidden="true">·</span>
                <a
                  href={youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#CC0000] dark:text-red-400 hover:underline"
                >
                  YouTube
                </a>
              </div>
            </div>
          </div>

          {/* 18. Related Posts Rich Grid (only shown when genuinely matching posts exist) */}
          {relatedPosts.length > 0 && (
            <section className="no-print pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
              <h2 className="text-lg sm:text-xl font-extrabold text-[#0B235B] dark:text-yellow-300">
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
                      className="text-left rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 hover:border-[#0B235B] dark:hover:border-yellow-400 p-3 flex flex-col gap-2.5 transition-colors cursor-pointer group"
                    >
                      <RelatedPostThumbnail
                        src={item.featuredImageUrl}
                        alt={item.imageAltText || itemTitle}
                        categoryLabel={
                          isHindi ? itemCat?.labelHi || item.category : itemCat?.labelEn || item.category
                        }
                      />
                      <div className="space-y-1 min-w-0">
                        <p className="text-[11px] font-bold text-[#0B235B] dark:text-yellow-400">
                          {isHindi ? itemCat?.labelHi || item.category : itemCat?.labelEn || item.category}
                          {itemDate ? ` · ${itemDate}` : ''}
                        </p>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#0B235B] dark:group-hover:text-yellow-300 line-clamp-2 leading-snug">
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
          relatedPosts={relatedPosts}
          isHindi={isHindi}
          siteSettings={siteSettings}
          onNavigatePost={navigateToPost}
          onNavigateCategory={navigateToCategory}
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
            className="w-full max-w-5xl h-[88vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-300 dark:border-slate-700 overflow-hidden flex flex-col shadow-2xl"
          >
            <div className="px-4 py-3 bg-[#071535] text-white flex flex-wrap items-center justify-between gap-2">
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
            <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/35 border-b border-amber-200 dark:border-amber-900/50 text-[11px] sm:text-xs text-amber-900 dark:text-amber-200">
              {isHindi
                ? 'कुछ सरकारी पोर्टल (.gov.in) सुरक्षा कारणों से पेज के अंदर PDF दिखने से रोकते हैं। यदि नीचे खाली दिखे तो ऊपर "नए टैब में खोलें / डाउनलोड" बटन दबाएँ।'
                : 'Some government portals block embedded PDF previews. If the viewer below is blank, click "Open / Download" above.'}
            </div>
            <iframe
              src={post.officialPdfUrl}
              title={isHindi ? 'आधिकारिक PDF अधिसूचना' : 'Official PDF Notification'}
              className="w-full flex-1 bg-slate-100 dark:bg-slate-950"
            />
          </div>
        </div>
      )}
    </div>
  );
};
