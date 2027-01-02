import React from 'react';
import {
  Calendar,
  Share2,
  ArrowRight,
  Clock
} from 'lucide-react';
import { PostItem, ComputedStatus } from '../types';
import { useApp } from '../context/AppContext';
import { getCategoryById } from '../data/categories';
import { getPostDateInfo } from '../utils/postDisplay';

interface PostCardProps {
  post: PostItem;
  layout?: 'compact' | 'standard' | 'minimal';
}

export const PostCard: React.FC<PostCardProps> = ({ post, layout = 'standard' }) => {
  const { language, navigateToPost, showToast } = useApp();
  const isHindi = language === 'hi';
  const categoryInfo = getCategoryById(post.category);

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    const shareUrl = `${window.location.origin}/post/${encodeURIComponent(post.slug)}`;
    if (navigator.share) {
      navigator
        .share({
          title: isHindi ? post.titleHi : post.titleEn,
          text: `${isHindi ? post.titleHi : post.titleEn} - Scheme 2U`,
          url: shareUrl
        })
        .catch(() => {});
    } else {
      const done = () => showToast(isHindi ? 'लिंक कॉपी हो गया!' : 'Link copied to clipboard!');
      const fallback = () => {
        try {
          const ta = document.createElement('textarea');
          ta.value = shareUrl;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          const ok = document.execCommand('copy');
          document.body.removeChild(ta);
          if (ok) done();
        } catch {
          // ignore
        }
      };
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(shareUrl).then(done).catch(fallback);
      } else {
        fallback();
      }
    }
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
      case 'CLOSED':
        return { label: isHindi ? 'समाप्त' : 'Closed', cls: 'text-slate-500 dark:text-slate-400' };
      default:
        return { label: isHindi ? 'सक्रिय' : 'Active', cls: 'text-emerald-700 dark:text-emerald-400' };
    }
  };

  const statusInfo = getStatusText(post.computedStatus);
  const categoryLabel = categoryInfo ? (isHindi ? categoryInfo.labelHi.split(' (')[0] : categoryInfo.labelEn) : post.category;
  const title = (isHindi ? post.titleHi : post.titleEn) || post.titleEn || post.titleHi;
  const summary = (isHindi ? post.shortSummaryHi : post.shortSummaryEn) || post.shortSummaryEn || post.shortSummaryHi || '';
  const organization = (isHindi ? post.organizationHi : post.organizationEn) || post.organizationEn || post.organizationHi || '';
  const lastDate = post.importantDates?.applicationLastDate?.trim() || '';
  const readMoreLabel = isHindi ? 'पूरी जानकारी' : 'Read More';
  const shareLabel = isHindi ? 'शेयर करें' : 'Share';

  const dateInfo = getPostDateInfo({
    publishedDate: post.postedDate,
    updatedDate: post.lastUpdated
  });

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

  if (layout === 'compact') {
    return (
      <article
        onClick={() => navigateToPost(post.slug)}
        className="group w-full min-w-0 py-3.5 px-4 flex flex-col justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-blue-600 dark:hover:border-blue-500 transition-colors cursor-pointer"
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center gap-x-2 gap-y-1 flex-wrap text-[11px] text-slate-500 dark:text-slate-400 min-w-0">
            <span className="font-bold text-blue-800 dark:text-blue-300 break-words">{categoryLabel}</span>
            {badgeEl}
            {organization && (
              <span className="truncate max-w-[180px] text-slate-500 dark:text-slate-400">{organization}</span>
            )}
          </div>

          <h3 className="text-[14.5px] font-extrabold text-slate-900 dark:text-white leading-snug line-clamp-2 break-words group-hover:text-blue-700 dark:group-hover:text-yellow-300 transition-colors">
            {title}
          </h3>

          {(dateInfo.hasPublishedDate || dateInfo.hasDistinctUpdatedDate) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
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
                <span className="font-medium text-slate-600 dark:text-slate-300">
                  {isHindi ? 'अपडेट: ' : 'Updated: '}
                  {dateInfo.updatedDate}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs min-w-0">
          {lastDate ? (
            <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-bold tabular-nums min-w-0 truncate">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {isHindi ? `अंतिम तिथि: ${lastDate}` : `Last Date: ${lastDate}`}
              </span>
            </span>
          ) : (
            <span className={`font-semibold truncate ${statusInfo.cls}`}>{statusInfo.label}</span>
          )}
          <span className="inline-flex items-center gap-1 font-extrabold text-[#0B235B] dark:text-yellow-400 whitespace-nowrap shrink-0 group-hover:translate-x-0.5 transition-transform">
            <span>{readMoreLabel}</span>
            <ArrowRight className="w-3 h-3" />
          </span>
        </div>
      </article>
    );
  }

  return (
    <article
      id={`post-card-${post.id}`}
      onClick={() => navigateToPost(post.slug)}
      className="group w-full min-w-0 h-full flex flex-col justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 hover:border-blue-600 dark:hover:border-blue-500 hover:shadow-md transition-all cursor-pointer"
    >
      <div className="space-y-2.5 min-w-0">
        {/* Category, optional verified freshness badge & share action */}
        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap text-[11px] min-w-0">
            <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950 text-blue-800 dark:text-blue-300 border border-blue-100 dark:border-blue-900/60 font-bold break-words">
              {categoryLabel}
            </span>
            {badgeEl}
            <span className={`font-semibold ${statusInfo.cls}`}>{statusInfo.label}</span>
          </div>

          <div className="flex items-center shrink-0 -mt-1 -mr-1">
            <button
              type="button"
              onClick={handleShare}
              className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label={shareLabel}
              title={shareLabel}
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Title */}
        <h3 className="text-[15.5px] sm:text-[17px] font-extrabold text-slate-900 dark:text-white leading-snug line-clamp-2 break-words group-hover:text-blue-700 dark:group-hover:text-yellow-300 transition-colors">
          {title}
        </h3>

        {/* Summary */}
        {summary && (
          <p className="text-xs sm:text-[13.5px] text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2 sm:line-clamp-3 break-words">
            {summary}
          </p>
        )}

        {/* Distinct Published & Updated dates */}
        {(dateInfo.hasPublishedDate || dateInfo.hasDistinctUpdatedDate) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums pt-0.5">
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
              <span className="font-medium text-slate-600 dark:text-slate-300">
                {isHindi ? 'अपडेट: ' : 'Updated: '}
                {dateInfo.updatedDate}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Pinned Footer: Deadline (distinct from publication date) + Action */}
      <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2.5 text-xs min-w-0">
        <div className="min-w-0 flex-1">
          {lastDate ? (
            <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-bold tabular-nums min-w-0 max-w-full">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {isHindi ? 'अंतिम तिथि: ' : 'Last Date: '}
                {lastDate}
              </span>
            </span>
          ) : (
            <span className="text-slate-600 dark:text-slate-400 font-medium truncate block">
              {organization}
            </span>
          )}
        </div>

        <span className="inline-flex items-center gap-1 font-extrabold text-[#0B235B] dark:text-yellow-400 group-hover:translate-x-0.5 transition-transform whitespace-nowrap shrink-0">
          <span>{readMoreLabel}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </span>
      </div>
    </article>
  );
};
