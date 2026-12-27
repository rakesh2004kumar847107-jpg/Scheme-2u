import { CategoryType } from '../types';
import {
  CmsPost,
  PostFaqItem,
  SourceEvidenceItem,
  StateScope,
  slugify
} from '../types/cms';
import {
  ExistingPostIndex,
  normalizeDuplicateTitleKey,
  normalizeNoticeStageKey,
  writeBulkDraftBatch
} from './firestoreService';

export const BULK_IMPORT_CHECKPOINT_KEY = 'scheme2u_bulk_import_checkpoint_v1';

// Manual review workflow batch limits
export const MIN_MANUAL_BATCH_SIZE = 50;
export const DEFAULT_MANUAL_BATCH_SIZE = 55;
export const MAX_MANUAL_BATCH_SIZE = 60;

// Exact allowlist matching src/data/categories.ts & src/data/topicPages.ts (and CategoryType)
export const ALLOWED_BULK_CATEGORIES: readonly CategoryType[] = [
  'jobs',
  'latest-jobs',
  'bihar-jobs',
  'central-jobs',
  'admit-card',
  'results',
  'answer-key',
  'scholarships',
  'pms-scholarship',
  'nsp-scholarship',
  'kanya-utthan',
  'schemes',
  'bihar-yojana',
  'education',
  'bihar-board',
  'university',
  'lnmu',
  'deled',
  'agriculture',
  'farmer-schemes',
  'bihar',
  'central',
  'services',
  'aadhaar',
  'pan-card',
  'voter-id',
  'ration-card',
  'ayushman-bharat',
  'rtps',
  'e-shram',
  'admission'
] as const;

const ALLOWED_CATEGORY_SET = new Set<string>(ALLOWED_BULK_CATEGORIES);
const ALLOWED_STATE_SCOPES = new Set<StateScope>(['Bihar', 'Central', 'All India', 'State Specific']);
const URL_FIELDS = [
  'officialSourceUrl',
  'officialWebsiteUrl',
  'officialApplicationUrl',
  'officialPdfUrl',
  'featuredImageUrl'
] as const;
const DATE_FIELDS = [
  'applicationStartDate',
  'applicationLastDate',
  'examDate',
  'admitCardDate',
  'resultDate',
  'lastVerifiedDate'
] as const;

export type BulkRecordStatus =
  | 'ready'
  | 'duplicate'
  | 'invalid'
  | 'imported'
  | 'failed';

export interface BulkImportPreparedItem {
  rowIndex: number;
  id: string;
  slug: string;
  title: string;
  category: string;
  stateScope: string;
  contentHash: string;
  legacySourceId: string;
  sourceMarkedVerified: boolean;
  priorityTier: number;
  priorityScore: number;
  priorityLabel: string;
  status: BulkRecordStatus;
  reasons: string[];
  estimatedBytes: number;
  lockedPayload: Partial<CmsPost> | null;
  duplicateMatch?: 'id' | 'published_id' | 'slug' | 'legacySourceId' | 'contentHash' | 'sourceTitle' | 'noticeStage' | 'archive_duplicate';
  errorMessage?: string;
}

export interface BulkImportArchiveSummary {
  archiveSignature: string;
  total: number;
  valid: number;
  sourceMarkedVerified: number;
  importedAsVerified: number;
  unverified: number;
  readyToImport: number;
  skippedDuplicates: number;
  invalid: number;
  alreadyImported: number;
  recommendedBatchSize: number; // internal Firestore writeBatch size (10-25)
  manualBatchLimit: number; // manual batch target (50-60)
}

export interface BulkImportCheckpoint {
  archiveSignature: string;
  updatedAt: string;
  importedIds: string[];
  failedMap: Record<string, string>;
  completedBatchCount: number;
  activeBatchNumber: number | null;
  activeBatchIds: string[] | null;
  totalTarget: number;
  batchSize: number;
  lastBatchNumber: number;
}

export interface BulkImportProgress {
  phase: 'idle' | 'running' | 'paused' | 'batch_completed' | 'completed' | 'halted';
  haltReason?: string;
  batchNumber: number;
  totalArchiveTarget: number;
  totalAlreadyImported: number;
  batchTargetCount: number;
  batchImportedCount: number;
  batchFailedCount: number;
  skippedDuplicateCount: number;
  invalidCount: number;
  remainingEligibleCount: number;
  currentInternalBatch: number;
  totalInternalBatches: number;
  internalBatchSize: number;
  progressPercent: number;
  activeBatchIds: string[];
  lastMessage: string;
}

export interface BulkImportFinalReport {
  startedAt: string;
  completedAt: string;
  archiveSignature: string;
  batchNumber: number;
  status: 'batch_completed' | 'completed' | 'paused' | 'halted';
  haltReason?: string;
  manualBatchLimit: number;
  internalBatchSize: number;
  batchesExecuted: number;
  totalInArchive: number;
  validRecords: number;
  sourceMarkedVerified: number;
  importedAsVerified: number;
  unverifiedRecords: number;
  batchImportedCount: number;
  importedCount: number; // total imported across archive so far
  skippedDuplicates: number;
  invalidCount: number;
  failedCount: number;
  remainingCount: number;
  items: {
    rowIndex: number;
    priorityTier: number;
    priorityScore: number;
    priorityLabel: string;
    id: string;
    slug: string;
    title: string;
    category: string;
    stateScope: string;
    status: BulkRecordStatus;
    reasons: string[];
    errorMessage?: string;
    publicationStatus: 'draft' | 'n/a';
    verificationStatus: 'unverified' | 'n/a';
  }[];
}

export function clampManualBatchSize(size?: number): number {
  if (typeof size !== 'number' || !Number.isFinite(size)) {
    return DEFAULT_MANUAL_BATCH_SIZE;
  }
  return Math.max(MIN_MANUAL_BATCH_SIZE, Math.min(MAX_MANUAL_BATCH_SIZE, Math.round(size)));
}

function getString(raw: Record<string, unknown>, key: string): string {
  const v = raw[key];
  return typeof v === 'string' ? v.trim() : '';
}

function isValidHttpUrlForRule(val: string): boolean {
  if (!val) return true;
  if (val.length > 1000) return false;
  if (/\s/.test(val)) return false;
  if (!/^https?:\/\/[^\s]+$/i.test(val)) return false;
  try {
    const parsed = new URL(val);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 2000 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

/**
 * Accepts empty strings, valid ISO YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, or descriptive text
 * (e.g. "Coming Soon", "Notify Soon"), while strictly rejecting impossible numeric dates
 * like 2026-99-99 or 32/13/2026.
 */
export function isValidDateField(val: string): boolean {
  const trimmed = (val || '').trim();
  if (!trimmed) return true;
  if (trimmed.length > 120) return false;

  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
  if (isoMatch) {
    return isValidCalendarDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    return isValidCalendarDate(Number(dmyMatch[3]), Number(dmyMatch[2]), Number(dmyMatch[1]));
  }

  if (/^\d+[/-]\d+([/-]\d+)?$/.test(trimmed)) {
    return false;
  }

  return true;
}

function parseDateMs(val: string): number | null {
  const trimmed = (val || '').trim();
  if (!trimmed) return null;
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const ms = Date.UTC(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    return Number.isNaN(ms) ? null : ms;
  }
  const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    const ms = Date.UTC(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1]));
    return Number.isNaN(ms) ? null : ms;
  }
  return null;
}

function utf8ByteLength(str: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  return str.length * 2;
}

function canonicalStringForHash(raw: Record<string, unknown>): string {
  const parts = [
    getString(raw, 'legacySourceId'),
    getString(raw, 'slug').toLowerCase(),
    getString(raw, 'titleEn').toLowerCase(),
    getString(raw, 'titleHi').toLowerCase(),
    getString(raw, 'category').toLowerCase(),
    String(raw.year ?? ''),
    getString(raw, 'organizationEn').toLowerCase(),
    getString(raw, 'advertisementNumber').toLowerCase(),
    getString(raw, 'officialSourceUrl').toLowerCase(),
    getString(raw, 'applicationLastDate'),
    getString(raw, 'fullContentHi').slice(0, 4000),
    getString(raw, 'fullContentEn').slice(0, 4000)
  ];
  return parts.join('|');
}

function fallbackHexHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export async function sha256Hex(text: string): Promise<string> {
  try {
    if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
      const data = new TextEncoder().encode(text);
      const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback below only if subtle crypto is unavailable in an older runtime
  }
  const base = fallbackHexHash(text);
  return `${base}${fallbackHexHash(text + ':a')}${fallbackHexHash(text + ':b')}${fallbackHexHash(text + ':c')}`;
}

export async function computeContentFingerprint(raw: Record<string, unknown>): Promise<string> {
  const existingHash = getString(raw, 'contentHash').toLowerCase();
  if (/^[a-f0-9]{16,128}$/.test(existingHash)) {
    return existingHash;
  }
  return sha256Hex(canonicalStringForHash(raw));
}

export function makeDeterministicPostId(raw: Record<string, unknown>, fingerprint: string): string {
  const explicitId = getString(raw, 'id');
  const legacyId = getString(raw, 'legacySourceId');
  const rawSlug = getString(raw, 'slug') || getString(raw, 'titleEn') || getString(raw, 'titleHi') || 'record';
  const baseSeed = legacyId || explicitId || rawSlug;
  const safeBase = baseSeed
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 72) || 'item';
  const hashSuffix = (fingerprint || '00000000').slice(0, 8).toLowerCase();
  const id = `imp-${safeBase}-${hashSuffix}`.slice(0, 128);
  return id.replace(/[^a-zA-Z0-9._-]/g, '-');
}

const BIHAR_CATEGORIES = new Set([
  'bihar',
  'bihar-jobs',
  'bihar-yojana',
  'bihar-board',
  'pms-scholarship',
  'kanya-utthan',
  'lnmu',
  'deled',
  'rtps'
]);

function matchesAny(haystack: string, tokens: string[]): boolean {
  return tokens.some((tok) => haystack.includes(tok));
}

/**
 * Computes Scheme 2U's strict Bihar-first editorial priority score (higher = imported first).
 * Tier 1: Bihar govt jobs & recruitment (BPSC, BSSC, BTSC, CSBC, Bihar Police)
 * Tier 2: Bihar scholarships (PMS, NSP, Kanya Utthan, student benefits)
 * Tier 3: Bihar Board (BSEB), DElEd, admissions, exams & results
 * Tier 4: Bihar universities & semester updates
 * Tier 5: Bihar schemes, DBT, payments & agriculture subsidies
 * Tier 6: RTPS, caste, income, residence, Aadhaar, PAN & Voter ID (Bihar)
 * Tier 7: Ration, Ayushman, Labour Card, E-Shram & public services (Bihar)
 * Tier 8: Remaining Bihar updates
 * Tier 9: Important All India jobs, schemes, scholarships & citizen services
 * Tier 10: Remaining All India / other updates
 */
export function computeImportPriority(
  raw: Record<string, unknown>,
  nowMs: number = Date.now()
): { priorityTier: number; priorityScore: number; priorityLabel: string } {
  const category = getString(raw, 'category').toLowerCase();
  const stateScope = getString(raw, 'stateScope').toLowerCase();
  const titleEn = getString(raw, 'titleEn');
  const titleHi = getString(raw, 'titleHi');
  const orgEn = getString(raw, 'organizationEn');
  const orgHi = getString(raw, 'organizationHi');
  const subcat = getString(raw, 'subcategory');
  const tagsText = Array.isArray(raw.tags)
    ? raw.tags.filter((t): t is string => typeof t === 'string').join(' ')
    : '';
  const sourceUrl = getString(raw, 'officialSourceUrl');
  const websiteUrl = getString(raw, 'officialWebsiteUrl');

  const haystack = `${titleEn} ${titleHi} ${orgEn} ${orgHi} ${subcat} ${tagsText} ${sourceUrl} ${websiteUrl} ${category}`.toLowerCase();

  const isExplicitCentral = stateScope === 'central';
  const isBihar =
    stateScope === 'bihar' ||
    BIHAR_CATEGORIES.has(category) ||
    (!isExplicitCentral &&
      matchesAny(haystack, [
        'bihar',
        'bih.nic.in',
        'bihar.gov.in',
        'bpsc',
        'bssc',
        'btsc',
        'csbc',
        'bpssc',
        'bseb',
        'lnmu',
        'brabu',
        'patna university',
        'magadh university',
        'vksu',
        'aku',
        'ppu',
        'tmbu',
        'bnmu',
        'munger university',
        'purnea university',
        'rtps',
        'medhasoft',
        'kanya utthan',
        'pmsonline',
        'deledbihar',
        'बिहार',
        'बीपीएससी',
        'बीएसएससी',
        'बीटीएससी',
        'सीएसबीसी',
        'कन्या उत्थान',
        'मेधासॉफ्ट',
        'बिहार बोर्ड',
        'आरटीपीएस'
      ]));

  // Signal matchers
  const isKeyBiharJobAgency = matchesAny(haystack, [
    'bpsc',
    'bssc',
    'btsc',
    'csbc',
    'bpssc',
    'bihar police',
    'daroga',
    'constable',
    'tre ',
    'tre-',
    'tre 4',
    'tre-4',
    'teacher recruitment',
    'बीपीएससी',
    'बीएसएससी',
    'बीटीएससी',
    'बिहार पुलिस',
    'दरोगा'
  ]);
  const isJob =
    category === 'jobs' ||
    category === 'latest-jobs' ||
    category === 'bihar-jobs' ||
    category === 'central-jobs' ||
    matchesAny(haystack, ['recruitment', 'vacancy', 'bharti', 'job', 'भर्ती', 'नौकरी', 'रिक्ति']);
  const isScholarship =
    category === 'scholarships' ||
    category === 'pms-scholarship' ||
    category === 'nsp-scholarship' ||
    category === 'kanya-utthan' ||
    matchesAny(haystack, ['scholarship', 'pms', 'post matric', 'nsp', 'kanya utthan', 'medhasoft', 'छात्रवृत्ति', 'कन्या उत्थान', 'मेधावृत्ति']);
  const isBoardExamResult =
    category === 'bihar-board' ||
    category === 'deled' ||
    category === 'admission' ||
    category === 'admit-card' ||
    category === 'results' ||
    category === 'answer-key' ||
    category === 'education' ||
    matchesAny(haystack, ['bseb', 'bihar board', 'deled', 'd.el.ed', 'matric', 'inter', 'ofss', 'stet', 'admit card', 'answer key', 'result', 'admission', 'exam', 'बोर्ड', 'प्रवेश', 'रिजल्ट', 'उत्तर कुंजी', 'एडमिट कार्ड']);
  const isUniversity =
    category === 'university' ||
    category === 'lnmu' ||
    matchesAny(haystack, ['university', 'lnmu', 'brabu', 'magadh', 'vksu', 'aku', 'ppu', 'patliputra', 'tmbu', 'bnmu', 'munger', 'purnea', 'semester', 'विश्वविद्यालय', 'सेमेस्टर']);
  const isSchemeOrAgri =
    category === 'schemes' ||
    category === 'bihar-yojana' ||
    category === 'agriculture' ||
    category === 'farmer-schemes' ||
    matchesAny(haystack, ['scheme', 'yojana', 'dbt', 'anudan', 'subsidy', 'agriculture', 'kisan', 'farmer', 'krishi', 'udyami', 'credit card', 'payment', 'fasal', 'योजना', 'अनुदान', 'किसान', 'कृषि', 'डीबीटी']);
  const isRtpsOrId =
    category === 'rtps' ||
    category === 'aadhaar' ||
    category === 'pan-card' ||
    category === 'voter-id' ||
    matchesAny(haystack, ['rtps', 'serviceonline', 'caste', 'income', 'residence', 'domicile', 'ncl', 'ews', 'aadhaar', 'aadhar', 'uidai', 'pan card', 'e-pan', 'voter', 'epic', 'जाति', 'आय', 'निवास', 'आधार', 'पैन', 'वोटर']);
  const isPublicService =
    category === 'ration-card' ||
    category === 'ayushman-bharat' ||
    category === 'e-shram' ||
    category === 'services' ||
    matchesAny(haystack, ['ration', 'epds', 'ayushman', 'pm-jay', 'labour card', 'labor card', 'shram', 'e-shram', 'eshram', 'public service', 'राशन', 'आयुष्मान', 'श्रमिक', 'ई-श्रम', 'लेबर कार्ड']);

  let priorityTier = 10;
  let baseScore = 1000;
  let priorityLabel = 'T10 · All India Other';
  let subBonus = 0;

  if (isBihar) {
    if (isKeyBiharJobAgency || isJob) {
      priorityTier = 1;
      baseScore = 10000;
      priorityLabel = 'T1 · Bihar Jobs';
      if (isKeyBiharJobAgency) subBonus += 250;
    } else if (isScholarship) {
      priorityTier = 2;
      baseScore = 9000;
      priorityLabel = 'T2 · Bihar Scholarship';
      if (matchesAny(haystack, ['pms', 'kanya utthan', 'nsp', 'medhasoft'])) subBonus += 150;
    } else if (isUniversity && !matchesAny(haystack, ['bseb', 'bihar board', 'deled', 'd.el.ed'])) {
      priorityTier = 4;
      baseScore = 7000;
      priorityLabel = 'T4 · Bihar University';
    } else if (isBoardExamResult) {
      priorityTier = 3;
      baseScore = 8000;
      priorityLabel = 'T3 · Bihar Exams/BSEB';
      if (matchesAny(haystack, ['bseb', 'bihar board', 'deled', 'd.el.ed'])) subBonus += 150;
    } else if (isSchemeOrAgri) {
      priorityTier = 5;
      baseScore = 6000;
      priorityLabel = 'T5 · Bihar Schemes/DBT';
      if (matchesAny(haystack, ['dbt', 'payment', 'anudan', 'subsidy', 'udyami'])) subBonus += 100;
    } else if (isRtpsOrId) {
      priorityTier = 6;
      baseScore = 5000;
      priorityLabel = 'T6 · RTPS & ID Services';
      if (matchesAny(haystack, ['rtps', 'caste', 'income', 'residence', 'ncl'])) subBonus += 100;
    } else if (isPublicService) {
      priorityTier = 7;
      baseScore = 4000;
      priorityLabel = 'T7 · Bihar Public Services';
    } else {
      priorityTier = 8;
      baseScore = 3000;
      priorityLabel = 'T8 · Other Bihar';
    }
  } else {
    const isAllIndiaImportant =
      isJob ||
      isScholarship ||
      isSchemeOrAgri ||
      isRtpsOrId ||
      isPublicService ||
      matchesAny(haystack, ['ssc', 'upsc', 'rrb', 'railway', 'ibps', 'sbi', 'pm kisan', 'nsp', 'army', 'navy', 'airforce', 'ctet', 'cuet', 'neet', 'jee']);
    if (isAllIndiaImportant) {
      priorityTier = 9;
      baseScore = 2000;
      priorityLabel = 'T9 · All India Priority';
      if (isJob) subBonus += 120;
      else if (isScholarship) subBonus += 100;
      else if (isSchemeOrAgri) subBonus += 80;
    } else {
      priorityTier = 10;
      baseScore = 1000;
      priorityLabel = 'T10 · All India Other';
    }
  }

  // Urgency bonus based on applicationLastDate / examDate
  const lastDateMs = parseDateMs(getString(raw, 'applicationLastDate'));
  const examDateMs = parseDateMs(getString(raw, 'examDate'));
  let urgencyBonus = 0;
  if (lastDateMs !== null) {
    const daysLeft = (lastDateMs - nowMs) / (1000 * 60 * 60 * 24);
    if (daysLeft >= 0 && daysLeft <= 15) urgencyBonus += 300;
    else if (daysLeft > 15 && daysLeft <= 45) urgencyBonus += 200;
    else if (daysLeft > 45) urgencyBonus += 120;
  }
  if (examDateMs !== null) {
    const examDays = (examDateMs - nowMs) / (1000 * 60 * 60 * 24);
    if (examDays >= 0 && examDays <= 30) urgencyBonus += 80;
    else if (examDays > 30) urgencyBonus += 40;
  }

  // Demand & completeness bonus
  let qualityBonus = 0;
  if (raw.verificationStatus === 'verified') qualityBonus += 80;
  if (getString(raw, 'officialApplicationUrl')) qualityBonus += 40;
  if (getString(raw, 'officialPdfUrl')) qualityBonus += 30;
  if (getString(raw, 'officialSourceUrl')) qualityBonus += 20;
  const year = typeof raw.year === 'number' ? raw.year : 0;
  if (year >= 2026) qualityBonus += 30;

  return {
    priorityTier,
    priorityScore: baseScore + subBonus + urgencyBonus + qualityBonus,
    priorityLabel
  };
}

function normalizeFaqs(val: unknown): PostFaqItem[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
    .map((f) => ({
      q: typeof f.q === 'string' ? f.q.trim().slice(0, 240) : '',
      a: typeof f.a === 'string' ? f.a.trim().slice(0, 600) : ''
    }))
    .filter((f) => f.q && f.a)
    .slice(0, 12);
}

function normalizeSourceEvidenceDowngraded(val: unknown): SourceEvidenceItem[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((ev): ev is Record<string, unknown> => Boolean(ev && typeof ev === 'object'))
    .slice(0, 30)
    .map((ev) => {
      const rawStatus = typeof ev.status === 'string' ? ev.status : 'unverified';
      const safeStatus: SourceEvidenceItem['status'] =
        rawStatus === 'missing' || rawStatus === 'conflict' || rawStatus === 'needs_review'
          ? rawStatus
          : 'unverified';
      const sourceUrl = typeof ev.sourceUrl === 'string' && isValidHttpUrlForRule(ev.sourceUrl.trim())
        ? ev.sourceUrl.trim()
        : '';
      return {
        field: typeof ev.field === 'string' ? ev.field.trim().slice(0, 100) || 'Field' : 'Field',
        value: typeof ev.value === 'string' ? ev.value.trim().slice(0, 300) : '',
        sourceUrl,
        supportingText: typeof ev.supportingText === 'string' ? ev.supportingText.trim().slice(0, 500) : '',
        pageReference: typeof ev.pageReference === 'string' ? ev.pageReference.trim().slice(0, 40) : '',
        extractedAt: typeof ev.extractedAt === 'string' && ev.extractedAt.trim()
          ? ev.extractedAt.trim().slice(0, 40)
          : new Date().toISOString(),
        // STRICT DRAFT-ONLY SECURITY: never preserve 'verified' evidence status on bulk import
        status: safeStatus
      };
    });
}

/**
 * Forces strict draft-only and unverified state regardless of input values.
 * Clears verifiedBy, verifiedByEmail, lastVerifiedDate, and publishedAt.
 */
export function enforceDraftOnlyFields(
  raw: Record<string, unknown>,
  docId: string,
  fingerprint: string,
  resolvedSlug: string
): Partial<CmsPost> {
  const titleEn = getString(raw, 'titleEn') || getString(raw, 'titleHi');
  const rawScope = getString(raw, 'stateScope');
  const stateScope: StateScope = ALLOWED_STATE_SCOPES.has(rawScope as StateScope)
    ? (rawScope as StateScope)
    : 'Bihar';
  const rawYear = typeof raw.year === 'number' && Number.isInteger(raw.year) ? raw.year : new Date().getFullYear();

  const existingFlags = Array.isArray(raw.reviewFlags)
    ? raw.reviewFlags.filter((f): f is string => typeof f === 'string' && f.trim().length > 0).map((f) => f.trim().slice(0, 80))
    : [];
  const mergedFlags = Array.from(new Set(['BULK_IMPORTED_DRAFT', ...existingFlags])).slice(0, 12);

  const tags = Array.isArray(raw.tags)
    ? raw.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).map((t) => t.trim().slice(0, 40)).slice(0, 20)
    : [];

  const aiWarnings = Array.isArray(raw.aiWarnings)
    ? raw.aiWarnings.filter((w): w is string => typeof w === 'string' && w.trim().length > 0).map((w) => w.trim().slice(0, 240)).slice(0, 20)
    : [];

  return {
    id: docId,
    slug: resolvedSlug,
    titleEn: titleEn.slice(0, 240),
    titleHi: getString(raw, 'titleHi').slice(0, 300),
    shortSummaryEn: getString(raw, 'shortSummaryEn').slice(0, 1000),
    shortSummaryHi: getString(raw, 'shortSummaryHi').slice(0, 1200),
    fullContentEn: getString(raw, 'fullContentEn').slice(0, 60000),
    fullContentHi: getString(raw, 'fullContentHi').slice(0, 60000),
    category: getString(raw, 'category') as CategoryType,
    subcategory: getString(raw, 'subcategory').slice(0, 80),
    stateScope,
    year: rawYear,
    featuredImageUrl: getString(raw, 'featuredImageUrl'),
    imageAltText: getString(raw, 'imageAltText').slice(0, 240),
    organizationEn: getString(raw, 'organizationEn').slice(0, 240),
    organizationHi: getString(raw, 'organizationHi').slice(0, 300),
    postNameEn: getString(raw, 'postNameEn').slice(0, 240),
    postNameHi: getString(raw, 'postNameHi').slice(0, 300),
    advertisementNumber: getString(raw, 'advertisementNumber').slice(0, 120),
    totalVacancies: getString(raw, 'totalVacancies').slice(0, 120),
    salaryPayScale: getString(raw, 'salaryPayScale').slice(0, 200),
    applicationStartDate: getString(raw, 'applicationStartDate').slice(0, 120),
    applicationLastDate: getString(raw, 'applicationLastDate').slice(0, 120),
    examDate: getString(raw, 'examDate').slice(0, 120),
    admitCardDate: getString(raw, 'admitCardDate').slice(0, 120),
    resultDate: getString(raw, 'resultDate').slice(0, 120),
    eligibility: getString(raw, 'eligibility').slice(0, 8000),
    ageLimit: getString(raw, 'ageLimit').slice(0, 1000),
    applicationFee: getString(raw, 'applicationFee').slice(0, 2000),
    requiredDocuments: getString(raw, 'requiredDocuments').slice(0, 6000),
    selectionProcess: getString(raw, 'selectionProcess').slice(0, 4000),
    howToApply: getString(raw, 'howToApply').slice(0, 8000),
    officialApplicationUrl: getString(raw, 'officialApplicationUrl'),
    officialPdfUrl: getString(raw, 'officialPdfUrl'),
    officialWebsiteUrl: getString(raw, 'officialWebsiteUrl'),
    importantInstructions: getString(raw, 'importantInstructions').slice(0, 6000),
    officialSourceName: getString(raw, 'officialSourceName').slice(0, 240),
    officialSourceUrl: getString(raw, 'officialSourceUrl'),
    // STRICT DRAFT-ONLY SECURITY LOCK: always force unverified + draft & clear verification metadata
    lastVerifiedDate: '',
    verifiedBy: '',
    verifiedByEmail: '',
    verificationStatus: 'unverified',
    publicationStatus: 'draft',
    publishedAt: '',
    seoTitle: getString(raw, 'seoTitle').slice(0, 200),
    seoDescription: getString(raw, 'seoDescription').slice(0, 400),
    focusKeywords: getString(raw, 'focusKeywords').slice(0, 500),
    tags,
    faqs: normalizeFaqs(raw.faqs),
    sourceEvidence: normalizeSourceEvidenceDowngraded(raw.sourceEvidence),
    aiWarnings,
    aiGenerated: Boolean(raw.aiGenerated),
    lastSourceCheckAt: getString(raw, 'lastSourceCheckAt').slice(0, 60),
    sourceChangedFlag: false,
    sourceChangeSummary: '',
    contentHash: fingerprint.slice(0, 128),
    reviewFlags: mergedFlags,
    legacySourceId: getString(raw, 'legacySourceId').slice(0, 160)
  };
}

export interface RecordValidationResult {
  valid: boolean;
  reasons: string[];
  resolvedSlug: string;
  sourceMarkedVerified: boolean;
}

export function validateImportRecord(raw: unknown): RecordValidationResult {
  const reasons: string[] = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, reasons: ['Record must be a JSON object.'], resolvedSlug: '', sourceMarkedVerified: false };
  }

  const obj = raw as Record<string, unknown>;
  const sourceMarkedVerified = obj.verificationStatus === 'verified';

  const titleEn = getString(obj, 'titleEn');
  const titleHi = getString(obj, 'titleHi');
  if (!titleEn && !titleHi) {
    reasons.push('Missing mandatory title (titleEn or titleHi).');
  }
  if (titleEn.length > 240) {
    reasons.push('titleEn exceeds firestore.rules max length of 240 chars.');
  }
  if (titleHi.length > 300) {
    reasons.push('titleHi exceeds firestore.rules max length of 300 chars.');
  }

  const rawSlug = getString(obj, 'slug');
  const resolvedSlug = rawSlug ? slugify(rawSlug) : slugify(titleEn || titleHi);
  if (rawSlug && !/^[a-z0-9-]+$/.test(rawSlug.toLowerCase())) {
    reasons.push('Invalid slug format (only lowercase letters, numbers, and hyphens allowed).');
  }
  if (!resolvedSlug || resolvedSlug.length > 160 || !/^[a-z0-9-]+$/.test(resolvedSlug)) {
    reasons.push('Resolved slug is invalid or exceeds 160 chars.');
  }

  const category = getString(obj, 'category');
  if (!category) {
    reasons.push('Missing mandatory category.');
  } else if (!ALLOWED_CATEGORY_SET.has(category)) {
    reasons.push(`Unsupported category "${category}".`);
  }

  if (obj.year !== undefined && obj.year !== null) {
    if (typeof obj.year !== 'number' || !Number.isInteger(obj.year) || obj.year < 2000 || obj.year > 2100) {
      reasons.push('Invalid year (must be an integer between 2000 and 2100).');
    }
  }

  const shortSummaryEn = getString(obj, 'shortSummaryEn');
  const shortSummaryHi = getString(obj, 'shortSummaryHi');
  if (shortSummaryEn.length > 1000) reasons.push('shortSummaryEn exceeds 1000 chars.');
  if (shortSummaryHi.length > 1200) reasons.push('shortSummaryHi exceeds 1200 chars.');

  const fullContentEn = getString(obj, 'fullContentEn');
  const fullContentHi = getString(obj, 'fullContentHi');
  if (fullContentEn.length > 60000) reasons.push('fullContentEn exceeds firestore.rules max of 60000 chars.');
  if (fullContentHi.length > 60000) reasons.push('fullContentHi exceeds firestore.rules max of 60000 chars.');

  for (const field of URL_FIELDS) {
    const val = getString(obj, field);
    if (val && !isValidHttpUrlForRule(val)) {
      reasons.push(`Invalid URL in ${field} (must be http:// or https://, <= 1000 chars, no spaces).`);
    }
  }

  for (const field of DATE_FIELDS) {
    const val = getString(obj, field);
    if (val && !isValidDateField(val)) {
      reasons.push(`Invalid date format in ${field}: "${val}".`);
    }
  }

  if (Array.isArray(obj.tags) && obj.tags.length > 20) {
    reasons.push('tags array exceeds max of 20 items.');
  }
  if (Array.isArray(obj.reviewFlags) && obj.reviewFlags.length > 12) {
    reasons.push('reviewFlags array exceeds max of 12 items.');
  }
  if (Array.isArray(obj.faqs) && obj.faqs.length > 12) {
    reasons.push('faqs array exceeds max of 12 items.');
  }
  if (Array.isArray(obj.sourceEvidence) && obj.sourceEvidence.length > 30) {
    reasons.push('sourceEvidence array exceeds max of 30 items.');
  }
  if (Array.isArray(obj.aiWarnings) && obj.aiWarnings.length > 20) {
    reasons.push('aiWarnings array exceeds max of 20 items.');
  }
  if (Array.isArray(obj.editHistory) && obj.editHistory.length > 20) {
    reasons.push('editHistory array exceeds max of 20 items.');
  }

  return {
    valid: reasons.length === 0,
    reasons,
    resolvedSlug,
    sourceMarkedVerified
  };
}

export function extractArchiveRecords(parsed: unknown): unknown[] {
  if (Array.isArray(parsed)) return parsed;
  if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.posts)) return obj.posts;
    if (Array.isArray(obj.records)) return obj.records;
    if (Array.isArray(obj.items)) return obj.items;
    if (Array.isArray(obj.data)) return obj.data;
  }
  throw new Error('Archive JSON must be an array of posts or an object containing a "posts", "records", "items", or "data" array.');
}

/**
 * Dynamically calculates a safe internal Firestore writeBatch size (10–25 docs)
 * targeting <= ~250 KB per atomic commit.
 */
export function calculateSafeBatchSize(items: BulkImportPreparedItem[]): number {
  const ready = items.filter((i) => i.status === 'ready' || i.status === 'failed');
  if (ready.length === 0) return 15;
  const totalBytes = ready.reduce((sum, item) => sum + item.estimatedBytes, 0);
  const avgBytes = Math.max(1, totalBytes / ready.length);
  const targetBatchBytes = 250 * 1024;
  const computed = Math.floor(targetBatchBytes / avgBytes);
  return Math.max(10, Math.min(25, computed));
}

export function sortItemsByPriority(items: BulkImportPreparedItem[]): BulkImportPreparedItem[] {
  return [...items].sort((a, b) => {
    if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
    if (a.priorityTier !== b.priorityTier) return a.priorityTier - b.priorityTier;
    if (a.rowIndex !== b.rowIndex) return a.rowIndex - b.rowIndex;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Returns the exact next batch of eligible posts (clamped to 50–60, or fewer if <50 remain).
 * Never returns duplicates, invalid items, or already-imported items.
 */
export function selectNextBatchItems(
  items: BulkImportPreparedItem[],
  manualBatchLimit: number = DEFAULT_MANUAL_BATCH_SIZE,
  activeBatchIds?: string[] | null
): BulkImportPreparedItem[] {
  const limit = clampManualBatchSize(manualBatchLimit);
  if (activeBatchIds && activeBatchIds.length > 0) {
    const activeSet = new Set(activeBatchIds);
    return sortItemsByPriority(
      items.filter((it) => activeSet.has(it.id) && it.status === 'ready' && Boolean(it.lockedPayload))
    ).slice(0, limit);
  }
  return sortItemsByPriority(
    items.filter((it) => it.status === 'ready' && Boolean(it.lockedPayload))
  ).slice(0, limit);
}

export async function prepareImportArchive(
  rawRecords: unknown[],
  existingIndex: ExistingPostIndex,
  options?: {
    manualBatchLimit?: number;
    nowMs?: number;
  }
): Promise<{
  items: BulkImportPreparedItem[];
  summary: BulkImportArchiveSummary;
}> {
  const nowMs = options?.nowMs ?? Date.now();
  const manualBatchLimit = clampManualBatchSize(options?.manualBatchLimit);
  const rawPrepared: BulkImportPreparedItem[] = [];
  const seenIds = new Set<string>();
  const seenSlugs = new Set<string>();
  const seenLegacyIds = new Set<string>();
  const seenHashes = new Set<string>();
  const seenSourceTitleKeys = new Set<string>();
  const seenNoticeStageKeys = new Set<string>();

  for (let i = 0; i < rawRecords.length; i++) {
    const raw = rawRecords[i];
    const validation = validateImportRecord(raw);
    const obj = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
    const title = getString(obj, 'titleHi') || getString(obj, 'titleEn') || `Row #${i + 1}`;
    const category = getString(obj, 'category') || 'unknown';
    const stateScope = getString(obj, 'stateScope') || 'Bihar';
    const legacySourceId = getString(obj, 'legacySourceId');
    const fingerprint = await computeContentFingerprint(obj);
    const docId = makeDeterministicPostId(obj, fingerprint);
    const slugLower = validation.resolvedSlug.toLowerCase();
    const sourceTitleKey = normalizeDuplicateTitleKey(
      getString(obj, 'officialSourceUrl'),
      getString(obj, 'titleEn') || getString(obj, 'titleHi')
    );
    const noticeStageKey = normalizeNoticeStageKey(
      getString(obj, 'advertisementNumber'),
      category,
      `${getString(obj, 'subcategory')} ${getString(obj, 'titleEn')} ${getString(obj, 'titleHi')}`
    );
    const priority = computeImportPriority(obj, nowMs);

    if (!validation.valid) {
      rawPrepared.push({
        rowIndex: i + 1,
        id: docId,
        slug: validation.resolvedSlug,
        title,
        category,
        stateScope,
        contentHash: fingerprint,
        legacySourceId,
        sourceMarkedVerified: validation.sourceMarkedVerified,
        ...priority,
        status: 'invalid',
        reasons: validation.reasons,
        estimatedBytes: 0,
        lockedPayload: null
      });
      continue;
    }

    let duplicateMatch: BulkImportPreparedItem['duplicateMatch'];
    let duplicateReason = '';

    if (existingIndex.publishedIds.has(docId)) {
      duplicateMatch = 'published_id';
      duplicateReason = 'Matches an existing PUBLISHED post ID (protected — never overwritten).';
    } else if (existingIndex.ids.has(docId)) {
      duplicateMatch = 'id';
      duplicateReason = 'Document ID already exists in Firestore.';
    } else if (existingIndex.slugs.has(slugLower)) {
      duplicateMatch = 'slug';
      duplicateReason = `Slug "${slugLower}" already exists in Firestore.`;
    } else if (legacySourceId && existingIndex.legacySourceIds.has(legacySourceId)) {
      duplicateMatch = 'legacySourceId';
      duplicateReason = `Legacy source ID "${legacySourceId}" already exists in Firestore.`;
    } else if (existingIndex.contentHashes.has(fingerprint.toLowerCase())) {
      duplicateMatch = 'contentHash';
      duplicateReason = 'Matching content SHA-256 hash already exists in Firestore.';
    } else if (sourceTitleKey && existingIndex.sourceTitleKeys.has(sourceTitleKey)) {
      duplicateMatch = 'sourceTitle';
      duplicateReason = 'Matching Official Source URL + Title already exists in Firestore.';
    } else if (noticeStageKey && existingIndex.noticeStageKeys?.has(noticeStageKey)) {
      duplicateMatch = 'noticeStage';
      duplicateReason = 'Matching Notification/Advt. Number + Category + Update Stage already exists in Firestore (genuine follow-up stages like Admit Card/Result/DV are allowed separately).';
    } else if (
      seenIds.has(docId) ||
      seenSlugs.has(slugLower) ||
      (legacySourceId && seenLegacyIds.has(legacySourceId)) ||
      seenHashes.has(fingerprint.toLowerCase()) ||
      (sourceTitleKey && seenSourceTitleKeys.has(sourceTitleKey)) ||
      (noticeStageKey && seenNoticeStageKeys.has(noticeStageKey))
    ) {
      duplicateMatch = 'archive_duplicate';
      duplicateReason = 'Duplicate of an earlier record inside this archive.';
    }

    if (duplicateMatch) {
      rawPrepared.push({
        rowIndex: i + 1,
        id: docId,
        slug: validation.resolvedSlug,
        title,
        category,
        stateScope,
        contentHash: fingerprint,
        legacySourceId,
        sourceMarkedVerified: validation.sourceMarkedVerified,
        ...priority,
        status: 'duplicate',
        reasons: [duplicateReason],
        duplicateMatch,
        estimatedBytes: 0,
        lockedPayload: null
      });
      continue;
    }

    seenIds.add(docId);
    seenSlugs.add(slugLower);
    if (legacySourceId) seenLegacyIds.add(legacySourceId);
    seenHashes.add(fingerprint.toLowerCase());
    if (sourceTitleKey) seenSourceTitleKeys.add(sourceTitleKey);
    if (noticeStageKey) seenNoticeStageKeys.add(noticeStageKey);

    const lockedPayload = enforceDraftOnlyFields(obj, docId, fingerprint, validation.resolvedSlug);
    const estimatedBytes = utf8ByteLength(JSON.stringify(lockedPayload)) + 512;

    rawPrepared.push({
      rowIndex: i + 1,
      id: docId,
      slug: validation.resolvedSlug,
      title,
      category,
      stateScope,
      contentHash: fingerprint,
      legacySourceId,
      sourceMarkedVerified: validation.sourceMarkedVerified,
      ...priority,
      status: 'ready',
      reasons: validation.sourceMarkedVerified
        ? ['Source marked verified — strictly locked to Draft/Unverified for manual review.']
        : [],
      estimatedBytes,
      lockedPayload
    });
  }

  // Sort eligible items strictly by Bihar-first editorial priority
  const items = sortItemsByPriority(rawPrepared);

  // Compute stable archive signature independent of sort order
  const archiveSignature = await sha256Hex(
    [...rawPrepared]
      .sort((a, b) => a.rowIndex - b.rowIndex)
      .map((it) => `${it.id}:${it.contentHash}`)
      .join('\n')
  );

  const recommendedBatchSize = calculateSafeBatchSize(items);
  const valid = items.filter((it) => it.status !== 'invalid').length;
  const sourceMarkedVerified = items.filter((it) => it.sourceMarkedVerified).length;
  const readyToImport = items.filter((it) => it.status === 'ready').length;
  const skippedDuplicates = items.filter((it) => it.status === 'duplicate').length;
  const invalid = items.filter((it) => it.status === 'invalid').length;

  return {
    items,
    summary: {
      archiveSignature,
      total: items.length,
      valid,
      sourceMarkedVerified,
      importedAsVerified: 0,
      unverified: items.length - sourceMarkedVerified,
      readyToImport,
      skippedDuplicates,
      invalid,
      alreadyImported: 0,
      recommendedBatchSize,
      manualBatchLimit
    }
  };
}

export function applyCheckpointToItems(
  items: BulkImportPreparedItem[],
  cp: BulkImportCheckpoint | null
): BulkImportPreparedItem[] {
  if (!cp) return items;
  const importedSet = new Set(cp.importedIds || []);
  return sortItemsByPriority(
    items.map((it) => {
      if (it.status === 'duplicate' || it.status === 'invalid') return { ...it };
      if (importedSet.has(it.id)) {
        return { ...it, status: 'imported' as const, errorMessage: undefined };
      }
      if (cp.failedMap && cp.failedMap[it.id]) {
        return { ...it, status: 'failed' as const, errorMessage: cp.failedMap[it.id] };
      }
      return { ...it };
    })
  );
}

export function loadCheckpoint(archiveSignature: string): BulkImportCheckpoint | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(BULK_IMPORT_CHECKPOINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BulkImportCheckpoint>;
    if (!parsed || parsed.archiveSignature !== archiveSignature || !Array.isArray(parsed.importedIds)) {
      return null;
    }
    return {
      archiveSignature: parsed.archiveSignature,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      importedIds: parsed.importedIds,
      failedMap: parsed.failedMap && typeof parsed.failedMap === 'object' ? parsed.failedMap : {},
      completedBatchCount: typeof parsed.completedBatchCount === 'number' ? parsed.completedBatchCount : 0,
      activeBatchNumber: typeof parsed.activeBatchNumber === 'number' ? parsed.activeBatchNumber : null,
      activeBatchIds: Array.isArray(parsed.activeBatchIds) ? parsed.activeBatchIds : null,
      totalTarget: typeof parsed.totalTarget === 'number' ? parsed.totalTarget : 0,
      batchSize: typeof parsed.batchSize === 'number' ? clampManualBatchSize(parsed.batchSize) : DEFAULT_MANUAL_BATCH_SIZE,
      lastBatchNumber: typeof parsed.lastBatchNumber === 'number' ? parsed.lastBatchNumber : 0
    };
  } catch {
    return null;
  }
}

export function saveCheckpoint(cp: BulkImportCheckpoint): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(BULK_IMPORT_CHECKPOINT_KEY, JSON.stringify(cp));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearCheckpoint(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(BULK_IMPORT_CHECKPOINT_KEY);
  } catch {
    // Ignore
  }
}

export function isNonRetryableImportError(err: unknown): boolean {
  const raw = err as { code?: unknown; message?: unknown };
  const code = typeof raw?.code === 'string' ? raw.code.toLowerCase() : '';
  const msg = err instanceof Error ? err.message.toLowerCase() : typeof raw?.message === 'string' ? raw.message.toLowerCase() : '';
  return (
    code.includes('permission-denied') ||
    code.includes('unauthenticated') ||
    code.includes('resource-exhausted') ||
    code.includes('invalid-argument') ||
    msg.includes('permission-denied') ||
    msg.includes('unauthenticated') ||
    msg.includes('resource-exhausted') ||
    msg.includes('missing or insufficient permissions') ||
    msg.includes('quota exceeded') ||
    msg.includes('master admin sign-in required')
  );
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export type ManualBatchMode = 'next_batch' | 'resume_batch' | 'retry_failed';

export interface RunManualBatchOptions {
  items: BulkImportPreparedItem[];
  archiveSignature: string;
  mode?: ManualBatchMode;
  manualBatchLimit?: number; // 50-60 hard-capped manual batch limit
  internalBatchSize?: number; // 10-25 safe Firestore writeBatch size
  maxRetries?: number;
  shouldPause?: () => boolean;
  onProgress?: (progress: BulkImportProgress) => void;
  onItemsUpdated?: (items: BulkImportPreparedItem[]) => void;
  writeBatchFn?: (batch: { id: string; input: Partial<CmsPost> }[], batchLabel: string) => Promise<string[]>;
  sleepFn?: (ms: number) => Promise<void>;
  persistCheckpoint?: boolean;
}

/**
 * Executes strictly ONE manual review batch (50–60 max unique eligible posts,
 * or all remaining eligible posts when <50 remain).
 * Internally commits sequentially in safe 10–25 document Firestore batches.
 * Stops completely when the selected batch finishes and waits for the next click.
 */
export async function runManualBatchImport(options: RunManualBatchOptions): Promise<{
  items: BulkImportPreparedItem[];
  report: BulkImportFinalReport;
  checkpoint: BulkImportCheckpoint;
}> {
  const startedAt = new Date().toISOString();
  const mode: ManualBatchMode = options.mode || 'next_batch';
  const manualBatchLimit = clampManualBatchSize(options.manualBatchLimit);
  const workingItems: BulkImportPreparedItem[] = sortItemsByPriority(
    options.items.map((it) => ({ ...it, reasons: [...it.reasons] }))
  );
  const writeBatchFn = options.writeBatchFn || writeBulkDraftBatch;
  const sleepFn = options.sleepFn || defaultSleep;
  const maxRetries = options.maxRetries ?? 2;
  const internalBatchSize = Math.max(
    1,
    Math.min(25, options.internalBatchSize || calculateSafeBatchSize(workingItems))
  );
  const persistCheckpoint = options.persistCheckpoint !== false;

  const existingCp = persistCheckpoint ? loadCheckpoint(options.archiveSignature) : null;
  const importedIdSet = new Set<string>(existingCp?.importedIds || []);
  const failedMap: Record<string, string> = { ...(existingCp?.failedMap || {}) };
  let completedBatchCount = existingCp?.completedBatchCount || 0;

  // Also include items already marked 'imported' in memory
  for (const item of workingItems) {
    if (item.status === 'imported') {
      importedIdSet.add(item.id);
      delete failedMap[item.id];
    } else if (importedIdSet.has(item.id) && item.status !== 'duplicate' && item.status !== 'invalid') {
      item.status = 'imported';
      item.errorMessage = undefined;
      delete failedMap[item.id];
    }
  }

  let selectedQueue: BulkImportPreparedItem[] = [];
  let batchNumber = completedBatchCount + 1;

  if (mode === 'retry_failed') {
    // Retry ONLY failed items that are NOT already imported (never creates duplicates)
    selectedQueue = sortItemsByPriority(
      workingItems.filter(
        (it) =>
          it.status === 'failed' &&
          !importedIdSet.has(it.id) &&
          Boolean(it.lockedPayload)
      )
    ).slice(0, MAX_MANUAL_BATCH_SIZE);
    for (const item of selectedQueue) {
      item.status = 'ready';
      item.errorMessage = undefined;
      delete failedMap[item.id];
    }
    batchNumber = existingCp?.activeBatchNumber || Math.max(1, completedBatchCount);
  } else if (mode === 'resume_batch' && existingCp?.activeBatchIds && existingCp.activeBatchIds.length > 0) {
    const activeSet = new Set(existingCp.activeBatchIds);
    selectedQueue = sortItemsByPriority(
      workingItems.filter(
        (it) =>
          activeSet.has(it.id) &&
          it.status === 'ready' &&
          !importedIdSet.has(it.id) &&
          Boolean(it.lockedPayload)
      )
    ).slice(0, MAX_MANUAL_BATCH_SIZE);
    batchNumber = existingCp.activeBatchNumber || completedBatchCount + 1;
  } else {
    // Fresh manual batch: pick top prioritized eligible posts (hard max 60)
    selectedQueue = selectNextBatchItems(
      workingItems.filter((it) => !importedIdSet.has(it.id)),
      manualBatchLimit,
      null
    );
    batchNumber = completedBatchCount + 1;
  }

  const batchSelectedIdSet = new Set(selectedQueue.map((it) => it.id));
  const totalArchiveTarget = workingItems.filter(
    (it) => it.status === 'ready' || it.status === 'imported' || it.status === 'failed'
  ).length;
  const skippedDuplicateCount = workingItems.filter((it) => it.status === 'duplicate').length;
  const invalidCount = workingItems.filter((it) => it.status === 'invalid').length;
  const totalInternalBatches = Math.max(0, Math.ceil(selectedQueue.length / internalBatchSize));

  let activeBatchIds: string[] | null =
    mode === 'resume_batch' && existingCp?.activeBatchIds
      ? [...existingCp.activeBatchIds]
      : selectedQueue.map((it) => it.id);
  let batchesExecuted = 0;
  let finalStatus: BulkImportFinalReport['status'] = 'batch_completed';
  let haltReason: string | undefined;

  const persistCurrentCp = (nextStatus: BulkImportFinalReport['status'], lastInternal: number) => {
    const remaining = workingItems.filter((it) => it.status === 'ready').length;
    const failedCount = workingItems.filter((it) => it.status === 'failed').length;
    const cp: BulkImportCheckpoint = {
      archiveSignature: options.archiveSignature,
      updatedAt: new Date().toISOString(),
      importedIds: Array.from(importedIdSet),
      failedMap,
      completedBatchCount,
      activeBatchNumber:
        nextStatus === 'paused' || nextStatus === 'halted' || failedCount > 0
          ? batchNumber
          : null,
      activeBatchIds:
        nextStatus === 'paused' || nextStatus === 'halted'
          ? activeBatchIds
          : null,
      totalTarget: totalArchiveTarget,
      batchSize: manualBatchLimit,
      lastBatchNumber: lastInternal
    };
    if (persistCheckpoint) {
      if (remaining === 0 && failedCount === 0 && nextStatus === 'completed') {
        clearCheckpoint();
      } else {
        saveCheckpoint(cp);
      }
    }
    return cp;
  };

  const emitProgress = (
    phase: BulkImportProgress['phase'],
    currentInternal: number,
    runningIds: string[],
    lastMessage: string
  ) => {
    const totalAlreadyImported = workingItems.filter((it) => it.status === 'imported').length;
    const batchImportedCount = workingItems.filter(
      (it) => batchSelectedIdSet.has(it.id) && it.status === 'imported'
    ).length;
    const batchFailedCount = workingItems.filter(
      (it) => batchSelectedIdSet.has(it.id) && it.status === 'failed'
    ).length;
    const remainingEligibleCount = workingItems.filter((it) => it.status === 'ready').length;
    const progressPercent =
      totalArchiveTarget === 0
        ? 100
        : Math.min(100, Math.round((totalAlreadyImported / totalArchiveTarget) * 100));

    options.onProgress?.({
      phase,
      haltReason,
      batchNumber,
      totalArchiveTarget,
      totalAlreadyImported,
      batchTargetCount: selectedQueue.length,
      batchImportedCount,
      batchFailedCount,
      skippedDuplicateCount,
      invalidCount,
      remainingEligibleCount,
      currentInternalBatch: currentInternal,
      totalInternalBatches,
      internalBatchSize,
      progressPercent,
      activeBatchIds: runningIds,
      lastMessage
    });
  };

  options.onItemsUpdated?.(workingItems.map((it) => ({ ...it })));

  if (selectedQueue.length === 0) {
    const remainingNow = workingItems.filter((it) => it.status === 'ready').length;
    finalStatus = remainingNow === 0 ? 'completed' : 'batch_completed';
    emitProgress(
      finalStatus,
      0,
      [],
      remainingNow === 0
        ? 'All eligible archive posts have been imported as Draft + Unverified.'
        : 'No eligible posts selected for this action.'
    );
  } else {
    emitProgress(
      'running',
      0,
      [],
      `Starting Manual Batch #${batchNumber}: ${selectedQueue.length} prioritized post(s) in ${totalInternalBatches} internal Firestore batch(es).`
    );
  }

  for (let b = 0; b < totalInternalBatches; b++) {
    if (options.shouldPause?.()) {
      finalStatus = 'paused';
      emitProgress(
        'paused',
        b,
        [],
        `Manual Batch #${batchNumber} paused safely before sub-batch ${b + 1}/${totalInternalBatches}. Progress checkpoint saved.`
      );
      break;
    }

    const slice = selectedQueue.slice(b * internalBatchSize, (b + 1) * internalBatchSize);
    const activeIds = slice.map((it) => it.id);
    const batchLabel = `Batch #${batchNumber} (${b + 1}/${totalInternalBatches})`;

    emitProgress(
      'running',
      b + 1,
      activeIds,
      `Importing ${batchLabel} — ${slice.length} drafts...`
    );

    const batchInput = slice.map((it) => ({
      id: it.id,
      input: {
        ...it.lockedPayload!,
        // Re-assert strict draft-only lock immediately before write
        publicationStatus: 'draft' as const,
        verificationStatus: 'unverified' as const,
        verifiedBy: '',
        verifiedByEmail: '',
        lastVerifiedDate: '',
        publishedAt: ''
      }
    }));

    let succeeded = false;
    let lastError: unknown;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        await writeBatchFn(batchInput, batchLabel);
        succeeded = true;
        break;
      } catch (err) {
        lastError = err;
        if (isNonRetryableImportError(err) || attempt >= maxRetries) {
          break;
        }
        const backoffMs = 800 * Math.pow(2, attempt);
        emitProgress(
          'running',
          b + 1,
          activeIds,
          `${batchLabel} temporary error — retrying (${attempt + 1}/${maxRetries}) in ${Math.round(backoffMs / 1000)}s...`
        );
        await sleepFn(backoffMs);
      }
    }

    batchesExecuted += 1;

    if (succeeded) {
      for (const item of slice) {
        item.status = 'imported';
        item.errorMessage = undefined;
        importedIdSet.add(item.id);
        delete failedMap[item.id];
      }
      persistCurrentCp('paused', b + 1);
      options.onItemsUpdated?.(workingItems.map((it) => ({ ...it })));
      emitProgress(
        'running',
        b + 1,
        [],
        `${batchLabel} saved as Draft + Unverified (${slice.length} docs).`
      );
    } else {
      const errMsg = lastError instanceof Error ? lastError.message : 'Batch write failed.';
      for (const item of slice) {
        item.status = 'failed';
        item.errorMessage = errMsg;
        failedMap[item.id] = errMsg;
      }
      options.onItemsUpdated?.(workingItems.map((it) => ({ ...it })));

      if (isNonRetryableImportError(lastError)) {
        finalStatus = 'halted';
        haltReason = errMsg;
        persistCurrentCp('halted', b + 1);
        emitProgress(
          'halted',
          b + 1,
          [],
          `Batch #${batchNumber} halted on non-retryable error: ${errMsg}`
        );
        break;
      }

      persistCurrentCp('paused', b + 1);
      emitProgress(
        'running',
        b + 1,
        [],
        `${batchLabel} failed after retries: ${errMsg}`
      );
    }
  }

  const remainingAfter = workingItems.filter((it) => it.status === 'ready').length;
  const failedAfter = workingItems.filter((it) => it.status === 'failed').length;
  const batchImportedCount = workingItems.filter(
    (it) => batchSelectedIdSet.has(it.id) && it.status === 'imported'
  ).length;
  const totalImportedAfter = workingItems.filter((it) => it.status === 'imported').length;

  if (finalStatus !== 'paused' && finalStatus !== 'halted') {
    if (mode !== 'retry_failed' && batchImportedCount > 0) {
      completedBatchCount += 1;
    }
    activeBatchIds = null;
    finalStatus = remainingAfter === 0 && failedAfter === 0 ? 'completed' : 'batch_completed';

    emitProgress(
      finalStatus,
      totalInternalBatches,
      [],
      finalStatus === 'completed'
        ? `Archive Complete! ${totalImportedAfter} total post(s) imported as Draft + Unverified. ${skippedDuplicateCount} duplicates skipped.`
        : `Batch #${batchNumber} Complete! ${batchImportedCount} post(s) imported as Draft + Unverified. ${remainingAfter} eligible post(s) waiting for your next manual click.`
    );
  }

  const finalCheckpoint = persistCurrentCp(finalStatus, totalInternalBatches);

  const report: BulkImportFinalReport = {
    startedAt,
    completedAt: new Date().toISOString(),
    archiveSignature: options.archiveSignature,
    batchNumber,
    status: finalStatus,
    haltReason,
    manualBatchLimit,
    internalBatchSize,
    batchesExecuted,
    totalInArchive: workingItems.length,
    validRecords: workingItems.filter((it) => it.status !== 'invalid').length,
    sourceMarkedVerified: workingItems.filter((it) => it.sourceMarkedVerified).length,
    importedAsVerified: 0,
    unverifiedRecords: workingItems.filter((it) => !it.sourceMarkedVerified).length,
    batchImportedCount,
    importedCount: totalImportedAfter,
    skippedDuplicates: skippedDuplicateCount,
    invalidCount,
    failedCount: failedAfter,
    remainingCount: remainingAfter,
    items: workingItems.map((it) => ({
      rowIndex: it.rowIndex,
      priorityTier: it.priorityTier,
      priorityScore: it.priorityScore,
      priorityLabel: it.priorityLabel,
      id: it.id,
      slug: it.slug,
      title: it.title,
      category: it.category,
      stateScope: it.stateScope,
      status: it.status,
      reasons: it.reasons,
      errorMessage: it.errorMessage,
      publicationStatus: it.status === 'imported' ? 'draft' : 'n/a',
      verificationStatus: it.status === 'imported' ? 'unverified' : 'n/a'
    }))
  };

  return { items: workingItems, report, checkpoint: finalCheckpoint };
}

/**
 * Small clearly labeled 3-item infrastructure test sample (NOT real 2026 government updates)
 * for dry-run validation and draft-only security verification.
 */
export function createInfrastructureSampleArchive(): Record<string, unknown>[] {
  return [
    {
      legacySourceId: 'infra-sample-001',
      slug: 'infra-test-sample-draft-001',
      titleEn: '[TEST SAMPLE] BPSC Bihar Jobs Infrastructure Check 001',
      titleHi: '[परीक्षण नमूना] बीपीएससी बिहार जॉब्स इन्फ्रास्ट्रक्चर जाँच 001',
      shortSummaryEn: 'Synthetic test draft only. Not a live government announcement. Delete after testing.',
      shortSummaryHi: 'यह केवल तकनीकी परीक्षण ड्राफ्ट है, कोई वास्तविक सरकारी सूचना नहीं है। परीक्षण के बाद हटा दें।',
      fullContentHi: 'यह Scheme 2U बल्क इम्पोर्ट इंजन की ड्राफ्ट-सुरक्षा और डुप्लीकेट जाँच हेतु एक परीक्षण रिकॉर्ड है।',
      category: 'jobs',
      stateScope: 'Bihar',
      year: 2026,
      officialSourceUrl: 'https://example.org/scheme2u-infra-test-1',
      publicationStatus: 'published', // Deliberately attempts 'published' to prove draft-only lock
      verificationStatus: 'verified', // Deliberately attempts 'verified' to prove lock to 'unverified'
      sourceEvidence: [
        {
          field: 'titleEn',
          value: 'Test Sample',
          sourceUrl: 'https://example.org/scheme2u-infra-test-1',
          supportingText: 'Sample evidence status should downgrade to unverified.',
          status: 'verified'
        }
      ],
      tags: ['test-sample', 'infra-check']
    },
    {
      legacySourceId: 'infra-sample-002',
      slug: 'infra-test-sample-draft-002',
      titleEn: '[TEST SAMPLE] Central Scheme Infrastructure Check 002',
      titleHi: '[परीक्षण नमूना] केंद्रीय योजना इन्फ्रास्ट्रक्चर जाँच 002',
      shortSummaryEn: 'Second synthetic test draft for batch verification. Safe to delete.',
      shortSummaryHi: 'बैच प्रोसेसिंग सत्यापन हेतु दूसरा परीक्षण ड्राफ्ट।',
      category: 'schemes',
      stateScope: 'Central',
      year: 2026,
      officialSourceUrl: 'https://example.org/scheme2u-infra-test-2',
      tags: ['test-sample']
    },
    {
      legacySourceId: 'infra-sample-001', // Intentional duplicate inside archive
      slug: 'infra-test-sample-draft-001',
      titleEn: '[TEST SAMPLE] BPSC Bihar Jobs Infrastructure Check 001',
      titleHi: '[परीक्षण नमूना] बीपीएससी बिहार जॉब्स इन्फ्रास्ट्रक्चर जाँच 001',
      category: 'jobs',
      stateScope: 'Bihar',
      year: 2026,
      officialSourceUrl: 'https://example.org/scheme2u-infra-test-1'
    }
  ];
}

export function exportReportAsJson(report: BulkImportFinalReport): void {
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `scheme2u-bulk-import-batch-${report.batchNumber}-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportReportAsCsv(report: BulkImportFinalReport): void {
  const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = [
    'Row',
    'PriorityTier',
    'PriorityScore',
    'PriorityLabel',
    'ID',
    'Slug',
    'Title',
    'Category',
    'StateScope',
    'Status',
    'PublicationStatus',
    'VerificationStatus',
    'Notes',
    'Error'
  ];
  const rows = report.items.map((it) =>
    [
      String(it.rowIndex),
      String(it.priorityTier),
      String(it.priorityScore),
      it.priorityLabel,
      it.id,
      it.slug,
      it.title,
      it.category,
      it.stateScope,
      it.status,
      it.publicationStatus,
      it.verificationStatus,
      it.reasons.join(' | '),
      it.errorMessage || ''
    ]
      .map(esc)
      .join(',')
  );
  const csv = [header.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `scheme2u-bulk-import-batch-${report.batchNumber}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
