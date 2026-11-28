/**
 * Pure, WebGL-free first-person feline movement physics for Taboon:
 * vertical jump integration, coyote time, jump input buffering,
 * smooth crouch/stalk posture scaling, charged pounce arc, and landing impact spring.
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
  crouchEyeHeight: number;
  standingFov: number;
  crouchFov: number;
  walkSpeed: number;
  sprintSpeed: number;
  crouchSpeed: number;
  wadeSpeedMultiplier: number;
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
  standingEyeHeight: 0.5,
  crouchEyeHeight: 0.31,
  standingFov: 68,
  crouchFov: 64,
  walkSpeed: 3.6,
  sprintSpeed: 5.4,
  crouchSpeed: 1.9,
  wadeSpeedMultiplier: 0.78,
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
  landingDipMax: 0.06,
  landingSpringOmega: 16.0,
};

export interface FpMovementState {
  feetY: number;
  verticalVelocity: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  crouchBlend: number;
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
}

export interface FpMovementStepResult {
  eyeHeight: number;
  targetFov: number;
  moveSpeed: number;
  airControlFactor: number;
  pounceStepX: number;
  pounceStepZ: number;
  jumped: boolean;
  pounced: boolean;
  pounceChargeUsed: number;
  landed: boolean;
  landingImpactStrength: number;
  consumedCrouchToggle: boolean;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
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
 * charged pounce coil & launch, and critically-damped landing dip by dt seconds.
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
      // Cancelled crouch or walked off ledge while coiling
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
        pounced = true;
        pounceChargeUsed = charge;
      } else {
        // Quick tap while crouched performs an agile hop out of crouch
        state.verticalVelocity = cfg.jumpVelocity;
        state.grounded = false;
        state.coyoteTimer = 0;
        state.jumpBufferTimer = 0;
        state.isPouncing = false;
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
    jumped = true;
  }

  // 4. Vertical integration & ground contact (supports walking smoothly down ramps & falling off piers)
  const wasGrounded = state.grounded;
  if (state.grounded) {
    const drop = state.feetY - input.groundY;
    if (drop > cfg.stepDownSnap) {
      // Walked off elevated ledge (e.g., Driftwood Pier edge) -> become airborne with coyote time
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

  // 5. Critically-damped landing dip spring recovery (unconditionally stable for any dt)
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

  // 7. Smooth crouch blend, eye height, FOV, and horizontal movement speed
  const targetCrouch = input.crouchDesired && !consumedCrouchToggle && !state.isPouncing ? 1 : 0;
  const crouchLerp = 1 - Math.exp(-12 * dt);
  state.crouchBlend = lerp(state.crouchBlend, targetCrouch, crouchLerp);
  if (Math.abs(state.crouchBlend - targetCrouch) < 0.002) {
    state.crouchBlend = targetCrouch;
  }

  const pounceSpeed = Math.hypot(state.pounceVelX, state.pounceVelZ);
  const coilDip = state.isChargingPounce ? 0.045 * state.pounceCharge : 0;
  const eyeHeight =
    lerp(cfg.standingEyeHeight, cfg.crouchEyeHeight, state.crouchBlend) -
    coilDip +
    state.landingDip;

  const targetFov =
    lerp(cfg.standingFov, cfg.crouchFov, state.crouchBlend) -
    (state.isChargingPounce ? 1.5 * state.pounceCharge : 0) +
    Math.min(2.4, pounceSpeed * 0.3);

  const standOrSprint = input.sprinting ? cfg.sprintSpeed : cfg.walkSpeed;
  const baseSpeed = lerp(standOrSprint, cfg.crouchSpeed, state.crouchBlend);
  const chargeSlowdown = state.isChargingPounce ? 0.35 : 1.0;
  const wadeFactor = input.isWading ? cfg.wadeSpeedMultiplier : 1.0;
  const moveSpeed = baseSpeed * chargeSlowdown * wadeFactor;

  const airControlFactor = state.grounded ? 1.0 : state.isPouncing ? 0.35 : 0.85;

  return {
    eyeHeight,
    targetFov,
    moveSpeed,
    airControlFactor,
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
 * Computes the local camera-space Y lift needed so neither the viewmodel paws nor
 * spotted forearms can dip below the sand surface during crouch, pounce coil,
 * landing dips, or downward gaze.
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
 * Computes Tabby's 2-joint look-down tail wag angles (base + phase-lagged sinuous tip)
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
