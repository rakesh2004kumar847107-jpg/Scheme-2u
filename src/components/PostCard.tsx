import React from 'react';
import {
  Calendar,
  Share2,
  Bookmark,
  ArrowRight,
  Clock
} from 'lucide-react';
import { PostItem, ComputedStatus } from '../types';
import { useApp } from '../context/AppContext';
import { getCategoryById } from '../data/categories';

interface PostCardProps {
  post: PostItem;
  layout?: 'compact' | 'standard' | 'minimal';
}

export const PostCard: React.FC<PostCardProps> = ({ post, layout = 'standard' }) => {
  const { language, navigateToPost, toggleBookmark, isBookmarked, showToast } = useApp();
  const isHindi = language === 'hi';
  const categoryInfo = getCategoryById(post.category);
  const bookmarked = isBookmarked(post.id);

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    const shareUrl = `${window.location.origin}/#post/${post.slug}`;
    if (navigator.share) {
      navigator
        .share({
          title: isHindi ? post.titleHi : post.titleEn,
          text: `${isHindi ? post.titleHi : post.titleEn} - Scheme 2U`,
          url: shareUrl
        })
        .catch(() => {});
    } else {
      navigator.clipboard.writeText(shareUrl);
      showToast(isHindi ? 'लिंक कॉपी हो गया!' : 'Link copied to clipboard!');
    }
  };

  const handleBookmarkClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleBookmark(post.id);
  };

  const getStatusText = (status?: ComputedStatus) => {
    switch (status) {
      case 'LAST_DATE_NEAR':
        return { label: isHindi ? 'अंतिम तिथि नजदीक' : 'Last Date Near', cls: 'text-red-600 dark:text-red-400' };
      case 'ADMIT_CARD':
        return { label: isHindi ? 'एडमिट कार्ड जारी' : 'Admit Card Out', cls: 'text-blue-700 dark:text-blue-400' };
      case 'RESULT':
        return { label: isHindi ? 'रिजल्ट घोषित' : 'Result Declared', cls: 'text-emerald-700 dark:text-emerald-400' };
      case 'ANSWER_KEY':
        return { label: isHindi ? 'उत्तर कुंजी' : 'Answer Key', cls: 'text-blue-700 dark:text-blue-400' };
      case 'UPCOMING':
        return { label: isHindi ? 'आगामी' : 'Upcoming', cls: 'text-amber-700 dark:text-amber-400' };
      default:
        return { label: isHindi ? 'सक्रिय' : 'Active', cls: 'text-emerald-700 dark:text-emerald-400' };
    }
  };

  const statusInfo = getStatusText(post.computedStatus);
  const categoryLabel = categoryInfo ? (isHindi ? categoryInfo.labelHi.split(' (')[0] : categoryInfo.labelEn) : post.category;
  const displayDate = post.lastUpdated || post.postedDate || '2026';

  if (layout === 'compact') {
    return (
      <article
        onClick={() => navigateToPost(post.slug)}
        className="group py-3.5 px-4 flex items-start justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-blue-600 dark:hover:border-blue-500 transition-colors cursor-pointer"
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-1.5 flex-wrap text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-blue-800 dark:text-blue-300">{categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[180px]">{isHindi ? post.organizationHi : post.organizationEn}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{displayDate}</span>
          </div>

          <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2 group-hover:text-blue-700 dark:group-hover:text-yellow-300 transition-colors">
            {isHindi ? post.titleHi : post.titleEn}
          </h3>

          <div className="flex items-center gap-3 flex-wrap text-xs pt-0.5">
            {post.importantDates?.applicationLastDate ? (
              <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-semibold tabular-nums">
                <Clock className="w-3 h-3" />
                {isHindi ? `अंतिम तिथि: ${post.importantDates.applicationLastDate}` : `Last Date: ${post.importantDates.applicationLastDate}`}
              </span>
            ) : (
              <span className={`font-semibold ${statusInfo.cls}`}>{statusInfo.label}</span>
            )}
            <span className="inline-flex items-center gap-1 font-bold text-blue-700 dark:text-blue-400 group-hover:translate-x-0.5 transition-transform">
              <span>{isHindi ? 'Read More' : 'Read More'}</span>
              <ArrowRight className="w-3 h-3" />
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleBookmarkClick}
          className={`p-1.5 rounded-lg shrink-0 transition-colors cursor-pointer ${
            bookmarked ? 'text-blue-700 dark:text-yellow-400' : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
          aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark post'}
          title={bookmarked ? 'Saved' : 'Save'}
        >
          <Bookmark className="w-4 h-4" fill={bookmarked ? 'currentColor' : 'none'} />
        </button>
      </article>
    );
  }

  return (
    <article
      id={`post-card-${post.id}`}
      onClick={() => navigateToPost(post.slug)}
      className="group flex flex-col justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 hover:border-blue-600 dark:hover:border-blue-500 hover:shadow-md transition-all cursor-pointer"
    >
      <div className="space-y-2.5">
        {/* Clean unboxed metadata row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap text-xs text-slate-500 dark:text-slate-400 min-w-0">
            <span className="font-bold text-blue-800 dark:text-blue-300">{categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{displayDate}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${statusInfo.cls}`}>{statusInfo.label}</span>
          </div>

          <div className="flex items-center gap-0.5 shrink-0 -mt-1 -mr-1">
            <button
              type="button"
              onClick={handleShare}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Share"
              title="Share"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleBookmarkClick}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                bookmarked
                  ? 'text-blue-700 dark:text-yellow-400 bg-blue-50 dark:bg-blue-950/60'
                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark'}
              title="Bookmark"
            >
              <Bookmark className="w-3.5 h-3.5" fill={bookmarked ? 'currentColor' : 'none'} />
            </button>
          </div>
        </div>

        {/* Title */}
        <h3 className="text-[15px] sm:text-base font-bold text-slate-900 dark:text-white leading-snug line-clamp-2 group-hover:text-blue-700 dark:group-hover:text-yellow-300 transition-colors">
          {isHindi ? post.titleHi : post.titleEn}
        </h3>

        {/* Summary */}
        <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
          {isHindi ? post.shortSummaryHi : post.shortSummaryEn}
        </p>
      </div>

      {/* Footer Info Line */}
      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
        <div className="min-w-0">
          {post.importantDates?.applicationLastDate ? (
            <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-semibold tabular-nums truncate">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isHindi ? 'अंतिम तिथि: ' : 'Last Date: '}
                {post.importantDates.applicationLastDate}
              </span>
            </span>
          ) : (
            <span className="text-slate-600 dark:text-slate-400 font-medium truncate block">
              {isHindi ? post.organizationHi : post.organizationEn}
            </span>
          )}
        </div>

        <span className="inline-flex items-center gap-1 font-bold text-blue-700 dark:text-yellow-400 group-hover:translate-x-0.5 transition-transform whitespace-nowrap shrink-0">
          <span>{isHindi ? 'Read More' : 'Read More'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </article>
  );
};
