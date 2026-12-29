/**
 * Scheme 2U — Pixel-Exact 1280×720 (16:9) Featured Banner Compositor
 *
 * STRICT FACE PRESERVATION:
 * - Loads ONLY the original studio presenter photograph (/images/scheme2u-founder.png, 1200×1440, 5:6).
 * - Composites untouched original pixels with exact 5:6 aspect ratio (500×600 frame) —
 *   ZERO stretching, ZERO cropping of head/face, ZERO AI redraw, ZERO skin smoothing/filters.
 * - Throws an explicit error and halts banner generation if the original photo cannot be loaded.
 */

export const BANNER_WIDTH = 1280;
export const BANNER_HEIGHT = 720;
export const ORIGINAL_PRESENTER_PHOTO_URL = '/images/scheme2u-founder.png';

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
  switch ((category || '').toLowerCase()) {
    case 'jobs':
      return {
        bgStart: '#06132E',
        bgMid: '#0B235B',
        bgEnd: '#153F9E',
        accentGold: '#FACC15',
        badgeBg: '#FACC15',
        badgeText: '#071535',
        glowColor: 'rgba(59, 130, 246, 0.28)',
        defaultBadgeHi: 'सरकारी नौकरी अपडेट',
        motif: 'briefcase'
      };
    case 'schemes':
      return {
        bgStart: '#051636',
        bgMid: '#0C2D6B',
        bgEnd: '#14519A',
        accentGold: '#FACC15',
        badgeBg: '#FACC15',
        badgeText: '#071535',
        glowColor: 'rgba(250, 204, 21, 0.16)',
        defaultBadgeHi: 'सरकारी योजना अपडेट',
        motif: 'landmark'
      };
    case 'scholarships':
      return {
        bgStart: '#071436',
        bgMid: '#12296E',
        bgEnd: '#1D46A8',
        accentGold: '#FACC15',
        badgeBg: '#FACC15',
        badgeText: '#071535',
        glowColor: 'rgba(96, 165, 250, 0.24)',
        defaultBadgeHi: 'छात्रवृत्ति अपडेट',
        motif: 'cap'
      };
    case 'admit-card':
      return {
        bgStart: '#08142F',
        bgMid: '#0F2A61',
        bgEnd: '#1A448F',
        accentGold: '#FCD34D',
        badgeBg: '#FCD34D',
        badgeText: '#071535',
        glowColor: 'rgba(252, 211, 77, 0.18)',
        defaultBadgeHi: 'एडमिट कार्ड जारी',
        motif: 'card'
      };
    case 'results':
      return {
        bgStart: '#061530',
        bgMid: '#0A2C5E',
        bgEnd: '#0F4C81',
        accentGold: '#FACC15',
        badgeBg: '#FACC15',
        badgeText: '#071535',
        glowColor: 'rgba(16, 185, 129, 0.20)',
        defaultBadgeHi: 'रिजल्ट अपडेट',
        motif: 'trophy'
      };
    case 'answer-key':
      return {
        bgStart: '#071533',
        bgMid: '#0D2863',
        bgEnd: '#1740A0',
        accentGold: '#FACC15',
        badgeBg: '#FACC15',
        badgeText: '#071535',
        glowColor: 'rgba(56, 189, 248, 0.22)',
        defaultBadgeHi: 'आंसर की अपडेट',
        motif: 'key'
      };
    case 'admission':
    case 'university':
    case 'education':
      return {
        bgStart: '#061433',
        bgMid: '#0D2966',
        bgEnd: '#1847AA',
        accentGold: '#FACC15',
        badgeBg: '#FACC15',
        badgeText: '#071535',
        glowColor: 'rgba(99, 102, 241, 0.22)',
        defaultBadgeHi: 'शिक्षा व एडमिशन',
        motif: 'book'
      };
    case 'services':
      return {
        bgStart: '#061430',
        bgMid: '#0B2B61',
        bgEnd: '#134E8E',
        accentGold: '#FACC15',
        badgeBg: '#FACC15',
        badgeText: '#071535',
        glowColor: 'rgba(14, 165, 233, 0.24)',
        defaultBadgeHi: 'ऑनलाइन सेवा गाइड',
        motif: 'globe'
      };
    default:
      return {
        bgStart: '#061433',
        bgMid: '#0B235B',
        bgEnd: '#1740A0',
        accentGold: '#FACC15',
        badgeBg: '#FACC15',
        badgeText: '#071535',
        glowColor: 'rgba(59, 130, 246, 0.24)',
        defaultBadgeHi: 'ताज़ा सरकारी अपडेट',
        motif: 'star'
      };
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

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): { lines: string[]; truncated: boolean } {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (words.length === 0) return { lines: ['Scheme 2U अपडेट'], truncated: false };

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

function fitHeadlineFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  fontFamily: string
): { fontSize: number; lines: string[] } {
  const sizes = [58, 54, 50, 46, 42, 38, 34];
  for (const size of sizes) {
    ctx.font = `800 ${size}px ${fontFamily}`;
    const wrapped = wrapTextLines(ctx, text, maxWidth, 3);
    if (!wrapped.truncated) {
      return { fontSize: size, lines: wrapped.lines };
    }
  }
  ctx.font = `800 32px ${fontFamily}`;
  const fallback = wrapTextLines(ctx, text, maxWidth, 4);
  return { fontSize: 32, lines: fallback.lines };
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

  // 2. Subtle ambient glow behind left headline & right presenter frame
  const leftGlow = ctx.createRadialGradient(260, 260, 40, 260, 260, 520);
  leftGlow.addColorStop(0, palette.glowColor);
  leftGlow.addColorStop(1, 'rgba(6, 20, 51, 0)');
  ctx.fillStyle = leftGlow;
  ctx.fillRect(0, 0, BANNER_WIDTH, BANNER_HEIGHT);

  // 3. Subtle editorial dot grid pattern on background
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  for (let gx = 32; gx < 760; gx += 34) {
    for (let gy = 32; gy < BANNER_HEIGHT - 20; gy += 34) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4. Clean diagonal geometric ribbons (Scheme 2U signature accent)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(680, 0);
  ctx.lineTo(1280, 0);
  ctx.lineTo(1280, 720);
  ctx.lineTo(575, 720);
  ctx.closePath();
  ctx.fillStyle = 'rgba(7, 21, 53, 0.36)';
  ctx.fill();

  // Thin crisp gold diagonal accent line separating editorial panel & presenter studio side
  ctx.beginPath();
  ctx.moveTo(705, 0);
  ctx.lineTo(600, 720);
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Corner gold graphic sweep (top-right & bottom-left subtle balance)
  ctx.beginPath();
  ctx.moveTo(1110, 0);
  ctx.lineTo(1280, 0);
  ctx.lineTo(1280, 128);
  ctx.closePath();
  ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, 620);
  ctx.lineTo(180, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fillStyle = 'rgba(250, 204, 21, 0.18)';
  ctx.fill();
  ctx.restore();

  // 5. Subtle topic-relevant vector motif behind text
  drawTopicMotif(ctx, palette.motif, 540, 470);

  // 6. Top gold accent strip
  ctx.fillStyle = palette.accentGold;
  ctx.fillRect(0, 0, BANNER_WIDTH, 7);

  // 7. Brand Lockup (Top Left): SCHEME 2U
  ctx.save();
  ctx.font = `800 32px ${englishFont}`;
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('SCHEME', 56, 46);
  const schemeWidth = ctx.measureText('SCHEME ').width;
  ctx.fillStyle = palette.accentGold;
  ctx.fillText('2U', 56 + schemeWidth, 46);

  // Thin separator + Category Label
  const twoUWidth = ctx.measureText('2U').width;
  const dividerX = 56 + schemeWidth + twoUWidth + 20;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(dividerX, 52, 2, 26);

  const badgeText = (input.badgeHi || palette.defaultBadgeHi).trim().slice(0, 28);
  ctx.font = `700 22px ${hindiFont}`;
  const badgeW = Math.min(340, ctx.measureText(badgeText).width + 32);
  drawRoundedRectPath(ctx, dividerX + 18, 44, badgeW, 40, 8);
  ctx.fillStyle = palette.badgeBg;
  ctx.fill();

  ctx.fillStyle = palette.badgeText;
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, dividerX + 34, 65, badgeW - 24);
  ctx.restore();

  // 8. Main Hindi Headline (Large, Bold, Readable, Gold Left Bar)
  const headlineClean = (input.headlineHi || 'सरकारी योजना व नौकरी अपडेट').replace(/\s+/g, ' ').trim();
  const maxHeadlineWidth = 602;
  const { fontSize, lines } = fitHeadlineFontSize(ctx, headlineClean, maxHeadlineWidth, hindiFont);
  const lineHeight = Math.round(fontSize * 1.34);
  const totalHeadlineH = lines.length * lineHeight;

  // Center headline cleanly in the vertical editorial zone (y: 130..530)
  const headlineStartY = Math.max(150, Math.round(325 - totalHeadlineH / 2));

  // Crisp gold accent bar beside the headline
  drawRoundedRectPath(ctx, 56, headlineStartY + 8, 8, Math.max(70, totalHeadlineH - 16), 4);
  ctx.fillStyle = palette.accentGold;
  ctx.fill();

  ctx.save();
  ctx.font = `800 ${fontSize}px ${hindiFont}`;
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(2, 8, 23, 0.55)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;

  lines.forEach((line, idx) => {
    // Give the final line subtle warm gold tone only when there are 2+ lines for clear editorial hierarchy
    ctx.fillStyle = idx === lines.length - 1 && lines.length >= 2 ? '#FEF08A' : '#FFFFFF';
    ctx.fillText(line, 82, headlineStartY + idx * lineHeight, maxHeadlineWidth);
  });
  ctx.restore();

  // 9. Supporting Subline & Trust Strip
  const sublineY = headlineStartY + totalHeadlineH + 28;
  const sublineText = (input.sublineHi || 'पात्रता • महत्वपूर्ण तिथियाँ • आवेदन प्रक्रिया')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 68);

  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  drawRoundedRectPath(ctx, 82, sublineY, Math.min(585, maxHeadlineWidth - 10), 50, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = `700 23px ${hindiFont}`;
  ctx.fillStyle = '#E0F2FE';
  ctx.textBaseline = 'middle';
  ctx.fillText(sublineText, 102, sublineY + 26, maxHeadlineWidth - 52);
  ctx.restore();

  // 10. Clean bottom footer strip (left editorial panel)
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.fillRect(56, 622, 608, 1.5);

  ctx.font = `700 20px ${hindiFont}`;
  ctx.fillStyle = '#FACC15';
  ctx.textBaseline = 'top';
  ctx.fillText('आधिकारिक स्रोत आधारित जानकारी', 56, 642);

  ctx.font = `600 18px ${englishFont}`;
  ctx.fillStyle = 'rgba(219, 234, 254, 0.85)';
  ctx.fillText('Bihar First · All India Second', 56, 672);
  ctx.restore();

  // 11. RIGHT SIDE: STRICT PIXEL-EXACT PRESENTER PHOTO COMPOSITING
  // Exact 5:6 portrait frame (500×600) matches original 1200×1440 (5:6) ratio to the pixel!
  // NO crop of head/face, NO stretch, NO filters, NO AI face regeneration!
  const naturalRatio = presenterImg.naturalWidth / presenterImg.naturalHeight;
  const maxFrameW = 500;
  const maxFrameH = 600;
  let drawW = maxFrameW;
  let drawH = Math.round(drawW / naturalRatio);
  if (drawH > maxFrameH) {
    drawH = maxFrameH;
    drawW = Math.round(drawH * naturalRatio);
  }
  const frameX = Math.round(736 + (500 - drawW) / 2);
  const frameY = Math.round(60 + (600 - drawH) / 2);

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
    sourcePhotoHeight: presenterImg.naturalHeight
  };
}
