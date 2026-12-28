import React, { useState, useEffect } from 'react';
import {
  Home,
  Search,
  Menu,
  X,
  ShieldCheck,
  Calculator,
  Compass,
  Youtube,
  Send,
  MessageCircle,
  Languages,
  Sun,
  Moon
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CategoryType, PolicyPageType } from '../types';
import { isSafeHttpUrl } from '../types/cms';
import { SOCIAL_LINKS } from '../data/social';

export const Header: React.FC = () => {
  const {
    language,
    toggleLanguage,
    theme,
    toggleTheme,
    navigateToHome,
    navigateToCategory,
    navigateToPolicy,
    navigateToAdmin,
    setIsSearchModalOpen,
    setIsAgeCalcOpen,
    setIsSchemeFinderOpen,
    activeView,
    isAdminAuthenticated,
    siteSettings
  } = useApp();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const isHindi = language === 'hi';

  useEffect(() => {
    if (!isMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMenuOpen]);

  const logoSrc = isSafeHttpUrl(siteSettings.logoUrl) ? siteSettings.logoUrl : '';
  const youtubeUrl = isSafeHttpUrl(siteSettings.youtubeUrl) ? siteSettings.youtubeUrl : SOCIAL_LINKS.youtube.url;
  const telegramUrl = isSafeHttpUrl(siteSettings.telegramUrl) ? siteSettings.telegramUrl : SOCIAL_LINKS.telegram.url;
  const whatsappUrl = isSafeHttpUrl(siteSettings.whatsappUrl) ? siteSettings.whatsappUrl : SOCIAL_LINKS.whatsapp.url;

  const menuGroups: {
    heading: string;
    items: { type: 'category' | 'policy'; id: string; label: string }[];
  }[] = [
    {
      heading: isHindi ? 'नौकरी व परीक्षा' : 'Jobs & Exams',
      items: [
        { type: 'category', id: 'latest-jobs', label: isHindi ? 'सरकारी नौकरी' : 'Latest Jobs' },
        { type: 'category', id: 'bihar-jobs', label: isHindi ? 'बिहार नौकरी' : 'Bihar Jobs' },
        { type: 'category', id: 'central-jobs', label: isHindi ? 'केंद्र नौकरी' : 'Central Jobs' },
        { type: 'category', id: 'admit-card', label: isHindi ? 'एडमिट कार्ड' : 'Admit Card' },
        { type: 'category', id: 'results', label: isHindi ? 'रिजल्ट' : 'Results' },
        { type: 'category', id: 'answer-key', label: isHindi ? 'उत्तर कुंजी' : 'Answer Key' }
      ]
    },
    {
      heading: isHindi ? 'योजना व छात्रवृत्ति' : 'Schemes & Scholarship',
      items: [
        { type: 'category', id: 'schemes', label: isHindi ? 'सरकारी योजनाएं' : 'Government Schemes' },
        { type: 'category', id: 'bihar-yojana', label: isHindi ? 'बिहार योजना' : 'Bihar Yojana' },
        { type: 'category', id: 'scholarships', label: isHindi ? 'छात्रवृत्ति' : 'Scholarships' },
        { type: 'category', id: 'pms-scholarship', label: 'PMS Scholarship' },
        { type: 'category', id: 'nsp-scholarship', label: 'NSP Scholarship' },
        { type: 'category', id: 'kanya-utthan', label: 'Kanya Utthan' }
      ]
    },
    {
      heading: isHindi ? 'शिक्षा व कृषि' : 'Education & Farming',
      items: [
        { type: 'category', id: 'education', label: isHindi ? 'शिक्षा अपडेट' : 'Education Updates' },
        { type: 'category', id: 'bihar-board', label: 'Bihar Board (BSEB)' },
        { type: 'category', id: 'university', label: 'University Updates' },
        { type: 'category', id: 'lnmu', label: 'LNMU' },
        { type: 'category', id: 'deled', label: 'DElEd' },
        { type: 'category', id: 'farmer-schemes', label: isHindi ? 'किसान योजनाएं' : 'Farmer Schemes' }
      ]
    },
    {
      heading: isHindi ? 'ऑनलाइन सेवाएं' : 'Online Services',
      items: [
        { type: 'category', id: 'aadhaar', label: 'Aadhaar' },
        { type: 'category', id: 'pan-card', label: 'PAN Card' },
        { type: 'category', id: 'voter-id', label: 'Voter ID' },
        { type: 'category', id: 'ration-card', label: 'Ration Card' },
        { type: 'category', id: 'ayushman-bharat', label: 'Ayushman Bharat' },
        { type: 'category', id: 'rtps', label: 'RTPS Bihar' },
        { type: 'category', id: 'e-shram', label: 'E-Shram' }
      ]
    },
    {
      heading: isHindi ? 'पोर्टल जानकारी' : 'Information',
      items: [
        { type: 'policy', id: 'about-us', label: 'About Us' },
        { type: 'policy', id: 'contact-us', label: 'Contact Us' },
        { type: 'policy', id: 'privacy-policy', label: 'Privacy Policy' },
        { type: 'policy', id: 'disclaimer', label: 'Disclaimer' },
        { type: 'policy', id: 'terms-and-conditions', label: 'Terms & Conditions' },
        { type: 'policy', id: 'sitemap', label: 'Sitemap' }
      ]
    }
  ];

  const handleMenuItem = (type: 'category' | 'policy', id: string) => {
    setIsMenuOpen(false);
    if (type === 'category') navigateToCategory(id as CategoryType);
    else navigateToPolicy(id as PolicyPageType);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#071535] text-white border-b border-blue-900/70 shadow-sm">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-2 h-14 sm:h-16 min-w-0">
          {/* Logo */}
          <button
            id="brand-logo-btn"
            type="button"
            onClick={() => {
              setIsMenuOpen(false);
              navigateToHome();
            }}
            className="flex items-center gap-2.5 text-left cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-yellow-400 rounded-lg py-1 pr-1"
            aria-label="Scheme 2U Home"
          >
            {logoSrc ? (
              <img
                src={logoSrc}
                width={36}
                height={36}
                decoding="async"
                alt={siteSettings.websiteName || 'SCHEME 2U'}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg object-cover border border-yellow-400/70 bg-white shrink-0"
              />
            ) : (
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-gradient-to-br from-blue-500 to-blue-800 border border-yellow-400/80 flex items-center justify-center shadow-sm shrink-0">
                <span className="font-extrabold text-xs tracking-tighter text-yellow-300">S2U</span>
              </div>
            )}
            <span className="font-extrabold text-base sm:text-lg tracking-tight text-white leading-none">
              SCHEME <span className="text-yellow-400">2U</span>
            </span>
          </button>

          {/* Compact Action Controls: Home, Search, Language, Hamburger */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsMenuOpen(false);
                navigateToHome();
              }}
              className={`hidden sm:inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-yellow-400 ${
                activeView.type === 'home'
                  ? 'bg-white/15 text-yellow-300'
                  : 'text-slate-100 hover:text-yellow-300 hover:bg-white/10'
              }`}
              aria-label="Home"
              aria-current={activeView.type === 'home' ? 'page' : undefined}
            >
              <Home className="w-4 h-4 shrink-0" />
              <span>{isHindi ? 'होम' : 'Home'}</span>
            </button>

            <button
              id="header-search-trigger-btn"
              type="button"
              onClick={() => {
                setIsMenuOpen(false);
                setIsSearchModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 min-h-[36px] min-w-[36px] px-2.5 py-1.5 rounded-lg text-slate-100 hover:text-yellow-300 hover:bg-white/10 active:scale-95 transition-all cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-yellow-400"
              aria-label="Search updates"
              title="Search"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span className="hidden md:inline text-xs font-semibold">{isHindi ? 'खोजें' : 'Search'}</span>
            </button>

            <button
              id="lang-toggle-btn"
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center justify-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-100 hover:text-yellow-300 hover:bg-white/10 active:scale-95 transition-all cursor-pointer whitespace-nowrap focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-yellow-400"
              title={isHindi ? 'Switch to English' : 'हिंदी में बदलें'}
            >
              <Languages className="w-4 h-4 text-yellow-400 shrink-0" />
              <span>{language === 'hi' ? 'EN' : 'हिन्दी'}</span>
            </button>

            <button
              id="theme-toggle-btn"
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] p-2 rounded-lg text-slate-100 hover:text-yellow-300 hover:bg-white/10 active:scale-95 transition-all cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-yellow-400"
              aria-label={theme === 'dark' ? (isHindi ? 'लाइट मोड चालू करें' : 'Switch to light mode') : isHindi ? 'डार्क मोड चालू करें' : 'Switch to dark mode'}
              title={theme === 'dark' ? (isHindi ? 'लाइट मोड' : 'Light Mode') : isHindi ? 'डार्क मोड' : 'Dark Mode'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-yellow-300" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              id="mobile-menu-toggle-btn"
              type="button"
              onClick={() => setIsMenuOpen((v) => !v)}
              className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] p-2 rounded-lg text-white hover:text-yellow-300 hover:bg-white/10 active:scale-95 transition-all cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-yellow-400"
              aria-label="Toggle navigation menu"
              aria-expanded={isMenuOpen}
            >
              {isMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Simple Navigation Drawer (Desktop & Mobile) */}
      {isMenuOpen && (
        <>
          <div
            className="fixed inset-0 top-14 sm:top-16 bg-slate-950/35 z-30"
            aria-hidden="true"
            onClick={() => setIsMenuOpen(false)}
          />
          <nav
            aria-label={isHindi ? 'मुख्य नेविगेशन' : 'Main navigation'}
            className="relative z-40 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 shadow-2xl max-h-[82vh] overflow-y-auto"
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-5">
              <div className="grid grid-cols-1 min-[380px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-5 gap-y-4">
                {menuGroups.map((group) => (
                  <div key={group.heading} className="space-y-1.5 min-w-0">
                    <p className="text-xs font-extrabold text-[#0B235B] dark:text-yellow-400 border-b border-slate-200 dark:border-slate-800 pb-1.5">
                      {group.heading}
                    </p>
                    <ul className="space-y-0.5">
                      {group.items.map((sub) => (
                        <li key={sub.id}>
                          <button
                            type="button"
                            onClick={() => handleMenuItem(sub.type, sub.id)}
                            className="w-full text-left text-[13px] sm:text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-[#0B235B] dark:hover:text-yellow-300 hover:bg-blue-50/70 dark:hover:bg-slate-800/70 rounded-lg px-2 py-2 sm:py-1.5 -mx-2 transition-colors cursor-pointer break-words focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-700 dark:focus-visible:ring-yellow-400"
                          >
                            {sub.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    navigateToHome();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer"
                >
                  <Home className="w-3.5 h-3.5 text-blue-700 dark:text-yellow-400" />
                  <span>{isHindi ? 'होम' : 'Home'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    setIsAgeCalcOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer"
                >
                  <Calculator className="w-3.5 h-3.5 text-blue-700 dark:text-yellow-400" />
                  <span>{isHindi ? 'आयु कैलकुलेटर' : 'Age Calculator'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    setIsSchemeFinderOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5 text-blue-700 dark:text-yellow-400" />
                  <span>{isHindi ? 'योजना खोजक' : 'Scheme Finder'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <a href={youtubeUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-red-600 dark:text-red-400">
                  <Youtube className="w-4 h-4" /> YouTube
                </a>
                <a href={telegramUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-sky-600 dark:text-sky-400">
                  <Send className="w-4 h-4" /> Telegram
                </a>
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  <MessageCircle className="w-4 h-4" /> WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    navigateToAdmin();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#071535] hover:bg-blue-800 text-white text-xs font-bold cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-yellow-400" />
                  <span>{isAdminAuthenticated ? 'Admin Dashboard' : 'Admin Login'}</span>
                </button>
              </div>
            </div>
            </div>
          </nav>
        </>
      )}
    </header>
  );
};
