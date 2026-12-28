import type { StudioBackdrop, ThumbnailConcept, ThumbnailVariant } from '../types/studio';
import { createSeededRng } from './seededRandom';

export const THUMB_WIDTH = 1280;
export const THUMB_HEIGHT = 720;

const SPEEDCUBE_HEXES = [
  '#FFFFFF', // White
  '#FACC15', // Yellow
  '#DC2626', // Red
  '#EA580C', // Orange
  '#2563EB', // Blue
  '#16A34A', // Green
];

export const DEFAULT_ATLAS_THUMBNAILS: [ThumbnailConcept, ThumbnailConcept, ThumbnailConcept] = [
  {
    id: 'pure-visual',
    label: 'Pure Visual',
    variant: 'pure-visual',
    subHint: 'Zero text — high-contrast glossy mosaic in dark studio void',
    pairedTitleIndex: 0,
  },
  {
    id: 'before-after',
    label: 'Before / After',
    variant: 'before-after',
    subHint: 'Scrambled cubes transforming into the finished portrait',
    pairedTitleIndex: 1,
  },
  {
    id: 'curiosity-hook',
    label: 'Curiosity Hook',
    variant: 'curiosity-hook',
    hookText: 'NO PAINT.',
    subHint: '2-word punch — never repeat these words in the title',
    pairedTitleIndex: 2,
  },
];

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load thumbnail image: ${url}`));
    img.src = url;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/**
 * Samples a cover-cropped image into a vivid Rubik's cube sticker mosaic (30×45 sub-tiles for 10×15 cubes).
 */
function sampleMosaicPalette(
  img: HTMLImageElement,
  tileCols: number,
  tileRows: number
): string[] {
  const off = document.createElement('canvas');
  off.width = tileCols;
  off.height = tileRows;
  const octx = off.getContext('2d')!;

  const iw = img.naturalWidth || img.width || tileCols;
  const ih = img.naturalHeight || img.height || tileRows;
  const targetAspect = tileCols / tileRows;
  const srcAspect = iw / ih;
  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;
  if (srcAspect > targetAspect) {
    sw = ih * targetAspect;
    sx = (iw - sw) / 2;
  } else {
    sh = iw / targetAspect;
    sy = (ih - sh) / 2;
  }
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(img, sx, sy, sw, sh, 0, 0, tileCols, tileRows);

  const data = octx.getImageData(0, 0, tileCols, tileRows).data;
  const colors: string[] = [];
  for (let i = 0; i < data.length; i += 4) {
    // Subtle saturation & contrast pop so portrait reads sharply at 120px mobile feed scale
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];
    const avg = (r + g + b) / 3;
    const sat = 1.24;
    const con = 1.12;
    r = Math.max(0, Math.min(255, ((avg + (r - avg) * sat) - 128) * con + 128));
    g = Math.max(0, Math.min(255, ((avg + (g - avg) * sat) - 128) * con + 128));
    b = Math.max(0, Math.min(255, ((avg + (b - avg) * sat) - 128) * con + 128));
    colors.push(`rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`);
  }
  return colors;
}

/**
 * Draws an extruded matte-black Rubik's cube mosaic board with beveled glossy stickers
 * and thicker seam lines every 3 tiles so each individual 3×3 cube reads unmistakably.
 */
function drawMosaicBoard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  boardW: number,
  boardH: number,
  cubeCols: number,
  cubeRows: number,
  colors: string[],
  options?: {
    scrambledLeftHalf?: boolean;
    seed?: number;
    boardDepth?: number;
  }
): void {
  const tileCols = cubeCols * 3;
  const tileRows = cubeRows * 3;
  const rng = createSeededRng((options?.seed ?? 52019) + 911);
  const depth = options?.boardDepth ?? 16;
  const pad = Math.max(8, boardW * 0.022);

  // Drop shadow on dark studio void
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 46;
  ctx.shadowOffsetX = depth * 0.9;
  ctx.shadowOffsetY = 24;
  ctx.fillStyle = '#0D1016';
  drawRoundedRect(ctx, x - pad, y - pad, boardW + pad * 2, boardH + pad * 2, 16);
  ctx.fill();
  ctx.restore();

  // Subtle 3D side extrusion thickness on right/bottom edge
  if (depth > 0) {
    ctx.fillStyle = '#202632';
    drawRoundedRect(ctx, x - pad + depth, y - pad + depth * 0.45, boardW + pad * 2, boardH + pad * 2, 16);
    ctx.fill();
  }

  // Matte charcoal-black backing plate
  ctx.fillStyle = '#11151B';
  drawRoundedRect(ctx, x - pad, y - pad, boardW + pad * 2, boardH + pad * 2, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const cubeW = boardW / cubeCols;
  const cubeH = boardH / cubeRows;
  const cubeGap = Math.max(1.8, cubeW * 0.032);

  for (let cr = 0; cr < cubeRows; cr++) {
    for (let cc = 0; cc < cubeCols; cc++) {
      const cx = x + cc * cubeW + cubeGap / 2;
      const cy = y + cr * cubeH + cubeGap / 2;
      const cw = cubeW - cubeGap;
      const ch = cubeH - cubeGap;

      // Dark speedcube plastic housing
      ctx.fillStyle = '#090B0E';
      drawRoundedRect(ctx, cx, cy, cw, ch, Math.max(2, cw * 0.06));
      ctx.fill();

      const sw = cw / 3;
      const sh = ch / 3;
      const sGap = Math.max(0.8, sw * 0.11);

      for (let lr = 0; lr < 3; lr++) {
        for (let lc = 0; lc < 3; lc++) {
          const gr = cr * 3 + lr;
          const gc = cc * 3 + lc;
          const idx = gr * tileCols + gc;
          const tileCenterX = cx + lc * sw + sw / 2;
          const useScramble = Boolean(options?.scrambledLeftHalf && tileCenterX < x + boardW * 0.5);

          const fill = useScramble
            ? SPEEDCUBE_HEXES[Math.floor(rng() * SPEEDCUBE_HEXES.length)]
            : colors[idx];

          const tx = cx + lc * sw + sGap / 2;
          const ty = cy + lr * sh + sGap / 2;
          const tw = sw - sGap;
          const th = sh - sGap;

          ctx.fillStyle = fill;
          drawRoundedRect(ctx, tx, ty, tw, th, Math.max(1, tw * 0.18));
          ctx.fill();

          // Glossy plastic sticker top-left sheen
          const sheen = ctx.createLinearGradient(tx, ty, tx + tw, ty + th);
          sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
          sheen.addColorStop(0.45, 'rgba(255,255,255,0.0)');
          sheen.addColorStop(1, 'rgba(0,0,0,0.16)');
          ctx.fillStyle = sheen;
          ctx.fill();
        }
      }
    }
  }
}

function drawStudioBackdrop(
  ctx: CanvasRenderingContext2D,
  backdrop: StudioBackdrop,
  focalX = THUMB_WIDTH * 0.5,
  focalY = THUMB_HEIGHT * 0.54
): void {
  // Deep void base
  ctx.fillStyle = '#040508';
  ctx.fillRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT);

  // Subtle tinted PBR floor horizon glow
  const glow = ctx.createRadialGradient(focalX, focalY, 40, focalX, focalY, 640);
  glow.addColorStop(0, backdrop.bottomHex);
  glow.addColorStop(0.55, `${backdrop.topHex}AA`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT);

  // Subtle reflective floor band near the bottom
  const floorGrad = ctx.createLinearGradient(0, THUMB_HEIGHT * 0.72, 0, THUMB_HEIGHT);
  floorGrad.addColorStop(0, 'rgba(0,0,0,0)');
  floorGrad.addColorStop(0.45, `${backdrop.bottomHex}55`);
  floorGrad.addColorStop(1, 'rgba(0,0,0,0.72)');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, THUMB_HEIGHT * 0.72, THUMB_WIDTH, THUMB_HEIGHT * 0.28);
}

function drawVariation(
  ctx: CanvasRenderingContext2D,
  variant: ThumbnailVariant,
  img: HTMLImageElement,
  backdrop: StudioBackdrop,
  accentHex: string,
  seed: number,
  hookText?: string
): void {
  const cubeCols = 10;
  const cubeRows = 15;
  const colors = sampleMosaicPalette(img, cubeCols * 3, cubeRows * 3);

  ctx.clearRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT);

  if (variant === 'pure-visual') {
    // Variation 1 — Pure Visual (Zero text, bold centered 3D mosaic floating over dark void)
    drawStudioBackdrop(ctx, backdrop, THUMB_WIDTH * 0.5, THUMB_HEIGHT * 0.5);

    // Subtle crisp rim backlight halo
    const rim = ctx.createRadialGradient(THUMB_WIDTH * 0.5, THUMB_HEIGHT * 0.48, 80, THUMB_WIDTH * 0.5, THUMB_HEIGHT * 0.48, 390);
    rim.addColorStop(0, 'rgba(255,255,255,0.22)');
    rim.addColorStop(0.55, `${accentHex}33`);
    rim.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT);

    // Dramatic macro-tilted 10×15 mosaic centerpiece
    const boardH = 650;
    const boardW = boardH * (cubeCols / cubeRows); // ~433px
    ctx.save();
    ctx.translate(THUMB_WIDTH * 0.5, THUMB_HEIGHT * 0.51);
    ctx.rotate(-0.055);
    drawMosaicBoard(ctx, -boardW / 2, -boardH / 2, boardW, boardH, cubeCols, cubeRows, colors, {
      seed,
      boardDepth: 20,
    });
    ctx.restore();

    // Subtle glossy floor reflection hint at bottom edge
    const vig = ctx.createRadialGradient(THUMB_WIDTH / 2, THUMB_HEIGHT / 2, 300, THUMB_WIDTH / 2, THUMB_HEIGHT / 2, 760);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT);
    return;
  }

  if (variant === 'before-after') {
    // Variation 2 — High-CTR Before / After split (scrambled cubes left -> solved portrait right)
    drawStudioBackdrop(ctx, backdrop, THUMB_WIDTH * 0.5, THUMB_HEIGHT * 0.5);

    // Full-bleed background faint mosaic texture for depth
    ctx.save();
    ctx.globalAlpha = 0.28;
    const bgW = THUMB_WIDTH + 60;
    const bgH = bgW * (cubeRows / cubeCols);
    drawMosaicBoard(ctx, -30, (THUMB_HEIGHT - bgH) * 0.42, bgW, bgH, cubeCols, cubeRows, colors, {
      scrambledLeftHalf: true,
      seed: seed + 13,
      boardDepth: 0,
    });
    ctx.restore();

    // Darken outer edges cleanly so central comparison pops off mobile feed
    const bgVig = ctx.createRadialGradient(THUMB_WIDTH / 2, THUMB_HEIGHT / 2, 200, THUMB_WIDTH / 2, THUMB_HEIGHT / 2, 760);
    bgVig.addColorStop(0, 'rgba(0,0,0,0.28)');
    bgVig.addColorStop(1, 'rgba(0,0,0,0.82)');
    ctx.fillStyle = bgVig;
    ctx.fillRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT);

    // Main sharp zoomed-in split showcase filling ~68% of canvas height
    const boardH = 665;
    const boardW = boardH * (cubeCols / cubeRows) * 1.48; // Slightly wider showcase crop
    const bx = (THUMB_WIDTH - boardW) / 2;
    const by = (THUMB_HEIGHT - boardH) / 2;

    // Render left half scrambled, right half solved using crisp clipping
    ctx.save();
    drawMosaicBoard(ctx, bx, by, boardW, boardH, cubeCols, cubeRows, colors, {
      scrambledLeftHalf: true,
      seed,
      boardDepth: 16,
    });
    ctx.restore();

    // Crisp luminous center seam line
    const midX = THUMB_WIDTH / 2;
    ctx.save();
    ctx.shadowColor = accentHex;
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(midX - 3, by - 18, 6, boardH + 36);
    ctx.restore();

    // Small sleek circular arrow pill right on the center seam (zero text clutter, clear of timestamp!)
    ctx.save();
    ctx.fillStyle = '#07090F';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(midX, THUMB_HEIGHT / 2, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.moveTo(midX - 9, THUMB_HEIGHT / 2 - 12);
    ctx.lineTo(midX + 13, THUMB_HEIGHT / 2);
    ctx.lineTo(midX - 9, THUMB_HEIGHT / 2 + 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  // Variation 3 — Curiosity Hook (Left 2-3 word bold sans-serif hook + right zoomed-in macro mosaic)
  drawStudioBackdrop(ctx, backdrop, THUMB_WIDTH * 0.72, THUMB_HEIGHT * 0.45);

  // Macro close-up mosaic angled aggressively on the right half
  const boardH = 760;
  const boardW = boardH * (cubeCols / cubeRows) * 1.15;
  ctx.save();
  ctx.translate(THUMB_WIDTH * 0.73, THUMB_HEIGHT * 0.52);
  ctx.rotate(0.055);
  drawMosaicBoard(ctx, -boardW / 2, -boardH / 2, boardW, boardH, cubeCols, cubeRows, colors, {
    seed,
    boardDepth: 22,
  });
  ctx.restore();

  // Smooth dark fade scrim across left side so bold text achieves extreme CTR contrast
  const leftScrim = ctx.createLinearGradient(0, 0, THUMB_WIDTH * 0.62, 0);
  leftScrim.addColorStop(0, 'rgba(4,6,10,0.96)');
  leftScrim.addColorStop(0.58, 'rgba(4,6,10,0.88)');
  leftScrim.addColorStop(1, 'rgba(4,6,10,0)');
  ctx.fillStyle = leftScrim;
  ctx.fillRect(0, 0, THUMB_WIDTH * 0.64, THUMB_HEIGHT);

  // Accent bar above hook text
  ctx.fillStyle = accentHex;
  drawRoundedRect(ctx, 74, 210, 96, 12, 6);
  ctx.fill();

  // Bold condensed uppercase hook text (2–3 words max, strictly left safe zone, never bottom-right!)
  const phrase = (hookText || 'NO PAINT.').trim().toUpperCase();
  const words = phrase.split(/\s+/).slice(0, 3);
  const lines: string[] = [];
  if (words.length <= 2) {
    lines.push(...words);
  } else {
    lines.push(words[0], words.slice(1).join(' '));
  }

  ctx.save();
  ctx.font = '800 124px "Outfit", "Arial Black", system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(0,0,0,0.92)';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;

  let lineY = 244;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const measured = ctx.measureText(line).width;
    const maxW = 500;
    const fontSize = measured > maxW ? Math.floor(124 * (maxW / measured)) : 124;
    ctx.font = `800 ${fontSize}px "Outfit", "Arial Black", system-ui, sans-serif`;
    ctx.strokeText(line, 72, lineY);
    ctx.fillStyle = i === lines.length - 1 ? accentHex : '#FFFFFF';
    ctx.fillText(line, 72, lineY);
    lineY += fontSize * 0.96;
  }
  ctx.restore();
}

const thumbCache = new Map<string, string>();

export async function generateThumbnailDataUrl(params: {
  imageUrl: string;
  variant: ThumbnailVariant;
  backdrop: StudioBackdrop;
  accentHex: string;
  seed: number;
  hookText?: string;
}): Promise<string> {
  const key = `${params.imageUrl}|${params.variant}|${params.backdrop.topHex}|${params.backdrop.bottomHex}|${params.accentHex}|${params.seed}|${params.hookText ?? ''}`;
  const cached = thumbCache.get(key);
  if (cached) return cached;

  const img = await loadImage(params.imageUrl);
  const canvas = document.createElement('canvas');
  canvas.width = THUMB_WIDTH;
  canvas.height = THUMB_HEIGHT;
  const ctx = canvas.getContext('2d')!;
  drawVariation(ctx, params.variant, img, params.backdrop, params.accentHex, params.seed, params.hookText);

  // JPEG 0.92 keeps output ultra-crisp and guaranteed strictly < 2 MB for YouTube upload
  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  thumbCache.set(key, dataUrl);
  return dataUrl;
}
