import {
  type CmsImportantLinkEntry,
  type PostFaqItem,
  isSafeHttpUrl
} from '../types/cms';
import {
  getPostContentProfile,
  isMissingConfirmationText,
  parseStructuredHowToApply,
  stripMissingConfirmationLines,
  type PostContentProfile,
  type StructuredHowToStep
} from './postStructure';
import {
  buildCleanImportantLinks,
  deduplicateArticleContent,
  estimateReadingTimeMinutes,
  extractTocFromMarkdown,
  stripRawMarkdownSymbols,
  type CleanImportantLinksResult
} from './markdownRenderer';
import { sanitizeArticleMarkdown } from './articleSanitizer';
import { cleanPublicDateField, cleanPublicText } from './publicContentCleaner';

export interface ArticleRenderInput {
  category?: string;
  titleHi?: string;
  titleEn?: string;
  shortSummaryHi?: string;
  shortSummaryEn?: string;
  fullContentHi?: string;
  fullContentEn?: string;
  organizationHi?: string;
  organizationEn?: string;
  postNameHi?: string;
  postNameEn?: string;
  advertisementNumber?: string;
  totalVacancies?: string;
  salaryPayScale?: string;
  applicationStartDate?: string;
  applicationLastDate?: string;
  examDate?: string;
  admitCardDate?: string;
  resultDate?: string;
  eligibility?: string;
  ageLimit?: string;
  applicationFee?: string;
  requiredDocuments?: string;
  selectionProcess?: string;
  howToApply?: string;
  importantInstructions?: string;
  officialWebsiteUrl?: string;
  officialWebsiteLabel?: string;
  officialSourceUrl?: string;
  officialSourceName?: string;
  officialApplicationUrl?: string;
  officialApplicationLabel?: string;
  officialPdfUrl?: string;
  officialPdfLabel?: string;
  customLinks?: CmsImportantLinkEntry[];
  faqs?: PostFaqItem[];
}

export interface ArticleHighlightItem {
  label: string;
  value: string;
  highlight?: boolean;
  urgent?: boolean;
}

export interface ArticleDateItem {
  label: string;
  value: string;
  urgent: boolean;
}

export interface ArticleTocItem {
  id: string;
  text: string;
}

export interface ArticleRenderModel {
  profile: PostContentProfile;
  title: string;
  orgName: string;
  postRoleName: string;
  summary: string;
  bodyContent: string;
  validDates: ArticleDateItem[];
  summaryHighlights: ArticleHighlightItem[];
  eligibilityLines: string[];
  ageLimitLines: string[];
  feeLines: string[];
  selectionProcessText: string;
  docItems: string[];
  applySteps: StructuredHowToStep[];
  importantInstructionsText: string;
  importantLinksResult: CleanImportantLinksResult;
  validFaqs: PostFaqItem[];
  hasPdfUrl: boolean;
  hasVacancies: boolean;
  hasSalaryOrBenefit: boolean;
  hasAdvtNo: boolean;
  hasEligibility: boolean;
  hasAgeLimit: boolean;
  hasFee: boolean;
  hasSelection: boolean;
  hasInstructions: boolean;
  readingMinutes: number;
  tocItems: ArticleTocItem[];
}

const parseDocumentLines = (raw: string): string[] => {
  return raw
    .split(/\r?\n|•|;/)
    .map((line) => line.replace(/^[-*\d.)\s]+/, '').trim())
    .filter((line) => line.length >= 2 && !isMissingConfirmationText(line));
};

const parseTextLines = (raw: string): string[] =>
  raw
    .split(/\r?\n/)
    .map((l) => l.replace(/^[-*•]\s*/, '').trim())
    .filter((l) => l.length > 0 && !isMissingConfirmationText(l));

/**
 * Single canonical rendering pipeline shared by:
 * - Published Post Detail Page (PostDetailPage.tsx)
 * - One-Click Auto Publish Article Preview (OneClickAutoPublish.tsx)
 * - Admin Post Editor Live Preview (AdminPostEditor.tsx)
 *
 * Guarantees identical sanitization, deduplication, structured-section placement,
 * link grouping, FAQ filtering, and TOC generation before and after publishing.
 */
export function buildArticleRenderModel(
  input: ArticleRenderInput,
  options: { isHindi: boolean }
): ArticleRenderModel {
  const { isHindi } = options;
  const profile = getPostContentProfile(input.category);

  const title = stripRawMarkdownSymbols(
    cleanPublicText(isHindi ? input.titleHi || input.titleEn : input.titleEn || input.titleHi, {
      fieldKind: 'title'
    }).cleaned
  );

  const orgName = (isHindi
    ? input.organizationHi || input.organizationEn
    : input.organizationEn || input.organizationHi) || '';

  const postRoleName = (isHindi
    ? input.postNameHi || input.postNameEn
    : input.postNameEn || input.postNameHi) || '';

  const summary = stripMissingConfirmationLines(
    cleanPublicText(
      isHindi ? input.shortSummaryHi || input.shortSummaryEn : input.shortSummaryEn || input.shortSummaryHi,
      { fieldKind: 'summary' }
    ).cleaned
  ).trim();

  // Sanitize markdown BEFORE deduplication so glued headings/tables behave identically
  // in Admin Preview (pre-save) and Published Post (post-save).
  // Also guard against legacy/auto-generated posts where fullContentEn was saved as a
  // copy of shortSummaryEn (which deduplication would otherwise wipe completely in English mode).
  const hiBody = (input.fullContentHi || '').trim();
  const enBody = (input.fullContentEn || '').trim();
  const hiSummary = (input.shortSummaryHi || '').trim();
  const enSummary = (input.shortSummaryEn || '').trim();
  const normCmp = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
  const isEnBodyStub =
    !enBody ||
    (Boolean(enSummary) && normCmp(enBody) === normCmp(enSummary)) ||
    (hiBody.length >= 250 && enBody.length < 400 && hiBody.length > enBody.length * 2);
  const isHiBodyStub =
    !hiBody ||
    (Boolean(hiSummary) && normCmp(hiBody) === normCmp(hiSummary)) ||
    (enBody.length >= 250 && hiBody.length < 400 && enBody.length > hiBody.length * 2);

  const rawBodyInput = isHindi
    ? isHiBodyStub && enBody
      ? enBody
      : hiBody || enBody
    : isEnBodyStub && hiBody
    ? hiBody
    : enBody || hiBody;
  const sanitizedBodyInput = sanitizeArticleMarkdown(rawBodyInput).cleaned;
  const rawBodyContent = cleanPublicText(sanitizedBodyInput, { fieldKind: 'body' }).cleaned;

  const validDates: ArticleDateItem[] = [
    {
      label: isHindi ? profile.fields.applicationStartDate.labelHi : profile.fields.applicationStartDate.labelEn,
      value: cleanPublicDateField(input.applicationStartDate).cleaned,
      urgent: false
    },
    {
      label: isHindi ? profile.fields.applicationLastDate.labelHi : profile.fields.applicationLastDate.labelEn,
      value: cleanPublicDateField(input.applicationLastDate, { isLastDate: true }).cleaned,
      urgent: true
    },
    {
      label: isHindi ? profile.fields.examDate.labelHi : profile.fields.examDate.labelEn,
      value: cleanPublicDateField(input.examDate).cleaned,
      urgent: false
    },
    {
      label: isHindi ? profile.fields.admitCardDate.labelHi : profile.fields.admitCardDate.labelEn,
      value: cleanPublicDateField(input.admitCardDate).cleaned,
      urgent: false
    },
    {
      label: isHindi ? profile.fields.resultDate.labelHi : profile.fields.resultDate.labelEn,
      value: cleanPublicDateField(input.resultDate).cleaned,
      urgent: false
    }
  ].filter((d) => d.value && d.value.trim().length > 0 && !isMissingConfirmationText(d.value));

  const docItems = input.requiredDocuments
    ? parseDocumentLines(cleanPublicText(input.requiredDocuments, { fieldKind: 'field' }).cleaned).map((d) =>
        stripRawMarkdownSymbols(d)
      )
    : [];

  const applySteps =
    input.howToApply && !isMissingConfirmationText(input.howToApply)
      ? parseStructuredHowToApply(cleanPublicText(input.howToApply, { fieldKind: 'field' }).cleaned)
      : [];

  const validFaqs: PostFaqItem[] = (input.faqs || [])
    .map((f) => ({
      q: cleanPublicText(f?.q || '', { fieldKind: 'faq' }).cleaned,
      a: cleanPublicText(f?.a || '', { fieldKind: 'faq' }).cleaned
    }))
    .filter((f) => f.q.trim() && f.a.trim() && !isMissingConfirmationText(f.a));

  const eligibilityLines = input.eligibility?.trim()
    ? parseTextLines(cleanPublicText(input.eligibility, { fieldKind: 'field' }).cleaned)
    : [];

  const ageLimitLines = input.ageLimit?.trim()
    ? cleanPublicText(input.ageLimit, { fieldKind: 'field' })
        .cleaned.split(/\r?\n|;|•/)
        .map((l) => l.replace(/^[-*•]\s*/, '').trim())
        .filter((l) => l.length > 0 && !isMissingConfirmationText(l))
    : [];

  const feeLines = input.applicationFee?.trim()
    ? cleanPublicText(input.applicationFee, { fieldKind: 'field' })
        .cleaned.split(/\r?\n|;|•/)
        .map((l) => l.replace(/^[-*•]\s*/, '').trim())
        .filter((l) => l.length > 0 && !isMissingConfirmationText(l))
    : [];

  const selectionProcessText = input.selectionProcess?.trim()
    ? stripMissingConfirmationLines(cleanPublicText(input.selectionProcess, { fieldKind: 'field' }).cleaned)
    : '';

  const importantInstructionsText = input.importantInstructions?.trim()
    ? stripMissingConfirmationLines(cleanPublicText(input.importantInstructions, { fieldKind: 'field' }).cleaned)
    : '';

  const importantLinksResult = buildCleanImportantLinks({
    officialWebsiteUrl: input.officialWebsiteUrl,
    officialWebsiteLabel: input.officialWebsiteLabel,
    officialSourceUrl: input.officialSourceUrl,
    officialSourceName: input.officialSourceName,
    officialApplicationUrl: input.officialApplicationUrl,
    officialApplicationLabel:
      input.officialApplicationLabel ||
      (isHindi ? profile.fields.officialApplicationUrl.labelHi : profile.fields.officialApplicationUrl.labelEn),
    officialPdfUrl: input.officialPdfUrl,
    officialPdfLabel:
      input.officialPdfLabel ||
      (isHindi ? profile.fields.officialPdfUrl.labelHi : profile.fields.officialPdfUrl.labelEn),
    customLinks: input.customLinks && input.customLinks.length > 0 ? input.customLinks : undefined,
    topicTitle: isHindi ? input.titleHi || input.titleEn : input.titleEn || input.titleHi,
    isHindi
  });

  const bodyContent = rawBodyContent.trim()
    ? deduplicateArticleContent(rawBodyContent, {
        shortSummary: summary,
        hasStructuredDates: validDates.length > 0,
        hasStructuredEligibility: eligibilityLines.length > 0,
        hasStructuredAge: ageLimitLines.length > 0,
        hasStructuredFee: feeLines.length > 0,
        hasStructuredDocs: docItems.length > 0,
        hasStructuredSelection: Boolean(selectionProcessText.trim()),
        hasStructuredHowToApply: applySteps.length > 0,
        hasStructuredOfficialLinks:
          importantLinksResult.links.length > 0 || Boolean(importantLinksResult.officialWebsite),
        hasStructuredFaqs: validFaqs.length > 0,
        structuredRawTexts: {
          dates: validDates.map((d) => `${d.label} ${d.value}`).join(' '),
          eligibility: eligibilityLines.join(' '),
          docs: input.requiredDocuments || '',
          howToApply: input.howToApply || '',
          selection: selectionProcessText
        }
      })
    : '';

  const hasPdfUrl = isSafeHttpUrl(input.officialPdfUrl);
  const hasVacancies = Boolean(input.totalVacancies?.trim()) && !isMissingConfirmationText(input.totalVacancies);
  const hasSalaryOrBenefit = Boolean(input.salaryPayScale?.trim()) && !isMissingConfirmationText(input.salaryPayScale);
  const hasAdvtNo = Boolean(input.advertisementNumber?.trim()) && !isMissingConfirmationText(input.advertisementNumber);
  const hasEligibility = eligibilityLines.length > 0;
  const hasAgeLimit = ageLimitLines.length > 0;
  const hasFee = feeLines.length > 0;
  const hasSelection = Boolean(selectionProcessText.trim());
  const hasInstructions = Boolean(importantInstructionsText.trim());

  const officialWebsiteDisplay = importantLinksResult.officialWebsite;
  const rawSummaryHighlights: Array<ArticleHighlightItem | null> = [
    orgName ? { label: isHindi ? 'विभाग / संस्था' : 'Organization', value: orgName } : null,
    postRoleName
      ? {
          label: isHindi ? profile.fields.postName.labelHi : profile.fields.postName.labelEn,
          value: postRoleName
        }
      : null,
    hasAdvtNo && input.advertisementNumber
      ? {
          label: isHindi ? profile.fields.advertisementNumber.labelHi : profile.fields.advertisementNumber.labelEn,
          value: input.advertisementNumber
        }
      : null,
    hasVacancies && input.totalVacancies
      ? {
          label: isHindi ? profile.fields.totalVacancies.labelHi : profile.fields.totalVacancies.labelEn,
          value: input.totalVacancies,
          highlight: true
        }
      : null,
    hasSalaryOrBenefit && input.salaryPayScale
      ? {
          label: isHindi ? profile.fields.salaryPayScale.labelHi : profile.fields.salaryPayScale.labelEn,
          value: input.salaryPayScale
        }
      : null,
    input.applicationLastDate && !isMissingConfirmationText(input.applicationLastDate)
      ? {
          label: isHindi ? profile.fields.applicationLastDate.labelHi : profile.fields.applicationLastDate.labelEn,
          value: cleanPublicDateField(input.applicationLastDate, { isLastDate: true }).cleaned,
          urgent: true
        }
      : null,
    officialWebsiteDisplay
      ? {
          label: isHindi ? 'आधिकारिक वेबसाइट' : 'Official Website',
          value:
            officialWebsiteDisplay.name &&
            officialWebsiteDisplay.name.toLowerCase() !== officialWebsiteDisplay.displayUrl.toLowerCase()
              ? `${officialWebsiteDisplay.name} (${officialWebsiteDisplay.displayUrl})`
              : officialWebsiteDisplay.displayUrl
        }
      : null
  ];
  const summaryHighlights = rawSummaryHighlights.filter((x): x is ArticleHighlightItem => x !== null);

  const readingMinutes = estimateReadingTimeMinutes(
    title,
    summary,
    bodyContent,
    input.eligibility,
    input.requiredDocuments,
    input.howToApply,
    input.selectionProcess,
    input.importantInstructions
  );

  const tocItems: ArticleTocItem[] = [];
  if (bodyContent.trim()) {
    for (const h of extractTocFromMarkdown(bodyContent)) {
      tocItems.push({ id: h.id, text: h.text });
    }
  }
  if (validDates.length > 0) {
    tocItems.push({
      id: 'sec-important-dates',
      text: isHindi ? 'महत्वपूर्ण तिथियाँ' : 'Important Dates'
    });
  }
  if (eligibilityLines.length > 0 || ageLimitLines.length > 0 || feeLines.length > 0) {
    tocItems.push({
      id: 'sec-eligibility',
      text: isHindi ? 'पात्रता एवं योग्यता' : 'Eligibility Criteria'
    });
  }
  if (docItems.length > 0) {
    tocItems.push({
      id: 'sec-documents',
      text: isHindi ? 'आवश्यक दस्तावेज़' : 'Required Documents'
    });
  }
  if (applySteps.length > 0) {
    tocItems.push({
      id: 'sec-how-to-apply',
      text: isHindi ? 'आवेदन / जांच प्रक्रिया' : 'How to Apply / Check'
    });
  }
  if (importantLinksResult.links.length > 0) {
    tocItems.push({
      id: 'sec-official-links',
      text: isHindi ? 'महत्वपूर्ण लिंक' : 'Important Links'
    });
  }
  if (validFaqs.length > 0) {
    tocItems.push({
      id: 'sec-faqs',
      text: isHindi ? 'अक्सर पूछे जाने वाले प्रश्न' : 'FAQs'
    });
  }

  return {
    profile,
    title,
    orgName,
    postRoleName,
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
    hasVacancies,
    hasSalaryOrBenefit,
    hasAdvtNo,
    hasEligibility,
    hasAgeLimit,
    hasFee,
    hasSelection,
    hasInstructions,
    readingMinutes,
    tocItems
  };
}
