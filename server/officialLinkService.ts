import { OFFICIAL_SOURCES } from '../src/data/sources';
import {
  checkRecruitmentEntityAlignment,
  detectLinkTopicKind,
  extractAdvertisementNumbers,
  isThirdPartyNewsOrBlogUrl,
  validateLinkForPost,
  type LinkPostIdentityContext,
  type LinkTopicKind
} from '../src/utils/linkRelevance';
import { assertSafePublicUrl } from './security';
import {
  fetchAndExtractPdf,
  fetchOfficialWebpage,
  type DiscoveredLink,
  type ExtractedImportantLink
} from './sourceFetcher';

export type OfficialLinkSlot = 'official_website' | 'application_portal' | 'direct_pdf';

export type LinkDestinationVerificationStatus =
  | 'verified'
  | 'admin_verification_required'
  | 'mismatch'
  | 'blocked_third_party'
  | 'unreachable';

export interface VerifiedLinkSlotResult {
  slot: OfficialLinkSlot;
  url: string;
  finalUrl: string;
  destinationTitle: string;
  domain: string;
  isOfficialDomain: boolean;
  isDirectPdf: boolean;
  httpStatus?: number;
  status: LinkDestinationVerificationStatus;
  verified: boolean;
  reason: string;
  inspectedContentType?: 'html' | 'pdf' | 'unknown';
  matchedSignals: string[];
  checkedAt: string;
}

export interface SmartLinkDiscoveryResult {
  postIdentity: {
    title: string;
    organization: string;
    advertisementNumber: string;
    topicKind: LinkTopicKind;
  };
  departmentMatched: {
    name: string;
    url: string;
    domain: string;
  } | null;
  officialWebsite: VerifiedLinkSlotResult;
  applyOnline: VerifiedLinkSlotResult;
  notificationPdf: VerifiedLinkSlotResult;
  candidatesInspected: number;
  groundingAvailable: boolean;
  limitations: string[];
  checkedAt: string;
}

export interface SmartLinkInspectInput {
  url: string;
  slot: OfficialLinkSlot;
  title?: string;
  slug?: string;
  category?: string;
  subcategory?: string;
  tags?: string[];
  organization?: string;
  postName?: string;
  advertisementNumber?: string;
  sourceArticleUrl?: string;
}

export interface SmartLinkDiscoverInput {
  title?: string;
  slug?: string;
  category?: string;
  subcategory?: string;
  tags?: string[];
  organization?: string;
  postName?: string;
  advertisementNumber?: string;
  sourceArticleUrl?: string;
  existingOfficialWebsiteUrl?: string;
  existingApplyUrl?: string;
  existingPdfUrl?: string;
}

const OFFICIAL_GOV_SUFFIX_RE = /\.(gov\.in|nic\.in|ac\.in|edu\.in|res\.in|gov)$/i;
const ADMIN_VERIFY_MSG = 'Admin verification required';

// Strict per-call isolation — NO shared cross-post cache of verified links!
const MAX_CANDIDATES_TO_INSPECT_PER_SLOT = 5;

const DEPT_KEYWORDS: { id: string; hostHint: string; re: RegExp }[] = [
  { id: 'bpssc', hostHint: 'bpssc.bihar.gov.in', re: /\b(bpssc|bihar\s*police\s*sub[\s-]*ordinate|bihar\s*police\s*si|bihar\s*daroga|forest\s*range\s*officer)\b|दारोगा|पुलिस\s*अवर\s*निरीक्षक|वन\s*क्षेत्र\s*पदाधिकारी/i },
  { id: 'csbc', hostHint: 'csbc.bihar.gov.in', re: /\b(csbc|central\s*selection\s*board\s*of\s*constable|bihar\s*police\s*constable)\b|सिपाही|कांस्टेबल/i },
  { id: 'bpsc', hostHint: 'bpsc.bih.nic.in', re: /\b(bpsc|bihar\s*public\s*service|tre[\s-]*\d|aedo)\b/i },
  { id: 'bssc', hostHint: 'bssc.bihar.gov.in', re: /\b(bssc|bihar\s*staff\s*selection)\b/i },
  { id: 'btsc', hostHint: 'btsc.bihar.gov.in', re: /\b(btsc|bihar\s*technical\s*service)\b/i },
  { id: 'bseb', hostHint: 'biharboardonline.bihar.gov.in', re: /\b(bseb|bihar\s*board|bihar\s*school\s*examination|matric|inter\s*model\s*paper)\b|बिहार\s*बोर्ड/i },
  { id: 'medhasoft', hostHint: 'medhasoft.bih.nic.in', re: /\b(medhasoft|kanya\s*utthan|mukhyamantri\s*kanya|protsahan\s*yojana)\b|कन्या\s*उत्थान|मेधासॉफ्ट/i },
  { id: 'pms', hostHint: 'pmsonline.bih.nic.in', re: /\b(pmsonline|post\s*matric\s*scholarship)\b|पोस्ट\s*मैट्रिक\s*स्कॉलरशिप/i },
  { id: 'ssc', hostHint: 'ssc.gov.in', re: /\b(ssc|staff\s*selection\s*commission|ssc\s*cgl|ssc\s*chsl|ssc\s*mts|ssc\s*gd|ssc\s*cpo)\b/i },
  { id: 'upsc', hostHint: 'upsc.gov.in', re: /\b(upsc|union\s*public\s*service)\b/i },
  { id: 'nta', hostHint: 'nta.ac.in', re: /\b(nta|national\s*testing\s*agency|neet|jee\s*main|cuet)\b/i },
  { id: 'rrb', hostHint: 'indianrailways.gov.in', re: /\b(rrb|railway\s*recruitment|rrb\s*ntpc|rrb\s*group\s*d|rrb\s*alp|rrb\s*technician)\b|रेलवे\s*भर्ती/i },
  { id: 'nsp', hostHint: 'scholarships.gov.in', re: /\b(nsp|national\s*scholarship\s*portal)\b/i },
  { id: 'pmkisan', hostHint: 'pmkisan.gov.in', re: /\b(pm[\s-]*kisan|samman\s*nidhi)\b|किसान\s*सम्मान\s*निधि/i },
  { id: 'cbse', hostHint: 'cbse.gov.in', re: /\b(cbse|ctet)\b/i }
];

function getDomainSafe(rawUrl: string): string {
  try {
    return new URL(rawUrl.trim()).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function normalizeUrlForCompare(rawUrl?: string | null): string {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const path = parsed.pathname.replace(/\/+$/, '').toLowerCase() || '/';
    return `${host}${path}${parsed.search}`;
  } catch {
    return rawUrl.trim().toLowerCase().replace(/\/+$/, '');
  }
}

export function isOfficialGovDomainStrict(rawUrl: string): boolean {
  const domain = getDomainSafe(rawUrl);
  if (!domain) return false;
  if (isThirdPartyNewsOrBlogUrl(rawUrl)) return false;
  return OFFICIAL_GOV_SUFFIX_RE.test(domain);
}

function makeEmptyUnverifiedSlot(slot: OfficialLinkSlot, reason?: string): VerifiedLinkSlotResult {
  return {
    slot,
    url: '',
    finalUrl: '',
    destinationTitle: '',
    domain: '',
    isOfficialDomain: false,
    isDirectPdf: false,
    status: 'admin_verification_required',
    verified: false,
    reason: reason ? `${ADMIN_VERIFY_MSG} — ${reason}` : ADMIN_VERIFY_MSG,
    inspectedContentType: 'unknown',
    matchedSignals: [],
    checkedAt: new Date().toISOString()
  };
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'online', 'form', 'apply', 'recruitment', 'vacancy',
  'bharti', 'notification', 'official', 'website', 'portal', 'direct', 'link', 'download',
  'pdf', 'new', 'latest', 'update', 'updates', 'bihar', 'india', 'central', 'govt', 'government',
  '2024', '2025', '2026', '2027', '2028', 'out', 'now', 'all', 'post', 'posts', 'total', 'vacancies',
  'आवेदन', 'भर्ती', 'ऑनलाइन', 'लिंक', 'आधिकारिक', 'वेबसाइट', 'नोटिफिकेशन', 'विज्ञापन', 'पीडीएफ', 'के', 'की', 'का', 'में', 'से', 'को', 'और', 'है', 'पद'
]);

function extractIdentityKeywords(text: string): string[] {
  const tokens = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s/-]/gu, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  return Array.from(new Set(tokens)).slice(0, 14);
}

function isLikelyPdfLink(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.pathname.toLowerCase().endsWith('.pdf') || parsed.search.toLowerCase().includes('.pdf');
  } catch {
    return /\.pdf(?:$|[?#])/i.test(rawUrl);
  }
}

/**
 * Matches the current post's department/organization against the free verified
 * official source registry (`src/data/sources.ts`). Never guesses arbitrary URLs.
 */
export function matchOfficialDepartmentPortal(post: {
  title?: string;
  organization?: string;
  category?: string;
  slug?: string;
  existingOfficialWebsiteUrl?: string;
}): { name: string; url: string; domain: string } | null {
  const haystack = `${post.organization || ''} ${post.title || ''} ${post.slug || ''}`.toLowerCase();

  for (const rule of DEPT_KEYWORDS) {
    if (rule.re.test(haystack)) {
      const reg = OFFICIAL_SOURCES.find(
        (s) => s.active && getDomainSafe(s.url) === rule.hostHint.toLowerCase()
      );
      if (reg) {
        return {
          name: reg.name,
          url: reg.url,
          domain: getDomainSafe(reg.url)
        };
      }
      return {
        name: rule.id.toUpperCase(),
        url: `https://${rule.hostHint}`,
        domain: rule.hostHint
      };
    }
  }

  // Fallback: match against existingOfficialWebsiteUrl ONLY if it's an official gov domain
  if (post.existingOfficialWebsiteUrl && isOfficialGovDomainStrict(post.existingOfficialWebsiteUrl)) {
    const dom = getDomainSafe(post.existingOfficialWebsiteUrl);
    if (dom) {
      return {
        name: post.organization?.trim() || dom,
        url: `https://${dom}`,
        domain: dom
      };
    }
  }

  return null;
}

/**
 * Actually opens and inspects a single candidate URL's real destination (HTML or PDF),
 * extracts its destination title/text, and strictly verifies:
 * 1. Not a third-party news/blog URL or the source article URL
 * 2. Safe public URL (SSRF protection)
 * 3. Reachable HTTP 2xx and not a CAPTCHA/login/404 page
 * 4. Same topic kind (no Admission in Model Paper, no Scholarship in Recruitment)
 * 5. Same recruitment role (no BPSSC Forest Range Officer in Bihar Police SI)
 * 6. Matching advertisement number when both sides specify one
 * 7. Destination content actually mentions the post identity (not just a matching domain!)
 */
export async function inspectAndVerifyOfficialLink(
  input: SmartLinkInspectInput
): Promise<VerifiedLinkSlotResult> {
  const checkedAt = new Date().toISOString();
  const rawUrl = (input.url || '').trim();
  const slot = input.slot;

  if (!rawUrl) {
    return makeEmptyUnverifiedSlot(slot, 'URL खाली है।');
  }

  // Block third-party news/job blogs immediately
  if (isThirdPartyNewsOrBlogUrl(rawUrl)) {
    return {
      slot,
      url: rawUrl,
      finalUrl: rawUrl,
      destinationTitle: '',
      domain: getDomainSafe(rawUrl),
      isOfficialDomain: false,
      isDirectPdf: isLikelyPdfLink(rawUrl),
      status: 'blocked_third_party',
      verified: false,
      reason: 'यह थर्ड-पार्टी न्यूज़/जॉब ब्लॉग वेबसाइट है; इसे Official Link के रूप में उपयोग नहीं किया जा सकता।',
      inspectedContentType: 'unknown',
      matchedSignals: [],
      checkedAt
    };
  }

  // Block reusing the source article URL (unless it's a verified official PDF or official website root)
  const sourceKey = normalizeUrlForCompare(input.sourceArticleUrl);
  const candidateKey = normalizeUrlForCompare(rawUrl);
  if (sourceKey && candidateKey === sourceKey && !isOfficialGovDomainStrict(rawUrl)) {
    return {
      slot,
      url: rawUrl,
      finalUrl: rawUrl,
      destinationTitle: '',
      domain: getDomainSafe(rawUrl),
      isOfficialDomain: false,
      isDirectPdf: isLikelyPdfLink(rawUrl),
      status: 'mismatch',
      verified: false,
      reason: 'Source Article URL को Important Link के रूप में इस्तेमाल नहीं किया जा सकता।',
      inspectedContentType: 'unknown',
      matchedSignals: [],
      checkedAt
    };
  }

  // SSRF / URL safety check
  try {
    await assertSafePublicUrl(rawUrl);
  } catch (err) {
    return {
      slot,
      url: rawUrl,
      finalUrl: rawUrl,
      destinationTitle: '',
      domain: getDomainSafe(rawUrl),
      isOfficialDomain: isOfficialGovDomainStrict(rawUrl),
      isDirectPdf: isLikelyPdfLink(rawUrl),
      status: 'unreachable',
      verified: false,
      reason: `${ADMIN_VERIFY_MSG} — ${err instanceof Error ? err.message : 'अमान्य या असुरक्षित URL।'}`,
      inspectedContentType: 'unknown',
      matchedSignals: [],
      checkedAt
    };
  }

  const postContext: LinkPostIdentityContext = {
    title: input.title || '',
    slug: input.slug || '',
    category: input.category || '',
    subcategory: input.subcategory || '',
    tags: Array.isArray(input.tags) ? input.tags : [],
    advertisementNumber: input.advertisementNumber || '',
    organization: input.organization || ''
  };
  const topicKind = detectLinkTopicKind({
    title: postContext.title,
    slug: postContext.slug,
    category: postContext.category,
    subcategory: postContext.subcategory,
    tags: postContext.tags
  });
  const isPdfUrl = isLikelyPdfLink(rawUrl);
  const isOfficialInitial = isOfficialGovDomainStrict(rawUrl);

  // Pre-check URL path/identity before spending network time
  const urlPreCheck = validateLinkForPost(
    topicKind,
    {
      url: rawUrl,
      label: '',
      type: slot === 'direct_pdf' ? 'pdf' : slot === 'application_portal' ? 'apply' : 'official',
      isDirectPdf: isPdfUrl,
      isOfficial: isOfficialInitial
    },
    postContext
  );
  if (!urlPreCheck.ok) {
    return {
      slot,
      url: rawUrl,
      finalUrl: rawUrl,
      destinationTitle: '',
      domain: getDomainSafe(rawUrl),
      isOfficialDomain: isOfficialInitial,
      isDirectPdf: isPdfUrl,
      status: urlPreCheck.code === 'THIRD_PARTY_NEWS' ? 'blocked_third_party' : 'mismatch',
      verified: false,
      reason: urlPreCheck.reason,
      inspectedContentType: isPdfUrl ? 'pdf' : 'unknown',
      matchedSignals: [],
      checkedAt
    };
  }

  // Now ACTUALLY open & inspect destination content (PDF or HTML)
  let finalUrl = rawUrl;
  let httpStatus: number | undefined;
  let destinationTitle = '';
  let inspectedText = '';
  let inspectedContentType: 'html' | 'pdf' | 'unknown' = 'unknown';

  if (isPdfUrl || slot === 'direct_pdf') {
    const pdf = await fetchAndExtractPdf(rawUrl);
    finalUrl = pdf.finalUrl || rawUrl;
    httpStatus = pdf.statusCode;

    if (pdf.ok) {
      inspectedContentType = 'pdf';
      const firstLine = (pdf.textContent || '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find((l) => l.length >= 6);
      destinationTitle = (firstLine || decodeURIComponent(finalUrl.split('/').pop() || 'PDF Document')).slice(0, 180);
      inspectedText = (pdf.textContent || '').slice(0, 12000);
    } else if (isPdfUrl) {
      return {
        slot,
        url: rawUrl,
        finalUrl,
        destinationTitle: '',
        domain: getDomainSafe(finalUrl),
        isOfficialDomain: isOfficialGovDomainStrict(finalUrl),
        isDirectPdf: true,
        httpStatus,
        status: 'unreachable',
        verified: false,
        reason: `${ADMIN_VERIFY_MSG} — PDF खोला नहीं जा सका (${pdf.error || 'access failed'})।`,
        inspectedContentType: 'pdf',
        matchedSignals: [],
        checkedAt
      };
    }
  }

  // If not PDF (or slot === 'direct_pdf' pointed at an HTML page), inspect webpage
  if (inspectedContentType === 'unknown') {
    const page = await fetchOfficialWebpage(rawUrl);
    finalUrl = page.finalUrl || rawUrl;
    httpStatus = page.statusCode;

    if (!page.ok) {
      return {
        slot,
        url: rawUrl,
        finalUrl,
        destinationTitle: '',
        domain: getDomainSafe(finalUrl),
        isOfficialDomain: isOfficialGovDomainStrict(finalUrl),
        isDirectPdf: false,
        httpStatus,
        status: 'unreachable',
        verified: false,
        reason: `${ADMIN_VERIFY_MSG} — गंतव्य पृष्ठ खोला नहीं जा सका (${page.error || 'access blocked/timeout'})।`,
        inspectedContentType: 'html',
        matchedSignals: [],
        checkedAt
      };
    }

    if (page.isCaptchaOrJsGate) {
      return {
        slot,
        url: rawUrl,
        finalUrl,
        destinationTitle: (page.title || '').trim().slice(0, 180),
        domain: getDomainSafe(finalUrl),
        isOfficialDomain: isOfficialGovDomainStrict(finalUrl),
        isDirectPdf: false,
        httpStatus,
        status: 'admin_verification_required',
        verified: false,
        reason: `${ADMIN_VERIFY_MSG} — गंतव्य पृष्ठ पर CAPTCHA / JavaScript gate है, इसलिए स्वचालित सत्यापन संभव नहीं।`,
        inspectedContentType: 'html',
        matchedSignals: [],
        checkedAt
      };
    }

    inspectedContentType = 'html';
    destinationTitle = (page.title || '').trim().slice(0, 180);
    inspectedText = `${page.title || ''}\n${page.description || ''}\n${page.textContent || ''}`.slice(0, 12000);
  }

  // Re-check final redirect target against third-party news block & official domain rules
  const finalDomain = getDomainSafe(finalUrl);
  const finalIsOfficial = isOfficialGovDomainStrict(finalUrl);
  if (isThirdPartyNewsOrBlogUrl(finalUrl)) {
    return {
      slot,
      url: rawUrl,
      finalUrl,
      destinationTitle,
      domain: finalDomain,
      isOfficialDomain: false,
      isDirectPdf: inspectedContentType === 'pdf',
      httpStatus,
      status: 'blocked_third_party',
      verified: false,
      reason: 'यह लिंक redirect होकर किसी थर्ड-पार्टी न्यूज़/ब्लॉग साइट पर जाता है।',
      inspectedContentType,
      matchedSignals: [],
      checkedAt
    };
  }

  // Slot-specific type check: Direct PDF slot MUST actually return a PDF file!
  if (slot === 'direct_pdf' && inspectedContentType !== 'pdf') {
    return {
      slot,
      url: rawUrl,
      finalUrl,
      destinationTitle,
      domain: finalDomain,
      isOfficialDomain: finalIsOfficial,
      isDirectPdf: false,
      httpStatus,
      status: 'mismatch',
      verified: false,
      reason: 'Notification PDF URL एक HTML वेबपेज खोल रहा है, प्रत्यक्ष PDF दस्तावेज़ नहीं।',
      inspectedContentType,
      matchedSignals: [],
      checkedAt
    };
  }

  // Check recruitment role & advertisement number against ACTUAL destination title & content!
  const destHeadingSnippet = `${destinationTitle} ${inspectedText.slice(0, 2000)}`;
  const entityCheck = checkRecruitmentEntityAlignment(
    { url: finalUrl, label: destinationTitle || destHeadingSnippet.slice(0, 400) },
    postContext
  );
  if (!entityCheck.ok) {
    return {
      slot,
      url: rawUrl,
      finalUrl,
      destinationTitle,
      domain: finalDomain,
      isOfficialDomain: finalIsOfficial,
      isDirectPdf: inspectedContentType === 'pdf',
      httpStatus,
      status: 'mismatch',
      verified: false,
      reason: `गंतव्य सत्यापन विफल: ${entityCheck.reason}`,
      inspectedContentType,
      matchedSignals: [],
      checkedAt
    };
  }

  // Check advertisement number conflict against full extracted destination text when PDF or specific notice page
  const postAdvts = extractAdvertisementNumbers(
    `${postContext.advertisementNumber || ''} ${postContext.title || ''} ${postContext.slug || ''}`
  );
  const destAdvts = extractAdvertisementNumbers(`${destinationTitle} ${inspectedText.slice(0, 1500)}`);
  const matchedSignals: string[] = [];

  if (finalIsOfficial) matchedSignals.push(`Official domain (${finalDomain})`);
  if (inspectedContentType === 'pdf') matchedSignals.push('Direct PDF verified');

  if (postAdvts.length > 0 && destAdvts.length > 0) {
    const postAdvtSet = new Set(postAdvts);
    const sharedAdvts = destAdvts.filter((a) => postAdvtSet.has(a));
    if (sharedAdvts.length > 0) {
      matchedSignals.push(`Advt matched (${sharedAdvts.join(', ')})`);
    } else if (slot === 'direct_pdf' || slot === 'application_portal') {
      return {
        slot,
        url: rawUrl,
        finalUrl,
        destinationTitle,
        domain: finalDomain,
        isOfficialDomain: finalIsOfficial,
        isDirectPdf: inspectedContentType === 'pdf',
        httpStatus,
        status: 'mismatch',
        verified: false,
        reason: `विज्ञापन संख्या मेल नहीं खाती: गंतव्य दस्तावेज़ में ${destAdvts.slice(0, 2).join(', ')} है, जबकि इस पोस्ट का विज्ञापन ${postAdvts.join(', ')} है।`,
        inspectedContentType,
        matchedSignals,
        checkedAt
      };
    }
  }

  // Measure identity keyword overlap between the post title/postName/org and ACTUAL destination text!
  const lowerDest = `${destinationTitle} ${inspectedText}`.toLowerCase();
  const identityKeywords = extractIdentityKeywords(
    `${input.postName || ''} ${input.title || ''} ${input.organization || ''}`
  );
  const matchedKeywords = identityKeywords.filter((kw) => lowerDest.includes(kw));
  if (matchedKeywords.length > 0) {
    matchedSignals.push(`Matched terms: ${matchedKeywords.slice(0, 4).join(', ')}`);
  }

  // For Official Website slot, an official department portal homepage is verified if reachable + official domain + no conflict
  if (slot === 'official_website') {
    if (!finalIsOfficial) {
      return {
        slot,
        url: rawUrl,
        finalUrl,
        destinationTitle,
        domain: finalDomain,
        isOfficialDomain: false,
        isDirectPdf: false,
        httpStatus,
        status: 'admin_verification_required',
        verified: false,
        reason: `${ADMIN_VERIFY_MSG} — "${finalDomain}" सरकारी (.gov.in/.nic.in/.ac.in) डोमेन नहीं है।`,
        inspectedContentType,
        matchedSignals,
        checkedAt
      };
    }

    const deptMatch = matchOfficialDepartmentPortal({
      title: input.title,
      organization: input.organization,
      category: input.category,
      slug: input.slug
    });
    const hostMatchesDept = deptMatch && finalDomain.includes(deptMatch.domain);
    const hasTitleMatch = matchedKeywords.length >= 1 || Boolean(hostMatchesDept);
    if (!hasTitleMatch) {
      return {
        slot,
        url: rawUrl,
        finalUrl,
        destinationTitle,
        domain: finalDomain,
        isOfficialDomain: true,
        isDirectPdf: false,
        httpStatus,
        status: 'admin_verification_required',
        verified: false,
        reason: `${ADMIN_VERIFY_MSG} — वेबसाइट खुल गई है, लेकिन शीर्षक/सामग्री इस विभाग या भर्ती से स्पष्ट रूप से मेल नहीं खाती।`,
        inspectedContentType,
        matchedSignals,
        checkedAt
      };
    }

    return {
      slot,
      url: rawUrl,
      finalUrl,
      destinationTitle: destinationTitle || finalDomain,
      domain: finalDomain,
      isOfficialDomain: true,
      isDirectPdf: false,
      httpStatus,
      status: 'verified',
      verified: true,
      reason: 'गंतव्य आधिकारिक वेबसाइट खुल गई और विभाग/विषय से सत्यापित है।',
      inspectedContentType,
      matchedSignals,
      checkedAt
    };
  }

  // For Apply Online & Direct PDF slots, DO NOT trust department domain alone!
  // Require real destination content match (matching Advt OR >= 2 identity keywords) AND official domain.
  const hasStrongAdvtMatch = matchedSignals.some((s) => s.startsWith('Advt matched'));
  const hasStrongContentMatch =
    hasStrongAdvtMatch ||
    matchedKeywords.length >= Math.min(2, Math.max(1, identityKeywords.length));

  if (!finalIsOfficial) {
    return {
      slot,
      url: rawUrl,
      finalUrl,
      destinationTitle,
      domain: finalDomain,
      isOfficialDomain: false,
      isDirectPdf: inspectedContentType === 'pdf',
      httpStatus,
      status: 'admin_verification_required',
      verified: false,
      reason: `${ADMIN_VERIFY_MSG} — गंतव्य "${finalDomain}" सरकारी (.gov.in/.nic.in/.ac.in) डोमेन नहीं है।`,
      inspectedContentType,
      matchedSignals,
      checkedAt
    };
  }

  if (inspectedText.trim().length < 40) {
    return {
      slot,
      url: rawUrl,
      finalUrl,
      destinationTitle,
      domain: finalDomain,
      isOfficialDomain: true,
      isDirectPdf: inspectedContentType === 'pdf',
      httpStatus,
      status: 'admin_verification_required',
      verified: false,
      reason: `${ADMIN_VERIFY_MSG} — पृष्ठ/PDF में पठनीय टेक्स्ट बहुत कम था (संभवतः स्कैन की गई PDF या JS ऐप)।`,
      inspectedContentType,
      matchedSignals,
      checkedAt
    };
  }

  if (!hasStrongContentMatch) {
    return {
      slot,
      url: rawUrl,
      finalUrl,
      destinationTitle,
      domain: finalDomain,
      isOfficialDomain: true,
      isDirectPdf: inspectedContentType === 'pdf',
      httpStatus,
      status: 'admin_verification_required',
      verified: false,
      reason: `${ADMIN_VERIFY_MSG} — डोमेन सही है, लेकिन गंतव्य पृष्ठ/PDF की वास्तविक सामग्री "${input.postName || input.title || 'इस पोस्ट'}" से स्पष्ट रूप से मेल नहीं खाती।`,
      inspectedContentType,
      matchedSignals,
      checkedAt
    };
  }

  return {
    slot,
    url: rawUrl,
    finalUrl,
    destinationTitle: destinationTitle || (inspectedContentType === 'pdf' ? 'Verified Official PDF' : finalDomain),
    domain: finalDomain,
    isOfficialDomain: true,
    isDirectPdf: inspectedContentType === 'pdf',
    httpStatus,
    status: 'verified',
    verified: true,
    reason:
      slot === 'direct_pdf'
        ? 'PDF खोला गया और शीर्षक/विवरण इस पोस्ट की भर्ती व विज्ञापन से मेल खाते हैं।'
        : 'आवेदन पोर्टल खोला गया और गंतव्य इस पोस्ट से सत्यापित है।',
    inspectedContentType,
    matchedSignals,
    checkedAt
  };
}

function scoreDiscoveredCandidate(
  link: DiscoveredLink | ExtractedImportantLink,
  slot: OfficialLinkSlot,
  postContext: LinkPostIdentityContext,
  identityKeywords: string[]
): number {
  const url = link.url || '';
  const text = 'text' in link ? `${link.text} ${link.contextText || ''}` : link.label || '';
  if (!url || isThirdPartyNewsOrBlogUrl(url)) return -999;

  const isPdf = 'isPdf' in link ? link.isPdf : Boolean(link.isDirectPdf) || isLikelyPdfLink(url);
  if (slot === 'direct_pdf' && !isPdf) return -999;
  if (slot === 'application_portal' && isPdf) return -999;

  const entityCheck = checkRecruitmentEntityAlignment({ url, label: text }, postContext);
  if (!entityCheck.ok) return -999;

  const lower = `${url} ${text}`.toLowerCase();
  let score = isOfficialGovDomainStrict(url) ? 30 : 0;

  if (slot === 'application_portal') {
    if (/(apply|online[\s_-]*form|registration|login|candidate|portal|application|otr)/i.test(lower)) {
      score += 35;
    } else {
      return -1;
    }
  }
  if (slot === 'direct_pdf') {
    if (/(advt|advertisement|notification|notice|corrigendum|guideline|prospectus|विज्ञापन|अधिसूचना)/i.test(lower)) {
      score += 30;
    }
  }

  // Boost matching advertisement number
  const postAdvts = extractAdvertisementNumbers(
    `${postContext.advertisementNumber || ''} ${postContext.title || ''} ${postContext.slug || ''}`
  );
  const candAdvts = extractAdvertisementNumbers(lower);
  if (postAdvts.length > 0 && candAdvts.some((a) => postAdvts.includes(a))) {
    score += 60;
  }

  // Boost matching identity keywords
  for (const kw of identityKeywords) {
    if (lower.includes(kw)) score += 12;
  }
  return score;
}

/**
 * Discovers AND ACTUALLY VERIFIES the 3 independent link slots for the current post:
 * 1) Official Website
 * 2) Direct Apply Online Portal
 * 3) Direct Official Notification / Advertisement PDF
 *
 * Strictly zero cross-post reuse, zero fabricated URLs, zero third-party links.
 * Any slot that cannot be opened & verified returns empty URL with "Admin verification required".
 */
export async function discoverAndVerifyPostOfficialLinks(
  input: SmartLinkDiscoverInput
): Promise<SmartLinkDiscoveryResult> {
  const checkedAt = new Date().toISOString();
  const postContext: LinkPostIdentityContext = {
    title: (input.title || '').trim(),
    slug: (input.slug || '').trim(),
    category: (input.category || '').trim(),
    subcategory: (input.subcategory || '').trim(),
    tags: Array.isArray(input.tags) ? input.tags : [],
    advertisementNumber: (input.advertisementNumber || '').trim(),
    organization: (input.organization || '').trim()
  };
  const topicKind = detectLinkTopicKind({
    title: postContext.title,
    slug: postContext.slug,
    category: postContext.category,
    subcategory: postContext.subcategory,
    tags: postContext.tags
  });
  const identityKeywords = extractIdentityKeywords(
    `${input.postName || ''} ${postContext.title} ${postContext.organization || ''}`
  );

  const limitations: string[] = [];
  const groundingAvailable = process.env.ENABLE_GOOGLE_SEARCH_GROUNDING === 'true';
  if (!groundingAvailable) {
    limitations.push(
      'Free Tier पर Google Search Grounding बंद है — खोज केवल पंजीकृत आधिकारिक सरकारी पोर्टलों और मौजूदा लिंक के वास्तविक निरीक्षण द्वारा की जा रही है।'
    );
  }

  const departmentMatched = matchOfficialDepartmentPortal({
    title: postContext.title,
    organization: postContext.organization,
    category: postContext.category,
    slug: postContext.slug,
    existingOfficialWebsiteUrl: input.existingOfficialWebsiteUrl
  });

  let candidatesInspected = 0;

  // 1) OFFICIAL WEBSITE — verify existing or matched official department portal independently
  let officialWebsite = makeEmptyUnverifiedSlot(
    'official_website',
    'इस पोस्ट के लिए कोई सत्यापित आधिकारिक सरकारी वेबसाइट नहीं मिली।'
  );
  const websiteCandidates = Array.from(
    new Set(
      [input.existingOfficialWebsiteUrl, departmentMatched?.url]
        .map((u) => (u || '').trim())
        .filter((u) => u && isOfficialGovDomainStrict(u))
    )
  );
  for (const wUrl of websiteCandidates) {
    candidatesInspected += 1;
    const check = await inspectAndVerifyOfficialLink({
      ...input,
      url: wUrl,
      slot: 'official_website'
    });
    if (check.verified) {
      officialWebsite = check;
      break;
    } else if (!officialWebsite.reason || officialWebsite.url === '') {
      officialWebsite = { ...makeEmptyUnverifiedSlot('official_website', check.reason), httpStatus: check.httpStatus };
    }
  }

  // Gather fresh candidates directly from the matched official portal HTML (strictly isolated to this run)
  const portalPdfCandidates: (DiscoveredLink | ExtractedImportantLink)[] = [];
  const portalApplyCandidates: (DiscoveredLink | ExtractedImportantLink)[] = [];
  const scanTargetUrl = officialWebsite.verified ? officialWebsite.finalUrl : departmentMatched?.url || '';

  if (scanTargetUrl) {
    const portalExtract = await fetchOfficialWebpage(scanTargetUrl);
    if (portalExtract.ok && !portalExtract.isCaptchaOrJsGate) {
      const discovered = portalExtract.discoveredLinks || [];
      const extracted = portalExtract.importantLinks || [];
      const allFound: (DiscoveredLink | ExtractedImportantLink)[] = [...discovered, ...extracted];

      for (const item of allFound) {
        const isPdf = 'isPdf' in item ? item.isPdf : Boolean(item.isDirectPdf) || isLikelyPdfLink(item.url);
        if (isPdf) {
          portalPdfCandidates.push(item);
        } else {
          portalApplyCandidates.push(item);
        }
      }
    } else {
      limitations.push(
        `आधिकारिक पोर्टल (${getDomainSafe(scanTargetUrl)}) स्वचालित रूप से स्कैन नहीं हो सका: ${portalExtract.error || 'access restricted'}।`
      );
    }
  } else {
    limitations.push(
      'इस विभाग/योजना का आधिकारिक डोमेन पंजीकृत सूची में नहीं मिला। कृपया Official Website URL मैनुअल रूप से दर्ज करके "Test Link" करें।'
    );
  }

  // Helper to deduplicate & rank candidate URLs for a slot
  const rankUrls = (
    explicitExisting: string | undefined,
    discoveredList: (DiscoveredLink | ExtractedImportantLink)[],
    slot: OfficialLinkSlot
  ): string[] => {
    const scored: { url: string; score: number }[] = [];
    const seen = new Set<string>();

    const add = (url: string, score: number) => {
      const clean = (url || '').trim();
      if (!clean) return;
      const key = normalizeUrlForCompare(clean);
      if (!key || seen.has(key)) return;
      if (isThirdPartyNewsOrBlogUrl(clean)) return;
      seen.add(key);
      scored.push({ url: clean, score });
    };

    if (explicitExisting && explicitExisting.trim()) {
      add(explicitExisting.trim(), 200);
    }
    for (const item of discoveredList) {
      const s = scoreDiscoveredCandidate(item, slot, postContext, identityKeywords);
      if (s > 0) add(item.url, s);
    }
    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_CANDIDATES_TO_INSPECT_PER_SLOT)
      .map((x) => x.url);
  };

  // 2) APPLY ONLINE PORTAL — inspect each candidate's real destination
  let applyOnline = makeEmptyUnverifiedSlot(
    'application_portal',
    'इस पोस्ट के लिए कोई सत्यापित Direct Apply Online पोर्टल नहीं मिला।'
  );
  const applyCandidates = rankUrls(input.existingApplyUrl, portalApplyCandidates, 'application_portal');
  for (const aUrl of applyCandidates) {
    candidatesInspected += 1;
    const check = await inspectAndVerifyOfficialLink({
      ...input,
      url: aUrl,
      slot: 'application_portal'
    });
    if (check.verified) {
      applyOnline = check;
      break;
    }
  }

  // 3) NOTIFICATION / ADVERTISEMENT PDF — inspect each candidate PDF's real contents
  let notificationPdf = makeEmptyUnverifiedSlot(
    'direct_pdf',
    'इस पोस्ट के लिए कोई सत्यापित आधिकारिक Notification/Advertisement PDF नहीं मिला।'
  );
  const pdfCandidates = rankUrls(input.existingPdfUrl, portalPdfCandidates, 'direct_pdf');
  for (const pUrl of pdfCandidates) {
    candidatesInspected += 1;
    const check = await inspectAndVerifyOfficialLink({
      ...input,
      url: pUrl,
      slot: 'direct_pdf'
    });
    if (check.verified) {
      notificationPdf = check;
      break;
    }
  }

  return {
    postIdentity: {
      title: postContext.title,
      organization: postContext.organization || '',
      advertisementNumber: postContext.advertisementNumber || '',
      topicKind
    },
    departmentMatched,
    officialWebsite,
    applyOnline,
    notificationPdf,
    candidatesInspected,
    groundingAvailable,
    limitations,
    checkedAt
  };
}
