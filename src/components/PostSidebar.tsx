import React, { useMemo, useState } from 'react';
import {
  Youtube,
  Instagram,
  Send,
  MessageCircle,
  ExternalLink,
  Clock,
  FolderOpen,
  Mail,
  ChevronRight,
  BookmarkCheck,
  Briefcase,
  GraduationCap,
  Trophy,
  CheckSquare,
  Star,
  FileText,
  Landmark,
  BookOpen,
  School,
  ShieldCheck,
  Monitor,
  Sprout,
  Home,
  Info,
  Phone,
  Lock,
  AlertCircle,
  Link2
} from 'lucide-react';
import { CmsPost, SiteSettings, formatFirestoreDate, isSafeHttpUrl } from '../types/cms';
import { CategoryType } from '../types';
import { CATEGORIES, getCategoryById } from '../data/categories';
import { TOPIC_PAGES, getTopicPage } from '../data/topicPages';
import { SOCIAL_LINKS } from '../data/social';
import { parseValidDateMs } from '../utils/postDisplay';

const PODCAST_PHOTO_PRIMARY_SRC = '/images/scheme2u-founder.png';
const PODCAST_PHOTO_FALLBACK_SRC = '/assets/aistudio/file_000000006908821183350f9a9c065704_734b3b7f.png';

// Key top-level real topic pages not duplicated by CATEGORIES (normalized)
const EXTRA_REAL_TOPIC_IDS: string[] = [
  'bihar-jobs',
  'central-jobs',
  'bihar-yojana',
  'agriculture'
];

const CATEGORY_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  jobs: Briefcase,
  'latest-jobs': Briefcase,
  'bihar-jobs': Briefcase,
  'central-jobs': ShieldCheck,
  'admit-card': GraduationCap,
  results: Trophy,
  'answer-key': CheckSquare,
  scholarships: Star,
  schemes: FileText,
  'bihar-yojana': Landmark,
  bihar: Landmark,
  education: BookOpen,
  university: School,
  central: ShieldCheck,
  services: Monitor,
  admission: GraduationCap,
  agriculture: Sprout
};

const USEFUL_SITE_LINKS: {
  id: 'home' | 'about-us' | 'contact-us' | 'privacy-policy' | 'disclaimer';
  href: string;
  labelEn: string;
  labelHi: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', href: '/', labelEn: 'Home', labelHi: 'होम (Home)', icon: Home },
  { id: 'about-us', href: '/page/about-us', labelEn: 'About Us', labelHi: 'हमारे बारे में (About)', icon: Info },
  { id: 'contact-us', href: '/page/contact-us', labelEn: 'Contact Us', labelHi: 'संपर्क करें (Contact)', icon: Phone },
  { id: 'privacy-policy', href: '/page/privacy-policy', labelEn: 'Privacy Policy', labelHi: 'गोपनीयता नीति (Privacy)', icon: Lock },
  { id: 'disclaimer', href: '/page/disclaimer', labelEn: 'Disclaimer', labelHi: 'अस्वीकरण (Disclaimer)', icon: AlertCircle }
];

interface PostSidebarProps {
  currentPost: CmsPost;
  allPublishedPosts: CmsPost[];
  relatedPosts: CmsPost[];
  isHindi: boolean;
  siteSettings: SiteSettings;
  onNavigatePost: (slug: string) => void;
  onNavigateCategory: (category: CategoryType) => void;
  onNavigateHome?: () => void;
  onNavigatePolicy?: (slug: string) => void;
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
  onNavigateHome,
  onNavigatePolicy
}) => {
  const [avatarSrc, setAvatarSrc] = useState(PODCAST_PHOTO_PRIMARY_SRC);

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

  // Verified, published posts excluding current post and incomplete rows
  const otherVerifiedPosts = useMemo(
    () =>
      allPublishedPosts.filter(
        (p) =>
          p.id !== currentPost.id &&
          p.slug !== currentPost.slug &&
          Boolean(p.slug?.trim()) &&
          Boolean((p.titleHi || p.titleEn)?.trim()) &&
          p.publicationStatus === 'published' &&
          p.verificationStatus === 'verified'
      ),
    [allPublishedPosts, currentPost.id, currentPost.slug]
  );

  // Latest Updates (strictly chronological, up to 5 real published/verified posts, deduplicated by slug)
  const latestUpdates = useMemo(() => {
    const toMs = (p: CmsPost) => {
      const raw =
        formatFirestoreDate(p.publishedAt) ||
        formatFirestoreDate(p.updatedAt) ||
        formatFirestoreDate(p.createdAt);
      return parseValidDateMs(raw) ?? 0;
    };
    const seen = new Set<string>();
    return [...otherVerifiedPosts]
      .sort((a, b) => toMs(b) - toMs(a))
      .filter((p) => {
        const slug = p.slug.trim();
        if (seen.has(slug)) return false;
        seen.add(slug);
        return true;
      })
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
      .slice(0, 3);
  }, [otherVerifiedPosts, latestUpdates]);

  // Strictly valid, verified, published related posts excluding current post (up to 5, deduplicated by slug)
  const validRelatedPosts = useMemo(() => {
    const seen = new Set<string>();
    const isValid = (item: CmsPost) => {
      const slug = item.slug?.trim();
      if (!slug) return false;
      if (item.id === currentPost.id || slug === currentPost.slug) return false;
      if (!((item.titleHi || item.titleEn)?.trim())) return false;
      if (item.publicationStatus !== 'published' || item.verificationStatus !== 'verified') {
        return false;
      }
      return true;
    };

    const result: CmsPost[] = [];
    for (const item of relatedPosts) {
      if (!isValid(item)) continue;
      const slug = item.slug.trim();
      if (seen.has(slug)) continue;
      seen.add(slug);
      result.push(item);
      if (result.length >= 5) return result;
    }

    // Supplement strictly from real matching category/state posts if fewer than 5 provided
    const extraMatches = otherVerifiedPosts
      .filter((item) => !seen.has(item.slug.trim()))
      .filter(
        (item) =>
          item.category === currentPost.category ||
          (currentPost.stateScope && item.stateScope === currentPost.stateScope)
      )
      .sort((a, b) => (a.category === currentPost.category ? -1 : b.category === currentPost.category ? 1 : 0));

    for (const item of extraMatches) {
      const slug = item.slug.trim();
      if (seen.has(slug)) continue;
      seen.add(slug);
      result.push(item);
      if (result.length >= 5) break;
    }
    return result;
  }, [relatedPosts, otherVerifiedPosts, currentPost.id, currentPost.slug, currentPost.category, currentPost.stateScope]);

  // Dynamically combine all real CATEGORIES + key top-level TOPIC_PAGES (zero duplicates, zero invented categories)
  const sidebarCategories = useMemo(() => {
    const seenIds = new Set<string>();
    const list: { id: CategoryType; labelEn: string; labelHi: string }[] = [];

    const addEntry = (id: string, labelEn: string, labelHi: string) => {
      if (seenIds.has(id)) return;
      seenIds.add(id);
      list.push({ id: id as CategoryType, labelEn, labelHi });
    };

    // Real DB categories from src/data/categories.ts
    for (const cat of CATEGORIES) {
      const shortHi = cat.labelHi.replace(/\s*\([^)]*\)\s*/g, '').trim();
      addEntry(cat.id, cat.labelEn, shortHi || cat.labelHi);
    }

    // Key top-level real topic pages from src/data/topicPages.ts
    for (const topicId of EXTRA_REAL_TOPIC_IDS) {
      const topic = TOPIC_PAGES[topicId];
      if (!topic) continue;
      addEntry(topic.id, topic.shortEn, topic.shortHi);
    }

    return list;
  }, []);

  const cardCls =
    'bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5 shadow-[0_1px_2px_rgba(11,35,91,0.04)]';
  const headingCls =
    'text-[13px] sm:text-sm font-extrabold text-[#0B235B] dark:text-yellow-300 flex items-center gap-2 pb-2 mb-2.5 border-b border-slate-100 dark:border-slate-800';

  return (
    <aside
      aria-label={isHindi ? 'साइडबार जानकारी' : 'Article sidebar'}
      className="w-full space-y-3.5 lg:sticky lg:top-20 self-start no-print min-w-0 overflow-hidden"
    >
      {/* 1. Compact Author / Brand Profile using the original 5:6 podcast photo (ZERO crop/distortion) */}
      <section className={cardCls}>
        <div className="flex items-start gap-3">
          <div className="w-[82px] sm:w-[88px] aspect-[5/6] rounded-xl p-0.5 bg-gradient-to-br from-yellow-400 to-[#0B235B] shrink-0 overflow-hidden shadow-xs">
            <img
              src={avatarSrc}
              width={1200}
              height={1440}
              alt="Scheme 2U Founder Podcast Photo"
              onError={() => {
                if (avatarSrc !== PODCAST_PHOTO_FALLBACK_SRC) {
                  setAvatarSrc(PODCAST_PHOTO_FALLBACK_SRC);
                }
              }}
              referrerPolicy="no-referrer"
              loading="lazy"
              className="w-full h-full rounded-[10px] object-contain bg-[#0A1D47] block"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="text-sm sm:text-[15px] font-extrabold text-[#0B235B] dark:text-white leading-tight truncate">
              {siteSettings.websiteName || 'Scheme 2U'}
            </h2>
            <p className="text-[11px] font-semibold text-amber-700 dark:text-yellow-400">
              {isHindi ? 'संपादकीय टीम · @Scheme2U' : 'Editorial Team · @Scheme2U'}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
              {isHindi
                ? 'सरकारी नौकरी, योजना, छात्रवृत्ति, रिजल्ट और ऑनलाइन सेवाओं की सरल व सत्यापित जानकारी।'
                : 'Verified updates on Govt Jobs, Schemes, Scholarships, Results & Online Services.'}
            </p>
            <a
              href={`mailto:${contactEmail}`}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B235B] dark:text-sky-400 hover:underline break-all pt-0.5"
            >
              <Mail className="w-3 h-3 shrink-0" />
              <span>{contactEmail}</span>
            </a>
          </div>
        </div>

        {/* Compact Social Buttons right inside the profile card */}
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <a
            href={youtubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[40px] flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#CC0000] hover:bg-[#B30000] text-white text-xs font-bold transition-colors"
          >
            <Youtube className="w-4 h-4 shrink-0" />
            <span className="truncate">
              {isHindi ? 'YouTube सब्सक्राइब करें' : 'Subscribe on YouTube'}
            </span>
            <ExternalLink className="w-3.5 h-3.5 opacity-90 shrink-0" />
          </a>

          <div className="grid grid-cols-2 gap-2">
            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-[#0088CC] hover:bg-[#0077B3] text-white text-xs font-bold transition-colors"
            >
              <Send className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Telegram</span>
            </a>

            <a
              href={instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-gradient-to-r from-[#833AB4] via-[#C13584] to-[#E1306C] hover:opacity-95 text-white text-xs font-bold transition-opacity"
            >
              <Instagram className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Instagram</span>
            </a>
          </div>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[38px] flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {isHindi ? 'WhatsApp चैनल जॉइन करें' : 'Join WhatsApp Channel'}
            </span>
            <ExternalLink className="w-3 h-3 opacity-90 shrink-0" />
          </a>
        </div>
      </section>

      {/* Direct Apply / Login / Official Quick Links intentionally omitted from Sidebar — shown inside main article after full guide & steps */}

      {/* 3. Latest Updates */}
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
                  <a
                    href={`/post/${encodeURIComponent(item.slug)}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigatePost(item.slug);
                    }}
                    className="w-full flex items-start gap-3 text-left group"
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
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* 4. Important / Featured Verified Updates (zero fake view counts) */}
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
              const topic = cat ? undefined : getTopicPage(item.category);
              const catLabel = isHindi
                ? cat?.labelHi || topic?.shortHi || item.category
                : cat?.labelEn || topic?.shortEn || item.category;
              return (
                <li key={item.id}>
                  <a
                    href={`/post/${encodeURIComponent(item.slug)}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigatePost(item.slug);
                    }}
                    className="w-full flex items-start gap-2.5 text-left group"
                  >
                    <span className="w-6 h-6 rounded-lg bg-[#0B235B]/5 dark:bg-slate-800 text-[#0B235B] dark:text-yellow-300 text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-[13px] font-semibold text-slate-800 dark:text-slate-200 group-hover:text-[#0B235B] dark:group-hover:text-yellow-300 line-clamp-2 leading-snug">
                        {title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {catLabel}
                        {item.applicationLastDate ? ` · ${isHindi ? 'अंतिम तिथि:' : 'Last:'} ${item.applicationLastDate}` : ''}
                      </p>
                    </div>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* 5. Related Posts */}
      {validRelatedPosts.length > 0 && (
        <section className={cardCls} data-sidebar-section="related-posts">
          <h2 className={headingCls}>
            <ChevronRight className="w-4 h-4 text-[#0B235B] dark:text-sky-400" />
            <span>{isHindi ? 'इस विषय से संबंधित' : 'Related Updates'}</span>
          </h2>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {validRelatedPosts.map((item) => {
              const title = isHindi ? item.titleHi || item.titleEn : item.titleEn || item.titleHi;
              const cat = getCategoryById(item.category);
              const topic = cat ? undefined : getTopicPage(item.category);
              const catLabel = isHindi
                ? cat?.labelHi || topic?.shortHi || item.category
                : cat?.labelEn || topic?.shortEn || item.category;
              const displayDate =
                formatFirestoreDate(item.publishedAt) ||
                formatFirestoreDate(item.updatedAt) ||
                '';
              return (
                <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                  <a
                    href={`/post/${encodeURIComponent(item.slug)}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigatePost(item.slug);
                    }}
                    className="w-full flex items-start gap-3 text-left group"
                  >
                    <SidebarPostThumbnail
                      src={item.featuredImageUrl}
                      alt={item.imageAltText || title}
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs sm:text-[13px] font-semibold text-slate-800 dark:text-slate-200 group-hover:text-[#0B235B] dark:group-hover:text-yellow-300 line-clamp-2 leading-snug">
                        {title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {catLabel}
                        {displayDate ? ` · ${displayDate}` : ''}
                      </p>
                    </div>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* 6. All Website Categories (dynamically sourced, deduplicated, with crisp icons) */}
      {sidebarCategories.length > 0 && (
        <section className={cardCls} data-sidebar-section="important-categories">
          <h2 className={headingCls}>
            <FolderOpen className="w-4 h-4 text-[#0B235B] dark:text-yellow-300 shrink-0" />
            <span>{isHindi ? 'सभी वेबसाइट श्रेणियाँ' : 'All Website Categories'}</span>
          </h2>
          <div className="grid grid-cols-2 gap-1.5">
            {sidebarCategories.map((cat) => {
              const Icon = CATEGORY_ICON_MAP[cat.id] || FolderOpen;
              return (
                <a
                  key={cat.id}
                  href={`/category/${encodeURIComponent(cat.id)}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigateCategory(cat.id);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-50/80 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 hover:bg-[#0B235B] hover:border-[#0B235B] dark:hover:border-yellow-400 text-[11.5px] font-semibold text-slate-800 dark:text-slate-200 hover:text-white dark:hover:text-yellow-300 transition-colors min-w-0 group"
                >
                  <Icon className="w-3.5 h-3.5 text-[#0B235B] group-hover:text-[#FACC15] dark:text-yellow-300 shrink-0" />
                  <span className="truncate">{isHindi ? cat.labelHi : cat.labelEn}</span>
                </a>
              );
            })}
          </div>
        </section>
      )}

      {/* 7. Useful Website Links (real existing pages) */}
      <section className={cardCls} data-sidebar-section="useful-links">
        <h2 className={headingCls}>
          <Link2 className="w-4 h-4 text-[#0B235B] dark:text-yellow-300 shrink-0" />
          <span>{isHindi ? 'उपयोगी वेबसाइट लिंक' : 'Useful Website Links'}</span>
        </h2>
        <nav aria-label={isHindi ? 'उपयोगी वेबसाइट लिंक' : 'Useful website links'}>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {USEFUL_SITE_LINKS.map((link) => {
              const Icon = link.icon;
              return (
                <li key={link.id}>
                  <a
                    href={link.href}
                    onClick={(e) => {
                      if (link.id === 'home' && onNavigateHome) {
                        e.preventDefault();
                        onNavigateHome();
                      } else if (link.id !== 'home' && onNavigatePolicy) {
                        e.preventDefault();
                        onNavigatePolicy(link.id);
                      }
                    }}
                    className="flex items-center justify-between gap-2 py-2 px-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#0B235B]/5 hover:text-[#0B235B] dark:hover:text-yellow-300 transition-colors group"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon className="w-3.5 h-3.5 text-[#0B235B]/80 dark:text-yellow-300 shrink-0" />
                      <span className="truncate">{isHindi ? link.labelHi : link.labelEn}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0B235B] shrink-0" />
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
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
