export interface LocalImageAsset {
  path: string;
  label: string;
  category: string;
  keywords: string[];
  kind: 'presenter' | 'editorial';
}

export const ORIGINAL_PRESENTER_ASSET_PATH = '/images/scheme2u-founder.png';

/**
 * All 29 legacy Local Asset entries (28 static editorial JPGs + duplicate presenter entry)
 * were removed from the picker. New banners standardize on ORIGINAL_PRESENTER_ASSET_PATH
 * (/images/scheme2u-founder.png), which remains untouched on disk for all banners & profiles.
 */
export const LOCAL_IMAGE_ASSETS: LocalImageAsset[] = [];

export function isLocalAssetPath(raw?: string | null): boolean {
  const t = (raw || '').trim();
  return t.startsWith('/images/') || t.startsWith('/assets/');
}

export function isUsableImageInput(raw?: string | null): boolean {
  const t = (raw || '').trim();
  if (!t || /\s/.test(t)) return false;
  if (isLocalAssetPath(t)) return true;
  try {
    const u = new URL(t);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Converts a local /images/... path into an absolute HTTP(S) URL compatible with
 * existing Firestore security rules (`^https?://[^\s]+$`) without changing rules.
 */
export function toFirestoreSafeImageUrl(raw?: string | null): string {
  const t = (raw || '').trim();
  if (!t || /\s/.test(t)) return '';
  if (isLocalAssetPath(t)) {
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://ais-pre-zyxf33rmo45mhftcds7bqw-290277645816.asia-southeast1.run.app';
    return `${origin}${t}`;
  }
  try {
    const u = new URL(t);
    if (u.protocol === 'https:' || u.protocol === 'http:') {
      return u.toString();
    }
    return '';
  } catch {
    return '';
  }
}

const GENERIC_ASSET_WORDS = new Set([
  'job', 'jobs', 'exam', 'exams', 'scheme', 'schemes', 'yojana', 'scholarship',
  'scholarships', 'bihar', 'central', 'all', 'india', 'service', 'services',
  'card', 'result', 'results', 'admit', 'answer', 'key', 'update', 'updates',
  'guide', 'portal', 'education', 'university', 'admission', 'student', 'online',
  'apply', 'form', 'download', 'check', 'status', 'list', 'city', 'intimation',
  'counselling', 'objection', 'tracker', 'normalization', 'cutoff', 'board',
  'school', 'ug', 'pg', 'id', 'abc', 'loan', 'business', 'housing', 'health',
  'eligibility', 'syllabus', 'process', 'rules', 'sector', 'marksheet', 'paper',
  'scrutiny', 'teacher', 'labour', 'land', 'ग्रामीण', 'शहरी', 'योजना', 'बिहार', 'छात्रवृत्ति'
]);

export const PRESENTER_ASSET_PATHS = [
  '/images/scheme2u-founder.png',
  '/assets/aistudio/file_000000006908821183350f9a9c065704_734b3b7f.png'
];

export function isPresenterAssetUrl(raw?: string | null): boolean {
  const t = (raw || '').trim().toLowerCase();
  if (!t) return false;
  return PRESENTER_ASSET_PATHS.some((p) => t.endsWith(p.toLowerCase()));
}

export function extractEditorialAssetByUrl(raw?: string | null): LocalImageAsset | null {
  const t = (raw || '').trim().toLowerCase();
  if (!t) return null;
  for (const asset of LOCAL_IMAGE_ASSETS) {
    if (asset.kind !== 'editorial') continue;
    if (t.endsWith(asset.path.toLowerCase()) || t.includes(asset.path.toLowerCase())) {
      return asset;
    }
  }
  return null;
}

function getSpecificKeywords(asset: LocalImageAsset): string[] {
  return asset.keywords
    .map((k) => k.trim().toLowerCase())
    .filter((k) => k.length >= 2 && !GENERIC_ASSET_WORDS.has(k));
}

function normalizeTopicText(text: string): string {
  return ` ${text
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `;
}

function matchesKeywordBoundary(normText: string, keyword: string): boolean {
  const cleanKw = keyword.trim().toLowerCase();
  if (!cleanKw) return false;
  if (/[\u0900-\u097f]/.test(cleanKw)) {
    return normText.includes(cleanKw);
  }
  const escaped = cleanKw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(^|[\\s-])${escaped}([\\s-]|$)`, 'i');
  return re.test(normText);
}

/**
 * STRICT topic matcher for pre-made /public/images/editorial/ banners.
 * Returns null if NO exact topic-specific editorial JPG matches (e.g., Bihar AEDO
 * will NEVER fall back to CTET or UPSC!). Callers must then use the dynamic
 * Scheme 2U Original Presenter Banner (/images/scheme2u-founder.png).
 */
export function pickStrictTopicAssetForTopic(
  category: string,
  textHint?: string
): LocalImageAsset | null {
  const editorial = LOCAL_IMAGE_ASSETS.filter((a) => a.kind === 'editorial');
  const norm = normalizeTopicText(textHint || '');
  if (!norm.trim()) return null;

  let bestAsset: LocalImageAsset | null = null;
  let bestScore = 0;

  for (const asset of editorial) {
    const specificKws = getSpecificKeywords(asset);
    let specificHits = 0;
    for (const kw of specificKws) {
      if (matchesKeywordBoundary(norm, kw)) {
        specificHits += 1;
      }
    }
    if (specificHits === 0) continue;

    // Require strong specific match (e.g., asset filename identifier or >=2 specific hits)
    let score = specificHits * 10;
    if (asset.category === category) score += 3;

    // Extra disambiguation: if asset mentions a primary exam/scheme acronym, require it to match
    const slugTokens = asset.path
      .split('/')
      .pop()
      ?.replace(/\.[^.]+$/, '')
      .split('-')
      .filter((t) => t.length >= 3 && !/^\d+$/.test(t) && !GENERIC_ASSET_WORDS.has(t)) || [];
    const primaryAcronym = slugTokens[0];
    if (
      primaryAcronym &&
      !['pm', 'myaadhaar'].includes(primaryAcronym) &&
      !matchesKeywordBoundary(norm, primaryAcronym) &&
      specificHits < 2
    ) {
      continue;
    }

    if (score > bestScore) {
      bestScore = score;
      bestAsset = asset;
    }
  }

  return bestAsset;
}

/**
 * Checks whether an assigned banner URL/path matches the article's topic.
 * Rejects mismatched pre-made editorial JPGs (e.g., CTET banner on a Bihar AEDO article).
 */
export function doesBannerMatchTopic(
  bannerUrlOrPath: string | undefined | null,
  title: string,
  category: string,
  slug?: string
): {
  matches: boolean;
  isPresenterPhoto: boolean;
  isPreMadeEditorial: boolean;
  matchedAssetLabel?: string;
  reason?: string;
} {
  const raw = (bannerUrlOrPath || '').trim();
  if (!raw) {
    return {
      matches: false,
      isPresenterPhoto: false,
      isPreMadeEditorial: false,
      reason: 'बैनर छवि URL खाली है।'
    };
  }

  // Original Scheme 2U presenter photo is valid for ALL topics when paired with the topic-specific template
  if (isPresenterAssetUrl(raw)) {
    return {
      matches: true,
      isPresenterPhoto: true,
      isPreMadeEditorial: false,
      matchedAssetLabel: 'Scheme 2U Original Presenter Photo'
    };
  }

  const editorialAsset = extractEditorialAssetByUrl(raw);
  if (editorialAsset) {
    const norm = normalizeTopicText(`${slug || ''} ${title || ''} ${category || ''}`);
    const specificKws = getSpecificKeywords(editorialAsset);
    const matchedKws = specificKws.filter((kw) => matchesKeywordBoundary(norm, kw));

    // Check primary topic identifier in asset filename (e.g. "ctet", "upsc", "ayushman", "udyami", "nsp", "brabu", "lnmu", "ignou")
    const filename = editorialAsset.path.split('/').pop()?.replace(/\.[^.]+$/, '') || '';
    const primaryTokens = filename
      .split('-')
      .filter((t) => t.length >= 3 && !/^\d+$/.test(t) && !GENERIC_ASSET_WORDS.has(t));
    const leadToken = primaryTokens[0] === 'pm' ? primaryTokens[1] : primaryTokens[0];
    const hasLeadMatch = !leadToken || matchesKeywordBoundary(norm, leadToken);

    if (matchedKws.length === 0 || !hasLeadMatch) {
      return {
        matches: false,
        isPresenterPhoto: false,
        isPreMadeEditorial: true,
        matchedAssetLabel: editorialAsset.label,
        reason: `गलत टॉपिक बैनर मिला: "${editorialAsset.label}" इस लेख के विषय से मेल नहीं खाता। कृपया सही बैनर या Original Presenter Banner चुनें।`
      };
    }

    return {
      matches: true,
      isPresenterPhoto: false,
      isPreMadeEditorial: true,
      matchedAssetLabel: editorialAsset.label
    };
  }

  // Custom HTTPS URL (non-editorial local path): accepted, admin should visually confirm topic
  return {
    matches: true,
    isPresenterPhoto: false,
    isPreMadeEditorial: false
  };
}

/**
 * Backward-compatible helper that now NEVER returns a mismatched editorial banner.
 * Returns the strict topic-matched editorial asset if one exists, otherwise returns
 * the untouched Scheme 2U Original Presenter Photo (/images/scheme2u-founder.png).
 */
export function pickBestLocalAssetForTopic(
  category: string,
  textHint?: string
): LocalImageAsset {
  const strict = pickStrictTopicAssetForTopic(category, textHint);
  if (strict) return strict;

  return {
    path: ORIGINAL_PRESENTER_ASSET_PATH,
    label: 'Scheme 2U Original Presenter Photo',
    category: category || 'presenter',
    keywords: ['presenter', 'founder', 'scheme2u'],
    kind: 'presenter'
  };
}
