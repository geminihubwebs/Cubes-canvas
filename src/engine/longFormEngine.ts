import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import type { StudioBackdrop } from '../types/studio';
import {
  CUBIE_SIZE,
  CUBIE_SPACING,
  CUBE_SIZE,
  SPEEDCUBE_COLORS,
  createSharedCubeResources,
  createStickerGeometry,
  type SharedCubeResources,
} from './rubiksGeometry';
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
 * Draws a crisp 9:16 portrait source canvas matching the 27 × 48 front tile mosaic.
 */
export function drawPortraitCanvas(img: HTMLImageElement, width = 810, height = 1440): HTMLCanvasElement {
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
  dispose: () => void;
}

/**
 * Builds a tall, engineered brushed-aluminum dual-arm laptop riser stand inspired by the
 * user's reference photo:
 * - Wide open-frame beveled aluminum base plate resting flush on y = 0 with rubber feet
 * - Twin tall angled beveled lift arms with machined hinge knuckles lifting the easel far off the floor
 * - Center front folding auxiliary support arm with rubber-padded brace
 * - Tilting ventilated dual-fan upper cradle deck with dark silicone anti-slip strips
 * - Dual curved front retention hooks securely holding the bottom ledge of the tall easel
 */
export function buildLaptopRiserStand(): LaptopRiserStandRig {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const brushedAlumMat = new THREE.MeshPhysicalMaterial({
    color: '#D2D6DC',
    metalness: 0.88,
    roughness: 0.24,
    clearcoat: 0.35,
    clearcoatRoughness: 0.22,
    reflectivity: 0.85,
  });
  const chromePinMat = new THREE.MeshStandardMaterial({
    color: '#ECEFF4',
    metalness: 0.96,
    roughness: 0.14,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: '#1A1D22',
    metalness: 0.05,
    roughness: 0.82,
  });
  const grilleDarkMat = new THREE.MeshStandardMaterial({
    color: '#121519',
    metalness: 0.26,
    roughness: 0.56,
  });
  mats.push(brushedAlumMat, chromePinMat, rubberMat, grilleDarkMat);

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };

  // 1. Wide open-frame contoured base plate sitting flush at y = 0
  const baseW = 9.4;
  const baseD = 7.4;
  const baseGeo = trackGeo(
    createRoundedCutoutPlateGeometry(baseW, baseD, LF_STAND_BASE_H - 0.07, 0.65, [
      { cx: 0, cz: 0.05, w: 3.4, d: 3.8, r: 0.32 },
      { cx: -3.1, cz: -0.35, w: 1.35, d: 1.65, r: 0.22 },
      { cx: 3.1, cz: -0.35, w: 1.35, d: 1.65, r: 0.22 },
    ])
  );
  const basePlate = new THREE.Mesh(baseGeo, brushedAlumMat);
  basePlate.position.set(0, 0.04, -1.55);
  root.add(basePlate);

  // Four low-profile dark silicone corner feet resting flush at y = 0
  const footPadGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.46, 0.045, 20));
  const footCoords: Array<[number, number]> = [
    [-3.85, 1.35],
    [3.85, 1.35],
    [-3.85, -4.45],
    [3.85, -4.45],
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

  // 2. Twin tall main brushed-aluminum lift arms (rear base -> elevated cradle deck hinge)
  const armX = 3.1;
  const lowerRearL = new THREE.Vector3(-armX, LF_STAND_BASE_H + 0.24, -3.95);
  const lowerRearR = new THREE.Vector3(armX, LF_STAND_BASE_H + 0.24, -3.95);
  const upperDeckL = new THREE.Vector3(-armX, LF_STAND_MOUNT_Y - 0.12, -1.05);
  const upperDeckR = new THREE.Vector3(armX, LF_STAND_MOUNT_Y - 0.12, -1.05);

  addHinge(lowerRearL, 1.05);
  addHinge(lowerRearR, 1.05);
  addHinge(upperDeckL, 0.95);
  addHinge(upperDeckR, 0.95);

  addStrutBetween(lowerRearL, upperDeckL, 0.42, 0.34, brushedAlumMat);
  addStrutBetween(lowerRearR, upperDeckR, 0.42, 0.34, brushedAlumMat);

  // Mid-height lateral stabilizer bar bracing both twin lift arms
  const braceL = lowerRearL.clone().lerp(upperDeckL, 0.54);
  const braceR = lowerRearR.clone().lerp(upperDeckR, 0.54);
  addStrutBetween(braceL, braceR, 0.32, 0.24, brushedAlumMat);

  // Secondary rear diagonal brace bars for high structural authenticity
  const rearLowerMidL = new THREE.Vector3(-armX, LF_STAND_BASE_H + 0.22, -0.55);
  const rearLowerMidR = new THREE.Vector3(armX, LF_STAND_BASE_H + 0.22, -0.55);
  addHinge(rearLowerMidL, 0.72);
  addHinge(rearLowerMidR, 0.72);
  addStrutBetween(rearLowerMidL, braceL, 0.24, 0.22, chromePinMat);
  addStrutBetween(rearLowerMidR, braceR, 0.24, 0.22, chromePinMat);

  // 3. Center front auxiliary support strut (homage to reference phone/front kickstand cradle)
  const auxBase = new THREE.Vector3(0, LF_STAND_BASE_H + 0.2, 0.72);
  const auxMid = new THREE.Vector3(0, LF_STAND_MOUNT_Y * 0.56, 1.18);
  addHinge(auxBase, 0.85);
  addStrutBetween(auxBase, auxMid, 0.48, 0.24, brushedAlumMat);

  const auxPadGeo = trackGeo(new RoundedBoxGeometry(2.1, 1.65, 0.14, 2, 0.04));
  const auxPad = new THREE.Mesh(auxPadGeo, brushedAlumMat);
  auxPad.position.set(0, LF_STAND_MOUNT_Y * 0.56 + 0.12, 1.38);
  auxPad.rotation.x = -0.52;
  root.add(auxPad);

  const auxRubberGeo = trackGeo(new RoundedBoxGeometry(1.75, 0.92, 0.06, 2, 0.02));
  const auxRubber = new THREE.Mesh(auxRubberGeo, rubberMat);
  auxRubber.position.set(0, 0.22, 0.085);
  auxPad.add(auxRubber);

  // Small rubberized stopper hooks on bottom edge of front auxiliary cradle
  const auxHookGeo = trackGeo(new RoundedBoxGeometry(0.32, 0.18, 0.36, 2, 0.04));
  for (const hx of [-0.62, 0.62]) {
    const hk = new THREE.Mesh(auxHookGeo, rubberMat);
    hk.position.set(hx, -0.78, 0.22);
    auxPad.add(hk);
  }

  // 4. Elevated tilting upper cradle deck (rotates around (0, LF_STAND_MOUNT_Y, 0))
  const deckPivot = new THREE.Group();
  deckPivot.position.set(0, LF_STAND_MOUNT_Y, 0);
  root.add(deckPivot);

  const deckW = 9.0;
  const deckD = 4.2;
  const deckThick = 0.2;
  // Open-frame aluminum deck lying right underneath the easel's bottom & back support zone
  const deckGroup = new THREE.Group();
  // Tilt deck back steeply so it forms a sleek angled cradle seat under the easel!
  deckGroup.position.set(0, -0.1, -0.55);
  deckPivot.add(deckGroup);

  const deckPlateGeo = trackGeo(
    createRoundedCutoutPlateGeometry(deckW, deckD, deckThick, 0.42, [
      { cx: 0, cz: 0.2, w: 6.1, d: 2.35, r: 0.2 },
    ])
  );
  const deckPlate = new THREE.Mesh(deckPlateGeo, brushedAlumMat);
  deckPlate.position.set(0, -deckThick, 0);
  deckGroup.add(deckPlate);

  // Dark silicone anti-slip strips along left and right rails of the cradle deck
  const stripGeo = trackGeo(new RoundedBoxGeometry(0.46, 0.06, deckD * 0.72, 2, 0.02));
  for (const sx of [-deckW / 2 + 0.68, deckW / 2 - 0.68]) {
    const strip = new THREE.Mesh(stripGeo, rubberMat);
    strip.position.set(sx, 0.035, 0);
    deckGroup.add(strip);
  }

  // Central dark dual-fan ventilated cooling module (rich mechanical accent inspired by reference)
  const fanHousingGeo = trackGeo(new RoundedBoxGeometry(6.05, 0.22, 2.28, 2, 0.04));
  const fanHousing = new THREE.Mesh(fanHousingGeo, grilleDarkMat);
  fanHousing.position.set(0, -0.1, 0.2);
  deckGroup.add(fanHousing);

  const fanRimGeo = trackGeo(new THREE.RingGeometry(0.76, 0.88, 24));
  fanRimGeo.rotateX(-Math.PI / 2);
  const fanHubGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 20));
  const fanBladeGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.025, 0.54));

  for (const fx of [-1.45, 1.45]) {
    const fanUnit = new THREE.Group();
    fanUnit.position.set(fx, 0.025, 0.2);
    const rim = new THREE.Mesh(fanRimGeo, chromePinMat);
    rim.position.y = 0.01;
    fanUnit.add(rim);
    const hub = new THREE.Mesh(fanHubGeo, brushedAlumMat);
    fanUnit.add(hub);
    for (let b = 0; b < 9; b++) {
      const ang = (b / 9) * Math.PI * 2;
      const blade = new THREE.Mesh(fanBladeGeo, grilleDarkMat);
      blade.position.set(Math.sin(ang) * 0.48, 0.005, Math.cos(ang) * 0.48);
      blade.rotation.y = ang + 0.42;
      blade.rotation.z = 0.25;
      fanUnit.add(blade);
    }
    deckGroup.add(fanUnit);
  }

  // Dual curved rubber-tipped front retention hooks wrapping cleanly in front of the easel ledge
  const hookArmGeo = trackGeo(new RoundedBoxGeometry(0.68, 0.16, 1.65, 2, 0.04));
  const hookUpGeo = trackGeo(new RoundedBoxGeometry(0.68, 0.56, 0.22, 2, 0.06));
  const hookCapGeo = trackGeo(new RoundedBoxGeometry(0.74, 0.22, 0.3, 2, 0.06));

  for (const hx of [-2.85, 2.85]) {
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

  // Rear aluminum spine cradle brackets rising slightly behind the easel backplate
  const backBracketGeo = trackGeo(new RoundedBoxGeometry(0.56, 5.2, 0.22, 2, 0.04));
  for (const bx of [-2.65, 2.65]) {
    const bracket = new THREE.Mesh(backBracketGeo, brushedAlumMat);
    bracket.position.set(bx, 2.45, -LF_BACKPLATE_THICKNESS - 0.12);
    deckPivot.add(bracket);
  }

  // Exact mounting slot on the stand's elevated pivot (bottom of easel rests flush at local y = 0!)
  const boardMount = new THREE.Group();
  deckPivot.add(boardMount);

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

  const matteBlackMat = new THREE.MeshPhysicalMaterial({
    color: SPEEDCUBE_COLORS.tray,
    roughness: 0.28,
    metalness: 0.14,
    clearcoat: 0.45,
    clearcoatRoughness: 0.26,
    reflectivity: 0.62,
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
  upperRail.position.set(0, 4.9, -LF_BACKPLATE_THICKNESS - 0.05);
  group.add(upperRail);

  return {
    group,
    dispose: () => {
      plateGeo.dispose();
      ledgeGeo.dispose();
      lipGeo.dispose();
      railGeo.dispose();
      matteBlackMat.dispose();
      spineAlumMat.dispose();
    },
  };
}

/**
 * Soft radial fade shader for subtle glossy reflection across the wide curved-cove studio floor.
 */
const STUDIO_FLOOR_REFLECTOR_SHADER = {
  name: 'AtlasStudioFloorReflectorShader',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uOpacity: { value: 0.22 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec2 vPlaneUv;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vPlaneUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float uOpacity;
    varying vec4 vUv;
    varying vec2 vPlaneUv;
    void main() {
      vec4 refl = texture2DProj(tDiffuse, vUv);
      vec2 centered = (vPlaneUv - vec2(0.5)) * 2.0;
      float radial = 1.0 - smoothstep(0.22, 0.96, length(centered));
      float alpha = radial * uOpacity;
      gl_FragColor = vec4(refl.rgb * color, alpha);
    }
  `,
};

/** Generates a soft radial grounded contact shadow texture for pure-IBL lighting */
function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an enclosed, seamless 360° 4-wall curved-cove studio cyclorama geometry:
 * Wide flat floor blending smoothly up through rounded cove corners into ALL 4 walls
 * (left, right, front, and back) so zero void is ever visible from any camera angle!
 */
function buildSeamlessCoveRoomGeometry(
  halfFloor = 52,
  coveRadius = 15,
  wallHeight = 62,
  gridSegs = 64
): THREE.BufferGeometry {
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Map grid parameter u, v in [-1..1] across floor + curved cove + vertical wall rise
  const totalSpan = halfFloor + coveRadius + wallHeight;

  const mapAxis = (s: number): { coord: number; rise: number; coveT: number } => {
    const abs = Math.abs(s) * totalSpan;
    const sign = s < 0 ? -1 : 1;
    if (abs <= halfFloor) {
      return { coord: sign * abs, rise: 0, coveT: 0 };
    }
    const beyond = abs - halfFloor;
    const arcLen = (Math.PI / 2) * coveRadius;
    if (beyond <= arcLen) {
      const theta = beyond / coveRadius;
      return {
        coord: sign * (halfFloor + coveRadius * Math.sin(theta)),
        rise: coveRadius * (1 - Math.cos(theta)),
        coveT: beyond / arcLen,
      };
    }
    const wallY = coveRadius + (beyond - arcLen);
    return {
      coord: sign * (halfFloor + coveRadius),
      rise: wallY,
      coveT: 1,
    };
  };

  // Build using rectangular grid with smooth radial-rounded corner blend (no sharp seam!)
  for (let iz = 0; iz <= gridSegs; iz++) {
    const vz = (iz / gridSegs) * 2 - 1;
    for (let ix = 0; ix <= gridSegs; ix++) {
      const ux = (ix / gridSegs) * 2 - 1;
      const mx = mapAxis(ux);
      const mz = mapAxis(vz);

      const dx = Math.max(0, Math.abs(ux) * totalSpan - halfFloor);
      const dz = Math.max(0, Math.abs(vz) * totalSpan - halfFloor);
      const cornerDist = Math.hypot(dx, dz);
      const arcLen = (Math.PI / 2) * coveRadius;

      let y = 0;
      let px = mx.coord;
      let pz = mz.coord;

      if (cornerDist <= 0.0001) {
        y = 0;
      } else if (cornerDist <= arcLen) {
        const theta = cornerDist / coveRadius;
        y = coveRadius * (1 - Math.cos(theta));
        // Smooth radial corner bend on horizontal plane
        const targetOffset = coveRadius * Math.sin(theta);
        const scale = targetOffset / cornerDist;
        px = (ux < 0 ? -1 : 1) * (halfFloor + dx * scale);
        pz = (vz < 0 ? -1 : 1) * (halfFloor + dz * scale);
      } else {
        y = coveRadius + (cornerDist - arcLen);
        const scale = coveRadius / cornerDist;
        px = (ux < 0 ? -1 : 1) * (halfFloor + dx * scale);
        pz = (vz < 0 ? -1 : 1) * (halfFloor + dz * scale);
      }

      verts.push(px, y, pz);
      uvs.push(ix / gridSegs, iz / gridSegs);
    }
  }

  const row = gridSegs + 1;
  for (let iz = 0; iz < gridSegs; iz++) {
    for (let ix = 0; ix < gridSegs; ix++) {
      const a = iz * row + ix;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      // Inward / upward winding (+Y floor normal!)
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export interface AtlasStudioEnvironmentRig {
  group: THREE.Group;
  updateBackdrop: (backdrop: StudioBackdrop) => void;
  dispose: () => void;
}

/**
 * Wide 4-wall curved-cove studio cyclorama with subtle glossy satin floor reflection
 * and zero exposed void from any camera angle (left, right, front, back, or top).
 */
export function buildAtlasStudioEnvironment(
  initialBackdrop: StudioBackdrop,
  reflectorSize = 512
): AtlasStudioEnvironmentRig {
  const group = new THREE.Group();

  const roomGeo = buildSeamlessCoveRoomGeometry(52, 15, 62, 64);
  const posAttr = roomGeo.attributes.position;
  const colArr = new Float32Array(posAttr.count * 3);
  const colAttr = new THREE.BufferAttribute(colArr, 3);
  roomGeo.setAttribute('color', colAttr);

  const roomMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.42,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const roomMesh = new THREE.Mesh(roomGeo, roomMat);
  roomMesh.position.y = -0.006;
  group.add(roomMesh);

  // Subtle satin-gloss floor reflection matching the wide flat floor zone
  const reflGeo = new THREE.PlaneGeometry(68, 68);
  const reflector = new Reflector(reflGeo, {
    clipBias: 0.003,
    textureWidth: reflectorSize,
    textureHeight: reflectorSize,
    color: 0xffffff,
    multisample: 0,
    shader: STUDIO_FLOOR_REFLECTOR_SHADER,
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.set(0, 0.002, 0);
  reflector.renderOrder = 1;
  group.add(reflector);

  // Soft grounded radial contact shadow right beneath the tall laptop riser stand base
  const shadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(16, 13);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.42,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.set(0, 0.008, -1.55);
  shadowMesh.renderOrder = 2;
  group.add(shadowMesh);

  const topCol = new THREE.Color();
  const botCol = new THREE.Color();
  const mixed = new THREE.Color();

  const updateBackdrop = (backdrop: StudioBackdrop) => {
    topCol.set(backdrop.topHex);
    botCol.set(backdrop.bottomHex);

    for (let i = 0; i < posAttr.count; i++) {
      const y = posAttr.getY(i);
      const t = Math.min(1, Math.max(0, y / 28));
      const smooth = t * t * (3 - 2 * t);
      mixed.copy(botCol).lerp(topCol, smooth);
      colArr[i * 3] = mixed.r;
      colArr[i * 3 + 1] = mixed.g;
      colArr[i * 3 + 2] = mixed.b;
    }
    colAttr.needsUpdate = true;

    // Tint the subtle floor reflection softly toward the floor hue
    const rMat = reflector.material as THREE.ShaderMaterial;
    if (rMat.uniforms?.color) {
      rMat.uniforms.color.value.copy(botCol).lerp(new THREE.Color('#FFFFFF'), 0.45);
    }
  };
  updateBackdrop(initialBackdrop);

  return {
    group,
    updateBackdrop,
    dispose: () => {
      roomGeo.dispose();
      roomMat.dispose();
      reflGeo.dispose();
      const rt = reflector.getRenderTarget?.();
      if (rt) rt.dispose();
      (reflector.material as THREE.Material).dispose();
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

const SIDE_PALETTE_KEYS: Array<keyof SharedCubeResources['sideMats']> = [
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'white',
];

/**
 * Reusable single full 3×3×3 Rubik's cube rig with the portrait image strictly on the +Z FRONT face
 * and randomized classic speedcube colors on the other 5 sides. Swapped dynamically onto whichever
 * hero cube is currently executing a real 3D layer-turn solve!
 */
export function buildFrontHeroCubeRig(
  shared: SharedCubeResources,
  atlasTex: THREE.CanvasTexture,
  seed: number
): FrontCubeRig {
  const group = new THREE.Group();
  const cubies: THREE.Group[] = [];
  const frontMeshes: THREE.Mesh[] = [];
  const frontStickerGeos: THREE.BufferGeometry[] = [];
  const rng = createSeededRng(seed + 701);

  const frontMat = new THREE.MeshPhysicalMaterial({
    map: atlasTex,
    roughness: 0.14,
    metalness: 0.02,
    clearcoat: 0.82,
    clearcoatRoughness: 0.11,
    reflectivity: 0.78,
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

  const pickRandMat = () => shared.sideMats[SIDE_PALETTE_KEYS[Math.floor(rng() * SIDE_PALETTE_KEYS.length)]];

  const addSideSticker = (parent: THREE.Group, pos: [number, number, number], rot: [number, number, number]) => {
    const m = new THREE.Mesh(baseSideSticker, pickRandMat());
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    parent.add(m);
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
        // Remaining 5 outer sides get randomized speedcube colors (never one uniform row color!)
        if (z === -1) addSideSticker(cubie, [0, 0, -sideOffset], [-Math.PI / 2, 0, 0]);
        if (y === 1) addSideSticker(cubie, [0, sideOffset, 0], [0, 0, 0]);
        if (y === -1) addSideSticker(cubie, [0, -sideOffset, 0], [Math.PI, 0, 0]);
        if (x === 1) addSideSticker(cubie, [sideOffset, 0, 0], [0, 0, -Math.PI / 2]);
        if (x === -1) addSideSticker(cubie, [-sideOffset, 0, 0], [0, 0, Math.PI / 2]);

        group.add(cubie);
        cubies.push(cubie);
      }
    }
  }

  const totalColsTiles = LF_COLS * 3;
  const totalRowsTiles = LF_ROWS * 3;

  const setTargetTile = (gridRow: number, col: number) => {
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
  const shared = createSharedCubeResources();
  const group = new THREE.Group();
  const cubes: THREE.Group[] = [];
  const disposableGeos: THREE.BufferGeometry[] = [];
  const rng = createSeededRng(seed + 1303);

  const atlasTex = new THREE.CanvasTexture(portraitCanvas);
  atlasTex.colorSpace = THREE.SRGBColorSpace;
  atlasTex.anisotropy = Math.min(8, maxAnisotropy);
  atlasTex.needsUpdate = true;

  const frontMat = new THREE.MeshPhysicalMaterial({
    map: atlasTex,
    roughness: 0.14,
    metalness: 0.02,
    clearcoat: 0.82,
    clearcoatRoughness: 0.11,
    reflectivity: 0.78,
  });

  // Slightly rounded single-block cube body for the 144 seated cubes (crisp seam gaps matching Shorts)
  // Plus a real 3×3 beveled tile overlay on ALL 6 sides so close-ups look 100% authentic at 60 FPS!
  const bodyBlockGeo = new RoundedBoxGeometry(CUBE_SIZE - 0.008, CUBE_SIZE - 0.008, CUBE_SIZE - 0.008, 2, 0.036);
  const frontStickerBase = createStickerGeometry(CUBIE_SIZE * 0.848, 0.042, 0.011, {
    depth: 0.006,
    bevelSegments: 2,
    bevelSize: 0.009,
    bevelThickness: 0.0055,
    curveSegments: 5,
  });
  frontStickerBase.rotateX(Math.PI / 2);

  const sideStickerGeo = new THREE.PlaneGeometry(CUBIE_SIZE * 0.84, CUBIE_SIZE * 0.84);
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

  // Build reusable 1×3×3 seam grooves or thin 3×3 side sticker grids per cube (ultra fast InstancedMesh for all 5 side colors!)
  // Side stickers across 144 cubes × 5 sides × 9 tiles = 6,480 tiny quads -> batched in ONE InstancedMesh per color!
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _v = new THREE.Vector3();
  const _s = new THREE.Vector3(1, 1, 1);

  const pickRandColorKey = (): keyof SharedCubeResources['sideMats'] =>
    SIDE_PALETTE_KEYS[Math.floor(rng() * SIDE_PALETTE_KEYS.length)];

  const sideDefs: Array<{ normal: [number, number, number]; rot: [number, number, number] }> = [
    { normal: [0, 1, 0], rot: [-Math.PI / 2, 0, 0] },  // Top (+Y)
    { normal: [0, -1, 0], rot: [Math.PI / 2, 0, 0] },  // Bottom (-Y)
    { normal: [1, 0, 0], rot: [0, Math.PI / 2, 0] },   // Right (+X)
    { normal: [-1, 0, 0], rot: [0, -Math.PI / 2, 0] }, // Left (-X)
    { normal: [0, 0, -1], rot: [0, Math.PI, 0] },      // Back (-Z)
  ];

  const sideColorHex: Record<keyof SharedCubeResources['sideMats'], THREE.Color> = {
    red: new THREE.Color(SPEEDCUBE_COLORS.red),
    orange: new THREE.Color(SPEEDCUBE_COLORS.orange),
    yellow: new THREE.Color(SPEEDCUBE_COLORS.yellow),
    green: new THREE.Color(SPEEDCUBE_COLORS.green),
    blue: new THREE.Color(SPEEDCUBE_COLORS.blue),
    white: new THREE.Color(SPEEDCUBE_COLORS.white),
  };

  const vertexColorSideMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.28,
    metalness: 0.02,
    clearcoat: 0.36,
    clearcoatRoughness: 0.24,
    reflectivity: 0.55,
  });

  // Template non-indexed side quad vertices for merging 45 side stickers into 1 single draw call per cube!
  const quadNonIdx = sideStickerGeo.toNonIndexed();
  const qPos = quadNonIdx.attributes.position;
  const qNorm = quadNonIdx.attributes.normal;
  const qCount = qPos.count;

  const halfCube = CUBE_SIZE / 2 + 0.0005;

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

      // 3. Merged 45 randomized-color side stickers (1 draw call per cube, zero uniform single-color rows!)
      const sPosArr = new Float32Array(qCount * 45 * 3);
      const sNormArr = new Float32Array(qCount * 45 * 3);
      const sColArr = new Float32Array(qCount * 45 * 3);
      let sCursor = 0;

      for (const sd of sideDefs) {
        _q.setFromEuler(new THREE.Euler(sd.rot[0], sd.rot[1], sd.rot[2]));
        const [nx, ny, nz] = sd.normal;
        for (let a = -1; a <= 1; a++) {
          for (let b = -1; b <= 1; b++) {
            const cKey = pickRandColorKey();
            const rgb = sideColorHex[cKey];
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
