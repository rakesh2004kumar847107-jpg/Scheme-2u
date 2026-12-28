import React, { useMemo, useState } from 'react';
import {
  Youtube,
  Instagram,
  Send,
  MessageCircle,
  ExternalLink,
  Clock,
  FolderOpen,
  Sparkles,
  FileDown,
  Globe,
  Mail,
  ChevronRight,
  BookmarkCheck
} from 'lucide-react';
import { CmsPost, SiteSettings, formatFirestoreDate, isSafeHttpUrl } from '../types/cms';
import { CategoryType } from '../types';
import { CATEGORIES, getCategoryById } from '../data/categories';
import { SOCIAL_LINKS } from '../data/social';
import { parseValidDateMs } from '../utils/postDisplay';

const PRESENTER_PRIMARY_SRC = '/assets/aistudio/file_000000006908821183350f9a9c065704_734b3b7f.png';
const PRESENTER_FALLBACK_SRC = '/images/scheme2u-founder.png';

const IMPORTANT_SIDEBAR_CATEGORIES: CategoryType[] = [
  'latest-jobs',
  'bihar-jobs',
  'schemes',
  'bihar-yojana',
  'scholarships',
  'admit-card',
  'results',
  'education',
  'university',
  'services'
];

interface PostSidebarProps {
  currentPost: CmsPost;
  allPublishedPosts: CmsPost[];
  relatedPosts: CmsPost[];
  isHindi: boolean;
  siteSettings: SiteSettings;
  onNavigatePost: (slug: string) => void;
  onNavigateCategory: (category: CategoryType) => void;
  onOpenPdfPreview?: () => void;
}

const SidebarPostThumbnail: React.FC<{ src?: string; alt: string }> = ({ src, alt }) => {
  const [failed, setFailed] = useState(false);
  if (!isSafeHttpUrl(src) || failed) {
    return (
      <div className="w-16 h-12 rounded-lg bg-[#0B235B]/90 dark:bg-slate-800 flex items-center justify-center shrink-0">
        <span className="text-[11px] font-extrabold text-yellow-400 tracking-tight">S2U</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-16 h-12 rounded-lg object-cover bg-slate-100 dark:bg-slate-800 shrink-0"
    />
  );
};

export const PostSidebar: React.FC<PostSidebarProps> = ({
  currentPost,
  allPublishedPosts,
  relatedPosts,
  isHindi,
  siteSettings,
  onNavigatePost,
  onNavigateCategory,
  onOpenPdfPreview
}) => {
  const [avatarSrc, setAvatarSrc] = useState(PRESENTER_PRIMARY_SRC);

  const youtubeUrl = isSafeHttpUrl(siteSettings.youtubeUrl)
    ? siteSettings.youtubeUrl
    : SOCIAL_LINKS.youtube.url;
  const instagramUrl = isSafeHttpUrl(siteSettings.instagramUrl)
    ? siteSettings.instagramUrl
    : SOCIAL_LINKS.instagram.url;
  const telegramUrl = isSafeHttpUrl(siteSettings.telegramUrl)
    ? siteSettings.telegramUrl
    : SOCIAL_LINKS.telegram.url;
  const whatsappUrl = isSafeHttpUrl(siteSettings.whatsappUrl)
    ? siteSettings.whatsappUrl
    : SOCIAL_LINKS.whatsapp.url;
  const contactEmail = siteSettings.contactEmail?.trim() || 'schemeofficialinfo@gmail.com';

  // Verified, published posts excluding current post
  const otherVerifiedPosts = useMemo(
    () =>
      allPublishedPosts.filter(
        (p) =>
          p.id !== currentPost.id &&
          p.slug !== currentPost.slug &&
          p.publicationStatus === 'published' &&
          p.verificationStatus === 'verified'
      ),
    [allPublishedPosts, currentPost.id, currentPost.slug]
  );

  // Latest Updates (strictly chronological by real published/updated timestamp)
  const latestUpdates = useMemo(() => {
    const toMs = (p: CmsPost) => {
      const raw = formatFirestoreDate(p.publishedAt) || formatFirestoreDate(p.updatedAt) || formatFirestoreDate(p.createdAt);
      return parseValidDateMs(raw) ?? 0;
    };
    return [...otherVerifiedPosts]
      .sort((a, b) => toMs(b) - toMs(a))
      .slice(0, 5);
  }, [otherVerifiedPosts]);

  // Featured / Important Active Updates (NO fake views — prioritized by real upcoming deadlines, then Bihar scope & recency)
  const importantUpdates = useMemo(() => {
    const now = Date.now();
    const latestIds = new Set(latestUpdates.map((p) => p.id));
    const candidates = otherVerifiedPosts.filter((p) => !latestIds.has(p.id));
    const pool = candidates.length >= 2 ? candidates : otherVerifiedPosts;

    return [...pool]
      .sort((a, b) => {
        const aLast = parseValidDateMs(a.applicationLastDate);
        const bLast = parseValidDateMs(b.applicationLastDate);
        const aActive = aLast !== null && aLast >= now ? 1 : 0;
        const bActive = bLast !== null && bLast >= now ? 1 : 0;
        if (aActive !== bActive) return bActive - aActive;
        if (aActive && bActive && aLast !== null && bLast !== null) return aLast - bLast;
        const aBihar = a.stateScope === 'Bihar' ? 1 : 0;
        const bBihar = b.stateScope === 'Bihar' ? 1 : 0;
        if (aBihar !== bBihar) return bBihar - aBihar;
        return 0;
      })
      .slice(0, 4);
  }, [otherVerifiedPosts, latestUpdates]);

  const sidebarCategories = useMemo(
    () =>
      IMPORTANT_SIDEBAR_CATEGORIES.map((id) => getCategoryById(id) || CATEGORIES.find((c) => c.id === id)).filter(
        (c): c is NonNullable<typeof c> => Boolean(c)
      ),
    []
  );

  const hasPostOfficialLinks =
    isSafeHttpUrl(currentPost.officialApplicationUrl) ||
    isSafeHttpUrl(currentPost.officialPdfUrl) ||
    isSafeHttpUrl(currentPost.officialWebsiteUrl) ||
    isSafeHttpUrl(currentPost.officialSourceUrl);

  const cardCls =
    'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5';
  const headingCls =
    'text-sm font-extrabold text-[#0B235B] dark:text-yellow-300 flex items-center gap-2 pb-2.5 mb-3 border-b border-slate-100 dark:border-slate-800';

  return (
    <aside
      aria-label={isHindi ? 'साइडबार जानकारी' : 'Article sidebar'}
      className="space-y-5 lg:sticky lg:top-20 self-start no-print min-w-0"
    >
      {/* 1. Author / Brand Profile */}
      <section className={cardCls}>
        <div className="flex items-center gap-3.5">
          <div className="w-16 h-16 rounded-full p-0.5 bg-gradient-to-br from-yellow-400 to-[#0B235B] shrink-0 overflow-hidden">
            <img
              src={avatarSrc}
              alt="Scheme 2U Founder & Editorial Team"
              onError={() => {
                if (avatarSrc !== PRESENTER_FALLBACK_SRC) {
                  setAvatarSrc(PRESENTER_FALLBACK_SRC);
                }
              }}
              referrerPolicy="no-referrer"
              loading="lazy"
              className="w-full h-full rounded-full object-cover object-top bg-[#0A1D47]"
            />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-[#0B235B] dark:text-white leading-tight truncate">
              {siteSettings.websiteName || 'Scheme 2U'}
            </h2>
            <p className="text-xs font-semibold text-amber-700 dark:text-yellow-400 mt-0.5">
              {isHindi ? 'संपादकीय टीम · @Scheme2U' : 'Editorial Team · @Scheme2U'}
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
          {isHindi
            ? 'बिहार और भारत की सरकारी नौकरी, छात्रवृत्ति, योजना, एडमिट कार्ड, रिजल्ट और ऑनलाइन सेवाओं की आधिकारिक स्रोत आधारित सरल जानकारी।'
            : 'Source-checked updates on Bihar & India Government Jobs, Scholarships, Schemes, Admit Cards, Results & Online Services.'}
        </p>
        <a
          href={`mailto:${contactEmail}`}
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B235B] dark:text-sky-400 hover:underline break-all"
        >
          <Mail className="w-3.5 h-3.5 shrink-0" />
          <span>{contactEmail}</span>
        </a>
      </section>

      {/* 2. Social Channels (YouTube, Instagram, Telegram + WhatsApp) */}
      <section className={cardCls}>
        <h2 className={headingCls}>
          <Sparkles className="w-4 h-4 text-amber-600 dark:text-yellow-400" />
          <span>{isHindi ? 'ताज़ा अपडेट्स के लिए जुड़ें' : 'Follow Scheme 2U'}</span>
        </h2>
        <div className="space-y-2.5">
          <a
            href={youtubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[44px] flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#CC0000] hover:bg-[#B30000] text-white text-xs font-bold transition-colors"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Youtube className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {isHindi ? 'YouTube सब्सक्राइब करें' : 'Subscribe on YouTube'}
              </span>
            </span>
            <ExternalLink className="w-3.5 h-3.5 opacity-90 shrink-0" />
          </a>

          <a
            href={instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[44px] flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#833AB4] via-[#C13584] to-[#E1306C] hover:opacity-95 text-white text-xs font-bold transition-opacity"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Instagram className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {isHindi ? 'Instagram पर फॉलो करें' : 'Follow on Instagram'}
              </span>
            </span>
            <ExternalLink className="w-3.5 h-3.5 opacity-90 shrink-0" />
          </a>

          <a
            href={telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[44px] flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#0088CC] hover:bg-[#0077B3] text-white text-xs font-bold transition-colors"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Send className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {isHindi ? 'Telegram चैनल जॉइन करें' : 'Join Telegram Channel'}
              </span>
            </span>
            <ExternalLink className="w-3.5 h-3.5 opacity-90 shrink-0" />
          </a>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[42px] flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold transition-colors"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {isHindi ? 'WhatsApp चैनल' : 'WhatsApp Channel'}
              </span>
            </span>
            <ExternalLink className="w-3.5 h-3.5 opacity-90 shrink-0" />
          </a>
        </div>
      </section>

      {/* 3. Official Quick Links for Current Post */}
      {hasPostOfficialLinks && (
        <section className={cardCls}>
          <h2 className={headingCls}>
            <Globe className="w-4 h-4 text-[#0B235B] dark:text-sky-400" />
            <span>{isHindi ? 'आधिकारिक त्वरित लिंक' : 'Official Quick Links'}</span>
          </h2>
          <div className="space-y-2 text-xs font-bold">
            {isSafeHttpUrl(currentPost.officialApplicationUrl) && (
              <a
                href={currentPost.officialApplicationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[42px] flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#0B235B] hover:bg-[#071535] text-white transition-colors"
              >
                <span>{isHindi ? 'ऑनलाइन आवेदन / लॉगिन' : 'Apply Online / Login'}</span>
                <ExternalLink className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
              </a>
            )}
            {isSafeHttpUrl(currentPost.officialPdfUrl) && (
              <div className="flex gap-2">
                <a
                  href={currentPost.officialPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 min-h-[40px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/50 transition-colors"
                >
                  <FileDown className="w-3.5 h-3.5 shrink-0" />
                  <span>{isHindi ? 'PDF डाउनलोड' : 'PDF Notice'}</span>
                </a>
                {onOpenPdfPreview && (
                  <button
                    type="button"
                    onClick={onOpenPdfPreview}
                    className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    {isHindi ? 'प्रीव्यू' : 'Preview'}
                  </button>
                )}
              </div>
            )}
            {isSafeHttpUrl(currentPost.officialWebsiteUrl) && (
              <a
                href={currentPost.officialWebsiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[40px] flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              >
                <span>{isHindi ? 'आधिकारिक वेबसाइट' : 'Official Website'}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-500" />
              </a>
            )}
            {isSafeHttpUrl(currentPost.officialSourceUrl) &&
              currentPost.officialSourceUrl !== currentPost.officialWebsiteUrl && (
                <a
                  href={currentPost.officialSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[40px] flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:text-[#0B235B] dark:hover:text-yellow-300 transition-colors"
                >
                  <span className="truncate">
                    {currentPost.officialSourceName || (isHindi ? 'सत्यापित स्रोत' : 'Verified Source')}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                </a>
              )}
          </div>
        </section>
      )}

      {/* 4. Latest Updates */}
      {latestUpdates.length > 0 && (
        <section className={cardCls}>
          <h2 className={headingCls}>
            <Clock className="w-4 h-4 text-[#0B235B] dark:text-sky-400" />
            <span>{isHindi ? 'ताज़ा अपडेट्स' : 'Latest Updates'}</span>
          </h2>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {latestUpdates.map((item) => {
              const title = isHindi ? item.titleHi || item.titleEn : item.titleEn || item.titleHi;
              const displayDate =
                formatFirestoreDate(item.publishedAt) ||
                formatFirestoreDate(item.updatedAt) ||
                '';
              return (
                <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => onNavigatePost(item.slug)}
                    className="w-full flex items-start gap-3 text-left group cursor-pointer"
                  >
                    <SidebarPostThumbnail
                      src={item.featuredImageUrl}
                      alt={item.imageAltText || title}
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#0B235B] dark:group-hover:text-yellow-300 line-clamp-2 leading-snug">
                        {title}
                      </p>
                      {displayDate && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {displayDate}
                        </p>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* 5. Important / Featured Verified Updates (zero fake view counts) */}
      {importantUpdates.length > 0 && (
        <section className={cardCls}>
          <h2 className={headingCls}>
            <BookmarkCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{isHindi ? 'महत्वपूर्ण सत्यापित अपडेट्स' : 'Key Verified Updates'}</span>
          </h2>
          <ul className="space-y-2.5">
            {importantUpdates.map((item, idx) => {
              const title = isHindi ? item.titleHi || item.titleEn : item.titleEn || item.titleHi;
              const cat = getCategoryById(item.category);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onNavigatePost(item.slug)}
                    className="w-full flex items-start gap-2.5 text-left group cursor-pointer"
                  >
                    <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 text-[#0B235B] dark:text-yellow-300 text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-[13px] font-semibold text-slate-800 dark:text-slate-200 group-hover:text-[#0B235B] dark:group-hover:text-yellow-300 line-clamp-2 leading-snug">
                        {title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {isHindi ? cat?.labelHi || item.category : cat?.labelEn || item.category}
                        {item.applicationLastDate ? ` · ${isHindi ? 'अंतिम तिथि:' : 'Last:'} ${item.applicationLastDate}` : ''}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* 6. Related Posts (compact sidebar jump links when genuine matches exist) */}
      {relatedPosts.length > 0 && (
        <section className={cardCls}>
          <h2 className={headingCls}>
            <ChevronRight className="w-4 h-4 text-[#0B235B] dark:text-sky-400" />
            <span>{isHindi ? 'इस विषय से संबंधित' : 'Related Updates'}</span>
          </h2>
          <ul className="space-y-2">
            {relatedPosts.slice(0, 4).map((item) => {
              const title = isHindi ? item.titleHi || item.titleEn : item.titleEn || item.titleHi;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onNavigatePost(item.slug)}
                    className="w-full text-left text-xs sm:text-[13px] font-semibold text-slate-700 dark:text-slate-300 hover:text-[#0B235B] dark:hover:text-yellow-300 flex items-start gap-1.5 leading-snug cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
                    <span className="line-clamp-2">{title}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* 7. Important Categories */}
      <section className={cardCls}>
        <h2 className={headingCls}>
          <FolderOpen className="w-4 h-4 text-[#0B235B] dark:text-sky-400" />
          <span>{isHindi ? 'महत्वपूर्ण श्रेणियाँ' : 'Important Categories'}</span>
        </h2>
        <div className="flex flex-wrap gap-2">
          {sidebarCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onNavigateCategory(cat.id)}
              className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-[#0B235B] dark:hover:border-yellow-400 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#0B235B] dark:hover:text-yellow-300 transition-colors cursor-pointer"
            >
              {isHindi ? cat.labelHi : cat.labelEn}
            </button>
          ))}
        </div>
      </section>

      {/* 8. Future Advertisement Slot (AdSense-ready; stays collapsed when no ad script is active) */}
      <div
        id="scheme2u-sidebar-ad-slot"
        data-ad-slot="sidebar"
        aria-hidden="true"
        className="empty:hidden"
      />
    </aside>
  );
};
