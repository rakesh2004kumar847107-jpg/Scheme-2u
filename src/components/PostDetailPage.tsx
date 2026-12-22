import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Share2,
  Bookmark,
  ExternalLink,
  FileDown,
  ShieldCheck,
  Check,
  AlertCircle,
  Building2,
  Users,
  GraduationCap,
  CreditCard,
  FileText,
  ListChecks,
  Send,
  MessageCircle
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getCategoryById } from '../data/categories';
import { SOCIAL_LINKS } from '../data/social';
import { formatFirestoreDate, isSafeHttpUrl } from '../types/cms';

function renderSafeParagraphs(text: string) {
  const blocks = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return blocks.map((line, i) => {
    if (line.startsWith('## ')) {
      return (
        <h3 key={i} className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white pt-3">
          {line.slice(3)}
        </h3>
      );
    }
    if (line.startsWith('- ') || line.startsWith('• ') || line.startsWith('* ')) {
      return (
        <li key={i} className="ml-5 list-disc text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          {line.slice(2)}
        </li>
      );
    }
    return (
      <p key={i} className="text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 leading-relaxed">
        {line}
      </p>
    );
  });
}

export const PostDetailPage: React.FC = () => {
  const {
    activeView,
    publishedCmsPosts,
    navigateToHome,
    navigateToCategory,
    navigateToPost,
    language,
    isBookmarked,
    toggleBookmark,
    showToast,
    siteSettings
  } = useApp();
  const isHindi = language === 'hi';
  const [copied, setCopied] = useState(false);

  if (activeView.type !== 'detail' && activeView.type !== 'post') return null;

  const post = publishedCmsPosts.find((p) => p.slug === activeView.slug);

  if (!post) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-amber-500 mx-auto" />
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
          {isHindi ? 'यह पोस्ट उपलब्ध नहीं है' : 'Post Not Found'}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {isHindi
            ? 'यह सूचना हटा दी गई है, समाप्त हो गई है, या अभी सत्यापन के लिए लंबित है।'
            : 'This update may have expired, been archived, or is pending official verification.'}
        </p>
        <button
          type="button"
          onClick={navigateToHome}
          className="px-5 py-2.5 rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white text-sm font-bold cursor-pointer"
        >
          {isHindi ? 'मुख्य पृष्ठ पर लौटें' : 'Back to Home'}
        </button>
      </div>
    );
  }

  const categoryInfo = getCategoryById(post.category);
  const title = (isHindi ? post.titleHi : post.titleEn) || post.titleEn;
  const shortIntro = (isHindi ? post.shortSummaryHi : post.shortSummaryEn) || post.shortSummaryEn || '';
  const fullContent = (isHindi ? post.fullContentHi : post.fullContentEn) || post.fullContentEn || '';
  const org = (isHindi ? post.organizationHi : post.organizationEn) || post.organizationEn || '';
  const publishedDate = formatFirestoreDate(post.publishedAt) || formatFirestoreDate(post.updatedAt);
  const verifiedDate = post.lastVerifiedDate || '';
  const bookmarked = isBookmarked(post.id);

  const featuredImg = isSafeHttpUrl(post.featuredImageUrl) ? post.featuredImageUrl! : '';
  const applyUrl = isSafeHttpUrl(post.officialApplicationUrl) ? post.officialApplicationUrl! : '';
  const pdfUrl = isSafeHttpUrl(post.officialPdfUrl) ? post.officialPdfUrl! : '';
  const websiteUrl = isSafeHttpUrl(post.officialWebsiteUrl)
    ? post.officialWebsiteUrl!
    : isSafeHttpUrl(post.officialSourceUrl)
    ? post.officialSourceUrl!
    : '';
  const sourceUrl = isSafeHttpUrl(post.officialSourceUrl) ? post.officialSourceUrl! : '';

  const telegramUrl = isSafeHttpUrl(siteSettings.telegramUrl) ? siteSettings.telegramUrl : SOCIAL_LINKS.telegram.url;
  const whatsappUrl = isSafeHttpUrl(siteSettings.whatsappUrl) ? siteSettings.whatsappUrl : SOCIAL_LINKS.whatsapp.url;

  const dateRows = [
    { label: isHindi ? 'आवेदन शुरू तिथि' : 'Application Start Date', value: post.applicationStartDate },
    { label: isHindi ? 'अंतिम तिथि' : 'Application Last Date', value: post.applicationLastDate, highlight: true },
    { label: isHindi ? 'परीक्षा तिथि' : 'Exam Date', value: post.examDate },
    { label: isHindi ? 'एडमिट कार्ड तिथि' : 'Admit Card Date', value: post.admitCardDate },
    { label: isHindi ? 'रिजल्ट तिथि' : 'Result Date', value: post.resultDate }
  ].filter((r) => Boolean(r.value && r.value.trim()));

  const relatedPosts = publishedCmsPosts
    .filter((p) => p.id !== post.id && (p.category === post.category || p.stateScope === post.stateScope))
    .slice(0, 4);

  const handleShare = () => {
    const url = window.location.href;
    if (navigator.share) {
      navigator.share({ title, text: shortIntro, url }).catch(() => {});
    } else {
      navigator.clipboard.writeText(url);
      setCopied(true);
      showToast(isHindi ? 'लिंक कॉपी हो गया!' : 'Link copied!');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Breadcrumb & Actions */}
      <nav className="flex items-center justify-between gap-3 flex-wrap bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-4 py-3 text-xs">
        <div className="flex items-center gap-1.5 flex-wrap text-slate-500 dark:text-slate-400">
          <button type="button" onClick={navigateToHome} className="inline-flex items-center gap-1 font-bold text-slate-700 dark:text-slate-200 hover:text-blue-700 cursor-pointer">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isHindi ? 'होम' : 'Home'}</span>
          </button>
          <span>/</span>
          <button type="button" onClick={() => navigateToCategory(post.category)} className="hover:text-blue-700 font-medium cursor-pointer">
            {categoryInfo ? (isHindi ? categoryInfo.labelHi : categoryInfo.labelEn) : post.category}
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={handleShare} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
            <span>{isHindi ? 'शेयर' : 'Share'}</span>
          </button>
          <button
            type="button"
            onClick={() => toggleBookmark(post.id)}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
              bookmarked
                ? 'bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" fill={bookmarked ? 'currentColor' : 'none'} />
            <span>{bookmarked ? (isHindi ? 'सहेजा गया' : 'Saved') : (isHindi ? 'सेव' : 'Save')}</span>
          </button>
        </div>
      </nav>

      {/* Main Article Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
        {featuredImg && (
          <div className="aspect-[16/9] max-h-[380px] w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <img src={featuredImg} alt={title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
          </div>
        )}

        <div className="p-5 sm:p-8 space-y-6">
          {/* Header & Meta */}
          <header className="space-y-3 border-b border-slate-200 dark:border-slate-800 pb-5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                {categoryInfo ? (isHindi ? categoryInfo.labelHi : categoryInfo.labelEn) : post.category}
              </span>
              {post.stateScope && (
                <span className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {post.stateScope}
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{isHindi ? 'आधिकारिक स्रोत सत्यापित' : 'Source Verified'}</span>
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white leading-tight tracking-tight">
              {title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
              {org && (
                <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{org}</span>
                </span>
              )}
              {publishedDate && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{isHindi ? `प्रकाशित: ${publishedDate}` : `Published: ${publishedDate}`}</span>
                </span>
              )}
              {verifiedDate && (
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{isHindi ? `सत्यापित: ${verifiedDate}` : `Last Verified: ${verifiedDate}`}</span>
                </span>
              )}
            </div>
          </header>

          {/* Short Intro */}
          {shortIntro && (
            <p className="text-sm sm:text-base font-medium text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-800/60 border-l-4 border-[#0B235B] dark:border-yellow-400 p-4 rounded-r-xl leading-relaxed">
              {shortIntro}
            </p>
          )}

          {/* Quick Key Metrics (only populated fields) */}
          {(post.totalVacancies || post.salaryPayScale || post.advertisementNumber) && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {post.totalVacancies && (
                <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900">
                  <p className="text-[11px] font-bold text-blue-700 dark:text-blue-300 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    <span>{isHindi ? 'कुल पद / लाभ' : 'Total Vacancies / Benefit'}</span>
                  </p>
                  <p className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-1">
                    {post.totalVacancies}
                  </p>
                </div>
              )}
              {post.salaryPayScale && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                    {isHindi ? 'वेतनमान / राशि' : 'Salary / Amount'}
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                    {post.salaryPayScale}
                  </p>
                </div>
              )}
              {post.advertisementNumber && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                    {isHindi ? 'विज्ञापन संख्या' : 'Advt. / Notice No.'}
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                    {post.advertisementNumber}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Full Details */}
          {fullContent && (
            <section className="space-y-2.5">
              <h2 className="text-lg font-extrabold text-[#0B235B] dark:text-yellow-400">
                {isHindi ? 'विस्तृत जानकारी' : 'Full Details'}
              </h2>
              <div className="space-y-2.5">{renderSafeParagraphs(fullContent)}</div>
            </section>
          )}

          {/* Important Dates */}
          {dateRows.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-extrabold text-[#0B235B] dark:text-yellow-400 flex items-center gap-2">
                <Calendar className="w-5 h-5" />
                <span>{isHindi ? 'महत्वपूर्ण तिथियां' : 'Important Dates'}</span>
              </h2>
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                <table className="w-full text-sm text-left">
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {dateRows.map((row) => (
                      <tr key={row.label} className="bg-white dark:bg-slate-900">
                        <td className="px-4 py-3 font-semibold text-slate-700 dark:text-slate-300 w-1/2">
                          {row.label}
                        </td>
                        <td className={`px-4 py-3 font-bold ${row.highlight ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-white'}`}>
                          {row.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Eligibility & Age Limit */}
          {(post.eligibility || post.ageLimit) && (
            <section className="space-y-3">
              <h2 className="text-lg font-extrabold text-[#0B235B] dark:text-yellow-400 flex items-center gap-2">
                <GraduationCap className="w-5 h-5" />
                <span>{isHindi ? 'पात्रता एवं आयु सीमा' : 'Eligibility & Age Limit'}</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {post.eligibility && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {isHindi ? 'योग्यता (Eligibility)' : 'Eligibility Criteria'}
                    </h3>
                    <div className="space-y-1.5">{renderSafeParagraphs(post.eligibility)}</div>
                  </div>
                )}
                {post.ageLimit && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {isHindi ? 'आयु सीमा (Age Limit)' : 'Age Limit'}
                    </h3>
                    <div className="space-y-1.5">{renderSafeParagraphs(post.ageLimit)}</div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Application Fee */}
          {post.applicationFee && (
            <section className="space-y-2.5">
              <h2 className="text-lg font-extrabold text-[#0B235B] dark:text-yellow-400 flex items-center gap-2">
                <CreditCard className="w-5 h-5" />
                <span>{isHindi ? 'आवेदन शुल्क' : 'Application Fee'}</span>
              </h2>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-1.5">
                {renderSafeParagraphs(post.applicationFee)}
              </div>
            </section>
          )}

          {/* Required Documents */}
          {post.requiredDocuments && (
            <section className="space-y-2.5">
              <h2 className="text-lg font-extrabold text-[#0B235B] dark:text-yellow-400 flex items-center gap-2">
                <FileText className="w-5 h-5" />
                <span>{isHindi ? 'आवश्यक दस्तावेज' : 'Required Documents'}</span>
              </h2>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-1.5">
                {renderSafeParagraphs(post.requiredDocuments)}
              </div>
            </section>
          )}

          {/* How to Apply */}
          {post.howToApply && (
            <section className="space-y-2.5">
              <h2 className="text-lg font-extrabold text-[#0B235B] dark:text-yellow-400 flex items-center gap-2">
                <ListChecks className="w-5 h-5" />
                <span>{isHindi ? 'आवेदन कैसे करें' : 'How to Apply'}</span>
              </h2>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-1.5">
                {renderSafeParagraphs(post.howToApply)}
              </div>
            </section>
          )}

          {/* Important Instructions */}
          {post.importantInstructions && (
            <section className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-1.5">
              <h2 className="text-sm font-extrabold text-amber-900 dark:text-amber-200">
                {isHindi ? 'महत्वपूर्ण निर्देश' : 'Important Instructions'}
              </h2>
              {renderSafeParagraphs(post.importantInstructions)}
            </section>
          )}

          {/* Official Action Links */}
          {(applyUrl || pdfUrl || websiteUrl) && (
            <section className="space-y-3 pt-2">
              <h2 className="text-lg font-extrabold text-[#0B235B] dark:text-yellow-400">
                {isHindi ? 'महत्वपूर्ण आधिकारिक लिंक' : 'Important Official Links'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {applyUrl && (
                  <a
                    href={applyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white text-sm font-extrabold transition-colors"
                  >
                    <span>{isHindi ? 'ऑनलाइन आवेदन करें' : 'Apply Online'}</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
                {pdfUrl && (
                  <a
                    href={pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-extrabold transition-colors"
                  >
                    <FileDown className="w-4 h-4" />
                    <span>{isHindi ? 'आधिकारिक PDF डाउनलोड' : 'Notification PDF'}</span>
                  </a>
                )}
                {websiteUrl && (
                  <a
                    href={websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold transition-colors"
                  >
                    <span>{isHindi ? 'आधिकारिक वेबसाइट' : 'Official Website'}</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
              </div>
              {sourceUrl && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isHindi ? 'सत्यापित आधिकारिक स्रोत: ' : 'Verified Official Source: '}
                  <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="text-blue-700 dark:text-blue-400 font-semibold hover:underline">
                    {post.officialSourceName || sourceUrl}
                  </a>
                </p>
              )}
            </section>
          )}

          {/* Share & Community Links */}
          <section className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isHindi ? 'Telegram जॉइन करें' : 'Join Telegram'}</span>
              </a>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>{isHindi ? 'WhatsApp चैनल' : 'WhatsApp Channel'}</span>
              </a>
            </div>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{isHindi ? 'पोस्ट शेयर करें' : 'Share This Post'}</span>
            </button>
          </section>
        </div>
      </div>

      {/* Related Posts */}
      {relatedPosts.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
            {isHindi ? 'संबंधित अपडेट्स' : 'Related Posts'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {relatedPosts.map((rel) => (
              <button
                key={rel.id}
                type="button"
                onClick={() => navigateToPost(rel.slug)}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 hover:border-blue-600 text-left transition-colors cursor-pointer"
              >
                <p className="text-[11px] font-bold text-blue-700 dark:text-blue-400">
                  {rel.category}
                </p>
                <p className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2 mt-0.5">
                  {(isHindi ? rel.titleHi : rel.titleEn) || rel.titleEn}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}
    </article>
  );
};
