import { createSeededRng } from './seededRandom';

/**
 * Standing studio rules for per-project variation while keeping permanent templates intact.
 *
 * - Permanent template default seeds (40821, 19283, 90451, 73109) ALWAYS use the exact
 *   canonical arrangement of their template.
 * - Newly created projects (different seeds) keep the template's fixed animation style,
 *   camera, and tray, while varying the build order, direction, starting corner, and solve
 *   move count (8–11 random moves) deterministically from the project seed.
 */
export const TEMPLATE_DEFAULT_SEEDS = {
  everest: 40821,
  swiss: 19283,
  prism: 73109,
  neon: 90451,
} as const;

/**
 * Standing rules for bespoke social copy attached to every created project (never templates):
 * - Tone: casual, natural, YouTube/TikTok-friendly — NEVER mention cube counts (e.g. "25 cubes")
 *   or solve move counts (e.g. "10 moves", "9-move solve"). Still okay to mention the center cube naturally.
 * - Emojis: allowed (optional, never forced) in captions, titles, and descriptions whenever they fit the mood.
 * - 3 randomized angles per set (both TikTok captions & YouTube titles/descriptions):
 *   1) "Making a <subject> Rubik's cube mosaic..."
 *   2) "Satisfying ASMR <subject> Rubik's cube..."
 *   3) A natural hook/description tailored to the video itself.
 * - TikTok captions: 3 distinct options, EXACTLY 5 lowercase hashtags each always including `#cubecanvas`.
 * - YouTube titles: 3 distinct Shorts-length options, EXACTLY 1 hashtag each (Title 1 always `#shorts`).
 * - YouTube descriptions: 3 options paired 1↔1 with titles (copied separately), EXACTLY 5 lowercase hashtags each.
 */
export const SOCIAL_COPY_RULES = {
  tiktokCaptionCount: 3,
  tiktokHashtagsPerCaption: 5,
  tiktokRequiredHashtag: '#cubecanvas',
  youtubeTitleCount: 3,
  youtubeHashtagsPerTitle: 1,
  youtubeTitleOneRequiredHashtag: '#shorts',
  youtubeDescriptionCount: 3,
  youtubeHashtagsPerDescription: 5,
  lowercaseHashtagsOnly: true,
  pairedTitleDescriptions: true,
  noCubeCounts: true,
  noMoveCounts: true,
  casualToneOnly: true,
  emojisAllowed: true,
  copyAngles: ['making-mosaic', 'satisfying-asmr', 'natural-hook'] as const,
} as const;

export const CANONICAL_OUTER_RING: Array<[number, number]> = [
  [4, 0], [0, 4], [0, 0], [4, 4],
  [0, 2], [4, 2], [2, 0], [2, 4],
  [0, 1], [0, 3], [4, 1], [4, 3],
  [1, 0], [3, 0], [1, 4], [3, 4],
];

const OUTER_RING_CW: Array<[number, number]> = [
  [0, 0], [0, 1], [0, 2], [0, 3], [0, 4],
  [1, 4], [2, 4], [3, 4], [4, 4],
  [4, 3], [4, 2], [4, 1], [4, 0],
  [3, 0], [2, 0], [1, 0],
];

export const CANONICAL_INNER_RING: Array<[number, number]> = [
  [1, 1], [1, 2], [1, 3],
  [2, 3], [3, 3], [3, 2],
  [3, 1], [2, 1],
];

export const CANONICAL_NEON_SPIRAL: Array<[number, number]> = [
  [4, 0], [4, 1], [4, 2], [4, 3], [4, 4],
  [3, 4], [2, 4], [1, 4], [0, 4],
  [0, 3], [0, 2], [0, 1], [0, 0],
  [1, 0], [2, 0], [3, 0],
  [3, 1], [3, 2], [3, 3], [2, 3],
  [1, 3], [1, 2], [1, 1], [2, 1],
];

export const CANONICAL_PRISM_DROP: Array<[number, number]> = (() => {
  const list: Array<[number, number]> = [];
  for (let col = 0; col < 5; col++) {
    for (let row = 4; row >= 0; row--) {
      list.push([row, col]);
    }
  }
  return list;
})();

function rotateList<T>(arr: T[], shift: number): T[] {
  const n = arr.length;
  const k = ((shift % n) + n) % n;
  return [...arr.slice(k), ...arr.slice(0, k)];
}

export function getOuterRingOrder(seed: number, defaultSeed: number): Array<[number, number]> {
  if (seed === defaultSeed) return CANONICAL_OUTER_RING;
  const rng = createSeededRng(seed + 101);
  const mode = Math.floor(rng() * 3);
  if (mode === 0) {
    // Shuffled corners-first variant preserving Everest/Swiss rhythm with new corner/edge order
    const corners = rotateList(CANONICAL_OUTER_RING.slice(0, 4), Math.floor(rng() * 4));
    const mids = rotateList(CANONICAL_OUTER_RING.slice(4, 8), Math.floor(rng() * 4));
    const rest = rotateList(CANONICAL_OUTER_RING.slice(8), Math.floor(rng() * 8));
    return [...corners, ...mids, ...rest];
  }
  const ring = mode === 1 ? OUTER_RING_CW : [...OUTER_RING_CW].reverse();
  const cornerStart = Math.floor(rng() * 4) * 4;
  return rotateList(ring, cornerStart);
}

export function getInnerRingOrder(seed: number, defaultSeed: number): Array<[number, number]> {
  if (seed === defaultSeed) return CANONICAL_INNER_RING;
  const rng = createSeededRng(seed + 211);
  const base = rng() < 0.5 ? CANONICAL_INNER_RING : [...CANONICAL_INNER_RING].reverse();
  return rotateList(base, Math.floor(rng() * base.length));
}

/**
 * Generates Neon's 24-cube spiral order. Projects can vary CW vs CCW, starting corner,
 * or split outer-CW / inner-CCW (and vice versa) while staying unmistakably Neon.
 */
export function getNeonSpiralOrder(seed: number, defaultSeed: number): Array<[number, number]> {
  if (seed === defaultSeed) return CANONICAL_NEON_SPIRAL;
  const rng = createSeededRng(seed + 307);
  const outerBase = rng() < 0.5 ? OUTER_RING_CW : [...OUTER_RING_CW].reverse();
  const innerBase = rng() < 0.5 ? CANONICAL_INNER_RING : [...CANONICAL_INNER_RING].reverse();
  const outerShift = Math.floor(rng() * 4) * 4;
  const innerShift = Math.floor(rng() * 4) * 2;
  return [...rotateList(outerBase, outerShift), ...rotateList(innerBase, innerShift)];
}

/**
 * Generates Prism's 25-cube sky-drop order across L→R, R→L, front→back, back→front, or snake order.
 */
export function getPrismDropOrder(seed: number, defaultSeed: number): Array<[number, number]> {
  if (seed === defaultSeed) return CANONICAL_PRISM_DROP;
  const rng = createSeededRng(seed + 409);
  const variant = Math.floor(rng() * 5);
  const list: Array<[number, number]> = [];
  if (variant === 0) {
    // Left → Right, top → bottom
    for (let col = 0; col < 5; col++) {
      for (let row = 0; row < 5; row++) list.push([row, col]);
    }
    return list;
  }
  if (variant === 1) {
    // Right → Left, bottom → top
    for (let col = 4; col >= 0; col--) {
      for (let row = 4; row >= 0; row--) list.push([row, col]);
    }
    return list;
  }
  if (variant === 2) {
    // Back → Front row by row
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 5; col++) list.push([row, col]);
    }
    return list;
  }
  if (variant === 3) {
    // Front → Back row by row
    for (let row = 4; row >= 0; row--) {
      for (let col = 4; col >= 0; col--) list.push([row, col]);
    }
    return list;
  }
  // Alternating snake columns
  for (let col = 0; col < 5; col++) {
    if (col % 2 === 0) {
      for (let row = 4; row >= 0; row--) list.push([row, col]);
    } else {
      for (let row = 0; row < 5; row++) list.push([row, col]);
    }
  }
  return list;
}

export function getProjectMoveCount(seed: number, defaultSeed: number, defaultCount: number): number {
  return seed === defaultSeed ? defaultCount : 8 + (Math.abs(seed) % 4);
}
