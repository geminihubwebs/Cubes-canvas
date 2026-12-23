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
import { CUBE_SIZE, TRAY_FLOOR_THICKNESS, getCubeSlotPosition } from './rubiksGeometry';
import { buildSolvePlan, type SolvePlan } from './cubeMath';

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
 * 4) Quick micro bounce (~0.07s up + ~0.07s back down) settling flush at REST_CUBE_Y
 */
function computeCenterCubeY(t: number, solveStart: number, solveEnd: number): number {
  const liftDur = 0.22;
  const slamStart = solveEnd - 0.30;
  const slamEnd = slamStart + 0.14; // Fast rigid drop
  const bounceUpEnd = slamEnd + 0.08; // Quick small rebound upward
  const bounceDownEnd = bounceUpEnd + 0.08; // Snap flush onto floor

  if (t <= solveStart) return REST_CUBE_Y;
  if (t < solveStart + liftDur) {
    const p = clamp01((t - solveStart) / liftDur);
    return lerp(REST_CUBE_Y, CENTER_SOLVE_LIFT_Y, easeOutCubic(p));
  }
  if (t < slamStart) {
    return CENTER_SOLVE_LIFT_Y;
  }
  if (t < slamEnd) {
    const p = clamp01((t - slamStart) / (slamEnd - slamStart));
    return lerp(CENTER_SOLVE_LIFT_Y, REST_CUBE_Y, easeInCubic(p));
  }
  if (t < bounceUpEnd) {
    const p = clamp01((t - slamEnd) / (bounceUpEnd - slamEnd));
    return REST_CUBE_Y + 0.16 * easeOutCubic(p);
  }
  if (t < bounceDownEnd) {
    const p = clamp01((t - bounceUpEnd) / (bounceDownEnd - bounceUpEnd));
    return REST_CUBE_Y + 0.16 * (1 - easeInCubic(p));
  }
  return REST_CUBE_Y;
}

/** Static high-angle front-elevated camera zoomed out cleanly for 9:16 vertical frame */
const LOCKED_CAM_POS: [number, number, number] = [0, 16.7, 8.2];
const LOCKED_CAM_TARGET: [number, number, number] = [0, 0.35, -0.05];
const LOCKED_CAM_FOV = 36;

/** Dynamic Prism camera endpoints zoomed out to reveal falling cubes & full tray */
const PRISM_LOW_POS: [number, number, number] = [0, 10.2, 16.2];
const PRISM_LOW_TARGET: [number, number, number] = [0, 1.35, 0.0];
const PRISM_HIGH_POS: [number, number, number] = [0, 17.6, 7.6];
const PRISM_HIGH_TARGET: [number, number, number] = [0, 0.35, 0.0];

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
  const movesTEnd = solveEnd - 0.34;
  const moveDur = (movesTEnd - movesTStart) / solvePlan.solveMoves.length;
  solvePlan.solveMoves.forEach((mv, idx) => {
    sfxCues.push({
      time: movesTStart + idx * moveDur + 0.02,
      file: idx % 2 === 0 ? 'cube-turn' : 'cube-turn-alt',
      volume: 0.62,
      rate: 0.95 + ((idx * 7) % 5) * 0.03,
      label: `Center turn ${mv.label}`,
    });
  });

  // Rigid landing clack on slam impact + subtle bounce click
  sfxCues.push({
    time: solveEnd - 0.16,
    file: 'cube-land',
    volume: 0.62,
    rate: 1.02,
    label: 'Center slam landing',
  });
  sfxCues.push({
    time: solveEnd - 0.01,
    file: 'cube-turn',
    volume: 0.28,
    rate: 1.2,
    label: 'Rigid bounce settle',
  });

  // Both Everest and Swiss now use an instant pop-out cut at loopTailStart
  sfxCues.push({
    time: loopTailStart - 0.03,
    file: 'mosaic-vanish',
    volume: 0.72,
    rate: 1.0,
    label: 'Instant pop-out cut',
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

    // 1. Outer Ring via center spawner
    for (let i = 0; i < OUTER_RING_ORDER.length; i++) {
      const [row, col] = OUTER_RING_ORDER[i];
      const idx = createCubeSlotIndex(row, col);
      const tStart = outerStart + i * outerStep;
      const tEnd = tStart + outerStep;
      const target = getCubeSlotPosition(row, col);

      if (t >= tEnd) {
        cubes[idx] = { visible: true, pos: [target.x, REST_CUBE_Y, target.z], rot: [0, 0, 0], scale: 1 };
      } else if (t >= tStart) {
        const p = clamp01((t - tStart) / outerStep);
        const flyP = easeInOutCubic(clamp01((p - 0.12) / 0.88));
        const scaleP = easeOutBack(clamp01(p / 0.42), 1.15);
        const spin = (1 - easeOutCubic(p)) * Math.PI * 2.2 * outerDirs[i];
        const lift = Math.sin(flyP * Math.PI) * 1.15;
        cubes[idx] = {
          visible: true,
          pos: [lerp(0, target.x, flyP), REST_CUBE_Y + 0.35 * (1 - flyP) + lift, lerp(0, target.z, flyP)],
          rot: [spin * 0.55, spin, spin * 0.25],
          scale: Math.max(0.08, scaleP),
        };
      }
    }

    // 2. Inner Ring fill
    for (let i = 0; i < INNER_RING_ORDER.length; i++) {
      const [row, col] = INNER_RING_ORDER[i];
      const idx = createCubeSlotIndex(row, col);
      const tStart = innerStart + i * innerStep;
      const tEnd = tStart + innerStep * 1.12;
      const target = getCubeSlotPosition(row, col);

      if (t >= tEnd) {
        cubes[idx] = { visible: true, pos: [target.x, REST_CUBE_Y, target.z], rot: [0, 0, 0], scale: 1 };
      } else if (t >= tStart) {
        const p = clamp01((t - tStart) / (tEnd - tStart));
        const ep = easeOutBack(p, 1.05);
        const flip = (1 - easeOutCubic(p)) * Math.PI * 0.92;
        cubes[idx] = {
          visible: true,
          pos: [target.x, REST_CUBE_Y + (1 - easeOutCubic(p)) * 0.65, target.z],
          rot: [flip * (i % 2 === 0 ? 1 : -1), 0, flip * (i % 2 === 0 ? 0.25 : -0.25)],
          scale: Math.max(0.15, ep),
        };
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

    // 4. Both Everest & Swiss vanish cleanly at loopTailStart (0.5s before end)
    const mosaicScale = 1;
    const mosaicOffsetY = 0;
    const mosaicVisible = t < loopTailStart;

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

function buildNeonChoreography(seed: number): CompiledChoreography {
  const duration = 9.3;
  const spiralStart = 0.1;
  const spiralEnd = 2.2;
  const solveStart = 2.2;
  const solveEnd = 7.8; // Crisp 20-move solve + slam bounce
  const loopTailStart = 8.8; // Exact 1.0s completed image hold!

  const solvePlan = buildSolvePlan(seed, 20);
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
  const mEnd = solveEnd - 0.34;
  const moveDur = (mEnd - mStart) / solvePlan.solveMoves.length;
  solvePlan.solveMoves.forEach((mv, idx) => {
    sfxCues.push({
      time: mStart + idx * moveDur + 0.02,
      file: idx % 2 === 0 ? 'cube-turn' : 'cube-turn-alt',
      volume: 0.62,
      rate: 0.92 + ((idx * 5) % 6) * 0.03,
      label: `Center turn ${mv.label}`,
    });
  });

  sfxCues.push({
    time: solveEnd - 0.16,
    file: 'cube-land',
    volume: 0.62,
    rate: 1.02,
    label: 'Center slam landing',
  });
  sfxCues.push({
    time: solveEnd - 0.01,
    file: 'cube-turn',
    volume: 0.28,
    rate: 1.2,
    label: 'Rigid bounce settle',
  });

  sfxCues.push({
    time: loopTailStart - 0.03,
    file: 'mosaic-vanish',
    volume: 0.7,
    rate: 1.0,
    label: 'Instant pop-out cut',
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

    return {
      cameraPos: LOCKED_CAM_POS,
      cameraTarget: LOCKED_CAM_TARGET,
      cameraFov: LOCKED_CAM_FOV,
      cubes,
      mosaicScale: 1,
      mosaicOffsetY: 0,
      mosaicVisible: true,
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
  // Everest uses 9 moves by default; future project seeds pick randomly in [8, 9, 10, 11]
  const everestMoveCount = seed === 40821 ? 9 : 8 + (Math.abs(seed) % 4);
  switch (templateId) {
    case 'everest':
      return buildSpawnerChoreography('everest', seed, 8.3, 2.6, 4.3, 4.3, 6.8, 7.8, 7.8, everestMoveCount);
    case 'swiss':
      return buildSpawnerChoreography('swiss', seed, 8.9, 2.6, 4.3, 4.3, 7.4, 8.4, 8.4, 13);
    case 'prism':
      return buildPrismChoreography(seed);
    case 'neon':
      return buildNeonChoreography(seed);
  }
}
