import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Calendar,
  Share2,
  FileDown,
  ShieldCheck,
  Check,
  Copy,
  AlertCircle,
  FileText,
  Send,
  MessageCircle,
  Clock,
  ChevronRight,
  Loader2,
  X,
  Languages,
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
import { buildArticleRenderModel } from '../utils/articleRenderModel';
import { PostSidebar } from './PostSidebar';
import {
  Scheme2uPresenterBanner,
  SCHEME2U_DESIGN
} from './Scheme2uArticleTemplate';
import { Scheme2uArticleContent } from './Scheme2uArticleContent';
import { doesBannerMatchTopic, isPresenterAssetUrl } from '../utils/localAssets';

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
    } else {
      setLoading(true);
    }

    fetchPublishedPostBySlug(slug)
      .then((fetched) => {
        if (!active) return;
        if (fetched) {
          setPost(fetched);
        } else if (!fromCache) {
          setPost(null);
        }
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

  const renderModel = useMemo(
    () =>
      post
        ? buildArticleRenderModel(
            {
              category: post.category,
              titleHi: post.titleHi,
              titleEn: post.titleEn,
              shortSummaryHi: post.shortSummaryHi,
              shortSummaryEn: post.shortSummaryEn,
              fullContentHi: post.fullContentHi,
              fullContentEn: post.fullContentEn,
              organizationHi: post.organizationHi,
              organizationEn: post.organizationEn,
              postNameHi: post.postNameHi,
              postNameEn: post.postNameEn,
              advertisementNumber: post.advertisementNumber,
              totalVacancies: post.totalVacancies,
              salaryPayScale: post.salaryPayScale,
              applicationStartDate: post.applicationStartDate,
              applicationLastDate: post.applicationLastDate,
              examDate: post.examDate,
              admitCardDate: post.admitCardDate,
              resultDate: post.resultDate,
              eligibility: post.eligibility,
              ageLimit: post.ageLimit,
              applicationFee: post.applicationFee,
              requiredDocuments: post.requiredDocuments,
              selectionProcess: post.selectionProcess,
              howToApply: post.howToApply,
              importantInstructions: post.importantInstructions,
              officialWebsiteUrl: post.officialWebsiteUrl,
              officialSourceUrl: post.officialSourceUrl,
              officialSourceName: post.officialSourceName,
              officialApplicationUrl: post.officialApplicationUrl,
              officialPdfUrl: post.officialPdfUrl,
              customLinks: postLinks.length > 0 ? postLinks : undefined,
              faqs: post.faqs
            },
            { isHindi }
          )
        : null,
    [post, postLinks, isHindi]
  );

  const title = renderModel?.title || '';
  const readingMinutes = renderModel?.readingMinutes || 1;
  const hasBothLanguages = Boolean(
    post &&
      ((post.titleHi && post.titleEn && post.titleHi !== post.titleEn) ||
        (post.fullContentHi && post.fullContentEn && post.fullContentHi !== post.fullContentEn))
  );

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

  if (!post || !renderModel) {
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

  const profile = renderModel.profile;
  const categoryInfo = getCategoryById(post.category);
  const orgName = renderModel.orgName;
  const dateInfo = getPostDateInfo({
    publishedDate: formatFirestoreDate(post.publishedAt),
    updatedDate: formatFirestoreDate(post.updatedAt)
  });
  const verifiedDateStr = formatFirestoreDate(post.lastVerifiedDate);
  const isVerifiedPost = post.verificationStatus === 'verified';

  const hasPdfUrl = renderModel.hasPdfUrl;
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

          {/* 3–8. Canonical Scheme 2U Article Content (exact parity with Admin Preview) */}
          <Scheme2uArticleContent
            model={renderModel}
            isHindi={isHindi}
            officialPdfUrl={post.officialPdfUrl}
            tocOpen={tocOpen}
            onToggleToc={() => setTocOpen((o) => !o)}
            checkedDocs={checkedDocs}
            onToggleDoc={(idx) => setCheckedDocs((prev) => ({ ...prev, [idx]: !prev[idx] }))}
            onPreviewPdf={() => setShowPdfPreview(true)}
          />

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
