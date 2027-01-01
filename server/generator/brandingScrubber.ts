/**
 * Deterministic third-party branding, promotional CTA & social-link scrubber
 * for Scheme 2U's hybrid AI Post Generator.
 *
 * Preserves:
 * - Scheme 2U's own channels (@Scheme2U, t.me/scheme2u, instagram.com/apnabenifits, schemeofficialinfo@gmail.com)
 * - Official government / university domains (.gov.in, .nic.in, .ac.in, .edu.in, .org.in)
 * - Genuine factual content (dates, eligibility, fees, tables, instructions)
 */

export interface BrandingRemovalReport {
  removedLinesCount: number;
  removedLinksCount: number;
  removedSocialMentions: string[];
  competitorDomainFiltered: string;
  sampleRemovedItems: string[];
}

export interface BrandingLeakCheckResult {
  hasLeakage: boolean;
  leakedItems: string[];
}

const SCHEME2U_ALLOWED_PATTERNS = [
  /scheme2u/i,
  /scheme\s*2\s*u/i,
  /apnabenifits/i,
  /schemeofficialinfo@gmail\.com/i
];

const OFFICIAL_DOMAIN_REGEX =
  /\.(?:gov\.in|nic\.in|ac\.in|edu\.in|res\.in|org\.in|gov|nic)(?:\/|$)/i;

const SOCIAL_PROMO_URL_REGEX =
  /https?:\/\/(?:www\.)?(?:t\.me|telegram\.me|telegram\.dog|chat\.whatsapp\.com|whatsapp\.com\/channel|wa\.me|youtube\.com|youtu\.be|instagram\.com|facebook\.com|fb\.com|fb\.watch|twitter\.com|x\.com|linkedin\.com\/company|play\.google\.com\/store\/apps|apps\.apple\.com)\/[^\s)\]]*/gi;

const PROMO_LINE_PATTERNS: RegExp[] = [
  /(?:join|follow|subscribe)\s+(?:our|us\s+on)?\s*(?:telegram|whatsapp|youtube|instagram|facebook|twitter|channel|group|app|community)/i,
  /(?:टेलीग्राम|व्हाट्सएप|व्हाट्सऐप|यूट्यूब|इंस्टाग्राम|फेसबुक)\s*(?:चैनल|ग्रुप|पेज)?\s*(?:से|को|पर)?\s*(?:जुड़ें|ज्वाइन|सब्सक्राइब|फॉलो)/i,
  /(?:हमारे|हमारा)\s*(?:टेलीग्राम|व्हाट्सएप|व्हाट्सऐप|यूट्यूब|चैनल|ग्रुप|वेबसाइट|ऐप)/i,
  /(?:also\s+read|related\s+(?:posts?|articles?|links?)|trending\s+now|read\s+more|latest\s+posts?|you\s+may\s+also\s+like|popular\s+posts?|recent\s+posts?|recommended\s+for\s+you)/i,
  /(?:यह\s+भी\s+पढ़ें|संबंधित\s+पोस्ट|संबंधित\s+लेख|अन्य\s+ताज़ा\s+खबरें|अन्य\s+योजनाएं)/i,
  /(?:advertisement|sponsored\s+content|promoted\s+content|google\s+news\s+follow|follow\s+on\s+google\s+news)/i,
  /(?:written\s+by|about\s+the\s+author|author\s+bio|posted\s+by|contact\s+us\s+for\s+ads|advertise\s+with\s+us|copyright\s*©|all\s+rights\s+reserved)/i,
  /(?:whatsapp\s+channel\s+link|telegram\s+channel\s+link|join\s+whatsapp|join\s+telegram|click\s+here\s+to\s+join|direct\s+whatsapp|direct\s+telegram)/i
];

function isScheme2uOwnText(text: string): boolean {
  return SCHEME2U_ALLOWED_PATTERNS.some((re) => re.test(text));
}

function extractCompetitorDomainInfo(sourceUrl?: string): {
  host: string;
  brandStem: string;
  isOfficial: boolean;
} {
  if (!sourceUrl) return { host: '', brandStem: '', isOfficial: false };
  try {
    const u = new URL(sourceUrl);
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (OFFICIAL_DOMAIN_REGEX.test(`${host}/`) || isScheme2uOwnText(host)) {
      return { host, brandStem: '', isOfficial: true };
    }
    const parts = host.split('.');
    const stem = parts.length >= 2 ? parts[parts.length - 2] : parts[0];
    // Ignore overly generic short stems so we never corrupt normal English words
    const safeStem = stem && stem.length >= 5 && !['india', 'bihar', 'portal', 'apply', 'online', 'news', 'study', 'update', 'result', 'sarkari'].includes(stem)
      ? stem
      : '';
    return { host, brandStem: safeStem, isOfficial: false };
  } catch {
    return { host: '', brandStem: '', isOfficial: false };
  }
}

export function isPromotionalOrSocialUrl(rawUrl: string): boolean {
  if (!rawUrl || isScheme2uOwnText(rawUrl)) return false;
  SOCIAL_PROMO_URL_REGEX.lastIndex = 0;
  return SOCIAL_PROMO_URL_REGEX.test(rawUrl);
}

/**
 * Strips competitor website branding, promo CTAs, social group links, author bios,
 * and related-post noise from raw extracted text while preserving factual lines & tables.
 */
export function scrubThirdPartyBranding(
  rawText: string,
  sourceUrl?: string
): { cleanedText: string; report: BrandingRemovalReport } {
  const { host, brandStem, isOfficial } = extractCompetitorDomainInfo(sourceUrl);
  const lines = (rawText || '').split(/\r?\n/);
  const keptLines: string[] = [];
  const removedSamples: string[] = [];
  const removedSocialSet = new Set<string>();
  let removedLinesCount = 0;
  let removedLinksCount = 0;

  const escapedHost = host ? host.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '';
  const hostLineRegex = !isOfficial && escapedHost ? new RegExp(`(?:https?:\\/\\/)?(?:www\\.)?${escapedHost}\\b`, 'gi') : null;
  const brandPromoRegex =
    !isOfficial && brandStem
      ? new RegExp(`(?:visit|join|follow|welcome\\s+to|by|on|at|from|©|copyright|powered\\s+by|team)\\s+${brandStem}\\b|\\b${brandStem}\\s*(?:team|channel|official|whatsapp|telegram|youtube|app|dot\\s*com)`, 'i')
      : null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      keptLines.push('');
      continue;
    }

    // Never strip structured table rows containing genuine data — only clean promo URLs inside them
    const isTableRow = /^\|.*\|$/.test(trimmed);

    // Check if the line matches a pure promotional / social / author-bio / related-posts CTA
    const isPromoLine =
      !isTableRow &&
      !isScheme2uOwnText(trimmed) &&
      (PROMO_LINE_PATTERNS.some((re) => re.test(trimmed)) ||
        Boolean(brandPromoRegex && brandPromoRegex.test(trimmed)));

    if (isPromoLine) {
      removedLinesCount += 1;
      if (removedSamples.length < 8) {
        removedSamples.push(trimmed.slice(0, 140));
      }
      if (/telegram/i.test(trimmed) || /टेलीग्राम/.test(trimmed)) removedSocialSet.add('Telegram');
      if (/whatsapp/i.test(trimmed) || /व्हाट्सएप|व्हाट्सऐप/.test(trimmed)) removedSocialSet.add('WhatsApp');
      if (/youtube/i.test(trimmed) || /यूट्यूब/.test(trimmed)) removedSocialSet.add('YouTube');
      if (/instagram/i.test(trimmed) || /इंस्टाग्राम/.test(trimmed)) removedSocialSet.add('Instagram');
      if (/facebook/i.test(trimmed) || /फेसबुक/.test(trimmed)) removedSocialSet.add('Facebook');
      if (/related|also read|संबंधित पोस्ट|यह भी पढ़ें/i.test(trimmed)) removedSocialSet.add('Related/Promo');
      continue;
    }

    // Strip embedded third-party social/promo URLs from otherwise factual lines
    let updatedLine = line;
    updatedLine = updatedLine.replace(SOCIAL_PROMO_URL_REGEX, (match) => {
      if (isScheme2uOwnText(match)) return match;
      removedLinksCount += 1;
      if (/t\.me|telegram/i.test(match)) removedSocialSet.add('Telegram');
      else if (/whatsapp|wa\.me/i.test(match)) removedSocialSet.add('WhatsApp');
      else if (/youtu/i.test(match)) removedSocialSet.add('YouTube');
      else if (/instagram/i.test(match)) removedSocialSet.add('Instagram');
      else if (/facebook|fb\./i.test(match)) removedSocialSet.add('Facebook');
      else removedSocialSet.add('Social/App Link');
      return '';
    });

    // Skip table rows whose ONLY meaningful link was a third-party Telegram/WhatsApp/YouTube group invite
    if (
      isTableRow &&
      /(?:join\s+(?:telegram|whatsapp)|telegram\s+(?:group|channel)|whatsapp\s+(?:group|channel)|youtube\s+channel)/i.test(
        trimmed
      ) &&
      !OFFICIAL_DOMAIN_REGEX.test(trimmed)
    ) {
      removedLinesCount += 1;
      removedSocialSet.add('Social Row');
      if (removedSamples.length < 8) {
        removedSamples.push(trimmed.slice(0, 140));
      }
      continue;
    }

    // Strip competitor website URLs inside text lines (unless it's an official domain)
    if (hostLineRegex && !isTableRow && !OFFICIAL_DOMAIN_REGEX.test(updatedLine)) {
      const before = updatedLine;
      updatedLine = updatedLine.replace(hostLineRegex, (m) => {
        if (OFFICIAL_DOMAIN_REGEX.test(m)) return m;
        removedLinksCount += 1;
        return '';
      });
      if (updatedLine !== before && updatedLine.replace(/[\s|:.,()[\]-]/g, '').length < 6) {
        removedLinesCount += 1;
        continue;
      }
    }

    // Clean orphaned empty parentheses left by removed links
    updatedLine = updatedLine.replace(/\(\s*\)/g, '').replace(/[ \t]{2,}/g, ' ').trimEnd();
    keptLines.push(updatedLine);
  }

  // Collapse excessive blank lines
  const cleanedText = keptLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return {
    cleanedText,
    report: {
      removedLinesCount,
      removedLinksCount,
      removedSocialMentions: Array.from(removedSocialSet),
      competitorDomainFiltered: !isOfficial && host ? host : '',
      sampleRemovedItems: removedSamples
    }
  };
}

/**
 * Checks a generated Scheme 2U article to verify NO third-party branding,
 * Telegram/WhatsApp/YouTube/Instagram/Facebook promo links, or competitor domain leaked.
 */
export function auditArticleForBrandingLeakage(params: {
  text: string;
  sourceUrl?: string;
}): BrandingLeakCheckResult {
  const raw = params.text || '';
  const leakedItems: string[] = [];
  const { host, brandStem, isOfficial } = extractCompetitorDomainInfo(params.sourceUrl);

  // Check for unauthorized social/promo URLs
  SOCIAL_PROMO_URL_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = SOCIAL_PROMO_URL_REGEX.exec(raw)) !== null) {
    const found = match[0];
    if (!isScheme2uOwnText(found) && !leakedItems.includes(found)) {
      leakedItems.push(found.slice(0, 120));
    }
  }

  // Check for competitor domain leakage inside article body
  if (!isOfficial && host) {
    const escapedHost = host.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const hostRegex = new RegExp(`\\b${escapedHost}\\b`, 'i');
    if (hostRegex.test(raw)) {
      leakedItems.push(`Competitor domain: ${host}`);
    }
  }

  if (!isOfficial && brandStem) {
    const brandPromo = new RegExp(`(?:join|follow|visit|subscribe|team)\\s+${brandStem}\\b|\\b${brandStem}\\s*(?:channel|group|official|dot\\s*com)`, 'i');
    const brandMatch = raw.match(brandPromo);
    if (brandMatch && !isScheme2uOwnText(brandMatch[0])) {
      leakedItems.push(`Competitor promo mention: ${brandMatch[0]}`);
    }
  }

  return {
    hasLeakage: leakedItems.length > 0,
    leakedItems: leakedItems.slice(0, 10)
  };
}
