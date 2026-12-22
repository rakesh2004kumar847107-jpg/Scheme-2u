import { auth } from '../firebase';
import type { CmsPost, SourceEvidenceItem, PostFaqItem } from '../types/cms';

export interface AiGeneratedDraft {
  titleHi: string;
  titleEn: string;
  slug: string;
  seoTitle: string;
  seoDescription: string;
  focusKeywords: string;
  imageAltText: string;
  shortSummaryHi: string;
  shortSummaryEn: string;
  fullContentHi: string;
  fullContentEn: string;
  organizationHi: string;
  organizationEn: string;
  advertisementNumber: string;
  totalVacancies: string;
  salaryPayScale: string;
  applicationStartDate: string;
  applicationLastDate: string;
  examDate: string;
  admitCardDate: string;
  resultDate: string;
  applicationFee: string;
  ageLimit: string;
  eligibility: string;
  requiredDocuments: string;
  selectionProcess: string;
  howToApply: string;
  importantInstructions: string;
  officialApplicationUrl: string;
  officialWebsiteUrl: string;
  officialPdfUrl: string;
  officialSourceName: string;
  stateScope: 'Bihar' | 'Central' | 'All India' | 'State Specific';
  faqs: PostFaqItem[];
  sourceEvidence: SourceEvidenceItem[];
  warnings: string[];
  insufficientSource: boolean;
  insufficientReason?: string;
}

export interface GenerateResponse {
  success: boolean;
  stage?: string;
  draft?: AiGeneratedDraft;
  error?: string;
  blockedBySite?: boolean;
  needsManualPdf?: boolean;
  discoveredPdfLinks?: string[];
  sourceMeta?: {
    websiteFetched?: boolean;
    websiteUrl?: string;
    websiteTitle?: string;
    discoveredPdfLinks?: string[];
    discoveredApplyLinks?: string[];
    pdfFetched?: boolean;
    pdfUrl?: string;
    pdfFileName?: string;
    pdfPages?: number;
    pdfScannedMultimodal?: boolean;
    extractedAt?: string;
  };
}

async function getAdminAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in as Master Admin first.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  };
}

export async function generateDraftFromUrls(params: {
  officialWebsiteUrl: string;
  pdfUrl?: string;
  category: string;
  extraNotes?: string;
}): Promise<GenerateResponse> {
  const headers = await getAdminAuthHeaders();
  const resp = await fetch('/api/ai/fetch-and-generate', {
    method: 'POST',
    headers,
    body: JSON.stringify(params)
  });
  return (await resp.json()) as GenerateResponse;
}

export async function generateDraftFromPdfFile(params: {
  file: File;
  officialWebsiteUrl?: string;
  category: string;
  extraNotes?: string;
}): Promise<GenerateResponse> {
  if (params.file.type !== 'application/pdf') {
    return {
      success: false,
      error: 'Only official PDF files (.pdf) are allowed.'
    };
  }
  if (params.file.size > 10 * 1024 * 1024) {
    return {
      success: false,
      error: 'PDF file size must be 10 MB or smaller.'
    };
  }

  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected PDF file.'));
    reader.readAsDataURL(params.file);
  });

  const headers = await getAdminAuthHeaders();
  const resp = await fetch('/api/ai/upload-pdf-and-generate', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      pdfBase64: base64,
      fileName: params.file.name,
      officialWebsiteUrl: params.officialWebsiteUrl || '',
      category: params.category,
      extraNotes: params.extraNotes || ''
    })
  });
  return (await resp.json()) as GenerateResponse;
}

export type EditorAiAction =
  | 'regenerate_article'
  | 'regenerate_title'
  | 'improve_hindi'
  | 'correct_grammar';

export async function runAiEditorAction(params: {
  action: EditorAiAction;
  titleHi: string;
  titleEn: string;
  shortSummaryHi: string;
  contentHi: string;
  category: string;
  sourceContext?: string;
}): Promise<{
  success: boolean;
  result?: {
    titleHi?: string;
    titleEn?: string;
    shortSummaryHi?: string;
    contentHi?: string;
    notes?: string;
  };
  error?: string;
}> {
  const headers = await getAdminAuthHeaders();
  const resp = await fetch('/api/ai/editor-action', {
    method: 'POST',
    headers,
    body: JSON.stringify(params)
  });
  return await resp.json();
}

export async function recheckOfficialSource(post: CmsPost): Promise<{
  success: boolean;
  checkedAt?: string;
  sourceChanged?: boolean;
  summary?: string;
  changes?: { field: string; oldValue: string; newValue: string; supportingText: string }[];
  error?: string;
}> {
  const headers = await getAdminAuthHeaders();
  const resp = await fetch('/api/ai/recheck-source', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      officialWebsiteUrl: post.officialSourceUrl || post.officialWebsiteUrl || '',
      pdfUrl: post.officialPdfUrl || '',
      existingPost: {
        titleHi: post.titleHi,
        titleEn: post.titleEn,
        applicationStartDate: post.applicationStartDate,
        applicationLastDate: post.applicationLastDate,
        examDate: post.examDate,
        admitCardDate: post.admitCardDate,
        resultDate: post.resultDate,
        applicationFee: post.applicationFee,
        totalVacancies: post.totalVacancies,
        eligibility: post.eligibility,
        officialApplicationUrl: post.officialApplicationUrl
      }
    })
  });
  return await resp.json();
}
