import { CmsPost, formatFirestoreDate } from '../types/cms';

export type PostFreshnessBadge = 'NEW' | 'UPDATED' | null;

export interface PostDateInfo {
  publishedDate: string;
  updatedDate: string;
  hasPublishedDate: boolean;
  hasDistinctUpdatedDate: boolean;
  badge: PostFreshnessBadge;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_NEW_WINDOW_DAYS = 7;

/**
 * Parses a date string strictly into a local/UTC midnight timestamp (ms).
 * Returns null for missing, year-only, or descriptive placeholder text
 * (e.g., "जल्द घोषित होगा", "To be notified", "2026").
 */
export function parseValidDateMs(raw?: string | null): number | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // ISO date or ISO datetime: YYYY-MM-DD or YYYY-MM-DDTHH:mm...
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const d = new Date(Date.UTC(year, month - 1, day));
    if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
      return null;
    }
    return d.getTime();
  }

  // DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const d = new Date(Date.UTC(year, month - 1, day));
    if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
      return null;
    }
    return d.getTime();
  }

  // Named month formats like "12 Jan 2026" or "January 12, 2026"
  if (!/[A-Za-z]{3,}/.test(trimmed) || !/\d{4}/.test(trimmed)) {
    return null;
  }
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return null;
  const d = new Date(parsed);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/**
 * Normalizes a date string for clean display (returns YYYY-MM-DD when ISO datetime).
 */
export function cleanDisplayDate(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    return trimmed.split('T')[0];
  }
  return trimmed;
}

/**
 * Derives truthful published/updated display flags and NEW/UPDATED badges
 * strictly from actual post date values. Never fabricates badges or relies
 * on generic `!expired` booleans.
 */
export function getPostDateInfo(params: {
  publishedDate?: string | null;
  updatedDate?: string | null;
  nowMs?: number;
  newWindowDays?: number;
}): PostDateInfo {
  const { nowMs = Date.now(), newWindowDays = DEFAULT_NEW_WINDOW_DAYS } = params;
  const publishedDate = cleanDisplayDate(params.publishedDate);
  const updatedDate = cleanDisplayDate(params.updatedDate);

  const publishedMs = parseValidDateMs(publishedDate);
  const updatedMs = parseValidDateMs(updatedDate);

  const hasPublishedDate = Boolean(publishedDate);
  const hasDistinctUpdatedDate = Boolean(
    updatedDate &&
      (!hasPublishedDate ||
        (publishedMs !== null && updatedMs !== null
          ? updatedMs > publishedMs
          : updatedDate !== publishedDate))
  );

  const maxAgeMs = newWindowDays * DAY_MS;
  const futureToleranceMs = DAY_MS;

  const isRecent = (ts: number | null): boolean => {
    if (ts === null) return false;
    const ageMs = nowMs - ts;
    return ageMs >= -futureToleranceMs && ageMs <= maxAgeMs;
  };

  let badge: PostFreshnessBadge = null;
  if (publishedMs !== null && updatedMs !== null && updatedMs > publishedMs) {
    if (isRecent(updatedMs)) {
      badge = 'UPDATED';
    }
  } else if (publishedMs !== null && isRecent(publishedMs)) {
    badge = 'NEW';
  }

  return {
    publishedDate,
    updatedDate,
    hasPublishedDate,
    hasDistinctUpdatedDate,
    badge
  };
}

const GENERIC_RELATED_STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'your', 'all', 'new', 'out', 'how',
  'apply', 'online', 'form', 'forms', 'latest', 'update', 'updates', 'official', 'notice',
  'notification', 'pdf', 'link', 'direct', 'check', 'download', 'date', 'dates', 'last',
  'start', 'info', 'information', 'details', 'complete', 'guide', 'step', 'steps', 'portal',
  'govt', 'government', 'sarkari', 'scheme', 'yojana', 'india', 'bihar', 'central', 'state',
  'registration', 'status', 'list', 'post', 'posts', 'job', 'jobs', 'recruitment', 'vacancy',
  'vacancies', 'bharti', 'exam', 'test', '2024', '2025', '2026', '2027', '2028',
  'के', 'का', 'की', 'में', 'से', 'को', 'पर', 'और', 'है', 'हैं', 'ने', 'भी', 'या', 'तक', 'लिए',
  'ऑनलाइन', 'फॉर्म', 'आवेदन', 'अपडेट', 'सूचना', 'जानकारी', 'तिथि', 'अंतिम', 'डाउनलोड', 'चेक',
  'सरकारी', 'योजना', 'बिहार', 'भारत', 'नई', 'नया', 'जारी', 'शुरू', 'लिंक', 'नोटिफिकेशन', 'पोर्टल',
  'पोस्ट', 'भर्ती', 'परीक्षा', 'रिक्तियां', 'नौकरी'
]);

const TOPIC_FAMILY_MAP: Record<string, string> = {
  scholarships: 'scholarship',
  'pms-scholarship': 'scholarship',
  'nsp-scholarship': 'scholarship',
  'kanya-utthan': 'scholarship',
  jobs: 'recruitment_lifecycle',
  'latest-jobs': 'recruitment_lifecycle',
  'bihar-jobs': 'recruitment_lifecycle',
  'central-jobs': 'recruitment_lifecycle',
  'admit-card': 'recruitment_lifecycle',
  results: 'recruitment_lifecycle',
  'answer-key': 'recruitment_lifecycle',
  schemes: 'schemes',
  'bihar-yojana': 'schemes',
  agriculture: 'schemes',
  'farmer-schemes': 'schemes',
  education: 'education',
  'bihar-board': 'education',
  university: 'education',
  lnmu: 'education',
  deled: 'education',
  admission: 'education',
  services: 'services',
  aadhaar: 'services',
  'pan-card': 'services',
  'voter-id': 'services',
  'ration-card': 'services',
  'ayushman-bharat': 'services',
  rtps: 'services',
  'e-shram': 'services'
};

/**
 * Known high-precision topic entity phrases used to link related lifecycle posts
 * (e.g., NSP -> OTR/Renewal/Payment/Correction; Bihar Police -> Notification/Admit Card/Result/DV).
 */
const ENTITY_CLUSTERS: { id: string; pattern: RegExp }[] = [
  { id: 'nsp', pattern: /\b(nsp|national scholarship|scholarships\.gov\.in|राष्ट्रीय छात्रवृत्ति)\b/i },
  { id: 'pms', pattern: /\b(pms|post matric scholarship|pmsonline|पोस्ट मैट्रिक)\b/i },
  { id: 'kanya_utthan', pattern: /\b(kanya utthan|medhasoft|snatak protsahan|कन्या उत्थान|मेधासॉफ्ट|स्नातक प्रोत्साहन)\b/i },
  { id: 'bihar_police_constable', pattern: /\b(csbc|bihar police constable|सिपाही भर्ती|बिहार पुलिस)\b/i },
  { id: 'bihar_police_si', pattern: /\b(bpssc|daroga|sub inspector|bihar si|दरोगा|पुलिस अवर निरीक्षक)\b/i },
  { id: 'bpsc_tre', pattern: /\b(bpsc tre|teacher recruitment|शिक्षक भर्ती|tre[-\s]?[1-5])\b/i },
  { id: 'bpsc_cce', pattern: /\b(bpsc\s*\d{2}(?:st|nd|rd|th)|integrated cce|bpsc cce)\b/i },
  { id: 'bpsc', pattern: /\b(bpsc|बीपीएससी)\b/i },
  { id: 'bssc', pattern: /\b(bssc|inter level|cgl[-\s]?[1-5]|बीएसएससी)\b/i },
  { id: 'btsc', pattern: /\b(btsc|बीटीएससी)\b/i },
  { id: 'bseb_deled', pattern: /\b(deled|d\.el\.ed|डीएलएड)\b/i },
  { id: 'bseb_stet', pattern: /\b(stet|bstet|एसटेट)\b/i },
  { id: 'bseb_board', pattern: /\b(bseb|bihar board|ofss|बिहार बोर्ड|मैट्रिक|इंटर)\b/i },
  { id: 'lnmu', pattern: /\b(lnmu|lalit narayan mithila|ललित नारायण मिथिला)\b/i },
  { id: 'ssc', pattern: /\b(ssc\s*(?:cgl|chsl|mts|gd|cpo|je)|staff selection commission)\b/i },
  { id: 'railway_rrb', pattern: /\b(rrb|railway|ntpc|group d|alp|rpf|रेलवे)\b/i },
  { id: 'pm_kisan', pattern: /\b(pm[-\s]?kisan|pmkisan|पीएम किसान)\b/i },
  { id: 'rtps', pattern: /\b(rtps|serviceonline|caste certificate|income certificate|residence certificate|जाति प्रमाण|आय प्रमाण|निवास प्रमाण)\b/i },
  { id: 'ayushman', pattern: /\b(ayushman|pm[-\s]?jay|आयुष्मान)\b/i },
  { id: 'ration_card', pattern: /\b(ration card|epds|राशन कार्ड)\b/i },
  { id: 'e_shram', pattern: /\b(e[-\s]?shram|eshram|ई[-\s]?श्रम)\b/i },
  { id: 'aadhaar', pattern: /\b(aadhaar|aadhar|uidai|आधार)\b/i },
  { id: 'pan_card', pattern: /\b(pan card|e[-\s]?pan|nsdl|utiitsl|पैन कार्ड)\b/i },
  { id: 'voter_id', pattern: /\b(voter id|nvsp|voters\.eci|epic|वोटर आईडी)\b/i }
];

function extractNormalizedTags(post: CmsPost): Set<string> {
  const rawTokens: string[] = [];
  if (Array.isArray(post.tags)) {
    rawTokens.push(...post.tags);
  }
  if (post.focusKeywords && typeof post.focusKeywords === 'string') {
    rawTokens.push(...post.focusKeywords.split(','));
  }
  const normalized = new Set<string>();
  for (const token of rawTokens) {
    const clean = token.trim().toLowerCase();
    if (clean.length >= 2 && !GENERIC_RELATED_STOP_WORDS.has(clean)) {
      normalized.add(clean);
    }
  }
  return normalized;
}

function extractTopicTokens(post: CmsPost): Set<string> {
  const text = `${post.titleEn || ''} ${post.titleHi || ''} ${post.postNameEn || ''} ${post.postNameHi || ''} ${post.organizationEn || ''} ${post.organizationHi || ''} ${post.subcategory || ''}`
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f\s-]+/g, ' ');
  const tokens = new Set<string>();
  for (const part of text.split(/\s+/)) {
    const clean = part.trim();
    if (clean.length >= 3 && !GENERIC_RELATED_STOP_WORDS.has(clean) && !/^\d+$/.test(clean)) {
      tokens.add(clean);
    }
  }
  return tokens;
}

function extractEntityClusters(post: CmsPost): Set<string> {
  const haystack = `${post.titleEn || ''} ${post.titleHi || ''} ${post.organizationEn || ''} ${post.organizationHi || ''} ${post.subcategory || ''} ${(post.tags || []).join(' ')} ${post.focusKeywords || ''}`;
  const clusters = new Set<string>();
  for (const entry of ENTITY_CLUSTERS) {
    if (entry.pattern.test(haystack)) {
      clusters.add(entry.id);
    }
  }
  return clusters;
}

function normalizeNoticeRef(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw.toLowerCase().replace(/[^a-z0-9/]+/g, '').trim();
}

/**
 * Selects genuinely related, strictly PUBLISHED & VERIFIED posts matched by
 * topic entity clusters (e.g., NSP -> OTR/Renewal/Payment/Correction;
 * Bihar Police -> Notification/Admit Card/Exam Date/Result/DV), category family,
 * subcategory, tags/keywords, and meaningful title/organization overlap.
 *
 * Strictly excludes the current post, deduplicates by id & slug, never returns
 * drafts/unpublished/archived/unverified items, and returns [] when no genuinely
 * relevant posts exist.
 */
export function getRelatedCmsPosts(
  current: CmsPost,
  allPublished: CmsPost[],
  limit = 4
): CmsPost[] {
  if (!current || !Array.isArray(allPublished) || allPublished.length === 0 || limit <= 0) {
    return [];
  }

  const currentId = (current.id || '').trim();
  const currentSlug = (current.slug || '').trim().toLowerCase();
  const currentFamily = TOPIC_FAMILY_MAP[current.category] || '';
  const currentSubcat = (current.subcategory || '').trim().toLowerCase();
  const currentTags = extractNormalizedTags(current);
  const currentTokens = extractTopicTokens(current);
  const currentClusters = extractEntityClusters(current);
  const currentNoticeRef = normalizeNoticeRef(current.advertisementNumber);

  const seenIds = new Set<string>(currentId ? [currentId] : []);
  const seenSlugs = new Set<string>(currentSlug ? [currentSlug] : []);

  const scored: { post: CmsPost; score: number; dateMs: number }[] = [];

  for (const candidate of allPublished) {
    if (!candidate) continue;
    const candId = (candidate.id || '').trim();
    const candSlug = (candidate.slug || '').trim().toLowerCase();
    if (!candId || !candSlug) continue;

    // STRICT PUBLIC SAFETY: only genuinely published & verified posts may appear
    if (candidate.publicationStatus !== 'published' || candidate.verificationStatus !== 'verified') {
      continue;
    }

    if (seenIds.has(candId) || seenSlugs.has(candSlug)) continue;
    seenIds.add(candId);
    seenSlugs.add(candSlug);

    let score = 0;

    // 1. Exact entity/scheme/agency cluster match (strongest signal: NSP->OTR/Renewal/Payment, Bihar Police->Admit Card/Result/DV)
    const candClusters = extractEntityClusters(candidate);
    let sharedClusters = 0;
    for (const c of candClusters) {
      if (currentClusters.has(c)) sharedClusters += 1;
    }
    if (sharedClusters > 0) {
      score += sharedClusters * 5;
    }

    // 2. Same Advertisement / Notification reference (classic follow-up update link!)
    const candNoticeRef = normalizeNoticeRef(candidate.advertisementNumber);
    if (currentNoticeRef && currentNoticeRef.length >= 4 && candNoticeRef === currentNoticeRef) {
      score += 6;
    }

    // 3. Same exact subcategory
    const candSubcat = (candidate.subcategory || '').trim().toLowerCase();
    if (currentSubcat && candSubcat && currentSubcat === candSubcat) {
      score += 3.5;
    }

    // 4. Shared non-generic tags / focus keywords
    let sharedTags = 0;
    if (currentTags.size > 0) {
      const candTags = extractNormalizedTags(candidate);
      for (const tag of candTags) {
        if (currentTags.has(tag)) sharedTags += 1;
      }
      score += Math.min(sharedTags, 4) * 2.5;
    }

    // 5. Meaningful bilingual topic token overlap across title / postName / org
    let sharedTokens = 0;
    if (currentTokens.size > 0) {
      const candTokens = extractTopicTokens(candidate);
      for (const tok of candTokens) {
        if (currentTokens.has(tok)) sharedTokens += 1;
      }
      if (sharedTokens >= 2) {
        score += Math.min(sharedTokens, 4) * 1.5;
      } else if (sharedTokens === 1) {
        score += 1;
      }
    }

    // 6. Category & category-family bonus (only counts strongly when paired with relevance OR exact narrow category)
    const sameCategory = candidate.category === current.category;
    const candFamily = TOPIC_FAMILY_MAP[candidate.category] || '';
    const sameFamily = Boolean(currentFamily && candFamily && currentFamily === candFamily);

    if (sameCategory) {
      score += 2;
    } else if (sameFamily && (sharedClusters > 0 || sharedTags > 0 || sharedTokens >= 2 || candNoticeRef === currentNoticeRef)) {
      score += 1.5;
    }

    if (candidate.stateScope && current.stateScope && candidate.stateScope === current.stateScope && score > 0) {
      score += 0.5;
    }

    // Minimum relevance threshold: avoid showing completely unrelated posts
    // (Same generic category alone = 2.0 + 0.5 state = 2.5; require >= 3.0 OR narrow same-category match with shared signal)
    const isGenuineMatch =
      sharedClusters > 0 ||
      (Boolean(currentNoticeRef) && currentNoticeRef.length >= 4 && candNoticeRef === currentNoticeRef) ||
      (Boolean(currentSubcat) && currentSubcat === candSubcat) ||
      sharedTags >= 1 ||
      (sameCategory && sharedTokens >= 1) ||
      (sameFamily && sharedTokens >= 2) ||
      (sameCategory && !['jobs', 'latest-jobs', 'bihar', 'central', 'schemes', 'services'].includes(current.category));

    if (!isGenuineMatch || score < 2.5) continue;

    const updatedStr = formatFirestoreDate(candidate.updatedAt);
    const publishedStr = formatFirestoreDate(candidate.publishedAt);
    const dateMs = parseValidDateMs(updatedStr) ?? parseValidDateMs(publishedStr) ?? 0;

    scored.push({ post: candidate, score, dateMs });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.dateMs - a.dateMs;
  });

  return scored.slice(0, limit).map((item) => item.post);
}
