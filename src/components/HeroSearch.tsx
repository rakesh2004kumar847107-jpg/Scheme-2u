import React, { useState, useRef, useEffect } from 'react';
import { 
  Search, 
  Briefcase, 
  FileText, 
  Award, 
  GraduationCap, 
  Landmark, 
  Compass, 
  Cpu, 
  Calculator, 
  CheckSquare, 
  ArrowRight,
  Sparkles,
  ShieldCheck,
  X,
  Clock
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CategoryType } from '../types';

export const HeroSearch: React.FC = () => {
  const { 
    language, 
    navigateToCategory, 
    navigateToPost,
    setActiveView, 
    setIsAgeCalcOpen, 
    setIsSchemeFinderOpen, 
    posts 
  } = useApp();
  const [localQuery, setLocalQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const isHindi = language === 'hi';

  const queryTrimmed = localQuery.trim().toLowerCase();
  const queryTokens = queryTrimmed ? queryTrimmed.split(/\s+/).filter(Boolean) : [];

  const liveMatches = queryTrimmed
    ? posts.filter(p => {
        const text = [
          p.titleEn,
          p.titleHi,
          p.organizationEn,
          p.organizationHi,
          p.shortSummaryEn,
          p.shortSummaryHi,
          p.category,
          p.stateScope,
          p.advertisementNumber,
          ...(p.tags || []),
          ...(p.seoKeywords || [])
        ].join(' ').toLowerCase();

        return queryTokens.every(token => text.includes(token));
      }).slice(0, 5)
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

  const handleTagClick = (tag: string) => {
    setLocalQuery(tag);
    setIsDropdownOpen(false);
    setActiveView({ type: 'search', query: tag });
  };

  const handleSelectLivePost = (slug: string) => {
    setIsDropdownOpen(false);
    navigateToPost(slug);
  };

  const categoriesList: { 
    id: CategoryType; 
    labelEn: string; 
    labelHi: string; 
    icon: any; 
    gradient: string;
    glowShadow: string;
    cardBg?: string;
    ringColor: string;
  }[] = [
    { 
      id: 'jobs', 
      labelEn: 'Govt Jobs', 
      labelHi: 'सरकारी नौकरी', 
      icon: Briefcase, 
      gradient: 'from-blue-600 via-blue-700 to-indigo-900',
      glowShadow: 'shadow-[0_14px_30px_-4px_rgba(37,99,235,0.48),inset_0_2px_4px_rgba(255,255,255,0.7),inset_0_-2px_4px_rgba(0,0,0,0.3)]',
      cardBg: 'hover:bg-blue-50/70 dark:hover:bg-blue-950/40 hover:border-blue-400 dark:hover:border-blue-500',
      ringColor: 'hover:border-blue-500 dark:hover:border-blue-400'
    },
    { 
      id: 'admit-card', 
      labelEn: 'Admit Card', 
      labelHi: 'एडमिट कार्ड', 
      icon: FileText, 
      gradient: 'from-amber-500 via-orange-500 to-orange-700',
      glowShadow: 'shadow-[0_14px_30px_-4px_rgba(249,115,22,0.48),inset_0_2px_4px_rgba(255,255,255,0.7),inset_0_-2px_4px_rgba(0,0,0,0.3)]',
      cardBg: 'hover:bg-orange-50/70 dark:hover:bg-orange-950/40 hover:border-orange-400 dark:hover:border-orange-500',
      ringColor: 'hover:border-orange-500 dark:hover:border-orange-400'
    },
    { 
      id: 'results', 
      labelEn: 'Results', 
      labelHi: 'रिजल्ट', 
      icon: Award, 
      gradient: 'from-emerald-500 via-green-600 to-emerald-800',
      glowShadow: 'shadow-[0_14px_30px_-4px_rgba(16,185,129,0.48),inset_0_2px_4px_rgba(255,255,255,0.7),inset_0_-2px_4px_rgba(0,0,0,0.3)]',
      cardBg: 'hover:bg-emerald-50/70 dark:hover:bg-emerald-950/40 hover:border-emerald-400 dark:hover:border-emerald-500',
      ringColor: 'hover:border-emerald-500 dark:hover:border-emerald-400'
    },
    { 
      id: 'scholarships', 
      labelEn: 'Scholarships', 
      labelHi: 'छात्रवृत्ति', 
      icon: GraduationCap, 
      gradient: 'from-purple-600 via-violet-700 to-indigo-950',
      glowShadow: 'shadow-[0_14px_30px_-4px_rgba(147,51,234,0.48),inset_0_2px_4px_rgba(255,255,255,0.7),inset_0_-2px_4px_rgba(0,0,0,0.3)]',
      cardBg: 'hover:bg-purple-50/70 dark:hover:bg-purple-950/40 hover:border-purple-400 dark:hover:border-purple-500',
      ringColor: 'hover:border-purple-500 dark:hover:border-purple-400'
    },
    { 
      id: 'schemes', 
      labelEn: 'Govt Schemes', 
      labelHi: 'सरकारी योजनाएं', 
      icon: Landmark, 
      gradient: 'from-amber-400 via-yellow-500 to-amber-600',
      glowShadow: 'shadow-[0_14px_30px_-4px_rgba(234,179,8,0.48),inset_0_2px_4px_rgba(255,255,255,0.7),inset_0_-2px_4px_rgba(0,0,0,0.3)]',
      cardBg: 'hover:bg-yellow-50/70 dark:hover:bg-yellow-950/40 hover:border-yellow-400 dark:hover:border-yellow-500',
      ringColor: 'hover:border-yellow-500 dark:hover:border-yellow-400'
    },
    { 
      id: 'bihar', 
      labelEn: 'Bihar Special', 
      labelHi: 'बिहार विशेष', 
      icon: Compass, 
      gradient: 'from-red-600 via-rose-600 to-red-800',
      glowShadow: 'shadow-[0_14px_30px_-4px_rgba(225,29,72,0.48),inset_0_2px_4px_rgba(255,255,255,0.7),inset_0_-2px_4px_rgba(0,0,0,0.3)]',
      cardBg: 'hover:bg-rose-50/70 dark:hover:bg-rose-950/40 hover:border-rose-400 dark:hover:border-rose-500',
      ringColor: 'hover:border-rose-500 dark:hover:border-rose-400'
    },
    { 
      id: 'services', 
      labelEn: 'Online Services', 
      labelHi: 'ऑनलाइन सेवाएं', 
      icon: Cpu, 
      gradient: 'from-cyan-500 via-sky-600 to-blue-800',
      glowShadow: 'shadow-[0_14px_30px_-4px_rgba(6,182,212,0.48),inset_0_2px_4px_rgba(255,255,255,0.7),inset_0_-2px_4px_rgba(0,0,0,0.3)]',
      cardBg: 'hover:bg-cyan-50/70 dark:hover:bg-cyan-950/40 hover:border-cyan-400 dark:hover:border-cyan-500',
      ringColor: 'hover:border-cyan-500 dark:hover:border-cyan-400'
    },
    { 
      id: 'answer-key', 
      labelEn: 'Answer Key', 
      labelHi: 'उत्तर कुंजी', 
      icon: CheckSquare, 
      gradient: 'from-pink-500 via-fuchsia-600 to-rose-700',
      glowShadow: 'shadow-[0_14px_30px_-4px_rgba(217,70,239,0.48),inset_0_2px_4px_rgba(255,255,255,0.7),inset_0_-2px_4px_rgba(0,0,0,0.3)]',
      cardBg: 'hover:bg-pink-50/70 dark:hover:bg-pink-950/40 hover:border-pink-400 dark:hover:border-pink-500',
      ringColor: 'hover:border-pink-500 dark:hover:border-pink-400'
    }
  ];

  const trendingTags = [
    'Bihar Police',
    'BPSC TRE 4.0',
    'PM Kisan',
    'SSC GD 2026',
    'Kanya Utthan',
    'PMS Scholarship',
    'RTPS Bihar',
    'RRB NTPC'
  ];

  return (
    <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 pt-6 pb-7 px-4 sm:px-6">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Compact Hero Header with Official Scheme 2U Emblem Logo */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {/* Scheme 2U Official Brand Seal */}
            <div className="relative shrink-0 hidden sm:block">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-700 to-slate-950 text-white flex flex-col items-center justify-center font-black shadow-[0_8px_20px_rgba(37,99,235,0.45),inset_0_2px_3px_rgba(255,255,255,0.7)] border-2 border-amber-400 ring-2 ring-blue-500/25">
                <span className="text-xl font-black tracking-tighter text-amber-300 drop-shadow-md">S2U</span>
                <span className="text-[7.5px] font-black uppercase tracking-widest text-white/90 -mt-0.5">SCHEME</span>
              </div>
              <span className="absolute -bottom-1.5 -right-1 px-1.5 py-0.2 rounded-full bg-emerald-500 text-white text-[8px] font-black uppercase tracking-wider border border-white dark:border-slate-900 shadow-xs flex items-center gap-0.5">
                <ShieldCheck className="w-2.5 h-2.5" />
                <span>100% Verified</span>
              </span>
            </div>

            <div>
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                {isHindi ? (
                  <>
                    सरकारी योजनाएं एवं नौकरियों की <span className="text-blue-600 dark:text-blue-400">सटीक जानकारी</span>
                  </>
                ) : (
                  <>
                    Find Verified <span className="text-blue-600 dark:text-blue-400">Sarkari Schemes & Jobs</span>
                  </>
                )}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5 font-medium">
                {isHindi 
                  ? 'एडमिट कार्ड, रिजल्ट, छात्रवृत्ति, बिहार अपडेट्स एवं ऑनलाइन सेवाओं का 100% आधिकारिक स्रोत'
                  : 'Direct official links for Admit Cards, Results, Scholarships & Online Citizen Portals'}
              </p>
            </div>
          </div>

          {/* Search Bar with Instant Live Autocomplete Dropdown */}
          <div ref={searchContainerRef} className="w-full md:w-96 relative">
            <form onSubmit={handleSearchSubmit} className="relative">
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
                placeholder={isHindi ? "नौकरी, योजना, एडमिट कार्ड या रिजल्ट खोजें..." : "Search Jobs, Schemes, Admit Card, Result..."}
                className="w-full pl-10 pr-24 py-2.5 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-blue-600 dark:focus:border-blue-500 shadow-xs transition-colors"
                autoComplete="off"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              
              {localQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setLocalQuery('');
                    setIsDropdownOpen(false);
                  }}
                  className="absolute right-16 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-0.5"
                  title="Clear"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                id="hero-search-submit-btn"
                type="submit"
                className="absolute right-1.5 top-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer"
              >
                {isHindi ? 'खोजें' : 'Search'}
              </button>
            </form>

            {/* Instant Live Dropdown */}
            {isDropdownOpen && localQuery.trim() && (
              <div className="absolute top-full left-0 right-0 mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100 max-h-96 flex flex-col">
                <div className="px-3 py-2 bg-slate-50 dark:bg-slate-850 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-bold text-slate-500">
                  <span>{isHindi ? `सुझाव (${liveMatches.length})` : `Matches (${liveMatches.length})`}</span>
                  <span className="text-[10px] text-blue-600 dark:text-blue-400">{isHindi ? 'क्लिक करके देखें' : 'Click to open'}</span>
                </div>

                <div className="overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {liveMatches.length > 0 ? (
                    liveMatches.map(post => (
                      <div
                        key={post.id}
                        onClick={() => handleSelectLivePost(post.slug)}
                        className="p-3 hover:bg-blue-50/70 dark:hover:bg-blue-950/40 cursor-pointer transition-colors flex items-start justify-between gap-2 group"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 uppercase">
                              {post.category}
                            </span>
                            <span className="text-[10px] text-slate-400 font-semibold truncate">
                              {isHindi ? post.organizationHi : post.organizationEn}
                            </span>
                          </div>
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-1">
                            {isHindi ? post.titleHi : post.titleEn}
                          </h4>
                          {post.importantDates?.applicationLastDate && (
                            <p className="text-[10.5px] text-red-600 dark:text-red-400 font-medium mt-0.5 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              <span>{isHindi ? `अंतिम तिथि: ${post.importantDates.applicationLastDate}` : `Last Date: ${post.importantDates.applicationLastDate}`}</span>
                            </p>
                          )}
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 shrink-0 mt-1 transition-transform group-hover:translate-x-0.5" />
                      </div>
                    ))
                  ) : (
                    <div className="p-4 text-center text-xs text-slate-500 font-medium">
                      {isHindi ? 'कोई तुरंत पोस्ट नहीं मिली। सर्च पेज पर विस्तृत खोज करें।' : 'No direct matches. Press Enter for full search.'}
                    </div>
                  )}
                </div>

                <div className="p-2 bg-slate-50 dark:bg-slate-850 border-t border-slate-100 dark:border-slate-800">
                  <button
                    onClick={handleSearchSubmit}
                    className="w-full py-1.5 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>{isHindi ? `"${localQuery}" के सभी परिणाम देखें` : `View all results for "${localQuery}"`}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Trending Searches Tags */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
          <span className="font-bold text-slate-600 dark:text-slate-400 shrink-0 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-amber-500" />
            {isHindi ? 'ट्रेंडिंग:' : 'Trending:'}
          </span>
          {trendingTags.map((tag, idx) => (
            <button
              key={idx}
              onClick={() => handleTagClick(tag)}
              className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-300 dark:hover:bg-blue-950 dark:hover:text-blue-300 text-slate-700 dark:text-slate-300 font-bold text-xs shrink-0 border border-slate-200 dark:border-slate-700 transition-all cursor-pointer shadow-2xs"
            >
              {tag}
            </button>
          ))}
        </div>

        {/* Professional Education Portal 3D Category Cards Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 sm:gap-3.5 pt-2">
          {categoriesList.map((cat) => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                id={`cat-card-${cat.id}`}
                onClick={() => navigateToCategory(cat.id)}
                className={`group relative flex flex-col items-center justify-center p-4 sm:p-4.5 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-800/95 border-2 border-slate-200/90 dark:border-slate-700/90 ${cat.cardBg} ${cat.ringColor} shadow-md hover:shadow-xl dark:hover:shadow-slate-950/80 hover:-translate-y-1.5 transition-all duration-300 text-center cursor-pointer min-h-[155px] sm:min-h-[175px]`}
              >
                {/* 3D Elevated Icon Box - 20% Larger, Symmetrical & Premium Educational Aesthetic */}
                <div className={`relative w-18 h-18 sm:w-20 sm:h-20 lg:w-20 lg:h-20 rounded-2xl sm:rounded-[22px] bg-gradient-to-br ${cat.gradient} ${cat.glowShadow} flex items-center justify-center mb-3 group-hover:scale-108 group-hover:rotate-1 transition-all duration-300 transform-gpu shrink-0 border border-white/25`}>
                  {/* Top 3D Specular Light Sheen */}
                  <div className="absolute inset-x-2 top-1 h-6 bg-gradient-to-b from-white/70 to-transparent rounded-t-xl pointer-events-none" />
                  {/* Inner Rim Light */}
                  <div className="absolute inset-0 rounded-2xl sm:rounded-[22px] ring-1 ring-inset ring-white/50 pointer-events-none" />
                  {/* 3D Solid Icon - 20% Bigger, Sharp & High Legibility */}
                  <Icon className="w-9 h-9 sm:w-10 sm:h-10 lg:w-10 lg:h-10 text-white drop-shadow-[0_4px_6px_rgba(0,0,0,0.55)] relative z-10 transition-transform duration-300 group-hover:scale-110" />
                </div>

                {/* Category Label Primary & Secondary - Educational Typography */}
                <div className="w-full space-y-0.5">
                  <span className="text-[13px] sm:text-sm font-black text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 block leading-snug truncate">
                    {isHindi ? cat.labelHi : cat.labelEn}
                  </span>
                  <span className="text-[10.5px] sm:text-[11.5px] font-semibold text-slate-500 dark:text-slate-400 block truncate">
                    {isHindi ? cat.labelEn : cat.labelHi}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Quick Utility Banners (Age Eligibility & Scheme Finder) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div 
            onClick={() => setIsAgeCalcOpen(true)}
            className="flex items-center justify-between p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 cursor-pointer hover:bg-amber-50 hover:border-amber-300 transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500 text-white font-bold flex items-center justify-center shadow-xs">
                <Calculator className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xs font-bold text-amber-950 dark:text-amber-200">
                  {isHindi ? 'सरकारी नौकरी आयु कैलकुलेटर' : 'Sarkari Job Age Calculator'}
                </h2>
                <p className="text-[11px] font-medium text-amber-900/80 dark:text-amber-300/70">
                  {isHindi ? 'कट-ऑफ तिथि के अनुसार अपनी सटीक आयु और छूट जांचें' : 'Check exact age and category relaxation as on cutoff date'}
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
          </div>

          <div 
            onClick={() => setIsSchemeFinderOpen(true)}
            className="flex items-center justify-between p-3.5 rounded-2xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/60 cursor-pointer hover:bg-blue-50 hover:border-blue-300 transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center shadow-xs">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xs font-bold text-blue-950 dark:text-blue-200">
                  {isHindi ? 'स्मार्ट योजना व छात्रवृत्ति खोजक' : 'Smart Scheme & Scholarship Finder'}
                </h2>
                <p className="text-[11px] font-medium text-blue-900/80 dark:text-blue-300/70">
                  {isHindi ? 'योग्यता व श्रेणी अनुसार अपने लिए लागू योजनाएं देखें' : 'Find eligible schemes & grants matching your profile'}
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
          </div>
        </div>
      </div>
    </div>
  );
};
