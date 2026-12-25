import React, { useState } from 'react';
import {
  ChevronRight,
  ChevronLeft,
  ArrowRight,
  Calendar,
  Clock,
  Youtube,
  Send,
  MessageCircle,
  ExternalLink,
  ShieldCheck,
  CreditCard,
  Vote,
  CheckSquare,
  Sparkles,
  Loader2,
  AlertCircle
} from 'lucide-react';
import {
  SarkariJobIcon,
  LatestJobIcon,
  AdmitCardIcon,
  ResultIcon,
  YojanaIcon,
  EducationIcon,
  BiharIcon,
  ScholarshipIcon,
  OnlineSevaIcon,
  AadhaarIcon,
  RationCardIcon,
  AyushmanBharatIcon,
  EShramIcon,
  RtpsIcon
} from './PortalIcons';
import { useApp } from '../context/AppContext';
import { CategoryType, PostItem } from '../types';
import { SOCIAL_LINKS } from '../data/social';
import { isSafeHttpUrl } from '../types/cms';
import { getCategoryById } from '../data/categories';
import { getPostDateInfo, parseValidDateMs } from '../utils/postDisplay';

const PAGE_SIZE = 6;
const MAX_PAGES = 3;

interface CardProps {
  post: PostItem;
  isHindi: boolean;
  onOpen: (slug: string) => void;
}

const PortalPostCard: React.FC<CardProps> = ({ post, isHindi, onOpen }) => {
  const cat = getCategoryById(post.category);
  const title = (isHindi ? post.titleHi : post.titleEn) || post.titleEn || post.titleHi;
  const summary = (isHindi ? post.shortSummaryHi : post.shortSummaryEn) || post.shortSummaryEn || post.shortSummaryHi || '';
  const lastDate = post.importantDates?.applicationLastDate?.trim() || '';
  const dateInfo = getPostDateInfo({
    publishedDate: post.postedDate,
    updatedDate: post.lastUpdated
  });
  const fallbackVerifiedDate =
    !dateInfo.hasPublishedDate && !dateInfo.hasDistinctUpdatedDate ? post.lastVerifiedDate?.trim() || '' : '';

  const badgeEl =
    dateInfo.badge === 'NEW' ? (
      <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-extrabold tracking-wide uppercase shrink-0">
        {isHindi ? 'नया' : 'NEW'}
      </span>
    ) : dateInfo.badge === 'UPDATED' ? (
      <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[10px] font-extrabold tracking-wide uppercase shrink-0">
        {isHindi ? 'अपडेटेड' : 'UPDATED'}
      </span>
    ) : null;

  return (
    <article
      onClick={() => onOpen(post.slug)}
      className="group w-full min-w-0 h-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-700 dark:hover:border-yellow-400 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 transition-all hover:shadow-md cursor-pointer"
    >
      <div className="space-y-2.5 min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold min-w-0">
          <span className="px-2.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950 text-blue-800 dark:text-blue-300 border border-blue-100 dark:border-blue-900/60 break-words">
            {cat ? (isHindi ? cat.labelHi.split(' (')[0] : cat.labelEn) : post.category}
          </span>
          {badgeEl}
          {post.stateScope && (
            <span className="text-slate-500 dark:text-slate-400 font-semibold">
              {post.stateScope}
            </span>
          )}
        </div>

        <h3 className="text-[15.5px] sm:text-[17px] font-extrabold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-yellow-300 leading-snug line-clamp-2 break-words transition-colors">
          {title}
        </h3>

        {summary && (
          <p className="text-xs sm:text-[13.5px] text-slate-600 dark:text-slate-400 line-clamp-2 sm:line-clamp-3 leading-relaxed break-words">
            {summary}
          </p>
        )}

        {(dateInfo.hasPublishedDate || dateInfo.hasDistinctUpdatedDate || fallbackVerifiedDate) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 font-medium tabular-nums pt-0.5">
            {dateInfo.hasPublishedDate && (
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3 shrink-0" />
                <span>
                  {isHindi ? 'प्रकाशन: ' : 'Published: '}
                  {dateInfo.publishedDate}
                </span>
              </span>
            )}
            {dateInfo.hasDistinctUpdatedDate && (
              <span className="text-slate-600 dark:text-slate-300">
                {isHindi ? 'अपडेट: ' : 'Updated: '}
                {dateInfo.updatedDate}
              </span>
            )}
            {fallbackVerifiedDate && (
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3 shrink-0" />
                <span>
                  {isHindi ? 'सत्यापित: ' : 'Verified: '}
                  {fallbackVerifiedDate}
                </span>
              </span>
            )}
          </div>
        )}
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs min-w-0">
        {lastDate ? (
          <span className="inline-flex items-center gap-1.5 text-red-600 dark:text-red-400 font-bold tabular-nums min-w-0 truncate">
            <Calendar className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {isHindi ? 'अंतिम तिथि: ' : 'Last Date: '}
              {lastDate}
            </span>
          </span>
        ) : (
          <span className="text-slate-500 dark:text-slate-400 font-medium min-w-0 truncate">
            {isHindi ? post.organizationHi || post.organizationEn : post.organizationEn || post.organizationHi}
          </span>
        )}
        <span className="inline-flex items-center gap-1 font-extrabold text-[#0B235B] dark:text-yellow-400 whitespace-nowrap shrink-0 group-hover:translate-x-0.5 transition-transform">
          <span>{isHindi ? 'पूरी जानकारी' : 'Read More'}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </article>
  );
};

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  onViewAll: () => void;
  viewAllLabel?: string;
}

const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  icon: Icon,
  onViewAll,
  viewAllLabel = 'View All'
}) => (
  <div className="flex items-start sm:items-end justify-between gap-3 sm:gap-4 border-b border-slate-200 dark:border-slate-800 pb-3 mb-5">
    <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
      <div className="w-9 h-9 rounded-xl bg-[#0B235B] dark:bg-blue-700 text-yellow-300 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
        <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="text-[17px] sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-snug break-words">
          {title}
        </h2>
        {subtitle && (
          <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5 break-words">
            {subtitle}
          </p>
        )}
      </div>
    </div>
    <button
      type="button"
      onClick={onViewAll}
      className="inline-flex items-center gap-0.5 sm:gap-1 text-xs font-bold text-blue-700 dark:text-yellow-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer pt-1 sm:pt-0 sm:pb-0.5"
    >
      <span>{viewAllLabel}</span>
      <ChevronRight className="w-4 h-4" />
    </button>
  </div>
);

export const HomeSections: React.FC = () => {
  const {
    language,
    posts,
    isLoadingPosts,
    postsLoadError,
    navigateToCategory,
    navigateToPost,
    navigateToAdmin,
    siteSettings
  } = useApp();
  const isHindi = language === 'hi';

  const [currentPage, setCurrentPage] = useState(1);
  const [ytThumbSrc, setYtThumbSrc] = useState('/images/scheme2u-founder.png');

  const youtubeUrl = isSafeHttpUrl(siteSettings.youtubeUrl) ? siteSettings.youtubeUrl : SOCIAL_LINKS.youtube.url;
  const telegramUrl = isSafeHttpUrl(siteSettings.telegramUrl) ? siteSettings.telegramUrl : SOCIAL_LINKS.telegram.url;
  const whatsappUrl = isSafeHttpUrl(siteSettings.whatsappUrl) ? siteSettings.whatsappUrl : SOCIAL_LINKS.whatsapp.url;

  const sortLatest = (list: PostItem[]) =>
    [...list].sort((a, b) => {
      const aMs = parseValidDateMs(a.lastUpdated) ?? parseValidDateMs(a.postedDate) ?? 0;
      const bMs = parseValidDateMs(b.lastUpdated) ?? parseValidDateMs(b.postedDate) ?? 0;
      if (bMs !== aMs) return bMs - aMs;
      return (b.lastUpdated || b.postedDate || '').localeCompare(a.lastUpdated || a.postedDate || '');
    });

  // Deduplicate by id across paginated listings
  const uniqueSortedPosts = Array.from(
    new Map(sortLatest(posts).map((p) => [p.id, p])).values()
  );

  // Strict max 3-page pagination
  const cappedPosts = uniqueSortedPosts.slice(0, PAGE_SIZE * MAX_PAGES);
  const totalPages = Math.min(MAX_PAGES, Math.max(1, Math.ceil(cappedPosts.length / PAGE_SIZE)));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedLatest = cappedPosts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // Strict homepage deduplication: never repeat the same post across multiple homepage sections.
  // All posts remain available in Latest Updates pagination, Category pages, and Search.
  const usedIds = new Set<string>(paginatedLatest.map((p) => p.id));
  const takeUnique = (predicate: (p: PostItem) => boolean, limit = 4): PostItem[] => {
    const picked: PostItem[] = [];
    for (const p of uniqueSortedPosts) {
      if (usedIds.has(p.id)) continue;
      if (predicate(p)) {
        picked.push(p);
        usedIds.add(p.id);
        if (picked.length >= limit) break;
      }
    }
    return picked;
  };

  // Category slices (no repeated posts; empty sections hide gracefully)
  const latestJobs = takeUnique((p) => ['jobs', 'latest-jobs', 'bihar-jobs', 'central-jobs'].includes(p.category));
  const biharSpecial = takeUnique((p) => p.stateScope === 'Bihar');
  const centralUpdates = takeUnique((p) => p.stateScope === 'Central' || p.stateScope === 'All India');
  const schemes = takeUnique((p) => ['schemes', 'bihar-yojana', 'farmer-schemes'].includes(p.category));
  const scholarships = takeUnique((p) => ['scholarships', 'pms-scholarship', 'nsp-scholarship', 'kanya-utthan'].includes(p.category));
  const admitCards = takeUnique((p) => p.category === 'admit-card');
  const resultsAndKeys = takeUnique((p) => ['results', 'answer-key'].includes(p.category));
  const educationUpdates = takeUnique((p) => ['education', 'university', 'bihar-board', 'lnmu', 'deled', 'admission'].includes(p.category));

  const quickCategories: {
    id: CategoryType;
    labelHi: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'latest-jobs', labelHi: 'सरकारी नौकरी', labelEn: 'Govt Jobs', icon: SarkariJobIcon },
    { id: 'admit-card', labelHi: 'एडमिट कार्ड', labelEn: 'Admit Card', icon: AdmitCardIcon },
    { id: 'results', labelHi: 'रिजल्ट', labelEn: 'Results', icon: ResultIcon },
    { id: 'answer-key', labelHi: 'उत्तर कुंजी', labelEn: 'Answer Key', icon: CheckSquare },
    { id: 'schemes', labelHi: 'सरकारी योजनाएं', labelEn: 'Govt Schemes', icon: YojanaIcon },
    { id: 'scholarships', labelHi: 'छात्रवृत्ति', labelEn: 'Scholarships', icon: ScholarshipIcon },
    { id: 'education', labelHi: 'शिक्षा अपडेट', labelEn: 'Education', icon: EducationIcon },
    { id: 'services', labelHi: 'ऑनलाइन सेवाएं', labelEn: 'Online Services', icon: OnlineSevaIcon }
  ];

  const onlineServices: {
    id: CategoryType;
    title: string;
    titleHi: string;
    portal: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'aadhaar', title: 'Aadhaar Card', titleHi: 'आधार कार्ड सेवा', portal: 'myaadhaar.uidai.gov.in', icon: AadhaarIcon },
    { id: 'pan-card', title: 'PAN Card', titleHi: 'पैन कार्ड / e-PAN', portal: 'incometax.gov.in', icon: CreditCard },
    { id: 'voter-id', title: 'Voter ID', titleHi: 'वोटर कार्ड / e-EPIC', portal: 'voters.eci.gov.in', icon: Vote },
    { id: 'ration-card', title: 'Ration Card', titleHi: 'बिहार राशन कार्ड', portal: 'epds.bihar.gov.in', icon: RationCardIcon },
    { id: 'ayushman-bharat', title: 'Ayushman Bharat', titleHi: 'आयुष्मान कार्ड', portal: 'beneficiary.nha.gov.in', icon: AyushmanBharatIcon },
    { id: 'rtps', title: 'RTPS Bihar', titleHi: 'जाति / आय / निवास', portal: 'serviceonline.bihar.gov.in', icon: RtpsIcon },
    { id: 'e-shram', title: 'E-Shram Card', titleHi: 'ई-श्रम कार्ड सेवा', portal: 'eshram.gov.in', icon: EShramIcon }
  ];

  const renderSection = (
    title: string,
    subtitle: string,
    icon: React.ComponentType<{ className?: string }>,
    categoryId: CategoryType,
    items: PostItem[]
  ) => {
    if (items.length === 0) return null;
    const gridCls = items.length === 1 ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 md:grid-cols-2 gap-4';
    return (
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-7 border-t border-slate-200/70 dark:border-slate-800/70">
        <SectionHeader
          title={title}
          subtitle={subtitle}
          icon={icon}
          onViewAll={() => navigateToCategory(categoryId)}
          viewAllLabel={isHindi ? 'सभी देखें' : 'View All'}
        />
        <div className={gridCls}>
          {items.map((post) => (
            <PortalPostCard key={post.id} post={post} isHindi={isHindi} onOpen={navigateToPost} />
          ))}
        </div>
      </section>
    );
  };

  return (
    <div className="w-full bg-slate-50 dark:bg-slate-950 overflow-x-clip">
      {/* Quick Access Category Cards */}
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-4 sm:pt-7 sm:pb-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 sm:gap-3">
          {quickCategories.map((cat) => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigateToCategory(cat.id)}
                className="group w-full min-w-0 h-full min-h-[100px] sm:min-h-[108px] flex flex-col items-center justify-center text-center px-2.5 py-3 sm:p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0B235B] dark:hover:border-yellow-400 hover:shadow-sm active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-700 dark:focus-visible:ring-yellow-400"
              >
                <div className="w-10 h-10 rounded-xl bg-[#0B235B] dark:bg-blue-700 text-yellow-300 group-hover:bg-blue-700 group-hover:text-white flex items-center justify-center mb-2 transition-colors shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-slate-900 dark:text-white leading-snug break-words">
                  {isHindi ? cat.labelHi : cat.labelEn}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section A: Latest Updates with Strict 3-Page Pagination */}
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="flex items-start sm:items-end justify-between gap-3 sm:gap-4 border-b border-slate-200 dark:border-slate-800 pb-3.5 mb-5">
          <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
            <div className="w-1.5 h-8 sm:h-9 rounded-full bg-[#0B235B] dark:bg-yellow-400 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <h2 className="text-[18px] sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-snug break-words">
                {isHindi ? 'ताज़ा अपडेट्स (Latest Updates)' : 'Latest Updates'}
              </h2>
              <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                {isHindi ? 'केवल आधिकारिक स्रोत से सत्यापित व प्रकाशित अपडेट्स' : 'Only officially verified & published updates'}
              </p>
            </div>
          </div>
          {cappedPosts.length > 0 && (
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 pt-1 sm:pt-0 tabular-nums">
              {isHindi ? `पेज ${safePage} / ${totalPages}` : `Page ${safePage} of ${totalPages}`}
            </span>
          )}
        </div>

        {isLoadingPosts ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-2">
            <Loader2 className="w-7 h-7 text-blue-700 animate-spin mx-auto" />
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              {isHindi ? 'ताज़ा सत्यापित अपडेट लोड हो रहे हैं...' : 'Loading verified updates...'}
            </p>
          </div>
        ) : postsLoadError ? (
          <div className="bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900 rounded-2xl p-8 text-center space-y-2">
            <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
            <p className="text-sm font-bold text-slate-900 dark:text-white">{postsLoadError}</p>
          </div>
        ) : paginatedLatest.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 sm:p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-yellow-400 flex items-center justify-center mx-auto">
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="space-y-1.5 max-w-lg mx-auto">
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                {isHindi ? 'सत्यापित अपडेट्स जल्द प्रकाशित होंगे' : 'Verified Updates Coming Shortly'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {isHindi
                  ? 'हम केवल आधिकारिक वेबसाइट (.gov.in / .nic.in) से सत्यापित सूचनाएं ही प्रकाशित करते हैं। ताज़ा अपडेट्स के लिए Telegram व WhatsApp चैनल से जुड़ें।'
                  : 'We publish only updates manually verified against official government sources (.gov.in / .nic.in). Join Telegram & WhatsApp for instant alerts.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isHindi ? 'Telegram जॉइन करें' : 'Join Telegram'}</span>
              </a>
              <button
                type="button"
                onClick={navigateToAdmin}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white text-xs font-bold cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-yellow-300" />
                <span>{isHindi ? 'एडमिन CMS में पोस्ट जोड़ें' : 'Publish in Admin CMS'}</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className={paginatedLatest.length === 1 ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 md:grid-cols-2 gap-4'}>
              {paginatedLatest.map((post) => (
                <PortalPostCard key={post.id} post={post} isHindi={isHindi} onOpen={navigateToPost} />
              ))}
            </div>

            {/* Max 3-Page Pagination Controls */}
            {totalPages > 1 && (
              <nav aria-label="Latest updates pagination" className="flex items-center justify-center gap-2 pt-7">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed hover:border-blue-600"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>{isHindi ? 'पिछला' : 'Previous'}</span>
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    aria-current={safePage === pageNum ? 'page' : undefined}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`w-9 h-9 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                      safePage === pageNum
                        ? 'bg-[#0B235B] text-yellow-300 shadow-sm'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-600'
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed hover:border-blue-600"
                >
                  <span>{isHindi ? 'अगला' : 'Next'}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </nav>
            )}
          </>
        )}
      </section>

      {/* Sections B–I (dynamic from Firestore; only rendered when verified posts exist) */}
      {renderSection(
        isHindi ? 'ताज़ा सरकारी नौकरियां' : 'Latest Government Jobs',
        isHindi ? 'बिहार एवं अखिल भारतीय सक्रिय भर्तियां' : 'Active Bihar & All-India recruitments',
        LatestJobIcon,
        'latest-jobs',
        latestJobs
      )}
      {renderSection(
        isHindi ? 'बिहार स्पेशल अपडेट्स' : 'Bihar Special Updates',
        isHindi ? 'बिहार राज्य की भर्तियां, योजनाएं व सेवाएं' : 'Bihar First — jobs, yojana & services',
        BiharIcon,
        'bihar',
        biharSpecial
      )}
      {renderSection(
        isHindi ? 'अखिल भारतीय व केंद्र अपडेट्स' : 'All India & Central Updates',
        isHindi ? 'SSC, रेलवे, UPSC एवं केंद्रीय योजनाएं' : 'National ministries, exams & schemes',
        BiharIcon,
        'central',
        centralUpdates
      )}
      {renderSection(
        isHindi ? 'सरकारी योजनाएं' : 'Government Schemes',
        isHindi ? 'कल्याणकारी एवं DBT योजनाएं' : 'State & central welfare schemes',
        YojanaIcon,
        'schemes',
        schemes
      )}
      {renderSection(
        isHindi ? 'छात्रवृत्ति अपडेट्स' : 'Scholarship Updates',
        isHindi ? 'PMS, NSP एवं कन्या उत्थान छात्रवृत्ति' : 'Student scholarship & DBT updates',
        ScholarshipIcon,
        'scholarships',
        scholarships
      )}
      {renderSection(
        isHindi ? 'एडमिट कार्ड' : 'Admit Cards',
        isHindi ? 'हॉल टिकट एवं परीक्षा शहर पर्ची' : 'Hall tickets & exam schedules',
        AdmitCardIcon,
        'admit-card',
        admitCards
      )}
      {renderSection(
        isHindi ? 'रिजल्ट एवं उत्तर कुंजी' : 'Results & Answer Keys',
        isHindi ? 'मेरिट लिस्ट, स्कोरकार्ड व कट-ऑफ' : 'Scorecards, merit lists & keys',
        ResultIcon,
        'results',
        resultsAndKeys
      )}
      {renderSection(
        isHindi ? 'शिक्षा एवं विश्वविद्यालय अपडेट्स' : 'Education & University Updates',
        isHindi ? 'BSEB, LNMU, DElEd एवं एडमिशन' : 'Board exams, university notices & admissions',
        EducationIcon,
        'education',
        educationUpdates
      )}

      {/* Section J: Online Government Services */}
      <section className="w-full bg-white dark:bg-slate-900/60 border-y border-slate-200 dark:border-slate-800 py-8 sm:py-10 mt-2">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeader
            title={isHindi ? 'ऑनलाइन सरकारी सेवाएं' : 'Online Government Services'}
            subtitle={isHindi ? 'आधार, पैन, वोटर आईडी, राशन कार्ड, आयुष्मान, RTPS व ई-श्रम' : 'Direct citizen service guides & verified .gov.in portals'}
            icon={OnlineSevaIcon}
            onViewAll={() => navigateToCategory('services')}
            viewAllLabel={isHindi ? 'सभी सेवाएं' : 'All Services'}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {onlineServices.map((svc) => {
              const Icon = svc.icon;
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => navigateToCategory(svc.id)}
                  className="group w-full min-w-0 h-full p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0B235B] dark:hover:border-yellow-400 hover:bg-white dark:hover:bg-slate-800/80 active:scale-[0.98] text-left transition-all cursor-pointer flex flex-col justify-between gap-3 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-700 dark:focus-visible:ring-yellow-400"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#0B235B] dark:bg-blue-700 text-yellow-300 group-hover:bg-blue-700 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#0B235B] dark:group-hover:text-yellow-300 break-words leading-snug">
                        {isHindi ? svc.titleHi : svc.title}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate mt-0.5">
                        {svc.portal}
                      </p>
                    </div>
                  </div>
                  <div className="mt-auto flex items-center justify-between text-xs font-bold text-[#0B235B] dark:text-yellow-400 pt-2.5 border-t border-slate-200/80 dark:border-slate-800">
                    <span>{isHindi ? 'गाइड खोलें' : 'Open Guide'}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Sections K & L: YouTube Channel + Telegram & WhatsApp Promotion */}
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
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
                <span>Telegram &amp; WhatsApp</span>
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
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
