import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Calendar,
  Share2,
  ExternalLink,
  FileDown,
  ShieldCheck,
  Check,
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
  Loader2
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
  parseHowToApplySteps
} from '../utils/postStructure';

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
      className="relative w-full overflow-hidden rounded-2xl bg-gradient-to-br from-[#061433] via-[#0B235B] to-[#1740A0] text-white border border-blue-900/60 shadow-sm"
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
        <div className="shrink-0 w-full sm:w-[220px] md:w-[260px] lg:w-[290px] max-w-[320px] mx-auto sm:mx-0">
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
          <p className="text-xs sm:text-[13px] text-blue-100/95 leading-relaxed max-w-xl mx-auto sm:mx-0 break-words">
            {isHindi
              ? 'बिहार और भारत की सरकारी भर्तियों, छात्रवृत्ति, योजना, एडमिट कार्ड, रिजल्ट और ऑनलाइन सेवाओं की सटीक जानकारी।'
              : 'Trusted updates for Bihar & All-India Government Jobs, Scholarships, Schemes, Admit Cards, Results & Online Services.'}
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
  imageUrl?: string;
  alt: string;
  categoryLabel: string;
}> = ({ imageUrl, alt, categoryLabel }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const safeUrl = !imgFailed && isSafeHttpUrl(imageUrl) ? imageUrl! : '';

  if (safeUrl) {
    return (
      <div className="w-24 sm:w-28 aspect-[16/10] rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center">
        <img
          src={safeUrl}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="w-24 sm:w-28 aspect-[16/10] rounded-lg bg-[#0B235B] border border-[#0B235B] shrink-0 flex flex-col items-center justify-center px-2 text-center select-none"
    >
      <span className="text-[11px] font-black tracking-tight text-yellow-400 leading-none">
        SCHEME 2U
      </span>
      <span className="text-[9px] font-bold text-white/90 mt-1 line-clamp-1 max-w-full">
        {categoryLabel}
      </span>
    </div>
  );
};

function renderInlineBold(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function isTableRowLine(line: string): boolean {
  return line.startsWith('|') && line.endsWith('|') && line.split('|').length >= 3;
}

function isTableSeparatorLine(line: string): boolean {
  return /^\|[\s:-]+(?:\|[\s:-]+)+\|$/.test(line);
}

function splitTableCells(line: string): string[] {
  return line
    .slice(1, -1)
    .split('|')
    .map((cell) => cell.trim());
}

function renderSafeParagraphs(text: string) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Group consecutive markdown pipe-table rows into a responsive horizontal-scroll table
    if (isTableRowLine(line)) {
      const tableLines: string[] = [];
      while (i < lines.length && isTableRowLine(lines[i])) {
        tableLines.push(lines[i]);
        i += 1;
      }

      if (tableLines.length >= 2) {
        const hasSeparator = isTableSeparatorLine(tableLines[1]);
        const headerCells = splitTableCells(tableLines[0]);
        const bodyLines = hasSeparator ? tableLines.slice(2) : tableLines.slice(1);
        elements.push(
          <div key={`tbl-${i}`} className="w-full overflow-x-auto border border-slate-200 rounded-xl my-3">
            <table className="w-full min-w-[320px] text-[13.5px] sm:text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  {headerCells.map((cell, cIdx) => (
                    <th key={cIdx} className="px-3.5 py-2.5 font-bold text-[#0B235B] break-words">
                      {renderInlineBold(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {bodyLines
                  .filter((r) => !isTableSeparatorLine(r))
                  .map((rowLine, rIdx) => {
                    const cells = splitTableCells(rowLine);
                    return (
                      <tr key={rIdx}>
                        {cells.map((cell, cIdx) => (
                          <td key={cIdx} className="px-3.5 py-2.5 text-slate-700 leading-relaxed break-words align-top">
                            {renderInlineBold(cell)}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        );
        continue;
      }
    }

    // Group consecutive bullet items into a semantic <ul>
    if (line.startsWith('- ') || line.startsWith('• ') || line.startsWith('* ')) {
      const items: string[] = [];
      while (
        i < lines.length &&
        (lines[i].startsWith('- ') || lines[i].startsWith('• ') || lines[i].startsWith('* '))
      ) {
        items.push(lines[i].slice(2));
        i += 1;
      }
      elements.push(
        <ul key={`ul-${i}`} className="ml-5 list-disc space-y-1.5 text-[15px] sm:text-base text-slate-700 leading-[1.75] break-words">
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineBold(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    if (line.startsWith('### ')) {
      elements.push(
        <h3 key={`h3-${i}`} className="text-base sm:text-[17px] font-extrabold text-slate-900 pt-3 leading-snug break-words">
          {line.slice(4)}
        </h3>
      );
      i += 1;
      continue;
    }

    if (line.startsWith('## ')) {
      elements.push(
        <h2 key={`h2-${i}`} className="text-lg sm:text-xl font-extrabold text-[#0B235B] pt-5 border-b border-slate-100 pb-1.5 leading-snug break-words">
          {line.slice(3)}
        </h2>
      );
      i += 1;
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      elements.push(
        <p key={`ol-${i}`} className="ml-1.5 text-[15px] sm:text-base text-slate-700 leading-[1.75] break-words">
          {renderInlineBold(line)}
        </p>
      );
      i += 1;
      continue;
    }

    elements.push(
      <p key={`p-${i}`} className="text-[15px] sm:text-base text-slate-700 leading-[1.75] break-words">
        {renderInlineBold(line)}
      </p>
    );
    i += 1;
  }

  return elements;
}

export const PostDetailPage: React.FC = () => {
  const {
    activeView,
    publishedCmsPosts,
    isLoadingPosts,
    navigateToHome,
    navigateToCategory,
    navigateToPost,
    language,
    showToast,
    siteSettings
  } = useApp();
  const isHindi = language === 'hi';
  const [copied, setCopied] = useState(false);
  const [remotePost, setRemotePost] = useState<CmsPost | null>(null);
  const [isFetchingRemote, setIsFetchingRemote] = useState(false);
  const [checkedSlug, setCheckedSlug] = useState<string>('');

  const isPostView = activeView.type === 'detail' || activeView.type === 'post';
  const activeSlug = isPostView ? activeView.slug : '';
  const localPost = isPostView
    ? publishedCmsPosts.find((p) => p.slug === activeSlug) || null
    : null;

  useEffect(() => {
    if (!isPostView || !activeSlug) {
      setRemotePost(null);
      setCheckedSlug('');
      setIsFetchingRemote(false);
      return;
    }

    if (localPost) {
      setRemotePost(null);
      setCheckedSlug(activeSlug);
      setIsFetchingRemote(false);
      return;
    }

    if (isLoadingPosts) return;

    let cancelled = false;
    setIsFetchingRemote(true);
    setRemotePost(null);

    fetchPublishedPostBySlug(activeSlug)
      .then((found) => {
        if (!cancelled) {
          setRemotePost(found);
          setCheckedSlug(activeSlug);
          if (found) {
            const nextTitle = (found.seoTitle || found.titleHi || found.titleEn || '').trim();
            if (nextTitle) {
              document.title = `${nextTitle} | SCHEME 2U`;
            }
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRemotePost(null);
          setCheckedSlug(activeSlug);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsFetchingRemote(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isPostView, activeSlug, localPost, isLoadingPosts]);

  if (!isPostView) return null;

  // Strictly only verified & published posts are ever accessible publicly
  const post = localPost || (remotePost && remotePost.slug === activeSlug ? remotePost : null);

  if (!post && (isLoadingPosts || isFetchingRemote || (activeSlug && checkedSlug !== activeSlug))) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-3">
        <Loader2 className="w-8 h-8 text-[#0B235B] animate-spin mx-auto" />
        <p className="text-sm font-semibold text-slate-600">
          {isHindi ? 'अपडेट लोड हो रहा है...' : 'Loading update...'}
        </p>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-amber-500 mx-auto" />
        <h1 className="text-xl font-extrabold text-slate-900">
          {isHindi ? 'यह पोस्ट उपलब्ध नहीं है' : 'Post Not Found'}
        </h1>
        <p className="text-sm text-slate-600">
          {isHindi
            ? 'यह सूचना हटा दी गई है, अप्रकाशित है, समाप्त हो गई है, या अभी सत्यापन के लिए लंबित है।'
            : 'This update may have expired, been unpublished, or is pending official verification.'}
        </p>
        <button
          type="button"
          onClick={navigateToHome}
          className="px-5 py-2.5 rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white text-sm font-bold cursor-pointer"
        >
          {isHindi ? 'मुख्य पृष्ठ पर लौटें' : 'Back to Home'}
        </button>
      </div>
    );
  }

  const categoryInfo = getCategoryById(post.category);
  const title = (isHindi ? post.titleHi : post.titleEn) || post.titleHi || post.titleEn;
  const shortIntro = (isHindi ? post.shortSummaryHi : post.shortSummaryEn) || post.shortSummaryHi || post.shortSummaryEn || '';
  const fullContent = (isHindi ? post.fullContentHi : post.fullContentEn) || post.fullContentHi || post.fullContentEn || '';
  const org = (isHindi ? post.organizationHi : post.organizationEn) || post.organizationHi || post.organizationEn || '';
  const rawPublishedDate = formatFirestoreDate(post.publishedAt);
  const rawUpdatedDate = formatFirestoreDate(post.updatedAt);
  const dateInfo = getPostDateInfo({
    publishedDate: rawPublishedDate,
    updatedDate: rawUpdatedDate
  });
  const verifiedDate = post.lastVerifiedDate?.trim() || '';

  const featuredImg = isSafeHttpUrl(post.featuredImageUrl) ? post.featuredImageUrl! : '';
  const imgAlt = post.imageAltText?.trim() || title;
  const applyUrl = isSafeHttpUrl(post.officialApplicationUrl) ? post.officialApplicationUrl! : '';
  const pdfUrl = isSafeHttpUrl(post.officialPdfUrl) ? post.officialPdfUrl! : '';
  const websiteUrl = isSafeHttpUrl(post.officialWebsiteUrl)
    ? post.officialWebsiteUrl!
    : isSafeHttpUrl(post.officialSourceUrl)
    ? post.officialSourceUrl!
    : '';
  const sourceUrl = isSafeHttpUrl(post.officialSourceUrl) ? post.officialSourceUrl! : '';

  const telegramUrl = isSafeHttpUrl(siteSettings.telegramUrl) ? siteSettings.telegramUrl : SOCIAL_LINKS.telegram.url;
  const whatsappUrl = isSafeHttpUrl(siteSettings.whatsappUrl) ? siteSettings.whatsappUrl : SOCIAL_LINKS.whatsapp.url;

  const profile = getPostContentProfile(post.category);
  const dateRows = [
    {
      label: isHindi ? profile.fields.applicationStartDate.labelHi : profile.fields.applicationStartDate.labelEn,
      value: post.applicationStartDate
    },
    {
      label: isHindi ? profile.fields.applicationLastDate.labelHi : profile.fields.applicationLastDate.labelEn,
      value: post.applicationLastDate,
      highlight: true
    },
    {
      label: isHindi ? profile.fields.examDate.labelHi : profile.fields.examDate.labelEn,
      value: post.examDate
    },
    {
      label: isHindi ? profile.fields.admitCardDate.labelHi : profile.fields.admitCardDate.labelEn,
      value: post.admitCardDate
    },
    {
      label: isHindi ? profile.fields.resultDate.labelHi : profile.fields.resultDate.labelEn,
      value: post.resultDate
    }
  ].filter((r) => Boolean(r.value && r.value.trim()));

  const isScholarshipOrScheme = profile.type === 'scholarship' || profile.type === 'scheme';
  const isExamUpdate = profile.type === 'exam_update';
  const howToApplySteps = parseHowToApplySteps(post.howToApply);
  const hasHowToApplyContent = Boolean(post.howToApply && post.howToApply.trim() && !isMissingConfirmationText(post.howToApply));
  const postSubject = (isHindi ? post.postNameHi : post.postNameEn) || post.postNameHi || post.postNameEn || '';
  const isVerifiedPost = post.verificationStatus === 'verified';

  const applyButtonLabel =
    post.category === 'admit-card'
      ? (isHindi ? 'एडमिट कार्ड डाउनलोड करें' : 'Admit Card')
      : post.category === 'results'
      ? (isHindi ? 'रिजल्ट / मेरिट लिस्ट देखें' : 'Result / Merit List')
      : post.category === 'answer-key'
      ? (isHindi ? 'उत्तर कुंजी डाउनलोड लिंक' : 'Download Link')
      : profile.type === 'service'
      ? (isHindi ? 'ऑनलाइन आवेदन / सेवा लिंक' : 'Apply Online')
      : (isHindi ? 'ऑनलाइन आवेदन करें' : 'Apply Online');

  const pdfButtonLabel = isExamUpdate
    ? (isHindi ? 'आधिकारिक सूचना PDF' : 'Notification PDF')
    : (isHindi ? 'आधिकारिक नोटिफिकेशन PDF' : 'Notification PDF');

  const validFaqs = Array.isArray(post.faqs)
    ? post.faqs.filter((f) => Boolean(f && f.q?.trim() && f.a?.trim()))
    : [];

  const hasEligibility = Boolean(post.eligibility?.trim());
  const hasAgeLimit = Boolean(post.ageLimit?.trim());
  const hasApplicationFee = Boolean(post.applicationFee?.trim());
  const hasSelectionProcess = Boolean(post.selectionProcess?.trim());
  const hasRequiredDocuments = Boolean(post.requiredDocuments?.trim());
  const hasImportantInstructions = Boolean(post.importantInstructions?.trim());

  const relatedPosts = getRelatedCmsPosts(post, publishedCmsPosts, 4);

  const handleShare = () => {
    const url = `${window.location.origin}/post/${encodeURIComponent(post.slug)}`;
    if (navigator.share) {
      navigator.share({ title, text: shortIntro, url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(url);
      setCopied(true);
      showToast(isHindi ? 'लिंक कॉपी हो गया!' : 'Link copied!');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <article className="w-full min-w-0 max-w-4xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6 overflow-x-clip">
      {/* 1. EXISTING PRESENTER IMAGE BANNER (absolute top of every post) */}
      <PostPresenterBanner
        isHindi={isHindi}
        tagline={siteSettings.tagline}
        onBrandClick={navigateToHome}
      />

      {/* Main Article Card */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs min-w-0">
        {/* Compact Breadcrumb & Share Strip */}
        <nav
          aria-label="Breadcrumb"
          className="flex items-center justify-between gap-3 flex-wrap bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-2.5 text-xs min-w-0"
        >
          <div className="flex items-center gap-1.5 flex-wrap text-slate-500 min-w-0 flex-1">
            <button
              type="button"
              onClick={navigateToHome}
              className="inline-flex items-center gap-1 min-h-[32px] font-bold text-slate-700 hover:text-blue-700 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isHindi ? 'होम' : 'Home'}</span>
            </button>
            <span aria-hidden="true">/</span>
            <button
              type="button"
              onClick={() => navigateToCategory(post.category)}
              className="min-h-[32px] hover:text-blue-700 font-medium cursor-pointer break-words text-left"
            >
              {categoryInfo ? (isHindi ? categoryInfo.labelHi : categoryInfo.labelEn) : post.category}
            </button>
            <span aria-hidden="true" className="hidden sm:inline">/</span>
            <span className="hidden sm:inline text-slate-700 font-semibold truncate max-w-xs">{title}</span>
          </div>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg bg-white border border-slate-200 hover:bg-slate-100 font-semibold text-slate-700 cursor-pointer shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
            <span>{isHindi ? 'शेयर' : 'Share'}</span>
          </button>
        </nav>

        <div className="p-4 sm:p-8 space-y-6 min-w-0">
          {/* 2. POST TITLE AND DATE */}
          <header data-section="title-and-date" className="space-y-3.5 border-b border-slate-200 pb-5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 border border-blue-100 break-words">
                {categoryInfo ? (isHindi ? categoryInfo.labelHi : categoryInfo.labelEn) : post.category}
              </span>
              {dateInfo.badge === 'NEW' && (
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-extrabold uppercase tracking-wide">
                  {isHindi ? 'नया' : 'NEW'}
                </span>
              )}
              {dateInfo.badge === 'UPDATED' && (
                <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-extrabold uppercase tracking-wide">
                  {isHindi ? 'अपडेटेड' : 'UPDATED'}
                </span>
              )}
              {post.stateScope && (
                <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700">
                  {post.stateScope}
                </span>
              )}
              {isVerifiedPost ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>{isHindi ? 'आधिकारिक स्रोत सत्यापित' : 'Source Verified'}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{isHindi ? 'सत्यापन लंबित' : 'Verification Pending'}</span>
                </span>
              )}
            </div>

            <h1 className="text-[22px] sm:text-2xl md:text-3xl font-extrabold text-slate-900 leading-[1.3] tracking-tight break-words">
              {title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 tabular-nums">
              {org && (
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 break-words">
                  <Building2 className="w-3.5 h-3.5 shrink-0 text-[#0B235B]" />
                  <span>{org}</span>
                </span>
              )}
              {dateInfo.hasPublishedDate && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                  <span>{isHindi ? `प्रकाशन: ${dateInfo.publishedDate}` : `Published: ${dateInfo.publishedDate}`}</span>
                </span>
              )}
              {dateInfo.hasDistinctUpdatedDate && (
                <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                  <Calendar className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                  <span>{isHindi ? `अंतिम अपडेट: ${dateInfo.updatedDate}` : `Last Updated: ${dateInfo.updatedDate}`}</span>
                </span>
              )}
              {verifiedDate && (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>{isHindi ? `सत्यापित: ${verifiedDate}` : `Last Verified: ${verifiedDate}`}</span>
                </span>
              )}
            </div>

            {post.applicationLastDate?.trim() && (
              <div className="inline-flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm font-bold text-red-700 tabular-nums">
                <Calendar className="w-4 h-4 shrink-0" />
                <span>
                  {isHindi ? 'आवेदन की अंतिम तिथि: ' : 'Application Last Date: '}
                  {post.applicationLastDate.trim()}
                </span>
              </div>
            )}
          </header>

          {/* Post-specific uploaded featured image (preserves full aspect ratio via object-contain) */}
          {featuredImg && (
            <figure className="w-full bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-center overflow-hidden">
              <img
                src={featuredImg}
                alt={imgAlt}
                loading="lazy"
                decoding="async"
                className="block w-auto max-w-full h-auto max-h-[600px] object-contain mx-auto"
                referrerPolicy="no-referrer"
              />
            </figure>
          )}

          {/* 3. IMPORTANT UPDATE / INTRODUCTION */}
          {shortIntro.trim() && (
            <section data-section="introduction" className="min-w-0">
              <p className="text-[15px] sm:text-base font-medium text-slate-800 bg-slate-50 border-l-4 border-[#0B235B] p-4 rounded-r-xl leading-[1.75] break-words">
                {shortIntro.trim()}
              </p>
            </section>
          )}

          {/* 4. COMPLETE POST INFORMATION */}
          {(post.totalVacancies?.trim() || post.salaryPayScale?.trim() || post.advertisementNumber?.trim() || postSubject.trim() || fullContent.trim()) && (
            <section data-section="complete-information" className="space-y-5 min-w-0">
              {(post.totalVacancies?.trim() || post.salaryPayScale?.trim() || post.advertisementNumber?.trim() || postSubject.trim()) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {post.totalVacancies?.trim() && (
                    <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-100 min-w-0">
                      <p className="text-[11px] font-bold text-blue-700 flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 shrink-0" />
                        <span>{isHindi ? profile.fields.totalVacancies.labelHi : profile.fields.totalVacancies.labelEn}</span>
                      </p>
                      <p className="text-sm sm:text-base font-extrabold text-slate-900 mt-1 break-words">{post.totalVacancies.trim()}</p>
                    </div>
                  )}
                  {post.salaryPayScale?.trim() && (
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 min-w-0">
                      <p className="text-[11px] font-bold text-slate-600">
                        {isHindi ? profile.fields.salaryPayScale.labelHi : profile.fields.salaryPayScale.labelEn}
                      </p>
                      <p className="text-sm font-bold text-slate-900 mt-1 break-words">{post.salaryPayScale.trim()}</p>
                    </div>
                  )}
                  {post.advertisementNumber?.trim() && (
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 min-w-0">
                      <p className="text-[11px] font-bold text-slate-600">
                        {isHindi ? profile.fields.advertisementNumber.labelHi : profile.fields.advertisementNumber.labelEn}
                      </p>
                      <p className="text-sm font-bold text-slate-900 mt-1 break-words">{post.advertisementNumber.trim()}</p>
                    </div>
                  )}
                  {!post.totalVacancies?.trim() && !post.salaryPayScale?.trim() && !post.advertisementNumber?.trim() && postSubject.trim() && (
                    <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-100 min-w-0 sm:col-span-2 lg:col-span-3">
                      <p className="text-[11px] font-bold text-blue-700">
                        {isHindi ? profile.fields.postName.labelHi : profile.fields.postName.labelEn}
                      </p>
                      <p className="text-sm font-bold text-slate-900 mt-1 break-words">{postSubject.trim()}</p>
                    </div>
                  )}
                </div>
              )}

              {fullContent.trim() && (
                <div className="space-y-3 min-w-0">{renderSafeParagraphs(fullContent)}</div>
              )}
            </section>
          )}

          {/* 5. CATEGORY-SPECIFIC INFORMATION */}
          {(hasEligibility || hasAgeLimit || dateRows.length > 0 || hasApplicationFee || hasSelectionProcess) && (
            <div data-section="category-specific-information" className="space-y-6 min-w-0">
              {(hasEligibility || hasAgeLimit) && (
                <section className="space-y-3 min-w-0">
                  <h2 className="text-lg font-extrabold text-[#0B235B] flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 shrink-0" />
                    <span>
                      {isScholarshipOrScheme
                        ? (isHindi ? 'पात्रता, आय सीमा एवं योग्यता' : 'Eligibility, Income Limit & Criteria')
                        : (isHindi ? 'पात्रता एवं आयु सीमा' : 'Eligibility & Age Limit')}
                    </span>
                  </h2>
                  <div className={hasEligibility && hasAgeLimit ? 'grid grid-cols-1 md:grid-cols-2 gap-4' : 'grid grid-cols-1 gap-4'}>
                    {hasEligibility && (
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 min-w-0">
                        <h3 className="text-sm font-bold text-slate-900">
                          {isHindi ? profile.fields.eligibility.labelHi : profile.fields.eligibility.labelEn}
                        </h3>
                        <div className="space-y-1.5 min-w-0">{renderSafeParagraphs(post.eligibility!)}</div>
                      </div>
                    )}
                    {hasAgeLimit && (
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 min-w-0">
                        <h3 className="text-sm font-bold text-slate-900">
                          {isHindi ? profile.fields.ageLimit.labelHi : profile.fields.ageLimit.labelEn}
                        </h3>
                        <div className="space-y-1.5 min-w-0">{renderSafeParagraphs(post.ageLimit!)}</div>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {dateRows.length > 0 && (
                <section className="space-y-3 min-w-0">
                  <h2 className="text-lg font-extrabold text-[#0B235B] flex items-center gap-2">
                    <Calendar className="w-5 h-5 shrink-0" />
                    <span>{isHindi ? 'महत्वपूर्ण तिथियां' : 'Important Dates'}</span>
                  </h2>
                  <div className="w-full overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full min-w-[280px] text-sm text-left">
                      <tbody className="divide-y divide-slate-200">
                        {dateRows.map((row) => (
                          <tr key={row.label} className="bg-white">
                            <td className="px-4 py-3 font-semibold text-slate-700 w-1/2 break-words">{row.label}</td>
                            <td className={`px-4 py-3 font-bold tabular-nums break-words ${row.highlight ? 'text-red-600' : 'text-slate-900'}`}>
                              {row.value}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {hasApplicationFee && (
                <section className="space-y-2.5 min-w-0">
                  <h2 className="text-lg font-extrabold text-[#0B235B] flex items-center gap-2">
                    <CreditCard className="w-5 h-5 shrink-0" />
                    <span>{isHindi ? profile.fields.applicationFee.labelHi : profile.fields.applicationFee.labelEn}</span>
                  </h2>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 min-w-0">
                    {renderSafeParagraphs(post.applicationFee!)}
                  </div>
                </section>
              )}

              {hasSelectionProcess && (
                <section className="space-y-2.5 min-w-0">
                  <h2 className="text-lg font-extrabold text-[#0B235B]">
                    {isHindi ? profile.fields.selectionProcess.labelHi : profile.fields.selectionProcess.labelEn}
                  </h2>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 min-w-0">
                    {renderSafeParagraphs(post.selectionProcess!)}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* 6. REQUIRED DOCUMENTS */}
          {hasRequiredDocuments && (
            <section data-section="required-documents" className="space-y-2.5 min-w-0">
              <h2 className="text-lg font-extrabold text-[#0B235B] flex items-center gap-2">
                <FileText className="w-5 h-5 shrink-0" />
                <span>{isHindi ? profile.fields.requiredDocuments.labelHi : profile.fields.requiredDocuments.labelEn}</span>
              </h2>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 min-w-0">
                {renderSafeParagraphs(post.requiredDocuments!)}
              </div>
            </section>
          )}

          {/* 7. HOW TO APPLY / DOWNLOAD PROCESS */}
          {hasHowToApplyContent && (
            <section data-section="how-to-apply" className="space-y-3 min-w-0">
              <h2 className="text-lg font-extrabold text-[#0B235B] flex items-center gap-2">
                <ListChecks className="w-5 h-5 shrink-0" />
                <span>
                  {isExamUpdate
                    ? (isHindi ? 'डाउनलोड / चेक कैसे करें' : 'How to Download / Check')
                    : (isHindi ? 'आवेदन कैसे करें / How to Apply' : 'How to Apply')}
                </span>
              </h2>
              {howToApplySteps.length > 0 ? (
                <ol className="p-4 sm:p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  {howToApplySteps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-3 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-[#0B235B] text-yellow-400 text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        {idx + 1}
                      </span>
                      <p className="text-[14.5px] sm:text-[15px] text-slate-800 leading-relaxed break-words flex-1">
                        {renderInlineBold(step)}
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 min-w-0">
                  {renderSafeParagraphs(post.howToApply || '')}
                </div>
              )}
            </section>
          )}

          {/* 8. IMPORTANT LINKS (strictly after How to Apply, before Instructions, FAQ & Related Posts) */}
          {(applyUrl || pdfUrl || websiteUrl || sourceUrl) && (
            <section data-section="important-links" className="space-y-3 pt-2 min-w-0">
              <h2 className="text-lg font-extrabold text-[#0B235B]">
                {isHindi ? 'महत्वपूर्ण लिंक (Important Links)' : 'Important Links'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {applyUrl && (
                  <a
                    href={applyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white text-sm font-extrabold text-center transition-colors break-words"
                  >
                    <span>{applyButtonLabel}</span>
                    <ExternalLink className="w-4 h-4 shrink-0 text-yellow-400" />
                  </a>
                )}
                {pdfUrl && (
                  <a
                    href={pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-extrabold text-center transition-colors break-words"
                  >
                    <FileDown className="w-4 h-4 shrink-0" />
                    <span>{pdfButtonLabel}</span>
                  </a>
                )}
                {websiteUrl && (
                  <a
                    href={websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold text-center transition-colors break-words"
                  >
                    <span>{isHindi ? 'आधिकारिक वेबसाइट' : 'Official Website'}</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                )}
              </div>
              {sourceUrl && (
                <p className="text-xs sm:text-[13px] text-slate-600 pt-1 break-words">
                  <strong>{isHindi ? 'आधिकारिक स्रोत: ' : 'Official Source: '}</strong>
                  <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="text-blue-700 font-semibold hover:underline break-all">
                    {post.officialSourceName || sourceUrl}
                  </a>
                </p>
              )}
            </section>
          )}

          {/* 9. IMPORTANT INSTRUCTIONS / NOTES */}
          {hasImportantInstructions && (
            <section data-section="important-instructions" className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2 min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-amber-900">
                {isHindi ? 'महत्वपूर्ण निर्देश एवं नोट्स' : 'Important Instructions & Notes'}
              </h2>
              {renderSafeParagraphs(post.importantInstructions!)}
            </section>
          )}

          {/* Important Transparency Disclaimer */}
          <section className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-xs text-slate-600">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#0B235B]" />
            <p>
              {isHindi
                ? 'अस्वीकरण: Scheme 2U एक स्वतंत्र सूचना पोर्टल है और किसी भी सरकारी विभाग से संबद्ध नहीं है। ऑनलाइन आवेदन करने या शुल्क भुगतान करने से पहले कृपया ऊपर दिए गए आधिकारिक स्रोत/नोटिफिकेशन PDF की जांच अवश्य करें।'
                : 'Disclaimer: Scheme 2U is an independent informational portal and is not affiliated with any government ministry or department. Always confirm final details directly from the official source / notification PDF above before applying.'}
            </p>
          </section>

          {/* 10. FAQ */}
          {validFaqs.length > 0 && (
            <section data-section="faq" className="space-y-3 pt-2 min-w-0">
              <h2 className="text-lg font-extrabold text-[#0B235B] flex items-center gap-2">
                <HelpCircle className="w-5 h-5 shrink-0" />
                <span>{isHindi ? 'अक्सर पूछे जाने वाले प्रश्न (FAQ)' : 'Frequently Asked Questions'}</span>
              </h2>
              <div className="space-y-2.5">
                {validFaqs.map((faq, idx) => (
                  <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 min-w-0">
                    <h3 className="text-[15px] font-bold text-slate-900 leading-snug break-words">{faq.q}</h3>
                    <p className="text-[14.5px] sm:text-[15px] text-slate-700 leading-[1.75] break-words">{faq.a}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Community & Share */}
          <section className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <a href={telegramUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition-colors">
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span>{isHindi ? 'Telegram जॉइन करें' : 'Join Telegram'}</span>
              </a>
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors">
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{isHindi ? 'WhatsApp चैनल' : 'WhatsApp Channel'}</span>
              </a>
            </div>
            <button type="button" onClick={handleShare} className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer transition-colors">
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <Share2 className="w-3.5 h-3.5 shrink-0" />}
              <span>{isHindi ? 'पोस्ट शेयर करें' : 'Share This Post'}</span>
            </button>
          </section>
        </div>
      </div>

      {/* 11. RELATED POSTS (absolute LAST section; strictly published & verified; hidden if none match) */}
      {relatedPosts.length > 0 && (
        <section
          aria-labelledby="related-posts-heading"
          data-section="related-posts"
          className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4 min-w-0"
        >
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <div className="w-1 h-6 rounded-full bg-[#0B235B] shrink-0" aria-hidden="true" />
            <h2 id="related-posts-heading" className="text-base sm:text-lg font-extrabold text-slate-900">
              {isHindi ? 'संबंधित अपडेट्स' : 'Related Posts'}
            </h2>
          </div>
          <div className={relatedPosts.length === 1 ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-stretch'}>
            {relatedPosts.map((rel) => {
              const relCat = getCategoryById(rel.category);
              const relCatLabel = relCat ? (isHindi ? relCat.labelHi.split(' (')[0] : relCat.labelEn) : rel.category;
              const relTitle = (isHindi ? rel.titleHi : rel.titleEn) || rel.titleHi || rel.titleEn;
              const relDateInfo = getPostDateInfo({
                publishedDate: formatFirestoreDate(rel.publishedAt),
                updatedDate: formatFirestoreDate(rel.updatedAt)
              });
              const relDisplayDate = relDateInfo.hasDistinctUpdatedDate
                ? relDateInfo.updatedDate
                : relDateInfo.publishedDate;
              const relHref = `/post/${encodeURIComponent(rel.slug)}`;
              return (
                <a
                  key={rel.id}
                  href={relHref}
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                      e.preventDefault();
                      navigateToPost(rel.slug);
                    }
                  }}
                  className="group w-full min-w-0 h-full p-3.5 rounded-xl bg-slate-50 border border-slate-200 hover:border-[#0B235B] hover:bg-white text-left transition-all flex flex-col justify-between gap-2.5"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <RelatedPostThumbnail
                      imageUrl={rel.featuredImageUrl}
                      alt={rel.imageAltText?.trim() || relTitle}
                      categoryLabel={relCatLabel}
                    />
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-bold">
                        <span className="text-[#0B235B] break-words">{relCatLabel}</span>
                        {relDisplayDate && (
                          <span className="text-slate-500 font-medium tabular-nums">
                            {relDateInfo.hasDistinctUpdatedDate ? (isHindi ? 'अपडेट: ' : 'Updated: ') : ''}
                            {relDisplayDate}
                          </span>
                        )}
                      </div>
                      <p className="text-[13.5px] sm:text-sm font-bold text-slate-900 group-hover:text-[#0B235B] line-clamp-2 leading-snug break-words">
                        {relTitle}
                      </p>
                    </div>
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-2 text-xs pt-2 border-t border-slate-200/70">
                    {rel.applicationLastDate?.trim() ? (
                      <span className="text-red-600 font-semibold tabular-nums truncate">
                        {isHindi ? `अंतिम तिथि: ${rel.applicationLastDate.trim()}` : `Last Date: ${rel.applicationLastDate.trim()}`}
                      </span>
                    ) : (
                      <span className="text-slate-500 truncate">
                        {(isHindi ? rel.organizationHi : rel.organizationEn) || rel.organizationEn || rel.organizationHi || ''}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-0.5 font-bold text-[#0B235B] whitespace-nowrap shrink-0 group-hover:translate-x-0.5 transition-transform">
                      <span>{isHindi ? 'पढ़ें' : 'Read'}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      )}
    </article>
  );
};
