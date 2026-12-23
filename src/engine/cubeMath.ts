import * as THREE from 'three';
import { createSeededRng } from './seededRandom';

export type Axis = 'x' | 'y' | 'z';

export interface CubeMove {
  axis: Axis;
  layer: -1 | 0 | 1; // -1, 0 (slice), or +1
  quarterTurns: 1 | -1 | 2;
  label: string;
}

export interface CubieState {
  home: [number, number, number];
  pos: [number, number, number];
  quat: THREE.Quaternion;
}

const AXIS_VECTORS: Record<Axis, THREE.Vector3> = {
  x: new THREE.Vector3(1, 0, 0),
  y: new THREE.Vector3(0, 1, 0),
  z: new THREE.Vector3(0, 0, 1),
};

const MOVE_LABELS: Record<Axis, Record<-1 | 0 | 1, string>> = {
  x: { [-1]: 'L', 0: 'M', 1: 'R' },
  y: { [-1]: 'D', 0: 'E', 1: 'U' },
  z: { [-1]: 'B', 0: 'S', 1: 'F' },
};

function roundCoord(v: number): -1 | 0 | 1 {
  const r = Math.round(v);
  if (r < -0.5) return -1;
  if (r > 0.5) return 1;
  return 0;
}

function rotateCoord90(pos: [number, number, number], axis: Axis, quarterTurns: number): [number, number, number] {
  const q = new THREE.Quaternion().setFromAxisAngle(AXIS_VECTORS[axis], quarterTurns * (Math.PI / 2));
  const v = new THREE.Vector3(pos[0], pos[1], pos[2]).applyQuaternion(q);
  return [roundCoord(v.x), roundCoord(v.y), roundCoord(v.z)];
}

/**
 * Generates a deterministic, varied scramble move sequence avoiding consecutive moves on the same axis+layer.
 * Then reverses & inverts them to create the exact solve sequence that locks every sticker mathematically flush.
 */
export function generateSolveSequence(seed: number, moveCount: number): CubeMove[] {
  const rng = createSeededRng(seed);
  const axes: Axis[] = ['x', 'y', 'z'];
  const layers: Array<-1 | 0 | 1> = [-1, 0, 1];
  const turns: Array<1 | -1 | 2> = [1, -1, 1, -1, 2];

  const moves: CubeMove[] = [];
  let lastAxis: Axis | null = null;
  let lastLayer: number | null = null;

  for (let i = 0; i < moveCount; i++) {
    let axis = axes[Math.floor(rng() * axes.length)];
    let layer = layers[Math.floor(rng() * layers.length)];
    let guard = 0;
    while (axis === lastAxis && layer === lastLayer && guard < 12) {
      axis = axes[Math.floor(rng() * axes.length)];
      layer = layers[Math.floor(rng() * layers.length)];
      guard++;
    }
    // Prefer outer faces so side colors flash dramatically; sprinkle slice moves for speedcube realism.
    if (layer === 0 && rng() < 0.55) {
      layer = rng() < 0.5 ? -1 : 1;
    }
    const quarterTurns = turns[Math.floor(rng() * turns.length)];
    const base = MOVE_LABELS[axis][layer];
    const suffix = quarterTurns === 2 ? '2' : quarterTurns === -1 ? "'" : '';
    moves.push({ axis, layer, quarterTurns, label: `${base}${suffix}` });
    lastAxis = axis;
    lastLayer = layer;
  }

  return moves;
}

export function invertMoves(moves: CubeMove[]): CubeMove[] {
  return [...moves].reverse().map((m) => {
    const q = (m.quarterTurns === 2 ? 2 : -m.quarterTurns) as 1 | -1 | 2;
    const base = MOVE_LABELS[m.axis][m.layer];
    const suffix = q === 2 ? '2' : q === -1 ? "'" : '';
    return { axis: m.axis, layer: m.layer, quarterTurns: q, label: `${base}${suffix}` };
  });
}

export interface SolvePlan {
  solveMoves: CubeMove[];
  /** Snapshots before each solve move (length = solveMoves.length + 1). Index 0 is fully scrambled; last index is solved identity. */
  snapshots: CubieState[][];
}

export function buildSolvePlan(seed: number, moveCount: number): SolvePlan {
  const scrambleMoves = generateSolveSequence(seed, moveCount);
  const solveMoves = invertMoves(scrambleMoves);

  // Start from solved state, apply scramble backwards (same as inverse of solveMoves) to get scrambled start.
  const current: CubieState[] = [];
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        current.push({
          home: [x, y, z],
          pos: [x, y, z],
          quat: new THREE.Quaternion(),
        });
      }
    }
  }

  // Apply scrambleMoves in reverse order of solveMoves so playing solveMoves forward returns strictly to identity!
  for (let i = solveMoves.length - 1; i >= 0; i--) {
    const move = solveMoves[i];
    const invQ = move.quarterTurns === 2 ? -2 : -move.quarterTurns;
    const rotQ = new THREE.Quaternion().setFromAxisAngle(AXIS_VECTORS[move.axis], invQ * (Math.PI / 2));
    for (const c of current) {
      if (c.pos[move.axis === 'x' ? 0 : move.axis === 'y' ? 1 : 2] === move.layer) {
        c.pos = rotateCoord90(c.pos, move.axis, invQ);
        c.quat.premultiply(rotQ);
        c.quat.normalize();
      }
    }
  }

  const cloneState = (list: CubieState[]): CubieState[] =>
    list.map((c) => ({
      home: [c.home[0], c.home[1], c.home[2]],
      pos: [c.pos[0], c.pos[1], c.pos[2]],
      quat: c.quat.clone(),
    }));

  const snapshots: CubieState[][] = [cloneState(current)];

  for (const move of solveMoves) {
    const rotQ = new THREE.Quaternion().setFromAxisAngle(AXIS_VECTORS[move.axis], move.quarterTurns * (Math.PI / 2));
    for (const c of current) {
      if (c.pos[move.axis === 'x' ? 0 : move.axis === 'y' ? 1 : 2] === move.layer) {
        c.pos = rotateCoord90(c.pos, move.axis, move.quarterTurns);
        c.quat.premultiply(rotQ);
        c.quat.normalize();
      }
    }
    snapshots.push(cloneState(current));
  }

  return { solveMoves, snapshots };
}

// Reusable scratch math objects (zero GC per frame)
const _turnQuat = new THREE.Quaternion();
const _tempPos = new THREE.Vector3();

/**
 * Applies the exact interpolated 3x3x3 Rubik's Cube pose onto the 27 cubie meshes inside a cube Group.
 * @param cubieMeshes Array of 27 cubie Object3D nodes ordered matching `buildSolvePlan` homes
 * @param plan Precomputed solve plan
 * @param moveIndex Active move index (0 .. solveMoves.length - 1), or >= length for solved
 * @param moveProgress Eased progress [0..1] within the active move
 * @param cubieSpacing Distance between adjacent cubie centers
 */
export function applySolvePose(
  cubieMeshes: THREE.Object3D[],
  plan: SolvePlan,
  moveIndex: number,
  moveProgress: number,
  cubieSpacing: number
): void {
  const total = plan.solveMoves.length;
  if (moveIndex >= total) {
    // Fully solved identity pose
    const solved = plan.snapshots[total];
    for (let i = 0; i < 27; i++) {
      const c = solved[i];
      const mesh = cubieMeshes[i];
      mesh.position.set(c.home[0] * cubieSpacing, c.home[1] * cubieSpacing, c.home[2] * cubieSpacing);
      mesh.quaternion.identity();
    }
    return;
  }

  const clampedIdx = Math.max(0, moveIndex);
  const snap = plan.snapshots[clampedIdx];
  const move = plan.solveMoves[clampedIdx];
  const axisVec = AXIS_VECTORS[move.axis];
  const angle = move.quarterTurns * (Math.PI / 2) * moveProgress;
  _turnQuat.setFromAxisAngle(axisVec, angle);
  const coordIdx = move.axis === 'x' ? 0 : move.axis === 'y' ? 1 : 2;

  for (let i = 0; i < 27; i++) {
    const c = snap[i];
    const mesh = cubieMeshes[i];
    _tempPos.set(c.pos[0] * cubieSpacing, c.pos[1] * cubieSpacing, c.pos[2] * cubieSpacing);
    mesh.quaternion.copy(c.quat);

    if (c.pos[coordIdx] === move.layer && moveProgress > 0) {
      _tempPos.applyQuaternion(_turnQuat);
      mesh.quaternion.premultiply(_turnQuat);
    }
    mesh.position.copy(_tempPos);
  }
}

export function resetCubiesSolved(cubieMeshes: THREE.Object3D[], cubieSpacing: number): void {
  let idx = 0;
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        const mesh = cubieMeshes[idx++];
        if (!mesh) continue;
        mesh.position.set(x * cubieSpacing, y * cubieSpacing, z * cubieSpacing);
        mesh.quaternion.identity();
      }
    }
  }
}
