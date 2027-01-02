import React, { useState } from 'react';
import { Clock, ShieldCheck, ZoomIn } from 'lucide-react';
import { ORIGINAL_PRESENTER_ASSET_PATH } from '../utils/localAssets';
import { formatFirestoreDate, type CmsPost } from '../types/cms';
import { isMissingConfirmationText } from '../utils/postStructure';
import { cleanPublicDateField, cleanPublicText } from '../utils/publicContentCleaner';
import { parseValidDateMs } from '../utils/postDisplay';

/**
 * Permanent Scheme 2U Brand Design System Tokens
 * Colors strictly anchored to:
 * - Navy: #0B235B (Deep Navy: #071535)
 * - White: #FFFFFF
 * - Yellow (Highlights): #FACC15
 */
export const SCHEME2U_DESIGN = {
  sectionTitle:
    'text-lg sm:text-xl font-extrabold text-[#0B235B] flex items-center gap-2 pb-2.5 border-b-2 border-[#E2E8F0]',
  card: 'rounded-2xl border border-[#CBD5E1] bg-white overflow-hidden',
  navyHeaderBar:
    'px-4 py-3 bg-[#0B235B] text-white text-xs sm:text-sm font-extrabold flex items-center justify-between gap-2',
  highlightBadge:
    'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#FACC15] text-[#071535] text-[11px] font-extrabold',
  introBox:
    'p-4 sm:p-5 rounded-xl bg-[#F8FAFC] border-l-4 border-[#FACC15] border-y border-r border-[#E2E8F0] shadow-xs space-y-1.5',
  tableHeaderRow:
    'bg-[#0B235B] text-white border-b border-[#071535]',
  paragraphText:
    'text-[15.5px] sm:text-[16.5px] text-black leading-[1.85] break-words'
} as const;

const HERO_PRESENTER_BANNER_PHOTO =
  '/assets/aistudio/file_000000006908821183350f9a9c065704_734b3b7f.png';

export interface Scheme2uPresenterBannerProps {
  title: string;
  badgeLabel?: string;
  subline?: string;
  isHindi?: boolean;
  tagline?: string;
  /** Optional verified topic-specific 1280×720 banner URL (must already pass doesBannerMatchTopic) */
  verifiedTopicBannerUrl?: string;
  bannerWidth?: number;
  bannerHeight?: number;
  imageAltText?: string;
  onBrandClick?: () => void;
  onZoom?: () => void;
  onBannerError?: () => void;
}

/**
 * Permanent Scheme 2U #1 Presenter Banner (16:9 canvas on desktop, responsive on mobile).
 * STRICT PRESENTER PHOTO INTEGRITY:
 * - Reuses the exact Home Page Hero Banner presenter photo (1536×1024, 3:2 ratio).
 * - Uses object-contain with zero crop, zero zoom, zero stretch, zero distortion.
 * - Photo fills the prominent right panel (~62–64% width) so the presenter is large & clear.
 */
export const Scheme2uPresenterBanner: React.FC<Scheme2uPresenterBannerProps> = ({
  title,
  badgeLabel,
  subline,
  isHindi = true,
  tagline,
  verifiedTopicBannerUrl,
  bannerWidth = 1280,
  bannerHeight = 720,
  imageAltText,
  onBrandClick,
  onZoom,
  onBannerError
}) => {
  const [presenterFailed, setPresenterFailed] = useState(false);

  // If a custom topic-verified 1280×720 banner exists (NOT a mismatched editorial JPG), show it cleanly
  if (verifiedTopicBannerUrl) {
    return (
      <figure className="no-print space-y-2" data-section="presenter-banner">
        <button
          type="button"
          onClick={onZoom}
          className={`group relative w-full aspect-video rounded-2xl border-2 border-[#0B235B]/30 bg-[#071535] overflow-hidden block shadow-md ${
            onZoom ? 'cursor-zoom-in' : 'cursor-default'
          }`}
          aria-label={isHindi ? 'बैनर बड़ा करके देखें' : 'Zoom featured banner'}
        >
          <img
            src={verifiedTopicBannerUrl}
            width={bannerWidth}
            height={bannerHeight}
            alt={imageAltText || title}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={onBannerError}
            className="w-full h-full object-contain object-center block"
          />
          {onZoom && (
            <span className="no-print opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#071535]/85 text-[#FACC15] text-[11px] font-bold">
              <ZoomIn className="w-3.5 h-3.5" />
              <span>{isHindi ? 'ज़ूम' : 'Zoom'}</span>
            </span>
          )}
        </button>
        {imageAltText?.trim() && (
          <figcaption className="text-xs text-[#374151] text-center">
            {imageAltText}
          </figcaption>
        )}
      </figure>
    );
  }

  const activePhotoSrc = presenterFailed
    ? ORIGINAL_PRESENTER_ASSET_PATH
    : HERO_PRESENTER_BANNER_PHOTO;

  return (
    <section
      aria-label="Scheme 2U Presenter Banner"
      data-section="presenter-banner"
      className="no-print relative w-full md:aspect-video md:min-h-[380px] overflow-hidden rounded-2xl bg-gradient-to-br from-[#071535] via-[#0B235B] to-[#0F2E75] text-white border-2 border-[#0B235B] shadow-md flex items-center"
    >
      {/* Top & bottom permanent Scheme 2U yellow accent strips */}
      <div className="absolute top-0 inset-x-0 h-1.5 bg-[#FACC15]" aria-hidden="true" />
      <div className="absolute bottom-0 inset-x-0 h-1 bg-[#FACC15]" aria-hidden="true" />

      {/* Subtle ambient glow & architectural dot texture */}
      <div
        className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#FACC15]/14 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 right-12 w-80 h-80 rounded-full bg-[#FACC15]/12 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.06] bg-[radial-gradient(#FFFFFF_1px,transparent_1px)] [background-size:22px_22px]"
        aria-hidden="true"
      />

      <div className="relative w-full md:h-full md:min-h-0 px-3.5 py-4 sm:px-5 sm:py-4 lg:px-6 lg:py-4 flex flex-col md:flex-row items-center md:items-stretch justify-between gap-3.5 sm:gap-4 lg:gap-5">
        {/* LEFT: Filled, high-contrast bold editorial topic column */}
        <div className="w-full md:w-[39%] lg:w-[40%] min-w-0 md:min-h-0 text-center md:text-left flex flex-col justify-between gap-3 py-0.5 order-2 md:order-1">
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
            {onBrandClick ? (
              <button
                type="button"
                onClick={onBrandClick}
                className="text-lg sm:text-xl lg:text-2xl font-extrabold tracking-tight text-white leading-none cursor-pointer hover:opacity-95 transition-opacity"
              >
                SCHEME <span className="text-[#FACC15]">2U</span>
              </button>
            ) : (
              <span className="text-lg sm:text-xl lg:text-2xl font-extrabold tracking-tight text-white leading-none">
                SCHEME <span className="text-[#FACC15]">2U</span>
              </span>
            )}
            <span className={SCHEME2U_DESIGN.highlightBadge}>
              {badgeLabel || (isHindi ? 'सरकारी अपडेट' : 'Official Update')}
            </span>
          </div>

          <div className="space-y-2.5 sm:space-y-3 my-auto">
            <h2 className="text-xl sm:text-2xl md:text-[22px] lg:text-[27px] xl:text-[31px] font-extrabold text-white leading-[1.3] py-0.5 md:border-l-4 md:border-[#FACC15] md:pl-3.5 [text-wrap:balance] break-words line-clamp-4">
              {title}
            </h2>

            <div className="inline-flex max-w-full items-center gap-2 px-3 py-1.5 sm:py-2 rounded-xl bg-white/10 border border-white/20 text-[11px] sm:text-xs font-semibold text-white/95">
              <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FACC15] shrink-0" />
              <span className="break-words line-clamp-2">
                {subline ||
                  (isHindi
                    ? 'पात्रता • महत्वपूर्ण तिथियाँ • आधिकारिक लिंक'
                    : 'Eligibility • Important Dates • Official Links')}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-white/20 flex flex-col md:items-start items-center gap-0.5">
            <p className="text-[11px] sm:text-xs font-extrabold text-[#FACC15] leading-tight">
              {isHindi ? 'आधिकारिक स्रोत आधारित जानकारी' : 'Official Source-Based Updates'}
            </p>
            <p className="text-[10.5px] sm:text-[11px] font-semibold text-white/85 leading-tight">
              {tagline || 'Bihar First · All India Second'}
            </p>
          </div>
        </div>

        {/* RIGHT: Exact Home Page Hero Banner Photo (3:2 uncropped) framed cleanly with balanced top/bottom strips */}
        <div className="w-full md:w-[59%] lg:w-[58%] min-w-0 md:min-h-0 shrink-0 order-1 md:order-2 flex flex-col justify-between gap-2">
          <div className="hidden md:flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#071535]/75 border border-[#FACC15]/35 text-[11px] font-bold">
            <span className="text-[#FACC15] truncate">
              ● {isHindi ? 'Scheme 2U · आधिकारिक पोर्टल' : 'Scheme 2U · Official Portal'}
            </span>
            <span className="text-white/90 shrink-0">
              {isHindi ? 'बिहार व भारत अपडेट' : 'Bihar & India Updates'}
            </span>
          </div>

          <div className="w-full aspect-[3/2] rounded-2xl p-1 bg-gradient-to-br from-[#FACC15] via-white to-[#EAB308] shadow-[0_14px_34px_-10px_rgba(2,8,23,0.78)] my-auto">
            <div className="w-full h-full rounded-[12px] overflow-hidden bg-[#071535] flex items-center justify-center">
              <img
                src={activePhotoSrc}
                width={presenterFailed ? 1200 : 1536}
                height={presenterFailed ? 1440 : 1024}
                onError={() => {
                  if (!presenterFailed) setPresenterFailed(true);
                }}
                alt="Founder and Presenter of Scheme 2U"
                referrerPolicy="no-referrer"
                fetchPriority="high"
                loading="eager"
                className="w-full h-full object-contain object-center block"
              />
            </div>
          </div>

          <div className="hidden md:flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#071535]/75 border border-[#FACC15]/35 text-[11px] font-bold">
            <span className="text-white/95 truncate">
              {isHindi ? 'पात्रता • महत्वपूर्ण तिथियाँ • आवेदन प्रक्रिया' : 'Eligibility • Dates • Apply Process'}
            </span>
            <span className="text-[#FACC15] shrink-0">@Scheme2U</span>
          </div>
        </div>
      </div>
    </section>
  );
};

export interface LatestUpdateEntry {
  id: string;
  dateLabel: string;
  title: string;
  detail?: string;
  sortMs: number;
  isLatest?: boolean;
}

/**
 * Builds truthful Latest Updates entries strictly from real article dates & edit/source history.
 * Never fabricates fake news or placeholder dates. Sorted newest-first.
 */
export function buildLatestUpdateEntries(
  post: Partial<CmsPost>,
  isHindi: boolean
): LatestUpdateEntry[] {
  const entries: LatestUpdateEntry[] = [];
  const pushIfValid = (
    id: string,
    rawDate: string | undefined | null,
    title: string,
    detail?: string
  ) => {
    const cleanDate = cleanPublicDateField(formatFirestoreDate(rawDate) || (rawDate || '').trim()).cleaned;
    if (!cleanDate || isMissingConfirmationText(cleanDate)) return;
    const ms = parseValidDateMs(cleanDate);
    if (ms === null && !/\d{4}|\d{1,2}\s*[A-Za-z\u0900-\u097f]/.test(cleanDate)) return;
    const cleanDetail = detail ? cleanPublicText(detail, { fieldKind: 'summary' }).cleaned.trim() : '';
    entries.push({
      id,
      dateLabel: cleanDate,
      title,
      detail: cleanDetail || undefined,
      sortMs: ms ?? 0
    });
  };

  if (post.sourceChangeSummary?.trim()) {
    const cleanChangeSummary = cleanPublicText(post.sourceChangeSummary.trim(), { fieldKind: 'summary' }).cleaned.trim();
    if (cleanChangeSummary) {
      pushIfValid(
        'source-change',
        post.lastSourceCheckAt || post.lastVerifiedDate || formatFirestoreDate(post.updatedAt) || new Date().toISOString().split('T')[0],
        isHindi ? 'आधिकारिक स्रोत परिवर्तन अपडेट' : 'Official Source Change Update',
        cleanChangeSummary.slice(0, 260)
      );
    }
  }

  pushIfValid(
    'result-date',
    post.resultDate,
    isHindi ? 'परिणाम (Result) सूचना तिथि' : 'Result Release Date'
  );
  pushIfValid(
    'admit-card-date',
    post.admitCardDate,
    isHindi ? 'एडमिट कार्ड तिथि' : 'Admit Card Date'
  );
  pushIfValid(
    'exam-date',
    post.examDate,
    isHindi ? 'परीक्षा तिथि' : 'Exam Date'
  );
  pushIfValid(
    'last-date',
    post.applicationLastDate,
    isHindi ? 'आवेदन की अंतिम तिथि' : 'Application Last Date'
  );
  pushIfValid(
    'start-date',
    post.applicationStartDate,
    isHindi ? 'आवेदन प्रारंभ तिथि' : 'Application Start Date'
  );
  pushIfValid(
    'verified-date',
    post.lastVerifiedDate,
    isHindi ? 'आधिकारिक स्रोत सत्यापन किया गया' : 'Official Source Verified'
  );
  pushIfValid(
    'updated-at',
    formatFirestoreDate(post.updatedAt),
    isHindi ? 'लेख की जानकारी अपडेट की गई' : 'Article Information Updated'
  );
  pushIfValid(
    'published-at',
    formatFirestoreDate(post.publishedAt),
    isHindi ? 'Scheme 2U पर प्रकाशित' : 'Published on Scheme 2U'
  );

  // Add older edit history entries (preserve history without cluttering main page)
  if (Array.isArray(post.editHistory)) {
    post.editHistory
      .slice()
      .reverse()
      .slice(0, 12)
      .forEach((h, idx) => {
        if (!h?.timestamp || !h?.action) return;
        const labelMap: Record<string, { hi: string; en: string }> = {
          PUBLISH: { hi: 'आधिकारिक रूप से प्रकाशित', en: 'Published Live' },
          UPDATE_LIVE: { hi: 'लाइव लेख अपडेट किया गया', en: 'Live Article Updated' },
          AI_DRAFT: { hi: 'आधिकारिक स्रोत से लेख तैयार', en: 'Draft Generated from Source' },
          CREATE: { hi: 'लेख जोड़ा गया', en: 'Article Created' },
          EDIT: { hi: 'विवरण संशोधित किया गया', en: 'Details Revised' }
        };
        const mapped = labelMap[h.action];
        if (!mapped) return;
        pushIfValid(
          `hist-${idx}-${h.timestamp}`,
          h.timestamp,
          isHindi ? mapped.hi : mapped.en
        );
      });
  }

  // Deduplicate by (dateLabel + title)
  const seen = new Set<string>();
  const unique = entries.filter((e) => {
    const key = `${e.dateLabel}|${e.title}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  unique.sort((a, b) => b.sortMs - a.sortMs);
  if (unique.length > 0) {
    unique[0].isLatest = true;
  }
  return unique;
}

export interface LatestUpdatesSectionProps {
  entries: LatestUpdateEntry[];
  isHindi?: boolean;
}

/**
 * Dedicated Internally Scrollable Latest Updates Section (Permanent Position #5).
 * - Fixed max height with smooth vertical scrolling (Android touch-scroll friendly).
 * - Newest updates on top, older updates accessible by scrolling inside the box.
 */
export const LatestUpdatesSection: React.FC<LatestUpdatesSectionProps> = ({
  entries,
  isHindi = true
}) => {
  if (!entries || entries.length === 0) return null;

  return (
    <section
      id="sec-latest-updates"
      data-section="latest-updates"
      aria-label={isHindi ? 'ताज़ा अपडेट (Latest Updates)' : 'Latest Updates'}
      className={`${SCHEME2U_DESIGN.card} scroll-mt-24`}
    >
      <div className={SCHEME2U_DESIGN.navyHeaderBar}>
        <span className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#FACC15] shrink-0" />
          <span>{isHindi ? 'ताज़ा अपडेट (Latest Updates)' : 'Latest Updates'}</span>
        </span>
        <span className="text-[11px] font-bold text-[#FACC15] tabular-nums">
          {entries.length} {isHindi ? 'अपडेट' : 'updates'}
        </span>
      </div>

      {/* Internal scrollable timeline container — prevents page bloat on mobile & desktop */}
      <div
        role="region"
        aria-label={isHindi ? 'ताज़ा अपडेट सूची (स्क्रॉल करें)' : 'Scrollable Latest Updates list'}
        tabIndex={0}
        className="max-h-[240px] sm:max-h-[280px] overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] touch-pan-y divide-y divide-[#E2E8F0] bg-white focus:outline-hidden focus:ring-2 focus:ring-inset focus:ring-[#FACC15]"
      >
        {entries.map((item) => (
          <div
            key={item.id}
            className={`px-4 py-3 flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-3.5 ${
              item.isLatest
                ? 'bg-[#FACC15]/15 border-l-4 border-[#FACC15]'
                : 'bg-white'
            }`}
          >
            <span
              className={`shrink-0 inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-extrabold tabular-nums w-fit ${
                item.isLatest
                  ? 'bg-[#FACC15] text-[#071535]'
                  : 'bg-[#0B235B] text-white'
              }`}
            >
              {item.dateLabel}
            </span>
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-sm font-bold text-[#0B235B] leading-snug break-words">
                {item.title}
                {item.isLatest && (
                  <span className="ml-2 inline-block text-[10px] font-extrabold uppercase tracking-wider text-[#071535] bg-[#FACC15] px-1.5 py-0.5 rounded">
                    {isHindi ? 'नवीनतम' : 'LATEST'}
                  </span>
                )}
              </p>
              {item.detail && (
                <p className="text-xs text-[#374151] leading-relaxed break-words">
                  {item.detail}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
