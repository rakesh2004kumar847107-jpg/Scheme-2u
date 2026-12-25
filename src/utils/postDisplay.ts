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

/**
 * Extracts normalized lowercase tags from a CmsPost's tags and focusKeywords.
 */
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
    if (clean.length >= 2) {
      normalized.add(clean);
    }
  }
  return normalized;
}

/**
 * Selects genuinely related published posts matched by category or overlapping
 * tags/keywords. Strictly excludes the current post, deduplicates by id/slug,
 * and returns [] if no relevant matches exist (never returns unrelated posts).
 */
export function getRelatedCmsPosts(
  current: CmsPost,
  allPublished: CmsPost[],
  limit = 4
): CmsPost[] {
  const currentTags = extractNormalizedTags(current);
  const seenIds = new Set<string>([current.id]);
  const seenSlugs = new Set<string>([current.slug]);

  const scored: { post: CmsPost; score: number; dateMs: number }[] = [];

  for (const candidate of allPublished) {
    if (!candidate || !candidate.id || !candidate.slug) continue;
    if (seenIds.has(candidate.id) || seenSlugs.has(candidate.slug)) continue;
    seenIds.add(candidate.id);
    seenSlugs.add(candidate.slug);

    const sameCategory = candidate.category === current.category;
    let sharedTags = 0;
    if (currentTags.size > 0) {
      const candidateTags = extractNormalizedTags(candidate);
      for (const tag of candidateTags) {
        if (currentTags.has(tag)) sharedTags += 1;
      }
    }

    // Must match by category OR at least one overlapping tag
    if (!sameCategory && sharedTags === 0) continue;

    let score = (sameCategory ? 3 : 0) + sharedTags * 2;
    if (candidate.stateScope && current.stateScope && candidate.stateScope === current.stateScope) {
      score += 0.5;
    }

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
