export const VOLLEY_HALF_COURT_X = 2.12;
export const VOLLEY_PLAYER_Z = 2.22;
export const VOLLEY_CPU_Z = -2.22;
export const VOLLEY_CAT_HIT_HALF_WIDTH = 0.68;
export const VOLLEY_CPU_HIT_HALF_WIDTH = 0.58;
export const VOLLEY_PLAYER_MOVE_SPEED = 5.4;
export const VOLLEY_CPU_MOVE_SPEED = 2.1;
export const VOLLEY_CPU_REACTION_BASE_SEC = 0.21;
export const VOLLEY_CPU_REACTION_SPIKE_SEC = 0.26;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Computes corner-clamped directional return velocity for Taboon so edge hits
 * angle sharply toward the far corners inside the white sand ropes instead of flying out of bounds.
 */
export function computePlayerVolleyVelocity(params: {
  ballX: number;
  ballZ: number;
  hitOffset: number;
  catVelX: number;
  isSpike: boolean;
  rallySpeedBoost: number;
}): { vx: number; vz: number } {
  const vz = -(3.35 * params.rallySpeedBoost * (params.isSpike ? 1.18 : 1.0));
  const flightSec = Math.max(0.25, Math.abs(VOLLEY_CPU_Z - params.ballZ) / Math.abs(vz));
  const normOffset = clamp(params.hitOffset / VOLLEY_CAT_HIT_HALF_WIDTH, -1, 1);
  const velBias = clamp(params.catVelX * 0.08, -0.35, 0.35);
  const maxReachX = VOLLEY_HALF_COURT_X - 0.16;
  const aimSpread = VOLLEY_HALF_COURT_X - 0.18;
  const targetLandingX = clamp(normOffset * aimSpread + velBias, -maxReachX, maxReachX);
  const vx = (targetLandingX - params.ballX) / flightSec;
  return { vx, vz };
}

/**
 * Steps Sammy & Pip's reaction delay and speed-capped court tracking so crisp
 * angled shots & Power Spikes beat the bots fairly.
 */
export function stepCpuVolleyballChase(params: {
  cpuX: number;
  ballX: number;
  ballVx: number;
  ballVz: number;
  reactionTimer: number;
  targetX: number;
  dt: number;
}): { cpuX: number; velX: number; reactionTimer: number; targetX: number } {
  const nextTimer = Math.max(0, params.reactionTimer - params.dt);
  let nextTarget = params.targetX;

  if (params.ballVz < 0) {
    if (nextTimer <= 0) {
      nextTarget = clamp(
        params.ballX + params.ballVx * 0.22,
        -VOLLEY_HALF_COURT_X + 0.46,
        VOLLEY_HALF_COURT_X - 0.46
      );
    }
  } else {
    nextTarget = 0;
  }

  const maxStep = VOLLEY_CPU_MOVE_SPEED * params.dt;
  const delta = clamp(nextTarget - params.cpuX, -maxStep, maxStep);
  const nextCpuX = clamp(
    params.cpuX + delta,
    -VOLLEY_HALF_COURT_X + 0.46,
    VOLLEY_HALF_COURT_X - 0.46
  );
  const velX = params.dt > 1e-5 ? (nextCpuX - params.cpuX) / params.dt : 0;

  return {
    cpuX: nextCpuX,
    velX,
    reactionTimer: nextTimer,
    targetX: nextTarget,
  };
}

/**
 * Formats singular vs plural kitten cheering callout cleanly.
 */
export function formatKittenCheerSuffix(
  kittens: number,
  isSpike: boolean,
  rallyCount: number
): string {
  if (kittens <= 0 || (!isSpike && rallyCount < 3)) return '';
  return kittens === 1 ? ' 1 kitten cheers!' : ` ${kittens} kittens cheer!`;
}

/**
 * Computes corner-safe opponent return velocity from Sammy & Pip's paddle offset.
 */
export function computeCpuReturnVelocity(
  cpuOffset: number,
  rallySpeedBoost: number
): { vx: number; vz: number } {
  return {
    vx: clamp(
      (cpuOffset / VOLLEY_CPU_HIT_HALF_WIDTH) * 2.1 + (Math.random() - 0.5) * 1.45,
      -2.5,
      2.5
    ),
    vz: 3.25 * rallySpeedBoost,
  };
}
