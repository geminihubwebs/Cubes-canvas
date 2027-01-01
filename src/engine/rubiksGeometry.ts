import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import type { StudioBackdrop } from '../types/studio';
import { createSeededRng } from './seededRandom';

/** Shared physical dimensions matching the 4 reference MP4 videos */
export const GRID_SIZE = 5; // 5x5 cubes = 25 cubes
export const CUBIE_PER_AXIS = 3; // 3x3x3 cubies per cube
export const TOTAL_TILES = GRID_SIZE * CUBIE_PER_AXIS; // 15x15 top stickers = 225

export const CUBIE_SIZE = 0.318;
export const CUBIE_GAP = 0.014;
export const CUBIE_SPACING = CUBIE_SIZE + CUBIE_GAP; // 0.332
export const CUBE_SIZE = CUBIE_SPACING * 2 + CUBIE_SIZE; // 0.982
export const CUBE_GAP = 0.0012; // Hairline sub-mm clearance so 5×5 cubes sit flush without interpenetration
export const CUBE_STEP = CUBE_SIZE + CUBE_GAP; // 0.9832
export const MOSAIC_SPAN = GRID_SIZE * CUBE_SIZE + (GRID_SIZE - 1) * CUBE_GAP; // ~4.915

export const TRAY_INNER_CLEARANCE = 0.0012; // Tray inner walls hug outer cubes tightly with zero peeking gap
export const TRAY_INNER_SPAN = MOSAIC_SPAN + TRAY_INNER_CLEARANCE * 2;
export const TRAY_WALL_THICKNESS = 0.09;
export const TRAY_OUTER_SPAN = TRAY_INNER_SPAN + TRAY_WALL_THICKNESS * 2;
export const TRAY_FLOOR_THICKNESS = 0.08;
export const TRAY_WALL_HEIGHT = TRAY_FLOOR_THICKNESS + CUBE_SIZE + 0.02; // Sits flush just above resting cube top tiles
export const TRAY_INNER_RADIUS = 0.04;
export const TRAY_OUTER_RADIUS = TRAY_INNER_RADIUS + TRAY_WALL_THICKNESS;

/** Classic vibrant speedcube palette on the 5 non-image sides */
export const SPEEDCUBE_COLORS = {
  red: '#E03018',    // Front (+Z)
  orange: '#F26A1B', // Back (-Z)
  yellow: '#F5D90A', // Bottom (-Y)
  green: '#1CA64C',  // Right (+X)
  blue: '#1870D8',   // Left (-X)
  white: '#F2F4F6',  // Accent / top fallback
  plastic: '#101214', // Matte dark-black plastic cubie body
  tray: '#0D1014',    // Full-black tray box with subtle satin gloss
} as const;

export function getCubeSlotPosition(row: number, col: number): THREE.Vector3 {
  const x = (col - (GRID_SIZE - 1) / 2) * CUBE_STEP;
  const z = (row - (GRID_SIZE - 1) / 2) * CUBE_STEP;
  return new THREE.Vector3(x, 0, z);
}

/** Creates a sleek sticker tile with rounded corners and smooth specular bevels */
export function createStickerGeometry(
  size = CUBIE_SIZE * 0.875,
  radius = 0.044,
  thickness = 0.0055,
  bevelOptions?: {
    depth?: number;
    bevelSegments?: number;
    bevelSize?: number;
    bevelThickness?: number;
    curveSegments?: number;
  }
): THREE.BufferGeometry {
  const half = size / 2;
  const r = Math.min(radius, half * 0.48);
  const shape = new THREE.Shape();

  shape.moveTo(-half + r, -half);
  shape.lineTo(half - r, -half);
  shape.quadraticCurveTo(half, -half, half, -half + r);
  shape.lineTo(half, half - r);
  shape.quadraticCurveTo(half, half, half - r, half);
  shape.lineTo(-half + r, half);
  shape.quadraticCurveTo(-half, half, -half, half - r);
  shape.lineTo(-half, -half + r);
  shape.quadraticCurveTo(-half, -half, -half + r, -half);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: bevelOptions?.depth ?? thickness * 0.35,
    bevelEnabled: true,
    bevelSegments: bevelOptions?.bevelSegments ?? 2,
    steps: 1,
    bevelSize: bevelOptions?.bevelSize ?? 0.0055,
    bevelThickness: bevelOptions?.bevelThickness ?? 0.0024,
    curveSegments: bevelOptions?.curveSegments ?? 6,
  });

  // Orient so sticker lies flat on XZ with front bevel facing +Y
  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();

  // Normalize UVs across [0..1] on top plane so sliced image tiles map cleanly!
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const box = geo.boundingBox!;
  const spanX = box.max.x - box.min.x || 1;
  const spanZ = box.max.z - box.min.z || 1;

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const pz = pos.getZ(i);
    const u = (px - box.min.x) / spanX;
    // Invert V so top of image (-Z) maps to v=1
    const v = 1 - (pz - box.min.z) / spanZ;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Subtle highlight-safe pre-calibration applied ONLY when copying pixels onto the
 * flat top cube sticker tiles. Deepens and preserves bright pastel colors (e.g., airy
 * blue skies, pale mint/lemon-green backdrops) so studio lighting + ACES Filmic tone
 * mapping don't wash them out toward white, while leaving pure whites and deep darks
 * virtually unchanged.
 */
function applyHighlightSafeTileCalibration(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const imgData = ctx.getImageData(0, 0, width, height);
  const d = imgData.data;

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255;
    const g = d[i + 1] / 255;
    const b = d[i + 2] / 255;

    const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
    const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
    const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

    // Gate strictly to bright chromatic pixels so neutral whites & rich darks stay untouched
    const brightWeight = smoothstep(0.32, 0.92, lum) * smoothstep(0.03, 0.20, sat);
    if (brightWeight <= 0.001) continue;

    // Gently lower luminance ceiling & boost chroma only on low/medium-saturation pastels
    const pastelBoostMask = 1 - smoothstep(0.45, 0.85, sat);
    const targetLum = lum * (1 - 0.19 * brightWeight);
    const satBoost = 1 + 0.36 * brightWeight * pastelBoostMask;

    const nr = targetLum + (r - lum) * satBoost;
    const ng = targetLum + (g - lum) * satBoost;
    const nb = targetLum + (b - lum) * satBoost;

    d[i] = Math.round(Math.max(0, Math.min(1, nr)) * 255);
    d[i + 1] = Math.round(Math.max(0, Math.min(1, ng)) * 255);
    d[i + 2] = Math.round(Math.max(0, Math.min(1, nb)) * 255);
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Slices a source image into a crisp 15x15 grid of high-res CanvasTextures or returns a single texture
 * plus per-tile UV transform helper (for instant GPU batching and crispness).
 */
export function createTopStickerTexture(
  sourceImage: HTMLImageElement,
  tileRow: number,
  tileCol: number,
  maxAnisotropy: number,
  baseCanvas: HTMLCanvasElement,
  tilePx = 128
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = tilePx;
  canvas.height = tilePx;
  const ctx = canvas.getContext('2d')!;

  const srcSize = baseCanvas.width / TOTAL_TILES;
  const sx = tileCol * srcSize;
  const sy = tileRow * srcSize;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(baseCanvas, sx, sy, srcSize, srcSize, 0, 0, tilePx, tilePx);
  applyHighlightSafeTileCalibration(ctx, tilePx, tilePx);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, maxAnisotropy);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

export function drawCoverSquareCanvas(img: HTMLImageElement, size = 960): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const iw = img.naturalWidth || img.width || size;
  const ih = img.naturalHeight || img.height || size;
  const side = Math.min(iw, ih);
  const sx = (iw - side) / 2;
  const sy = (ih - side) / 2;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  return canvas;
}

export function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}

export interface SharedCubeResources {
  cubieGeo: THREE.BufferGeometry;
  stickerGeo: THREE.BufferGeometry;
  topStickerGeo: THREE.BufferGeometry;
  plasticMat: THREE.MeshPhysicalMaterial;
  sideMats: {
    red: THREE.MeshPhysicalMaterial;
    orange: THREE.MeshPhysicalMaterial;
    yellow: THREE.MeshPhysicalMaterial;
    green: THREE.MeshPhysicalMaterial;
    blue: THREE.MeshPhysicalMaterial;
    white: THREE.MeshPhysicalMaterial;
  };
  dispose: () => void;
}

const SIDE_COLOR_KEYS: Array<keyof SharedCubeResources['sideMats']> = [
  'red',
  'white',
  'yellow',
  'blue',
  'green',
];

export function createSharedCubeResources(): SharedCubeResources {
  const cubieGeo = new RoundedBoxGeometry(CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE, 3, 0.028);
  // Sleek low-profile beveled side stickers (protrude ~0.0005 past plastic face so flush cubes never clip!)
  const stickerGeo = createStickerGeometry(CUBIE_SIZE * 0.855, 0.04, 0.0008, {
    depth: 0.0003,
    bevelSegments: 2,
    bevelSize: 0.004,
    bevelThickness: 0.0003,
    curveSegments: 6,
  });
  // Slightly thicker top image tile with a smoother rounded bezel matching the outer tile footprint
  const topStickerGeo = createStickerGeometry(CUBIE_SIZE * 0.848, 0.042, 0.011, {
    depth: 0.0065,
    bevelSegments: 5,
    bevelSize: 0.01,
    bevelThickness: 0.0062,
    curveSegments: 10,
  });

  // Slightly glossy dark-black ABS speedcube body
  const plasticMat = new THREE.MeshPhysicalMaterial({
    color: SPEEDCUBE_COLORS.plastic,
    roughness: 0.34,
    metalness: 0.08,
    clearcoat: 0.42,
    clearcoatRoughness: 0.24,
    reflectivity: 0.6,
  });

  const makeStickerMat = (hex: string) =>
    new THREE.MeshPhysicalMaterial({
      color: hex,
      roughness: 0.28,
      metalness: 0.02,
      clearcoat: 0.36,
      clearcoatRoughness: 0.24,
      reflectivity: 0.55,
    });

  const sideMats = {
    red: makeStickerMat(SPEEDCUBE_COLORS.red),
    orange: makeStickerMat(SPEEDCUBE_COLORS.orange),
    yellow: makeStickerMat(SPEEDCUBE_COLORS.yellow),
    green: makeStickerMat(SPEEDCUBE_COLORS.green),
    blue: makeStickerMat(SPEEDCUBE_COLORS.blue),
    white: makeStickerMat(SPEEDCUBE_COLORS.white),
  };

  return {
    cubieGeo,
    stickerGeo,
    topStickerGeo,
    plasticMat,
    sideMats,
    dispose: () => {
      cubieGeo.dispose();
      stickerGeo.dispose();
      topStickerGeo.dispose();
      plasticMat.dispose();
      Object.values(sideMats).forEach((m) => m.dispose());
    },
  };
}

export interface RubiksCubeInstance {
  group: THREE.Group;
  cubies: THREE.Group[];
  dispose: () => void;
}

/**
 * Builds one full 3x3x3 Rubik's Cube with rounded matte black cubies,
 * pillowed glossy speedcube stickers on 5 sides, and sliced mosaic tiles on +Y.
 */
export function buildRubiksCube(
  shared: SharedCubeResources,
  cubeRow: number,
  cubeCol: number,
  baseCanvas: HTMLCanvasElement,
  maxAnisotropy: number,
  castShadow: boolean,
  colorSeed = 1337
): RubiksCubeInstance {
  const group = new THREE.Group();
  const cubies: THREE.Group[] = [];
  const localMaterials: THREE.Material[] = [];
  const localTextures: THREE.Texture[] = [];

  // Deterministic per-cube random permutation of the 5 non-image side colors
  const rng = createSeededRng(
    ((colorSeed >>> 0) ^ Math.imul(cubeRow + 11, 73856093) ^ Math.imul(cubeCol + 23, 19349663)) >>> 0
  );
  const shuffled = [...SIDE_COLOR_KEYS];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const faceColors = {
    bottom: shuffled[0],
    front: shuffled[1],
    back: shuffled[2],
    right: shuffled[3],
    left: shuffled[4],
  };

  const stickerOffset = CUBIE_SIZE / 2 - 0.0005;
  const sideStickerOffset = CUBIE_SIZE / 2 - 0.0001;

  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        const cubieGroup = new THREE.Group();
        cubieGroup.position.set(x * CUBIE_SPACING, y * CUBIE_SPACING, z * CUBIE_SPACING);

        const body = new THREE.Mesh(shared.cubieGeo, shared.plasticMat);
        body.castShadow = castShadow;
        body.receiveShadow = true;
        cubieGroup.add(body);

        // Top face (+Y): Sliced cohesive artwork sticker tile!
        if (y === 1) {
          const tileRow = cubeRow * 3 + (z + 1);
          const tileCol = cubeCol * 3 + (x + 1);
          const tex = createTopStickerTexture(
            new Image(),
            tileRow,
            tileCol,
            maxAnisotropy,
            baseCanvas
          );
          const mat = new THREE.MeshPhysicalMaterial({
            map: tex,
            roughness: 0.3,
            metalness: 0.01,
            clearcoat: 0.28,
            clearcoatRoughness: 0.26,
            reflectivity: 0.45,
          });
          localTextures.push(tex);
          localMaterials.push(mat);

          const tile = new THREE.Mesh(shared.topStickerGeo, mat);
          tile.position.set(0, stickerOffset, 0);
          tile.receiveShadow = true;
          cubieGroup.add(tile);
        }

        // Bottom face (-Y): randomized per cube
        if (y === -1) {
          const tile = new THREE.Mesh(shared.stickerGeo, shared.sideMats[faceColors.bottom]);
          tile.position.set(0, -sideStickerOffset, 0);
          tile.rotation.x = Math.PI;
          cubieGroup.add(tile);
        }

        // Front face (+Z, facing camera): randomized per cube
        if (z === 1) {
          const tile = new THREE.Mesh(shared.stickerGeo, shared.sideMats[faceColors.front]);
          tile.position.set(0, 0, sideStickerOffset);
          tile.rotation.x = Math.PI / 2;
          cubieGroup.add(tile);
        }

        // Back face (-Z): randomized per cube
        if (z === -1) {
          const tile = new THREE.Mesh(shared.stickerGeo, shared.sideMats[faceColors.back]);
          tile.position.set(0, 0, -sideStickerOffset);
          tile.rotation.x = -Math.PI / 2;
          cubieGroup.add(tile);
        }

        // Right face (+X): randomized per cube
        if (x === 1) {
          const tile = new THREE.Mesh(shared.stickerGeo, shared.sideMats[faceColors.right]);
          tile.position.set(sideStickerOffset, 0, 0);
          tile.rotation.z = -Math.PI / 2;
          cubieGroup.add(tile);
        }

        // Left face (-X): randomized per cube
        if (x === -1) {
          const tile = new THREE.Mesh(shared.stickerGeo, shared.sideMats[faceColors.left]);
          tile.position.set(-sideStickerOffset, 0, 0);
          tile.rotation.z = Math.PI / 2;
          cubieGroup.add(tile);
        }

        group.add(cubieGroup);
        cubies.push(cubieGroup);
      }
    }
  }

  return {
    group,
    cubies,
    dispose: () => {
      localMaterials.forEach((m) => m.dispose());
      localTextures.forEach((t) => t.dispose());
    },
  };
}

export interface TrayBoxInstance {
  group: THREE.Group;
  frontFlapPivot: THREE.Group;
  backFlapPivot: THREE.Group;
  /** Sets trapdoor opening angle [0 = flat closed, 1 = wide open downward] */
  setTrapdoorOpen: (amount: number) => void;
  dispose: () => void;
}

/**
 * Builds a single seamless watertight rounded-square tray wall frame:
 * - 100% flat base strictly at y = 0.000 (flush contact on the glossy floor, zero gap)
 * - Continuous silky-smooth rounded top rim / bezel ("mouth" of the tray) with analytic normals
 * - Zero corner seams across all 4 edges and rounded corners
 */
function createSmoothTrayWallGeometry(): THREE.BufferGeometry {
  const hi = TRAY_INNER_SPAN / 2;
  const ri = TRAY_INNER_RADIUS;
  const w = TRAY_WALL_THICKNESS;
  const ro = TRAY_OUTER_RADIUS;
  const h = TRAY_WALL_HEIGHT;
  const c = hi - ri; // corner-arc center offset in XZ

  // Smooth bullnose top rim proportions (matches wall thickness for a clean pillowed lip)
  const rimHalfW = w / 2;
  const rimCenterD = ri + rimHalfW;
  const rimH = 0.046;
  const wallStraightTop = h - rimH;

  // Build CCW-from-above perimeter samples around the 4 rounded corners (closed by repeating first)
  const cornerSegs = 14;
  const corners: Array<[number, number, number]> = [
    [ c,  c, 0],               // +X, +Z corner: angle 0 -> PI/2
    [-c,  c, Math.PI * 0.5],   // -X, +Z corner: angle PI/2 -> PI
    [-c, -c, Math.PI],         // -X, -Z corner: angle PI -> 3PI/2
    [ c, -c, Math.PI * 1.5],   // +X, -Z corner: angle 3PI/2 -> 2PI
  ];

  const ring: Array<{ cx: number; cz: number; nx: number; nz: number }> = [];
  for (let k = 0; k < 4; k++) {
    const [cx, cz, startA] = corners[k];
    for (let s = 0; s <= cornerSegs; s++) {
      const a = startA + (s / cornerSegs) * (Math.PI * 0.5);
      ring.push({ cx, cz, nx: Math.cos(a), nz: Math.sin(a) });
    }
  }
  // Close loop seamlessly
  ring.push({ ...ring[0] });

  // Build cross-section profile points: { d: radial offset from corner center, y, nr: radial normal, ny: vertical normal }
  // Ordered bottom-inner -> bottom-outer -> outer wall -> smooth rounded top rim -> inner wall -> bottom-inner
  type ProfilePt = { d: number; y: number; nr: number; ny: number };
  const profile: ProfilePt[] = [];

  // Separate strip helper pushes sharp-creased quads cleanly without mushing smooth rim normals
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  const pushQuadStrip = (pts: ProfilePt[]) => {
    const baseVert = positions.length / 3;
    const cols = pts.length;
    const rows = ring.length;

    for (let r = 0; r < rows; r++) {
      const { cx, cz, nx, nz } = ring[r];
      for (let p = 0; p < cols; p++) {
        const pt = pts[p];
        positions.push(cx + nx * pt.d, pt.y, cz + nz * pt.d);
        normals.push(nx * pt.nr, pt.ny, nz * pt.nr);
      }
    }

    for (let r = 0; r < rows - 1; r++) {
      for (let p = 0; p < cols - 1; p++) {
        const a = baseVert + r * cols + p;
        const b = baseVert + (r + 1) * cols + p;
        const cIdx = baseVert + r * cols + (p + 1);
        const dIdx = baseVert + (r + 1) * cols + (p + 1);
        indices.push(a, cIdx, b);
        indices.push(b, cIdx, dIdx);
      }
    }
  };

  // 1) Flat bottom cap sitting strictly at y = 0 (outward normal -Y)
  pushQuadStrip([
    { d: ri, y: 0, nr: 0, ny: -1 },
    { d: ro, y: 0, nr: 0, ny: -1 },
  ]);

  // 2) Continuous outer wall -> silky-smooth semicircular top rim -> inner wall (zero seam!)
  const rimSegs = 16;
  profile.push({ d: ro, y: 0, nr: 1, ny: 0 });
  for (let s = 0; s <= rimSegs; s++) {
    const phi = (s / rimSegs) * Math.PI; // 0 = outer vertical tangent, PI/2 = crest, PI = inner vertical tangent
    const cosP = Math.cos(phi);
    const sinP = Math.sin(phi);
    const d = rimCenterD + rimHalfW * cosP;
    const y = wallStraightTop + rimH * sinP;
    // Exact analytic ellipse normal: (cosP / rimHalfW, sinP / rimH) normalized
    const nrx = cosP / rimHalfW;
    const nry = sinP / rimH;
    const nLen = Math.hypot(nrx, nry) || 1;
    profile.push({ d, y, nr: nrx / nLen, ny: nry / nLen });
  }
  profile.push({ d: ri, y: 0, nr: -1, ny: 0 });

  pushQuadStrip(profile);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Full-black square open-top tray box with a subtle satin-gloss sheen, seamless smooth-rounded
 * top bezel, flat bottom seated strictly at y = 0, and two hinged split bottom trapdoor flaps.
 */
export function buildTrayBox(castShadow = true): TrayBoxInstance {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const wallMat = new THREE.MeshPhysicalMaterial({
    color: '#0D1014',
    roughness: 0.25,
    metalness: 0.16,
    clearcoat: 0.50,
    clearcoatRoughness: 0.25,
    reflectivity: 0.65,
  });
  const innerFloorMat = new THREE.MeshPhysicalMaterial({
    color: '#0B0D11',
    roughness: 0.30,
    metalness: 0.14,
    clearcoat: 0.38,
    clearcoatRoughness: 0.28,
    reflectivity: 0.55,
  });
  materials.push(wallMat, innerFloorMat);

  const halfInner = TRAY_INNER_SPAN / 2;

  // Single seamless smooth-rimmed tray frame sitting flush on y = 0
  const frameGeo = createSmoothTrayWallGeometry();
  geometries.push(frameGeo);
  const frameMesh = new THREE.Mesh(frameGeo, wallMat);
  frameMesh.castShadow = castShadow;
  frameMesh.receiveShadow = true;
  group.add(frameMesh);

  // Split trapdoor bottom flaps hinged along front (+Z) and back (-Z) bottom edges!
  const flapDepth = TRAY_INNER_SPAN / 2 + 0.005;
  const flapGeo = new THREE.BoxGeometry(TRAY_INNER_SPAN + 0.01, TRAY_FLOOR_THICKNESS, flapDepth);
  geometries.push(flapGeo);

  const flapY = TRAY_FLOOR_THICKNESS / 2;

  const frontFlapPivot = new THREE.Group();
  frontFlapPivot.position.set(0, flapY, halfInner);
  const frontFlap = new THREE.Mesh(flapGeo, innerFloorMat);
  frontFlap.position.set(0, 0, -flapDepth / 2);
  frontFlap.receiveShadow = true;
  frontFlapPivot.add(frontFlap);
  group.add(frontFlapPivot);

  const backFlapPivot = new THREE.Group();
  backFlapPivot.position.set(0, flapY, -halfInner);
  const backFlap = new THREE.Mesh(flapGeo, innerFloorMat);
  backFlap.position.set(0, 0, flapDepth / 2);
  backFlap.receiveShadow = true;
  backFlapPivot.add(backFlap);
  group.add(backFlapPivot);

  // Swing both bottom flaps DOWNWARD into the floor (never upward into the cubes)
  const setTrapdoorOpen = (amount: number) => {
    const a = Math.max(0, Math.min(1, amount));
    const maxAngle = Math.PI * 0.48;
    frontFlapPivot.rotation.x = -a * maxAngle;
    backFlapPivot.rotation.x = a * maxAngle;
  };

  return {
    group,
    frontFlapPivot,
    backFlapPivot,
    setTrapdoorOpen,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

/** Creates a continuous smooth gradient texture mapped along the curved cyclorama sweep (floor -> cove -> wall). */
export function createBackdropTexture(backdrop: StudioBackdrop): THREE.CanvasTexture {
  const w = 16;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, backdrop.topHex);    // Far upper curved wall
  grad.addColorStop(0.45, backdrop.topHex);   // Mid curved wall
  grad.addColorStop(0.68, backdrop.bottomHex);// Soft curve transition
  grad.addColorStop(1.0, backdrop.bottomHex); // Wide foreground floor
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a single continuous curved cyclorama geometry with an exact cutout hole
 * directly underneath the tray interior so opening the trapdoor reveals the open void.
 */
function createCurvedCycloramaGeometry(): THREE.BufferGeometry {
  const halfWidth = 32;
  const floorFrontZ = 24;
  const curveStartZ = -7.5;
  const curveRadius = 11.0;
  const curveSegs = 28;
  const wallTopY = 34;

  // Exact rectangular void cutout matching the tray interior (hidden safely under the 0.09 walls)
  const holeHalf = TRAY_INNER_SPAN / 2 + 0.015;

  // Build curve + vertical back wall profile from curveStartZ upward
  const coveProfile: Array<[number, number]> = [[0, curveStartZ]];
  const centerY = curveRadius;
  const centerZ = curveStartZ;
  for (let i = 1; i <= curveSegs; i++) {
    const a = (i / curveSegs) * (Math.PI / 2);
    const y = centerY - Math.cos(a) * curveRadius;
    const z = centerZ - Math.sin(a) * curveRadius;
    coveProfile.push([y, z]);
  }
  const wallZ = centerZ - curveRadius;
  const wallSegs = 8;
  for (let i = 1; i <= wallSegs; i++) {
    const t = i / wallSegs;
    const y = centerY + (wallTopY - centerY) * t;
    coveProfile.push([y, wallZ]);
  }

  // Arc-length along flat floor + curved cove + back wall for seamless gradient V mapping
  const floorLen = floorFrontZ - curveStartZ;
  const coveArc: number[] = [floorLen];
  let totalLen = floorLen;
  for (let i = 1; i < coveProfile.length; i++) {
    const dy = coveProfile[i][0] - coveProfile[i - 1][0];
    const dz = coveProfile[i][1] - coveProfile[i - 1][1];
    totalLen += Math.hypot(dy, dz);
    coveArc.push(totalLen);
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const uvVAtZ = (z: number) => 1 - (floorFrontZ - z) / totalLen;

  // Flat floor panel helper (faces +Y)
  const pushFloorQuad = (x0: number, x1: number, zFront: number, zBack: number) => {
    const base = positions.length / 3;
    const u0 = (x0 + halfWidth) / (halfWidth * 2);
    const u1 = (x1 + halfWidth) / (halfWidth * 2);
    const vF = uvVAtZ(zFront);
    const vB = uvVAtZ(zBack);

    positions.push(
      x0, 0, zFront,
      x1, 0, zFront,
      x0, 0, zBack,
      x1, 0, zBack
    );
    uvs.push(
      u0, vF,
      u1, vF,
      u0, vB,
      u1, vB
    );
    indices.push(base, base + 1, base + 3);
    indices.push(base, base + 3, base + 2);
  };

  // 4-piece flat floor framing the exact open cutout under the tray interior
  pushFloorQuad(-halfWidth, halfWidth, floorFrontZ, holeHalf);    // Front apron
  pushFloorQuad(-halfWidth, halfWidth, -holeHalf, curveStartZ);   // Back apron
  pushFloorQuad(-halfWidth, -holeHalf, holeHalf, -holeHalf);      // Left wing
  pushFloorQuad(holeHalf, halfWidth, holeHalf, -holeHalf);        // Right wing

  // Curved cove + tall back wall
  const coveBase = positions.length / 3;
  for (let i = 0; i < coveProfile.length; i++) {
    const [y, z] = coveProfile[i];
    const v = 1 - coveArc[i] / totalLen;
    positions.push(-halfWidth, y, z);
    uvs.push(0, v);
    positions.push(halfWidth, y, z);
    uvs.push(1, v);
  }
  for (let i = 0; i < coveProfile.length - 1; i++) {
    const a = coveBase + i * 2;
    const b = coveBase + i * 2 + 1;
    const c = coveBase + (i + 1) * 2;
    const d = coveBase + (i + 1) * 2 + 1;
    indices.push(a, b, d);
    indices.push(a, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const GLOSSY_FLOOR_REFLECTOR_SHADER = {
  name: 'GlossyFloorReflectorShader',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uHalfOuter: { value: TRAY_OUTER_SPAN / 2 },
    uStrength: { value: 0.62 },
    uFadeDist: { value: 1.25 },
    uBlur: { value: 0.0046 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorldPos;

    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vWorldPos = worldPos.xyz;
      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float uHalfOuter;
    uniform float uStrength;
    uniform float uFadeDist;
    uniform float uBlur;
    varying vec4 vUv;
    varying vec3 vWorldPos;

    void main() {
      // Strictly ONLY in front of the tray (+Z) and within tray width — zero left, right, or back halo
      float dz = vWorldPos.z - uHalfOuter;
      if (dz < -0.015) discard;

      float xMask = 1.0 - smoothstep(uHalfOuter - 0.04, uHalfOuter + 0.015, abs(vWorldPos.x));
      if (xMask < 0.004) discard;

      float dzPos = max(dz, 0.0);
      float distFade = exp(-dzPos * 1.1) * (1.0 - smoothstep(uFadeDist * 0.56, uFadeDist, dzPos));
      float alpha = clamp(uStrength * xMask * distFade, 0.0, 0.88);
      if (alpha < 0.004) discard;

      vec2 projUv = vUv.xy / max(vUv.w, 0.0001);
      float spread = uBlur * (0.28 + min(dzPos, 1.0) * 1.0);

      vec3 refl = texture2D(tDiffuse, projUv).rgb * 0.30;
      refl += texture2D(tDiffuse, projUv + vec2( spread,  0.0)).rgb * 0.175;
      refl += texture2D(tDiffuse, projUv + vec2(-spread,  0.0)).rgb * 0.175;
      refl += texture2D(tDiffuse, projUv + vec2( 0.0,  spread * 1.45)).rgb * 0.175;
      refl += texture2D(tDiffuse, projUv + vec2( 0.0, -spread * 1.45)).rgb * 0.175;

      vec3 finalRgb = refl * color;
      gl_FragColor = vec4(finalRgb, alpha);

      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

/** Builds a seamless glossy curved studio cyclorama with a cut-out trapdoor hole and front-only mirror reflection */
export function buildStudioEnvironment(
  backdrop: StudioBackdrop,
  options?: { reflectorSize?: number }
): {
  group: THREE.Group;
  floorMesh: THREE.Mesh;
  reflector: Reflector;
  setReflectionStrength: (strength: number) => void;
  updateBackdrop: (b: StudioBackdrop) => void;
  dispose: () => void;
} {
  const group = new THREE.Group();
  let bgTex = createBackdropTexture(backdrop);

  const cycGeo = createCurvedCycloramaGeometry();
  const cycMat = new THREE.MeshStandardMaterial({
    map: bgTex,
    roughness: backdrop.reflectiveFloor ? 0.1 : 0.19,
    metalness: backdrop.reflectiveFloor ? 0.28 : 0.14,
    side: THREE.DoubleSide,
  });

  const floorMesh = new THREE.Mesh(cycGeo, cycMat);
  // Zero scattered floor shadow — tray grounds via its crisp front-only mirror reflection
  floorMesh.receiveShadow = false;
  group.add(floorMesh);

  // Real planar glossy mirror reflection strictly in front of the tray (+Z)
  const reflSize = options?.reflectorSize ?? 512;
  const reflGeo = new THREE.PlaneGeometry(12, 12);
  const baseStrength = backdrop.reflectiveFloor ? 0.84 : 0.71;
  const reflector = new Reflector(reflGeo, {
    clipBias: 0.002,
    textureWidth: reflSize,
    textureHeight: reflSize,
    color: 0xffffff,
    multisample: 0,
    shader: GLOSSY_FLOOR_REFLECTOR_SHADER,
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.y = 0.0004;
  reflector.renderOrder = 1;

  const reflMat = reflector.material as THREE.ShaderMaterial;
  reflMat.transparent = true;
  reflMat.depthWrite = false;
  reflMat.polygonOffset = true;
  reflMat.polygonOffsetFactor = -1;
  reflMat.polygonOffsetUnits = -1;
  reflMat.uniforms.uStrength.value = baseStrength;
  group.add(reflector);

  const setReflectionStrength = (strength: number) => {
    reflMat.uniforms.uStrength.value = strength;
  };

  const updateBackdrop = (next: StudioBackdrop) => {
    const oldTex = bgTex;
    bgTex = createBackdropTexture(next);
    cycMat.map = bgTex;
    cycMat.roughness = next.reflectiveFloor ? 0.1 : 0.19;
    cycMat.metalness = next.reflectiveFloor ? 0.28 : 0.14;
    cycMat.needsUpdate = true;
    reflMat.uniforms.uStrength.value = next.reflectiveFloor ? 0.84 : 0.71;
    oldTex.dispose();
  };

  return {
    group,
    floorMesh,
    reflector,
    setReflectionStrength,
    updateBackdrop,
    dispose: () => {
      bgTex.dispose();
      cycGeo.dispose();
      cycMat.dispose();
      reflector.getRenderTarget().dispose();
      reflGeo.dispose();
      reflMat.dispose();
    },
  };
}
