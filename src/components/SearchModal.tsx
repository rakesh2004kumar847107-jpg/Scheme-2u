import React, { useState, useEffect } from 'react';
import { Search, X, Clock, ArrowRight, Sparkles, ExternalLink, Briefcase, FileText, Award, Landmark } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const SearchModal: React.FC = () => {
  const { 
    language, 
    isSearchModalOpen, 
    setIsSearchModalOpen, 
    posts, 
    navigateToPost, 
    setActiveView 
  } = useApp();
  const [query, setQuery] = useState('');
  const isHindi = language === 'hi';

  // Keyboard shortcut listener (Ctrl+K or Cmd+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchModalOpen(true);
      }
      if (e.key === 'Escape' && isSearchModalOpen) {
        setIsSearchModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSearchModalOpen, setIsSearchModalOpen]);

  if (!isSearchModalOpen) return null;

  const queryTrimmed = query.trim().toLowerCase();
  const queryTokens = queryTrimmed ? queryTrimmed.split(/\s+/).filter(Boolean) : [];

  const results = queryTrimmed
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
      })
    : posts.slice(0, 6);

  const handleSelectPost = (slug: string) => {
    navigateToPost(slug);
    setIsSearchModalOpen(false);
    setQuery('');
  };

  const handleViewAllResults = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (query.trim()) {
      setActiveView({ type: 'search', query: query.trim() });
      setIsSearchModalOpen(false);
      setQuery('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-4 pt-12 sm:pt-20 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label={isHindi ? 'खोज विंडो' : 'Search updates'}
      onClick={() => setIsSearchModalOpen(false)}
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[84vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <form onSubmit={handleViewAllResults} className="px-3.5 py-3 sm:p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2.5 sm:gap-3 min-w-0">
          <Search className="w-5 h-5 text-[#0B235B] dark:text-yellow-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isHindi ? 'नौकरी, योजना, एडमिट कार्ड, रिजल्ट खोजें...' : 'Search Jobs, Schemes, Admit Cards, Results...'}
            className="flex-1 min-w-0 bg-transparent text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden"
            autoComplete="off"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="px-2 py-1 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              {isHindi ? 'साफ़ करें' : 'Clear'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsSearchModalOpen(false)}
            aria-label={isHindi ? 'खोज बंद करें' : 'Close search'}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </form>

        {/* Quick Tag Suggestions */}
        <div className="px-3.5 sm:px-4 py-2.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto text-xs">
          <span className="text-slate-500 dark:text-slate-400 font-bold shrink-0">{isHindi ? 'त्वरित:' : 'Quick:'}</span>
          {['Bihar Police', 'PM Kisan', 'SSC GD', 'Kanya Utthan', 'BPSC 70th', 'RTPS'].map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setQuery(tag)}
              className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#0B235B] dark:hover:border-yellow-400 hover:text-[#0B235B] dark:hover:text-yellow-300 font-semibold text-[11px] shrink-0 transition-colors cursor-pointer whitespace-nowrap"
            >
              {tag}
            </button>
          ))}
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-2">
          <div className="text-[11px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">
            {query.trim()
              ? isHindi
                ? `परिणाम (${results.length})`
                : `Search Results (${results.length})`
              : isHindi
              ? 'ताज़ा एवं लोकप्रिय अपडेट्स'
              : 'Trending & Recent Updates'}
          </div>

          {results.map((post) => (
            <button
              key={post.id}
              type="button"
              onClick={() => handleSelectPost(post.slug)}
              className="group w-full text-left flex items-center justify-between gap-3 p-3 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 hover:border-[#0B235B] dark:hover:border-yellow-400 hover:bg-blue-50/40 dark:hover:bg-blue-950/20 active:scale-[0.99] cursor-pointer transition-all focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-700 dark:focus-visible:ring-yellow-400"
            >
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950 text-[#0B235B] dark:text-blue-300 border border-blue-100 dark:border-blue-900/60">
                    {post.category.toUpperCase()}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold truncate max-w-full">
                    {isHindi ? post.organizationHi : post.organizationEn}
                  </span>
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#0B235B] dark:group-hover:text-yellow-300 transition-colors line-clamp-2 break-words leading-snug">
                  {isHindi ? post.titleHi : post.titleEn}
                </h4>
                {post.importantDates?.applicationLastDate && (
                  <p className="text-[11px] text-red-600 dark:text-red-400 font-semibold mt-1 tabular-nums">
                    {isHindi
                      ? `अंतिम तिथि: ${post.importantDates.applicationLastDate}`
                      : `Last Date: ${post.importantDates.applicationLastDate}`}
                  </p>
                )}
              </div>

              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0B235B] dark:group-hover:text-yellow-400 shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </button>
          ))}

          {results.length === 0 && (
            <div className="p-8 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {isHindi
                ? 'कोई परिणाम नहीं मिला। कृपया अन्य शब्द खोजें।'
                : 'No matching results found. Try searching another keyword.'}
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="px-3.5 sm:px-4 py-3 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          {query.trim() ? (
            <button
              type="button"
              onClick={() => handleViewAllResults()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0B235B] hover:bg-blue-800 text-white rounded-lg font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{isHindi ? 'सभी परिणाम सर्च पेज पर देखें' : 'View full search page'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <span>
              {isHindi ? 'बंद करने के लिए ' : 'Press '}
              <kbd className="font-mono bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                ESC
              </kbd>
              {isHindi ? ' दबाएं' : ' to close'}
            </span>
          )}
          <span className="font-bold text-[#0B235B] dark:text-yellow-400">Scheme 2U Search</span>
        </div>
      </div>
    </div>
  );
};
