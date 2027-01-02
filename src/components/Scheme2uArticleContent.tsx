import React from 'react';
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckSquare,
  ChevronDown,
  CreditCard,
  ExternalLink,
  Eye,
  FileDown,
  FileText,
  GraduationCap,
  HelpCircle,
  Info,
  List,
  ListChecks,
  ShieldCheck,
  Square,
  Users
} from 'lucide-react';
import {
  RichMarkdownArticle,
  renderInlineFormatted,
  stripRawMarkdownSymbols
} from '../utils/markdownRenderer';
import { type ArticleRenderModel } from '../utils/articleRenderModel';
import { SCHEME2U_DESIGN } from './Scheme2uArticleTemplate';

export interface Scheme2uArticleContentProps {
  model: ArticleRenderModel;
  isHindi: boolean;
  officialPdfUrl?: string;
  tocOpen?: boolean;
  onToggleToc?: () => void;
  checkedDocs?: Record<number, boolean>;
  onToggleDoc?: (idx: number) => void;
  onPreviewPdf?: () => void;
  /** Optional Admin Preview-only slots (never used on public pages) */
  beforeBodySlot?: React.ReactNode;
  linksHeaderActions?: React.ReactNode;
  afterLinksSlot?: React.ReactNode;
  showEmptyLinksHint?: boolean;
}

/**
 * Single canonical Scheme 2U article body renderer used identically by:
 * - Published Post Detail Page (PostDetailPage.tsx)
 * - One-Click Auto Publish Preview (OneClickAutoPublish.tsx)
 * - Admin Post Editor Live Preview (AdminPostEditor.tsx)
 *
 * Guarantees exact visual parity (headings, paragraphs, tables, borders, dates,
 * eligibility/fee cards, documents, apply steps, important links, and FAQs).
 */
export const Scheme2uArticleContent: React.FC<Scheme2uArticleContentProps> = ({
  model,
  isHindi,
  officialPdfUrl,
  tocOpen = true,
  onToggleToc,
  checkedDocs = {},
  onToggleDoc,
  onPreviewPdf,
  beforeBodySlot,
  linksHeaderActions,
  afterLinksSlot,
  showEmptyLinksHint = false
}) => {
  const {
    profile,
    summary,
    bodyContent,
    validDates,
    summaryHighlights,
    eligibilityLines,
    ageLimitLines,
    feeLines,
    selectionProcessText,
    docItems,
    applySteps,
    importantInstructionsText,
    importantLinksResult,
    validFaqs,
    hasPdfUrl,
    hasEligibility,
    hasAgeLimit,
    hasFee,
    hasSelection,
    hasInstructions,
    tocItems
  } = model;

  const checkedCount = docItems.filter((_, idx) => checkedDocs[idx]).length;
  const pdfUrlTrimmed = (officialPdfUrl || '').trim();

  return (
    <div className="space-y-6 text-black">
      {/* 3. Short Introduction */}
      {summary && (
        <div data-section="short-introduction" className={SCHEME2U_DESIGN.introBox}>
          <p className="text-xs font-extrabold text-[#0B235B] uppercase tracking-wide flex items-center gap-1.5">
            <Info className="w-4 h-4 shrink-0" />
            <span>{isHindi ? 'संक्षिप्त परिचय (Short Introduction)' : 'Short Introduction'}</span>
          </p>
          <div className={SCHEME2U_DESIGN.paragraphText}>
            <RichMarkdownArticle content={summary} />
          </div>
        </div>
      )}

      {/* 4. Important Information */}
      {summaryHighlights.length > 0 && (
        <section
          data-section="important-information"
          aria-label={isHindi ? 'महत्वपूर्ण जानकारी' : 'Important Information'}
          className={SCHEME2U_DESIGN.card}
        >
          <div className={SCHEME2U_DESIGN.navyHeaderBar}>
            <span className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#FACC15] shrink-0" />
              <span>{isHindi ? 'महत्वपूर्ण जानकारी (Important Information)' : 'Important Information'}</span>
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#E2E8F0] tabular-nums">
            {summaryHighlights.map((item, idx) => (
              <div
                key={idx}
                className={`p-3.5 ${
                  item.urgent
                    ? 'bg-[#FACC15]/18 border-l-4 border-[#FACC15]'
                    : item.highlight
                    ? 'bg-[#EFF6FF]'
                    : 'bg-white'
                }`}
              >
                <p className="text-[11px] font-bold text-[#374151]">
                  {item.label}
                </p>
                <p
                  className={`mt-1 text-sm font-extrabold break-words ${
                    item.urgent
                      ? 'text-[#071535]'
                      : item.highlight
                      ? 'text-[#0B235B]'
                      : 'text-black'
                  }`}
                >
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5. Complete Detailed Article (TOC + Body + Dates + Eligibility/Fee + Selection + Documents + Process + Instructions) */}
      {tocItems.length >= 2 && (
        <nav
          aria-label={isHindi ? 'विषय सूची' : 'Table of contents'}
          className="no-print rounded-xl border border-[#CBD5E1] bg-[#EFF6FF] overflow-hidden"
        >
          <button
            type="button"
            onClick={onToggleToc}
            className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left text-xs sm:text-sm font-extrabold text-[#0B235B] cursor-pointer"
            aria-expanded={tocOpen}
          >
            <span className="flex items-center gap-2">
              <List className="w-4 h-4 shrink-0" />
              <span>{isHindi ? 'इस लेख में (Table of Contents)' : 'In This Article'}</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${tocOpen ? 'rotate-180' : ''}`}
            />
          </button>
          {tocOpen && (
            <ol className="px-4 pb-3.5 pt-1 space-y-2 text-[13px] sm:text-sm border-t border-[#CBD5E1] bg-white">
              {tocItems.map((item, idx) => (
                <li key={item.id} className="pt-1.5">
                  <a
                    href={`#${item.id}`}
                    className="flex items-start gap-2 text-black hover:text-[#0B235B] font-semibold leading-snug"
                  >
                    <span className="text-[#0B235B] font-bold tabular-nums shrink-0">
                      {idx + 1}.
                    </span>
                    <span className="break-words">{item.text}</span>
                  </a>
                </li>
              ))}
            </ol>
          )}
        </nav>
      )}

      {beforeBodySlot}

      {/* 6a. Full Article Body (Rich Markdown) */}
      {bodyContent.trim() && (
        <section data-section="detailed-article" className="space-y-2 text-black">
          <RichMarkdownArticle content={bodyContent} />
        </section>
      )}

      {/* 6b. Important Dates — Vertical list on mobile, responsive table on sm+ */}
      {validDates.length > 0 && (
        <section id="sec-important-dates" className="scroll-mt-24 space-y-3">
          <h2 className={SCHEME2U_DESIGN.sectionTitle}>
            <Calendar className="w-5 h-5 shrink-0" />
            <span>{isHindi ? 'महत्वपूर्ण तिथियाँ (Important Dates)' : 'Important Dates'}</span>
          </h2>
          <ul className="sm:hidden divide-y divide-[#E2E8F0] rounded-xl border border-[#CBD5E1] overflow-hidden tabular-nums bg-white">
            {validDates.map((d, idx) => (
              <li
                key={idx}
                className={`p-3.5 space-y-0.5 ${
                  d.urgent
                    ? 'bg-[#FACC15]/18 border-l-4 border-[#FACC15]'
                    : 'bg-white'
                }`}
              >
                <p className="text-xs font-bold text-[#374151]">{d.label}</p>
                <p
                  className={`text-sm font-extrabold break-words ${
                    d.urgent ? 'text-[#071535]' : 'text-black'
                  }`}
                >
                  {d.value}
                </p>
              </li>
            ))}
          </ul>
          <div className="hidden sm:block w-full overflow-x-auto overscroll-x-contain rounded-xl border border-[#CBD5E1] bg-white">
            <table className="w-full min-w-[340px] text-left text-xs sm:text-sm tabular-nums border-collapse">
              <thead>
                <tr className={SCHEME2U_DESIGN.tableHeaderRow}>
                  <th className="px-4 py-2.5 font-extrabold">
                    {isHindi ? 'कार्यक्रम / चरण' : 'Event / Stage'}
                  </th>
                  <th className="px-4 py-2.5 font-extrabold">
                    {isHindi ? 'तिथि' : 'Date'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {validDates.map((d, idx) => (
                  <tr
                    key={idx}
                    className={
                      d.urgent
                        ? 'bg-[#FACC15]/18'
                        : idx % 2 === 1
                        ? 'bg-[#F8FAFC]'
                        : 'bg-white'
                    }
                  >
                    <td className="px-4 py-2.5 font-semibold text-[#374151]">
                      {d.label}
                    </td>
                    <td
                      className={`px-4 py-2.5 font-extrabold ${
                        d.urgent ? 'text-[#071535]' : 'text-black'
                      }`}
                    >
                      {d.value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 6c. Eligibility, Age Limit & Application Fee */}
      {(hasEligibility || hasAgeLimit || hasFee) && (
        <section id="sec-eligibility" className="scroll-mt-24 space-y-4">
          <h2 className={SCHEME2U_DESIGN.sectionTitle}>
            <GraduationCap className="w-5 h-5 shrink-0" />
            <span>{isHindi ? 'पात्रता, आयु सीमा एवं आवेदन शुल्क' : 'Eligibility, Age Limit & Fee'}</span>
          </h2>
          <div className="space-y-4">
            {hasEligibility && (
              <div className="p-4 sm:p-5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-2.5">
                <h3 className="text-sm font-extrabold text-[#0B235B] flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-[#0B235B]" />
                  <span>{isHindi ? profile.fields.eligibility.labelHi : profile.fields.eligibility.labelEn}</span>
                </h3>
                <ol className="space-y-2 text-sm text-black leading-relaxed">
                  {eligibilityLines.map((line, i) => (
                    <li key={i} className="flex items-start gap-2.5 break-words">
                      <span className="w-5 h-5 rounded-md bg-[#0B235B] text-[#FACC15] text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                        {i + 1}
                      </span>
                      <span>{renderInlineFormatted(line)}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {hasAgeLimit && (
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-2">
                <h3 className="text-sm font-extrabold text-[#0B235B] flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#0B235B]" />
                  <span>{isHindi ? profile.fields.ageLimit.labelHi : profile.fields.ageLimit.labelEn}</span>
                </h3>
                <ul className="space-y-1.5 text-sm text-black leading-relaxed tabular-nums">
                  {ageLimitLines.map((line, i) => (
                    <li key={i} className="flex items-start gap-2 break-words">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0B235B] shrink-0 mt-2" />
                      <span>{renderInlineFormatted(line)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {hasFee && (
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-2">
                <h3 className="text-sm font-extrabold text-[#0B235B] flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-[#0B235B]" />
                  <span>{isHindi ? profile.fields.applicationFee.labelHi : profile.fields.applicationFee.labelEn}</span>
                </h3>
                <ul className="space-y-1.5 text-sm text-black leading-relaxed tabular-nums">
                  {feeLines.map((line, i) => (
                    <li key={i} className="flex items-start gap-2 break-words">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0B235B] shrink-0 mt-2" />
                      <span>{renderInlineFormatted(line)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 6d. Selection / Verification / Payment Process */}
      {hasSelection && (
        <section className="space-y-2.5">
          <h2 className={SCHEME2U_DESIGN.sectionTitle}>
            <ShieldCheck className="w-5 h-5 shrink-0" />
            <span>
              {isHindi ? profile.fields.selectionProcess.labelHi : profile.fields.selectionProcess.labelEn}
            </span>
          </h2>
          <RichMarkdownArticle content={selectionProcessText} />
        </section>
      )}

      {/* 6e. Interactive Documents Checklist */}
      {docItems.length > 0 && (
        <section id="sec-documents" className="scroll-mt-24 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b-2 border-[#E2E8F0]">
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0B235B] flex items-center gap-2">
              <FileText className="w-5 h-5 shrink-0" />
              <span>{isHindi ? 'आवश्यक दस्तावेज़ चेकलिस्ट' : 'Required Documents Checklist'}</span>
            </h2>
            {onToggleDoc && (
              <span className="no-print text-xs font-bold text-emerald-700 tabular-nums">
                {checkedCount}/{docItems.length} {isHindi ? 'तैयार' : 'ready'}
              </span>
            )}
          </div>
          {onToggleDoc && (
            <p className="no-print text-xs text-[#374151]">
              {isHindi
                ? 'आवेदन करने से पहले अपने तैयार दस्तावेज़ों पर टिक लगाकर जांच लें।'
                : 'Tap each document below to check off what you already have ready.'}
            </p>
          )}
          <ul className="space-y-2.5">
            {docItems.map((doc, idx) => {
              const isChecked = Boolean(checkedDocs[idx]);
              return (
                <li key={idx}>
                  <button
                    type="button"
                    onClick={() => onToggleDoc?.(idx)}
                    className={`w-full min-h-[44px] flex items-start gap-2.5 p-3 rounded-xl border text-left text-sm transition-colors ${
                      onToggleDoc ? 'cursor-pointer' : 'cursor-default'
                    } ${
                      isChecked
                        ? 'bg-emerald-50 border-emerald-300 text-black'
                        : 'bg-[#F8FAFC] border-[#CBD5E1] text-black hover:border-[#0B235B]'
                    }`}
                  >
                    {isChecked ? (
                      <CheckSquare className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-[#374151] shrink-0 mt-0.5" />
                    )}
                    <span className={`break-words ${isChecked ? 'line-through opacity-80' : ''}`}>
                      {doc}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* 6f. Detailed Vertical Step-by-Step Application Process */}
      {applySteps.length > 0 && (
        <section id="sec-how-to-apply" className="scroll-mt-24 space-y-3.5">
          <h2 className={SCHEME2U_DESIGN.sectionTitle}>
            <ListChecks className="w-5 h-5 shrink-0" />
            <span>{isHindi ? profile.fields.howToApply.labelHi : profile.fields.howToApply.labelEn}</span>
          </h2>
          <ol className="space-y-3">
            {applySteps.map((step) => (
              <li
                key={step.stepNumber}
                className="rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] p-4 space-y-2"
              >
                <div className="flex items-start gap-3">
                  <span className="px-2.5 py-1 rounded-lg bg-[#0B235B] text-[#FACC15] text-xs font-extrabold shrink-0 tabular-nums">
                    Step {step.stepNumber}
                  </span>
                  <h3 className="text-sm sm:text-[15.5px] font-extrabold text-[#0B235B] leading-snug break-words">
                    {renderInlineFormatted(step.title)}
                  </h3>
                </div>
                {step.details.length > 0 && (
                  <ul className="list-disc pl-6 sm:pl-12 space-y-1.5 text-sm text-black leading-relaxed break-words marker:text-[#0B235B]">
                    {step.details.map((detail, di) => (
                      <li key={di}>{renderInlineFormatted(detail)}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* 6g. Important Instructions */}
      {hasInstructions && (
        <section className="p-4 sm:p-5 rounded-xl bg-[#FACC15]/15 border border-[#FACC15] space-y-2">
          <h2 className="text-sm sm:text-base font-extrabold text-[#071535] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[#0B235B] shrink-0" />
            <span>{isHindi ? 'महत्वपूर्ण निर्देश (Important Instructions)' : 'Important Instructions'}</span>
          </h2>
          <div className="text-sm text-black leading-[1.75] break-words">
            <RichMarkdownArticle content={importantInstructionsText} />
          </div>
        </section>
      )}

      {/* 7. Important Links — single deduplicated section immediately above FAQs */}
      {(importantLinksResult.links.length > 0 || showEmptyLinksHint || linksHeaderActions || afterLinksSlot) && (
        <div className="space-y-3">
          {(importantLinksResult.links.length > 0 || showEmptyLinksHint || linksHeaderActions) && (
            <section
              id="sec-official-links"
              data-section="important-links"
              className="scroll-mt-24 rounded-2xl border border-[#CBD5E1] bg-[#EFF6FF] overflow-hidden"
            >
              <div className="px-4 py-3 bg-[#0B235B] text-white text-sm font-extrabold flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <ExternalLink className="w-4 h-4 text-[#FACC15] shrink-0" />
                  <span>{isHindi ? 'महत्वपूर्ण लिंक (Important Links)' : 'Important Links'}</span>
                </span>
                {linksHeaderActions}
              </div>
              {importantLinksResult.links.length > 0 ? (
                <div className="divide-y divide-[#E2E8F0] bg-white">
                  {importantLinksResult.links.map((lnk) => {
                    const canPreviewPdf =
                      Boolean(onPreviewPdf) && lnk.isPdf && hasPdfUrl && lnk.url === pdfUrlTrimmed;
                    return (
                      <div
                        key={lnk.key}
                        className="p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <span className="text-sm font-bold text-black flex flex-wrap items-center gap-2 break-words min-w-0">
                          <span>{lnk.label}</span>
                          {lnk.linkType && (
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold shrink-0 ${
                                lnk.isPdf
                                  ? 'bg-red-100 text-red-800 border border-red-200'
                                  : lnk.kind === 'official'
                                  ? 'bg-blue-50 text-[#0B235B] border border-blue-200'
                                  : 'bg-slate-100 text-slate-800 border border-slate-300'
                              }`}
                            >
                              {lnk.linkType}
                            </span>
                          )}
                        </span>
                        <div className="flex flex-wrap gap-2 shrink-0">
                          {canPreviewPdf && (
                            <button
                              type="button"
                              onClick={onPreviewPdf}
                              className="no-print min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#EFF6FF] text-black text-xs sm:text-sm font-bold cursor-pointer"
                            >
                              <Eye className="w-4 h-4 text-[#0B235B]" />
                              <span>{isHindi ? 'PDF देखें' : 'Preview PDF'}</span>
                            </button>
                          )}
                          <a
                            href={lnk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={
                              lnk.isPdf
                                ? 'min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-extrabold transition-colors'
                                : lnk.kind === 'official'
                                ? 'min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border-2 border-[#0B235B] bg-white text-[#0B235B] hover:bg-[#EFF6FF] text-xs sm:text-sm font-extrabold transition-colors'
                                : lnk.kind === 'primary'
                                ? 'min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#0B235B] hover:bg-[#071535] text-white text-xs sm:text-sm font-extrabold transition-colors'
                                : 'min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-[#0B235B] bg-white text-[#0B235B] hover:bg-[#EFF6FF] text-xs sm:text-sm font-extrabold transition-colors'
                            }
                          >
                            {lnk.isPdf && <FileDown className="w-4 h-4" />}
                            <span>{lnk.actionLabel}</span>
                            {!lnk.isPdf && (
                              <ExternalLink
                                className={`w-3.5 h-3.5 ${lnk.kind === 'primary' ? 'text-[#FACC15]' : ''}`}
                              />
                            )}
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : showEmptyLinksHint ? (
                <div className="p-4 bg-white text-xs text-slate-600">
                  अभी कोई सत्यापित Important Link नहीं दिख रहा है। नीचे दिए गए एडिटर से लिंक जोड़ें या Edit करें।
                </div>
              ) : null}
            </section>
          )}
          {afterLinksSlot}
        </div>
      )}

      {/* 8. FAQs — All answers displayed open by default */}
      {validFaqs.length > 0 && (
        <section id="sec-faqs" data-section="faqs" className="scroll-mt-24 space-y-3">
          <h2 className={SCHEME2U_DESIGN.sectionTitle}>
            <HelpCircle className="w-5 h-5 shrink-0" />
            <span>{isHindi ? 'अक्सर पूछे जाने वाले प्रश्न (FAQs)' : 'Frequently Asked Questions'}</span>
          </h2>
          <div className="space-y-2.5">
            {validFaqs.map((faq, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] overflow-hidden"
              >
                <h3 className="px-4 py-3 text-sm font-bold text-[#0B235B] break-words leading-snug">
                  {stripRawMarkdownSymbols(faq.q)}
                </h3>
                <div className="px-4 pb-3.5 pt-2.5 text-sm text-black bg-white leading-relaxed border-t border-[#E2E8F0] break-words">
                  {renderInlineFormatted(faq.a)}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
