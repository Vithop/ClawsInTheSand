import {
  type FpGaitCameraOffsets,
  type FpMovementState,
  type FpPostureMode,
  type FpPostureState,
} from './fpMovementPhysics';

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Computes head-stabilized feline gait camera micro-motion:
 * silky low-bounce vertical glide, gentle figure-8 lateral weight shift,
 * and neck-damped stride micro-roll (~15% of raw collar-cam shoulder roll).
 */
export function computeFpGaitCameraOffsets(params: {
  walkCycle: number;
  totalTime: number;
  speedRatio: number;
  sprintBlend: number;
  crouchBlend: number;
  grounded: boolean;
  isWading: boolean;
  playerX: number;
}): FpGaitCameraOffsets {
  const {
    walkCycle,
    totalTime,
    speedRatio,
    sprintBlend,
    crouchBlend,
    grounded,
    isWading,
    playerX,
  } = params;
  const move = clamp01(speedRatio);
  const waterWave = grounded && isWading ? Math.sin(totalTime * 2.4 + playerX * 0.4) * 0.02 : 0;

  if (!grounded) {
    return { verticalBob: 0, lateralSway: 0, gaitRoll: 0 };
  }

  const idleBreath = Math.sin(totalTime * 2.1) * 0.003 * (1 - move * 0.7);
  const verticalAmp = lerp(lerp(0.008, 0.015, sprintBlend), 0.003, crouchBlend);
  const swayAmp = lerp(lerp(0.01, 0.013, sprintBlend), 0.004, crouchBlend);
  const rollAmp = lerp(lerp(0.012, 0.022, sprintBlend), 0.005, crouchBlend);

  const verticalBob = Math.sin(walkCycle * 2) * verticalAmp * move + idleBreath + waterWave;
  const lateralSway = Math.sin(walkCycle) * swayAmp * move;
  const gaitRoll = Math.sin(walkCycle) * rollAmp * move;

  return { verticalBob, lateralSway, gaitRoll };
}

/**
 * Computes a discrete, quantized HUD posture snapshot so React only re-renders on meaningful transitions.
 */
export function computeFpPostureSnapshot(
  state: FpMovementState,
  crouchDesired: boolean
): FpPostureState {
  const isCrouched = crouchDesired || state.crouchBlend > 0.45;
  const pounceChargePct = state.isChargingPounce
    ? Math.min(100, Math.round((state.pounceCharge * 100) / 5) * 5)
    : 0;

  let mode: FpPostureMode = 'standing';
  if (state.isChargingPounce) {
    mode = 'charging';
  } else if (state.isPouncing) {
    mode = 'pouncing';
  } else if (!state.grounded) {
    mode = 'airborne';
  } else if (isCrouched) {
    mode = 'stalking';
  }

  return { mode, pounceChargePct, isCrouched };
}

export function isSameFpPosture(a: FpPostureState | null, b: FpPostureState | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.mode === b.mode && a.pounceChargePct === b.pounceChargePct && a.isCrouched === b.isCrouched
  );
}

/**
 * Computes the local camera-space Y lift needed so neither viewmodel paws nor
 * forearms can dip below the sand surface during crouch, pounce coil, or landing dips.
 */
export function computeViewmodelGroundLift(
  cameraY: number,
  pitch: number,
  sandFloorY: number,
  pawY: number,
  pawZ: number,
  armY: number,
  armZ: number,
  armLowestRadius = 0.038
): number {
  const cosP = Math.cos(pitch);
  if (cosP <= 0.25) return 0;
  const sinP = Math.sin(pitch);
  const pawWorldBottom = cameraY + (pawY - armLowestRadius) * cosP - pawZ * sinP;
  const armWorldBottom = cameraY + (armY - armLowestRadius) * cosP - armZ * sinP;
  const minWorldY = Math.min(pawWorldBottom, armWorldBottom);
  if (minWorldY >= sandFloorY) return 0;
  return (sandFloorY - minWorldY) / cosP;
}

/**
 * Computes Taboon's 2-joint look-down tail wag angles (base + phase-lagged sinuous tip)
 * across calm idle, walking stride, taut stalk, and excited pounce coil states.
 */
export function computeLookDownTailWag(
  totalTime: number,
  isMoving: boolean,
  walkCycle: number,
  crouchBlend: number,
  pounceCharge: number
): { baseYaw: number; tipYaw: number; tipPitch: number } {
  const calmAmp = lerp(0.28, 0.14, crouchBlend);
  const walkSway = isMoving ? Math.sin(walkCycle) * 0.16 : 0;
  const stalkTipFlick = crouchBlend > 0.2 ? Math.sin(totalTime * 4.6) * 0.22 * crouchBlend : 0;
  const pounceTwitch = pounceCharge > 0.04 ? Math.sin(totalTime * 16.5) * 0.34 * pounceCharge : 0;

  const baseYaw = Math.sin(totalTime * 2.6) * calmAmp + walkSway * 0.75 + pounceTwitch * 0.55;
  const tipYaw =
    Math.sin(totalTime * 2.6 - 0.85) * (calmAmp + 0.1) +
    walkSway * 0.9 +
    stalkTipFlick +
    pounceTwitch;
  const tipPitch = Math.sin(totalTime * 1.9 - 0.4) * 0.055 + pounceCharge * 0.08;
  return { baseYaw, tipYaw, tipPitch };
}
