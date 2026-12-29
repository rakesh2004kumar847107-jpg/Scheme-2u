import React, { useState, useEffect, useMemo } from 'react';
import {
  Bell,
  ArrowRight,
  Youtube,
  Send,
  MessageCircle,
  Instagram,
  Facebook,
  ShieldCheck,
  Sparkles,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CategoryType, PostItem } from '../types';
import { SOCIAL_LINKS } from '../data/social';
import { isSafeHttpUrl } from '../types/cms';
import { getPostDateInfo, parseValidDateMs } from '../utils/postDisplay';

const LATEST_UPDATES_LIMIT = 10;
const LATEST_ROW_HEIGHT = 56;
const LATEST_VISIBLE_ROWS = 5;
const BOX_POST_LIMIT = 5;

function getDisplayDate(post: PostItem): string {
  const dateInfo = getPostDateInfo({
    publishedDate: post.postedDate,
    updatedDate: post.lastUpdated
  });
  return (
    dateInfo.publishedDate ||
    dateInfo.updatedDate ||
    post.lastVerifiedDate?.trim() ||
    ''
  );
}

const JOB_CATEGORY_IDS = new Set<string>(['jobs', 'latest-jobs', 'bihar-jobs', 'central-jobs']);
const EXCLUDED_FROM_SERVICE_KEYWORD_MATCH = new Set<string>([
  'jobs',
  'latest-jobs',
  'bihar-jobs',
  'central-jobs',
  'admit-card',
  'results',
  'answer-key'
]);

interface CategoryBoxConfig {
  id: string;
  title: string;
  viewAllLabel: string;
  targetCategory: CategoryType;
  matches: (post: PostItem) => boolean;
}

function matchesService(post: PostItem, serviceId: string, keywords: string[]): boolean {
  if (post.category === serviceId) return true;
  if (EXCLUDED_FROM_SERVICE_KEYWORD_MATCH.has(post.category)) return false;
  const haystack = [
    post.titleEn,
    post.titleHi,
    post.subcategory || '',
    post.slug,
    ...(post.tags || [])
  ]
    .join(' ')
    .toLowerCase();
  return keywords.some((kw) => haystack.includes(kw));
}

// Original main homepage categories from HomeSections.tsx, arranged 3 per row (zero invented categories)
const MAIN_CATEGORY_BOXES: CategoryBoxConfig[] = [
  // Row 1
  {
    id: 'latest-jobs',
    title: 'ALL LATEST JOBS',
    viewAllLabel: 'View All Latest Jobs →',
    targetCategory: 'latest-jobs',
    matches: (p) => JOB_CATEGORY_IDS.has(p.category)
  },
  {
    id: 'results',
    title: 'RESULTS',
    viewAllLabel: 'View All Results →',
    targetCategory: 'results',
    matches: (p) => p.category === 'results'
  },
  {
    id: 'admit-card',
    title: 'ADMIT CARD',
    viewAllLabel: 'View All Admit Cards →',
    targetCategory: 'admit-card',
    matches: (p) => p.category === 'admit-card'
  },
  // Row 2
  {
    id: 'answer-key',
    title: 'ANSWER KEY',
    viewAllLabel: 'View All Answer Keys →',
    targetCategory: 'answer-key',
    matches: (p) => p.category === 'answer-key'
  },
  {
    id: 'scholarships',
    title: 'SCHOLARSHIPS',
    viewAllLabel: 'View All Scholarships →',
    targetCategory: 'scholarships',
    matches: (p) =>
      ['scholarships', 'pms-scholarship', 'nsp-scholarship', 'kanya-utthan'].includes(p.category)
  },
  {
    id: 'admission',
    title: 'ADMISSION',
    viewAllLabel: 'View All Admissions →',
    targetCategory: 'admission',
    matches: (p) => ['admission', 'deled'].includes(p.category)
  },
  // Row 3
  {
    id: 'schemes',
    title: 'GOVT SCHEMES',
    viewAllLabel: 'View All Govt Schemes →',
    targetCategory: 'schemes',
    matches: (p) => ['schemes', 'bihar-yojana', 'farmer-schemes'].includes(p.category)
  },
  {
    id: 'bihar',
    title: 'BIHAR SPECIAL UPDATES',
    viewAllLabel: 'View All Bihar Updates →',
    targetCategory: 'bihar',
    matches: (p) => p.category === 'bihar' || p.stateScope === 'Bihar'
  },
  {
    id: 'education',
    title: 'EDUCATION & UNIVERSITY',
    viewAllLabel: 'View All Education →',
    targetCategory: 'education',
    matches: (p) => ['education', 'university', 'bihar-board', 'lnmu'].includes(p.category)
  }
];

// Original 7 Online Sarkari Seva service categories from HomeSections.tsx, arranged 3 per row
const ONLINE_SERVICE_BOXES: CategoryBoxConfig[] = [
  // Row 1
  {
    id: 'aadhaar',
    title: 'AADHAAR CARD',
    viewAllLabel: 'View All Aadhaar →',
    targetCategory: 'aadhaar',
    matches: (p) => matchesService(p, 'aadhaar', ['aadhaar', 'aadhar', 'uidai', 'myaadhaar', 'आधार'])
  },
  {
    id: 'pan-card',
    title: 'PAN CARD',
    viewAllLabel: 'View All PAN Card →',
    targetCategory: 'pan-card',
    matches: (p) => matchesService(p, 'pan-card', ['pan card', 'e-pan', 'epan', 'nsdl', 'uti pan', 'पैन कार्ड'])
  },
  {
    id: 'voter-id',
    title: 'VOTER ID',
    viewAllLabel: 'View All Voter ID →',
    targetCategory: 'voter-id',
    matches: (p) => matchesService(p, 'voter-id', ['voter id', 'voter card', 'e-epic', 'epic', 'nvsp', 'वोटर'])
  },
  // Row 2
  {
    id: 'ration-card',
    title: 'RATION CARD',
    viewAllLabel: 'View All Ration Card →',
    targetCategory: 'ration-card',
    matches: (p) => matchesService(p, 'ration-card', ['ration card', 'ration', 'epds', 'rcms', 'राशन कार्ड'])
  },
  {
    id: 'e-shram',
    title: 'E-SHRAM CARD',
    viewAllLabel: 'View All E-Shram →',
    targetCategory: 'e-shram',
    matches: (p) => matchesService(p, 'e-shram', ['e-shram', 'eshram', 'uan card', 'shramik', 'ई-श्रम'])
  },
  {
    id: 'ayushman-bharat',
    title: 'AYUSHMAN BHARAT',
    viewAllLabel: 'View All Ayushman Bharat →',
    targetCategory: 'ayushman-bharat',
    matches: (p) =>
      matchesService(p, 'ayushman-bharat', ['ayushman', 'pm-jay', 'pmjay', 'golden card', 'आयुष्मान'])
  },
  // Row 3 (remaining 1 original service)
  {
    id: 'rtps',
    title: 'RTPS BIHAR',
    viewAllLabel: 'View All RTPS Bihar →',
    targetCategory: 'rtps',
    matches: (p) =>
      matchesService(p, 'rtps', [
        'rtps',
        'serviceplus',
        'serviceonline',
        'caste certificate',
        'income certificate',
        'residence certificate',
        'domicile certificate',
        'ncl certificate',
        'जाति प्रमाण',
        'आय प्रमाण',
        'निवास प्रमाण'
      ])
  }
];

interface LatestUpdatesScrollerProps {
  posts: PostItem[];
  totalCount: number;
  hasMore: boolean;
  isLoading: boolean;
  loadError: string | null;
  isHindi: boolean;
  telegramUrl: string;
  onOpenPost: (slug: string) => void;
  onOpenAdmin: () => void;
}

const LatestUpdatesScroller: React.FC<LatestUpdatesScrollerProps> = ({
  posts,
  totalCount,
  hasMore,
  isLoading,
  loadError,
  isHindi,
  telegramUrl,
  onOpenPost,
  onOpenAdmin
}) => {
  const [scrollIndex, setScrollIndex] = useState(0);
  const [enableTransition, setEnableTransition] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  const canAutoScroll = !isLoading && !loadError && !reducedMotion && posts.length > LATEST_VISIBLE_ROWS;
  const displayRows = useMemo(() => {
    if (!canAutoScroll) return posts;
    return [...posts, ...posts.slice(0, LATEST_VISIBLE_ROWS)];
  }, [posts, canAutoScroll]);

  useEffect(() => {
    setScrollIndex(0);
    setEnableTransition(true);
  }, [posts.length]);

  useEffect(() => {
    if (!canAutoScroll || isPaused) return;
    const timer = window.setInterval(() => {
      setEnableTransition(true);
      setScrollIndex((prev) => prev + 1);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [canAutoScroll, isPaused]);

  const handleTransitionEnd = () => {
    if (!canAutoScroll) return;
    if (scrollIndex >= posts.length) {
      setEnableTransition(false);
      setScrollIndex(0);
    }
  };

  useEffect(() => {
    if (!enableTransition) {
      const raf = window.requestAnimationFrame(() => {
        setEnableTransition(true);
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, [enableTransition]);

  const viewportHeight =
    posts.length > 0
      ? Math.min(posts.length, LATEST_VISIBLE_ROWS) * LATEST_ROW_HEIGHT
      : undefined;

  return (
    <section
      aria-label="Latest Updates"
      className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-6"
    >
      <div
        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onFocus={() => setIsPaused(true)}
        onBlur={() => setIsPaused(false)}
      >
        {/* Dark green header bar with bell icon */}
        <div className="bg-[#0B5D3B] text-white px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Bell className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-300 shrink-0" aria-hidden="true" />
            <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase truncate">
              LATEST UPDATES
            </h2>
          </div>
          {canAutoScroll && (
            <span className="text-[11px] font-medium text-emerald-100 whitespace-nowrap shrink-0 hidden sm:inline">
              {isPaused
                ? isHindi
                  ? 'रुका हुआ'
                  : 'Paused'
                : isHindi
                ? 'रोकने के लिए होवर करें'
                : 'Hover to pause'}
            </span>
          )}
        </div>

        {/* Body */}
        {isLoading ? (
          <div className="p-10 text-center space-y-2">
            <Loader2 className="w-6 h-6 text-[#0B5D3B] dark:text-yellow-400 animate-spin mx-auto" />
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              {isHindi ? 'ताज़ा सत्यापित अपडेट लोड हो रहे हैं...' : 'Loading verified updates...'}
            </p>
          </div>
        ) : loadError ? (
          <div className="p-8 text-center space-y-2">
            <AlertCircle className="w-7 h-7 text-red-500 mx-auto" />
            <p className="text-sm font-bold text-slate-900 dark:text-white">{loadError}</p>
          </div>
        ) : posts.length === 0 ? (
          <div className="p-8 text-center space-y-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#0B5D3B] dark:text-emerald-300 flex items-center justify-center mx-auto">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="space-y-1 max-w-lg mx-auto">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {isHindi ? 'सत्यापित अपडेट्स जल्द प्रकाशित होंगे' : 'Verified Updates Coming Shortly'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {isHindi
                  ? 'हम केवल आधिकारिक वेबसाइट (.gov.in / .nic.in) से सत्यापित सूचनाएं ही प्रकाशित करते हैं।'
                  : 'We publish only updates verified against official government sources (.gov.in / .nic.in).'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isHindi ? 'Telegram जॉइन करें' : 'Join Telegram'}</span>
              </a>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B235B] hover:bg-blue-800 text-white text-xs font-bold cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-yellow-300" />
                <span>{isHindi ? 'एडमिन CMS में पोस्ट जोड़ें' : 'Publish in Admin CMS'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div
            className={
              reducedMotion
                ? 'overflow-y-auto overflow-x-hidden'
                : 'overflow-hidden'
            }
            style={{ height: viewportHeight }}
          >
            <ul
              onTransitionEnd={handleTransitionEnd}
              className="w-full"
              style={{
                transform: canAutoScroll
                  ? `translate3d(0, -${scrollIndex * LATEST_ROW_HEIGHT}px, 0)`
                  : undefined,
                transition:
                  canAutoScroll && enableTransition
                    ? 'transform 600ms cubic-bezier(0.22, 1, 0.36, 1)'
                    : 'none'
              }}
            >
              {displayRows.map((post, idx) => {
                const title = (isHindi ? post.titleHi : post.titleEn) || post.titleEn || post.titleHi;
                const dateLabel = getDisplayDate(post);
                const isDuplicate = idx >= posts.length;
                return (
                  <li
                    key={`${post.id}-${idx}`}
                    aria-hidden={isDuplicate ? true : undefined}
                    className="border-b border-slate-200/80 dark:border-slate-800 last:border-b-0"
                    style={{ height: LATEST_ROW_HEIGHT }}
                  >
                    <button
                      type="button"
                      tabIndex={isDuplicate ? -1 : 0}
                      onClick={() => onOpenPost(post.slug)}
                      className="w-full h-full px-4 sm:px-5 flex items-center justify-between gap-3 sm:gap-4 text-left hover:bg-blue-50/60 dark:hover:bg-slate-800/60 transition-colors cursor-pointer min-w-0"
                    >
                      <span className="text-[13px] sm:text-sm font-bold text-[#1D4ED8] hover:text-[#0B235B] dark:text-blue-300 dark:hover:text-yellow-300 hover:underline leading-snug line-clamp-1 min-w-0 flex-1">
                        {title}
                      </span>
                      {dateLabel && (
                        <span className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                          {dateLabel}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Footer with exact loaded counts */}
        <div className="bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 px-4 sm:px-5 py-2.5 flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span className="tabular-nums font-medium">
            Showing {posts.length} of {totalCount}
            {hasMore ? '+' : ''} posts
          </span>
          {posts.length > 0 && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline">
              {isHindi ? 'किसी भी अपडेट पर क्लिक करके पूरी जानकारी देखें' : 'Click any update to open full post'}
            </span>
          )}
        </div>
      </div>
    </section>
  );
};

interface CategoryBoxCardProps {
  title: string;
  posts: PostItem[];
  viewAllLabel: string;
  isLoading: boolean;
  isHindi: boolean;
  onOpenPost: (slug: string) => void;
  onViewAll: () => void;
}

const CategoryBoxCard: React.FC<CategoryBoxCardProps> = ({
  title,
  posts,
  viewAllLabel,
  isLoading,
  isHindi,
  onOpenPost,
  onViewAll
}) => (
  <div className="w-full min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden flex flex-col">
    {/* Dark Green Heading Bar */}
    <div className="bg-[#0B5D3B] text-white px-4 py-3 text-center">
      <h3 className="text-sm sm:text-[15px] font-extrabold tracking-wide uppercase">
        {title}
      </h3>
    </div>

    {/* Post List */}
    <div className="flex-1 divide-y divide-slate-200/90 dark:divide-slate-800">
      {isLoading ? (
        <div className="p-8 text-center">
          <Loader2 className="w-5 h-5 text-[#0B5D3B] dark:text-yellow-400 animate-spin mx-auto" />
        </div>
      ) : posts.length === 0 ? (
        <p className="p-6 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          {isHindi
            ? 'इस श्रेणी में अभी कोई प्रकाशित पोस्ट नहीं है।'
            : 'No published posts in this category yet.'}
        </p>
      ) : (
        posts.map((post) => {
          const postTitle =
            (isHindi ? post.titleHi : post.titleEn) || post.titleEn || post.titleHi;
          const dateLabel = getDisplayDate(post);
          return (
            <article key={post.id} className="w-full">
              <button
                type="button"
                onClick={() => onOpenPost(post.slug)}
                className="w-full px-4 py-3.5 text-left hover:bg-blue-50/60 dark:hover:bg-slate-800/60 transition-colors cursor-pointer space-y-1 min-w-0"
              >
                {dateLabel && (
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                    {dateLabel}
                  </p>
                )}
                <h4 className="text-[13.5px] sm:text-sm font-bold text-[#1D4ED8] hover:text-[#0B235B] dark:text-blue-300 dark:hover:text-yellow-300 hover:underline leading-snug break-words">
                  {postTitle}
                </h4>
              </button>
            </article>
          );
        })
      )}
    </div>

    {/* Bottom Golden/Yellow View All Link */}
    <div className="mt-auto border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 px-4 py-3 text-center">
      <button
        type="button"
        onClick={onViewAll}
        className="text-xs sm:text-[13px] font-extrabold text-amber-600 hover:text-amber-700 dark:text-yellow-400 dark:hover:text-yellow-300 hover:underline transition-colors cursor-pointer whitespace-nowrap"
      >
        {viewAllLabel}
      </button>
    </div>
  </div>
);

export const HomeSections: React.FC = () => {
  const {
    language,
    posts,
    isLoadingPosts,
    hasMorePublicPosts,
    postsLoadError,
    navigateToCategory,
    navigateToPost,
    navigateToAdmin,
    siteSettings
  } = useApp();
  const isHindi = language === 'hi';

  const [ytThumbSrc, setYtThumbSrc] = useState('/images/scheme2u-founder.png');

  const youtubeUrl = isSafeHttpUrl(siteSettings.youtubeUrl) ? siteSettings.youtubeUrl.trim() : SOCIAL_LINKS.youtube.url.trim();
  const telegramUrl = isSafeHttpUrl(siteSettings.telegramUrl) ? siteSettings.telegramUrl.trim() : SOCIAL_LINKS.telegram.url.trim();
  const whatsappUrl = isSafeHttpUrl(siteSettings.whatsappUrl) ? siteSettings.whatsappUrl.trim() : SOCIAL_LINKS.whatsapp.url.trim();
  const instagramUrl = isSafeHttpUrl(siteSettings.instagramUrl) ? siteSettings.instagramUrl.trim() : SOCIAL_LINKS.instagram.url.trim();
  const facebookUrl = isSafeHttpUrl(siteSettings.facebookUrl) ? siteSettings.facebookUrl.trim() : SOCIAL_LINKS.facebook.url.trim();

  // Deduplicate published posts by id and sort newest first
  const uniqueSortedPosts = useMemo(() => {
    const publishedOnly = posts.filter((p) => !p.postStatus || p.postStatus === 'published');
    const sorted = [...publishedOnly].sort((a, b) => {
      const aMs = parseValidDateMs(a.lastUpdated) ?? parseValidDateMs(a.postedDate) ?? 0;
      const bMs = parseValidDateMs(b.lastUpdated) ?? parseValidDateMs(b.postedDate) ?? 0;
      if (bMs !== aMs) return bMs - aMs;
      return (b.lastUpdated || b.postedDate || '').localeCompare(a.lastUpdated || a.postedDate || '');
    });
    return Array.from(new Map(sorted.map((p) => [p.id, p])).values());
  }, [posts]);

  // Full-width Latest Updates (10 latest published posts)
  const latestUpdatesTen = useMemo(
    () => uniqueSortedPosts.slice(0, LATEST_UPDATES_LIMIT),
    [uniqueSortedPosts]
  );

  // Main categories (3 per row, original homepage categories only)
  const mainCategoryBoxes = useMemo(
    () =>
      MAIN_CATEGORY_BOXES.map((cfg) => ({
        ...cfg,
        posts: uniqueSortedPosts.filter(cfg.matches).slice(0, BOX_POST_LIMIT)
      })),
    [uniqueSortedPosts]
  );

  // Online Sarkari Seva service boxes (3 per row, original 7 services only)
  const onlineServiceBoxes = useMemo(
    () =>
      ONLINE_SERVICE_BOXES.map((cfg) => ({
        ...cfg,
        posts: uniqueSortedPosts.filter(cfg.matches).slice(0, BOX_POST_LIMIT)
      })),
    [uniqueSortedPosts]
  );

  return (
    <div className="w-full bg-slate-50 dark:bg-slate-950 overflow-x-clip">
      {/* Section 1: Preserved Full-Width Auto-Scrolling Latest Updates */}
      <LatestUpdatesScroller
        posts={latestUpdatesTen}
        totalCount={uniqueSortedPosts.length}
        hasMore={hasMorePublicPosts}
        isLoading={isLoadingPosts}
        loadError={postsLoadError}
        isHindi={isHindi}
        telegramUrl={telegramUrl}
        onOpenPost={navigateToPost}
        onOpenAdmin={navigateToAdmin}
      />

      {/* Section 2: Main Categories — 3-Column Layout (Rows of 3) */}
      <section
        aria-label="Main Categories"
        className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-7"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
          {mainCategoryBoxes.map((box) => (
            <CategoryBoxCard
              key={box.id}
              title={box.title}
              posts={box.posts}
              viewAllLabel={box.viewAllLabel}
              isLoading={isLoadingPosts}
              isHindi={isHindi}
              onOpenPost={navigateToPost}
              onViewAll={() => navigateToCategory(box.targetCategory)}
            />
          ))}
        </div>
      </section>

      {/* Section 3: Online Sarkari Seva — Same 3-Column System */}
      <section
        aria-label="Online Sarkari Seva"
        className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-6 sm:pb-8"
      >
        <div className="bg-[#0B5D3B] text-white px-4 sm:px-5 py-3 rounded-xl shadow-sm flex items-center justify-between gap-3 mb-5">
          <h2 className="text-sm sm:text-base font-extrabold tracking-wide uppercase truncate min-w-0">
            ONLINE SARKARI SEVA
          </h2>
          <button
            type="button"
            onClick={() => navigateToCategory('services')}
            className="text-xs sm:text-[13px] font-extrabold text-yellow-300 hover:text-yellow-200 hover:underline transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            View All Services →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
          {onlineServiceBoxes.map((box) => (
            <CategoryBoxCard
              key={box.id}
              title={box.title}
              posts={box.posts}
              viewAllLabel={box.viewAllLabel}
              isLoading={isLoadingPosts}
              isHindi={isHindi}
              onOpenPost={navigateToPost}
              onViewAll={() => navigateToCategory(box.targetCategory)}
            />
          ))}
        </div>
      </section>

      {/* YouTube Channel + Telegram & WhatsApp Promotion */}
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-8 sm:pb-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
          <div className="lg:col-span-7 w-full min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col sm:flex-row">
            <div className="sm:w-52 shrink-0 bg-[#071535] flex items-center justify-center p-6">
              <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-white ring-4 ring-blue-400/40 aspect-square">
                <img
                  src={ytThumbSrc}
                  width={1200}
                  height={1440}
                  onError={() => {
                    if (ytThumbSrc !== '/scheme2u-founder-web.png') {
                      setYtThumbSrc('/scheme2u-founder-web.png');
                    }
                  }}
                  alt="Scheme 2U YouTube Channel"
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover object-top"
                />
              </div>
            </div>
            <div className="p-6 flex flex-col justify-between gap-4 flex-1">
              <div className="space-y-2">
                <p className="text-xs font-bold text-red-600 dark:text-red-400 flex items-center gap-1.5">
                  <Youtube className="w-4 h-4" />
                  <span>YouTube · @Scheme2U</span>
                </p>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {isHindi ? 'Scheme 2U YouTube चैनल देखें' : 'Watch Scheme 2U on YouTube'}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isHindi
                    ? 'फॉर्म भरने की स्टेप-बाय-स्टेप वीडियो गाइड, बिहार योजना पात्रता और ताज़ा भर्तियों की सरल जानकारी हिंदी में।'
                    : 'Step-by-step video guides for online forms, Bihar schemes, scholarships, and recruitment updates.'}
                </p>
              </div>
              <a
                href={youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold self-start transition-colors"
              >
                <Youtube className="w-4 h-4" />
                <span>{isHindi ? 'सब्सक्राइब करें' : 'Subscribe Now'}</span>
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 w-full min-w-0 bg-gradient-to-br from-[#071535] to-[#1740A0] text-white rounded-2xl p-6 flex flex-col justify-between gap-5">
            <div className="space-y-2">
              <p className="text-xs font-bold text-yellow-300 flex items-center gap-1.5">
                <Send className="w-4 h-4" />
                <span>Telegram · WhatsApp · Instagram · Facebook</span>
              </p>
              <h2 className="text-xl font-extrabold tracking-tight">
                {isHindi ? 'सबसे पहले अपडेट पाएं' : 'Get Instant Verified Alerts'}
              </h2>
              <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed">
                {isHindi
                  ? 'आधिकारिक नोटिफिकेशन PDF, एडमिट कार्ड, रिजल्ट और योजना अपडेट्स सीधे अपने मोबाइल पर पाएं।'
                  : 'Receive official notification PDFs, admit cards, results, and scheme alerts directly on your phone.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-[#071535] text-sm font-extrabold transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>{isHindi ? 'Telegram जॉइन करें' : 'Join Telegram'}</span>
              </a>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-sm font-bold transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-emerald-300" />
                <span>WhatsApp</span>
              </a>
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-sm font-bold transition-colors"
              >
                <Instagram className="w-4 h-4 text-pink-300" />
                <span>Instagram</span>
              </a>
              <a
                href={facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-sm font-bold transition-colors"
              >
                <Facebook className="w-4 h-4 text-blue-300" />
                <span>Facebook</span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
