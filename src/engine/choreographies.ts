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
import {
  TEMPLATE_DEFAULT_SEEDS,
  getInnerRingOrder,
  getNeonSpiralOrder,
  getOuterRingOrder,
  getPrismDropOrder,
  getProjectMoveCount,
} from './arrangementRules';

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
const BOUNCE_UP_DUR = 6 / 60;
const BOUNCE_DOWN_DUR = 4 / 60;
const BOUNCE_TOTAL_DUR = BOUNCE_UP_DUR + BOUNCE_DOWN_DUR;
const SLAM_DUR = 0.21; // 67% speed of prior 0.14s slam-down (0.14 / 0.67 ≈ 0.21s)
const BOUNCE_HEIGHT = CUBIE_SIZE; // Exact height of one cubie of the 3x3 cube
/** Per-move solve duration (0.7x speed of prior ~0.2248s/move) so total solve time scales dynamically with move count */
const PER_MOVE_DUR = 0.32;

// Measured MP3 transient onset/peak offsets (seconds) so audible hits land dead-on exact visual frames
const ONSET_CUBE_POP = 0.009;       // cube-pop.mp3 peak at 9.8ms
const ONSET_CUBE_LAND = 0.007;      // cube-land.mp3 peak at 6.8ms
const ONSET_RUBIK_CRANK = 0.028;    // rubik-crank.mp3 first audible turn crack at 28.3ms
const ONSET_SPIRAL_POP = 0.013;     // spiral-pop.mp3 first pop onset at 13.2ms
const ONSET_TRAPDOOR_CLOSE = 0.064; // trapdoor-close.mp3 panel thud peak at 64.5ms

const easeOutQuad = (p: number) => 1 - (1 - p) * (1 - p);
const easeInQuad = (p: number) => p * p;

function computeCenterCubePose(
  t: number,
  solveStart: number,
  solveEnd: number,
  seed: number
): { pos: [number, number, number]; rot: [number, number, number] } {
  const liftDur = 0.22;
  const slamEnd = solveEnd - BOUNCE_TOTAL_DUR;
  const slamStart = slamEnd - SLAM_DUR;
  const bounceUpEnd = slamEnd + BOUNCE_UP_DUR;
  const bounceDownEnd = solveEnd;

  if (t <= solveStart) return { pos: [0, REST_CUBE_Y, 0], rot: [0, 0, 0] };
  if (t < solveStart + liftDur) {
    const p = clamp01((t - solveStart) / liftDur);
    return {
      pos: [0, lerp(REST_CUBE_Y, CENTER_SOLVE_LIFT_Y, easeOutCubic(p)), 0],
      rot: [0, 0, 0],
    };
  }
  if (t < slamStart) {
    // Organic weightless hovering using layered, asymmetric sine/cosine waves.
    // Envelope smoothly eases from 0 -> 1 after lift and back 1 -> 0 before slam so landing is dead flat.
    const hoverStart = solveStart + liftDur;
    const hoverSpan = Math.max(0.01, slamStart - hoverStart);
    const elapsed = t - hoverStart;
    const u = elapsed * 0.8; // Slowed floating speed to 0.8x (80%)
    const envIn = easeOutCubic(clamp01(elapsed / 0.16));
    const envOut = easeOutCubic(clamp01((slamStart - t) / 0.16));
    const env = Math.min(envIn, envOut, hoverSpan < 0.2 ? 0.4 : 1);
    const p1 = (Math.abs(seed) % 31) * 0.21;
    const p2 = (Math.abs(seed * 7) % 29) * 0.23;

    const dy = (Math.sin(u * 3.1 + p1) * 0.095 + Math.sin(u * 5.7 + p2) * 0.036) * env;
    const dx = (Math.sin(u * 2.2 + p2) * 0.036 + Math.cos(u * 4.1 + p1) * 0.015) * env;
    const dz = (Math.cos(u * 1.9 + p1) * 0.032 + Math.sin(u * 4.4 + p2) * 0.014) * env;
    const rx = Math.sin(u * 2.5 + p1) * 0.044 * env; // ~2.5° gentle pitch
    const ry = Math.sin(u * 1.6 + p2) * 0.036 * env; // ~2.1° gentle yaw
    const rz = Math.cos(u * 2.3 + p2) * 0.04 * env;  // ~2.3° gentle roll

    return {
      pos: [dx, CENTER_SOLVE_LIFT_Y + dy, dz],
      rot: [rx, ry, rz],
    };
  }
  if (t < slamEnd) {
    const p = clamp01((t - slamStart) / SLAM_DUR);
    return {
      pos: [0, lerp(CENTER_SOLVE_LIFT_Y, REST_CUBE_Y, easeInQuad(p)), 0],
      rot: [0, 0, 0],
    };
  }
  if (t < bounceUpEnd) {
    // Zero pause: rebounds instantaneously on contact along a natural decelerating arc
    const p = clamp01((t - slamEnd) / BOUNCE_UP_DUR);
    return {
      pos: [0, REST_CUBE_Y + BOUNCE_HEIGHT * easeOutQuad(p), 0],
      rot: [0, 0, 0],
    };
  }
  if (t < bounceDownEnd) {
    // Natural gravity acceleration back flush onto the tray floor
    const p = clamp01((t - bounceUpEnd) / BOUNCE_DOWN_DUR);
    return {
      pos: [0, REST_CUBE_Y + BOUNCE_HEIGHT * (1 - easeInQuad(p)), 0],
      rot: [0, 0, 0],
    };
  }
  return { pos: [0, REST_CUBE_Y, 0], rot: [0, 0, 0] };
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
  const defaultSeed = TEMPLATE_DEFAULT_SEEDS[templateId];
  const outerOrder = getOuterRingOrder(seed, defaultSeed);
  const innerOrder = getInnerRingOrder(seed, defaultSeed);
  const rng = createSeededRng(seed + 17);
  const solvePlan = buildSolvePlan(seed, moveCount);
  const sfxCues: SfxCue[] = [];

  const swapRings = templateId === 'swiss';
  const outerStart = 0.12;
  const outerStep = (outerEnd - outerStart) / outerOrder.length;
  const outerDirs = outerOrder.map(() => (rng() < 0.5 ? 1 : -1));

  // Sync pop strictly to exact visual touchdown frame (outer ring uses 1.12x span in Swiss, 1.0x in Everest)
  outerOrder.forEach((slot, idx) => {
    const outerEndMult = swapRings ? 1.12 : 1.0;
    const landTime = Math.max(0, outerStart + (idx + outerEndMult) * outerStep - ONSET_CUBE_POP);
    sfxCues.push({
      time: landTime,
      file: 'cube-pop',
      volume: idx < 4 ? 0.52 : 0.42,
      rate: 0.92 + (idx % 5) * 0.04,
      label: `Outer cube (${slot[0] + 1},${slot[1] + 1})`,
    });
  });

  const innerStart = outerEnd;
  const innerStep = (innerEnd - innerStart) / innerOrder.length;
  innerOrder.forEach((slot, idx) => {
    const innerEndMult = swapRings ? 1.0 : 1.12;
    const landTime = Math.max(0, innerStart + (idx + innerEndMult) * innerStep - ONSET_CUBE_POP);
    sfxCues.push({
      time: landTime,
      file: 'cube-pop',
      volume: 0.45,
      rate: 1.02 + (idx % 4) * 0.04,
      label: `Inner cube (${slot[0] + 1},${slot[1] + 1})`,
    });
  });

  // Crisp solve moves at 0.7x speed finish right before the slam-down drop; shift left by measured 28ms lead-in
  const movesTStart = solveStart + 0.24;
  const movesTEnd = solveEnd - BOUNCE_TOTAL_DUR - SLAM_DUR - 0.03;
  const moveDur = (movesTEnd - movesTStart) / solvePlan.solveMoves.length;
  solvePlan.solveMoves.forEach((mv, idx) => {
    sfxCues.push({
      time: Math.max(0, movesTStart + idx * moveDur - ONSET_RUBIK_CRANK),
      file: 'rubik-crank',
      volume: 0.68, // Reduced to 80% of prior 0.85 level
      rate: 0.96 + ((idx * 3) % 5) * 0.02,
      label: `Rubik crank ${mv.label}`,
    });
  });

  // Clean matte-tray landing thock synced dead-on slam impact + bounce settle frames
  sfxCues.push({
    time: Math.max(0, solveEnd - BOUNCE_TOTAL_DUR - ONSET_CUBE_LAND),
    file: 'cube-land',
    volume: 0.68,
    rate: 1.0,
    label: 'Center slam landing',
  });
  sfxCues.push({
    time: Math.max(0, solveEnd - ONSET_CUBE_LAND),
    file: 'cube-land',
    volume: 0.5,
    rate: 1.12, // Fuller settle thock matching the taller 1-cubie bounce
    label: 'Rigid bounce settle',
  });

  // Distinct ending audio cue: Everest full-length suction vortex at exact endingStart;
  // Swiss snap cascade timed so first hit lands right as the diagonal wave tilts mid-air after upright lift
  sfxCues.push({
    time: templateId === 'everest' ? endingStart : endingStart + 0.03,
    file: templateId === 'everest' ? 'vortex-exit' : 'wave-flip',
    volume: 0.82,
    rate: 1.0,
    label: templateId === 'everest' ? 'Reverse vortex exit' : 'Wave flip-out exit',
  });

  sfxCues.sort((a, b) => a.time - b.time);

  // Reverse vortex order for Everest (outer ring reversed -> inner ring reversed -> center last)
  const vortexOrder: Array<[number, number]> = [
    ...[...outerOrder].reverse(),
    ...[...innerOrder].reverse(),
    [2, 2],
  ];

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
    for (let i = 0; i < outerOrder.length; i++) {
      const [row, col] = outerOrder[i];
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
    for (let i = 0; i < innerOrder.length; i++) {
      const [row, col] = innerOrder[i];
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

    // 3. Center cube (row 2, col 2) hovers naturally during solving, then slams dead flat + 4f/3f bounce
    const centerIdx = createCubeSlotIndex(2, 2);
    let centerSolve = { active: false, moveIndex: solvePlan.solveMoves.length, moveProgress: 1 };

    if (t >= solveStart) {
      if (t < solveEnd) {
        const centerPose = computeCenterCubePose(t, solveStart, solveEnd, seed);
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
          pos: centerPose.pos,
          rot: centerPose.rot,
          scale: 1,
        };
      } else {
        cubes[centerIdx] = { visible: true, pos: [0, REST_CUBE_Y, 0], rot: [0, 0, 0], scale: 1 };
      }
    }

    // 4. Unique empty-tray ending per template
    const mosaicScale = 1;
    const mosaicOffsetY = 0;
    let mosaicVisible = true;
    if (t >= endingStart) {
      const endSpan = Math.max(0.05, loopTailStart - endingStart);
      const ep = clamp01((t - endingStart) / endSpan);

      if (templateId === 'everest') {
        // Everest — Reverse Vortex: peel cubes back into the center spawner along curved inward arcs
        for (let i = 0; i < vortexOrder.length; i++) {
          const [row, col] = vortexOrder[i];
          const idx = createCubeSlotIndex(row, col);
          const base = getCubeSlotPosition(row, col);
          const start = (i / vortexOrder.length) * 0.56;
          const localDur = 0.44;
          const p = clamp01((ep - start) / localDur);
          if (p <= 0) continue;
          if (p >= 0.99) {
            cubes[idx].visible = false;
            continue;
          }
          const pull = easeInCubic(p);
          const spin = pull * Math.PI * 1.8 * (i % 2 === 0 ? 1 : -1);
          const lift = Math.sin(p * Math.PI) * 0.92;
          cubes[idx] = {
            visible: true,
            pos: [lerp(base.x, 0, pull), REST_CUBE_Y + lift + pull * 0.42, lerp(base.z, 0, pull)],
            rot: [spin * 0.45, spin, spin * 0.2],
            scale: Math.max(0.01, 1 - easeInQuad(p)),
          };
        }
        mosaicVisible = ep < 0.995;
      } else {
        // Swiss — Rim-Safe Wave Flip-Out: lift cleanly clear of tray rim first, then flip & shrink to zero
        for (let row = 0; row < 5; row++) {
          for (let col = 0; col < 5; col++) {
            const idx = createCubeSlotIndex(row, col);
            const base = getCubeSlotPosition(row, col);
            const wave = (row + col) / 8; // diagonal wave 0..1
            const start = wave * 0.46;
            const localDur = 0.54;
            const p = clamp01((ep - start) / localDur);
            if (p <= 0) continue;
            if (p >= 0.99) {
              cubes[idx].visible = false;
              continue;
            }
            if (p < 0.36) {
              // Upright vertical lift straight out of the tray (zero wall contact)
              const lp = easeOutCubic(p / 0.36);
              cubes[idx] = {
                visible: true,
                pos: [base.x, lerp(REST_CUBE_Y, TRAY_WALL_HEIGHT + CUBE_SIZE / 2 + 0.16, lp), base.z],
                rot: [0, 0, 0],
                scale: 1,
              };
            } else {
              // Mid-air flip & shrink strictly clear above the tray rim
              const fp = clamp01((p - 0.36) / 0.64);
              const flip = easeInCubic(fp) * Math.PI * 0.85;
              const s = Math.max(0.01, 1 - easeInQuad(fp));
              const liftY = TRAY_WALL_HEIGHT + CUBE_SIZE / 2 + 0.16 + fp * 0.95;
              cubes[idx] = {
                visible: true,
                pos: [base.x, liftY, base.z],
                rot: [flip * ((row + col) % 2 === 0 ? 1 : -1), flip * 0.3, flip * 0.2],
                scale: s,
              };
            }
          }
        }
        mosaicVisible = ep < 0.995;
      }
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
  const duration = 8.9;
  const dropStart = 0.08;
  const dropPhaseEnd = 6.48;
  const holdEnd = 7.48; // Exact 1.0s overhead showcase hold!
  const loopTailStart = 8.38;

  const solvePlan = buildSolvePlan(seed, 0);
  const sfxCues: SfxCue[] = [];

  const prismDropOrder = getPrismDropOrder(seed, TEMPLATE_DEFAULT_SEEDS.prism);
  const slotSpacing = (dropPhaseEnd - 0.65 - dropStart) / prismDropOrder.length;
  const fallDuration = 0.6;

  prismDropOrder.forEach((slot, idx) => {
    const landTime = Math.max(0, dropStart + idx * slotSpacing + fallDuration - ONSET_CUBE_LAND);
    sfxCues.push({
      time: landTime,
      file: 'cube-land',
      volume: 0.52,
      rate: 0.92 + ((idx * 3) % 6) * 0.03,
      label: `Drop land (${slot[0] + 1},${slot[1] + 1})`,
    });
  });

  // Trigger hollow room-echo trapdoor release right as the flaps start swinging open at holdEnd
  sfxCues.push({
    time: Math.max(0, holdEnd - 0.004),
    file: 'trapdoor-drop',
    volume: 0.85,
    rate: 1.0,
    label: 'Trapdoor plunge',
  });
  // Align damped close thump peak dead-on the exact frame the flaps finish closing flat shut at loopTailStart
  sfxCues.push({
    time: Math.max(0, loopTailStart - ONSET_TRAPDOOR_CLOSE),
    file: 'trapdoor-close',
    volume: 0.78,
    rate: 1.0,
    label: 'Bottom flaps close',
  });

  sfxCues.sort((a, b) => a.time - b.time);

  const evaluate = (rawT: number): SceneFrameState => {
    const t = Math.max(0, Math.min(duration, rawT));
    const cubes = emptyCubes();

    // Dynamic vertical tilt-up-and-return camera
    const tiltUp = easeInOutCubic(clamp01((t - 5.65) / 1.05));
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

    for (let i = 0; i < prismDropOrder.length; i++) {
      const [row, col] = prismDropOrder[i];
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
  const spiralStart = 0.1;
  const spiralEnd = 2.73; // 0.8x fill speed (2.1s / 0.8 = 2.625s span)
  const solveStart = 2.73;
  const solveEnd = solveStart + 0.24 + moveCount * PER_MOVE_DUR + 0.03 + SLAM_DUR + BOUNCE_TOTAL_DUR;
  const endingStart = solveEnd + 0.95; // 0.95s finished image hold -> outward spiral vanish
  const loopTailStart = endingStart + 0.46;
  const duration = Number((endingStart + 0.51).toFixed(2)); // 7.6s for 9 moves, scales dynamically for 8–11

  const neonSpiralOrder = getNeonSpiralOrder(seed, TEMPLATE_DEFAULT_SEEDS.neon);
  const outwardVanishOrder: Array<[number, number]> = [[2, 2], ...[...neonSpiralOrder].reverse()];
  const solvePlan = buildSolvePlan(seed, moveCount);
  const sfxCues: SfxCue[] = [];

  const step = (spiralEnd - spiralStart) / neonSpiralOrder.length;
  // Trigger pop right at easeOutBack peak snap-in (~0.70 of the 1.45*step span), compensated for 9ms peak offset
  neonSpiralOrder.forEach((slot, idx) => {
    sfxCues.push({
      time: Math.max(0, spiralStart + (idx + 1.02) * step - ONSET_CUBE_POP),
      file: 'cube-pop',
      volume: 0.42,
      rate: 0.94 + (idx % 6) * 0.035,
      label: `Spiral cube (${slot[0] + 1},${slot[1] + 1})`,
    });
  });

  const mStart = solveStart + 0.24;
  const mEnd = solveEnd - BOUNCE_TOTAL_DUR - SLAM_DUR - 0.03;
  const moveDur = (mEnd - mStart) / solvePlan.solveMoves.length;
  solvePlan.solveMoves.forEach((mv, idx) => {
    sfxCues.push({
      time: Math.max(0, mStart + idx * moveDur - ONSET_RUBIK_CRANK),
      file: 'rubik-crank',
      volume: 0.68, // Reduced to 80% of prior 0.85 level
      rate: 0.96 + ((idx * 3) % 5) * 0.02,
      label: `Rubik crank ${mv.label}`,
    });
  });

  sfxCues.push({
    time: Math.max(0, solveEnd - BOUNCE_TOTAL_DUR - ONSET_CUBE_LAND),
    file: 'cube-land',
    volume: 0.68,
    rate: 1.0,
    label: 'Center slam landing',
  });
  sfxCues.push({
    time: Math.max(0, solveEnd - ONSET_CUBE_LAND),
    file: 'cube-land',
    volume: 0.5,
    rate: 1.12, // Fuller settle thock matching the taller 1-cubie bounce
    label: 'Rigid bounce settle',
  });

  sfxCues.push({
    time: Math.max(0, endingStart - ONSET_SPIRAL_POP),
    file: 'spiral-pop',
    volume: 0.82,
    rate: 1.0,
    label: 'Outward spiral vanish',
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

    for (let i = 0; i < neonSpiralOrder.length; i++) {
      const [row, col] = neonSpiralOrder[i];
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

    // Center cube hovers naturally while solving, then slams dead flat + 4f/3f half-cubie bounce
    const centerIdx = createCubeSlotIndex(2, 2);
    let centerSolve = { active: false, moveIndex: solvePlan.solveMoves.length, moveProgress: 1 };

    if (t >= solveStart) {
      if (t < solveEnd) {
        const centerPose = computeCenterCubePose(t, solveStart, solveEnd, seed);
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
          pos: centerPose.pos,
          rot: centerPose.rot,
          scale: 1,
        };
      } else {
        cubes[centerIdx] = { visible: true, pos: [0, REST_CUBE_Y, 0], rot: [0, 0, 0], scale: 1 };
      }
    }

    // Neon — Outward Spiral Vanish: ripples outward from center cube, each giving a crisp lift-pop to zero
    const mosaicScale = 1;
    let mosaicVisible = true;
    if (t >= endingStart) {
      const ep = clamp01((t - endingStart) / Math.max(0.05, loopTailStart - endingStart));
      for (let i = 0; i < outwardVanishOrder.length; i++) {
        const [row, col] = outwardVanishOrder[i];
        const idx = createCubeSlotIndex(row, col);
        const base = getCubeSlotPosition(row, col);
        const start = (i / outwardVanishOrder.length) * 0.62;
        const localDur = 0.38;
        const p = clamp01((ep - start) / localDur);
        if (p <= 0) continue;
        if (p >= 0.99) {
          cubes[idx].visible = false;
          continue;
        }
        const popLift = Math.sin(p * Math.PI) * 0.34;
        const sc = Math.max(0.01, 1 - easeInCubic(p));
        cubes[idx] = {
          visible: true,
          pos: [base.x, REST_CUBE_Y + popLift, base.z],
          rot: [0, easeInQuad(p) * 0.45, 0],
          scale: sc,
        };
      }
      mosaicVisible = ep < 0.995;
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
  // Created projects with custom seeds vary randomly across [8, 9, 10, 11] + arrangement order.
  const everestMoveCount = getProjectMoveCount(seed, TEMPLATE_DEFAULT_SEEDS.everest, 9);
  const swissMoveCount = getProjectMoveCount(seed, TEMPLATE_DEFAULT_SEEDS.swiss, 8);
  const neonMoveCount = getProjectMoveCount(seed, TEMPLATE_DEFAULT_SEEDS.neon, 9);
  switch (templateId) {
    case 'everest': {
      const solveStart = 5.35; // 0.8x outer (0.12-3.22) + inner (3.22-5.35)
      const solveEnd = solveStart + 0.24 + everestMoveCount * PER_MOVE_DUR + 0.03 + SLAM_DUR + BOUNCE_TOTAL_DUR;
      const endingStart = solveEnd + 0.95;
      const loopTailStart = endingStart + 0.46;
      const duration = Number((endingStart + 0.49).toFixed(2)); // 10.2s for 9 moves
      return buildSpawnerChoreography('everest', seed, duration, 3.22, 5.35, solveStart, solveEnd, endingStart, loopTailStart, everestMoveCount);
    }
    case 'swiss': {
      const solveStart = 5.35; // 0.8x outer (0.12-3.22) + inner (3.22-5.35)
      const solveEnd = solveStart + 0.24 + swissMoveCount * PER_MOVE_DUR + 0.03 + SLAM_DUR + BOUNCE_TOTAL_DUR;
      const endingStart = solveEnd + 1.0; // Exact 1.0s finished showcase hold
      const loopTailStart = endingStart + 0.45;
      const duration = Number((endingStart + 0.5).toFixed(2)); // Exact 0.5s ending -> 9.94s for 8 moves
      return buildSpawnerChoreography('swiss', seed, duration, 3.22, 5.35, solveStart, solveEnd, endingStart, loopTailStart, swissMoveCount);
    }
    case 'prism':
      return buildPrismChoreography(seed);
    case 'neon':
    case 'atlas':
      return buildNeonChoreography(seed, neonMoveCount);
  }
}
