import React, { useMemo, useState } from 'react';
import {
  Youtube,
  Instagram,
  Send,
  MessageCircle,
  ExternalLink,
  Clock,
  FolderOpen,
  Sparkles,
  Mail,
  ChevronRight,
  ClipboardList,
  FileText,
  Compass,
  Info
} from 'lucide-react';
import { CmsPost, SiteSettings, formatFirestoreDate, isSafeHttpUrl } from '../types/cms';
import { CategoryType } from '../types';
import { CATEGORIES, getCategoryById } from '../data/categories';
import { SOCIAL_LINKS } from '../data/social';
import { parseValidDateMs } from '../utils/postDisplay';
import { getPostProfileType, isMissingConfirmationText } from '../utils/postStructure';
import { stripRawMarkdownSymbols } from '../utils/markdownRenderer';

const PRESENTER_PRIMARY_SRC = '/assets/aistudio/file_000000006908821183350f9a9c065704_734b3b7f.png';
const PRESENTER_FALLBACK_SRC = '/images/scheme2u-founder.png';

const IMPORTANT_SIDEBAR_CATEGORIES: CategoryType[] = [
  'latest-jobs',
  'bihar-jobs',
  'schemes',
  'bihar-yojana',
  'scholarships',
  'admit-card',
  'results',
  'education',
  'university',
  'services'
];

interface PostSidebarProps {
  currentPost: CmsPost;
  allPublishedPosts: CmsPost[];
  relatedPosts: CmsPost[];
  isHindi: boolean;
  siteSettings: SiteSettings;
  onNavigatePost: (slug: string) => void;
  onNavigateCategory: (category: CategoryType) => void;
}

const SidebarPostThumbnail: React.FC<{ src?: string; alt: string }> = ({ src, alt }) => {
  const [failed, setFailed] = useState(false);
  if (!isSafeHttpUrl(src) || failed) {
    return (
      <div className="w-16 h-12 rounded-lg bg-[#0B235B]/90 dark:bg-slate-800 flex items-center justify-center shrink-0">
        <span className="text-[11px] font-extrabold text-yellow-400 tracking-tight">S2U</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-16 h-12 rounded-lg object-cover bg-slate-100 dark:bg-slate-800 shrink-0"
    />
  );
};

function deriveApplicationStatus(
  post: CmsPost,
  isHindi: boolean
): { label: string; toneClass: string } {
  const lastRaw = post.applicationLastDate?.trim() || '';
  const startRaw = post.applicationStartDate?.trim() || '';
  const now = Date.now();
  const lastMs = parseValidDateMs(lastRaw);
  const startMs = parseValidDateMs(startRaw);

  if (lastMs !== null) {
    if (lastMs + 86400000 < now) {
      return {
        label: isHindi ? 'आवेदन अवधि समाप्त (अंतिम तिथि बीत चुकी)' : 'Application Window Closed',
        toneClass: 'text-slate-600 dark:text-slate-400'
      };
    }
    if (startMs !== null && startMs > now) {
      return {
        label: isHindi ? 'आवेदन शीघ्र शुरू होगा' : 'Starting Soon',
        toneClass: 'text-amber-700 dark:text-yellow-400'
      };
    }
    return {
      label: isHindi ? 'आवेदन सक्रिय (अंतिम तिथि जाँचें)' : 'Active (Check Last Date)',
      toneClass: 'text-emerald-700 dark:text-emerald-400'
    };
  }

  if (post.verificationStatus === 'verified') {
    return {
      label: isHindi ? 'आधिकारिक पोर्टल पर स्थिति जाँचें' : 'Check Status on Official Portal',
      toneClass: 'text-[#0B235B] dark:text-sky-400'
    };
  }

  return {
    label: isHindi ? 'आधिकारिक पुष्टि लंबित' : 'Confirmation Pending',
    toneClass: 'text-amber-700 dark:text-yellow-400'
  };
}

function getNextStageSteps(post: CmsPost, isHindi: boolean): string[] {
  const type = getPostProfileType(post.category);
  if (type === 'scholarship') {
    return isHindi
      ? [
          'आवेदन सबमिट कर Receipt सुरक्षित रखें',
          'Institute / College Verification की स्थिति देखें',
          'District / State स्तर से स्वीकृति जांचें',
          'NPCI/DBT आधार लिंक्ड खाते में Payment Status ट्रैक करें'
        ]
      : [
          'Save submission receipt',
          'Track Institute / College Verification',
          'Check District / State level approval',
          'Track DBT payment status in Aadhaar-seeded account'
        ];
  }
  if (type === 'job') {
    return isHindi
      ? [
          'आवेदन संख्या और PDF फॉर्म सुरक्षित रखें',
          'आधिकारिक पोर्टल पर Admit Card नोटिस देखें',
          'परीक्षा व Answer Key अपडेट जांचें',
          'Result और Document Verification (DV) की प्रतीक्षा करें'
        ]
      : [
          'Save Application Number & PDF receipt',
          'Track Admit Card notice',
          'Follow Exam & Answer Key updates',
          'Wait for Result & Document Verification (DV)'
        ];
  }
  if (type === 'exam_update') {
    return isHindi
      ? [
          'नोटिस / PDF को सुरक्षित रूप से सेव करें',
          'दिए गए निर्देश व परीक्षा तिथि की पुष्टि करें',
          'अगले चरण (आपत्ति / DV / PET / रिजल्ट) पर नज़र रखें'
        ]
      : [
          'Save the official notice / PDF',
          'Verify exam schedule and instructions',
          'Watch for the next stage (Objection / DV / PET / Result)'
        ];
  }
  if (type === 'admission') {
    return isHindi
      ? [
          'आवेदन रसीद व रोल नंबर सुरक्षित रखें',
          'Merit List / Counselling शेड्यूल चेक करें',
          'आवंटित कॉलेज में दस्तावेज़ सत्यापन व नामांकन पूरा करें'
        ]
      : [
          'Keep application receipt safe',
          'Track Merit List / Counselling schedule',
          'Complete college reporting and document verification'
        ];
  }
  if (type === 'scheme') {
    return isHindi
      ? [
          'आवेदन संदर्भ संख्या सुरक्षित रखें',
          'आधिकारिक पोर्टल पर Application Status जांचें',
          'स्वीकृति के बाद लाभ / DBT Payment Status ट्रैक करें'
        ]
      : [
          'Save application reference number',
          'Check Application Status on the official portal',
          'Track benefit / DBT payment after approval'
        ];
  }
  return isHindi
    ? [
        'आवेदन संख्या (Reference No.) सुरक्षित रखें',
        'आधिकारिक पोर्टल पर समय-समय पर Status जांचें',
        'सत्यापन पूरा होने पर Certificate / Card डाउनलोड करें'
      ]
    : [
        'Save your application reference number',
        'Check Status periodically on the official portal',
        'Download Certificate / Card once approved'
      ];
}

function parseCompactDocs(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(/\r?\n|•|;/)
    .map((line) => stripRawMarkdownSymbols(line.replace(/^[-*\d.)\s]+/, '').trim()))
    .filter((line) => line.length >= 2 && !isMissingConfirmationText(line))
    .slice(0, 7);
}

/**
 * Right Sidebar strictly follows editorial reading discipline:
 * NO direct Apply / Login links here — readers finish the full guide & steps first,
 * then use the Official Links box inside the main article.
 */
export const PostSidebar: React.FC<PostSidebarProps> = ({
  currentPost,
  allPublishedPosts,
  relatedPosts,
  isHindi,
  siteSettings,
  onNavigatePost,
  onNavigateCategory
}) => {
  const [avatarSrc, setAvatarSrc] = useState(PRESENTER_PRIMARY_SRC);

  const youtubeUrl = isSafeHttpUrl(siteSettings.youtubeUrl)
    ? siteSettings.youtubeUrl
    : SOCIAL_LINKS.youtube.url;
  const instagramUrl = isSafeHttpUrl(siteSettings.instagramUrl)
    ? siteSettings.instagramUrl
    : SOCIAL_LINKS.instagram.url;
  const telegramUrl = isSafeHttpUrl(siteSettings.telegramUrl)
    ? siteSettings.telegramUrl
    : SOCIAL_LINKS.telegram.url;
  const whatsappUrl = isSafeHttpUrl(siteSettings.whatsappUrl)
    ? siteSettings.whatsappUrl
    : SOCIAL_LINKS.whatsapp.url;
  const contactEmail = siteSettings.contactEmail?.trim() || 'schemeofficialinfo@gmail.com';

  const statusInfo = useMemo(
    () => deriveApplicationStatus(currentPost, isHindi),
    [currentPost, isHindi]
  );

  const keyFacts = useMemo(() => {
    const org = isHindi
      ? currentPost.organizationHi || currentPost.organizationEn
      : currentPost.organizationEn || currentPost.organizationHi;
    const shortElig = currentPost.eligibility
      ? stripRawMarkdownSymbols(currentPost.eligibility).split(/\r?\n/)[0]?.slice(0, 120)
      : '';
    const lastDate =
      currentPost.applicationLastDate && !isMissingConfirmationText(currentPost.applicationLastDate)
        ? currentPost.applicationLastDate
        : '';
    const advt =
      currentPost.advertisementNumber && !isMissingConfirmationText(currentPost.advertisementNumber)
        ? currentPost.advertisementNumber
        : '';

    const rawFacts: Array<{ label: string; value: string; cls?: string } | null> = [
      { label: isHindi ? 'वर्तमान स्थिति' : 'Current Status', value: statusInfo.label, cls: statusInfo.toneClass },
      lastDate
        ? {
            label: isHindi ? 'अंतिम तारीख' : 'Last Date',
            value: lastDate,
            cls: 'text-red-700 dark:text-red-300 font-extrabold'
          }
        : null,
      org ? { label: isHindi ? 'विभाग / संस्था' : 'Department', value: org } : null,
      advt ? { label: isHindi ? 'विज्ञापन / सूचना सं.' : 'Advt. / Notice No.', value: advt } : null,
      shortElig && !isMissingConfirmationText(shortElig)
        ? { label: isHindi ? 'योग्यता (संक्षिप्त)' : 'Eligibility (Brief)', value: shortElig }
        : null
    ];
    return rawFacts.filter(
      (item): item is { label: string; value: string; cls?: string } => item !== null
    );
  }, [currentPost, isHindi, statusInfo]);

  const docSnapshot = useMemo(
    () => parseCompactDocs(currentPost.requiredDocuments),
    [currentPost.requiredDocuments]
  );

  const nextStageItems = useMemo(
    () => getNextStageSteps(currentPost, isHindi),
    [currentPost, isHindi]
  );

  const otherVerifiedPosts = useMemo(
    () =>
      allPublishedPosts.filter(
        (p) =>
          p.id !== currentPost.id &&
          p.slug !== currentPost.slug &&
          p.publicationStatus === 'published' &&
          p.verificationStatus === 'verified'
      ),
    [allPublishedPosts, currentPost.id, currentPost.slug]
  );

  const latestUpdates = useMemo(() => {
    const toMs = (p: CmsPost) => {
      const raw =
        formatFirestoreDate(p.publishedAt) ||
        formatFirestoreDate(p.updatedAt) ||
        formatFirestoreDate(p.createdAt);
      return parseValidDateMs(raw) ?? 0;
    };
    return [...otherVerifiedPosts].sort((a, b) => toMs(b) - toMs(a)).slice(0, 5);
  }, [otherVerifiedPosts]);

  const sidebarCategories = useMemo(
    () =>
      IMPORTANT_SIDEBAR_CATEGORIES.map((id) => getCategoryById(id) || CATEGORIES.find((c) => c.id === id)).filter(
        (c): c is NonNullable<typeof c> => Boolean(c)
      ),
    []
  );

  const cardCls =
    'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5';
  const headingCls =
    'text-sm font-extrabold text-[#0B235B] dark:text-yellow-300 flex items-center gap-2 pb-2.5 mb-3 border-b border-slate-100 dark:border-slate-800';

  return (
    <aside
      aria-label={isHindi ? 'साइडबार जानकारी' : 'Article sidebar'}
      className="space-y-5 lg:sticky lg:top-20 self-start no-print min-w-0"
    >
      {/* A. Key Post Info Snapshot (NO direct apply/login link) */}
      {keyFacts.length > 0 && (
        <section className={cardCls}>
          <h2 className={headingCls}>
            <Info className="w-4 h-4 text-[#0B235B] dark:text-sky-400" />
            <span>{isHindi ? 'पोस्ट से जुड़ी महत्वपूर्ण जानकारी' : 'Key Post Snapshot'}</span>
          </h2>
          <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-xs tabular-nums">
            {keyFacts.map((fact, idx) => (
              <div key={idx} className="py-2 first:pt-0 last:pb-0 space-y-0.5">
                <dt className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {fact.label}
                </dt>
                <dd
                  className={`font-bold leading-snug break-words ${
                    fact.cls || 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
          <a
            href="#sec-official-links"
            className="mt-3.5 w-full min-h-[40px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-bold text-[#0B235B] dark:text-yellow-300 transition-colors"
          >
            <span>{isHindi ? 'लेख में आधिकारिक लिंक नीचे देखें ↓' : 'Read guide & official links below ↓'}</span>
          </a>
        </section>
      )}

      {/* B. Required Documents Short Reminder */}
      {docSnapshot.length > 0 && (
        <section className={cardCls}>
          <h2 className={headingCls}>
            <FileText className="w-4 h-4 text-[#0B235B] dark:text-sky-400" />
            <span>{isHindi ? 'जरूरी दस्तावेज (संक्षिप्त)' : 'Required Documents'}</span>
          </h2>
          <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
            {docSnapshot.map((doc, idx) => (
              <li key={idx} className="flex items-start gap-2 leading-snug">
                <ClipboardList className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span className="break-words">{doc}</span>
              </li>
            ))}
          </ul>
          <a
            href="#sec-documents"
            className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 dark:text-sky-400 hover:underline"
          >
            <span>{isHindi ? 'चेकलिस्ट टिक करने के लिए क्लिक करें' : 'Open interactive checklist'}</span>
            <ChevronRight className="w-3 h-3" />
          </a>
        </section>
      )}

      {/* C. What Happens Next? */}
      <section className={cardCls}>
        <h2 className={headingCls}>
          <Compass className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span>{isHindi ? 'आगे क्या होगा?' : 'What Happens Next?'}</span>
        </h2>
        <ol className="space-y-2 text-xs text-slate-700 dark:text-slate-200">
          {nextStageItems.map((step, idx) => (
            <li key={idx} className="flex items-start gap-2 leading-snug">
              <span className="w-5 h-5 rounded-md bg-slate-100 dark:bg-slate-800 text-[#0B235B] dark:text-yellow-300 text-[11px] font-extrabold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                {idx + 1}
              </span>
              <span className="break-words">{step}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* D. Related Updates */}
      {relatedPosts.length > 0 && (
        <section className={cardCls}>
          <h2 className={headingCls}>
            <ChevronRight className="w-4 h-4 text-[#0B235B] dark:text-sky-400" />
            <span>{isHindi ? 'संबंधित अपडेट्स (Related)' : 'Related Updates'}</span>
          </h2>
          <ul className="space-y-2.5">
            {relatedPosts.slice(0, 4).map((item) => {
              const title = isHindi ? item.titleHi || item.titleEn : item.titleEn || item.titleHi;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onNavigatePost(item.slug)}
                    className="w-full text-left text-xs sm:text-[13px] font-semibold text-slate-700 dark:text-slate-300 hover:text-[#0B235B] dark:hover:text-yellow-300 flex items-start gap-1.5 leading-snug cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
                    <span className="line-clamp-2">{stripRawMarkdownSymbols(title)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* E. Scheme 2U Profile & Social Links */}
      <section className={cardCls}>
        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-full p-0.5 bg-gradient-to-br from-yellow-400 to-[#0B235B] shrink-0 overflow-hidden">
            <img
              src={avatarSrc}
              alt="Scheme 2U Founder & Editorial Team"
              onError={() => {
                if (avatarSrc !== PRESENTER_FALLBACK_SRC) {
                  setAvatarSrc(PRESENTER_FALLBACK_SRC);
                }
              }}
              referrerPolicy="no-referrer"
              loading="lazy"
              className="w-full h-full rounded-full object-cover object-top bg-[#0A1D47]"
            />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-[#0B235B] dark:text-white leading-tight truncate">
              {siteSettings.websiteName || 'Scheme 2U'}
            </h2>
            <p className="text-xs font-semibold text-amber-700 dark:text-yellow-400 mt-0.5">
              {isHindi ? 'संपादकीय टीम · @Scheme2U' : 'Editorial Team · @Scheme2U'}
            </p>
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          {isHindi
            ? 'बिहार और भारत की सरकारी नौकरी, छात्रवृत्ति, योजना व शिक्षा की आधिकारिक स्रोत आधारित सरल जानकारी।'
            : 'Source-checked Bihar & India Govt Jobs, Scholarships, Schemes & Education updates.'}
        </p>

        <div className="mt-3.5 space-y-2">
          <a
            href={youtubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[42px] flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#CC0000] hover:bg-[#B30000] text-white text-xs font-bold transition-colors"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Youtube className="w-4 h-4 shrink-0" />
              <span className="truncate">{isHindi ? 'YouTube सब्सक्राइब करें' : 'YouTube Subscribe'}</span>
            </span>
            <ExternalLink className="w-3.5 h-3.5 opacity-90 shrink-0" />
          </a>

          <a
            href={instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[42px] flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#833AB4] via-[#C13584] to-[#E1306C] hover:opacity-95 text-white text-xs font-bold transition-opacity"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Instagram className="w-4 h-4 shrink-0" />
              <span className="truncate">{isHindi ? 'Instagram पर फॉलो करें' : 'Follow Instagram'}</span>
            </span>
            <ExternalLink className="w-3.5 h-3.5 opacity-90 shrink-0" />
          </a>

          <a
            href={telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[42px] flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#0088CC] hover:bg-[#0077B3] text-white text-xs font-bold transition-colors"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Send className="w-4 h-4 shrink-0" />
              <span className="truncate">{isHindi ? 'Telegram जॉइन करें' : 'Join Telegram'}</span>
            </span>
            <ExternalLink className="w-3.5 h-3.5 opacity-90 shrink-0" />
          </a>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[40px] flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold transition-colors"
          >
            <span className="flex items-center gap-2 min-w-0">
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span className="truncate">{isHindi ? 'WhatsApp चैनल' : 'WhatsApp Channel'}</span>
            </span>
            <ExternalLink className="w-3.5 h-3.5 opacity-90 shrink-0" />
          </a>
        </div>

        <a
          href={`mailto:${contactEmail}`}
          className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0B235B] dark:text-sky-400 hover:underline break-all"
        >
          <Mail className="w-3.5 h-3.5 shrink-0" />
          <span>{contactEmail}</span>
        </a>
      </section>

      {/* F. Latest Updates */}
      {latestUpdates.length > 0 && (
        <section className={cardCls}>
          <h2 className={headingCls}>
            <Clock className="w-4 h-4 text-[#0B235B] dark:text-sky-400" />
            <span>{isHindi ? 'ताज़ा अपडेट्स' : 'Latest Updates'}</span>
          </h2>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {latestUpdates.map((item) => {
              const title = stripRawMarkdownSymbols(
                isHindi ? item.titleHi || item.titleEn : item.titleEn || item.titleHi
              );
              const displayDate =
                formatFirestoreDate(item.publishedAt) ||
                formatFirestoreDate(item.updatedAt) ||
                '';
              return (
                <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => onNavigatePost(item.slug)}
                    className="w-full flex items-start gap-3 text-left group cursor-pointer"
                  >
                    <SidebarPostThumbnail
                      src={item.featuredImageUrl}
                      alt={item.imageAltText || title}
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-slate-100 group-hover:text-[#0B235B] dark:group-hover:text-yellow-300 line-clamp-2 leading-snug">
                        {title}
                      </p>
                      {displayDate && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {displayDate}
                        </p>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Important Categories */}
      <section className={cardCls}>
        <h2 className={headingCls}>
          <FolderOpen className="w-4 h-4 text-[#0B235B] dark:text-sky-400" />
          <span>{isHindi ? 'महत्वपूर्ण श्रेणियाँ' : 'Important Categories'}</span>
        </h2>
        <div className="flex flex-wrap gap-2">
          {sidebarCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onNavigateCategory(cat.id)}
              className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-[#0B235B] dark:hover:border-yellow-400 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#0B235B] dark:hover:text-yellow-300 transition-colors cursor-pointer"
            >
              {isHindi ? cat.labelHi : cat.labelEn}
            </button>
          ))}
        </div>
      </section>

      {/* Future Advertisement Slot (stays collapsed when empty) */}
      <div
        id="scheme2u-sidebar-ad-slot"
        data-ad-slot="sidebar"
        aria-hidden="true"
        className="empty:hidden"
      />
    </aside>
  );
};
