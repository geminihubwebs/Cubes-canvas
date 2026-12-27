import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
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
  LF_REST_TILT_RAD,
  LF_ROWS,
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
 * Creates a smooth glossy black floor reflector fading gently into pitch-black studio void (no walls!).
 */
const VOID_FLOOR_REFLECTOR_SHADER = {
  name: 'VoidFloorReflectorShader',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uOpacity: { value: 0.42 },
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
      float radial = 1.0 - smoothstep(0.18, 0.96, length(centered));
      float alpha = radial * uOpacity;
      gl_FragColor = vec4(refl.rgb * color, alpha);
    }
  `,
};

export interface EaselRig {
  root: THREE.Group;        // Sits on floor y = 0
  boardPivot: THREE.Group;  // Tilts backward around X at bottom hinge line (0,0,0)
  kickstand: THREE.Group;   // Articulated rear A-frame support leg that braces cleanly on y = 0
  setTilt: (tiltRad: number) => void;
  dispose: () => void;
}

/**
 * Builds a sleek matte-black laptop-stand style easel:
 * - Plain thin flat backplate (NO top, left, or right walls!)
 * - Solid bottom resting ledge/lip holding the bottom row upright
 * - Articulated rear A-frame support leg bracing cleanly onto the floor
 */
export function buildEaselStand(allowShadows: boolean): EaselRig {
  const root = new THREE.Group();
  const boardPivot = new THREE.Group();
  root.add(boardPivot);

  // Exact matte charcoal-black satin gloss finish matching Shorts tray
  const matteBlackMat = new THREE.MeshPhysicalMaterial({
    color: SPEEDCUBE_COLORS.tray,
    roughness: 0.25,
    metalness: 0.16,
    clearcoat: 0.5,
    clearcoatRoughness: 0.25,
    reflectivity: 0.65,
  });

  const frameW = LF_BOARD_WIDTH + 0.14;
  const frameH = LF_BOARD_HEIGHT + LF_LEDGE_HEIGHT + 0.08;

  // Main plain flat backplate (front face sits strictly at local z = 0)
  const plateGeo = new RoundedBoxGeometry(frameW, frameH, LF_BACKPLATE_THICKNESS, 3, 0.045);
  const plate = new THREE.Mesh(plateGeo, matteBlackMat);
  plate.position.set(0, frameH / 2, -LF_BACKPLATE_THICKNESS / 2);
  plate.castShadow = allowShadows;
  plate.receiveShadow = allowShadows;
  boardPivot.add(plate);

  // Solid bottom ledge/shelf supporting all 9 columns upright (top surface at local y = LF_LEDGE_HEIGHT)
  const ledgeGeo = new RoundedBoxGeometry(frameW, LF_LEDGE_HEIGHT, LF_LEDGE_DEPTH + LF_BACKPLATE_THICKNESS, 3, 0.032);
  const ledge = new THREE.Mesh(ledgeGeo, matteBlackMat);
  ledge.position.set(
    0,
    LF_LEDGE_HEIGHT / 2,
    (LF_LEDGE_DEPTH - LF_BACKPLATE_THICKNESS) / 2
  );
  ledge.castShadow = allowShadows;
  ledge.receiveShadow = allowShadows;
  boardPivot.add(ledge);

  // Subtle low front retention lip along the bottom edge (never blocks bottom stickers)
  const lipGeo = new RoundedBoxGeometry(frameW, 0.09, 0.055, 2, 0.015);
  const lip = new THREE.Mesh(lipGeo, matteBlackMat);
  lip.position.set(0, LF_LEDGE_HEIGHT + 0.045, CUBE_SIZE + 0.055);
  boardPivot.add(lip);

  // Articulated rear A-frame easel kickstand hinged at y = 9.4 behind the backplate
  const hingeY = LF_BOARD_HEIGHT * 0.56;
  const kickstand = new THREE.Group();
  kickstand.position.set(0, hingeY, -LF_BACKPLATE_THICKNESS);
  boardPivot.add(kickstand);

  const legGeo = new RoundedBoxGeometry(0.32, hingeY + 0.25, 0.18, 2, 0.03);
  const footGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.08, 16);
  const barGeo = new RoundedBoxGeometry(frameW * 0.58, 0.22, 0.16, 2, 0.03);

  const legOffsetX = frameW * 0.28;
  const leftLeg = new THREE.Mesh(legGeo, matteBlackMat);
  leftLeg.position.set(-legOffsetX, -(hingeY + 0.25) / 2, -0.09);
  leftLeg.castShadow = allowShadows;
  kickstand.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, matteBlackMat);
  rightLeg.position.set(legOffsetX, -(hingeY + 0.25) / 2, -0.09);
  rightLeg.castShadow = allowShadows;
  kickstand.add(rightLeg);

  const crossBar = new THREE.Mesh(barGeo, matteBlackMat);
  crossBar.position.set(0, -hingeY * 0.62, -0.09);
  kickstand.add(crossBar);

  // Rubber-style feet on bottom of both rear legs
  const leftFoot = new THREE.Mesh(footGeo, matteBlackMat);
  leftFoot.position.set(-legOffsetX, -(hingeY + 0.25), -0.09);
  kickstand.add(leftFoot);

  const rightFoot = new THREE.Mesh(footGeo, matteBlackMat);
  rightFoot.position.set(legOffsetX, -(hingeY + 0.25), -0.09);
  kickstand.add(rightFoot);

  // Subtle horizontal hinge bar on back of plate
  const hingeBarGeo = new THREE.CylinderGeometry(0.08, 0.08, frameW * 0.66, 12);
  hingeBarGeo.rotateZ(Math.PI / 2);
  const hingeBar = new THREE.Mesh(hingeBarGeo, matteBlackMat);
  hingeBar.position.set(0, 0, -0.04);
  kickstand.add(hingeBar);

  const setTilt = (tiltRad: number) => {
    // Lean top (+Y) backward (-Z) cleanly around bottom edge (0,0,0)
    boardPivot.rotation.x = tiltRad * -1;
    // Extend rear A-frame kickstand leg outward so it always braces cleanly to the floor
    const openFrac = tiltRad / Math.max(0.001, LF_REST_TILT_RAD);
    kickstand.rotation.x = 0.52 * openFrac;
  };
  setTilt(0);

  return {
    root,
    boardPivot,
    kickstand,
    setTilt,
    dispose: () => {
      plateGeo.dispose();
      ledgeGeo.dispose();
      lipGeo.dispose();
      legGeo.dispose();
      footGeo.dispose();
      barGeo.dispose();
      hingeBarGeo.dispose();
      matteBlackMat.dispose();
    },
  };
}

/** Builds a glossy black void studio floor with zero walls and smooth soft fade into pure black */
export function buildVoidGlossyFloor(reflectorSize = 512): {
  group: THREE.Group;
  dispose: () => void;
} {
  const group = new THREE.Group();

  const floorGeo = new THREE.PlaneGeometry(140, 140);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    color: '#06070A',
    roughness: 0.16,
    metalness: 0.35,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -0.004;
  floor.receiveShadow = true;
  group.add(floor);

  const reflGeo = new THREE.PlaneGeometry(34, 34);
  const reflector = new Reflector(reflGeo, {
    clipBias: 0.003,
    textureWidth: reflectorSize,
    textureHeight: reflectorSize,
    color: 0xffffff,
    multisample: 0,
    shader: VOID_FLOOR_REFLECTOR_SHADER,
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.set(0, 0.001, 2.0);
  reflector.renderOrder = 1;
  group.add(reflector);

  return {
    group,
    dispose: () => {
      floorGeo.dispose();
      floorMat.dispose();
      reflGeo.dispose();
      const rt = reflector.getRenderTarget?.();
      if (rt) rt.dispose();
      (reflector.material as THREE.Material).dispose();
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
