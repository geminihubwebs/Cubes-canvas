import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { StudioBackdrop } from '../types/studio';
import {
  CUBIE_SIZE,
  CUBIE_SPACING,
  TRAY_FLOOR_THICKNESS,
  TRAY_INNER_RADIUS,
  TRAY_INNER_SPAN,
  TRAY_OUTER_RADIUS,
  TRAY_OUTER_SPAN,
  TRAY_WALL_HEIGHT,
  TRAY_WALL_THICKNESS,
  createStickerGeometry,
  createTopStickerTexture,
  type RubiksCubeInstance,
  type SharedCubeResources,
  type TrayBoxInstance,
} from './rubiksGeometry';
import { createSeededRng } from './seededRandom';

/**
 * Isolated photorealistic 3D product-studio rendering pipeline for the NEON template ONLY.
 *
 * Strictly preserves:
 * - All physical dimensions & proportions from rubiksGeometry.ts
 * - Exact cube & tray placement, UVs, and color randomization seed
 * - Deterministic rendering & headless Chromium / SwiftShader compatibility
 *
 * Upgrades (exclusively when item.templateId === 'neon'):
 * - Custom studio softbox PMREM environment (broad overhead silk + key + cool fill + bevel rims)
 * - Calibrated 3-point photographic lighting rig with real soft cast shadows (PCFShadowMap / VSM)
 * - Seamless matte-satin curved studio cyclorama with directional key-pool gradient & fine anti-band grain
 * - Grounded multi-layer ambient occlusion contact shadow beneath the tray + subtle interior floor AO
 * - Semi-gloss molded ABS plastic stickers & dark satin charcoal body with subtle micro-roughness maps
 * - ZERO harsh mirror reflector stripe, ZERO crushed blacks, ZERO blown highlights or chrome gloss
 */

export const STUDIO_ABS_COLORS = {
  red: '#C92D1D',
  orange: '#DF6420',
  yellow: '#E8CA1C',
  green: '#1D9449',
  blue: '#1E68C6',
  white: '#E6E9ED',
  // Dark satin charcoal ABS (avoids crushed pitch black so rounded bevels catch crisp softbox light)
  plastic: '#23272F',
  trayWall: '#262B34',
  trayFloor: '#1B1F27',
} as const;

const NEON_COLORS = STUDIO_ABS_COLORS;

const SIDE_COLOR_KEYS: Array<keyof SharedCubeResources['sideMats']> = [
  'red',
  'white',
  'yellow',
  'blue',
  'green',
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbClamp(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function mixHex(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return `rgb(${rgbClamp(r1 + (r2 - r1) * t)}, ${rgbClamp(g1 + (g2 - g1) * t)}, ${rgbClamp(
    b1 + (b2 - b1) * t
  )})`;
}

function shiftLuminance(hex: string, delta: number): string {
  const [r, g, b] = hexToRgb(hex);
  const factor = delta >= 0 ? delta : -delta;
  const target = delta >= 0 ? 255 : 0;
  return `rgb(${rgbClamp(r + (target - r) * factor)}, ${rgbClamp(g + (target - g) * factor)}, ${rgbClamp(
    b + (target - b) * factor
  )})`;
}

/**
 * Generates a subtle seeded linear micro-grain roughness map so molded ABS plastic & satin
 * cyclorama surfaces break up mathematically flat CG reflections into tactile realism.
 */
export function createMicroRoughnessTexture(
  baseValue: number,
  variance: number,
  size = 256,
  seed = 4201,
  repeat = 1
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const rng = createSeededRng(seed);

  // Soft two-octave value noise approximated by fine grain + mild 2x2 texel patches
  const coarseSize = Math.max(16, size >> 2);
  const coarse = new Float32Array(coarseSize * coarseSize);
  for (let i = 0; i < coarse.length; i++) {
    coarse[i] = rng() - 0.5;
  }

  for (let y = 0; y < size; y++) {
    const cy = Math.floor((y / size) * coarseSize);
    for (let x = 0; x < size; x++) {
      const cx = Math.floor((x / size) * coarseSize);
      const patch = coarse[cy * coarseSize + cx];
      const fine = rng() - 0.5;
      const v = Math.max(0.04, Math.min(0.99, baseValue + (patch * 0.58 + fine * 0.42) * variance));
      const byte = rgbClamp(v * 255);
      const idx = (y * size + x) * 4;
      img.data[idx] = byte;
      img.data[idx + 1] = byte;
      img.data[idx + 2] = byte;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a fine procedural subtle-bump map for satin injection-molded polymer & matte sweep.
 */
export function createMicroBumpTexture(size = 256, seed = 8123, repeat = 1): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const rng = createSeededRng(seed);

  for (let i = 0; i < size * size; i++) {
    const byte = rgbClamp(128 + (rng() - 0.5) * 42);
    const idx = i * 4;
    img.data[idx] = byte;
    img.data[idx + 1] = byte;
    img.data[idx + 2] = byte;
    img.data[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural softbox studio PMREM environment tailored for product photography.
 * Creates wide, smooth, creamy softbox reflections across rounded ABS bevels and satin stickers
 * (no harsh ceiling grid lines or artificial neon box seams like generic RoomEnvironment).
 */
export function buildNeonPbrEnvironment(
  renderer: THREE.WebGLRenderer,
  options?: { bright?: boolean }
): THREE.Texture {
  const bright = Boolean(options?.bright);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(bright ? '#383F4D' : '#232730');

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const addPanel = (
    w: number,
    h: number,
    pos: [number, number, number],
    lookAt: [number, number, number],
    color: string,
    intensity: number
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const col = new THREE.Color(color).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
    disposableGeos.push(geo);
    disposableMats.push(mat);
  };

  // Large curved overhead diffuser dome tint (even ambient skylight bounce)
  const domeGeo = new THREE.SphereGeometry(28, 32, 20);
  const domeMat = new THREE.MeshBasicMaterial({
    color: bright ? '#566073' : '#3A3F4B',
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));
  disposableGeos.push(domeGeo);
  disposableMats.push(domeMat);

  // Neutral dark-mid studio floor bounce so undersides stay grounded, not blown white
  addPanel(46, 46, [0, -10, 0], [0, 0, 0], bright ? '#383D47' : '#262930', bright ? 1.15 : 0.85);

  // Broad overhead scrim / silk (gives creamy continuous reflection across top mosaic bevels)
  addPanel(20, 14, [-1.5, 16, 2.5], [0, 0, 0], '#FFFDF8', bright ? 3.8 : 2.1);

  // Primary warm softbox key (right-front 45° matching directional key light)
  addPanel(14, 10, [13, 9, 10], [0, 0, 0], '#FFF8ED', bright ? 4.8 : 2.8);

  // Secondary soft cool fill softbox (left side keeping shadows luminous & colored)
  addPanel(16, 11, [-15, 7, 8], [0, 0, 0], '#E6F0FF', bright ? 2.5 : 1.35);

  // Rear left rim strip (crisp bright white edge catch outlining rounded metallic corners)
  addPanel(14, 3.2, [-9, 7.5, -13], [0, 0, 0], '#F4F9FF', bright ? 4.6 : 2.4);

  // Rear right subtle hair/edge strip (balanced bevel sculpting on back-right corners)
  addPanel(12, 2.8, [10, 6.8, -13], [0, 0, 0], '#FFF7EA', bright ? 3.4 : 1.65);

  if (bright) {
    // Crisp high side accent strips to trace sleek white highlights across metallic rounded cubie corners
    addPanel(16, 2.2, [14, 11.5, -1], [0, 0, 0], '#FFFFFF', 3.6);
    addPanel(16, 2.2, [-14, 11.5, -1], [0, 0, 0], '#F2F7FF', 3.0);
    // Low front edge card to outline front-facing metallic rims cleanly
    addPanel(18, 2.6, [0, 8.2, 14], [0, 0, 0], '#FFFFFF', 2.4);
  }

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromScene(envScene, bright ? 0.032 : 0.055);
  const envTex = envRT.texture;

  disposableGeos.forEach((g) => g.dispose());
  disposableMats.forEach((m) => m.dispose());
  pmrem.dispose();

  return envTex;
}

/**
 * Generates a high-resolution studio cyclorama texture with:
 * - Soft directional overhead key-light pool matching the 45° right-front softbox
 * - Gentle natural edge vignette/falloff across the curved sweep (no flat solid wall)
 * - Fine seeded anti-banding grain so gradients remain silky clean after H.264 compression
 */
function createNeonCycloramaTexture(backdrop: StudioBackdrop): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const baseTop = backdrop.topHex;
  const baseBot = backdrop.bottomHex;
  const midBlend = mixHex(baseTop, baseBot, 0.56);

  // 1) Silky vertical studio sweep gradient across the visible frustum (canvasY ~0.48..0.90)
  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0.0, shiftLuminance(baseTop, -0.18));
  vGrad.addColorStop(0.45, shiftLuminance(baseTop, -0.05));
  vGrad.addColorStop(0.62, midBlend);
  vGrad.addColorStop(0.78, shiftLuminance(baseBot, 0.05));
  vGrad.addColorStop(1.0, shiftLuminance(baseBot, -0.04));
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  // 2) Calibrated overhead key-side softbox pool mapped straight into camera view
  //    Visible frustum spans x=[0.41..0.59], canvasY=[0.55..0.84]; key sits front-right [6.6, 9.2, 4.4]
  const keyPool = ctx.createRadialGradient(w * 0.59, h * 0.67, w * 0.02, w * 0.56, h * 0.69, w * 0.24);
  keyPool.addColorStop(0.0, 'rgba(255, 252, 246, 0.30)');
  keyPool.addColorStop(0.46, 'rgba(255, 250, 240, 0.14)');
  keyPool.addColorStop(0.84, 'rgba(255, 250, 240, 0.03)');
  keyPool.addColorStop(1.0, 'rgba(255, 250, 240, 0.0)');
  ctx.fillStyle = keyPool;
  ctx.fillRect(0, 0, w, h);

  // 3) Subtle studio falloff around the outer edges of the visible frame (airy on white sweeps, rich on dark sweeps)
  const edgeShade = ctx.createRadialGradient(w * 0.52, h * 0.71, w * 0.11, w * 0.50, h * 0.69, w * 0.30);
  edgeShade.addColorStop(0.0, 'rgba(0, 0, 0, 0.0)');
  edgeShade.addColorStop(0.62, 'rgba(0, 0, 0, 0.03)');
  edgeShade.addColorStop(1.0, 'rgba(0, 0, 0, 0.11)');
  ctx.fillStyle = edgeShade;
  ctx.fillRect(0, 0, w, h);

  // 4) Whisper-fine anti-banding dither (prevents 8-bit MP4 gradient banding with zero visible grain)
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const rng = createSeededRng(13379);
  for (let i = 0; i < data.length; i += 4) {
    const d = (rng() - 0.5) * 1.6;
    data[i] = rgbClamp(data[i] + d);
    data[i + 1] = rgbClamp(data[i + 1] + d);
    data[i + 2] = rgbClamp(data[i + 2] + d);
  }
  ctx.putImageData(imgData, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft multi-layered rounded-square contact ambient-occlusion & key-biased
 * soft shadow decal right beneath the tray footprint. Guarantees physically convincing
 * floor grounding even under SwiftShader software rendering.
 */
function createTrayContactShadowTexture(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const drawRoundedRect = (cx: number, cy: number, rw: number, rh: number, r: number) => {
    const x0 = cx - rw / 2;
    const y0 = cy - rh / 2;
    ctx.beginPath();
    ctx.moveTo(x0 + r, y0);
    ctx.lineTo(x0 + rw - r, y0);
    ctx.quadraticCurveTo(x0 + rw, y0, x0 + rw, y0 + r);
    ctx.lineTo(x0 + rw, y0 + rh - r);
    ctx.quadraticCurveTo(x0 + rw, y0 + rh, x0 + rw - r, y0 + rh);
    ctx.lineTo(x0 + r, y0 + rh);
    ctx.quadraticCurveTo(x0, y0 + rh, x0, y0 + rh - r);
    ctx.lineTo(x0, y0 + r);
    ctx.quadraticCurveTo(x0, y0, x0 + r, y0);
    ctx.closePath();
  };

  const c = size / 2;

  // 1) Broad soft area-light penumbra shifted left/back (opposite right-front key light at [6.6, 9.2, 4.4])
  ctx.save();
  ctx.filter = 'blur(38px)';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.20)';
  drawRoundedRect(c - size * 0.068, c - size * 0.044, size * 0.585, size * 0.575, size * 0.06);
  ctx.fill();
  ctx.restore();

  // 2) Medium soft bounce occlusion apron around the tray perimeter
  ctx.save();
  ctx.filter = 'blur(18px)';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  drawRoundedRect(c - size * 0.024, c - size * 0.016, size * 0.562, size * 0.558, size * 0.04);
  ctx.fill();
  ctx.restore();

  // 3) Tight grounded contact crease right along the tray base edges
  ctx.save();
  ctx.filter = 'blur(5px)';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.50)';
  drawRoundedRect(c, c, size * 0.546, size * 0.546, size * 0.026);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Soft dark inner-wall crease AO texture for each half-flap so the center seam stays invisible. */
function createTrayInnerHalfAoTexture(side: 'front' | 'back', size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);

  // Outer Z wall only (never darken the interior z=0 meeting edge!)
  if (side === 'back') {
    const gradTop = ctx.createLinearGradient(0, 0, 0, size * 0.4);
    gradTop.addColorStop(0, 'rgba(0,0,0,0.48)');
    gradTop.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradTop;
    ctx.fillRect(0, 0, size, size * 0.4);
  } else {
    const gradBot = ctx.createLinearGradient(0, size, 0, size * 0.6);
    gradBot.addColorStop(0, 'rgba(0,0,0,0.42)');
    gradBot.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradBot;
    ctx.fillRect(0, size * 0.6, size, size * 0.4);
  }

  // Side walls (left slightly deeper away from the right-front key light)
  const gradLeft = ctx.createLinearGradient(0, 0, size * 0.2, 0);
  gradLeft.addColorStop(0, 'rgba(0,0,0,0.52)');
  gradLeft.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradLeft;
  ctx.fillRect(0, 0, size * 0.2, size);

  const gradRight = ctx.createLinearGradient(size, 0, size * 0.8, 0);
  gradRight.addColorStop(0, 'rgba(0,0,0,0.34)');
  gradRight.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradRight;
  ctx.fillRect(size * 0.8, 0, size * 0.2, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Single continuous seamless curved studio cyclorama geometry (no floor hole cutout needed
 * because Neon's tray never opens its trapdoor) with wide gentle cove radius.
 */
function createSeamlessCycloramaGeometry(): THREE.BufferGeometry {
  const halfWidth = 18;
  const floorFrontZ = 14;
  const curveStartZ = -6.5;
  const curveRadius = 11.0;
  const curveSegs = 36;
  const wallTopY = 26;

  const profile: Array<[number, number]> = [[0, floorFrontZ], [0, curveStartZ]];
  const centerY = curveRadius;
  const centerZ = curveStartZ;
  for (let i = 1; i <= curveSegs; i++) {
    const a = (i / curveSegs) * (Math.PI / 2);
    const y = centerY - Math.cos(a) * curveRadius;
    const z = centerZ - Math.sin(a) * curveRadius;
    profile.push([y, z]);
  }
  const wallZ = centerZ - curveRadius;
  const wallSegs = 10;
  for (let i = 1; i <= wallSegs; i++) {
    const t = i / wallSegs;
    profile.push([centerY + (wallTopY - centerY) * t, wallZ]);
  }

  const arc: number[] = [0];
  let totalLen = 0;
  for (let i = 1; i < profile.length; i++) {
    totalLen += Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]);
    arc.push(totalLen);
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const xSegs = 24;

  for (let i = 0; i < profile.length; i++) {
    const [y, z] = profile[i];
    const v = 1 - arc[i] / totalLen;
    for (let j = 0; j <= xSegs; j++) {
      const u = j / xSegs;
      const x = -halfWidth + u * halfWidth * 2;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = xSegs + 1;
  for (let i = 0; i < profile.length - 1; i++) {
    for (let j = 0; j < xSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved studio cyclorama geometry WITH an exact rectangular trapdoor cutout hole
 * underneath the tray interior (used by Prism & Studio Asset Inspector so opening
 * the trapdoor reveals the deep open void straight through the floor).
 */
function createCutoutCycloramaGeometry(): THREE.BufferGeometry {
  const halfWidth = 24;
  const floorFrontZ = 18;
  const curveStartZ = -7.0;
  const curveRadius = 11.5;
  const curveSegs = 36;
  const wallTopY = 30;
  const holeHalf = TRAY_INNER_SPAN / 2 + 0.015;

  const coveProfile: Array<[number, number]> = [[0, curveStartZ]];
  const centerY = curveRadius;
  const centerZ = curveStartZ;
  for (let i = 1; i <= curveSegs; i++) {
    const a = (i / curveSegs) * (Math.PI / 2);
    coveProfile.push([centerY - Math.cos(a) * curveRadius, centerZ - Math.sin(a) * curveRadius]);
  }
  const wallZ = centerZ - curveRadius;
  const wallSegs = 10;
  for (let i = 1; i <= wallSegs; i++) {
    const t = i / wallSegs;
    coveProfile.push([centerY + (wallTopY - centerY) * t, wallZ]);
  }

  const floorLen = floorFrontZ - curveStartZ;
  const coveArc: number[] = [floorLen];
  let totalLen = floorLen;
  for (let i = 1; i < coveProfile.length; i++) {
    totalLen += Math.hypot(
      coveProfile[i][0] - coveProfile[i - 1][0],
      coveProfile[i][1] - coveProfile[i - 1][1]
    );
    coveArc.push(totalLen);
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const uvVAtZ = (z: number) => 1 - (floorFrontZ - z) / totalLen;

  const pushFloorQuad = (x0: number, x1: number, zFront: number, zBack: number) => {
    const base = positions.length / 3;
    const u0 = (x0 + halfWidth) / (halfWidth * 2);
    const u1 = (x1 + halfWidth) / (halfWidth * 2);
    const vF = uvVAtZ(zFront);
    const vB = uvVAtZ(zBack);
    positions.push(x0, 0, zFront, x1, 0, zFront, x0, 0, zBack, x1, 0, zBack);
    uvs.push(u0, vF, u1, vF, u0, vB, u1, vB);
    indices.push(base, base + 1, base + 3);
    indices.push(base, base + 3, base + 2);
  };

  // 4-piece flat floor framing the exact open cutout underneath the tray interior
  pushFloorQuad(-halfWidth, halfWidth, floorFrontZ, holeHalf);
  pushFloorQuad(-halfWidth, halfWidth, -holeHalf, curveStartZ);
  pushFloorQuad(-halfWidth, -holeHalf, holeHalf, -holeHalf);
  pushFloorQuad(holeHalf, halfWidth, holeHalf, -holeHalf);

  const coveBase = positions.length / 3;
  const xSegs = 24;
  for (let i = 0; i < coveProfile.length; i++) {
    const [y, z] = coveProfile[i];
    const v = 1 - coveArc[i] / totalLen;
    for (let j = 0; j <= xSegs; j++) {
      const u = j / xSegs;
      positions.push(-halfWidth + u * halfWidth * 2, y, z);
      uvs.push(u, v);
    }
  }
  const stride = xSegs + 1;
  for (let i = 0; i < coveProfile.length - 1; i++) {
    for (let j = 0; j < xSegs; j++) {
      const a = coveBase + i * stride + j;
      const b = a + 1;
      const c = coveBase + (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Ring-masked contact shadow decal for cutout trapdoor floors (open center pit stays cleanly transparent). */
function createCutoutTrayContactShadowTexture(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const drawRoundedRect = (cx: number, cy: number, rw: number, rh: number, r: number) => {
    const x0 = cx - rw / 2;
    const y0 = cy - rh / 2;
    ctx.beginPath();
    ctx.moveTo(x0 + r, y0);
    ctx.lineTo(x0 + rw - r, y0);
    ctx.quadraticCurveTo(x0 + rw, y0, x0 + rw, y0 + r);
    ctx.lineTo(x0 + rw, y0 + rh - r);
    ctx.quadraticCurveTo(x0 + rw, y0 + rh, x0 + rw - r, y0 + rh);
    ctx.lineTo(x0 + r, y0 + rh);
    ctx.quadraticCurveTo(x0, y0 + rh, x0, y0 + rh - r);
    ctx.lineTo(x0, y0 + r);
    ctx.quadraticCurveTo(x0, y0, x0 + r, y0);
    ctx.closePath();
  };

  const c = size / 2;
  ctx.save();
  ctx.filter = 'blur(36px)';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  drawRoundedRect(c - size * 0.068, c - size * 0.044, size * 0.585, size * 0.575, size * 0.06);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.filter = 'blur(16px)';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  drawRoundedRect(c - size * 0.024, c - size * 0.016, size * 0.562, size * 0.558, size * 0.04);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.filter = 'blur(5px)';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  drawRoundedRect(c, c, size * 0.546, size * 0.546, size * 0.026);
  ctx.fill();
  ctx.restore();

  // Punch exact transparent hole matching the tray interior void cutout
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  const innerHoleFrac = (TRAY_INNER_SPAN / (TRAY_OUTER_SPAN * 1.92)) * 1.005;
  const hw = size * innerHoleFrac;
  ctx.fillRect(c - hw / 2, c - hw / 2, hw, hw);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface NeonStudioEnvironmentInstance {
  group: THREE.Group;
  floorMesh: THREE.Mesh;
  setReflectionStrength: (strength: number) => void;
  setTrapdoorFade: (amount: number) => void;
  updateBackdrop: (b: StudioBackdrop) => void;
  dispose: () => void;
}

/**
 * Builds the photorealistic matte-to-satin curved studio cyclorama shared across ALL Shorts templates:
 * - Zero harsh mirror floor stripe
 * - Real directional soft shadow reception
 * - Soft grounded ambient-occlusion contact shadow decal under the tray
 * - Optional exact rectangular cutout floor (`withTrapdoorCutout: true`) for Prism & Studio Inspector
 */
export function buildNeonStudioEnvironment(
  backdrop: StudioBackdrop,
  options?: { withTrapdoorCutout?: boolean }
): NeonStudioEnvironmentInstance {
  const withCutout = Boolean(options?.withTrapdoorCutout);
  const group = new THREE.Group();
  let bgTex = createNeonCycloramaTexture(backdrop);

  const cycGeo = withCutout
    ? createCutoutCycloramaGeometry()
    : createSeamlessCycloramaGeometry();
  const cycMat = new THREE.MeshStandardMaterial({
    map: bgTex,
    // Velvety matte-to-satin on light/colored sweeps; refined low-sheen satin on dark reflective studio
    roughness: backdrop.reflectiveFloor ? 0.52 : 0.84,
    metalness: backdrop.reflectiveFloor ? 0.04 : 0.0,
    envMapIntensity: backdrop.reflectiveFloor ? 0.62 : 0.32,
    side: THREE.FrontSide,
  });

  const floorMesh = new THREE.Mesh(cycGeo, cycMat);
  floorMesh.receiveShadow = true;
  floorMesh.castShadow = false;
  group.add(floorMesh);

  // Soft multi-layer rounded-box ambient occlusion + penumbra contact shadow grounding the tray
  const contactTex = withCutout
    ? createCutoutTrayContactShadowTexture(512)
    : createTrayContactShadowTexture(512);
  const contactSize = TRAY_OUTER_SPAN * 1.92;
  const contactGeo = new THREE.PlaneGeometry(contactSize, contactSize);
  const contactMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    opacity: backdrop.reflectiveFloor ? 0.92 : 0.86,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const contactMesh = new THREE.Mesh(contactGeo, contactMat);
  contactMesh.rotation.x = -Math.PI / 2;
  contactMesh.position.set(0, 0.0018, 0);
  contactMesh.renderOrder = 1;
  group.add(contactMesh);

  let baseContactOpacity = contactMat.opacity;

  const setTrapdoorFade = (amount: number) => {
    const a = Math.max(0, Math.min(1, amount));
    contactMat.opacity = baseContactOpacity * (1 - a * 0.45);
  };

  const updateBackdrop = (next: StudioBackdrop) => {
    const oldTex = bgTex;
    bgTex = createNeonCycloramaTexture(next);
    cycMat.map = bgTex;
    cycMat.roughness = next.reflectiveFloor ? 0.52 : 0.84;
    cycMat.metalness = next.reflectiveFloor ? 0.04 : 0.0;
    cycMat.envMapIntensity = next.reflectiveFloor ? 0.62 : 0.32;
    cycMat.needsUpdate = true;
    baseContactOpacity = next.reflectiveFloor ? 0.92 : 0.86;
    contactMat.opacity = baseContactOpacity;
    oldTex.dispose();
  };

  return {
    group,
    floorMesh,
    setReflectionStrength: () => {
      // Intentionally no harsh mirror reflector stripe on the matte-satin studio sweep.
    },
    setTrapdoorFade,
    updateBackdrop,
    dispose: () => {
      bgTex.dispose();
      cycGeo.dispose();
      cycMat.dispose();
      contactTex.dispose();
      contactGeo.dispose();
      contactMat.dispose();
    },
  };
}

export interface NeonLightingRig {
  lights: THREE.Light[];
  dispose: () => void;
}

/**
 * Photographic 3-point + studio softbox lighting rig for Neon ONLY.
 * - Large warm Key directional light at ~45° casting silky soft shadows
 * - Luminous cool sky / neutral floor HemisphereLight for realistic shadow fill
 * - Subtle cool rear Rim directional light separating dark satin charcoal bevels from sweep
 * - Soft opposite Fill light eliminating crushed shadows
 * - Optional real GPU RectAreaLight softboxes (skipped cleanly on SwiftShader / software WebGL)
 */
export function setupNeonLightingRig(
  scene: THREE.Scene,
  allowShadows: boolean,
  isSoftwareGl: boolean,
  options?: { bright?: boolean }
): NeonLightingRig {
  const bright = Boolean(options?.bright);
  const lights: THREE.Light[] = [];

  // Gentle ambient bounce (lower on Everest so real cast shadows inside the tray read dark & clear)
  const hemi = new THREE.HemisphereLight(
    bright ? '#F8FBFF' : '#F2F6FF',
    bright ? '#585F6B' : '#6B707B',
    bright ? 0.48 : 0.78
  );
  scene.add(hemi);
  lights.push(hemi);

  // Primary warm softbox Key light casting clear directional shadows onto tray floor, walls, and neighboring cubes
  const keyLight = new THREE.DirectionalLight(bright ? '#FFFBF0' : '#FFF6E8', bright ? 2.25 : 1.62);
  if (bright) {
    keyLight.position.set(7.2, 8.2, 4.8);
  } else {
    keyLight.position.set(6.6, 9.2, 4.4);
  }
  keyLight.castShadow = allowShadows;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.radius = bright ? 2.6 : 7.0;
  keyLight.shadow.blurSamples = bright ? 12 : 16;
  keyLight.shadow.camera.left = bright ? -7.4 : -6.8;
  keyLight.shadow.camera.right = bright ? 7.4 : 6.8;
  keyLight.shadow.camera.top = bright ? 7.4 : 6.8;
  keyLight.shadow.camera.bottom = bright ? -7.4 : -6.8;
  keyLight.shadow.camera.near = bright ? 1.5 : 2.0;
  keyLight.shadow.camera.far = bright ? 30 : 26;
  keyLight.shadow.bias = bright ? -0.00018 : -0.00025;
  keyLight.shadow.normalBias = bright ? 0.008 : 0.022;
  keyLight.shadow.intensity = bright ? 0.94 : 0.56;
  scene.add(keyLight);
  lights.push(keyLight);

  // Crisp cool rear-left Rim light carving out beveled black edges & glossy white corner outlines
  const rimLight = new THREE.DirectionalLight(bright ? '#F2F7FF' : '#E0EEFF', bright ? 1.28 : 0.78);
  rimLight.position.set(-5.8, 6.8, -6.2);
  scene.add(rimLight);
  lights.push(rimLight);

  // Controlled opposite Fill light (low enough to keep cast shadows rich & legible)
  const fillLight = new THREE.DirectionalLight(bright ? '#F8FAFF' : '#F4F7FC', bright ? 0.28 : 0.44);
  fillLight.position.set(-6.4, 4.8, 5.8);
  scene.add(fillLight);
  lights.push(fillLight);

  // Subtle low front bounce card revealing the dark front tray wall without washing interior shadows
  const frontBounce = new THREE.DirectionalLight(bright ? '#F8FAFF' : '#F5F7FC', bright ? 0.24 : 0.36);
  frontBounce.position.set(0.6, 2.2, 10.5);
  scene.add(frontBounce);
  lights.push(frontBounce);

  // GPU-only studio softboxes for creamy physical specular highlight bands on rounded ABS bevels
  if (!isSoftwareGl) {
    RectAreaLightUniformsLib.init();

    const keySoftbox = new THREE.RectAreaLight(bright ? '#FFFBF4' : '#FFF7EB', bright ? 3.2 : 2.4, 6.5, 4.8);
    keySoftbox.position.set(5.5, 6.2, 5.8);
    keySoftbox.lookAt(0, 0.7, 0);
    scene.add(keySoftbox);
    lights.push(keySoftbox);

    const rimSoftbox = new THREE.RectAreaLight(bright ? '#F0F6FF' : '#E6F0FF', bright ? 2.8 : 1.8, 7.5, 2.2);
    rimSoftbox.position.set(-3.2, 4.8, -6.0);
    rimSoftbox.lookAt(0, 0.6, 0);
    scene.add(rimSoftbox);
    lights.push(rimSoftbox);
  }

  return {
    lights,
    dispose: () => {
      lights.forEach((l) => scene.remove(l));
    },
  };
}

/**
 * Exact same smooth watertight rounded-square tray geometry proportions as rubiksGeometry.ts,
 * with UV coordinates added along the wall & floor so subtle micro-roughness textures map evenly.
 */
function createNeonTrayWallGeometry(): THREE.BufferGeometry {
  const hi = TRAY_INNER_SPAN / 2;
  const ri = TRAY_INNER_RADIUS;
  const w = TRAY_WALL_THICKNESS;
  const ro = TRAY_OUTER_RADIUS;
  const h = TRAY_WALL_HEIGHT;
  const c = hi - ri;

  const rimHalfW = w / 2;
  const rimCenterD = ri + rimHalfW;
  const rimH = 0.046;
  const wallStraightTop = h - rimH;

  const cornerSegs = 16;
  const corners: Array<[number, number, number]> = [
    [c, c, 0],
    [-c, c, Math.PI * 0.5],
    [-c, -c, Math.PI],
    [c, -c, Math.PI * 1.5],
  ];

  const ring: Array<{ cx: number; cz: number; nx: number; nz: number }> = [];
  for (let k = 0; k < 4; k++) {
    const [cx, cz, startA] = corners[k];
    for (let s = 0; s <= cornerSegs; s++) {
      const a = startA + (s / cornerSegs) * (Math.PI * 0.5);
      ring.push({ cx, cz, nx: Math.cos(a), nz: Math.sin(a) });
    }
  }
  ring.push({ ...ring[0] });

  type ProfilePt = { d: number; y: number; nr: number; ny: number; v: number };
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pushQuadStrip = (pts: ProfilePt[]) => {
    const baseVert = positions.length / 3;
    const cols = pts.length;
    const rows = ring.length;

    for (let r = 0; r < rows; r++) {
      const { cx, cz, nx, nz } = ring[r];
      const u = (r / (rows - 1)) * 4;
      for (let p = 0; p < cols; p++) {
        const pt = pts[p];
        positions.push(cx + nx * pt.d, pt.y, cz + nz * pt.d);
        normals.push(nx * pt.nr, pt.ny, nz * pt.nr);
        uvs.push(u, pt.v);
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

  pushQuadStrip([
    { d: ri, y: 0, nr: 0, ny: -1, v: 0 },
    { d: ro, y: 0, nr: 0, ny: -1, v: 0.1 },
  ]);

  const rimSegs = 18;
  const profile: ProfilePt[] = [{ d: ro, y: 0, nr: 1, ny: 0, v: 0 }];
  for (let s = 0; s <= rimSegs; s++) {
    const phi = (s / rimSegs) * Math.PI;
    const cosP = Math.cos(phi);
    const sinP = Math.sin(phi);
    const d = rimCenterD + rimHalfW * cosP;
    const y = wallStraightTop + rimH * sinP;
    const nrx = cosP / rimHalfW;
    const nry = sinP / rimH;
    const nLen = Math.hypot(nrx, nry) || 1;
    profile.push({ d, y, nr: nrx / nLen, ny: nry / nLen, v: 0.35 + (s / rimSegs) * 0.3 });
  }
  profile.push({ d: ri, y: 0, nr: -1, ny: 0, v: 1 });

  pushQuadStrip(profile);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Dark satin molded-charcoal tray box for Neon with subtle micro-roughness texture
 * and soft interior wall-to-floor ambient occlusion gradient.
 */
export function buildNeonTrayBox(
  castShadow = true,
  options?: { everestGloss?: boolean }
): TrayBoxInstance {
  const everestGloss = Boolean(options?.everestGloss);
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trayRoughTex = createMicroRoughnessTexture(
    everestGloss ? 0.36 : 0.56,
    everestGloss ? 0.1 : 0.14,
    256,
    5113,
    3
  );
  const trayBumpTex = createMicroBumpTexture(256, 5199, 4);
  const frontAoTex = createTrayInnerHalfAoTexture('front', 256);
  const backAoTex = createTrayInnerHalfAoTexture('back', 256);
  textures.push(trayRoughTex, trayBumpTex, frontAoTex, backAoTex);

  const wallMat = new THREE.MeshPhysicalMaterial({
    color: everestGloss ? '#1D222B' : NEON_COLORS.trayWall,
    roughness: everestGloss ? 0.58 : 0.84,
    roughnessMap: trayRoughTex,
    bumpMap: trayBumpTex,
    bumpScale: everestGloss ? 0.00065 : 0.0011,
    metalness: everestGloss ? 0.32 : 0.03,
    clearcoat: everestGloss ? 0.56 : 0.2,
    clearcoatRoughness: everestGloss ? 0.2 : 0.34,
    envMapIntensity: everestGloss ? 1.48 : 1.08,
  });
  const frontFloorMat = new THREE.MeshPhysicalMaterial({
    color: everestGloss ? '#202631' : NEON_COLORS.trayFloor,
    map: frontAoTex,
    roughness: everestGloss ? 0.58 : 0.9,
    roughnessMap: trayRoughTex,
    metalness: everestGloss ? 0.14 : 0.02,
    clearcoat: everestGloss ? 0.42 : 0.1,
    clearcoatRoughness: everestGloss ? 0.24 : 0.44,
    envMapIntensity: everestGloss ? 0.72 : 0.65,
  });
  const backFloorMat = new THREE.MeshPhysicalMaterial({
    color: everestGloss ? '#202631' : NEON_COLORS.trayFloor,
    map: backAoTex,
    roughness: everestGloss ? 0.58 : 0.9,
    roughnessMap: trayRoughTex,
    metalness: everestGloss ? 0.14 : 0.02,
    clearcoat: everestGloss ? 0.42 : 0.1,
    clearcoatRoughness: everestGloss ? 0.24 : 0.44,
    envMapIntensity: everestGloss ? 0.72 : 0.65,
  });
  materials.push(wallMat, frontFloorMat, backFloorMat);

  const halfInner = TRAY_INNER_SPAN / 2;

  const frameGeo = createNeonTrayWallGeometry();
  geometries.push(frameGeo);
  const frameMesh = new THREE.Mesh(frameGeo, wallMat);
  frameMesh.castShadow = castShadow;
  frameMesh.receiveShadow = true;
  group.add(frameMesh);

  // Kept solid and flush at the exact same floor height as rubiksGeometry.ts
  const flapDepth = TRAY_INNER_SPAN / 2 + 0.005;
  const flapGeo = new THREE.BoxGeometry(TRAY_INNER_SPAN + 0.01, TRAY_FLOOR_THICKNESS, flapDepth);
  geometries.push(flapGeo);
  const flapY = TRAY_FLOOR_THICKNESS / 2;

  const frontFlapPivot = new THREE.Group();
  frontFlapPivot.position.set(0, flapY, halfInner);
  const frontFlap = new THREE.Mesh(flapGeo, frontFloorMat);
  frontFlap.position.set(0, 0, -flapDepth / 2);
  frontFlap.receiveShadow = true;
  frontFlapPivot.add(frontFlap);
  group.add(frontFlapPivot);

  const backFlapPivot = new THREE.Group();
  backFlapPivot.position.set(0, flapY, -halfInner);
  const backFlap = new THREE.Mesh(flapGeo, backFloorMat);
  backFlap.position.set(0, 0, flapDepth / 2);
  backFlap.receiveShadow = true;
  backFlapPivot.add(backFlap);
  group.add(backFlapPivot);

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
      textures.forEach((t) => t.dispose());
    },
  };
}

export interface NeonSharedCubeResources extends SharedCubeResources {
  stickerRoughTex: THREE.CanvasTexture;
  stickerBumpTex: THREE.CanvasTexture;
}

/**
 * Photorealistic semi-gloss molded ABS plastic shared resources for Neon cubes:
 * - Same exact dimensions & proportions as rubiksGeometry.ts
 * - Slightly refined rounded cubie bevel segments for silky specular roll-off
 * - Dark satin charcoal ABS body (shows soft bevel highlights, crisp seam separation, zero crushed black)
 * - Refined satin-gloss colored side stickers (controlled highlights, accurate pigment, zero wet chrome)
 */
export function createNeonSharedCubeResources(
  options?: { everestGloss?: boolean }
): NeonSharedCubeResources {
  const everestGloss = Boolean(options?.everestGloss);

  // Everest test: rounder ~14.5% corner curvature (0.046 vs legacy 0.028 / ~8.8%) with smoother bevel segments
  const cubieGeo = everestGloss
    ? new RoundedBoxGeometry(CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE, 5, CUBIE_SIZE * 0.145)
    : new RoundedBoxGeometry(CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE, 4, 0.028);

  const stickerGeo = everestGloss
    ? createStickerGeometry(CUBIE_SIZE * 0.855, 0.054, 0.0009, {
        depth: 0.0005,
        bevelSegments: 4,
        bevelSize: 0.006,
        bevelThickness: 0.0007,
        curveSegments: 10,
      })
    : createStickerGeometry(CUBIE_SIZE * 0.855, 0.04, 0.0008, {
        depth: 0.0003,
        bevelSegments: 3,
        bevelSize: 0.0042,
        bevelThickness: 0.00035,
        curveSegments: 8,
      });

  const topStickerGeo = everestGloss
    ? createStickerGeometry(CUBIE_SIZE * 0.848, 0.056, 0.0115, {
        depth: 0.0068,
        bevelSegments: 6,
        bevelSize: 0.0125,
        bevelThickness: 0.0072,
        curveSegments: 12,
      })
    : createStickerGeometry(CUBIE_SIZE * 0.848, 0.042, 0.011, {
        depth: 0.0065,
        bevelSegments: 5,
        bevelSize: 0.01,
        bevelThickness: 0.0062,
        curveSegments: 10,
      });

  const bodyRoughTex = createMicroRoughnessTexture(
    everestGloss ? 0.24 : 0.55,
    everestGloss ? 0.08 : 0.14,
    256,
    7201,
    2
  );
  const bodyBumpTex = createMicroBumpTexture(256, 7211, 3);
  const stickerRoughTex = createMicroRoughnessTexture(
    everestGloss ? 0.22 : 0.42,
    everestGloss ? 0.07 : 0.12,
    256,
    9403,
    1
  );
  const stickerBumpTex = createMicroBumpTexture(256, 9419, 1);

  // Dark satin charcoal ABS (or glossy dark metallic obsidian on Everest so white corner outlines pop!)
  const plasticMat = new THREE.MeshPhysicalMaterial({
    color: everestGloss ? '#181C24' : NEON_COLORS.plastic,
    roughness: everestGloss ? 0.38 : 0.88,
    roughnessMap: bodyRoughTex,
    bumpMap: bodyBumpTex,
    bumpScale: everestGloss ? 0.0003 : 0.00095,
    metalness: everestGloss ? 0.68 : 0.02,
    clearcoat: everestGloss ? 0.94 : 0.18,
    clearcoatRoughness: everestGloss ? 0.11 : 0.34,
    envMapIntensity: everestGloss ? 1.95 : 1.08,
  });

  // Semi-gloss (or sleek glossy) injection-molded polymer side stickers
  const makeStickerMat = (hex: string) =>
    new THREE.MeshPhysicalMaterial({
      color: hex,
      roughness: everestGloss ? 0.56 : 0.9,
      roughnessMap: stickerRoughTex,
      bumpMap: stickerBumpTex,
      bumpScale: everestGloss ? 0.00035 : 0.00075,
      metalness: 0.0,
      clearcoat: everestGloss ? 0.72 : 0.2,
      clearcoatRoughness: everestGloss ? 0.14 : 0.34,
      envMapIntensity: everestGloss ? 1.25 : 0.78,
    });

  const sideMats = {
    red: makeStickerMat(NEON_COLORS.red),
    orange: makeStickerMat(NEON_COLORS.orange),
    yellow: makeStickerMat(NEON_COLORS.yellow),
    green: makeStickerMat(NEON_COLORS.green),
    blue: makeStickerMat(NEON_COLORS.blue),
    white: makeStickerMat(NEON_COLORS.white),
  };

  return {
    cubieGeo,
    stickerGeo,
    topStickerGeo,
    plasticMat,
    sideMats,
    stickerRoughTex,
    stickerBumpTex,
    dispose: () => {
      cubieGeo.dispose();
      stickerGeo.dispose();
      topStickerGeo.dispose();
      plasticMat.dispose();
      bodyRoughTex.dispose();
      bodyBumpTex.dispose();
      stickerRoughTex.dispose();
      stickerBumpTex.dispose();
      Object.values(sideMats).forEach((m) => m.dispose());
    },
  };
}

/**
 * Builds one 3x3x3 Neon Rubik's Cube with identical slot placement, dimensions, and
 * seeded face permutation as buildRubiksCube(), using Neon's satin photographic materials.
 */
export function buildNeonRubiksCube(
  shared: NeonSharedCubeResources,
  cubeRow: number,
  cubeCol: number,
  baseCanvas: HTMLCanvasElement,
  maxAnisotropy: number,
  castShadow: boolean,
  colorSeed = 1337,
  tilePx = 128,
  options?: { everestGloss?: boolean }
): RubiksCubeInstance {
  const everestGloss = Boolean(options?.everestGloss);
  const group = new THREE.Group();
  const cubies: THREE.Group[] = [];
  const localMaterials: THREE.Material[] = [];
  const localTextures: THREE.Texture[] = [];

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

        if (y === 1) {
          const tileRow = cubeRow * 3 + (z + 1);
          const tileCol = cubeCol * 3 + (x + 1);
          const tex = createTopStickerTexture(
            new Image(),
            tileRow,
            tileCol,
            maxAnisotropy,
            baseCanvas,
            tilePx
          );
          const mat = new THREE.MeshPhysicalMaterial({
            map: tex,
            roughness: everestGloss ? 0.58 : 0.88,
            roughnessMap: shared.stickerRoughTex,
            bumpMap: shared.stickerBumpTex,
            bumpScale: everestGloss ? 0.00028 : 0.0006,
            metalness: 0.0,
            clearcoat: everestGloss ? 0.78 : 0.2,
            clearcoatRoughness: everestGloss ? 0.12 : 0.34,
            envMapIntensity: everestGloss ? 0.68 : 0.62,
          });
          localTextures.push(tex);
          localMaterials.push(mat);

          const tile = new THREE.Mesh(shared.topStickerGeo, mat);
          tile.position.set(0, stickerOffset, 0);
          tile.castShadow = false;
          tile.receiveShadow = true;
          cubieGroup.add(tile);
        }

        if (y === -1) {
          const tile = new THREE.Mesh(shared.stickerGeo, shared.sideMats[faceColors.bottom]);
          tile.position.set(0, -sideStickerOffset, 0);
          tile.rotation.x = Math.PI;
          cubieGroup.add(tile);
        }
        if (z === 1) {
          const tile = new THREE.Mesh(shared.stickerGeo, shared.sideMats[faceColors.front]);
          tile.position.set(0, 0, sideStickerOffset);
          tile.rotation.x = Math.PI / 2;
          tile.receiveShadow = true;
          cubieGroup.add(tile);
        }
        if (z === -1) {
          const tile = new THREE.Mesh(shared.stickerGeo, shared.sideMats[faceColors.back]);
          tile.position.set(0, 0, -sideStickerOffset);
          tile.rotation.x = -Math.PI / 2;
          tile.receiveShadow = true;
          cubieGroup.add(tile);
        }
        if (x === 1) {
          const tile = new THREE.Mesh(shared.stickerGeo, shared.sideMats[faceColors.right]);
          tile.position.set(sideStickerOffset, 0, 0);
          tile.rotation.z = -Math.PI / 2;
          tile.receiveShadow = true;
          cubieGroup.add(tile);
        }
        if (x === -1) {
          const tile = new THREE.Mesh(shared.stickerGeo, shared.sideMats[faceColors.left]);
          tile.position.set(-sideStickerOffset, 0, 0);
          tile.rotation.z = Math.PI / 2;
          tile.receiveShadow = true;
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
