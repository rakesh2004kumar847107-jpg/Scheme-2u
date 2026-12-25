import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Share2,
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
  MessageCircle,
  HelpCircle,
  Info,
  Clock,
  ChevronRight
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getCategoryById } from '../data/categories';
import { SOCIAL_LINKS } from '../data/social';
import { formatFirestoreDate, isSafeHttpUrl } from '../types/cms';
import { getPostDateInfo, getRelatedCmsPosts } from '../utils/postDisplay';

function renderInlineBold(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function isTableRowLine(line: string): boolean {
  return line.startsWith('|') && line.endsWith('|') && line.split('|').length >= 3;
}

function isTableSeparatorLine(line: string): boolean {
  return /^\|[\s:-]+(?:\|[\s:-]+)+\|$/.test(line);
}

function splitTableCells(line: string): string[] {
  return line
    .slice(1, -1)
    .split('|')
    .map((cell) => cell.trim());
}

function renderSafeParagraphs(text: string) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Group consecutive markdown pipe-table rows into a responsive horizontal-scroll table
    if (isTableRowLine(line)) {
      const tableLines: string[] = [];
      while (i < lines.length && isTableRowLine(lines[i])) {
        tableLines.push(lines[i]);
        i += 1;
      }

      if (tableLines.length >= 2) {
        const hasSeparator = isTableSeparatorLine(tableLines[1]);
        const headerCells = splitTableCells(tableLines[0]);
        const bodyLines = hasSeparator ? tableLines.slice(2) : tableLines.slice(1);
        elements.push(
          <div key={`tbl-${i}`} className="w-full overflow-x-auto border border-slate-200 rounded-xl my-3">
            <table className="w-full min-w-[320px] text-[13.5px] sm:text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  {headerCells.map((cell, cIdx) => (
                    <th key={cIdx} className="px-3.5 py-2.5 font-bold text-[#0B235B] break-words">
                      {renderInlineBold(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {bodyLines
                  .filter((r) => !isTableSeparatorLine(r))
                  .map((rowLine, rIdx) => {
                    const cells = splitTableCells(rowLine);
                    return (
                      <tr key={rIdx}>
                        {cells.map((cell, cIdx) => (
                          <td key={cIdx} className="px-3.5 py-2.5 text-slate-700 leading-relaxed break-words align-top">
                            {renderInlineBold(cell)}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        );
        continue;
      }
    }

    // Group consecutive bullet items into a semantic <ul>
    if (line.startsWith('- ') || line.startsWith('• ') || line.startsWith('* ')) {
      const items: string[] = [];
      while (
        i < lines.length &&
        (lines[i].startsWith('- ') || lines[i].startsWith('• ') || lines[i].startsWith('* '))
      ) {
        items.push(lines[i].slice(2));
        i += 1;
      }
      elements.push(
        <ul key={`ul-${i}`} className="ml-5 list-disc space-y-1.5 text-[15px] sm:text-base text-slate-700 leading-[1.75] break-words">
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineBold(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    if (line.startsWith('### ')) {
      elements.push(
        <h3 key={`h3-${i}`} className="text-base sm:text-[17px] font-extrabold text-slate-900 pt-3 leading-snug break-words">
          {line.slice(4)}
        </h3>
      );
      i += 1;
      continue;
    }

    if (line.startsWith('## ')) {
      elements.push(
        <h2 key={`h2-${i}`} className="text-lg sm:text-xl font-extrabold text-[#0B235B] pt-5 border-b border-slate-100 pb-1.5 leading-snug break-words">
          {line.slice(3)}
        </h2>
      );
      i += 1;
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      elements.push(
        <p key={`ol-${i}`} className="ml-1.5 text-[15px] sm:text-base text-slate-700 leading-[1.75] break-words">
          {renderInlineBold(line)}
        </p>
      );
      i += 1;
      continue;
    }

    elements.push(
      <p key={`p-${i}`} className="text-[15px] sm:text-base text-slate-700 leading-[1.75] break-words">
        {renderInlineBold(line)}
      </p>
    );
    i += 1;
  }

  return elements;
}

export const PostDetailPage: React.FC = () => {
  const {
    activeView,
    publishedCmsPosts,
    navigateToHome,
    navigateToCategory,
    navigateToPost,
    language,
    showToast,
    siteSettings
  } = useApp();
  const isHindi = language === 'hi';
  const [copied, setCopied] = useState(false);

  if (activeView.type !== 'detail' && activeView.type !== 'post') return null;

  // Strictly only verified & published posts are ever accessible publicly
  const post = publishedCmsPosts.find((p) => p.slug === activeView.slug);

  if (!post) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-amber-500 mx-auto" />
        <h1 className="text-xl font-extrabold text-slate-900">
          {isHindi ? 'यह पोस्ट उपलब्ध नहीं है' : 'Post Not Found'}
        </h1>
        <p className="text-sm text-slate-600">
          {isHindi
            ? 'यह सूचना हटा दी गई है, अप्रकाशित है, समाप्त हो गई है, या अभी सत्यापन के लिए लंबित है।'
            : 'This update may have expired, been unpublished, or is pending official verification.'}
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
  const title = (isHindi ? post.titleHi : post.titleEn) || post.titleHi || post.titleEn;
  const shortIntro = (isHindi ? post.shortSummaryHi : post.shortSummaryEn) || post.shortSummaryHi || post.shortSummaryEn || '';
  const fullContent = (isHindi ? post.fullContentHi : post.fullContentEn) || post.fullContentHi || post.fullContentEn || '';
  const org = (isHindi ? post.organizationHi : post.organizationEn) || post.organizationHi || post.organizationEn || '';
  const rawPublishedDate = formatFirestoreDate(post.publishedAt);
  const rawUpdatedDate = formatFirestoreDate(post.updatedAt);
  const dateInfo = getPostDateInfo({
    publishedDate: rawPublishedDate,
    updatedDate: rawUpdatedDate
  });
  const verifiedDate = post.lastVerifiedDate?.trim() || '';

  const featuredImg = isSafeHttpUrl(post.featuredImageUrl) ? post.featuredImageUrl! : '';
  const imgAlt = post.imageAltText?.trim() || title;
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

  const relatedPosts = getRelatedCmsPosts(post, publishedCmsPosts, 4);

  const handleShare = () => {
    const url = `${window.location.origin}/post/${encodeURIComponent(post.slug)}`;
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
    <article className="w-full min-w-0 max-w-4xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6 overflow-x-clip">
      {/* Breadcrumb Navigation */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center justify-between gap-3 flex-wrap bg-white border border-slate-200 rounded-2xl px-4 py-2.5 text-xs min-w-0"
      >
        <div className="flex items-center gap-1.5 flex-wrap text-slate-500 min-w-0 flex-1">
          <button
            type="button"
            onClick={navigateToHome}
            className="inline-flex items-center gap-1 min-h-[32px] font-bold text-slate-700 hover:text-blue-700 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isHindi ? 'होम' : 'Home'}</span>
          </button>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() => navigateToCategory(post.category)}
            className="min-h-[32px] hover:text-blue-700 font-medium cursor-pointer break-words text-left"
          >
            {categoryInfo ? (isHindi ? categoryInfo.labelHi : categoryInfo.labelEn) : post.category}
          </button>
          <span aria-hidden="true" className="hidden sm:inline">/</span>
          <span className="hidden sm:inline text-slate-700 font-semibold truncate max-w-xs">{title}</span>
        </div>
        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg border border-slate-200 hover:bg-slate-100 font-semibold text-slate-700 cursor-pointer shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
          <span>{isHindi ? 'शेयर' : 'Share'}</span>
        </button>
      </nav>

      {/* Main Article Card */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs min-w-0">
        {featuredImg && (
          <figure className="w-full bg-slate-50 border-b border-slate-100 flex items-center justify-center overflow-hidden">
            <img
              src={featuredImg}
              alt={imgAlt}
              loading="lazy"
              decoding="async"
              className="block w-auto max-w-full h-auto max-h-[600px] object-contain mx-auto"
              referrerPolicy="no-referrer"
            />
          </figure>
        )}

        <div className="p-4 sm:p-8 space-y-6 min-w-0">
          <header className="space-y-3.5 border-b border-slate-200 pb-5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 border border-blue-100 break-words">
                {categoryInfo ? (isHindi ? categoryInfo.labelHi : categoryInfo.labelEn) : post.category}
              </span>
              {dateInfo.badge === 'NEW' && (
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-extrabold uppercase tracking-wide">
                  {isHindi ? 'नया' : 'NEW'}
                </span>
              )}
              {dateInfo.badge === 'UPDATED' && (
                <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-extrabold uppercase tracking-wide">
                  {isHindi ? 'अपडेटेड' : 'UPDATED'}
                </span>
              )}
              {post.stateScope && (
                <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700">
                  {post.stateScope}
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{isHindi ? 'आधिकारिक स्रोत सत्यापित' : 'Source Verified'}</span>
              </span>
            </div>

            <h1 className="text-[22px] sm:text-2xl md:text-3xl font-extrabold text-slate-900 leading-[1.3] tracking-tight break-words">
              {title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 tabular-nums">
              {org && (
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 break-words">
                  <Building2 className="w-3.5 h-3.5 shrink-0 text-[#0B235B]" />
                  <span>{org}</span>
                </span>
              )}
              {dateInfo.hasPublishedDate && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                  <span>{isHindi ? `प्रकाशन: ${dateInfo.publishedDate}` : `Published: ${dateInfo.publishedDate}`}</span>
                </span>
              )}
              {dateInfo.hasDistinctUpdatedDate && (
                <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                  <Calendar className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                  <span>{isHindi ? `अपडेट: ${dateInfo.updatedDate}` : `Updated: ${dateInfo.updatedDate}`}</span>
                </span>
              )}
              {verifiedDate && (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>{isHindi ? `सत्यापित: ${verifiedDate}` : `Last Verified: ${verifiedDate}`}</span>
                </span>
              )}
            </div>

            {post.applicationLastDate?.trim() && (
              <div className="inline-flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm font-bold text-red-700 tabular-nums">
                <Calendar className="w-4 h-4 shrink-0" />
                <span>
                  {isHindi ? 'आवेदन की अंतिम तिथि: ' : 'Application Last Date: '}
                  {post.applicationLastDate.trim()}
                </span>
              </div>
            )}
          </header>

          {shortIntro && (
            <p className="text-[15px] sm:text-base font-medium text-slate-800 bg-slate-50 border-l-4 border-[#0B235B] p-4 rounded-r-xl leading-[1.75] break-words">
              {shortIntro}
            </p>
          )}

          {(post.totalVacancies || post.salaryPayScale || post.advertisementNumber) && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {post.totalVacancies && (
                <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-100 min-w-0">
                  <p className="text-[11px] font-bold text-blue-700 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    <span>{isHindi ? 'कुल पद / लाभ' : 'Total Vacancies / Benefit'}</span>
                  </p>
                  <p className="text-sm sm:text-base font-extrabold text-slate-900 mt-1 break-words">{post.totalVacancies}</p>
                </div>
              )}
              {post.salaryPayScale && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 min-w-0">
                  <p className="text-[11px] font-bold text-slate-600">
                    {isHindi ? 'वेतनमान / राशि' : 'Salary / Amount'}
                  </p>
                  <p className="text-sm font-bold text-slate-900 mt-1 break-words">{post.salaryPayScale}</p>
                </div>
              )}
              {post.advertisementNumber && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 min-w-0">
                  <p className="text-[11px] font-bold text-slate-600">
                    {isHindi ? 'विज्ञापन संख्या' : 'Advt. / Notice No.'}
                  </p>
                  <p className="text-sm font-bold text-slate-900 mt-1 break-words">{post.advertisementNumber}</p>
                </div>
              )}
            </div>
          )}

          {/* Full Article Body (renders safe React H2/H3/bold/list/table elements) */}
          {fullContent && (
            <section className="space-y-3 min-w-0">{renderSafeParagraphs(fullContent)}</section>
          )}

          {dateRows.length > 0 && (
            <section className="space-y-3 min-w-0">
              <h2 className="text-lg font-extrabold text-[#0B235B] flex items-center gap-2">
                <Calendar className="w-5 h-5 shrink-0" />
                <span>{isHindi ? 'महत्वपूर्ण आवेदन तिथियां' : 'Important Application Dates'}</span>
              </h2>
              <div className="w-full overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full min-w-[280px] text-sm text-left">
                  <tbody className="divide-y divide-slate-200">
                    {dateRows.map((row) => (
                      <tr key={row.label} className="bg-white">
                        <td className="px-4 py-3 font-semibold text-slate-700 w-1/2 break-words">{row.label}</td>
                        <td className={`px-4 py-3 font-bold tabular-nums break-words ${row.highlight ? 'text-red-600' : 'text-slate-900'}`}>
                          {row.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {(post.eligibility || post.ageLimit) && (
            <section className="space-y-3 min-w-0">
              <h2 className="text-lg font-extrabold text-[#0B235B] flex items-center gap-2">
                <GraduationCap className="w-5 h-5 shrink-0" />
                <span>{isHindi ? 'पात्रता एवं आयु सीमा' : 'Eligibility & Age Limit'}</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {post.eligibility && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 min-w-0">
                    <h3 className="text-sm font-bold text-slate-900">
                      {isHindi ? 'शैक्षणिक योग्यता (Eligibility)' : 'Eligibility Criteria'}
                    </h3>
                    <div className="space-y-1.5 min-w-0">{renderSafeParagraphs(post.eligibility)}</div>
                  </div>
                )}
                {post.ageLimit && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 min-w-0">
                    <h3 className="text-sm font-bold text-slate-900">
                      {isHindi ? 'आयु सीमा (Age Limit)' : 'Age Limit'}
                    </h3>
                    <div className="space-y-1.5 min-w-0">{renderSafeParagraphs(post.ageLimit)}</div>
                  </div>
                )}
              </div>
            </section>
          )}

          {post.applicationFee && (
            <section className="space-y-2.5 min-w-0">
              <h2 className="text-lg font-extrabold text-[#0B235B] flex items-center gap-2">
                <CreditCard className="w-5 h-5 shrink-0" />
                <span>{isHindi ? 'आवेदन शुल्क' : 'Application Fee'}</span>
              </h2>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 min-w-0">
                {renderSafeParagraphs(post.applicationFee)}
              </div>
            </section>
          )}

          {post.requiredDocuments && (
            <section className="space-y-2.5 min-w-0">
              <h2 className="text-lg font-extrabold text-[#0B235B] flex items-center gap-2">
                <FileText className="w-5 h-5 shrink-0" />
                <span>{isHindi ? 'आवश्यक दस्तावेज' : 'Required Documents'}</span>
              </h2>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 min-w-0">
                {renderSafeParagraphs(post.requiredDocuments)}
              </div>
            </section>
          )}

          {post.selectionProcess && (
            <section className="space-y-2.5 min-w-0">
              <h2 className="text-lg font-extrabold text-[#0B235B]">
                {isHindi ? 'चयन प्रक्रिया' : 'Selection Process'}
              </h2>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 min-w-0">
                {renderSafeParagraphs(post.selectionProcess)}
              </div>
            </section>
          )}

          {post.howToApply && (
            <section className="space-y-2.5 min-w-0">
              <h2 className="text-lg font-extrabold text-[#0B235B] flex items-center gap-2">
                <ListChecks className="w-5 h-5 shrink-0" />
                <span>{isHindi ? 'आवेदन कैसे करें' : 'How to Apply'}</span>
              </h2>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 min-w-0">
                {renderSafeParagraphs(post.howToApply)}
              </div>
            </section>
          )}

          {post.importantInstructions && (
            <section className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2 min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold text-amber-900">
                {isHindi ? 'महत्वपूर्ण निर्देश' : 'Important Instructions'}
              </h2>
              {renderSafeParagraphs(post.importantInstructions)}
            </section>
          )}

          {/* Official Links */}
          {(applyUrl || pdfUrl || websiteUrl || sourceUrl) && (
            <section className="space-y-3 pt-2 min-w-0">
              <h2 className="text-lg font-extrabold text-[#0B235B]">
                {isHindi ? 'महत्वपूर्ण आधिकारिक लिंक' : 'Important Official Links'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {applyUrl && (
                  <a
                    href={applyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded-xl bg-[#0B235B] hover:bg-blue-800 text-white text-sm font-extrabold text-center transition-colors break-words"
                  >
                    <span>{isHindi ? 'ऑनलाइन आवेदन करें' : 'Apply Online'}</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                )}
                {pdfUrl && (
                  <a
                    href={pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-extrabold text-center transition-colors break-words"
                  >
                    <FileDown className="w-4 h-4 shrink-0" />
                    <span>{isHindi ? 'आधिकारिक PDF डाउनलोड' : 'Notification PDF'}</span>
                  </a>
                )}
                {websiteUrl && (
                  <a
                    href={websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold text-center transition-colors break-words"
                  >
                    <span>{isHindi ? 'आधिकारिक वेबसाइट' : 'Official Website'}</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                )}
              </div>
              {sourceUrl && (
                <p className="text-xs sm:text-[13px] text-slate-600 pt-1 break-words">
                  <strong>{isHindi ? 'आधिकारिक स्रोत: ' : 'Official Source: '}</strong>
                  <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="text-blue-700 font-semibold hover:underline break-all">
                    {post.officialSourceName || sourceUrl}
                  </a>
                </p>
              )}
            </section>
          )}

          {/* FAQs */}
          {Array.isArray(post.faqs) && post.faqs.length > 0 && (
            <section className="space-y-3 pt-2 min-w-0">
              <h2 className="text-lg font-extrabold text-[#0B235B] flex items-center gap-2">
                <HelpCircle className="w-5 h-5 shrink-0" />
                <span>{isHindi ? 'अक्सर पूछे जाने वाले प्रश्न (FAQ)' : 'Frequently Asked Questions'}</span>
              </h2>
              <div className="space-y-2.5">
                {post.faqs.map((faq, idx) => (
                  <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 min-w-0">
                    <h3 className="text-[15px] font-bold text-slate-900 leading-snug break-words">{faq.q}</h3>
                    <p className="text-[14.5px] sm:text-[15px] text-slate-700 leading-[1.75] break-words">{faq.a}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Important Transparency Disclaimer */}
          <section className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5 text-xs text-slate-600">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#0B235B]" />
            <p>
              {isHindi
                ? 'अस्वीकरण: Scheme 2U एक स्वतंत्र सूचना पोर्टल है और किसी भी सरकारी विभाग से संबद्ध नहीं है। ऑनलाइन आवेदन करने या शुल्क भुगतान करने से पहले कृपया ऊपर दिए गए आधिकारिक स्रोत/नोटिफिकेशन PDF की जांच अवश्य करें।'
                : 'Disclaimer: Scheme 2U is an independent informational portal and is not affiliated with any government ministry or department. Always confirm final details directly from the official source / notification PDF above before applying.'}
            </p>
          </section>

          {/* Community & Share */}
          <section className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <a href={telegramUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition-colors">
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span>{isHindi ? 'Telegram जॉइन करें' : 'Join Telegram'}</span>
              </a>
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors">
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{isHindi ? 'WhatsApp चैनल' : 'WhatsApp Channel'}</span>
              </a>
            </div>
            <button type="button" onClick={handleShare} className="inline-flex items-center gap-1.5 px-4 min-h-[40px] rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer transition-colors">
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <Share2 className="w-3.5 h-3.5 shrink-0" />}
              <span>{isHindi ? 'पोस्ट शेयर करें' : 'Share This Post'}</span>
            </button>
          </section>
        </div>
      </div>

      {/* Related Posts (strictly matched by category or tags; hidden if none match) */}
      {relatedPosts.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4 min-w-0">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <div className="w-1 h-6 rounded-full bg-[#0B235B] shrink-0" aria-hidden="true" />
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              {isHindi ? 'संबंधित अपडेट्स' : 'Related Posts'}
            </h2>
          </div>
          <div className={relatedPosts.length === 1 ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch'}>
            {relatedPosts.map((rel) => {
              const relCat = getCategoryById(rel.category);
              const relCatLabel = relCat ? (isHindi ? relCat.labelHi.split(' (')[0] : relCat.labelEn) : rel.category;
              const relTitle = (isHindi ? rel.titleHi : rel.titleEn) || rel.titleHi || rel.titleEn;
              const relDateInfo = getPostDateInfo({
                publishedDate: formatFirestoreDate(rel.publishedAt),
                updatedDate: formatFirestoreDate(rel.updatedAt)
              });
              const relDisplayDate = relDateInfo.hasDistinctUpdatedDate
                ? relDateInfo.updatedDate
                : relDateInfo.publishedDate;
              return (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => navigateToPost(rel.slug)}
                  className="group w-full min-w-0 h-full min-h-[96px] p-4 rounded-xl bg-slate-50 border border-slate-200 hover:border-[#0B235B] hover:bg-white text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold">
                      <span className="text-blue-700 break-words">{relCatLabel}</span>
                      {relDisplayDate && (
                        <span className="text-slate-500 font-medium tabular-nums">
                          {relDateInfo.hasDistinctUpdatedDate ? (isHindi ? 'अपडेट: ' : 'Updated: ') : ''}
                          {relDisplayDate}
                        </span>
                      )}
                    </div>
                    <p className="text-sm sm:text-[15px] font-bold text-slate-900 group-hover:text-[#0B235B] line-clamp-2 leading-snug break-words">
                      {relTitle}
                    </p>
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-2 text-xs pt-2 border-t border-slate-200/70">
                    {rel.applicationLastDate?.trim() ? (
                      <span className="text-red-600 font-semibold tabular-nums truncate">
                        {isHindi ? `अंतिम तिथि: ${rel.applicationLastDate.trim()}` : `Last Date: ${rel.applicationLastDate.trim()}`}
                      </span>
                    ) : (
                      <span className="text-slate-500 truncate">
                        {(isHindi ? rel.organizationHi : rel.organizationEn) || rel.organizationEn || rel.organizationHi || ''}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-0.5 font-bold text-[#0B235B] whitespace-nowrap shrink-0 group-hover:translate-x-0.5 transition-transform">
                      <span>{isHindi ? 'पढ़ें' : 'Read'}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </article>
  );
};
