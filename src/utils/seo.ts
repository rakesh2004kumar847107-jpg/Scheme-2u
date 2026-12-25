/**
 * Pure SEO formatting helpers shared across client routes and server-side meta injection.
 * Never fabricates keywords, descriptions, ratings, or author credentials.
 */

export function cleanMetaText(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/[#*_`>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function truncateMetaText(raw?: string | null, maxLen = 158): string {
  const cleaned = cleanMetaText(raw);
  if (!cleaned) return '';
  if (cleaned.length <= maxLen) return cleaned;
  const slice = cleaned.slice(0, maxLen - 1);
  const lastSpace = slice.lastIndexOf(' ');
  if (lastSpace > maxLen * 0.6) {
    return `${slice.slice(0, lastSpace).trim()}…`;
  }
  return `${slice.trim()}…`;
}

export function formatSeoTitle(pageTitle: string, brandName: string, maxTotalLen = 70): string {
  const cleanBrand = cleanMetaText(brandName) || 'Scheme 2U';
  const suffix = ` | ${cleanBrand}`;
  const available = Math.max(20, maxTotalLen - suffix.length);
  const trimmedTitle = truncateMetaText(pageTitle, available);
  if (!trimmedTitle) return cleanBrand;
  return `${trimmedTitle}${suffix}`;
}

export function buildCanonicalUrl(origin: string, path: string): string {
  const base = origin.replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${cleanPath}`;
}

export function extractRealKeywords(focusKeywords?: string | null, tags?: string[] | null): string {
  const seen = new Set<string>();
  const out: string[] = [];

  const pushToken = (raw: string) => {
    const clean = raw.trim();
    if (clean.length < 2) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };

  if (focusKeywords && typeof focusKeywords === 'string') {
    for (const part of focusKeywords.split(',')) {
      pushToken(part);
    }
  }
  if (Array.isArray(tags)) {
    for (const t of tags) {
      if (typeof t === 'string') pushToken(t);
    }
  }
  return out.slice(0, 12).join(', ');
}
