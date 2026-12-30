/**
 * Scheme 2U — Pixel-Exact 1280×720 (16:9) Featured Banner Compositor
 *
 * STRICT FACE PRESERVATION:
 * - Loads ONLY the exact Home Page Hero Banner presenter photograph (/assets/aistudio/file_000000006908821183350f9a9c065704_734b3b7f.png, 1536×1024, 3:2).
 * - Composites untouched original pixels with exact 3:2 aspect ratio (750×500 frame) —
 *   ZERO stretching, ZERO cropping of head/face, ZERO AI redraw, ZERO skin smoothing/filters.
 * - Throws an explicit error and halts banner generation if the original photo cannot be loaded.
 */

export const BANNER_WIDTH = 1280;
export const BANNER_HEIGHT = 720;
export const ORIGINAL_PRESENTER_PHOTO_URL =
  '/assets/aistudio/file_000000006908821183350f9a9c065704_734b3b7f.png';

/**
 * Strict Safe-Area geometry for 1280×720 (16:9) banners.
 * Balanced two-column filled studio composition with zero dead vertical gaps:
 * left column holds bold topic text; right column holds the 750×500 (3:2) Hero presenter photo
 * framed by compact top/bottom info strips.
 */
export const BANNER_SAFE_AREA = {
  padX: 28,
  padY: 30,
  leftX: 28,
  leftMaxX: 478,
  headlineX: 44,
  headlineMaxWidth: 422,
  contentTopY: 102,
  maxHeadlineHeight: 378,
  headlineSublineGap: 18,
  sublineBottomGap: 16,
  footerTopY: 622,
  presenterMinX: 496,
  presenterMaxX: 1260,
  presenterMinY: 96,
  presenterMaxY: 620
} as const;

export interface BannerVisibilityAudit {
  exactDimensionsOk: boolean;
  aspectRatio16x9Ok: boolean;
  safeAreaOk: boolean;
  headlineFitsOk: boolean;
  sublineFitsOk: boolean;
  badgeFitsOk: boolean;
  presenterUncroppedOk: boolean;
  presenterRatioDiff: number;
  linesUsed: number;
  headlineFontSize: number;
}

export interface BannerCompositeInput {
  headlineHi: string;
  sublineHi?: string;
  badgeHi?: string;
  category: string;
  format?: 'image/jpeg' | 'image/webp';
  quality?: number;
  photoUrl?: string;
}

export interface BannerCompositeOutput {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  contentType: 'image/jpeg' | 'image/webp';
  extension: 'jpg' | 'webp';
  sizeBytes: number;
  sourcePhotoUrl: string;
  sourcePhotoWidth: number;
  sourcePhotoHeight: number;
  visibilityAudit: BannerVisibilityAudit;
}

/**
 * Pure geometry check (usable in both browser and Node tests) verifying all banner elements
 * sit strictly inside the 1280×720 safe area and the presenter photo ratio is uncropped.
 */
export function evaluateBannerSafeAreaLayout(params: {
  width: number;
  height: number;
  headlineStartY: number;
  totalHeadlineH: number;
  headlineRightX: number;
  sublineY: number;
  sublineH: number;
  badgeRightX: number;
  presenterFrame: { x: number; y: number; w: number; h: number };
  naturalRatio: number;
  headlineFitsOk: boolean;
  sublineFitsOk: boolean;
  badgeFitsOk: boolean;
  linesUsed: number;
  headlineFontSize: number;
}): BannerVisibilityAudit {
  const exactDimensionsOk = params.width === BANNER_WIDTH && params.height === BANNER_HEIGHT;
  const aspectRatio16x9Ok = Math.abs(params.width / Math.max(1, params.height) - 16 / 9) < 0.002;
  const drawnRatio = params.presenterFrame.w / Math.max(1, params.presenterFrame.h);
  const presenterRatioDiff = Math.abs(drawnRatio - params.naturalRatio);
  const presenterUncroppedOk = presenterRatioDiff < 0.015;

  const headlineBoxOk =
    params.headlineStartY >= BANNER_SAFE_AREA.contentTopY &&
    params.headlineStartY + params.totalHeadlineH <= BANNER_SAFE_AREA.footerTopY &&
    params.headlineRightX <= BANNER_SAFE_AREA.leftMaxX;

  const sublineBoxOk =
    params.sublineY >= params.headlineStartY + params.totalHeadlineH + 10 &&
    params.sublineY + params.sublineH <= BANNER_SAFE_AREA.footerTopY;

  const badgeBoxOk = params.badgeRightX <= BANNER_SAFE_AREA.leftMaxX;

  const presenterBoxOk =
    params.presenterFrame.x >= BANNER_SAFE_AREA.presenterMinX - 8 &&
    params.presenterFrame.x + params.presenterFrame.w <= BANNER_SAFE_AREA.presenterMaxX + 8 &&
    params.presenterFrame.y >= BANNER_SAFE_AREA.presenterMinY - 8 &&
    params.presenterFrame.y + params.presenterFrame.h <= BANNER_SAFE_AREA.presenterMaxY + 8;

  return {
    exactDimensionsOk,
    aspectRatio16x9Ok,
    safeAreaOk: headlineBoxOk && sublineBoxOk && badgeBoxOk && presenterBoxOk,
    headlineFitsOk: params.headlineFitsOk && headlineBoxOk,
    sublineFitsOk: params.sublineFitsOk && sublineBoxOk,
    badgeFitsOk: params.badgeFitsOk && badgeBoxOk,
    presenterUncroppedOk,
    presenterRatioDiff: Number(presenterRatioDiff.toFixed(4)),
    linesUsed: params.linesUsed,
    headlineFontSize: params.headlineFontSize
  };
}

interface CategoryPalette {
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  accentGold: string;
  badgeBg: string;
  badgeText: string;
  glowColor: string;
  defaultBadgeHi: string;
  motif: 'briefcase' | 'landmark' | 'cap' | 'card' | 'trophy' | 'key' | 'book' | 'globe' | 'star';
}

function getCategoryPalette(category: string): CategoryPalette {
  const cat = (category || '').toLowerCase();
  const base = {
    bgStart: '#071535',
    bgMid: '#0B235B',
    bgEnd: '#0F2E75',
    accentGold: '#FACC15',
    badgeBg: '#FACC15',
    badgeText: '#071535',
    glowColor: 'rgba(250, 204, 21, 0.14)'
  };

  switch (cat) {
    case 'jobs':
    case 'latest-jobs':
    case 'bihar-jobs':
    case 'central-jobs':
      return { ...base, defaultBadgeHi: 'सरकारी नौकरी अपडेट', motif: 'briefcase' };
    case 'schemes':
    case 'bihar-yojana':
    case 'agriculture':
    case 'farmer-schemes':
      return { ...base, defaultBadgeHi: 'सरकारी योजना अपडेट', motif: 'landmark' };
    case 'scholarships':
    case 'pms-scholarship':
    case 'nsp-scholarship':
    case 'kanya-utthan':
      return { ...base, defaultBadgeHi: 'छात्रवृत्ति अपडेट', motif: 'cap' };
    case 'admit-card':
      return { ...base, defaultBadgeHi: 'एडमिट कार्ड जारी', motif: 'card' };
    case 'results':
      return { ...base, defaultBadgeHi: 'रिजल्ट अपडेट', motif: 'trophy' };
    case 'answer-key':
      return { ...base, defaultBadgeHi: 'आंसर की अपडेट', motif: 'key' };
    case 'admission':
    case 'university':
    case 'education':
    case 'bihar-board':
    case 'lnmu':
    case 'deled':
      return { ...base, defaultBadgeHi: 'शिक्षा व एडमिशन', motif: 'book' };
    case 'services':
    case 'rtps':
    case 'aadhaar':
    case 'pan-card':
    case 'voter-id':
    case 'ration-card':
    case 'ayushman-bharat':
    case 'e-shram':
      return { ...base, defaultBadgeHi: 'ऑनलाइन सेवा गाइड', motif: 'globe' };
    default:
      return { ...base, defaultBadgeHi: 'ताज़ा सरकारी अपडेट', motif: 'star' };
  }
}

function loadImageStrict(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!img.naturalWidth || !img.naturalHeight) {
        reject(new Error(`मूल प्रस्तुतकर्ता फ़ोटो (${src}) खाली या अमान्य है।`));
        return;
      }
      resolve(img);
    };
    img.onerror = () => {
      reject(
        new Error(
          `मूल प्रस्तुतकर्ता फ़ोटो (${src}) लोड नहीं हो सकी। सख्त फ़ेस-संरक्षण नियम के कारण बिना मूल फ़ोटो के बैनर तैयार नहीं किया गया।`
        )
      );
    };
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawTopicMotif(
  ctx: CanvasRenderingContext2D,
  motif: CategoryPalette['motif'],
  x: number,
  y: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillStyle = 'rgba(250, 204, 21, 0.045)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (motif) {
    case 'briefcase': {
      drawRoundedRectPath(ctx, -95, -55, 190, 130, 18);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-40, -55);
      ctx.lineTo(-40, -82);
      ctx.quadraticCurveTo(-40, -92, -28, -92);
      ctx.lineTo(28, -92);
      ctx.quadraticCurveTo(40, -92, 40, -82);
      ctx.lineTo(40, -55);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-95, 2);
      ctx.lineTo(95, 2);
      ctx.stroke();
      break;
    }
    case 'landmark': {
      // Clean abstract pillars (not a government emblem/seal)
      ctx.beginPath();
      ctx.moveTo(-105, -25);
      ctx.lineTo(0, -90);
      ctx.lineTo(105, -25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (const px of [-68, -22, 22, 68]) {
        ctx.strokeRect(px - 10, -25, 20, 82);
      }
      ctx.strokeRect(-110, 57, 220, 18);
      break;
    }
    case 'cap': {
      ctx.beginPath();
      ctx.moveTo(0, -85);
      ctx.lineTo(112, -32);
      ctx.lineTo(0, 22);
      ctx.lineTo(-112, -32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-64, -2);
      ctx.lineTo(-64, 52);
      ctx.quadraticCurveTo(0, 82, 64, 52);
      ctx.lineTo(64, -2);
      ctx.stroke();
      break;
    }
    case 'card': {
      drawRoundedRectPath(ctx, -102, -64, 204, 128, 16);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-50, -8, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(74, -26);
      ctx.moveTo(0, 2);
      ctx.lineTo(74, 2);
      ctx.moveTo(0, 30);
      ctx.lineTo(52, 30);
      ctx.stroke();
      break;
    }
    case 'trophy': {
      ctx.beginPath();
      ctx.moveTo(-58, -78);
      ctx.lineTo(58, -78);
      ctx.lineTo(46, 12);
      ctx.quadraticCurveTo(0, 56, -46, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 38);
      ctx.lineTo(0, 76);
      ctx.moveTo(-42, 76);
      ctx.lineTo(42, 76);
      ctx.stroke();
      break;
    }
    case 'key': {
      ctx.beginPath();
      ctx.arc(-44, 0, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(98, 0);
      ctx.moveTo(64, 0);
      ctx.lineTo(64, 34);
      ctx.moveTo(88, 0);
      ctx.lineTo(88, 26);
      ctx.stroke();
      break;
    }
    case 'book': {
      drawRoundedRectPath(ctx, -92, -66, 92, 132, 8);
      ctx.fill();
      ctx.stroke();
      drawRoundedRectPath(ctx, 0, -66, 92, 132, 8);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-70, -30);
      ctx.lineTo(-22, -30);
      ctx.moveTo(-70, -2);
      ctx.lineTo(-22, -2);
      ctx.moveTo(22, -30);
      ctx.lineTo(70, -30);
      ctx.moveTo(22, -2);
      ctx.lineTo(70, -2);
      ctx.stroke();
      break;
    }
    case 'globe': {
      ctx.beginPath();
      ctx.arc(0, 0, 86, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, 42, 86, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-86, 0);
      ctx.lineTo(86, 0);
      ctx.moveTo(-74, -42);
      ctx.lineTo(74, -42);
      ctx.moveTo(-74, 42);
      ctx.lineTo(74, 42);
      ctx.stroke();
      break;
    }
    default: {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 84 : 38;
        const sx = Math.cos(angle) * r;
        const sy = Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function breakLongWordSafe(
  ctx: CanvasRenderingContext2D,
  word: string,
  maxWidth: number
): string[] {
  if (ctx.measureText(word).width <= maxWidth) return [word];
  const chars = Array.from(word);
  const parts: string[] = [];
  let buf = '';
  for (const ch of chars) {
    const next = buf + ch;
    if (buf && ctx.measureText(next).width > maxWidth) {
      parts.push(buf);
      buf = ch;
    } else {
      buf = next;
    }
  }
  if (buf) parts.push(buf);
  return parts;
}

function wrapTextLinesSafe(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): { lines: string[]; truncated: boolean } {
  const rawWords = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (rawWords.length === 0) return { lines: ['Scheme 2U अपडेट'], truncated: false };

  // Expand any extra-long unbroken token so nothing overflows horizontally
  const words: string[] = [];
  for (const w of rawWords) {
    words.push(...breakLongWordSafe(ctx, w, maxWidth));
  }

  const lines: string[] = [];
  let current = '';
  let truncated = false;

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (lines.length === maxLines) {
        truncated = true;
        break;
      }
      current = word;
    }
  }
  if (!truncated && current) {
    lines.push(current);
  }
  if (lines.length > maxLines) {
    lines.length = maxLines;
    truncated = true;
  }
  if (truncated && lines.length > 0) {
    let last = lines[lines.length - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trim();
    }
    lines[lines.length - 1] = `${last}…`;
  }
  return { lines, truncated };
}

function fitHeadlineToBox(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxHeight: number,
  fontFamily: string
): { fontSize: number; lineHeight: number; lines: string[]; fitsOk: boolean } {
  const sizes = [58, 54, 50, 46, 42, 38, 34, 30, 26];
  for (const size of sizes) {
    ctx.font = `800 ${size}px ${fontFamily}`;
    const lineHeight = Math.round(size * 1.24);
    const maxLines = Math.max(1, Math.min(4, Math.floor(maxHeight / lineHeight)));
    const wrapped = wrapTextLinesSafe(ctx, text, maxWidth, maxLines);
    const totalH = wrapped.lines.length * lineHeight;
    if (!wrapped.truncated && totalH <= maxHeight) {
      return { fontSize: size, lineHeight, lines: wrapped.lines, fitsOk: true };
    }
  }
  const fallbackSize = 26;
  ctx.font = `800 ${fallbackSize}px ${fontFamily}`;
  const lineHeight = Math.round(fallbackSize * 1.24);
  const maxLines = Math.max(1, Math.min(5, Math.floor(maxHeight / lineHeight)));
  const fallback = wrapTextLinesSafe(ctx, text, maxWidth, maxLines);
  return {
    fontSize: fallbackSize,
    lineHeight,
    lines: fallback.lines,
    fitsOk: !fallback.truncated
  };
}

function fitSingleLineTextSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  sizes: number[],
  weight: number,
  fontFamily: string
): { fontSize: number; text: string; fitsOk: boolean } {
  for (const size of sizes) {
    ctx.font = `${weight} ${size}px ${fontFamily}`;
    if (ctx.measureText(text).width <= maxWidth) {
      return { fontSize: size, text, fitsOk: true };
    }
  }
  const minSize = sizes[sizes.length - 1];
  ctx.font = `${weight} ${minSize}px ${fontFamily}`;
  let trimmed = text;
  while (trimmed.length > 2 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1).trim();
  }
  return {
    fontSize: minSize,
    text: trimmed.length < text.length ? `${trimmed}…` : trimmed,
    fitsOk: false
  };
}

export async function compositeScheme2uBanner(
  input: BannerCompositeInput
): Promise<BannerCompositeOutput> {
  if (typeof document === 'undefined') {
    throw new Error('बैनर कंपोज़िटिंग के लिए ब्राउज़र Canvas आवश्यक है।');
  }

  const photoUrl = (input.photoUrl || ORIGINAL_PRESENTER_PHOTO_URL).trim();
  const contentType: 'image/jpeg' | 'image/webp' =
    input.format === 'image/webp' ? 'image/webp' : 'image/jpeg';
  const quality = typeof input.quality === 'number' ? Math.max(0.7, Math.min(0.96, input.quality)) : 0.91;

  // Ensure Devanagari fonts are ready before rendering Hindi text onto Canvas
  if (document.fonts?.ready) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((r) => setTimeout(r, 2500))
      ]);
    } catch {
      // Proceed with available system Devanagari fallback font
    }
  }

  // STRICT: Load original presenter photograph — fail loudly if missing!
  const presenterImg = await loadImageStrict(photoUrl);

  const canvas = document.createElement('canvas');
  canvas.width = BANNER_WIDTH;
  canvas.height = BANNER_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context उपलब्ध नहीं है।');
  }

  const palette = getCategoryPalette(input.category);
  const hindiFont = '"Noto Sans Devanagari", "Mukta", "Kohinoor Devanagari", sans-serif';
  const englishFont = '"Plus Jakarta Sans", "Mukta", sans-serif';

  // 1. Deep Navy Gradient Background (Scheme 2U Portal Identity)
  const bgGrad = ctx.createLinearGradient(0, 0, BANNER_WIDTH, BANNER_HEIGHT);
  bgGrad.addColorStop(0, palette.bgStart);
  bgGrad.addColorStop(0.55, palette.bgMid);
  bgGrad.addColorStop(1, palette.bgEnd);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, BANNER_WIDTH, BANNER_HEIGHT);

  // 2. Balanced ambient studio glow behind BOTH left headline & right presenter frame (no dead side bars)
  const leftGlow = ctx.createRadialGradient(260, 280, 40, 260, 280, 560);
  leftGlow.addColorStop(0, palette.glowColor);
  leftGlow.addColorStop(1, 'rgba(6, 20, 51, 0)');
  ctx.fillStyle = leftGlow;
  ctx.fillRect(0, 0, BANNER_WIDTH, BANNER_HEIGHT);

  const rightGlow = ctx.createRadialGradient(990, 340, 60, 990, 340, 440);
  rightGlow.addColorStop(0, 'rgba(250, 204, 21, 0.16)');
  rightGlow.addColorStop(0.65, 'rgba(59, 130, 246, 0.10)');
  rightGlow.addColorStop(1, 'rgba(7, 21, 53, 0)');
  ctx.fillStyle = rightGlow;
  ctx.fillRect(0, 0, BANNER_WIDTH, BANNER_HEIGHT);

  // 3. Subtle editorial dot grid pattern spanning the full canvas
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  for (let gx = 28; gx < BANNER_WIDTH - 20; gx += 34) {
    for (let gy = 28; gy < BANNER_HEIGHT - 20; gy += 34) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4. Clean diagonal geometric panel separating left editorial side & right Hero presenter studio
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(492, 0);
  ctx.lineTo(1280, 0);
  ctx.lineTo(1280, 720);
  ctx.lineTo(476, 720);
  ctx.closePath();
  ctx.fillStyle = 'rgba(7, 21, 53, 0.36)';
  ctx.fill();

  // Thin crisp gold diagonal accent line separating editorial panel & presenter studio side
  ctx.beginPath();
  ctx.moveTo(492, 0);
  ctx.lineTo(476, 720);
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.56)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Corner gold graphic sweep (top-right & bottom-left subtle balance)
  ctx.beginPath();
  ctx.moveTo(1110, 0);
  ctx.lineTo(1280, 0);
  ctx.lineTo(1280, 120);
  ctx.closePath();
  ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, 636);
  ctx.lineTo(140, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
  ctx.fill();
  ctx.restore();

  // 5. Subtle topic-relevant vector motif behind editorial headline
  drawTopicMotif(ctx, palette.motif, 330, 440);

  // 6. Top gold accent strip
  ctx.fillStyle = palette.accentGold;
  ctx.fillRect(0, 0, BANNER_WIDTH, 7);

  // 7. Brand Lockup (Top Left inside safe area x: 56..650)
  ctx.save();
  ctx.font = `800 32px ${englishFont}`;
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('SCHEME', BANNER_SAFE_AREA.leftX, BANNER_SAFE_AREA.padY + 2);
  const schemeWidth = ctx.measureText('SCHEME ').width;
  ctx.fillStyle = palette.accentGold;
  ctx.fillText('2U', BANNER_SAFE_AREA.leftX + schemeWidth, BANNER_SAFE_AREA.padY + 2);

  // Thin separator + Category Label (auto-fits cleanly without squishing or overflowing leftMaxX)
  const twoUWidth = ctx.measureText('2U').width;
  const dividerX = BANNER_SAFE_AREA.leftX + schemeWidth + twoUWidth + 18;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(dividerX, BANNER_SAFE_AREA.padY + 8, 2, 26);

  const badgeStartX = dividerX + 16;
  const maxBadgeW = Math.max(120, BANNER_SAFE_AREA.leftMaxX - badgeStartX);
  const rawBadgeText = (input.badgeHi || palette.defaultBadgeHi).replace(/\s+/g, ' ').trim();
  const fittedBadge = fitSingleLineTextSize(
    ctx,
    rawBadgeText,
    maxBadgeW - 28,
    [20, 18, 16, 15],
    700,
    hindiFont
  );
  ctx.font = `700 ${fittedBadge.fontSize}px ${hindiFont}`;
  const badgeW = Math.min(maxBadgeW, Math.ceil(ctx.measureText(fittedBadge.text).width + 28));
  const badgeRightX = badgeStartX + badgeW;
  drawRoundedRectPath(ctx, badgeStartX, BANNER_SAFE_AREA.padY, badgeW, 40, 8);
  ctx.fillStyle = palette.badgeBg;
  ctx.fill();

  ctx.fillStyle = palette.badgeText;
  ctx.textBaseline = 'middle';
  ctx.fillText(fittedBadge.text, badgeStartX + 14, BANNER_SAFE_AREA.padY + 21);
  ctx.restore();

  // 8. Main Hindi Headline (Auto-fitted inside strict safe zone; NEVER collides with header/subline/footer)
  const headlineClean = (input.headlineHi || 'सरकारी योजना व नौकरी अपडेट').replace(/\s+/g, ' ').trim();
  const maxHeadlineWidth = BANNER_SAFE_AREA.headlineMaxWidth; // 560px -> ends at x: 642 <= 650
  const headlineFit = fitHeadlineToBox(
    ctx,
    headlineClean,
    maxHeadlineWidth,
    BANNER_SAFE_AREA.maxHeadlineHeight,
    hindiFont
  );
  const { fontSize, lineHeight, lines } = headlineFit;
  const totalHeadlineH = lines.length * lineHeight;

  // Prepare subline height first so headline + gap + subline center cleanly inside left panel
  const sublineText = (input.sublineHi || 'पात्रता • महत्वपूर्ण तिथियाँ • आवेदन प्रक्रिया')
    .replace(/\s+/g, ' ')
    .trim();
  const sublineBoxW = maxHeadlineWidth;
  const sublineInnerW = sublineBoxW - 36;
  let sublineFontSize = 23;
  let sublineLines: string[] = [sublineText];
  let sublineFitsOk = true;
  for (const sSize of [23, 21, 19, 17]) {
    ctx.font = `700 ${sSize}px ${hindiFont}`;
    const wrappedSub = wrapTextLinesSafe(ctx, sublineText, sublineInnerW, 2);
    sublineFontSize = sSize;
    sublineLines = wrappedSub.lines;
    sublineFitsOk = !wrappedSub.truncated;
    if (!wrappedSub.truncated) break;
  }
  const sublineLineH = Math.round(sublineFontSize * 1.32);
  const sublineH = Math.max(52, sublineLines.length * sublineLineH + 22);

  const zoneTop = BANNER_SAFE_AREA.contentTopY;
  const zoneBottom = BANNER_SAFE_AREA.footerTopY - BANNER_SAFE_AREA.sublineBottomGap;
  const combinedBlockH = totalHeadlineH + BANNER_SAFE_AREA.headlineSublineGap + sublineH;
  const headlineStartY = Math.max(
    zoneTop,
    Math.min(
      zoneBottom - combinedBlockH,
      Math.round(zoneTop + (zoneBottom - zoneTop - combinedBlockH) / 2)
    )
  );
  const sublineY = headlineStartY + totalHeadlineH + BANNER_SAFE_AREA.headlineSublineGap;

  // Crisp gold accent bar beside the headline
  drawRoundedRectPath(
    ctx,
    BANNER_SAFE_AREA.leftX,
    headlineStartY + 6,
    8,
    Math.max(54, totalHeadlineH - 12),
    4
  );
  ctx.fillStyle = palette.accentGold;
  ctx.fill();

  ctx.save();
  ctx.font = `800 ${fontSize}px ${hindiFont}`;
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(2, 8, 23, 0.55)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;

  lines.forEach((line, idx) => {
    ctx.fillStyle = idx === lines.length - 1 && lines.length >= 2 ? '#FEF08A' : '#FFFFFF';
    ctx.fillText(line, BANNER_SAFE_AREA.headlineX, headlineStartY + idx * lineHeight);
  });
  ctx.restore();

  // 9. Supporting Subline & Trust Strip (auto-sized 1–2 lines inside rounded box)
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  drawRoundedRectPath(ctx, BANNER_SAFE_AREA.headlineX, sublineY, sublineBoxW, sublineH, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = `700 ${sublineFontSize}px ${hindiFont}`;
  ctx.fillStyle = '#E0F2FE';
  ctx.textBaseline = 'top';
  const subTextStartY = sublineY + Math.round((sublineH - sublineLines.length * sublineLineH) / 2);
  sublineLines.forEach((sLine, sIdx) => {
    ctx.fillText(sLine, BANNER_SAFE_AREA.headlineX + 18, subTextStartY + sIdx * sublineLineH);
  });
  ctx.restore();

  // 10. Clean bottom footer strip (left editorial panel)
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fillRect(BANNER_SAFE_AREA.leftX, BANNER_SAFE_AREA.footerTopY, BANNER_SAFE_AREA.leftMaxX - BANNER_SAFE_AREA.leftX, 1.5);

  ctx.font = `700 20px ${hindiFont}`;
  ctx.fillStyle = '#FACC15';
  ctx.textBaseline = 'top';
  ctx.fillText('आधिकारिक स्रोत आधारित जानकारी', BANNER_SAFE_AREA.leftX, BANNER_SAFE_AREA.footerTopY + 18);

  ctx.font = `600 18px ${englishFont}`;
  ctx.fillStyle = 'rgba(219, 234, 254, 0.88)';
  ctx.fillText('Bihar First · All India Second', BANNER_SAFE_AREA.leftX, BANNER_SAFE_AREA.footerTopY + 48);
  ctx.restore();

  // 11. RIGHT SIDE: STRICT PIXEL-EXACT HOME PAGE HERO BANNER PHOTO COMPOSITING
  // Exact 3:2 frame (750×500 for 1536×1024 original photo) filling the right studio panel —
  // ZERO crop of head/face, ZERO stretch, ZERO filters, exact 0.0000 aspect ratio diff!
  const naturalRatio = presenterImg.naturalWidth / presenterImg.naturalHeight;
  const maxFrameW = 750;
  const maxFrameH = 500;
  let drawW = maxFrameW;
  let drawH = Math.round(drawW / naturalRatio);
  if (drawH > maxFrameH) {
    drawH = maxFrameH;
    drawW = Math.round(drawH * naturalRatio);
  }
  const frameX = Math.round(504 + (750 - drawW) / 2);
  const frameY = Math.round(108 + (500 - drawH) / 2);

  const visibilityAudit = evaluateBannerSafeAreaLayout({
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
    headlineStartY,
    totalHeadlineH,
    headlineRightX: BANNER_SAFE_AREA.headlineX + maxHeadlineWidth,
    sublineY,
    sublineH,
    badgeRightX,
    presenterFrame: { x: frameX, y: frameY, w: drawW, h: drawH },
    naturalRatio,
    headlineFitsOk: headlineFit.fitsOk,
    sublineFitsOk,
    badgeFitsOk: fittedBadge.fitsOk,
    linesUsed: lines.length,
    headlineFontSize: fontSize
  });

  // Outer drop shadow + gold/white border drawn strictly OUTSIDE the photo area
  ctx.save();
  ctx.shadowColor = 'rgba(2, 8, 23, 0.65)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetX = -6;
  ctx.shadowOffsetY = 14;
  drawRoundedRectPath(ctx, frameX - 6, frameY - 6, drawW + 12, drawH + 12, 24);
  const borderGrad = ctx.createLinearGradient(frameX, frameY, frameX + drawW, frameY + drawH);
  borderGrad.addColorStop(0, '#FDE047');
  borderGrad.addColorStop(0.5, '#FFFFFF');
  borderGrad.addColorStop(1, '#EAB308');
  ctx.fillStyle = borderGrad;
  ctx.fill();
  ctx.restore();

  // Clip photo corners cleanly and draw UNTOUCHED original image pixels
  ctx.save();
  ctx.filter = 'none';
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  drawRoundedRectPath(ctx, frameX, frameY, drawW, drawH, 18);
  ctx.clip();
  ctx.drawImage(
    presenterImg,
    0,
    0,
    presenterImg.naturalWidth,
    presenterImg.naturalHeight,
    frameX,
    frameY,
    drawW,
    drawH
  );
  ctx.restore();

  // Balanced top studio bar directly above Hero presenter frame (eliminates top empty gap)
  ctx.save();
  drawRoundedRectPath(ctx, frameX, 32, drawW, 48, 12);
  ctx.fillStyle = 'rgba(7, 21, 53, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = `800 18px ${hindiFont}`;
  ctx.fillStyle = '#FACC15';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('● Scheme 2U · आधिकारिक पोर्टल', frameX + 20, 56);

  ctx.font = `700 17px ${englishFont}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.textAlign = 'right';
  ctx.fillText('बिहार और भारत के ताज़ा अपडेट', frameX + drawW - 20, 56);
  ctx.restore();

  // Balanced bottom info strip directly below Hero presenter frame (eliminates bottom empty gap)
  ctx.save();
  drawRoundedRectPath(ctx, frameX, frameY + drawH + 22, drawW, 52, 12);
  ctx.fillStyle = 'rgba(7, 21, 53, 0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = `700 18px ${hindiFont}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('पात्रता  •  महत्वपूर्ण तिथियाँ  •  आधिकारिक लिंक', frameX + 20, frameY + drawH + 48);

  ctx.font = `800 18px ${englishFont}`;
  ctx.fillStyle = '#FACC15';
  ctx.textAlign = 'right';
  ctx.fillText('@Scheme2U', frameX + drawW - 20, frameY + drawH + 48);
  ctx.restore();

  // Thin bottom gold strip at bottom edge of the entire 1280×720 banner
  ctx.fillStyle = palette.accentGold;
  ctx.fillRect(0, BANNER_HEIGHT - 5, BANNER_WIDTH, 5);

  // Verify strict 1280×720 output & export Blob
  if (canvas.width !== BANNER_WIDTH || canvas.height !== BANNER_HEIGHT) {
    throw new Error(`बैनर डाइमेंशन त्रुटि: अपेक्षित ${BANNER_WIDTH}×${BANNER_HEIGHT}।`);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (!b || b.size === 0) {
          reject(new Error('बैनर इमेज फ़ाइल एक्सपोर्ट करने में त्रुटि हुई।'));
          return;
        }
        resolve(b);
      },
      contentType,
      quality
    );
  });

  if (blob.size > 5 * 1024 * 1024) {
    throw new Error('तैयार बैनर फ़ाइल 5 MB सीमा से अधिक है।');
  }

  const dataUrl = canvas.toDataURL(contentType, quality);
  return {
    blob,
    dataUrl,
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
    contentType,
    extension: contentType === 'image/webp' ? 'webp' : 'jpg',
    sizeBytes: blob.size,
    sourcePhotoUrl: photoUrl,
    sourcePhotoWidth: presenterImg.naturalWidth,
    sourcePhotoHeight: presenterImg.naturalHeight,
    visibilityAudit
  };
}
