import React, { useState, useMemo, useEffect } from 'react';
import { 
  Search, 
  ArrowLeft, 
  SlidersHorizontal, 
  X, 
  Sparkles, 
  Briefcase, 
  FileText, 
  Award, 
  GraduationCap, 
  Landmark, 
  Compass, 
  Cpu, 
  CheckSquare,
  Building2,
  Calendar,
  AlertCircle
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PostCard } from './PostCard';
import { CategoryType } from '../types';
import { CATEGORIES } from '../data/categories';
import { parseValidDateMs } from '../utils/postDisplay';

interface SearchResultsViewProps {
  initialQuery?: string;
}

export const SearchResultsView: React.FC<SearchResultsViewProps> = ({ initialQuery = '' }) => {
  const {
    language,
    posts,
    hasMorePublicPosts,
    isLoadingMorePublicPosts,
    loadMorePublicPosts,
    navigateToHome
  } = useApp();
  const isHindi = language === 'hi';

  const [query, setQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState<CategoryType | 'all'>('all');
  const [selectedScope, setSelectedScope] = useState<'All' | 'Bihar' | 'Central'>('All');
  const [selectedYear, setSelectedYear] = useState<'all' | '2026' | '2025'>('all');
  const [sortBy, setSortBy] = useState<'relevance' | 'newest' | 'closing-soon'>('relevance');

  // Keep internal query state synced whenever initialQuery prop updates from Header/Hero/Modal
  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  // Quick suggestion tags
  const popularKeywords = [
    'Bihar Police',
    'BPSC 70th',
    'PM Kisan',
    'SSC GD',
    'Kanya Utthan',
    'Medhasoft',
    'RTPS',
    'Admit Card',
    'Railway NTPC',
    'Patna High Court',
    'Post Matric',
    'Diesel Anudan'
  ];

  // Helper to normalize strings for robust comparison
  const normalize = (str: string) =>
    (str || '')
      .toLowerCase()
      .replace(/[\-_/\\.,;:()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  // Advanced Search and Match Logic
  const filteredPosts = useMemo(() => {
    const rawQ = normalize(query);
    const queryTokens = rawQ ? rawQ.split(' ').filter(Boolean) : [];

    let list = posts.filter(post => {
      // Category filter
      if (selectedCategory !== 'all') {
        if (selectedCategory === 'bihar') {
          if (post.category !== 'bihar' && post.stateScope !== 'Bihar') return false;
        } else if (selectedCategory === 'central') {
          if (post.stateScope !== 'Central' && post.stateScope !== 'All India') return false;
        } else if (post.category !== selectedCategory) {
          return false;
        }
      }

      // State Scope filter
      if (selectedScope !== 'All') {
        if (selectedScope === 'Bihar' && post.stateScope !== 'Bihar') return false;
        if (selectedScope === 'Central' && post.stateScope !== 'Central' && post.stateScope !== 'All India') return false;
      }

      // Year filter
      if (selectedYear !== 'all') {
        if (String(post.year || 2026) !== selectedYear) return false;
      }

      // If no search query, match all that passed filters
      if (queryTokens.length === 0) return true;

      // Comprehensive search corpus
      const searchCorpus = normalize([
        post.titleEn,
        post.titleHi,
        post.postNameEn,
        post.postNameHi,
        post.organizationEn,
        post.organizationHi,
        post.department,
        post.shortSummaryEn,
        post.shortSummaryHi,
        post.slug,
        post.category,
        post.stateScope,
        post.advertisementNumber,
        post.primarySourceName,
        post.subcategory || '',
        post.totalVacanciesOrAmount || '',
        ...(post.eligibility || []).map(e => `${e.postName || ''} ${e.qualification || ''} ${e.eligibilityEn || ''} ${e.eligibilityHi || ''}`),
        ...(post.tags || []),
        ...(post.seoKeywords || [])
      ].join(' '));

      // Match: Check if every query token or the full query is in the corpus
      if (searchCorpus.includes(rawQ)) return true;
      return queryTokens.every(token => searchCorpus.includes(token));
    });

    // Sorting
    if (sortBy === 'newest') {
      list.sort((a, b) => {
        const dateA = parseValidDateMs(a.lastUpdated || a.lastVerifiedDate) ?? 0;
        const dateB = parseValidDateMs(b.lastUpdated || b.lastVerifiedDate) ?? 0;
        return dateB - dateA;
      });
    } else if (sortBy === 'closing-soon') {
      list.sort((a, b) => {
        const dateA = a.importantDates?.applicationLastDate || '9999';
        const dateB = b.importantDates?.applicationLastDate || '9999';
        return dateA.localeCompare(dateB);
      });
    } else {
      // Relevance sort: exact title or keyword matches come first
      if (queryTokens.length > 0) {
        list.sort((a, b) => {
          const aTitle = normalize(a.titleEn + ' ' + a.titleHi + ' ' + (a.postNameEn || '') + ' ' + (a.postNameHi || ''));
          const bTitle = normalize(b.titleEn + ' ' + b.titleHi + ' ' + (b.postNameEn || '') + ' ' + (b.postNameHi || ''));
          const aScore = (aTitle.includes(rawQ) ? 10 : 0) + queryTokens.filter(t => aTitle.includes(t)).length;
          const bScore = (bTitle.includes(rawQ) ? 10 : 0) + queryTokens.filter(t => bTitle.includes(t)).length;
          return bScore - aScore;
        });
      }
    }

    return list;
  }, [posts, query, selectedCategory, selectedScope, selectedYear, sortBy]);

  const handleClear = () => {
    setQuery('');
    setSelectedCategory('all');
    setSelectedScope('All');
    setSelectedYear('all');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Top Breadcrumb & Back Navigation */}
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          onClick={navigateToHome}
          className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isHindi ? 'मुख्य पृष्ठ पर वापस जाएं' : 'Back to Home'}</span>
        </button>
        <span className="text-xs text-slate-500 font-semibold">
          Scheme 2 U Search Engine
        </span>
      </div>

      {/* Main Search Header Bar */}
      <div className="bg-gradient-to-r from-blue-50/80 via-indigo-50/50 to-slate-50 dark:from-slate-850 dark:via-slate-900 dark:to-slate-850 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-7 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-blue-600 text-white flex items-center gap-1">
                <Search className="w-3 h-3" />
                {isHindi ? 'सर्च परिणाम' : 'Search Portal'}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">
                {filteredPosts.length} {isHindi ? 'परिणाम उपलब्ध' : 'Matches Found'}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 dark:text-white">
              {query.trim() ? (
                <>
                  {isHindi ? 'खोज:' : 'Search:'} <span className="text-blue-600 dark:text-blue-400">"{query}"</span>
                </>
              ) : (
                isHindi ? 'सभी सरकारी अपडेट्स खोजें' : 'Search All Sarkari Updates'
              )}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5 font-medium">
              {isHindi 
                ? 'सरकारी नौकरी, योजनाएं, एडमिट कार्ड, रिजल्ट एवं छात्रवृत्ति से संबंधित आधिकारिक जानकारी तुरंत खोजें।'
                : 'Instantly find verified government jobs, schemes, admit cards, results, and scholarships.'}
            </p>
          </div>

          {/* Search Box Input */}
          <div className="w-full md:w-96">
            <div className="relative">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isHindi ? "कीवर्ड, पद या विभाग का नाम टाइप करें..." : "Type keyword, job title or department..."}
                className="w-full pl-10 pr-10 py-3 bg-white dark:bg-slate-800 border-2 border-blue-500/40 dark:border-blue-400/40 focus:border-blue-600 dark:focus:border-blue-400 rounded-2xl text-sm font-semibold text-slate-900 dark:text-white placeholder-slate-400 shadow-sm focus:outline-hidden transition-all"
                autoFocus
              />
              <Search className="w-4 h-4 text-blue-600 dark:text-blue-400 absolute left-3.5 top-3.5" />
              {query && (
                <button
                  onClick={() => setQuery('')}
                  className="absolute right-3 top-3 p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                  title="Clear"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Popular Trending Suggestions Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-1 pb-0.5 text-xs no-scrollbar">
          <span className="text-slate-500 dark:text-slate-400 font-bold shrink-0 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            {isHindi ? 'सुझाव:' : 'Popular:'}
          </span>
          {popularKeywords.map((kw, i) => (
            <button
              key={i}
              onClick={() => setQuery(kw)}
              className={`px-3 py-1 rounded-xl text-xs font-semibold shrink-0 transition-all border cursor-pointer ${
                query.toLowerCase() === kw.toLowerCase()
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50'
              }`}
            >
              {kw}
            </button>
          ))}
        </div>
      </div>

      {/* Filter and Sorting Controls Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3.5 shadow-2xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar flex-1">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {isHindi ? 'सभी श्रेणियां' : 'All Categories'}
            </button>
            {CATEGORIES.map(cat => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all shrink-0 cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {isHindi ? cat.labelHi : cat.labelEn}
              </button>
            ))}
          </div>

          {/* Clear Filter Button */}
          {(selectedCategory !== 'all' || selectedScope !== 'All' || selectedYear !== 'all' || query) && (
            <button
              onClick={handleClear}
              className="text-xs text-red-600 dark:text-red-400 font-bold hover:underline shrink-0 flex items-center gap-1 self-end lg:self-auto cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>{isHindi ? 'फ़िल्टर हटाएं' : 'Reset Filters'}</span>
            </button>
          )}
        </div>

        {/* Secondary Sub-filters: Scope, Year & Sort */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            {/* Scope Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-semibold">{isHindi ? 'क्षेत्र:' : 'Scope:'}</span>
              {(['All', 'Bihar', 'Central'] as const).map(scope => (
                <button
                  key={scope}
                  onClick={() => setSelectedScope(scope)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                    selectedScope === scope
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {scope === 'All' ? (isHindi ? 'सभी' : 'All') : scope === 'Bihar' ? (isHindi ? 'बिहार' : 'Bihar') : (isHindi ? 'केंद्रीय / ऑल इंडिया' : 'Central')}
                </button>
              ))}
            </div>

            {/* Year Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-semibold">{isHindi ? 'वर्ष:' : 'Year:'}</span>
              {(['all', '2026', '2025'] as const).map(yr => (
                <button
                  key={yr}
                  onClick={() => setSelectedYear(yr)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                    selectedYear === yr
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {yr === 'all' ? (isHindi ? 'सभी वर्ष' : 'All Years') : yr}
                </button>
              ))}
            </div>
          </div>

          {/* Sort By Dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-semibold">{isHindi ? 'क्रमबद्ध करें:' : 'Sort:'}</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs font-bold text-slate-700 dark:text-slate-300 focus:outline-hidden cursor-pointer"
            >
              <option value="relevance">{isHindi ? 'सर्वाधिक प्रासंगिक' : 'Most Relevant'}</option>
              <option value="newest">{isHindi ? 'नवीनतम अपडेट' : 'Newest First'}</option>
              <option value="closing-soon">{isHindi ? 'अंतिम तिथि नजदीक' : 'Closing Soon'}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results Header Summary */}
      <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-400 px-1">
        <span>
          {isHindi 
            ? `${filteredPosts.length} परिणाम मिले ${query ? `"${query}" के लिए` : ''}`
            : `Showing ${filteredPosts.length} results ${query ? `for "${query}"` : ''}`}
        </span>
        {filteredPosts.length > 0 && (
          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
            ✓ 100% {isHindi ? 'सत्यापित आधिकारिक स्रोत' : 'Verified Official Sources'}
          </span>
        )}
      </div>

      {/* Posts Cards Grid */}
      {filteredPosts.length > 0 ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {filteredPosts.map(post => (
              <PostCard key={post.id} post={post} layout="standard" />
            ))}
          </div>
          {hasMorePublicPosts && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={isLoadingMorePublicPosts}
                onClick={() => loadMorePublicPosts()}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-extrabold text-[#0B235B] dark:text-yellow-300 shadow-xs cursor-pointer disabled:opacity-60"
              >
                {isLoadingMorePublicPosts
                  ? (isHindi ? 'और अपडेट लोड हो रहे हैं...' : 'Loading more updates...')
                  : (isHindi ? 'और अपडेट देखें (Load More)' : 'Load More Updates')}
              </button>
            </div>
          )}
        </>
      ) : (
        /* Empty State */
        <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-800 rounded-3xl p-10 sm:p-14 text-center space-y-4 shadow-xs">
          <div className="w-16 h-16 rounded-3xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto shadow-inner">
            <Search className="w-8 h-8" />
          </div>

          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
              {isHindi ? 'कोई मेल खाता परिणाम नहीं मिला' : 'No Matching Updates Found'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 font-medium">
              {isHindi 
                ? 'कृपया वर्तनी (spelling) जांचें, या नीचे दिए गए लोकप्रिय कीवर्ड्स में से किसी एक पर क्लिक करें।'
                : 'Please check the spelling or try searching with different keywords.'}
            </p>
          </div>

          <div className="pt-2">
            <span className="text-xs font-bold text-slate-400 block mb-2">
              {isHindi ? 'लोकप्रिय खोज सुझाव:' : 'Try searching for:'}
            </span>
            <div className="flex flex-wrap justify-center gap-2 max-w-lg mx-auto">
              {['Bihar Police', 'PM Kisan', 'SSC GD', 'Kanya Utthan', 'BPSC', 'RTPS'].map(tag => (
                <button
                  key={tag}
                  onClick={() => setQuery(tag)}
                  className="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 text-blue-700 dark:text-blue-300 font-bold text-xs border border-blue-200 dark:border-blue-900/60 transition-colors cursor-pointer"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4">
            <button
              onClick={handleClear}
              className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
            >
              {isHindi ? 'सभी अपडेट्स देखें' : 'View All Updates'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
