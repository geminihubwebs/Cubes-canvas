import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { StudioBackdrop } from '../types/studio';
import {
  CUBIE_SIZE,
  CUBIE_SPACING,
  CUBE_SIZE,
  createStickerGeometry,
  type SharedCubeResources,
} from './rubiksGeometry';
import {
  STUDIO_ABS_COLORS,
  createMicroBumpTexture,
  createMicroRoughnessTexture,
  createNeonSharedCubeResources,
  type NeonSharedCubeResources,
} from './neonStudio';
import { createSeededRng } from './seededRandom';
import {
  LF_BACKPLATE_THICKNESS,
  LF_BOARD_HEIGHT,
  LF_BOARD_WIDTH,
  LF_COLS,
  LF_LEDGE_DEPTH,
  LF_LEDGE_HEIGHT,
  LF_ROWS,
  LF_STAND_BASE_H,
  LF_STAND_MOUNT_Y,
  LF_TOTAL_CUBES,
} from './longFormChoreography';

/**
 * Draws a crisp 10:15 (2:3) portrait source canvas matching the 30 × 45 front tile mosaic.
 * Always center cover-crops without stretching or distorting the source image.
 */
export function drawPortraitCanvas(img: HTMLImageElement, width = 900, height = 1350): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const iw = img.naturalWidth || img.width || width;
  const ih = img.naturalHeight || img.height || height;
  const targetAspect = width / height;
  const srcAspect = iw / ih;
  let sx = 0, sy = 0, sw = iw, sh = ih;
  if (srcAspect > targetAspect) {
    sw = ih * targetAspect;
    sx = (iw - sw) / 2;
  } else {
    sh = iw / targetAspect;
    sy = (ih - sh) / 2;
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
  return canvas;
}

/**
 * Pure PBR / IBL Studio Environment Lighting (ZERO directional, point, spot, or hemisphere lights).
 * Generates a transparent invisible 360° studio softbox cubemap via PMREMGenerator so every
 * glossy Rubik's sticker, brushed aluminum strut, matte-black easel, and curved cyclorama wall
 * is sculpted evenly in a single physical lighting pass.
 */
export function buildAtlasPbrEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#22262E');

  const disposables: Array<{ dispose: () => void }> = [];

  const makePanel = (
    colorHex: string,
    intensity: number,
    w: number,
    h: number,
    pos: [number, number, number],
    lookAt: [number, number, number]
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const col = new THREE.Color(colorHex).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
    disposables.push(geo, mat);
  };

  // Large overhead diffused silk softbox
  makePanel('#FFFDF8', 2.45, 22, 22, [0, 14, 2], [0, 0, 0]);
  // Front-left warm key softbox
  makePanel('#FFF7EA', 2.0, 16, 14, [-12, 8, 12], [0, 2, 0]);
  // Front-right neutral-cool fill softbox
  makePanel('#DCEBFF', 1.35, 16, 14, [13, 7, 11], [0, 2, 0]);
  // Front gentle flat fill so front Rubik's portrait tiles stay evenly legible
  makePanel('#FFFFFF', 1.05, 18, 10, [0, 4, 16], [0, 3, 0]);
  // Rear twin rim light strips to sculpt brushed aluminum struts & black easel silhouette
  makePanel('#F2F7FF', 1.75, 6, 16, [-9, 8, -12], [0, 3, 0]);
  makePanel('#FFF6E8', 1.65, 6, 16, [9, 8, -12], [0, 3, 0]);
  // Subtle lower bounce ring mimicking studio floor return
  makePanel('#6B5A58', 0.65, 26, 26, [0, -8, 0], [0, 0, 0]);

  // Subtle surrounding neutral studio shell so metallic reflections never hit hard black seams
  const shellGeo = new THREE.SphereGeometry(28, 24, 16);
  const shellMat = new THREE.MeshBasicMaterial({ color: '#3A404B', side: THREE.BackSide });
  envScene.add(new THREE.Mesh(shellGeo, shellMat));
  disposables.push(shellGeo, shellMat);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envTex = pmrem.fromScene(envScene, 0.045).texture;
  pmrem.dispose();
  disposables.forEach((d) => d.dispose());
  return envTex;
}

export interface AtlasLightingRig {
  lights: THREE.Light[];
  dispose: () => void;
}

/**
 * Calibrated 3-point photographic softbox directional lighting rig for Atlas.
 * Preserves the pure #000000 sky void and deep dark-red infinite floor while sculpting
 * beveled Rubik's stickers, dark satin charcoal easel edges, and the anodized metallic stand
 * with the same dimensional polish as Neon, Everest, Prism, and Swiss.
 */
export function setupAtlasLightingRig(scene: THREE.Scene): AtlasLightingRig {
  const lights: THREE.Light[] = [];

  // Controlled subtle cool-sky / deep-crimson bounce (prevents milky grey lift on dark armor & floor)
  const hemi = new THREE.HemisphereLight('#D8E4F8', '#2A0B0B', 0.22);
  scene.add(hemi);
  lights.push(hemi);

  // Soft warm front-right key light carving crisp beveled sticker facets without washing blacks
  const keyLight = new THREE.DirectionalLight('#FFF5E4', 0.95);
  keyLight.position.set(16, 20, 14);
  scene.add(keyLight);
  lights.push(keyLight);

  // Cool rear-left edge rim light separating metallic stand & easel edges from the pure black void
  const rimLight = new THREE.DirectionalLight('#DCEBFF', 0.52);
  rimLight.position.set(-16, 15, -18);
  scene.add(rimLight);
  lights.push(rimLight);

  // Gentle opposite fill preserving dimensional shadow contrast on vertical tiles
  const fillLight = new THREE.DirectionalLight('#EEF4FF', 0.16);
  fillLight.position.set(-16, 10, 12);
  scene.add(fillLight);
  lights.push(fillLight);

  // Delicate low front bounce card revealing the easel bottom ledge & stand hooks
  const frontBounce = new THREE.DirectionalLight('#F2F6FC', 0.1);
  frontBounce.position.set(2, 3.5, 22);
  scene.add(frontBounce);
  lights.push(frontBounce);

  return {
    lights,
    dispose: () => {
      lights.forEach((l) => scene.remove(l));
    },
  };
}

/**
 * Helper to create a beveled aluminum plate shape with rounded outer corners and optional inner cutouts.
 */
function createRoundedCutoutPlateGeometry(
  width: number,
  depth: number,
  thickness: number,
  outerRadius: number,
  holes: Array<{ cx: number; cz: number; w: number; d: number; r: number }>
): THREE.BufferGeometry {
  const hw = width / 2;
  const hd = depth / 2;
  const r = Math.min(outerRadius, hw * 0.45, hd * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  for (const h of holes) {
    const hhw = h.w / 2;
    const hhd = h.d / 2;
    const hr = Math.min(h.r, hhw * 0.45, hhd * 0.45);
    const hole = new THREE.Path();
    hole.moveTo(h.cx - hhw + hr, h.cz - hhd);
    hole.lineTo(h.cx + hhw - hr, h.cz - hhd);
    hole.quadraticCurveTo(h.cx + hhw, h.cz - hhd, h.cx + hhw, h.cz - hhd + hr);
    hole.lineTo(h.cx + hhw, h.cz + hhd - hr);
    hole.quadraticCurveTo(h.cx + hhw, h.cz + hhd, h.cx + hhw - hr, h.cz + hhd);
    hole.lineTo(h.cx - hhw + hr, h.cz + hhd);
    hole.quadraticCurveTo(h.cx - hhw, h.cz + hhd, h.cx - hhw, h.cz + hhd - hr);
    hole.lineTo(h.cx - hhw, h.cz - hhd + hr);
    hole.quadraticCurveTo(h.cx - hhw, h.cz - hhd, h.cx - hhw + hr, h.cz - hhd);
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.04,
    bevelThickness: 0.035,
    curveSegments: 8,
  });
  // Lay flat on XZ plane with bottom face resting cleanly at y = 0
  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();
  const minY = geo.boundingBox!.min.y;
  geo.translate(0, -minY, 0);
  geo.computeVertexNormals();
  return geo;
}

export interface LaptopRiserStandRig {
  root: THREE.Group;       // Sits flush on floor y = 0
  deckPivot: THREE.Group;  // Hinged at (0, LF_STAND_MOUNT_Y, 0); tilts backward 0° -> 16°
  boardMount: THREE.Group; // Plug-in slot on the upper deck directly inside the front retention hooks
  setTilt: (tiltRad: number) => void;
  setBackdropColor: (backdrop: StudioBackdrop) => void;
  dispose: () => void;
}

const DEFAULT_ATLAS_STAND_BACKDROP: StudioBackdrop = {
  name: 'Iron Man Red',
  topHex: '#4A0909',
  bottomHex: '#721111',
  reflectiveFloor: true,
};

/**
 * Derives a deep dark anodized metallic stand color matching the active studio backdrop hue,
 * tuned significantly darker than the floor so the stand pops crisply off the ground while
 * gleaming with subtle metallic highlights in that same hue family.
 */
function deriveStandMetallicColors(backdrop: StudioBackdrop): {
  bodyColor: THREE.Color;
  pinColor: THREE.Color;
} {
  const top = new THREE.Color(backdrop.topHex);
  const bot = new THREE.Color(backdrop.bottomHex);
  const topHsl = { h: 0, s: 0, l: 0 };
  const botHsl = { h: 0, s: 0, l: 0 };
  top.getHSL(topHsl);
  bot.getHSL(botHsl);

  const avgL = (topHsl.l + botHsl.l) * 0.5;
  const hue = topHsl.h;
  const isNeutral = topHsl.s < 0.08 && botHsl.s < 0.08;

  // Darker backdrop -> near-black tinted metal; brighter backdrop -> deep dark anodized metal
  const bodyL = isNeutral
    ? Math.min(0.18, Math.max(0.055, avgL * 0.25))
    : Math.min(0.145, Math.max(0.065, avgL * 0.36));
  const bodyS = isNeutral ? Math.min(0.14, topHsl.s) : Math.min(0.86, Math.max(0.55, topHsl.s * 1.08));

  const bodyColor = new THREE.Color().setHSL(hue, bodyS, bodyL);
  const pinColor = new THREE.Color().setHSL(hue, bodyS * 0.45, Math.min(0.32, bodyL + 0.14));
  return { bodyColor, pinColor };
}

/**
 * Builds a tall, engineered dark metallic dual-arm laptop riser stand inspired by the
 * user's reference photo:
 * - Wide open-frame beveled metallic base plate resting flush on y = 0 with rubber feet
 * - Twin tall angled beveled lift arms with machined hinge knuckles lifting the easel far off the floor
 * - Sleek solid beveled upper cradle deck with dark silicone anti-slip strips
 * - Dual curved front retention hooks securely holding the bottom ledge of the tall easel
 */
export function buildLaptopRiserStand(
  initialBackdrop: StudioBackdrop = DEFAULT_ATLAS_STAND_BACKDROP
): LaptopRiserStandRig {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const brushedAlumMat = new THREE.MeshPhysicalMaterial({
    color: '#3E0606',
    metalness: 0.88,
    roughness: 0.28,
    clearcoat: 0.28,
    clearcoatRoughness: 0.26,
    envMapIntensity: 0.78,
    reflectivity: 0.8,
  });
  const chromePinMat = new THREE.MeshStandardMaterial({
    color: '#6E2B2B',
    metalness: 0.92,
    roughness: 0.22,
    envMapIntensity: 0.78,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: '#1A1D22',
    metalness: 0.05,
    roughness: 0.82,
  });
  mats.push(brushedAlumMat, chromePinMat, rubberMat);

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };

  // 1. Wide open-frame contoured base plate sitting flush at y = 0 (widened for the 10×15 easel)
  const baseW = 10.2;
  const baseD = 7.6;
  const baseGeo = trackGeo(
    createRoundedCutoutPlateGeometry(baseW, baseD, LF_STAND_BASE_H - 0.07, 0.65, [
      { cx: 0, cz: 0.05, w: 3.8, d: 3.9, r: 0.32 },
      { cx: -3.45, cz: -0.35, w: 1.45, d: 1.7, r: 0.22 },
      { cx: 3.45, cz: -0.35, w: 1.45, d: 1.7, r: 0.22 },
    ])
  );
  const basePlate = new THREE.Mesh(baseGeo, brushedAlumMat);
  basePlate.position.set(0, 0.04, -1.55);
  root.add(basePlate);

  // Four low-profile dark silicone corner feet resting flush at y = 0
  const footPadGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.46, 0.045, 20));
  const footCoords: Array<[number, number]> = [
    [-4.2, 1.42],
    [4.2, 1.42],
    [-4.2, -4.52],
    [4.2, -4.52],
  ];
  for (const [fx, fz] of footCoords) {
    const pad = new THREE.Mesh(footPadGeo, rubberMat);
    pad.position.set(fx, 0.0225, fz);
    root.add(pad);
  }

  // Helper to orient a beveled beam cleanly between two 3D hinge points
  const addStrutBetween = (
    a: THREE.Vector3,
    b: THREE.Vector3,
    width: number,
    thickness: number,
    mat: THREE.Material
  ): THREE.Mesh => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const g = trackGeo(new RoundedBoxGeometry(width, len, thickness, 2, Math.min(width, thickness) * 0.22));
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.copy(mid);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    root.add(mesh);
    return mesh;
  };

  // Reusable hinge knuckle + chrome axle pin builder
  const knuckleOuterGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.66, 20));
  knuckleOuterGeo.rotateZ(Math.PI / 2);
  const pinCapGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.82, 16));
  pinCapGeo.rotateZ(Math.PI / 2);
  const addHinge = (pos: THREE.Vector3, scale = 1) => {
    const hGroup = new THREE.Group();
    hGroup.position.copy(pos);
    hGroup.scale.setScalar(scale);
    const barrel = new THREE.Mesh(knuckleOuterGeo, brushedAlumMat);
    const pin = new THREE.Mesh(pinCapGeo, chromePinMat);
    hGroup.add(barrel, pin);
    root.add(hGroup);
  };

  // 2. Twin tall main dark-metallic lift arms (rear base -> elevated cradle deck hinge)
  const armX = 3.45;
  const lowerRearL = new THREE.Vector3(-armX, LF_STAND_BASE_H + 0.24, -4.05);
  const lowerRearR = new THREE.Vector3(armX, LF_STAND_BASE_H + 0.24, -4.05);
  const upperDeckL = new THREE.Vector3(-armX, LF_STAND_MOUNT_Y - 0.12, -1.05);
  const upperDeckR = new THREE.Vector3(armX, LF_STAND_MOUNT_Y - 0.12, -1.05);

  addHinge(lowerRearL, 1.05);
  addHinge(lowerRearR, 1.05);
  addHinge(upperDeckL, 0.95);
  addHinge(upperDeckR, 0.95);

  addStrutBetween(lowerRearL, upperDeckL, 0.44, 0.36, brushedAlumMat);
  addStrutBetween(lowerRearR, upperDeckR, 0.44, 0.36, brushedAlumMat);

  // Mid-height lateral stabilizer bar bracing both twin lift arms
  const braceL = lowerRearL.clone().lerp(upperDeckL, 0.54);
  const braceR = lowerRearR.clone().lerp(upperDeckR, 0.54);
  addStrutBetween(braceL, braceR, 0.34, 0.26, brushedAlumMat);

  // Secondary rear diagonal brace bars for high structural authenticity
  const rearLowerMidL = new THREE.Vector3(-armX, LF_STAND_BASE_H + 0.22, -0.55);
  const rearLowerMidR = new THREE.Vector3(armX, LF_STAND_BASE_H + 0.22, -0.55);
  addHinge(rearLowerMidL, 0.72);
  addHinge(rearLowerMidR, 0.72);
  addStrutBetween(rearLowerMidL, braceL, 0.24, 0.22, chromePinMat);
  addStrutBetween(rearLowerMidR, braceR, 0.24, 0.22, chromePinMat);

  // 3. Elevated tilting upper cradle deck (rotates around (0, LF_STAND_MOUNT_Y, 0))
  // Sleek solid beveled deck — widened cleanly for the 10×15 easel!
  const deckPivot = new THREE.Group();
  deckPivot.position.set(0, LF_STAND_MOUNT_Y, 0);
  root.add(deckPivot);

  const deckW = 9.9;
  const deckD = 4.3;
  const deckThick = 0.22;
  const deckGroup = new THREE.Group();
  deckGroup.position.set(0, -0.1, -0.55);
  deckPivot.add(deckGroup);

  const deckPlateGeo = trackGeo(new RoundedBoxGeometry(deckW, deckThick, deckD, 3, 0.06));
  const deckPlate = new THREE.Mesh(deckPlateGeo, brushedAlumMat);
  deckPlate.position.set(0, -deckThick / 2, 0);
  deckGroup.add(deckPlate);

  // Dark silicone anti-slip strips along left and right rails of the cradle deck
  const stripGeo = trackGeo(new RoundedBoxGeometry(0.48, 0.06, deckD * 0.72, 2, 0.02));
  for (const sx of [-deckW / 2 + 0.72, deckW / 2 - 0.72]) {
    const strip = new THREE.Mesh(stripGeo, rubberMat);
    strip.position.set(sx, 0.035, 0);
    deckGroup.add(strip);
  }

  // Subtle center matte silicone rest pad strip for tactile metallic/rubber contrast
  const centerPadGeo = trackGeo(new RoundedBoxGeometry(6.2, 0.045, deckD * 0.56, 2, 0.02));
  const centerPad = new THREE.Mesh(centerPadGeo, rubberMat);
  centerPad.position.set(0, 0.026, 0.15);
  deckGroup.add(centerPad);

  // Dual curved rubber-tipped front retention hooks wrapping cleanly in front of the easel ledge
  const hookArmGeo = trackGeo(new RoundedBoxGeometry(0.68, 0.16, 1.65, 2, 0.04));
  const hookUpGeo = trackGeo(new RoundedBoxGeometry(0.68, 0.56, 0.22, 2, 0.06));
  const hookCapGeo = trackGeo(new RoundedBoxGeometry(0.74, 0.22, 0.3, 2, 0.06));

  for (const hx of [-3.25, 3.25]) {
    const hookArm = new THREE.Mesh(hookArmGeo, brushedAlumMat);
    hookArm.position.set(hx, -0.02, 1.48);
    deckPivot.add(hookArm);

    const hookUp = new THREE.Mesh(hookUpGeo, brushedAlumMat);
    hookUp.position.set(hx, 0.22, 1.38);
    deckPivot.add(hookUp);

    const hookCap = new THREE.Mesh(hookCapGeo, rubberMat);
    hookCap.position.set(hx, 0.44, 1.38);
    deckPivot.add(hookCap);
  }

  // Tall rear spine cradle brackets rising up to ~half the height of the 10×15 easel (~7.4 units)
  const backBracketGeo = trackGeo(new RoundedBoxGeometry(0.6, 7.5, 0.26, 2, 0.045));
  for (const bx of [-3.05, 3.05]) {
    const bracket = new THREE.Mesh(backBracketGeo, brushedAlumMat);
    bracket.position.set(bx, 3.65, -LF_BACKPLATE_THICKNESS - 0.14);
    deckPivot.add(bracket);
  }
  // Horizontal spine stabilizer crossbar tying the taller rear brackets firmly together
  const backCrossGeo = trackGeo(new RoundedBoxGeometry(6.7, 0.42, 0.24, 2, 0.04));
  const backCross = new THREE.Mesh(backCrossGeo, brushedAlumMat);
  backCross.position.set(0, 5.45, -LF_BACKPLATE_THICKNESS - 0.14);
  deckPivot.add(backCross);

  // Exact mounting slot on the stand's elevated pivot (bottom of easel rests flush at local y = 0!)
  const boardMount = new THREE.Group();
  deckPivot.add(boardMount);

  const setBackdropColor = (backdrop: StudioBackdrop) => {
    const { bodyColor, pinColor } = deriveStandMetallicColors(backdrop);
    brushedAlumMat.color.copy(bodyColor);
    chromePinMat.color.copy(pinColor);
  };
  setBackdropColor(initialBackdrop);

  const setTilt = (tiltRad: number) => {
    // Tilt easel & cradle deck backward cleanly around X at (0, LF_STAND_MOUNT_Y, 0)
    deckPivot.rotation.x = tiltRad * -1;
  };
  setTilt(0);

  return {
    root,
    deckPivot,
    boardMount,
    setTilt,
    setBackdropColor,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

export interface EaselBoardRig {
  group: THREE.Group; // Bottom front hinge line sits at local (0, 0, 0)
  dispose: () => void;
}

/**
 * Modular 9×16 Matte Charcoal-Black Easel Board (no kickstand, no top/side walls):
 * - Thin flat matte charcoal-black backing plate (exact satin gloss finish matching Shorts tray)
 * - Solid bottom resting shelf/ledge holding all 9 columns of Rubik's cubes upright
 * - Subtle low front retention lip along the bottom edge (never blocks bottom stickers)
 * - Rear brushed-aluminum spine mounting rail that locks cleanly onto the laptop riser stand
 */
export function buildAtlasEaselBoard(): EaselBoardRig {
  const group = new THREE.Group();

  const easelRoughTex = createMicroRoughnessTexture(0.56, 0.14, 256, 6113, 3);
  const easelBumpTex = createMicroBumpTexture(256, 6199, 4);

  const matteBlackMat = new THREE.MeshPhysicalMaterial({
    color: '#191D24', // Rich deep dark satin charcoal ABS matching Shorts tray under vertical lighting
    roughness: 0.9, // Multiplied by easelRoughTex (~0.50 effective satin charcoal ABS)
    roughnessMap: easelRoughTex,
    bumpMap: easelBumpTex,
    bumpScale: 0.0011,
    metalness: 0.03,
    clearcoat: 0.12,
    clearcoatRoughness: 0.36,
    envMapIntensity: 0.45,
  });

  const spineAlumMat = new THREE.MeshStandardMaterial({
    color: '#A9B1BC',
    metalness: 0.85,
    roughness: 0.28,
  });

  const frameW = LF_BOARD_WIDTH + 0.16;
  const frameH = LF_BOARD_HEIGHT + LF_LEDGE_HEIGHT + 0.08;

  // Main plain flat backplate (front face sits strictly at local z = 0)
  const plateGeo = new RoundedBoxGeometry(frameW, frameH, LF_BACKPLATE_THICKNESS, 3, 0.045);
  const plate = new THREE.Mesh(plateGeo, matteBlackMat);
  plate.position.set(0, frameH / 2, -LF_BACKPLATE_THICKNESS / 2);
  group.add(plate);

  // Solid bottom ledge/shelf supporting all 9 columns upright (top surface at local y = LF_LEDGE_HEIGHT)
  const ledgeGeo = new RoundedBoxGeometry(frameW, LF_LEDGE_HEIGHT, LF_LEDGE_DEPTH + LF_BACKPLATE_THICKNESS, 3, 0.032);
  const ledge = new THREE.Mesh(ledgeGeo, matteBlackMat);
  ledge.position.set(0, LF_LEDGE_HEIGHT / 2, (LF_LEDGE_DEPTH - LF_BACKPLATE_THICKNESS) / 2);
  group.add(ledge);

  // Subtle low front retention lip along the bottom edge (never blocks bottom stickers)
  const lipGeo = new RoundedBoxGeometry(frameW, 0.09, 0.055, 2, 0.015);
  const lip = new THREE.Mesh(lipGeo, matteBlackMat);
  lip.position.set(0, LF_LEDGE_HEIGHT + 0.045, CUBE_SIZE + 0.055);
  group.add(lip);

  // Clean rear horizontal mounting rail & twin vertical spine channels tying into the riser stand brackets
  const railGeo = new RoundedBoxGeometry(frameW * 0.72, 0.36, 0.14, 2, 0.03);
  const lowerRail = new THREE.Mesh(railGeo, spineAlumMat);
  lowerRail.position.set(0, 2.2, -LF_BACKPLATE_THICKNESS - 0.05);
  group.add(lowerRail);

  const upperRail = new THREE.Mesh(railGeo, spineAlumMat);
  upperRail.position.set(0, 6.85, -LF_BACKPLATE_THICKNESS - 0.05);
  group.add(upperRail);

  return {
    group,
    dispose: () => {
      plateGeo.dispose();
      ledgeGeo.dispose();
      lipGeo.dispose();
      railGeo.dispose();
      easelRoughTex.dispose();
      easelBumpTex.dispose();
      matteBlackMat.dispose();
      spineAlumMat.dispose();
    },
  };
}

/** Generates a crisp layered studio grounded contact shadow texture (tight base footprint + soft rear cast falloff) */
function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Broad soft ambient occlusion cast gently behind the tilted 9×16 easel
  const broadGrad = ctx.createRadialGradient(size * 0.5, size * 0.42, size * 0.05, size * 0.5, size * 0.44, size * 0.48);
  broadGrad.addColorStop(0, 'rgba(0,0,0,0.48)');
  broadGrad.addColorStop(0.5, 'rgba(0,0,0,0.22)');
  broadGrad.addColorStop(1, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = broadGrad;
  ctx.fillRect(0, 0, size, size);

  // Tight deeper grounded shadow directly underneath the metallic base plate & rubber feet
  ctx.save();
  ctx.translate(size * 0.5, size * 0.52);
  ctx.scale(1.08, 0.78);
  const coreGrad = ctx.createRadialGradient(0, 0, size * 0.04, 0, 0, size * 0.28);
  coreGrad.addColorStop(0, 'rgba(0,0,0,0.78)');
  coreGrad.addColorStop(0.65, 'rgba(0,0,0,0.42)');
  coreGrad.addColorStop(1, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface AtlasStudioEnvironmentRig {
  group: THREE.Group;
  updateBackdrop: (backdrop: StudioBackdrop) => void;
  dispose: () => void;
}

/**
 * Effectively infinite flat satin-gloss PBR studio floor with zero wall —
 * open horizon into a pure black void while preserving full PBR softbox lighting & grounded shadows.
 */
export function buildAtlasStudioEnvironment(
  initialBackdrop: StudioBackdrop
): AtlasStudioEnvironmentRig {
  const group = new THREE.Group();

  // Effectively infinite flat floor plane stretching past the horizon (12,000 × 12,000 units)
  const floorGeo = new THREE.PlaneGeometry(12000, 12000, 1, 1);
  floorGeo.rotateX(-Math.PI / 2);

  const floorMat = new THREE.MeshPhysicalMaterial({
    color: initialBackdrop.bottomHex,
    roughness: 0.86,
    metalness: 0.0,
    clearcoat: 0.0,
    envMapIntensity: 0.18,
    reflectivity: 0.25,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = -0.004;
  group.add(floorMesh);

  // Rich layered studio contact shadow directly under the metallic base plate & tilted 10×15 easel
  const shadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(26, 22);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.82,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.set(0, 0.005, -2.35);
  group.add(shadowMesh);

  const updateBackdrop = (backdrop: StudioBackdrop) => {
    floorMat.color.set(backdrop.bottomHex);
  };
  updateBackdrop(initialBackdrop);

  return {
    group,
    updateBackdrop,
    dispose: () => {
      floorGeo.dispose();
      floorMat.dispose();
      shadowTex.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
    },
  };
}

export interface FrontCubeRig {
  group: THREE.Group;
  cubies: THREE.Group[];
  setTargetTile: (gridRow: number, col: number) => void;
  dispose: () => void;
}

type AtlasSideFace = 'top' | 'bottom' | 'right' | 'left' | 'back';

const SOLVED_SIDE_KEYS: Array<keyof SharedCubeResources['sideMats']> = [
  'red',
  'white',
  'yellow',
  'blue',
  'green',
];

/**
 * Exact same deterministic per-cube 5-color Fisher-Yates permutation used by Shorts
 * `buildRubiksCube` so every non-front face on every cube is one crisp solid solved color.
 */
function getAtlasCubeFaceColors(
  seed: number,
  gridRow: number,
  col: number
): Record<AtlasSideFace, keyof SharedCubeResources['sideMats']> {
  const rng = createSeededRng(
    ((seed >>> 0) ^ Math.imul(gridRow + 11, 73856093) ^ Math.imul(col + 23, 19349663)) >>> 0
  );
  const shuffled = [...SOLVED_SIDE_KEYS];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return {
    top: shuffled[0],
    bottom: shuffled[1],
    right: shuffled[2],
    left: shuffled[3],
    back: shuffled[4],
  };
}

/**
 * Reusable single full 3×3×3 Rubik's cube rig with the portrait image strictly on the +Z FRONT face
 * and solid per-face solved speedcube colors on the other 5 sides matching the Shorts templates.
 * When `applySolvePose` twists its real 3×3×3 cubies, the hero cube visibly starts scrambled and
 * solves straight back into those exact matching solid faces!
 */
export function buildFrontHeroCubeRig(
  shared: NeonSharedCubeResources,
  atlasTex: THREE.CanvasTexture,
  seed: number
): FrontCubeRig {
  const group = new THREE.Group();
  const cubies: THREE.Group[] = [];
  const frontMeshes: THREE.Mesh[] = [];
  const frontStickerGeos: THREE.BufferGeometry[] = [];
  const sideStickerMeshesByFace: Record<AtlasSideFace, THREE.Mesh[]> = {
    top: [],
    bottom: [],
    right: [],
    left: [],
    back: [],
  };

  const frontMat = new THREE.MeshPhysicalMaterial({
    map: atlasTex,
    roughness: 0.84, // x stickerRoughTex (~0.35 rich satin photo tile finish)
    roughnessMap: shared.stickerRoughTex,
    bumpMap: shared.stickerBumpTex,
    bumpScale: 0.0006,
    metalness: 0.0,
    clearcoat: 0.16,
    clearcoatRoughness: 0.32,
    envMapIntensity: 0.32,
  });

  // Front sticker geometry facing +Z (rotate top +Y geometry by +90° around X)
  const makeFrontStickerGeo = () => {
    const g = createStickerGeometry(CUBIE_SIZE * 0.848, 0.042, 0.011, {
      depth: 0.0065,
      bevelSegments: 4,
      bevelSize: 0.01,
      bevelThickness: 0.0062,
      curveSegments: 8,
    });
    g.rotateX(Math.PI / 2);
    return g;
  };

  const baseSideSticker = createStickerGeometry();
  const sideOffset = CUBIE_SIZE / 2 + 0.0012;

  const addSideSticker = (
    parent: THREE.Group,
    face: AtlasSideFace,
    pos: [number, number, number],
    rot: [number, number, number]
  ) => {
    const m = new THREE.Mesh(baseSideSticker, shared.sideMats.white);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    parent.add(m);
    sideStickerMeshesByFace[face].push(m);
  };

  // Strict ordering matching buildSolvePlan: x (-1..1), y (-1..1), z (-1..1)
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        const cubie = new THREE.Group();
        cubie.position.set(x * CUBIE_SPACING, y * CUBIE_SPACING, z * CUBIE_SPACING);
        const body = new THREE.Mesh(shared.cubieGeo, shared.plasticMat);
        cubie.add(body);

        // +Z Front image tile (only outer front layer z === +1)
        if (z === 1) {
          const g = makeFrontStickerGeo();
          frontStickerGeos.push(g);
          const fMesh = new THREE.Mesh(g, frontMat);
          fMesh.position.set(0, 0, CUBIE_SIZE / 2 + 0.0014);
          fMesh.userData = { cx: x, cy: y };
          cubie.add(fMesh);
          frontMeshes.push(fMesh);
        }
        // Remaining 5 outer sides get solid per-face solved colors updated per target tile
        if (z === -1) addSideSticker(cubie, 'back', [0, 0, -sideOffset], [-Math.PI / 2, 0, 0]);
        if (y === 1) addSideSticker(cubie, 'top', [0, sideOffset, 0], [0, 0, 0]);
        if (y === -1) addSideSticker(cubie, 'bottom', [0, -sideOffset, 0], [Math.PI, 0, 0]);
        if (x === 1) addSideSticker(cubie, 'right', [sideOffset, 0, 0], [0, 0, -Math.PI / 2]);
        if (x === -1) addSideSticker(cubie, 'left', [-sideOffset, 0, 0], [0, 0, Math.PI / 2]);

        group.add(cubie);
        cubies.push(cubie);
      }
    }
  }

  const totalColsTiles = LF_COLS * 3;
  const totalRowsTiles = LF_ROWS * 3;

  const setTargetTile = (gridRow: number, col: number) => {
    const faceColors = getAtlasCubeFaceColors(seed, gridRow, col);
    (Object.keys(sideStickerMeshesByFace) as AtlasSideFace[]).forEach((face) => {
      const mat = shared.sideMats[faceColors[face]];
      for (const mesh of sideStickerMeshesByFace[face]) {
        mesh.material = mat;
      }
    });

    for (const mesh of frontMeshes) {
      const cx = mesh.userData.cx as number; // -1, 0, +1 (left to right)
      const cy = mesh.userData.cy as number; // +1 = top row, -1 = bottom row
      const tileCol = col * 3 + (cx + 1);
      const tileRowFromTop = gridRow * 3 + (1 - cy);

      const u0 = tileCol / totalColsTiles;
      const u1 = (tileCol + 1) / totalColsTiles;
      const vTop = 1 - tileRowFromTop / totalRowsTiles;
      const vBot = 1 - (tileRowFromTop + 1) / totalRowsTiles;

      const geo = mesh.geometry;
      geo.computeBoundingBox();
      const box = geo.boundingBox!;
      const spanX = box.max.x - box.min.x || 1;
      const spanY = box.max.y - box.min.y || 1;
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const px = (pos.getX(i) - box.min.x) / spanX;
        const py = (pos.getY(i) - box.min.y) / spanY;
        uv.setXY(i, u0 + px * (u1 - u0), vBot + py * (vTop - vBot));
      }
      uv.needsUpdate = true;
    }
  };

  return {
    group,
    cubies,
    setTargetTile,
    dispose: () => {
      frontStickerGeos.forEach((g) => g.dispose());
      baseSideSticker.dispose();
      frontMat.dispose();
    },
  };
}

/**
 * High-performance 144-cube (9×16) standing mosaic rig:
 * - Shares a single 9:16 portrait CanvasTexture across all 144 front cube faces (crisp beveled tiles!)
 * - Uses randomized classic speedcube colors on every non-front face (top, bottom, left, right, back)
 * - Uses ultra-lightweight grouped meshes per cube so 144 cubes animate smoothly at 60 FPS everywhere
 */
export interface AtlasMosaicRig {
  group: THREE.Group;
  cubes: THREE.Group[]; // length 144, index = gridRow * 9 + col
  heroRig: FrontCubeRig;
  dispose: () => void;
}

export function buildAtlasMosaicRig(
  portraitCanvas: HTMLCanvasElement,
  maxAnisotropy: number,
  seed: number
): AtlasMosaicRig {
  const shared = createNeonSharedCubeResources();
  const group = new THREE.Group();
  const cubes: THREE.Group[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];

  const atlasTex = new THREE.CanvasTexture(portraitCanvas);
  atlasTex.colorSpace = THREE.SRGBColorSpace;
  atlasTex.anisotropy = Math.min(16, maxAnisotropy);
  atlasTex.minFilter = THREE.LinearMipmapLinearFilter;
  atlasTex.magFilter = THREE.LinearFilter;
  atlasTex.generateMipmaps = true;
  atlasTex.needsUpdate = true;

  const frontMat = new THREE.MeshPhysicalMaterial({
    map: atlasTex,
    roughness: 0.84, // x stickerRoughTex (~0.35 rich satin photo tile finish)
    roughnessMap: shared.stickerRoughTex,
    bumpMap: shared.stickerBumpTex,
    bumpScale: 0.0006,
    metalness: 0.0,
    clearcoat: 0.16,
    clearcoatRoughness: 0.32,
    envMapIntensity: 0.32,
  });

  // Exact full-size cube body with crisp micro-bevel so stacked rows seal dead-flush with zero peeking gap!
  const bodyBlockGeo = new RoundedBoxGeometry(CUBE_SIZE, CUBE_SIZE, CUBE_SIZE, 2, 0.012);
  const frontStickerBase = createStickerGeometry(CUBIE_SIZE * 0.848, 0.042, 0.011, {
    depth: 0.006,
    bevelSegments: 2,
    bevelSize: 0.009,
    bevelThickness: 0.0055,
    curveSegments: 5,
  });
  frontStickerBase.rotateX(Math.PI / 2);

  // Slightly inset side stickers so bright side colors stay strictly inside the flush seam boundary
  const sideStickerGeo = new THREE.PlaneGeometry(CUBIE_SIZE * 0.78, CUBIE_SIZE * 0.78);
  disposableGeos.push(bodyBlockGeo, frontStickerBase, sideStickerGeo);

  // Use a single reusable geometry for all 9 front tiles per cube, merged cleanly with atlas UVs!
  const basePos = frontStickerBase.attributes.position;
  const baseNorm = frontStickerBase.attributes.normal;
  const baseCount = basePos.count;

  const totalColsTiles = LF_COLS * 3;
  const totalRowsTiles = LF_ROWS * 3;
  frontStickerBase.computeBoundingBox();
  const sBox = frontStickerBase.boundingBox!;
  const sSpanX = sBox.max.x - sBox.min.x || 1;
  const sSpanY = sBox.max.y - sBox.min.y || 1;

  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _v = new THREE.Vector3();
  const _s = new THREE.Vector3(1, 1, 1);

  const sideDefs: Array<{ face: AtlasSideFace; normal: [number, number, number]; rot: [number, number, number] }> = [
    { face: 'top', normal: [0, 1, 0], rot: [-Math.PI / 2, 0, 0] },     // Top (+Y)
    { face: 'bottom', normal: [0, -1, 0], rot: [Math.PI / 2, 0, 0] },  // Bottom (-Y)
    { face: 'right', normal: [1, 0, 0], rot: [0, Math.PI / 2, 0] },    // Right (+X)
    { face: 'left', normal: [-1, 0, 0], rot: [0, -Math.PI / 2, 0] },   // Left (-X)
    { face: 'back', normal: [0, 0, -1], rot: [0, Math.PI, 0] },        // Back (-Z)
  ];

  const sideColorHex: Record<keyof SharedCubeResources['sideMats'], THREE.Color> = {
    red: new THREE.Color(STUDIO_ABS_COLORS.red),
    orange: new THREE.Color(STUDIO_ABS_COLORS.orange),
    yellow: new THREE.Color(STUDIO_ABS_COLORS.yellow),
    green: new THREE.Color(STUDIO_ABS_COLORS.green),
    blue: new THREE.Color(STUDIO_ABS_COLORS.blue),
    white: new THREE.Color(STUDIO_ABS_COLORS.white),
  };

  const vertexColorSideMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.9, // x stickerRoughTex (~0.38 semi-gloss molded ABS matching Shorts)
    roughnessMap: shared.stickerRoughTex,
    bumpMap: shared.stickerBumpTex,
    bumpScale: 0.00075,
    metalness: 0.0,
    clearcoat: 0.18,
    clearcoatRoughness: 0.34,
    envMapIntensity: 0.56,
  });

  // Template non-indexed side quad vertices for merging 45 side stickers into 1 single draw call per cube!
  const quadNonIdx = sideStickerGeo.toNonIndexed();
  const qPos = quadNonIdx.attributes.position;
  const qNorm = quadNonIdx.attributes.normal;
  const qCount = qPos.count;

  // Flush against cube body (strictly inside LF_CUBE_STEP / 2 = CUBE_SIZE / 2 + 0.00025 -> zero clipping!)
  const halfCube = CUBE_SIZE / 2 + 0.0002;

  for (let gridRow = 0; gridRow < LF_ROWS; gridRow++) {
    for (let col = 0; col < LF_COLS; col++) {
      const cubeGroup = new THREE.Group();

      // 1. Matte black rounded cube body
      const body = new THREE.Mesh(bodyBlockGeo, shared.plasticMat);
      cubeGroup.add(body);

      // 2. Merged 9 beveled front image tiles (+Z face) referencing the shared 9:16 portrait atlas
      const posArr = new Float32Array(baseCount * 9 * 3);
      const normArr = new Float32Array(baseCount * 9 * 3);
      const uvArr = new Float32Array(baseCount * 9 * 2);

      let tileCursor = 0;
      for (let cy = 1; cy >= -1; cy--) {
        for (let cx = -1; cx <= 1; cx++) {
          const tileCol = col * 3 + (cx + 1);
          const tileRowFromTop = gridRow * 3 + (1 - cy);
          const u0 = tileCol / totalColsTiles;
          const u1 = (tileCol + 1) / totalColsTiles;
          const vTop = 1 - tileRowFromTop / totalRowsTiles;
          const vBot = 1 - (tileRowFromTop + 1) / totalRowsTiles;
          const ox = cx * CUBIE_SPACING;
          const oy = cy * CUBIE_SPACING;
          const oz = CUBE_SIZE / 2 - 0.003;

          for (let i = 0; i < baseCount; i++) {
            const dst = tileCursor * baseCount + i;
            const lx = basePos.getX(i);
            const ly = basePos.getY(i);
            const lz = basePos.getZ(i);
            posArr[dst * 3] = lx + ox;
            posArr[dst * 3 + 1] = ly + oy;
            posArr[dst * 3 + 2] = lz + oz;
            normArr[dst * 3] = baseNorm.getX(i);
            normArr[dst * 3 + 1] = baseNorm.getY(i);
            normArr[dst * 3 + 2] = baseNorm.getZ(i);
            const px = (lx - sBox.min.x) / sSpanX;
            const py = (ly - sBox.min.y) / sSpanY;
            uvArr[dst * 2] = u0 + px * (u1 - u0);
            uvArr[dst * 2 + 1] = vBot + py * (vTop - vBot);
          }
          tileCursor++;
        }
      }
      const frontGeo = new THREE.BufferGeometry();
      frontGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      frontGeo.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
      frontGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
      disposableGeos.push(frontGeo);
      const frontMesh = new THREE.Mesh(frontGeo, frontMat);
      cubeGroup.add(frontMesh);

      // 3. Merged 45 solid solved per-face side stickers (distinct 5-color permutation per cube, matching Shorts)
      const faceColors = getAtlasCubeFaceColors(seed, gridRow, col);
      const sPosArr = new Float32Array(qCount * 45 * 3);
      const sNormArr = new Float32Array(qCount * 45 * 3);
      const sColArr = new Float32Array(qCount * 45 * 3);
      let sCursor = 0;

      for (const sd of sideDefs) {
        _q.setFromEuler(new THREE.Euler(sd.rot[0], sd.rot[1], sd.rot[2]));
        const [nx, ny, nz] = sd.normal;
        const rgb = sideColorHex[faceColors[sd.face]];
        for (let a = -1; a <= 1; a++) {
          for (let b = -1; b <= 1; b++) {
            const ox = nx !== 0 ? nx * halfCube : a * CUBIE_SPACING;
            const oy = ny !== 0 ? ny * halfCube : b * CUBIE_SPACING;
            const oz = nz !== 0 ? nz * halfCube : nx !== 0 ? a * CUBIE_SPACING : b * CUBIE_SPACING;
            _m.compose(_v.set(ox, oy, oz), _q, _s);
            const tmpP = new THREE.Vector3();
            const tmpN = new THREE.Vector3();
            const nMat = new THREE.Matrix3().getNormalMatrix(_m);

            for (let i = 0; i < qCount; i++) {
              const dst = sCursor * qCount + i;
              tmpP.fromBufferAttribute(qPos, i).applyMatrix4(_m);
              tmpN.fromBufferAttribute(qNorm, i).applyMatrix3(nMat).normalize();
              sPosArr[dst * 3] = tmpP.x;
              sPosArr[dst * 3 + 1] = tmpP.y;
              sPosArr[dst * 3 + 2] = tmpP.z;
              sNormArr[dst * 3] = tmpN.x;
              sNormArr[dst * 3 + 1] = tmpN.y;
              sNormArr[dst * 3 + 2] = tmpN.z;
              sColArr[dst * 3] = rgb.r;
              sColArr[dst * 3 + 1] = rgb.g;
              sColArr[dst * 3 + 2] = rgb.b;
            }
            sCursor++;
          }
        }
      }

      const sideGeo = new THREE.BufferGeometry();
      sideGeo.setAttribute('position', new THREE.BufferAttribute(sPosArr, 3));
      sideGeo.setAttribute('normal', new THREE.BufferAttribute(sNormArr, 3));
      sideGeo.setAttribute('color', new THREE.BufferAttribute(sColArr, 3));
      disposableGeos.push(sideGeo);
      const sideMesh = new THREE.Mesh(sideGeo, vertexColorSideMat);
      cubeGroup.add(sideMesh);

      cubeGroup.visible = false;
      group.add(cubeGroup);
      cubes.push(cubeGroup);
    }
  }

  quadNonIdx.dispose();

  // Swappable real 3×3×3 slice-rotating hero cube rig
  const heroRig = buildFrontHeroCubeRig(shared, atlasTex, seed);
  heroRig.group.visible = false;
  group.add(heroRig.group);

  return {
    group,
    cubes,
    heroRig,
    dispose: () => {
      heroRig.dispose();
      disposableGeos.forEach((g) => g.dispose());
      atlasTex.dispose();
      frontMat.dispose();
      vertexColorSideMat.dispose();
      shared.dispose();
    },
  };
}
