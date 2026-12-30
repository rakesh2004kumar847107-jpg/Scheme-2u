export interface LocalImageAsset {
  path: string;
  label: string;
  category: string;
  keywords: string[];
  kind: 'presenter' | 'editorial';
}

export const ORIGINAL_PRESENTER_ASSET_PATH = '/images/scheme2u-founder.png';

/**
 * Real existing image assets stored in /public/images/ — zero Firebase Storage required.
 * Existing presenter photo pixels are never modified.
 */
export const LOCAL_IMAGE_ASSETS: LocalImageAsset[] = [
  {
    path: '/images/scheme2u-founder.png',
    label: 'Scheme 2U Original Presenter Photo',
    category: 'presenter',
    keywords: ['presenter', 'founder', 'host', 'scheme2u', 'anchor', 'photo'],
    kind: 'presenter'
  },
  {
    path: '/images/editorial/nsp-otr-registration-2026-27-face-auth-guide.jpg',
    label: 'NSP OTR Registration 2026-27 Guide',
    category: 'scholarships',
    keywords: ['nsp', 'scholarship', 'otr', 'face', 'auth', 'छात्रवृत्ति'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/pm-usp-central-sector-scholarship-csss-2026-guide.jpg',
    label: 'PM USP Central Sector Scholarship (CSSS)',
    category: 'scholarships',
    keywords: ['csss', 'pm-usp', 'scholarship', 'central', 'sector'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/pm-yasasvi-scholarship-2026-eligibility-apply-guide.jpg',
    label: 'PM Yasasvi Scholarship 2026 Guide',
    category: 'scholarships',
    keywords: ['yasasvi', 'scholarship', 'obc', 'ebc', 'student'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/ayushman-bharat-pm-jay-card-70-plus-guide.jpg',
    label: 'Ayushman Bharat PM-JAY 70+ Card Guide',
    category: 'schemes',
    keywords: ['ayushman', 'pm-jay', 'health', 'card', 'scheme', 'योजना'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/pm-awas-yojana-gramin-urban-list-status-guide.jpg',
    label: 'PM Awas Yojana Gramin / Urban List',
    category: 'schemes',
    keywords: ['awas', 'pmay', 'gramin', 'urban', 'housing', 'scheme'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/pm-surya-ghar-muft-bijli-yojana-subsidy-guide.jpg',
    label: 'PM Surya Ghar Muft Bijli Yojana',
    category: 'schemes',
    keywords: ['surya', 'ghar', 'solar', 'bijli', 'subsidy', 'scheme'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/pm-vishwakarma-yojana-eligibility-benefits-guide.jpg',
    label: 'PM Vishwakarma Yojana Guide',
    category: 'schemes',
    keywords: ['vishwakarma', 'loan', 'artisan', 'yojana', 'scheme'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/bihar-mukhyamantri-udyami-yojana-guide-2026.jpg',
    label: 'Bihar Mukhyamantri Udyami Yojana 2026',
    category: 'schemes',
    keywords: ['bihar', 'udyami', 'loan', 'business', 'yojana', 'बिहार'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/e-shram-card-registration-uan-download-guide.jpg',
    label: 'e-Shram Card Registration & UAN',
    category: 'services',
    keywords: ['e-shram', 'eshram', 'uan', 'labour', 'service'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/myaadhaar-online-services-update-pvc-lock-guide.jpg',
    label: 'myAadhaar Online Services & PVC Guide',
    category: 'services',
    keywords: ['aadhaar', 'myaadhaar', 'pvc', 'uidai', 'update', 'service'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/apaar-id-card-one-nation-one-student-id-guide.jpg',
    label: 'APAAR ID Card (One Nation One Student)',
    category: 'services',
    keywords: ['apaar', 'student', 'id', 'abc', 'education', 'digilocker'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/bihar-bhumi-jamabandi-parimarjan-plus-lpc-guide.jpg',
    label: 'Bihar Bhumi Jamabandi, Parimarjan & LPC',
    category: 'bihar',
    keywords: ['bihar', 'bhumi', 'jamabandi', 'parimarjan', 'lpc', 'land'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/bpsc-admit-card-download-center-code-guide.jpg',
    label: 'BPSC Admit Card & Center Code Guide',
    category: 'admit-card',
    keywords: ['bpsc', 'admit', 'card', 'bihar', 'exam'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/ssc-admit-card-city-intimation-rules-guide.jpg',
    label: 'SSC Admit Card & City Intimation',
    category: 'admit-card',
    keywords: ['ssc', 'admit', 'card', 'city', 'intimation'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/bpsc-answer-key-objection-download-guide.jpg',
    label: 'BPSC Answer Key & Objection Guide',
    category: 'answer-key',
    keywords: ['bpsc', 'answer', 'key', 'objection', 'bihar'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/rrb-railway-answer-key-objection-tracker-guide.jpg',
    label: 'RRB Railway Answer Key Tracker',
    category: 'answer-key',
    keywords: ['rrb', 'railway', 'answer', 'key', 'objection'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/ssc-answer-key-download-objection-process-guide.jpg',
    label: 'SSC Answer Key & Objection Process',
    category: 'answer-key',
    keywords: ['ssc', 'answer', 'key', 'objection'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/ssc-railway-result-normalization-cutoff-guide.jpg',
    label: 'SSC & Railway Result Normalization Guide',
    category: 'results',
    keywords: ['ssc', 'railway', 'result', 'cutoff', 'normalization'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/bihar-board-10th-12th-exam-scrutiny-guide.jpg',
    label: 'Bihar Board 10th/12th Scrutiny Guide',
    category: 'education',
    keywords: ['bihar', 'board', 'bseb', '10th', '12th', 'scrutiny', 'result'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/bihar-board-marksheet-digilocker-download-guide.jpg',
    label: 'Bihar Board Marksheet DigiLocker Download',
    category: 'education',
    keywords: ['bihar', 'board', 'bseb', 'marksheet', 'digilocker'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/ctet-2026-paper-1-2-eligibility-syllabus-guide.jpg',
    label: 'CTET 2026 Paper 1 & 2 Guide',
    category: 'jobs',
    keywords: ['ctet', 'teacher', 'tet', 'eligibility', 'syllabus', 'job'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/upsc-cse-eligibility-exam-pattern-guide.jpg',
    label: 'UPSC CSE Eligibility & Exam Pattern',
    category: 'jobs',
    keywords: ['upsc', 'cse', 'ias', 'ips', 'job', 'exam', 'central'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/bihar-bed-cet-2026-counselling-process-guide.jpg',
    label: 'Bihar B.Ed CET 2026 Counselling Guide',
    category: 'admission',
    keywords: ['bihar', 'bed', 'cet', 'counselling', 'admission'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/cuet-ug-2026-eligibility-pattern-counselling-guide.jpg',
    label: 'CUET UG 2026 Admission & Counselling',
    category: 'admission',
    keywords: ['cuet', 'ug', 'admission', 'nta', 'counselling'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/navodaya-vidyalaya-jnvst-admission-guide-2026.jpg',
    label: 'Navodaya Vidyalaya JNVST Admission Guide',
    category: 'admission',
    keywords: ['navodaya', 'jnvst', 'school', 'admission'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/brabu-muzaffarpur-ug-pg-exam-result-guide-2026.jpg',
    label: 'BRABU Muzaffarpur UG/PG Exam & Result',
    category: 'university',
    keywords: ['brabu', 'muzaffarpur', 'university', 'ug', 'pg', 'result'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/lnmu-darbhanga-ug-pg-admission-result-guide-2026.jpg',
    label: 'LNMU Darbhanga UG/PG Admission & Result',
    category: 'university',
    keywords: ['lnmu', 'darbhanga', 'university', 'ug', 'pg', 'admission'],
    kind: 'editorial'
  },
  {
    path: '/images/editorial/ignou-admission-assignment-grade-card-guide-2026.jpg',
    label: 'IGNOU Admission, Assignment & Grade Card',
    category: 'university',
    keywords: ['ignou', 'assignment', 'grade', 'card', 'university', 'admission'],
    kind: 'editorial'
  }
];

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
