import type { SfxCue, TemplatePhase } from '../types/studio';
import {
  clamp01,
  createSeededRng,
  easeInCubic,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  lerp,
} from './seededRandom';
import { CUBE_SIZE } from './rubiksGeometry';
import { buildSolvePlan, type SolvePlan } from './cubeMath';

/**
 * Physical dimensions for the Long-Form 16:9 Atlas easel mosaic:
 * Exact 9:16 portrait grid (9 cols × 16 rows = 144 full 3×3 Rubik's cubes).
 */
export const LF_COLS = 9;
export const LF_ROWS = 16;
export const LF_TOTAL_CUBES = LF_COLS * LF_ROWS; // 144 cubes

export const LF_CUBE_GAP = 0.0005; // Hairline sub-mm spacing so stacked cubes touch flush without interpenetrating
export const LF_CUBE_STEP = CUBE_SIZE + LF_CUBE_GAP;
export const LF_BOARD_WIDTH = LF_COLS * CUBE_SIZE + (LF_COLS - 1) * LF_CUBE_GAP;
export const LF_BOARD_HEIGHT = LF_ROWS * CUBE_SIZE + (LF_ROWS - 1) * LF_CUBE_GAP;
export const LF_LEDGE_HEIGHT = 0.22; // Bottom lip holding cubes upright
export const LF_LEDGE_DEPTH = CUBE_SIZE + 0.16;
export const LF_BACKPLATE_THICKNESS = 0.24;
export const LF_REST_TILT_DEG = 16; // Easel leans back cleanly like a laptop stand
export const LF_REST_TILT_RAD = (LF_REST_TILT_DEG * Math.PI) / 180;
export const LF_STAND_BASE_H = 0.22; // Machined base plate thickness sitting flush on y = 0
export const LF_STAND_MOUNT_Y = 4.6; // Tall air gap elevating the easel bottom hinge off the floor

export const ATLAS_DEFAULT_SEED = 52019;

// Measured MP3 transient offsets so hits land dead-on exact visual frames
const ONSET_CUBE_POP = 0.009;
const ONSET_CUBE_LAND = 0.007;
const ONSET_RUBIK_CRANK = 0.028;

export type AtlasRowStyle = 'slide-ledge' | 'pop-drop' | 'flip-in' | 'wave-snap';

export interface AtlasHeroSolveEvent {
  buildRow: number; // 0 = bottom row, 15 = top row
  gridRow: number;  // 15 = bottom row, 0 = top row
  col: number;      // 0..8
  cubeIndex: number;
  pullOutStart: number;
  solveStart: number;
  solveEnd: number;
  slideInEnd: number;
  movesTStart: number;
  movesTEnd: number;
  plan: SolvePlan;
}

export interface AtlasCubePose {
  visible: boolean;
  pos: [number, number, number]; // local to tilted easel board group
  rot: [number, number, number]; // Euler XYZ local to easel board group
  scale: number;
}

export interface AtlasFrameState {
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  cameraFov: number;
  easelTiltRad: number; // 0 = straight upright, LF_REST_TILT_RAD = resting backward angle
  cubes: AtlasCubePose[]; // length 144, index = gridRow * 9 + col
  activeHero: {
    cubeIndex: number;
    plan: SolvePlan;
    moveIndex: number;
    moveProgress: number;
  } | null;
}

export interface CompiledAtlasChoreography {
  duration: number;
  phases: TemplatePhase[];
  sfxCues: SfxCue[];
  heroSolves: AtlasHeroSolveEvent[];
  evaluate: (t: number) => AtlasFrameState;
}

/** Local resting center (x, y, z) inside the easel board group for a given (gridRow, col) */
export function getAtlasSlotLocalPos(gridRow: number, col: number): [number, number, number] {
  const buildRow = LF_ROWS - 1 - gridRow; // 0 = bottom ledge, 15 = top
  const x = (col - (LF_COLS - 1) / 2) * LF_CUBE_STEP;
  const y = LF_LEDGE_HEIGHT + CUBE_SIZE / 2 + buildRow * LF_CUBE_STEP;
  const z = CUBE_SIZE / 2; // Flush against front face (z = 0) of the backplate
  return [x, y, z];
}

/** Transforms a local easel point into world space for a given backward tilt around the elevated stand hinge (0, LF_STAND_MOUNT_Y, 0) */
export function easelLocalToWorld(
  local: [number, number, number],
  tiltRad: number
): [number, number, number] {
  // Negative X rotation leans the top (+Y) backward (-Z)
  const cosT = Math.cos(tiltRad);
  const sinT = Math.sin(tiltRad);
  const wx = local[0];
  const wy = LF_STAND_MOUNT_Y + local[1] * cosT + local[2] * sinT;
  const wz = -local[1] * sinT + local[2] * cosT;
  return [wx, wy, wz];
}

function easeOutQuad(p: number): number {
  return 1 - (1 - p) * (1 - p);
}

function easeInQuad(p: number): number {
  return p * p;
}

function pickHeroSolveRows(seed: number): number[] {
  // Canonical template uses 7 well-spaced rows (STRICTLY at most 1 scrambled cube per row!)
  if (seed === ATLAS_DEFAULT_SEED) return [1, 3, 5, 8, 10, 12, 14];
  const rng = createSeededRng(seed + 503);
  const bands: number[][] = [
    [1, 2],
    [3, 4],
    [5, 6],
    [7, 8],
    [9, 10],
    [11, 12],
    [13, 14],
  ];
  return bands.map((b) => b[Math.floor(rng() * b.length)]);
}

interface ScheduledSlot {
  buildRow: number;
  gridRow: number;
  col: number;
  cubeIndex: number;
  style: AtlasRowStyle;
  dir: 1 | -1; // 1 = left->right, -1 = right->left
  start: number;
  end: number;
}

export function compileAtlasChoreography(seed = ATLAS_DEFAULT_SEED): CompiledAtlasChoreography {
  const rng = createSeededRng(seed + 911);
  const sfxCues: SfxCue[] = [];

  // Phase 1: Opening camera sweep from behind & afar to front bottom ledge while easel tilts 0° -> 16°
  const introStart = 0.0;
  const introEnd = 4.2;

  const heroRowSet = new Set(pickHeroSolveRows(seed));
  const scheduledSlots: ScheduledSlot[] = [];
  const heroSolves: AtlasHeroSolveEvent[] = [];

  // Row-by-row camera tracking waypoints so the camera stays close and hides the full image until the end
  interface CamKeyframe {
    t: number;
    pos: [number, number, number];
    target: [number, number, number];
    fov: number;
  }
  const camKeys: CamKeyframe[] = [];

  const getRowTarget = (buildRow: number, focusX = 0, zoomExtra = 0): { pos: [number, number, number]; target: [number, number, number] } => {
    const localY = LF_LEDGE_HEIGHT + CUBE_SIZE / 2 + buildRow * LF_CUBE_STEP;
    const worldCenter = easelLocalToWorld([focusX * 0.55, localY, CUBE_SIZE * 0.6], LF_REST_TILT_RAD);
    const dist = 8.4 + zoomExtra;
    const camLocal: [number, number, number] = [focusX * 0.68, localY + 0.55, CUBE_SIZE + dist];
    const camWorld = easelLocalToWorld(camLocal, LF_REST_TILT_RAD);
    return { pos: camWorld, target: worldCenter };
  };

  // Start camera right at bottom ledge close-up after the intro sweep
  const row0Cam = getRowTarget(0, 0, 0.9);
  camKeys.push({ t: introEnd, pos: row0Cam.pos, target: row0Cam.target, fov: 38 });

  let cursor = introEnd;
  let buildStartTime = cursor;
  let midPhaseTime = cursor;
  let upperPhaseTime = cursor;

  // Determine per-row direction (template starts right->left on bottom row; projects vary deterministically)
  const initialDir: 1 | -1 = seed === ATLAS_DEFAULT_SEED ? -1 : rng() < 0.5 ? 1 : -1;

  for (let buildRow = 0; buildRow < LF_ROWS; buildRow++) {
    const gridRow = LF_ROWS - 1 - buildRow;
    const style: AtlasRowStyle =
      buildRow === 0
        ? 'slide-ledge'
        : buildRow <= 5
          ? 'pop-drop'
          : buildRow <= 10
            ? 'flip-in'
            : 'wave-snap';

    if (buildRow === 6) midPhaseTime = cursor;
    if (buildRow === 11) upperPhaseTime = cursor;

    const dir: 1 | -1 = buildRow % 2 === 0 ? initialDir : ((initialDir * -1) as 1 | -1);
    const colOrder = Array.from({ length: LF_COLS }, (_, i) => (dir === 1 ? i : LF_COLS - 1 - i));

    // Decide single hero scrambled cube for this row (STRICTLY max 1 per row!)
    const heroCol = heroRowSet.has(buildRow)
      ? colOrder[2 + Math.floor(rng() * (LF_COLS - 4))] // Keep hero solves away from extreme outer edges
      : -1;

    // Gentle camera tracking across the active row height
    const rowCam = getRowTarget(buildRow, dir * -0.45, buildRow >= 11 ? 0.25 : 0.75);
    camKeys.push({ t: cursor + 0.12, pos: rowCam.pos, target: rowCam.target, fov: 38 });

    const stepDur =
      style === 'slide-ledge'
        ? 0.32
        : style === 'pop-drop'
          ? 0.24
          : style === 'flip-in'
            ? 0.21
            : 0.19;
    const slotAnimDur =
      style === 'slide-ledge'
        ? 0.46
        : style === 'pop-drop'
          ? 0.38
          : style === 'flip-in'
            ? 0.33
            : 0.29;

    for (let k = 0; k < colOrder.length; k++) {
      const col = colOrder[k];
      const cubeIndex = gridRow * LF_COLS + col;
      const start = cursor;
      const end = start + slotAnimDur;

      scheduledSlots.push({ buildRow, gridRow, col, cubeIndex, style, dir, start, end });

      // Crisp landing/pop SFX per cube synced to visual touchdown
      const cueFile = style === 'pop-drop' ? 'cube-land' : 'cube-pop';
      const onset = cueFile === 'cube-land' ? ONSET_CUBE_LAND : ONSET_CUBE_POP;
      sfxCues.push({
        time: Math.max(0, end - onset),
        file: cueFile,
        volume: style === 'pop-drop' ? 0.36 : 0.32,
        rate: 0.9 + ((buildRow * 3 + col) % 7) * 0.035,
        label: `Row ${buildRow + 1} cube ${col + 1}`,
      });

      if (col === heroCol) {
        // Pause row sequence right after this scrambled cube lands, pull it out, solve it, push back in!
        const moveCount = 6 + (Math.abs(seed + buildRow * 13) % 3); // 6–8 crisp moves per hero solve
        const plan = buildSolvePlan(seed + buildRow * 97 + col * 31, moveCount);
        const pullOutStart = end + 0.1;
        const pullOutDur = 0.42;
        const solveStart = pullOutStart + pullOutDur;
        const perMove = 0.32; // Matches preferred Shorts 0.7x crank speed
        const movesTStart = solveStart + 0.1;
        const movesTEnd = movesTStart + moveCount * perMove;
        const solveEnd = movesTEnd + 0.16;
        const slideInEnd = solveEnd + 0.38;

        heroSolves.push({
          buildRow,
          gridRow,
          col,
          cubeIndex,
          pullOutStart,
          solveStart,
          solveEnd,
          slideInEnd,
          movesTStart,
          movesTEnd,
          plan,
        });

        // Camera smoothly pushes slightly closer onto this hero cube while it solves
        const slotLocal = getAtlasSlotLocalPos(gridRow, col);
        const heroWorldTarget = easelLocalToWorld([slotLocal[0], slotLocal[1], slotLocal[2] + 1.8], LF_REST_TILT_RAD);
        const heroCamPos = easelLocalToWorld([slotLocal[0] * 0.86 + 0.65, slotLocal[1] + 0.45, slotLocal[2] + 7.2], LF_REST_TILT_RAD);
        camKeys.push({ t: solveStart, pos: heroCamPos, target: heroWorldTarget, fov: 36 });
        camKeys.push({ t: solveEnd, pos: heroCamPos, target: heroWorldTarget, fov: 36 });

        // Frame-accurate Rubik crank SFX per move (80% volume, -28ms lead-in compensated)
        plan.solveMoves.forEach((mv, mIdx) => {
          sfxCues.push({
            time: Math.max(0, movesTStart + mIdx * perMove - ONSET_RUBIK_CRANK),
            file: 'rubik-crank',
            volume: 0.68,
            rate: 0.96 + ((mIdx * 3) % 5) * 0.02,
            label: `Hero R${buildRow + 1}C${col + 1} ${mv.label}`,
          });
        });

        // Crisp thock when the solved hero cube seats straight back flush into the easel
        sfxCues.push({
          time: Math.max(0, slideInEnd - ONSET_CUBE_LAND),
          file: 'cube-land',
          volume: 0.64,
          rate: 0.98,
          label: `Hero R${buildRow + 1}C${col + 1} lock-in`,
        });

        cursor = slideInEnd + 0.14;
      } else {
        cursor += stepDur;
      }
    }

    // Small breathing beat before stepping up to the next row
    cursor += style === 'wave-snap' ? 0.18 : 0.24;
  }

  const buildEndTime = cursor;
  const beatEnd = buildEndTime + 0.55;
  const revealEnd = beatEnd + 4.5;
  const duration = Number((revealEnd + 8.6).toFixed(2)); // 8.6s dynamic front-hemisphere showcase sweep (never static!)

  // Anchor the new full reveal at 80% of the old pull-back (from top row 0% -> previous full hero 100%)
  const topHoldCam = getRowTarget(LF_ROWS - 1, 0, 0.35);
  const oldFullMid = easelLocalToWorld([0, LF_LEDGE_HEIGHT + LF_BOARD_HEIGHT / 2 - 0.55, CUBE_SIZE * 0.45], LF_REST_TILT_RAD);
  const oldFullHeroPos: [number, number, number] = [0, oldFullMid[1] + 0.45, 24.4];
  const portraitCenterWorld = easelLocalToWorld([0, LF_LEDGE_HEIGHT + LF_BOARD_HEIGHT / 2, CUBE_SIZE * 0.5], LF_REST_TILT_RAD);

  const fullMidWorld: [number, number, number] = [
    lerp(topHoldCam.target[0], oldFullMid[0], 0.8),
    lerp(topHoldCam.target[1], portraitCenterWorld[1], 0.85),
    lerp(topHoldCam.target[2], oldFullMid[2], 0.8),
  ];
  const fullHeroPos: [number, number, number] = [
    lerp(topHoldCam.pos[0], oldFullHeroPos[0], 0.8),
    lerp(topHoldCam.pos[1], oldFullHeroPos[1], 0.8) - 1.1,
    lerp(topHoldCam.pos[2], oldFullHeroPos[2], 0.8),
  ];
  const dist80 = Math.hypot(
    fullHeroPos[0] - fullMidWorld[0],
    fullHeroPos[2] - fullMidWorld[2]
  );
  const distTop = Math.hypot(
    topHoldCam.pos[0] - topHoldCam.target[0],
    topHoldCam.pos[2] - topHoldCam.target[2]
  );
  const distOld100 = oldFullHeroPos[2] - oldFullMid[2];
  const dist65 = lerp(distTop, distOld100, 0.65);

  camKeys.push({ t: beatEnd, pos: topHoldCam.pos, target: topHoldCam.target, fov: 38 });

  sfxCues.sort((a, b) => a.time - b.time);

  const phases: TemplatePhase[] = [
    {
      id: 'intro',
      label: 'Easel Reveal',
      start: 0,
      end: Number(introEnd.toFixed(2)),
      color: '#38BDF8',
      description: 'Camera sweeps from behind while easel tilts to 16°',
    },
    {
      id: 'lower',
      label: 'Lower Rows',
      start: Number(buildStartTime.toFixed(2)),
      end: Number(midPhaseTime.toFixed(2)),
      color: '#2563EB',
      description: 'Ledge slide-in, pop-drop rows & early hero solves',
    },
    {
      id: 'mid',
      label: 'Mid Portrait',
      start: Number(midPhaseTime.toFixed(2)),
      end: Number(upperPhaseTime.toFixed(2)),
      color: '#FACC15',
      description: 'Staggered flip-ins with close-up cube solves',
    },
    {
      id: 'upper',
      label: 'Upper Build',
      start: Number(upperPhaseTime.toFixed(2)),
      end: Number(buildEndTime.toFixed(2)),
      color: '#22C55E',
      description: 'Magnetic wave snaps & final hero solves',
    },
    {
      id: 'reveal',
      label: 'Grand Reveal',
      start: Number(buildEndTime.toFixed(2)),
      end: duration,
      color: '#E5E7EB',
      description: 'Pull-back reveal & dynamic right/left 3/4 portrait showcase',
    },
  ];

  const heroByCube = new Map<number, AtlasHeroSolveEvent>();
  for (const h of heroSolves) heroByCube.set(h.cubeIndex, h);

  // Sample smooth camera path across build phase keyframes
  const evaluateBuildCamera = (t: number): { pos: [number, number, number]; target: [number, number, number]; fov: number } => {
    if (t <= camKeys[0].t) return camKeys[0];
    if (t >= camKeys[camKeys.length - 1].t) return camKeys[camKeys.length - 1];
    for (let i = 0; i < camKeys.length - 1; i++) {
      const a = camKeys[i];
      const b = camKeys[i + 1];
      if (t >= a.t && t <= b.t) {
        const p = easeInOutCubic(clamp01((t - a.t) / Math.max(0.001, b.t - a.t)));
        return {
          pos: [lerp(a.pos[0], b.pos[0], p), lerp(a.pos[1], b.pos[1], p), lerp(a.pos[2], b.pos[2], p)],
          target: [lerp(a.target[0], b.target[0], p), lerp(a.target[1], b.target[1], p), lerp(a.target[2], b.target[2], p)],
          fov: lerp(a.fov, b.fov, p),
        };
      }
    }
    return camKeys[camKeys.length - 1];
  };

  const evaluate = (rawT: number): AtlasFrameState => {
    const t = Math.max(0, Math.min(duration, rawT));

    // Easel stands straight upright (0°) until t = 0.65s, then unmistakably tilts back to 16°
    // between t = 0.65s–2.45s while the camera sweeps past its right side profile silhouette!
    const tiltP = easeInOutCubic(clamp01((t - 0.65) / 1.8));
    const easelTiltRad = LF_REST_TILT_RAD * tiltP;

    let cameraPos: [number, number, number] = fullHeroPos;
    let cameraTarget: [number, number, number] = fullMidWorld;
    let cameraFov = 42;

    if (t < introEnd) {
      // Sweeping arc from rear-right 3/4 past a wide right-side silhouette (showing 0°→16° tilt)
      // and gliding cleanly front-and-center into the bottom ledge close-up at t = 4.2s
      const u = clamp01(t / introEnd);
      const p = easeInOutCubic(u);
      const a = p * 0.35 + u * 0.65;
      const angle = lerp(Math.PI * 0.84, 0.0, a);
      const baseDist = lerp(27.0, 9.8, Math.pow(u, 1.35));
      const sideBulge = Math.sin(a * Math.PI) * 5.8;
      const dist = baseDist + sideBulge;
      const arcPos: [number, number, number] = [
        Math.sin(angle) * dist,
        lerp(LF_STAND_MOUNT_Y + 7.2, row0Cam.pos[1], Math.pow(u, 1.35)),
        Math.cos(angle) * dist,
      ];
      const settleMix = Math.pow(u, 2.4);
      cameraPos = [
        lerp(arcPos[0], row0Cam.pos[0], settleMix),
        lerp(arcPos[1], row0Cam.pos[1], settleMix),
        lerp(arcPos[2], row0Cam.pos[2], settleMix),
      ];
      const midTarget: [number, number, number] = [0, LF_STAND_MOUNT_Y + 5.8, -0.9];
      cameraTarget = [
        lerp(midTarget[0], row0Cam.target[0], p),
        lerp(midTarget[1], row0Cam.target[1], p),
        lerp(midTarget[2], row0Cam.target[2], p),
      ];
      cameraFov = lerp(44, 38, p);
    } else if (t < beatEnd) {
      const c = evaluateBuildCamera(t);
      cameraPos = c.pos;
      cameraTarget = c.target;
      cameraFov = c.fov;
    } else if (t < revealEnd) {
      // Dramatic slow pull-back with graceful 3/4 hero swing settling front-center
      const p = easeInOutCubic(clamp01((t - beatEnd) / (revealEnd - beatEnd)));
      const orbitAngle = Math.sin(p * Math.PI) * 0.32; // Gentle 3/4 hero swing settling dead-center
      const basePos: [number, number, number] = [
        lerp(topHoldCam.pos[0], fullHeroPos[0], p),
        lerp(topHoldCam.pos[1], fullHeroPos[1], p),
        lerp(topHoldCam.pos[2], fullHeroPos[2], p),
      ];
      const offsetX = Math.sin(orbitAngle) * 11.2 * Math.sin(p * Math.PI);
      cameraPos = [basePos[0] + offsetX, basePos[1], basePos[2]];
      cameraTarget = [
        lerp(topHoldCam.target[0], fullMidWorld[0], p),
        lerp(topHoldCam.target[1], fullMidWorld[1], p),
        lerp(topHoldCam.target[2], fullMidWorld[2], p),
      ];
      cameraFov = lerp(38, 42, p);
    } else {
      // Dynamic showcase starting from the new 80% anchor:
      // 80% center -> right zoom-in 65% -> right zoom-out 80% -> left zoom-in 65% -> left zoom-out 80% -> center 80%
      const u = clamp01((t - revealEnd) / Math.max(0.1, duration - revealEnd));
      const yBase = fullHeroPos[1] - fullMidWorld[1];

      const keys: Array<{
        u: number;
        azDeg: number;
        dist: number;
        yOffset: number;
        targetYBias: number;
        fov: number;
      }> = [
        { u: 0.0, azDeg: 0, dist: dist80, yOffset: yBase, targetYBias: 0.0, fov: 42 },
        { u: 0.22, azDeg: 18, dist: dist65, yOffset: yBase + 0.45, targetYBias: 0.35, fov: 42 },
        { u: 0.42, azDeg: 15, dist: dist80, yOffset: yBase + 0.15, targetYBias: 0.05, fov: 42 },
        { u: 0.62, azDeg: -18, dist: dist65, yOffset: yBase + 0.35, targetYBias: 0.25, fov: 42 },
        { u: 0.82, azDeg: -15, dist: dist80, yOffset: yBase + 0.1, targetYBias: 0.05, fov: 42 },
        { u: 1.0, azDeg: 0, dist: dist80, yOffset: yBase, targetYBias: 0.0, fov: 42 },
      ];

      let ka = keys[0];
      let kb = keys[keys.length - 1];
      for (let i = 0; i < keys.length - 1; i++) {
        if (u >= keys[i].u && u <= keys[i + 1].u) {
          ka = keys[i];
          kb = keys[i + 1];
          break;
        }
      }
      const lp = easeInOutCubic(clamp01((u - ka.u) / Math.max(0.001, kb.u - ka.u)));
      const az = (lerp(ka.azDeg, kb.azDeg, lp) * Math.PI) / 180;
      const dist = lerp(ka.dist, kb.dist, lp);
      const tgt: [number, number, number] = [
        fullMidWorld[0],
        fullMidWorld[1] + lerp(ka.targetYBias, kb.targetYBias, lp),
        fullMidWorld[2],
      ];
      cameraTarget = tgt;
      cameraPos = [
        tgt[0] + Math.sin(az) * dist,
        tgt[1] + lerp(ka.yOffset, kb.yOffset, lp),
        tgt[2] + Math.cos(az) * dist,
      ];
      cameraFov = lerp(ka.fov, kb.fov, lp);
    }

    const cubes: AtlasCubePose[] = Array.from({ length: LF_TOTAL_CUBES }, () => ({
      visible: false,
      pos: [0, 0, 0],
      rot: [0, 0, 0],
      scale: 1,
    }));

    let activeHero: AtlasFrameState['activeHero'] = null;

    for (let i = 0; i < scheduledSlots.length; i++) {
      const s = scheduledSlots[i];
      if (t < s.start) continue;

      const rest = getAtlasSlotLocalPos(s.gridRow, s.col);
      const hero = heroByCube.get(s.cubeIndex);

      if (t < s.end) {
        const p = clamp01((t - s.start) / (s.end - s.start));
        if (s.style === 'slide-ledge') {
          // Pop directly on the bottom ledge at entry edge and glide smoothly across to slot
          const slideDist = s.dir === 1 ? -1.45 : 1.45;
          const x = lerp(rest[0] + slideDist, rest[0], easeOutCubic(p));
          const sc = Math.min(1, Math.max(0.12, easeOutBack(clamp01(p / 0.48), 1.1)));
          cubes[s.cubeIndex] = { visible: true, pos: [x, rest[1], rest[2]], rot: [0, 0, 0], scale: sc };
        } else if (s.style === 'pop-drop') {
          // Pop slightly above its resting slot, drop cleanly onto the row beneath with a crisp micro-bounce
          if (p < 0.72) {
            const dp = clamp01(p / 0.72);
            const sc = Math.min(1, Math.max(0.18, easeOutCubic(clamp01(p / 0.28))));
            cubes[s.cubeIndex] = {
              visible: true,
              pos: [rest[0], lerp(rest[1] + 1.35, rest[1], easeInQuad(dp)), rest[2]],
              rot: [0, 0, 0],
              scale: sc,
            };
          } else {
            const bp = clamp01((p - 0.72) / 0.28);
            const hop = Math.sin(bp * Math.PI) * 0.14;
            cubes[s.cubeIndex] = { visible: true, pos: [rest[0], rest[1] + hop, rest[2]], rot: [0, 0, 0], scale: 1 };
          }
        } else if (s.style === 'flip-in') {
          // Crisp forward flip straight into the board slot
          const ep = easeOutCubic(p);
          const flipX = (1 - ep) * Math.PI * 0.75 * (s.col % 2 === 0 ? 1 : -1);
          const sc = Math.min(1, Math.max(0.16, easeOutBack(clamp01(p / 0.52), 1.08)));
          cubes[s.cubeIndex] = {
            visible: true,
            pos: [rest[0], rest[1] + (1 - ep) * 0.28, rest[2] + (1 - ep) * 0.72],
            rot: [flipX, 0, (1 - ep) * 0.18 * s.dir],
            scale: sc,
          };
        } else {
          // Upper magnetic wave snap-slide forward onto the backplate
          const ep = easeOutBack(p, 1.05);
          cubes[s.cubeIndex] = {
            visible: true,
            pos: [rest[0], rest[1] + (1 - easeOutCubic(p)) * 0.2, rest[2] + (1 - easeOutCubic(p)) * 1.15],
            rot: [0, (1 - easeOutCubic(p)) * 0.35 * s.dir, 0],
            scale: Math.min(1.04, Math.max(0.14, ep)),
          };
        }

        // If this cube is a scrambled hero cube, show it scrambled already as it lands!
        if (hero) {
          activeHero = { cubeIndex: hero.cubeIndex, plan: hero.plan, moveIndex: 0, moveProgress: 0 };
        }
        continue;
      }

      // Cube has landed; check if it's currently executing its hero pull-out & solve!
      if (hero && t < hero.slideInEnd) {
        let zOff = 0;
        let yOff = 0;
        let rx = 0;
        let ry = 0;
        let moveIndex = 0;
        let moveProgress = 0;

        if (t < hero.pullOutStart) {
          zOff = 0;
          moveIndex = 0;
          moveProgress = 0;
        } else if (t < hero.solveStart) {
          const pp = easeOutCubic(clamp01((t - hero.pullOutStart) / (hero.solveStart - hero.pullOutStart)));
          zOff = pp * 2.15;
          yOff = Math.sin(pp * Math.PI) * 0.18;
          moveIndex = 0;
          moveProgress = 0;
        } else if (t < hero.solveEnd) {
          const u = (t - hero.solveStart) * 0.8;
          const envIn = easeOutCubic(clamp01((t - hero.solveStart) / 0.15));
          const envOut = easeOutCubic(clamp01((hero.solveEnd - t) / 0.15));
          const env = Math.min(envIn, envOut);
          zOff = 2.15;
          yOff = (Math.sin(u * 3.0) * 0.08 + Math.sin(u * 5.2) * 0.03) * env;
          rx = Math.sin(u * 2.1) * 0.05 * env;
          ry = Math.cos(u * 1.9) * 0.07 * env;

          if (t >= hero.movesTEnd) {
            moveIndex = hero.plan.solveMoves.length;
            moveProgress = 1;
          } else if (t >= hero.movesTStart) {
            const scaled = ((t - hero.movesTStart) / (hero.movesTEnd - hero.movesTStart)) * hero.plan.solveMoves.length;
            moveIndex = Math.floor(scaled);
            moveProgress = easeInOutCubic(scaled - moveIndex);
          }
        } else {
          // Slide cleanly straight back flush into the easel
          const sp = easeInOutCubic(clamp01((t - hero.solveEnd) / (hero.slideInEnd - hero.solveEnd)));
          zOff = (1 - sp) * 2.15;
          moveIndex = hero.plan.solveMoves.length;
          moveProgress = 1;
        }

        cubes[s.cubeIndex] = {
          visible: true,
          pos: [rest[0], rest[1] + yOff, rest[2] + zOff],
          rot: [rx, ry, 0],
          scale: 1,
        };
        activeHero = { cubeIndex: hero.cubeIndex, plan: hero.plan, moveIndex, moveProgress };
        continue;
      }

      // Resting flush in its easel slot
      cubes[s.cubeIndex] = { visible: true, pos: rest, rot: [0, 0, 0], scale: 1 };
    }

    return { cameraPos, cameraTarget, cameraFov, easelTiltRad, cubes, activeHero };
  };

  return { duration, phases, sfxCues, heroSolves, evaluate };
}
