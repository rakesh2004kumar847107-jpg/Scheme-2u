import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  ArrowRight,
  Send,
  Youtube,
  MessageCircle,
  X,
  Clock,
  Megaphone
} from 'lucide-react';
import {
  LatestJobIcon,
  YojanaIcon,
  AdmitCardIcon,
  ResultIcon,
  ScholarshipIcon,
  OnlineSevaIcon
} from './PortalIcons';
import { useApp } from '../context/AppContext';
import { SOCIAL_LINKS } from '../data/social';
import { isSafeHttpUrl } from '../types/cms';
import { CategoryType } from '../types';

export const HeroBanner: React.FC = () => {
  const {
    language,
    navigateToCategory,
    navigateToPost,
    setActiveView,
    posts,
    siteSettings
  } = useApp();
  const isHindi = language === 'hi';

  const [localQuery, setLocalQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [founderImgSrc, setFounderImgSrc] = useState('/assets/aistudio/file_000000006908821183350f9a9c065704_734b3b7f.png');
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const youtubeUrl = isSafeHttpUrl(siteSettings.youtubeUrl) ? siteSettings.youtubeUrl : SOCIAL_LINKS.youtube.url;
  const telegramUrl = isSafeHttpUrl(siteSettings.telegramUrl) ? siteSettings.telegramUrl : SOCIAL_LINKS.telegram.url;
  const whatsappUrl = isSafeHttpUrl(siteSettings.whatsappUrl) ? siteSettings.whatsappUrl : SOCIAL_LINKS.whatsapp.url;

  const queryTrimmed = localQuery.trim().toLowerCase();
  const queryTokens = queryTrimmed ? queryTrimmed.split(/\s+/).filter(Boolean) : [];

  const liveMatches = queryTrimmed
    ? posts
        .filter((p) => {
          const text = [
            p.titleEn,
            p.titleHi,
            p.organizationEn,
            p.organizationHi,
            p.shortSummaryEn,
            p.shortSummaryHi,
            p.category,
            p.stateScope,
            ...(p.tags || [])
          ]
            .join(' ')
            .toLowerCase();
          return queryTokens.every((token) => text.includes(token));
        })
        .slice(0, 5)
    : [];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (localQuery.trim()) {
      setIsDropdownOpen(false);
      setActiveView({ type: 'search', query: localQuery.trim() });
    }
  };

  const quickChips: {
    id: CategoryType;
    labelEn: string;
    labelHi: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'latest-jobs', labelEn: 'Latest Jobs', labelHi: 'सरकारी नौकरी', icon: LatestJobIcon },
    { id: 'schemes', labelEn: 'Govt Schemes', labelHi: 'सरकारी योजना', icon: YojanaIcon },
    { id: 'admit-card', labelEn: 'Admit Card', labelHi: 'एडमिट कार्ड', icon: AdmitCardIcon },
    { id: 'results', labelEn: 'Results', labelHi: 'रिजल्ट', icon: ResultIcon },
    { id: 'scholarships', labelEn: 'Scholarships', labelHi: 'छात्रवृत्ति', icon: ScholarshipIcon },
    { id: 'services', labelEn: 'Online Services', labelHi: 'ऑनलाइन सेवाएं', icon: OnlineSevaIcon }
  ];

  return (
    <section
      aria-label="Scheme 2U Hero"
      className="relative overflow-hidden bg-gradient-to-br from-[#061433] via-[#0B235B] to-[#1740A0] text-white border-b border-blue-900/60"
    >
      {/* Subtle grid background */}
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
        className="pointer-events-none absolute -top-20 -left-20 w-72 h-72 rounded-full bg-blue-400/20 blur-3xl"
        aria-hidden="true"
      />

      {/* Optional Homepage Announcement from Admin Settings */}
      {siteSettings.homepageAnnouncement?.trim() && (
        <div className="relative bg-yellow-400 text-[#071535] border-b border-yellow-500/40">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-1.5 flex items-center justify-center gap-2 text-xs sm:text-[13px] font-bold text-center">
            <Megaphone className="w-3.5 h-3.5 shrink-0" />
            <span>{siteSettings.homepageAnnouncement.trim()}</span>
          </div>
        </div>
      )}

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 lg:py-7">
        <div className="flex flex-col md:flex-row items-center gap-5 sm:gap-7 lg:gap-9">
          {/* LEFT SIDE: UPLOADED ORIGINAL HERO BANNER PHOTOGRAPH */}
          <div className="shrink-0 w-full md:w-[44%] lg:w-[46%] max-w-[540px] flex flex-col items-center text-center">
            <div className="w-full aspect-[3/2] rounded-2xl p-1 bg-gradient-to-br from-yellow-300 via-yellow-400 to-white/80 shadow-[0_14px_34px_-10px_rgba(2,8,23,0.65)]">
              <div className="w-full h-full rounded-[13px] overflow-hidden border-[2px] border-[#0B235B] bg-[#0A1D47]">
                <img
                  src={founderImgSrc}
                  width={1536}
                  height={1024}
                  onError={() => {
                    if (founderImgSrc !== '/images/scheme2u-founder.png') {
                      setFounderImgSrc('/images/scheme2u-founder.png');
                    }
                  }}
                  alt="Founder and Presenter of Scheme 2U"
                  referrerPolicy="no-referrer"
                  fetchPriority="high"
                  loading="eager"
                  className="w-full h-full object-cover object-center block"
                />
              </div>
            </div>
            <p className="text-xs font-semibold text-yellow-300 mt-2.5 leading-tight">
              {isHindi ? 'संस्थापक एवं प्रस्तुतकर्ता' : 'Founder & Presenter'}
            </p>
            <p className="text-[11px] font-medium text-blue-100/90 leading-tight mt-0.5">
              @Scheme2U
            </p>
          </div>

          {/* RIGHT SIDE: ALL TEXT, SOCIAL, SEARCH, CTAS & QUICK LINKS */}
          <div className="flex-1 min-w-0 w-full flex flex-col justify-center gap-3.5 text-center md:text-left">
            {/* Brand + Tagline + Social row */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-white/15 pb-3">
              <div>
                <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-none">
                  SCHEME <span className="text-yellow-400">2U</span>
                </p>
                <p className="text-xs font-semibold text-yellow-300 mt-1">
                  Sarkari Yojana, Sarkari Update · {siteSettings.tagline || 'Bihar First - All India Second'}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center sm:justify-end gap-1.5 shrink-0">
                <a
                  href={youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors whitespace-nowrap"
                >
                  <Youtube className="w-3.5 h-3.5" />
                  <span>YouTube</span>
                </a>
                <a
                  href={telegramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-xs font-bold transition-colors whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Telegram</span>
                </a>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>

            {/* Main Headline */}
            <h1
              className="text-[1.35rem] sm:text-2xl md:text-[2.1rem] font-extrabold text-white leading-[1.28] sm:leading-[1.22] tracking-tight break-words"
              style={{ textWrap: 'balance' }}
            >
              {isHindi ? (
                <>
                  सरकारी योजनाओं, नौकरियों और ऑनलाइन सेवाओं की{' '}
                  <span className="text-yellow-400">पूरी जानकारी एक ही जगह!</span>
                </>
              ) : (
                <>
                  Government Schemes, Jobs &amp; Online Services —{' '}
                  <span className="text-yellow-400">All in One Trusted Place!</span>
                </>
              )}
            </h1>

            {/* Subtitle */}
            <p className="text-[13px] sm:text-[15px] text-blue-100/95 leading-relaxed max-w-2xl mx-auto md:mx-0">
              {isHindi
                ? 'बिहार और भारत की सरकारी भर्तियों, एडमिट कार्ड, रिजल्ट, छात्रवृत्ति और ऑनलाइन सेवाओं की सही जानकारी।'
                : 'Accurate updates for Bihar & All-India Government Jobs, Admit Cards, Results, Scholarships, and Online Citizen Services.'}
            </p>

            {/* Working Search Bar */}
            <div ref={searchContainerRef} className="relative w-full">
              <form onSubmit={handleSearchSubmit} className="relative">
                <Search className="w-4 h-4 sm:w-5 sm:h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="hero-search-input"
                  type="text"
                  value={localQuery}
                  onFocus={() => {
                    if (localQuery.trim()) setIsDropdownOpen(true);
                  }}
                  onChange={(e) => {
                    setLocalQuery(e.target.value);
                    setIsDropdownOpen(true);
                  }}
                  placeholder={
                    isHindi
                      ? 'खोजें: सरकारी नौकरी, योजना, एडमिट कार्ड, रिजल्ट...'
                      : 'Search: Govt Jobs, Schemes, Admit Card, Results...'
                  }
                  className="w-full min-w-0 h-12 pl-10 sm:pl-11 pr-[6.75rem] rounded-xl bg-white border border-white/80 text-slate-900 placeholder-slate-500 text-sm font-medium shadow-md focus:outline-hidden focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400 transition-shadow text-ellipsis"
                  autoComplete="off"
                />
                {localQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setLocalQuery('');
                      setIsDropdownOpen(false);
                    }}
                    className="absolute right-[4.75rem] top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md p-1.5 transition-colors cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <button
                  id="hero-search-submit-btn"
                  type="submit"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 h-9 px-3.5 sm:px-4 rounded-lg bg-[#0B235B] hover:bg-blue-800 active:scale-95 text-white text-xs font-bold transition-all cursor-pointer whitespace-nowrap focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-yellow-400"
                >
                  {isHindi ? 'खोजें' : 'Search'}
                </button>
              </form>

              {isDropdownOpen && localQuery.trim() && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-slate-200 rounded-xl shadow-2xl z-50 overflow-hidden text-left">
                  <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-semibold text-slate-600">
                    <span>{isHindi ? `परिणाम (${liveMatches.length})` : `Matches (${liveMatches.length})`}</span>
                    <span className="text-blue-700">{isHindi ? 'खोलने के लिए क्लिक करें' : 'Click to open'}</span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {liveMatches.length > 0 ? (
                      liveMatches.map((post) => (
                        <button
                          key={post.id}
                          type="button"
                          onClick={() => {
                            setIsDropdownOpen(false);
                            navigateToPost(post.slug);
                          }}
                          className="w-full p-3 hover:bg-blue-50 text-left flex items-start justify-between gap-3 transition-colors cursor-pointer"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-semibold text-slate-500 truncate">
                              {post.category} · {isHindi ? post.organizationHi : post.organizationEn}
                            </p>
                            <p className="text-xs sm:text-sm font-bold text-slate-900 line-clamp-1 mt-0.5">
                              {isHindi ? post.titleHi : post.titleEn}
                            </p>
                            {post.importantDates?.applicationLastDate && (
                              <p className="text-[11px] text-red-600 font-medium mt-0.5 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                <span>{isHindi ? `अंतिम तिथि: ${post.importantDates.applicationLastDate}` : `Last Date: ${post.importantDates.applicationLastDate}`}</span>
                              </p>
                            )}
                          </div>
                          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                        </button>
                      ))
                    ) : (
                      <p className="p-4 text-center text-xs text-slate-500">
                        {isHindi ? 'कोई सीधी पोस्ट नहीं मिली।' : 'No direct matches found.'}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Primary CTA Buttons */}
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center md:justify-start gap-2.5">
              <button
                type="button"
                onClick={() => navigateToCategory('latest-jobs')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-[#071535] text-xs sm:text-sm font-extrabold shadow-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{isHindi ? 'ताज़ा सरकारी नौकरियां' : 'Latest Government Jobs'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/25 text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0"
              >
                <Send className="w-4 h-4 text-yellow-300" />
                <span>{isHindi ? 'Telegram जॉइन करें' : 'Join Telegram'}</span>
              </a>
            </div>

            {/* Compact Quick Category Access Grid (fills right space cleanly with real utility) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 w-full">
              {quickChips.map((chip) => {
                const Icon = chip.icon;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => navigateToCategory(chip.id)}
                    className="w-full min-w-0 min-h-[42px] flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.1] hover:bg-yellow-400 hover:text-[#071535] active:scale-[0.98] border border-white/15 hover:border-yellow-400 text-white text-xs font-bold transition-all cursor-pointer text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-yellow-400"
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{isHindi ? chip.labelHi : chip.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
