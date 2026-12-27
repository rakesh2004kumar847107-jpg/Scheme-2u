import React, { useState } from 'react';
import {
  ChevronRight,
  ArrowLeft,
  Search,
  ExternalLink,
  CheckCircle2,
  ShieldCheck
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CategoryType } from '../types';
import { getCategoryById } from '../data/categories';
import { getTopicPage, filterPostsForTopic } from '../data/topicPages';
import { PostCard } from './PostCard';

interface CategoryViewProps {
  category: CategoryType;
}

export const CategoryView: React.FC<CategoryViewProps> = ({ category }) => {
  const {
    language,
    posts,
    hasMorePublicPosts,
    isLoadingMorePublicPosts,
    loadMorePublicPosts,
    navigateToHome,
    navigateToCategory
  } = useApp();
  const isHindi = language === 'hi';
  const topicPage = getTopicPage(category);
  const categoryInfo = getCategoryById(category);

  const [searchFilter, setSearchFilter] = useState('');
  const [selectedScope, setSelectedScope] = useState<'All' | 'Bihar' | 'Central'>('All');

  const baseTitle = topicPage
    ? isHindi
      ? topicPage.titleHi
      : topicPage.titleEn
    : categoryInfo
    ? isHindi
      ? categoryInfo.labelHi
      : categoryInfo.labelEn
    : category;

  const baseDescription = topicPage
    ? isHindi
      ? topicPage.descriptionHi
      : topicPage.descriptionEn
    : categoryInfo
    ? isHindi
      ? categoryInfo.descriptionHi
      : categoryInfo.descriptionEn
    : '';

  // Base filtered posts (supports both standard categories and new topic pages)
  const rawPosts = topicPage
    ? filterPostsForTopic(posts, topicPage)
    : posts.filter((post) => {
        if (category === 'bihar') return post.stateScope === 'Bihar';
        if (category === 'central') return post.stateScope === 'Central';
        if (category === 'all') return true;
        return post.category === category;
      });

  const filteredPosts = rawPosts.filter((post) => {
    if (selectedScope === 'Bihar' && post.stateScope !== 'Bihar') return false;
    if (selectedScope === 'Central' && post.stateScope !== 'Central') return false;

    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      return (
        post.titleEn.toLowerCase().includes(q) ||
        post.titleHi.toLowerCase().includes(q) ||
        post.organizationEn.toLowerCase().includes(q) ||
        post.organizationHi.toLowerCase().includes(q) ||
        (post.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    }

    return true;
  });

  const relatedLinks: { id: CategoryType; label: string }[] =
    topicPage?.group === 'services'
      ? [
          { id: 'aadhaar', label: 'Aadhaar' },
          { id: 'pan-card', label: 'PAN Card' },
          { id: 'voter-id', label: 'Voter ID' },
          { id: 'ration-card', label: 'Ration Card' },
          { id: 'ayushman-bharat', label: 'Ayushman Bharat' },
          { id: 'rtps', label: 'RTPS' },
          { id: 'e-shram', label: 'E-Shram' }
        ]
      : topicPage?.group === 'scholarships'
      ? [
          { id: 'scholarships', label: 'All Scholarships' },
          { id: 'pms-scholarship', label: 'PMS Scholarship' },
          { id: 'nsp-scholarship', label: 'NSP Scholarship' },
          { id: 'kanya-utthan', label: 'Kanya Utthan' }
        ]
      : topicPage?.group === 'education'
      ? [
          { id: 'education', label: 'Education' },
          { id: 'bihar-board', label: 'Bihar Board' },
          { id: 'university', label: 'University Updates' },
          { id: 'lnmu', label: 'LNMU' },
          { id: 'deled', label: 'DElEd' }
        ]
      : topicPage?.group === 'agriculture'
      ? [
          { id: 'agriculture', label: 'Agriculture' },
          { id: 'farmer-schemes', label: 'Farmer Schemes' },
          { id: 'schemes', label: 'All Schemes' }
        ]
      : [
          { id: 'latest-jobs', label: 'Latest Jobs' },
          { id: 'bihar-jobs', label: 'Bihar Jobs' },
          { id: 'central-jobs', label: 'Central Jobs' },
          { id: 'admit-card', label: 'Admit Card' },
          { id: 'results', label: 'Results' },
          { id: 'answer-key', label: 'Answer Key' }
        ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
        <button
          type="button"
          onClick={navigateToHome}
          className="hover:text-blue-700 dark:hover:text-yellow-400 font-semibold cursor-pointer"
        >
          {isHindi ? 'Home' : 'Home'}
        </button>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <span className="font-semibold text-slate-900 dark:text-white">{baseTitle}</span>
      </nav>

      {/* Navy / Royal Blue Category Header */}
      <section className="rounded-2xl bg-gradient-to-br from-[#071535] via-[#0B235B] to-[#1740A0] text-white p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <p className="text-xs font-semibold text-yellow-300 tracking-wide">
              Scheme 2U · {filteredPosts.length} {isHindi ? 'अपडेट उपलब्ध' : 'Updates Available'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug">
              {baseTitle}
            </h1>
            {baseDescription && (
              <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed">
                {baseDescription}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {topicPage?.officialPortalUrl && (
              <a
                href={topicPage.officialPortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-[#071535] text-xs font-extrabold transition-colors whitespace-nowrap"
              >
                <span>{isHindi ? 'आधिकारिक पोर्टल खोलें' : 'Official Portal'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={navigateToHome}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/12 hover:bg-white/20 border border-white/25 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isHindi ? 'होम' : 'Back Home'}</span>
            </button>
          </div>
        </div>

        {/* Highlights row (for dedicated service / scholarship pages) */}
        {topicPage?.highlights && topicPage.highlights.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            {topicPage.highlights.map((hl, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-xl bg-white/10 border border-white/15"
              >
                <p className="text-[11px] font-medium text-blue-200">
                  {isHindi ? hl.labelHi : hl.labelEn}
                </p>
                <p className="text-sm font-bold text-white mt-0.5">
                  {isHindi ? hl.valueHi : hl.valueEn}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Quick Related Navigation */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/15">
          {relatedLinks.map((rl) => (
            <button
              key={rl.id}
              type="button"
              onClick={() => navigateToCategory(rl.id)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                category === rl.id
                  ? 'bg-yellow-400 text-[#071535]'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              {rl.label}
            </button>
          ))}
        </div>
      </section>

      {/* Step-by-step official guidance block when available */}
      {topicPage?.stepsEn && topicPage.stepsEn.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-blue-700 dark:text-yellow-400" />
              <span>{isHindi ? 'ऑनलाइन आवेदन / उपयोग कैसे करें' : 'How to Apply / Use Online'}</span>
            </h2>
            {topicPage.officialPortalUrl && (
              <a
                href={topicPage.officialPortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-bold text-blue-700 dark:text-yellow-400 hover:underline inline-flex items-center gap-1"
              >
                <span>{topicPage.officialPortalName}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
          <ol className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
            {(isHindi && topicPage.stepsHi ? topicPage.stepsHi : topicPage.stepsEn).map((step, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Search & Scope Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder={isHindi ? 'इस पेज में खोजें...' : 'Filter updates in this section...'}
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-blue-600"
          />
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/80 dark:bg-slate-800 self-start sm:self-auto">
          {(['All', 'Bihar', 'Central'] as const).map((scope) => (
            <button
              key={scope}
              type="button"
              onClick={() => setSelectedScope(scope)}
              className={`px-3 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                selectedScope === scope
                  ? 'bg-[#0B235B] text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {scope === 'All' ? (isHindi ? 'सभी' : 'All') : scope === 'Bihar' ? (isHindi ? 'बिहार' : 'Bihar') : (isHindi ? 'केंद्र' : 'Central')}
            </button>
          ))}
        </div>
      </div>

      {/* Posts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredPosts.map((post) => (
          <PostCard key={post.id} post={post} layout="standard" />
        ))}
      </div>

      {/* Cursor-Based Load More */}
      {hasMorePublicPosts && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            disabled={isLoadingMorePublicPosts}
            onClick={() => loadMorePublicPosts()}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-white hover:bg-blue-50 border border-slate-300 text-xs font-extrabold text-[#0B235B] shadow-xs cursor-pointer disabled:opacity-60"
          >
            {isLoadingMorePublicPosts
              ? (isHindi ? 'और अपडेट लोड हो रहे हैं...' : 'Loading more updates...')
              : (isHindi ? 'और अपडेट देखें (Load More)' : 'Load More Updates')}
          </button>
        </div>
      )}

      {/* Empty State */}
      {filteredPosts.length === 0 && (
        <div className="text-center py-14 bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 space-y-3">
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
            {isHindi ? 'इस फ़िल्टर से संबंधित कोई अपडेट नहीं मिला।' : 'No updates found matching your filter.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchFilter('');
              setSelectedScope('All');
            }}
            className="text-xs font-bold text-blue-700 dark:text-yellow-400 hover:underline cursor-pointer"
          >
            {isHindi ? 'फ़िल्टर साफ़ करें' : 'Clear Filters'}
          </button>
        </div>
      )}
    </div>
  );
};
