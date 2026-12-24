import type { SfxCue, TemplateId } from '../types/studio';
import {
  clamp01,
  createSeededRng,
  easeInCubic,
  easeInOutCubic,
  easeInQuart,
  easeOutBack,
  easeOutCubic,
  easeOutQuart,
  lerp,
} from './seededRandom';
import { CUBE_SIZE, CUBIE_SIZE, TRAY_FLOOR_THICKNESS, TRAY_WALL_HEIGHT, getCubeSlotPosition } from './rubiksGeometry';
import { buildSolvePlan, type SolvePlan } from './cubeMath';
import { DEFAULT_TEMPLATE_CAMERAS } from './defaultCameras';

export interface CubePose {
  visible: boolean;
  pos: [number, number, number];
  rot: [number, number, number]; // Euler XYZ
  scale: number;
}

export interface SceneFrameState {
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  cameraFov: number;
  cubes: CubePose[]; // 25 entries ordered row*5 + col
  mosaicScale: number;
  mosaicOffsetY: number;
  mosaicVisible: boolean;
  trapdoorOpen: number; // 0 = closed flat, 1 = wide open downward
  reflectionOpacity: number;
  centerSolve: {
    active: boolean;
    moveIndex: number;
    moveProgress: number;
  };
  shadowOpacity: number;
  floorCutoutOpacity: number; // 1 = bright hole visible under hollow tray in Prism
}

/**
 * Exact outer border placement order matching Everest & Swiss reference MP4s:
 * 4 corners first -> 4 edge midpoints -> 8 remaining border slots.
 */
const OUTER_RING_ORDER: Array<[number, number]> = [
  [4, 0], [0, 4], [0, 0], [4, 4],
  [0, 2], [4, 2], [2, 0], [2, 4],
  [0, 1], [0, 3], [4, 1], [4, 3],
  [1, 0], [3, 0], [1, 4], [3, 4],
];

/** Inner 8-cube ring around center (2,2) */
const INNER_RING_ORDER: Array<[number, number]> = [
  [1, 1], [1, 2], [1, 3],
  [2, 3], [3, 3], [3, 2],
  [3, 1], [2, 1],
];

/** Counter-clockwise inward spiral starting at bottom-left (Neon) */
const NEON_SPIRAL_ORDER: Array<[number, number]> = [
  [4, 0], [4, 1], [4, 2], [4, 3], [4, 4],
  [3, 4], [2, 4], [1, 4], [0, 4],
  [0, 3], [0, 2], [0, 1], [0, 0],
  [1, 0], [2, 0], [3, 0],
  [3, 1], [3, 2], [3, 3], [2, 3],
  [1, 3], [1, 2], [1, 1], [2, 1],
];

/** Column-by-column left -> right, bottom -> top within each column (Prism) */
const PRISM_DROP_ORDER: Array<[number, number]> = (() => {
  const list: Array<[number, number]> = [];
  for (let col = 0; col < 5; col++) {
    for (let row = 4; row >= 0; row--) {
      list.push([row, col]);
    }
  }
  return list;
})();

const REST_CUBE_Y = TRAY_FLOOR_THICKNESS + CUBE_SIZE / 2;
/** Full clear height above surrounding cubes so bottom of center cube floats with clean air gap */
const CENTER_SOLVE_LIFT_Y = REST_CUBE_Y + CUBE_SIZE + 0.36;

export function createCubeSlotIndex(row: number, col: number): number {
  return row * 5 + col;
}

export interface CompiledChoreography {
  templateId: TemplateId;
  duration: number;
  solvePlan: SolvePlan;
  sfxCues: SfxCue[];
  evaluate: (t: number) => SceneFrameState;
}

function emptyCubes(): CubePose[] {
  return Array.from({ length: 25 }, () => ({
    visible: false,
    pos: [0, REST_CUBE_Y, 0],
    rot: [0, 0, 0],
    scale: 1,
  }));
}

/**
 * Computes exact dead-center Y height for the center cube (row 2, col 2):
 * 1) Pops up straight along +Y into clear air above all neighbor cubes (zero X/Z drift, zero intersection)
 * 2) Stays elevated strictly while solving
 * 3) Slams straight down fast onto the rigid tray floor
 * 4) Immediate natural gravity rebound (zero wait on impact):
 *    half of the top cubie high (CUBIE_SIZE * 0.5), 4 frames up + 3 frames down back to REST_CUBE_Y
 */
const BOUNCE_UP_DUR = 4 / 60;
const BOUNCE_DOWN_DUR = 3 / 60;
const BOUNCE_TOTAL_DUR = BOUNCE_UP_DUR + BOUNCE_DOWN_DUR;
const SLAM_DUR = 0.14;
const BOUNCE_HEIGHT = CUBIE_SIZE * 0.5;

const easeOutQuad = (p: number) => 1 - (1 - p) * (1 - p);
const easeInQuad = (p: number) => p * p;

function computeCenterCubeY(t: number, solveStart: number, solveEnd: number): number {
  const liftDur = 0.22;
  const slamEnd = solveEnd - BOUNCE_TOTAL_DUR;
  const slamStart = slamEnd - SLAM_DUR;
  const bounceUpEnd = slamEnd + BOUNCE_UP_DUR;
  const bounceDownEnd = solveEnd;

  if (t <= solveStart) return REST_CUBE_Y;
  if (t < solveStart + liftDur) {
    const p = clamp01((t - solveStart) / liftDur);
    return lerp(REST_CUBE_Y, CENTER_SOLVE_LIFT_Y, easeOutCubic(p));
  }
  if (t < slamStart) {
    return CENTER_SOLVE_LIFT_Y;
  }
  if (t < slamEnd) {
    const p = clamp01((t - slamStart) / SLAM_DUR);
    return lerp(CENTER_SOLVE_LIFT_Y, REST_CUBE_Y, easeInQuad(p));
  }
  if (t < bounceUpEnd) {
    // Zero pause: rebounds instantaneously on contact along a natural decelerating arc
    const p = clamp01((t - slamEnd) / BOUNCE_UP_DUR);
    return REST_CUBE_Y + BOUNCE_HEIGHT * easeOutQuad(p);
  }
  if (t < bounceDownEnd) {
    // Natural gravity acceleration back flush onto the tray floor
    const p = clamp01((t - bounceUpEnd) / BOUNCE_DOWN_DUR);
    return REST_CUBE_Y + BOUNCE_HEIGHT * (1 - easeInQuad(p));
  }
  return REST_CUBE_Y;
}

/** Static high-angle front-elevated camera saved in defaultCameras.ts */
const LOCKED_CAM_POS: [number, number, number] = DEFAULT_TEMPLATE_CAMERAS.everest.pos;
const LOCKED_CAM_TARGET: [number, number, number] = DEFAULT_TEMPLATE_CAMERAS.everest.target;
const LOCKED_CAM_FOV = DEFAULT_TEMPLATE_CAMERAS.everest.fov;

/** Dynamic Prism camera endpoints saved in defaultCameras.ts */
const PRISM_LOW_POS: [number, number, number] = DEFAULT_TEMPLATE_CAMERAS.prism.lowPos;
const PRISM_LOW_TARGET: [number, number, number] = DEFAULT_TEMPLATE_CAMERAS.prism.lowTarget;
const PRISM_HIGH_POS: [number, number, number] = DEFAULT_TEMPLATE_CAMERAS.prism.highPos;
const PRISM_HIGH_TARGET: [number, number, number] = DEFAULT_TEMPLATE_CAMERAS.prism.highTarget;

function buildSpawnerChoreography(
  templateId: 'everest' | 'swiss',
  seed: number,
  duration: number,
  outerEnd: number,
  innerEnd: number,
  solveStart: number,
  solveEnd: number,
  endingStart: number,
  loopTailStart: number,
  moveCount: number
): CompiledChoreography {
  const rng = createSeededRng(seed + 17);
  const solvePlan = buildSolvePlan(seed, moveCount);
  const sfxCues: SfxCue[] = [];

  const outerStart = 0.12;
  const outerStep = (outerEnd - outerStart) / OUTER_RING_ORDER.length;
  const outerDirs = OUTER_RING_ORDER.map(() => (rng() < 0.5 ? 1 : -1));

  OUTER_RING_ORDER.forEach((slot, idx) => {
    const landTime = outerStart + (idx + 0.85) * outerStep;
    sfxCues.push({
      time: landTime,
      file: 'cube-pop',
      volume: idx < 4 ? 0.5 : 0.36,
      rate: 0.92 + (idx % 5) * 0.04,
      label: `Outer cube (${slot[0] + 1},${slot[1] + 1})`,
    });
  });

  const innerStart = outerEnd;
  const innerStep = (innerEnd - innerStart) / INNER_RING_ORDER.length;
  INNER_RING_ORDER.forEach((slot, idx) => {
    const landTime = innerStart + (idx + 0.82) * innerStep;
    sfxCues.push({
      time: landTime,
      file: 'cube-pop',
      volume: 0.42,
      rate: 1.02 + (idx % 4) * 0.04,
      label: `Inner cube (${slot[0] + 1},${slot[1] + 1})`,
    });
  });

  // Crisp fast solve moves finish right before the slam-down drop
  const movesTStart = solveStart + 0.24;
  const movesTEnd = solveEnd - BOUNCE_TOTAL_DUR - SLAM_DUR - 0.03;
  const moveDur = (movesTEnd - movesTStart) / solvePlan.solveMoves.length;
  solvePlan.solveMoves.forEach((mv, idx) => {
    sfxCues.push({
      time: movesTStart + idx * moveDur,
      file: 'rubik-crank',
      volume: 0.85,
      rate: 0.96 + ((idx * 3) % 5) * 0.02,
      label: `Rubik crank ${mv.label}`,
    });
  });

  // Rigid landing clack on slam impact + crisp bounce settle
  sfxCues.push({
    time: solveEnd - BOUNCE_TOTAL_DUR,
    file: 'cube-land',
    volume: 0.72,
    rate: 1.0,
    label: 'Center slam landing',
  });
  sfxCues.push({
    time: solveEnd - 0.01,
    file: 'cube-land',
    volume: 0.44,
    rate: 1.24,
    label: 'Rigid bounce settle',
  });

  // Uniform 0.5s scale-down into center (instant pop-out disabled across all templates)
  sfxCues.push({
    time: endingStart,
    file: 'scale-whoosh',
    volume: 0.74,
    rate: 1.05,
    label: 'Uniform scale-down ending',
  });

  sfxCues.sort((a, b) => a.time - b.time);

  const evaluate = (rawT: number): SceneFrameState => {
    const t = Math.max(0, Math.min(duration, rawT));
    const cubes = emptyCubes();

    if (t < 0.08 || t >= loopTailStart) {
      return {
        cameraPos: LOCKED_CAM_POS,
        cameraTarget: LOCKED_CAM_TARGET,
        cameraFov: LOCKED_CAM_FOV,
        cubes,
        mosaicScale: 1,
        mosaicOffsetY: 0,
        mosaicVisible: false,
        trapdoorOpen: 0,
        reflectionOpacity: 0,
        centerSolve: { active: false, moveIndex: solvePlan.solveMoves.length, moveProgress: 1 },
        shadowOpacity: 0.9,
        floorCutoutOpacity: 0,
      };
    }

    const swapRings = templateId === 'swiss';

    const applyCenterSpawnerPose = (
      target: { x: number; z: number },
      p: number,
      dir: number
    ): CubePose => {
      const flyP = easeInOutCubic(clamp01((p - 0.12) / 0.88));
      const scaleP = easeOutBack(clamp01(p / 0.42), 1.15);
      const spin = (1 - easeOutCubic(p)) * Math.PI * 2.2 * dir;
      const lift = Math.sin(flyP * Math.PI) * 1.15;
      return {
        visible: true,
        pos: [lerp(0, target.x, flyP), REST_CUBE_Y + 0.35 * (1 - flyP) + lift, lerp(0, target.z, flyP)],
        rot: [spin * 0.55, spin, spin * 0.25],
        scale: Math.max(0.08, scaleP),
      };
    };

    const applyFlipInPlacePose = (
      target: { x: number; z: number },
      p: number,
      i: number
    ): CubePose => {
      const ep = easeOutBack(p, 1.05);
      const flip = (1 - easeOutCubic(p)) * Math.PI * 0.92;
      return {
        visible: true,
        pos: [target.x, REST_CUBE_Y + (1 - easeOutCubic(p)) * 0.65, target.z],
        rot: [flip * (i % 2 === 0 ? 1 : -1), 0, flip * (i % 2 === 0 ? 0.25 : -0.25)],
        scale: Math.max(0.15, ep),
      };
    };

    const applyOuterFlipPose = (
      target: { x: number; z: number },
      p: number,
      i: number
    ): CubePose => {
      // Strictly clamped scale so outer cubes never overshoot wider than the 0.015 tray clearance
      const scale = Math.min(1, Math.max(0.15, easeOutCubic(clamp01(p / 0.34))));
      const flipPhaseEnd = 0.56;
      const hoverSettledY = TRAY_WALL_HEIGHT + CUBE_SIZE / 2 + 0.06;

      if (p < flipPhaseEnd) {
        const fp = easeOutCubic(p / flipPhaseEnd);
        const flip = (1 - fp) * Math.PI * 0.92;
        const rx = flip * (i % 2 === 0 ? 1 : -1);
        const rz = flip * (i % 2 === 0 ? 0.22 : -0.22);
        // Exact rotated bounding-box half-height so no corner ever touches or pokes through the tray wall
        const cX = Math.abs(Math.cos(rx));
        const sX = Math.abs(Math.sin(rx));
        const cZ = Math.abs(Math.cos(rz));
        const sZ = Math.abs(Math.sin(rz));
        const halfH = (CUBE_SIZE / 2) * (cX * cZ + sX + cX * sZ);
        const airY = lerp(TRAY_WALL_HEIGHT + 1.35, hoverSettledY, fp);
        const safeY = Math.max(airY, TRAY_WALL_HEIGHT + halfH * scale + 0.04);
        return {
          visible: true,
          pos: [target.x, safeY, target.z],
          rot: [rx, 0, rz],
          scale,
        };
      }

      // Upright drop straight down inside the tray walls with zero tilt
      const dp = clamp01((p - flipPhaseEnd) / (1 - flipPhaseEnd));
      return {
        visible: true,
        pos: [target.x, lerp(hoverSettledY, REST_CUBE_Y, easeInQuad(dp)), target.z],
        rot: [0, 0, 0],
        scale: 1,
      };
    };

    // 1. Outer Ring (Everest: center spawner fly-out; Swiss: swapped to rim-cleared flip-in-place)
    for (let i = 0; i < OUTER_RING_ORDER.length; i++) {
      const [row, col] = OUTER_RING_ORDER[i];
      const idx = createCubeSlotIndex(row, col);
      const tStart = outerStart + i * outerStep;
      const tEnd = swapRings ? tStart + outerStep * 1.12 : tStart + outerStep;
      const target = getCubeSlotPosition(row, col);

      if (t >= tEnd) {
        cubes[idx] = { visible: true, pos: [target.x, REST_CUBE_Y, target.z], rot: [0, 0, 0], scale: 1 };
      } else if (t >= tStart) {
        const p = clamp01((t - tStart) / (tEnd - tStart));
        cubes[idx] = swapRings
          ? applyOuterFlipPose(target, p, i)
          : applyCenterSpawnerPose(target, p, outerDirs[i]);
      }
    }

    // 2. Inner Ring (Everest: flip-in-place; Swiss: swapped to center spawner fly-out)
    for (let i = 0; i < INNER_RING_ORDER.length; i++) {
      const [row, col] = INNER_RING_ORDER[i];
      const idx = createCubeSlotIndex(row, col);
      const tStart = innerStart + i * innerStep;
      const tEnd = swapRings ? tStart + innerStep : tStart + innerStep * 1.12;
      const target = getCubeSlotPosition(row, col);

      if (t >= tEnd) {
        cubes[idx] = { visible: true, pos: [target.x, REST_CUBE_Y, target.z], rot: [0, 0, 0], scale: 1 };
      } else if (t >= tStart) {
        const p = clamp01((t - tStart) / (tEnd - tStart));
        cubes[idx] = swapRings
          ? applyCenterSpawnerPose(target, p, outerDirs[i % outerDirs.length])
          : applyFlipInPlacePose(target, p, i);
      }
    }

    // 3. Center cube (row 2, col 2) strictly at x=0, z=0, zero tilt, lifted clear above neighbors + slam bounce
    const centerIdx = createCubeSlotIndex(2, 2);
    let centerSolve = { active: false, moveIndex: solvePlan.solveMoves.length, moveProgress: 1 };

    if (t >= solveStart) {
      if (t < solveEnd) {
        const yPos = computeCenterCubeY(t, solveStart, solveEnd);
        let moveIdx = 0;
        let moveProgress = 0;
        if (t >= movesTEnd) {
          moveIdx = solvePlan.solveMoves.length;
          moveProgress = 1;
        } else if (t >= movesTStart) {
          const local = (t - movesTStart) / (movesTEnd - movesTStart);
          const scaled = local * solvePlan.solveMoves.length;
          moveIdx = Math.floor(scaled);
          moveProgress = easeInOutCubic(scaled - moveIdx);
        }
        centerSolve = { active: true, moveIndex: moveIdx, moveProgress };

        cubes[centerIdx] = {
          visible: true,
          pos: [0, yPos, 0],
          rot: [0, 0, 0],
          scale: 1,
        };
      } else {
        cubes[centerIdx] = { visible: true, pos: [0, REST_CUBE_Y, 0], rot: [0, 0, 0], scale: 1 };
      }
    }

    // 4. All 25 cubes smoothly scale down together into center over final 0.5s before video end
    let mosaicScale = 1;
    const mosaicOffsetY = 0;
    let mosaicVisible = true;
    if (t >= endingStart) {
      const p = clamp01((t - endingStart) / Math.max(0.05, loopTailStart - endingStart));
      mosaicScale = Math.max(0.001, 1 - easeInCubic(p));
      mosaicVisible = p < 0.99;
    }

    return {
      cameraPos: LOCKED_CAM_POS,
      cameraTarget: LOCKED_CAM_TARGET,
      cameraFov: LOCKED_CAM_FOV,
      cubes,
      mosaicScale,
      mosaicOffsetY,
      mosaicVisible,
      trapdoorOpen: 0,
      reflectionOpacity: 0,
      centerSolve,
      shadowOpacity: 0.9,
      floorCutoutOpacity: 0,
    };
  };

  return { templateId, duration, solvePlan, sfxCues, evaluate };
}

function buildPrismChoreography(seed: number): CompiledChoreography {
  const duration = 7.6;
  const dropStart = 0.08;
  const dropPhaseEnd = 5.2;
  const holdEnd = 6.2; // Exact 1.0s overhead showcase hold!
  const loopTailStart = 7.1;

  const solvePlan = buildSolvePlan(seed, 0);
  const sfxCues: SfxCue[] = [];

  const slotSpacing = (dropPhaseEnd - 0.52 - dropStart) / PRISM_DROP_ORDER.length;
  const fallDuration = 0.48;

  PRISM_DROP_ORDER.forEach((slot, idx) => {
    const landTime = dropStart + idx * slotSpacing + fallDuration;
    sfxCues.push({
      time: landTime,
      file: 'cube-land',
      volume: 0.44,
      rate: 0.92 + ((idx * 3) % 6) * 0.03,
      label: `Drop land (${slot[0] + 1},${slot[1] + 1})`,
    });
  });

  sfxCues.push({
    time: holdEnd + 0.05,
    file: 'trapdoor-drop',
    volume: 0.8,
    rate: 1.0,
    label: 'Trapdoor plunge',
  });
  sfxCues.push({
    time: holdEnd + 0.55,
    file: 'trapdoor-close',
    volume: 0.68,
    rate: 1.0,
    label: 'Bottom flaps close',
  });

  sfxCues.sort((a, b) => a.time - b.time);

  const evaluate = (rawT: number): SceneFrameState => {
    const t = Math.max(0, Math.min(duration, rawT));
    const cubes = emptyCubes();

    // Dynamic vertical tilt-up-and-return camera
    const tiltUp = easeInOutCubic(clamp01((t - 4.45) / 0.95));
    const tiltDown = easeInOutCubic(clamp01((t - (holdEnd + 0.04)) / 0.78));
    const camBlend = Math.max(0, tiltUp * (1 - tiltDown));

    const cameraPos: [number, number, number] = [
      lerp(PRISM_LOW_POS[0], PRISM_HIGH_POS[0], camBlend),
      lerp(PRISM_LOW_POS[1], PRISM_HIGH_POS[1], camBlend),
      lerp(PRISM_LOW_POS[2], PRISM_HIGH_POS[2], camBlend),
    ];
    const cameraTarget: [number, number, number] = [
      lerp(PRISM_LOW_TARGET[0], PRISM_HIGH_TARGET[0], camBlend),
      lerp(PRISM_LOW_TARGET[1], PRISM_HIGH_TARGET[1], camBlend),
      lerp(PRISM_LOW_TARGET[2], PRISM_HIGH_TARGET[2], camBlend),
    ];

    if (t < 0.05 || t >= loopTailStart) {
      return {
        cameraPos: PRISM_LOW_POS,
        cameraTarget: PRISM_LOW_TARGET,
        cameraFov: 38,
        cubes,
        mosaicScale: 1,
        mosaicOffsetY: 0,
        mosaicVisible: false,
        trapdoorOpen: 0,
        reflectionOpacity: 0.28,
        centerSolve: { active: false, moveIndex: 0, moveProgress: 1 },
        shadowOpacity: 0.68,
        floorCutoutOpacity: 0,
      };
    }

    for (let i = 0; i < PRISM_DROP_ORDER.length; i++) {
      const [row, col] = PRISM_DROP_ORDER[i];
      const idx = createCubeSlotIndex(row, col);
      const tStart = dropStart + i * slotSpacing;
      const tEnd = tStart + fallDuration;
      const target = getCubeSlotPosition(row, col);

      if (t >= tEnd) {
        const settleP = clamp01((t - tEnd) / 0.08);
        const hop = Math.sin(settleP * Math.PI) * 0.045;
        cubes[idx] = { visible: true, pos: [target.x, REST_CUBE_Y + hop, target.z], rot: [0, 0, 0], scale: 1 };
      } else if (t >= tStart) {
        const p = clamp01((t - tStart) / fallDuration);
        const y = lerp(8.5, REST_CUBE_Y, easeInCubic(p));
        cubes[idx] = { visible: true, pos: [target.x, y, target.z], rot: [0, 0, 0], scale: 1 };
      }
    }

    let trapdoorOpen = 0;
    let mosaicOffsetY = 0;
    let mosaicVisible = true;
    let floorCutoutOpacity = 0;

    if (t >= holdEnd) {
      const ep = clamp01((t - holdEnd) / (loopTailStart - holdEnd));
      if (ep < 0.28) {
        trapdoorOpen = easeOutCubic(ep / 0.28);
      } else if (ep < 0.56) {
        trapdoorOpen = 1;
      } else {
        trapdoorOpen = 1 - easeInOutCubic((ep - 0.56) / 0.44);
      }
      floorCutoutOpacity = trapdoorOpen;

      if (ep < 0.52) {
        const dropP = easeInCubic(clamp01((ep - 0.04) / 0.44));
        mosaicOffsetY = -dropP * 6.0;
      } else {
        mosaicVisible = false;
      }
    }

    return {
      cameraPos,
      cameraTarget,
      cameraFov: 38,
      cubes,
      mosaicScale: 1,
      mosaicOffsetY,
      mosaicVisible,
      trapdoorOpen,
      reflectionOpacity: 0.28,
      centerSolve: { active: false, moveIndex: 0, moveProgress: 1 },
      shadowOpacity: lerp(0.68, 0.35, trapdoorOpen * 0.5),
      floorCutoutOpacity,
    };
  };

  return { templateId: 'prism', duration, solvePlan, sfxCues, evaluate };
}

function buildNeonChoreography(seed: number, moveCount: number): CompiledChoreography {
  const duration = 6.2;
  const spiralStart = 0.1;
  const spiralEnd = 2.2;
  const solveStart = 2.2;
  const solveEnd = 4.75; // Crisp 9-move solve (8–11 random) + visible 5f/4f slam bounce
  const endingStart = 5.7; // 0.95s finished image hold -> 0.5s uniform scale-down into center
  const loopTailStart = 6.16;

  const solvePlan = buildSolvePlan(seed, moveCount);
  const sfxCues: SfxCue[] = [];

  const step = (spiralEnd - spiralStart) / NEON_SPIRAL_ORDER.length;
  NEON_SPIRAL_ORDER.forEach((slot, idx) => {
    sfxCues.push({
      time: spiralStart + (idx + 0.72) * step,
      file: 'cube-pop',
      volume: 0.34,
      rate: 0.94 + (idx % 6) * 0.035,
      label: `Spiral cube (${slot[0] + 1},${slot[1] + 1})`,
    });
  });

  const mStart = solveStart + 0.24;
  const mEnd = solveEnd - BOUNCE_TOTAL_DUR - SLAM_DUR - 0.03;
  const moveDur = (mEnd - mStart) / solvePlan.solveMoves.length;
  solvePlan.solveMoves.forEach((mv, idx) => {
    sfxCues.push({
      time: mStart + idx * moveDur,
      file: 'rubik-crank',
      volume: 0.85,
      rate: 0.96 + ((idx * 3) % 5) * 0.02,
      label: `Rubik crank ${mv.label}`,
    });
  });

  sfxCues.push({
    time: solveEnd - BOUNCE_TOTAL_DUR,
    file: 'cube-land',
    volume: 0.72,
    rate: 1.0,
    label: 'Center slam landing',
  });
  sfxCues.push({
    time: solveEnd - 0.01,
    file: 'cube-land',
    volume: 0.44,
    rate: 1.24,
    label: 'Rigid bounce settle',
  });

  sfxCues.push({
    time: endingStart,
    file: 'scale-whoosh',
    volume: 0.74,
    rate: 1.05,
    label: 'Uniform scale-down ending',
  });

  sfxCues.sort((a, b) => a.time - b.time);

  const evaluate = (rawT: number): SceneFrameState => {
    const t = Math.max(0, Math.min(duration, rawT));
    const cubes = emptyCubes();

    if (t < 0.06 || t >= loopTailStart) {
      return {
        cameraPos: LOCKED_CAM_POS,
        cameraTarget: LOCKED_CAM_TARGET,
        cameraFov: LOCKED_CAM_FOV,
        cubes,
        mosaicScale: 1,
        mosaicOffsetY: 0,
        mosaicVisible: false,
        trapdoorOpen: 0,
        reflectionOpacity: 0,
        centerSolve: { active: false, moveIndex: solvePlan.solveMoves.length, moveProgress: 1 },
        shadowOpacity: 0.9,
        floorCutoutOpacity: 0,
      };
    }

    for (let i = 0; i < NEON_SPIRAL_ORDER.length; i++) {
      const [row, col] = NEON_SPIRAL_ORDER[i];
      const idx = createCubeSlotIndex(row, col);
      const tStart = spiralStart + i * step;
      const tEnd = tStart + step * 1.45;
      const target = getCubeSlotPosition(row, col);

      if (t >= tEnd) {
        cubes[idx] = { visible: true, pos: [target.x, REST_CUBE_Y, target.z], rot: [0, 0, 0], scale: 1 };
      } else if (t >= tStart) {
        const p = clamp01((t - tStart) / (tEnd - tStart));
        const sc = easeOutBack(p, 1.18);
        const flip = (1 - easeOutQuart(p)) * Math.PI * 0.55;
        cubes[idx] = {
          visible: true,
          pos: [target.x, REST_CUBE_Y + (1 - easeOutCubic(p)) * 0.28, target.z],
          rot: [flip, 0, flip * 0.3],
          scale: Math.max(0.08, sc),
        };
      }
    }

    // Center cube strictly centered at (0, y, 0), lifted clear above neighbors, fast slam + rigid bounce
    const centerIdx = createCubeSlotIndex(2, 2);
    let centerSolve = { active: false, moveIndex: solvePlan.solveMoves.length, moveProgress: 1 };

    if (t >= solveStart) {
      if (t < solveEnd) {
        const yPos = computeCenterCubeY(t, solveStart, solveEnd);
        let moveIdx = 0;
        let moveProgress = 0;
        if (t >= mEnd) {
          moveIdx = solvePlan.solveMoves.length;
          moveProgress = 1;
        } else if (t >= mStart) {
          const scaled = ((t - mStart) / (mEnd - mStart)) * solvePlan.solveMoves.length;
          moveIdx = Math.floor(scaled);
          moveProgress = easeInOutCubic(scaled - moveIdx);
        }
        centerSolve = { active: true, moveIndex: moveIdx, moveProgress };

        cubes[centerIdx] = {
          visible: true,
          pos: [0, yPos, 0],
          rot: [0, 0, 0],
          scale: 1,
        };
      } else {
        cubes[centerIdx] = { visible: true, pos: [0, REST_CUBE_Y, 0], rot: [0, 0, 0], scale: 1 };
      }
    }

    let mosaicScale = 1;
    let mosaicVisible = true;
    if (t >= endingStart) {
      const p = clamp01((t - endingStart) / Math.max(0.05, loopTailStart - endingStart));
      mosaicScale = Math.max(0.001, 1 - easeInCubic(p));
      mosaicVisible = p < 0.99;
    }

    return {
      cameraPos: LOCKED_CAM_POS,
      cameraTarget: LOCKED_CAM_TARGET,
      cameraFov: LOCKED_CAM_FOV,
      cubes,
      mosaicScale,
      mosaicOffsetY: 0,
      mosaicVisible,
      trapdoorOpen: 0,
      reflectionOpacity: 0,
      centerSolve,
      shadowOpacity: 0.72,
      floorCutoutOpacity: 0,
    };
  };

  return { templateId: 'neon', duration, solvePlan, sfxCues, evaluate };
}

export function compileChoreography(templateId: TemplateId, seed: number): CompiledChoreography {
  // Default template move counts: Everest=9, Swiss=8, Neon=9.
  // Created projects with custom seeds vary randomly across [8, 9, 10, 11].
  const randomProjectMoves = 8 + (Math.abs(seed) % 4);
  const everestMoveCount = seed === 40821 ? 9 : randomProjectMoves;
  const swissMoveCount = seed === 19283 ? 8 : randomProjectMoves;
  const neonMoveCount = seed === 90451 ? 9 : randomProjectMoves;
  switch (templateId) {
    case 'everest':
      return buildSpawnerChoreography('everest', seed, 8.3, 2.6, 4.3, 4.3, 6.85, 7.8, 8.26, everestMoveCount);
    case 'swiss':
      return buildSpawnerChoreography('swiss', seed, 8.35, 2.6, 4.3, 4.3, 6.85, 7.85, 8.3, swissMoveCount);
    case 'prism':
      return buildPrismChoreography(seed);
    case 'neon':
      return buildNeonChoreography(seed, neonMoveCount);
  }
}
