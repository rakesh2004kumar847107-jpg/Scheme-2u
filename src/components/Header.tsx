import React, { useState } from 'react';
import { 
  Search, 
  Moon, 
  Sun, 
  Languages, 
  Menu, 
  X, 
  Bookmark, 
  ChevronDown, 
  Sparkles, 
  PlusCircle, 
  Calculator, 
  Compass, 
  ShieldCheck, 
  FileText,
  Briefcase,
  GraduationCap,
  Award,
  Landmark,
  CheckSquare,
  Cpu,
  Youtube,
  Send,
  MessageCircle,
  Instagram,
  Facebook
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CATEGORIES } from '../data/categories';
import { CategoryType } from '../types';
import { SOCIAL_LINKS } from '../data/social';

export const Header: React.FC = () => {
  const { 
    language, 
    toggleLanguage, 
    theme, 
    toggleTheme, 
    navigateToHome, 
    navigateToCategory, 
    navigateToAdmin,
    promptAdminAuth,
    setActiveView,
    bookmarks,
    setIsSearchModalOpen,
    setIsAgeCalcOpen,
    setIsSchemeFinderOpen,
    activeView,
    isAdminAuthenticated
  } = useApp();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
  const [isServicesDropdownOpen, setIsServicesDropdownOpen] = useState(false);

  const isHindi = language === 'hi';

  const handleCategoryClick = (catId: CategoryType) => {
    navigateToCategory(catId);
    setIsCategoryDropdownOpen(false);
    setIsMobileMenuOpen(false);
  };

  const getCategoryIcon = (iconName: string, color?: string) => {
    let iconElement = <Sparkles className="w-3.5 h-3.5" />;
    switch (iconName) {
      case 'Briefcase': iconElement = <Briefcase className="w-3.5 h-3.5" />; break;
      case 'FileText': iconElement = <FileText className="w-3.5 h-3.5" />; break;
      case 'Award': iconElement = <Award className="w-3.5 h-3.5" />; break;
      case 'CheckSquare': iconElement = <CheckSquare className="w-3.5 h-3.5" />; break;
      case 'GraduationCap': iconElement = <GraduationCap className="w-3.5 h-3.5" />; break;
      case 'Landmark': iconElement = <Landmark className="w-3.5 h-3.5" />; break;
      case 'Compass': iconElement = <Compass className="w-3.5 h-3.5" />; break;
      case 'ShieldCheck': iconElement = <ShieldCheck className="w-3.5 h-3.5" />; break;
      case 'Cpu': iconElement = <Cpu className="w-3.5 h-3.5" />; break;
      default: iconElement = <Sparkles className="w-3.5 h-3.5" />; break;
    }
    return iconElement;
  };

  const getCategoryBadgeClass = (id: string) => {
    switch (id) {
      case 'jobs': return 'bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300';
      case 'admit-card': return 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300';
      case 'results': return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300';
      case 'scholarships': return 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-300';
      case 'schemes': return 'bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-300';
      case 'bihar': return 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-300';
      case 'services': return 'bg-sky-100 text-sky-800 dark:bg-sky-900/60 dark:text-sky-300';
      case 'answer-key': return 'bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-300';
      default: return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 transition-colors shadow-xs">
      {/* Top micro bar for quick announcements & social */}
      <div className="bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 text-xs py-1.5 px-4 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-blue-600 text-white uppercase tracking-wide">
              Official Portal
            </span>
            <span className="hidden sm:inline font-medium text-slate-600 dark:text-slate-400">
              {isHindi 
                ? 'सरकारी योजनाएं, सरकारी नौकरी, एडमिट कार्ड व छात्रवृत्ति का विश्वसनीय केंद्र' 
                : 'India\'s Trusted Information Portal for Govt Jobs, Schemes & Results'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {/* Social Icons in top micro bar */}
            <div className="hidden md:flex items-center gap-2.5 border-r border-slate-200 dark:border-slate-700 pr-3">
              <a 
                href={SOCIAL_LINKS.youtube.url} 
                target="_blank" 
                rel="noopener noreferrer" 
                aria-label="YouTube"
                className="text-red-600 hover:text-red-700 transition-colors"
                title="Scheme 2 U on YouTube"
              >
                <Youtube className="w-3.5 h-3.5" />
              </a>
              <a 
                href={SOCIAL_LINKS.telegram.url} 
                target="_blank" 
                rel="noopener noreferrer" 
                aria-label="Telegram"
                className="text-sky-600 hover:text-sky-700 transition-colors"
                title="Join Telegram Channel"
              >
                <Send className="w-3.5 h-3.5" />
              </a>
              <a 
                href={SOCIAL_LINKS.whatsapp.url} 
                target="_blank" 
                rel="noopener noreferrer" 
                aria-label="WhatsApp"
                className="text-emerald-600 hover:text-emerald-700 transition-colors"
                title="Join WhatsApp Channel"
              >
                <MessageCircle className="w-3.5 h-3.5" />
              </a>
              <a 
                href={SOCIAL_LINKS.instagram.url} 
                target="_blank" 
                rel="noopener noreferrer" 
                aria-label="Instagram"
                className="text-pink-600 hover:text-pink-700 transition-colors"
                title="Follow Instagram"
              >
                <Instagram className="w-3.5 h-3.5" />
              </a>
              <a 
                href={SOCIAL_LINKS.facebook.url} 
                target="_blank" 
                rel="noopener noreferrer" 
                aria-label="Facebook"
                className="text-blue-600 hover:text-blue-700 transition-colors"
                title="Facebook Page"
              >
                <Facebook className="w-3.5 h-3.5" />
              </a>
            </div>

            {/* Quick Tools */}
            <button 
              id="top-age-calc-btn"
              onClick={() => setIsAgeCalcOpen(true)}
              className="flex items-center gap-1 font-semibold text-slate-700 hover:text-blue-600 dark:text-slate-300 dark:hover:text-white transition-colors cursor-pointer text-[11px]"
            >
              <Calculator className="w-3 h-3 text-amber-600" />
              <span>{isHindi ? 'आयु कैलकुलेटर' : 'Age Calc'}</span>
            </button>
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <button 
              id="top-scheme-finder-btn"
              onClick={() => setIsSchemeFinderOpen(true)}
              className="flex items-center gap-1 font-semibold text-slate-700 hover:text-blue-600 dark:text-slate-300 dark:hover:text-white transition-colors cursor-pointer text-[11px]"
            >
              <Sparkles className="w-3 h-3 text-blue-600" />
              <span>{isHindi ? 'पात्रता जांचें' : 'Eligibility'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-[70px]">
          {/* Logo & Brand Name */}
          <div className="flex items-center gap-3">
            <button
              id="brand-logo-btn"
              onClick={navigateToHome}
              className="flex items-center gap-3 group text-left focus:outline-hidden cursor-pointer"
            >
              <div className="relative w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-indigo-900 text-white flex items-center justify-center font-black text-xl sm:text-2xl shadow-[0_6px_16px_rgba(37,99,235,0.45),0_2px_4px_rgba(0,0,0,0.1),inset_0_2px_2px_rgba(255,255,255,0.6),inset_0_-2px_4px_rgba(0,0,0,0.35)] group-hover:scale-105 group-hover:-translate-y-0.5 transition-all">
                <div className="absolute inset-x-1.5 top-1 h-3.5 bg-gradient-to-b from-white/45 to-transparent rounded-t-xl pointer-events-none" />
                <span className="tracking-tighter drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)] relative z-10">S2U</span>
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-black text-xl sm:text-2xl tracking-tight text-slate-900 dark:text-white">
                    Scheme <span className="text-blue-600 dark:text-blue-400">2</span> U
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                    .in
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 leading-tight">
                  {isHindi ? 'सरकारी योजना & नौकरी पोर्टल' : 'Sarkari Schemes & Jobs Portal'}
                </p>
              </div>
            </button>
          </div>

          {/* Desktop Nav Items */}
          <nav className="hidden lg:flex items-center gap-1">
            <button
              id="nav-home-btn"
              onClick={navigateToHome}
              className={`px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                activeView.type === 'home'
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'text-slate-700 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400'
              }`}
            >
              {isHindi ? 'मुख्य पृष्ठ' : 'Home'}
            </button>

            {/* All Categories Dropdown */}
            <div className="relative">
              <button
                id="nav-categories-dropdown-btn"
                onClick={() => setIsCategoryDropdownOpen(!isCategoryDropdownOpen)}
                onBlur={() => setTimeout(() => setIsCategoryDropdownOpen(false), 200)}
                className="flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400 transition-colors"
              >
                <span>{isHindi ? 'सभी श्रेणियां' : 'Categories'}</span>
                <ChevronDown className="w-4 h-4" />
              </button>

              {isCategoryDropdownOpen && (
                <div className="absolute top-full left-0 mt-1 w-72 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                  <div className="grid grid-cols-1 gap-1">
                    {CATEGORIES.map(cat => (
                      <button
                        key={cat.id}
                        onClick={() => handleCategoryClick(cat.id)}
                        className="flex items-center gap-3 w-full px-3 py-2 text-left rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors group cursor-pointer"
                      >
                        <div className={`p-1.5 rounded-lg flex items-center justify-center transition-transform group-hover:scale-110 ${getCategoryBadgeClass(cat.id)}`}>
                          {getCategoryIcon(cat.icon)}
                        </div>
                        <div className="flex-1 truncate">
                          <div className="font-bold text-slate-800 dark:text-slate-100">{isHindi ? cat.labelHi : cat.labelEn}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Quick Priority Category Tabs with Attractive Micro-Icons */}
            <button
              id="nav-jobs-btn"
              onClick={() => handleCategoryClick('jobs')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeView.type === 'category' && activeView.category === 'jobs'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20 scale-105'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-blue-950/60 dark:hover:text-blue-300'
              }`}
            >
              <div className="w-5 h-5 rounded-lg bg-blue-500/20 text-blue-600 dark:text-blue-300 flex items-center justify-center">
                <Briefcase className="w-3 h-3" />
              </div>
              <span>{isHindi ? 'सरकारी नौकरी' : 'Jobs'}</span>
            </button>

            <button
              id="nav-admit-btn"
              onClick={() => handleCategoryClick('admit-card')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeView.type === 'category' && activeView.category === 'admit-card'
                  ? 'bg-amber-500 text-white shadow-md shadow-amber-500/20 scale-105'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-amber-50 hover:text-amber-700 dark:hover:bg-amber-950/60 dark:hover:text-amber-300'
              }`}
            >
              <div className="w-5 h-5 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <FileText className="w-3 h-3" />
              </div>
              <span>{isHindi ? 'एडमिट कार्ड' : 'Admit Card'}</span>
            </button>

            <button
              id="nav-results-btn"
              onClick={() => handleCategoryClick('results')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeView.type === 'category' && activeView.category === 'results'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20 scale-105'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-300'
              }`}
            >
              <div className="w-5 h-5 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                <Award className="w-3 h-3" />
              </div>
              <span>{isHindi ? 'रिजल्ट' : 'Results'}</span>
            </button>

            <button
              id="nav-scholarship-btn"
              onClick={() => handleCategoryClick('scholarships')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeView.type === 'category' && activeView.category === 'scholarships'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20 scale-105'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-purple-50 hover:text-purple-700 dark:hover:bg-purple-950/60 dark:hover:text-purple-300'
              }`}
            >
              <div className="w-5 h-5 rounded-lg bg-purple-500/20 text-purple-600 dark:text-purple-300 flex items-center justify-center">
                <GraduationCap className="w-3 h-3" />
              </div>
              <span>{isHindi ? 'छात्रवृत्ति' : 'Scholarships'}</span>
            </button>

            <button
              id="nav-schemes-btn"
              onClick={() => handleCategoryClick('schemes')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeView.type === 'category' && activeView.category === 'schemes'
                  ? 'bg-amber-600 text-white shadow-md shadow-amber-600/20 scale-105'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-amber-50 hover:text-amber-700 dark:hover:bg-amber-950/60 dark:hover:text-amber-300'
              }`}
            >
              <div className="w-5 h-5 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center">
                <Landmark className="w-3 h-3" />
              </div>
              <span>{isHindi ? 'योजनाएं' : 'Schemes'}</span>
            </button>

            <button
              id="nav-bihar-btn"
              onClick={() => handleCategoryClick('bihar')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeView.type === 'category' && activeView.category === 'bihar'
                  ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20 scale-105'
                  : 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60'
              }`}
            >
              <div className="w-5 h-5 rounded-lg bg-rose-500/20 text-rose-600 dark:text-rose-300 flex items-center justify-center">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
              </div>
              <span>{isHindi ? 'बिहार स्पेशल' : 'Bihar'}</span>
            </button>
          </nav>

          {/* Right Action Icons & Controls */}
          <div className="flex items-center gap-1 sm:gap-2">
            {/* Search Trigger Button */}
            <button
              id="header-search-trigger-btn"
              onClick={() => setIsSearchModalOpen(true)}
              className="flex items-center gap-2 px-3 py-2 text-sm text-slate-500 bg-slate-100 dark:bg-slate-800 dark:text-slate-400 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              title="Search updates (Ctrl + K)"
            >
              <Search className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              <span className="hidden md:inline font-medium">
                {isHindi ? 'खोजें...' : 'Search...'}
              </span>
              <kbd className="hidden lg:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-500">
                ⌘K
              </kbd>
            </button>

            {/* Language Switcher Button */}
            <button
              id="lang-toggle-btn"
              onClick={toggleLanguage}
              className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-bold bg-slate-100 text-slate-800 hover:bg-blue-50 hover:text-blue-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-blue-950 dark:hover:text-blue-300 transition-colors"
              title={isHindi ? 'Switch to English' : 'हिंदी में बदलें'}
            >
              <Languages className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{language === 'hi' ? 'EN' : 'हिन्दी'}</span>
            </button>

            {/* Dark Mode Toggle */}
            <button
              id="theme-toggle-btn"
              onClick={toggleTheme}
              className="p-2 rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors"
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            >
              {theme === 'dark' ? (
                <Sun className="w-5 h-5 text-amber-400" />
              ) : (
                <Moon className="w-5 h-5 text-slate-600" />
              )}
            </button>

            {/* Bookmarks Icon */}
            <button
              id="bookmarks-btn"
              onClick={() => setActiveView({ type: 'bookmarks' })}
              className="relative p-2 rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors"
              title={isHindi ? 'सहेजे गए अपडेट (Bookmarks)' : 'Saved Bookmarks'}
            >
              <Bookmark className="w-5 h-5" />
              {bookmarks.length > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 bg-blue-600 text-white rounded-full text-[10px] font-bold flex items-center justify-center">
                  {bookmarks.length}
                </span>
              )}
            </button>

            {/* Post Manager / Admin */}
            <button
              id="admin-manager-btn"
              onClick={() => {
                if (isAdminAuthenticated) {
                  navigateToAdmin();
                } else {
                  promptAdminAuth(() => navigateToAdmin());
                }
              }}
              className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer ${
                isAdminAuthenticated
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-blue-600 border border-slate-200 dark:border-slate-700'
              }`}
              title={isAdminAuthenticated ? "Admin Dashboard (Logged In)" : "Admin Login / OTP Verification"}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{isAdminAuthenticated ? (isHindi ? 'एडमिन पैनल' : 'Admin Panel') : (isHindi ? 'एडमिन लॉगिन' : 'Admin Login')}</span>
            </button>

            {/* Mobile Menu Toggle */}
            <button
              id="mobile-menu-toggle-btn"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors"
              aria-label="Toggle navigation menu"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {isMobileMenuOpen && (
        <div className="lg:hidden bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 pt-2 pb-6 space-y-3 animate-in slide-in-from-top-2 duration-150">
          <div className="grid grid-cols-2 gap-2 pt-2">
            <button
              onClick={() => { navigateToHome(); setIsMobileMenuOpen(false); }}
              className="flex items-center gap-2 p-2.5 rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-semibold text-xs text-left"
            >
              <Sparkles className="w-4 h-4" />
              <span>{isHindi ? 'मुख्य पृष्ठ' : 'Home'}</span>
            </button>

            <button
              onClick={() => { handleCategoryClick('bihar'); }}
              className="flex items-center gap-2 p-2.5 rounded-lg bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300 font-bold text-xs text-left"
            >
              <Compass className="w-4 h-4" />
              <span>{isHindi ? 'बिहार अपडेट्स' : 'Bihar Updates'}</span>
            </button>
          </div>

          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1 pt-2">
            {isHindi ? 'प्रमुख श्रेणियां' : 'Main Categories'}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {CATEGORIES.slice(0, 8).map(cat => (
              <button
                key={cat.id}
                onClick={() => handleCategoryClick(cat.id)}
                className="flex items-center gap-2 p-2 rounded-xl text-left text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-850 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <div className={`p-1.5 rounded-lg flex items-center justify-center ${getCategoryBadgeClass(cat.id)}`}>
                  {getCategoryIcon(cat.icon)}
                </div>
                <span className="truncate font-semibold">{isHindi ? cat.labelHi : cat.labelEn}</span>
              </button>
            ))}
          </div>

          {/* Quick Tools & Admin in Mobile */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <button
              onClick={() => { setIsAgeCalcOpen(true); setIsMobileMenuOpen(false); }}
              className="flex-1 py-2 px-3 rounded-lg text-xs font-semibold bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300 flex items-center justify-center gap-1.5"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>{isHindi ? 'आयु कैलकुलेटर' : 'Age Calculator'}</span>
            </button>

            <button
              onClick={() => { 
                setIsMobileMenuOpen(false);
                if (isAdminAuthenticated) {
                  navigateToAdmin();
                } else {
                  promptAdminAuth(() => navigateToAdmin());
                }
              }}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
                isAdminAuthenticated
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{isAdminAuthenticated ? (isHindi ? 'एडमिन पैनल' : 'Admin Panel') : (isHindi ? 'एडमिन लॉगिन' : 'Admin Login')}</span>
            </button>
          </div>

          {/* Social Channels in Mobile */}
          <div className="pt-2 flex items-center justify-around bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-xl">
            <a href={SOCIAL_LINKS.youtube.url} target="_blank" rel="noopener noreferrer" className="text-red-600 p-1">
              <Youtube className="w-5 h-5" />
            </a>
            <a href={SOCIAL_LINKS.telegram.url} target="_blank" rel="noopener noreferrer" className="text-sky-500 p-1">
              <Send className="w-5 h-5" />
            </a>
            <a href={SOCIAL_LINKS.whatsapp.url} target="_blank" rel="noopener noreferrer" className="text-emerald-600 p-1">
              <MessageCircle className="w-5 h-5" />
            </a>
            <a href={SOCIAL_LINKS.instagram.url} target="_blank" rel="noopener noreferrer" className="text-pink-600 p-1">
              <Instagram className="w-5 h-5" />
            </a>
            <a href={SOCIAL_LINKS.facebook.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 p-1">
              <Facebook className="w-5 h-5" />
            </a>
          </div>
        </div>
      )}
    </header>
  );
};
