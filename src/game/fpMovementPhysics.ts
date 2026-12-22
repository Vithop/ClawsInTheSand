/**
 * Pure, WebGL-free first-person feline movement physics for Taboon (Tibo):
 * authentic cat eye height (0.38m standing / 0.34m sprint / 0.22m stalk),
 * silky feline acceleration/deceleration glide, vertical jump integration,
 * coyote time, jump input buffering, charged pounce arc, head-stabilized
 * gait/turn banking roll, and jump/landing pitch choreography.
 */

export type FpPostureMode = 'standing' | 'stalking' | 'charging' | 'airborne' | 'pouncing';

export interface FpPostureState {
  mode: FpPostureMode;
  /** Quantized pounce charge percentage (0..100 in 5% increments) to avoid per-frame React spam. */
  pounceChargePct: number;
  isCrouched: boolean;
}

export interface FpMovementConfig {
  standingEyeHeight: number;
  sprintEyeHeightDrop: number;
  crouchEyeHeight: number;
  standingFov: number;
  sprintFov: number;
  crouchFov: number;
  walkSpeed: number;
  sprintSpeed: number;
  crouchSpeed: number;
  wadeSpeedMultiplier: number;
  accelTauSec: number;
  decelTauSec: number;
  gravity: number;
  jumpVelocity: number;
  coyoteTimeSec: number;
  jumpBufferSec: number;
  stepDownSnap: number;
  pounceChargeDurationSec: number;
  pounceMinChargeRatio: number;
  pounceMinHorizSpeed: number;
  pounceMaxHorizSpeed: number;
  pounceMinUpVelocity: number;
  pounceMaxUpVelocity: number;
  pounceAirDrag: number;
  pounceGroundDrag: number;
  landingDipMax: number;
  landingSpringOmega: number;
}

export const DEFAULT_FP_MOVEMENT_CONFIG: FpMovementConfig = {
  standingEyeHeight: 0.38,
  sprintEyeHeightDrop: 0.04,
  crouchEyeHeight: 0.22,
  standingFov: 74,
  sprintFov: 78,
  crouchFov: 66,
  walkSpeed: 3.6,
  sprintSpeed: 5.4,
  crouchSpeed: 1.9,
  wadeSpeedMultiplier: 0.78,
  accelTauSec: 0.08,
  decelTauSec: 0.11,
  gravity: -14.5,
  jumpVelocity: 4.6,
  coyoteTimeSec: 0.11,
  jumpBufferSec: 0.12,
  stepDownSnap: 0.13,
  pounceChargeDurationSec: 0.55,
  pounceMinChargeRatio: 0.2,
  pounceMinHorizSpeed: 5.0,
  pounceMaxHorizSpeed: 7.8,
  pounceMinUpVelocity: 3.9,
  pounceMaxUpVelocity: 3.6,
  pounceAirDrag: 1.8,
  pounceGroundDrag: 12.0,
  landingDipMax: 0.055,
  landingSpringOmega: 16.0,
};

export interface FpMovementState {
  feetY: number;
  verticalVelocity: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  crouchBlend: number;
  sprintBlend: number;
  velX: number;
  velZ: number;
  bankRoll: number;
  takeoffPitchKick: number;
  isChargingPounce: boolean;
  pounceCharge: number;
  pounceVelX: number;
  pounceVelZ: number;
  isPouncing: boolean;
  landingDip: number;
  landingDipVelocity: number;
}

export interface FpMovementStepInput {
  dt: number;
  groundY: number;
  forwardX: number;
  forwardZ: number;
  crouchDesired: boolean;
  spaceHeld: boolean;
  spaceJustPressed: boolean;
  spaceJustReleased: boolean;
  sprinting: boolean;
  isWading: boolean;
  /** Desired world-space movement vector (length 0..1) for smooth feline glide acceleration. */
  moveInputX?: number;
  moveInputZ?: number;
  /** Change in camera yaw this frame (radians) for subtle turn banking. */
  yawDelta?: number;
  /** Signed lateral strafe input (-1 left .. +1 right) for subtle strafe banking. */
  strafeInput?: number;
}

export interface FpMovementStepResult {
  eyeHeight: number;
  targetFov: number;
  moveSpeed: number;
  airControlFactor: number;
  stepX: number;
  stepZ: number;
  horizSpeed: number;
  sprintBlend: number;
  cameraBankRoll: number;
  cameraPitchOffset: number;
  pounceStepX: number;
  pounceStepZ: number;
  jumped: boolean;
  pounced: boolean;
  pounceChargeUsed: number;
  landed: boolean;
  landingImpactStrength: number;
  consumedCrouchToggle: boolean;
}

export interface FpGaitCameraOffsets {
  verticalBob: number;
  lateralSway: number;
  gaitRoll: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function createInitialFpMovementState(groundY = 0): FpMovementState {
  return {
    feetY: groundY,
    verticalVelocity: 0,
    grounded: true,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    crouchBlend: 0,
    sprintBlend: 0,
    velX: 0,
    velZ: 0,
    bankRoll: 0,
    takeoffPitchKick: 0,
    isChargingPounce: false,
    pounceCharge: 0,
    pounceVelX: 0,
    pounceVelZ: 0,
    isPouncing: false,
    landingDip: 0,
    landingDipVelocity: 0,
  };
}

/**
 * Advances feline jump/gravity, coyote time, jump buffer, crouch blend,
 * smooth feline glide velocity, charged pounce coil & launch, head-stabilized
 * banking roll, and critically-damped landing dip by dt seconds.
 */
export function stepFpMovement(
  state: FpMovementState,
  input: FpMovementStepInput,
  cfg: FpMovementConfig = DEFAULT_FP_MOVEMENT_CONFIG
): FpMovementStepResult {
  const dt = Math.max(0, Math.min(input.dt, 0.05));
  let jumped = false;
  let pounced = false;
  let pounceChargeUsed = 0;
  let landed = false;
  let landingImpactStrength = 0;
  let consumedCrouchToggle = false;

  // 1. Update coyote & jump-buffer timers
  if (state.grounded) {
    state.coyoteTimer = cfg.coyoteTimeSec;
  } else {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
  }
  state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);

  // 2. Handle Space press / hold / release for Jump vs Charged Pounce
  const canStartPounceCharge = input.crouchDesired && (state.grounded || state.coyoteTimer > 0);
  if (input.spaceJustPressed) {
    if (canStartPounceCharge) {
      state.isChargingPounce = true;
      state.pounceCharge = 0;
    } else {
      state.jumpBufferTimer = cfg.jumpBufferSec;
    }
  }

  if (state.isChargingPounce) {
    if (!input.crouchDesired || (!state.grounded && state.coyoteTimer <= 0)) {
      state.isChargingPounce = false;
      state.pounceCharge = 0;
    } else if (input.spaceJustReleased || !input.spaceHeld) {
      const charge = clamp01(state.pounceCharge);
      state.isChargingPounce = false;
      state.pounceCharge = 0;
      consumedCrouchToggle = true;

      if (charge >= cfg.pounceMinChargeRatio) {
        const t = clamp01(
          (charge - cfg.pounceMinChargeRatio) / Math.max(1e-4, 1 - cfg.pounceMinChargeRatio)
        );
        const horizSpeed = lerp(cfg.pounceMinHorizSpeed, cfg.pounceMaxHorizSpeed, t);
        const upVel = lerp(cfg.pounceMinUpVelocity, cfg.pounceMaxUpVelocity, t);
        const fwdLen = Math.hypot(input.forwardX, input.forwardZ) || 1;
        state.pounceVelX = (input.forwardX / fwdLen) * horizSpeed;
        state.pounceVelZ = (input.forwardZ / fwdLen) * horizSpeed;
        state.verticalVelocity = upVel;
        state.grounded = false;
        state.coyoteTimer = 0;
        state.jumpBufferTimer = 0;
        state.isPouncing = true;
        state.takeoffPitchKick = 0.055;
        pounced = true;
        pounceChargeUsed = charge;
      } else {
        state.verticalVelocity = cfg.jumpVelocity;
        state.grounded = false;
        state.coyoteTimer = 0;
        state.jumpBufferTimer = 0;
        state.isPouncing = false;
        state.takeoffPitchKick = 0.035;
        jumped = true;
      }
    } else {
      state.pounceCharge = clamp01(state.pounceCharge + dt / cfg.pounceChargeDurationSec);
    }
  }

  // 3. Execute buffered jump if grounded or within coyote window
  if (
    !state.isChargingPounce &&
    state.jumpBufferTimer > 0 &&
    (state.grounded || state.coyoteTimer > 0)
  ) {
    state.verticalVelocity = cfg.jumpVelocity;
    state.grounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    state.isPouncing = false;
    state.takeoffPitchKick = 0.035;
    jumped = true;
  }

  // 4. Vertical integration & ground contact (supports walking smoothly down ramps & falling off piers)
  const wasGrounded = state.grounded;
  if (state.grounded) {
    const drop = state.feetY - input.groundY;
    if (drop > cfg.stepDownSnap) {
      state.grounded = false;
    } else {
      const groundLerp = 1 - Math.exp(-18 * dt);
      state.feetY = lerp(state.feetY, input.groundY, groundLerp);
      state.verticalVelocity = 0;
    }
  }

  if (!state.grounded) {
    state.verticalVelocity += cfg.gravity * dt;
    state.feetY += state.verticalVelocity * dt;
    if (state.feetY <= input.groundY && state.verticalVelocity <= 0) {
      const impactSpeed = Math.abs(state.verticalVelocity);
      state.feetY = input.groundY;
      state.verticalVelocity = 0;
      state.grounded = true;
      state.isPouncing = false;
      if (!wasGrounded && impactSpeed > 0.8) {
        landed = true;
        landingImpactStrength = clamp01((impactSpeed - 1.0) / 4.2);
        const impulseVel = -cfg.landingDipMax * cfg.landingSpringOmega * Math.E;
        state.landingDipVelocity += impulseVel * Math.max(0.35, landingImpactStrength);
      }
    }
  }

  // 5. Critically-damped landing dip spring recovery
  if (Math.abs(state.landingDip) > 1e-5 || Math.abs(state.landingDipVelocity) > 1e-5) {
    const w = cfg.landingSpringOmega;
    const exp = Math.exp(-w * dt);
    const x0 = state.landingDip;
    const v0 = state.landingDipVelocity;
    state.landingDip = (x0 + (v0 + w * x0) * dt) * exp;
    state.landingDipVelocity = (v0 - w * (v0 + w * x0) * dt) * exp;
  } else {
    state.landingDip = 0;
    state.landingDipVelocity = 0;
  }

  // 6. Pounce horizontal momentum burst & drag
  const pounceStepX = state.pounceVelX * dt;
  const pounceStepZ = state.pounceVelZ * dt;
  const dragRate = state.grounded ? cfg.pounceGroundDrag : cfg.pounceAirDrag;
  const dragDecay = Math.exp(-dragRate * dt);
  state.pounceVelX *= dragDecay;
  state.pounceVelZ *= dragDecay;
  if (Math.hypot(state.pounceVelX, state.pounceVelZ) < 0.04) {
    state.pounceVelX = 0;
    state.pounceVelZ = 0;
  }

  // 7. Smooth crouch blend, feline glide velocity, sprint posture drop, eye height & FOV
  const targetCrouch = input.crouchDesired && !consumedCrouchToggle && !state.isPouncing ? 1 : 0;
  const crouchLerp = 1 - Math.exp(-12 * dt);
  state.crouchBlend = lerp(state.crouchBlend, targetCrouch, crouchLerp);
  if (Math.abs(state.crouchBlend - targetCrouch) < 0.002) {
    state.crouchBlend = targetCrouch;
  }

  const standOrSprint = input.sprinting ? cfg.sprintSpeed : cfg.walkSpeed;
  const baseSpeed = lerp(standOrSprint, cfg.crouchSpeed, state.crouchBlend);
  const chargeSlowdown = state.isChargingPounce ? 0.35 : 1.0;
  const wadeFactor = input.isWading ? cfg.wadeSpeedMultiplier : 1.0;
  const moveSpeed = baseSpeed * chargeSlowdown * wadeFactor;
  const airControlFactor = state.grounded ? 1.0 : state.isPouncing ? 0.35 : 0.85;

  const rawInX = input.moveInputX ?? 0;
  const rawInZ = input.moveInputZ ?? 0;
  const rawInMag = Math.hypot(rawInX, rawInZ);
  const clampedMag = Math.min(1, rawInMag);
  const targetVelX = rawInMag > 1e-5 ? (rawInX / rawInMag) * clampedMag * moveSpeed : 0;
  const targetVelZ = rawInMag > 1e-5 ? (rawInZ / rawInMag) * clampedMag * moveSpeed : 0;

  const tau = rawInMag > 1e-3 ? cfg.accelTauSec : cfg.decelTauSec;
  const velLerp = 1 - Math.exp(-(dt / Math.max(0.01, tau)) * airControlFactor);
  state.velX = lerp(state.velX, targetVelX, velLerp);
  state.velZ = lerp(state.velZ, targetVelZ, velLerp);
  if (Math.hypot(state.velX, state.velZ) < 0.015 && rawInMag <= 1e-3) {
    state.velX = 0;
    state.velZ = 0;
  }

  const stepX = state.velX * dt + pounceStepX;
  const stepZ = state.velZ * dt + pounceStepZ;
  const horizSpeed = Math.hypot(state.velX + state.pounceVelX, state.velZ + state.pounceVelZ);

  const isActiveSprint =
    input.sprinting && state.crouchBlend < 0.3 && (rawInMag > 0.25 || horizSpeed > cfg.walkSpeed);
  const sprintTarget = isActiveSprint ? 1 : 0;
  state.sprintBlend = lerp(state.sprintBlend, sprintTarget, 1 - Math.exp(-8 * dt));
  if (Math.abs(state.sprintBlend - sprintTarget) < 0.002) {
    state.sprintBlend = sprintTarget;
  }

  const pounceSpeed = Math.hypot(state.pounceVelX, state.pounceVelZ);
  const coilDip = state.isChargingPounce ? 0.04 * state.pounceCharge : 0;
  const sprintDrop = cfg.sprintEyeHeightDrop * state.sprintBlend * (1 - state.crouchBlend);
  const eyeHeight =
    lerp(cfg.standingEyeHeight - sprintDrop, cfg.crouchEyeHeight, state.crouchBlend) -
    coilDip +
    state.landingDip;

  const standingTargetFov = lerp(cfg.standingFov, cfg.sprintFov, state.sprintBlend);
  const targetFov =
    lerp(standingTargetFov, cfg.crouchFov, state.crouchBlend) -
    (state.isChargingPounce ? 3.0 * state.pounceCharge : 0) +
    Math.min(3.5, pounceSpeed * 0.45);

  // 8. Head-stabilized turn/strafe banking roll & jump/landing pitch choreography
  const yawRate = dt > 1e-4 ? (input.yawDelta ?? 0) / dt : 0;
  const moveScale = clamp01(horizSpeed / Math.max(0.1, cfg.walkSpeed));
  const turnBank = clamp(yawRate * 0.014 * (0.35 + 0.65 * moveScale), -0.036, 0.036);
  const strafeBank = clamp(-(input.strafeInput ?? 0) * 0.018 * moveScale, -0.02, 0.02);
  const targetBank = clamp(turnBank + strafeBank, -0.045, 0.045);
  state.bankRoll = lerp(state.bankRoll, targetBank, 1 - Math.exp(-10 * dt));

  state.takeoffPitchKick *= Math.exp(-9 * dt);
  if (Math.abs(state.takeoffPitchKick) < 1e-4) state.takeoffPitchKick = 0;
  const airPitch = !state.grounded ? clamp(state.verticalVelocity * 0.007, -0.038, 0.032) : 0;
  const landingPitch = state.landingDip * 0.82;
  const cameraPitchOffset = clamp(state.takeoffPitchKick + airPitch + landingPitch, -0.065, 0.065);

  return {
    eyeHeight,
    targetFov,
    moveSpeed,
    airControlFactor,
    stepX,
    stepZ,
    horizSpeed,
    sprintBlend: state.sprintBlend,
    cameraBankRoll: state.bankRoll,
    cameraPitchOffset,
    pounceStepX,
    pounceStepZ,
    jumped,
    pounced,
    pounceChargeUsed,
    landed,
    landingImpactStrength,
    consumedCrouchToggle,
  };
}

export {
  computeFpGaitCameraOffsets,
  computeFpPostureSnapshot,
  computeLookDownTailWag,
  computeViewmodelGroundLift,
  isSameFpPosture,
} from './fpCameraPoseHelpers';
