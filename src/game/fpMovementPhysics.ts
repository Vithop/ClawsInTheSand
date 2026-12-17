import { clampDeltaTime } from './interactionGuards';
import {
  getIslandSurfaceHeight,
  ISLAND_STATIC_COLLIDERS,
  resolveCircleCollisions,
  type CircleCollider2D,
} from './islandCollisionMap';

export { getIslandSurfaceHeight, ISLAND_STATIC_COLLIDERS, type CircleCollider2D };

export interface FpMovementConfig {
  eyeHeightStanding: number;
  eyeHeightCrouch: number;
  walkSpeed: number;
  sprintSpeed: number;
  crouchSpeed: number;
  wadeMultiplier: number;
  gravity: number;
  jumpVelocity: number;
  coyoteTime: number;
  jumpBuffer: number;
  stepDownSnap: number;
  pounceChargeDuration: number;
  pounceMinCharge: number;
  pounceHorizontalMin: number;
  pounceHorizontalMax: number;
  pounceUpwardMin: number;
  pounceUpwardMax: number;
  airDrag: number;
  groundDrag: number;
  landingDipMax: number;
  landingSpringOmega: number;
  catRadius: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface FpMovementInput {
  moveForward: number;
  moveRight: number;
  yaw: number;
  sprint: boolean;
  crouch: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  baseFov: number;
  headBobIntensity: number;
  horizonLock: boolean;
  agilityLevel: 1 | 2 | 3;
  timeSec: number;
}

export interface FpMovementState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  crouching: boolean;
  wading: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  pounceCharging: boolean;
  pounceCharge: number;
  pounceChargePct: number;
  inPounce: boolean;
  landingDip: number;
  landingDipVel: number;
  eyeHeight: number;
  currentFov: number;
  bobPhase: number;
  cameraBobY: number;
  cameraRoll: number;
  justJumped: boolean;
  justPounced: boolean;
  justLanded: boolean;
  landingImpactSpeed: number;
}

export const DEFAULT_FP_MOVEMENT_CONFIG: FpMovementConfig = {
  eyeHeightStanding: 0.5,
  eyeHeightCrouch: 0.31,
  walkSpeed: 3.6,
  sprintSpeed: 5.4,
  crouchSpeed: 1.9,
  wadeMultiplier: 0.78,
  gravity: -14.5,
  jumpVelocity: 4.6,
  coyoteTime: 0.11,
  jumpBuffer: 0.12,
  stepDownSnap: 0.13,
  pounceChargeDuration: 0.55,
  pounceMinCharge: 0.2,
  pounceHorizontalMin: 5.0,
  pounceHorizontalMax: 7.8,
  pounceUpwardMin: 3.9,
  pounceUpwardMax: 3.6,
  airDrag: 1.8,
  groundDrag: 12.0,
  landingDipMax: 0.06,
  landingSpringOmega: 16.0,
  catRadius: 0.24,
  minX: -21.5,
  maxX: 21.5,
  minZ: -6.4,
  maxZ: 16.5,
};

export const FP_SPAWN_X = 0.0;
export const FP_SPAWN_Z = 1.35;

export function createInitialFpMovementState(baseFov = 68): FpMovementState {
  return {
    x: FP_SPAWN_X,
    y: 0,
    z: FP_SPAWN_Z,
    vx: 0,
    vy: 0,
    vz: 0,
    grounded: true,
    crouching: false,
    wading: false,
    coyoteTimer: DEFAULT_FP_MOVEMENT_CONFIG.coyoteTime,
    jumpBufferTimer: 0,
    pounceCharging: false,
    pounceCharge: 0,
    pounceChargePct: 0,
    inPounce: false,
    landingDip: 0,
    landingDipVel: 0,
    eyeHeight: DEFAULT_FP_MOVEMENT_CONFIG.eyeHeightStanding,
    currentFov: baseFov,
    bobPhase: 0,
    cameraBobY: 0,
    cameraRoll: 0,
    justJumped: false,
    justPounced: false,
    justLanded: false,
    landingImpactSpeed: 0,
  };
}

export function getAgilitySprintMultiplier(level: 1 | 2 | 3): number {
  if (level === 3) return 1.12;
  if (level === 2) return 1.06;
  return 1.0;
}

export function getAgilityPounceMultiplier(level: 1 | 2 | 3): number {
  if (level === 3) return 1.1;
  if (level === 2) return 1.05;
  return 1.0;
}

function quantizeChargePct(charge: number): number {
  const clamped = Math.max(0, Math.min(1, charge));
  return Math.round((clamped * 100) / 5) * 5;
}

function stepCriticallyDampedSpring(
  x0: number,
  v0: number,
  omega: number,
  dt: number,
): { x: number; v: number } {
  const expTerm = Math.exp(-omega * dt);
  const c1 = x0;
  const c2 = v0 + omega * x0;
  const x = (c1 + c2 * dt) * expTerm;
  const v = (c2 - omega * (c1 + c2 * dt)) * expTerm;
  return { x, v };
}

/**
 * 7-Stage Pure First-Person Feline Movement Stepper.
 */
export function stepFpMovement(
  prev: FpMovementState,
  input: FpMovementInput,
  rawDt: number,
  colliders: readonly CircleCollider2D[] = ISLAND_STATIC_COLLIDERS,
  config: FpMovementConfig = DEFAULT_FP_MOVEMENT_CONFIG,
): FpMovementState {
  const dt = clampDeltaTime(rawDt, 0.05);
  if (dt === 0) {
    return {
      ...prev,
      justJumped: false,
      justPounced: false,
      justLanded: false,
      landingImpactSpeed: 0,
    };
  }

  // Stage 1: Timers & posture
  let coyoteTimer = prev.grounded ? config.coyoteTime : Math.max(0, prev.coyoteTimer - dt);
  let jumpBufferTimer = input.jumpPressed
    ? config.jumpBuffer
    : Math.max(0, prev.jumpBufferTimer - dt);
  const crouching = input.crouch;
  const forwardX = -Math.sin(input.yaw);
  const forwardZ = -Math.cos(input.yaw);
  const rightX = Math.cos(input.yaw);
  const rightZ = -Math.sin(input.yaw);

  // Stage 2: Charged Pounce & Jump triggers
  let vx = prev.vx;
  let vy = prev.vy;
  let vz = prev.vz;
  let grounded = prev.grounded;
  let pounceCharging = prev.pounceCharging;
  let pounceCharge = prev.pounceCharge;
  let inPounce = prev.inPounce;
  let justJumped = false;
  let justPounced = false;

  if (crouching && grounded && input.jumpHeld) {
    pounceCharging = true;
    pounceCharge = Math.min(1, pounceCharge + dt / config.pounceChargeDuration);
    jumpBufferTimer = 0;
  } else if (pounceCharging && (!input.jumpHeld || !crouching)) {
    if (pounceCharge >= config.pounceMinCharge && coyoteTimer > 0) {
      const agilityBoost = getAgilityPounceMultiplier(input.agilityLevel);
      const horizSpeed =
        (config.pounceHorizontalMin +
          (config.pounceHorizontalMax - config.pounceHorizontalMin) * pounceCharge) *
        agilityBoost;
      const upSpeed =
        config.pounceUpwardMin + (config.pounceUpwardMax - config.pounceUpwardMin) * pounceCharge;
      vx = forwardX * horizSpeed;
      vz = forwardZ * horizSpeed;
      vy = upSpeed;
      grounded = false;
      coyoteTimer = 0;
      inPounce = true;
      justPounced = true;
    } else if (coyoteTimer > 0 && pounceCharge > 0) {
      vy = config.jumpVelocity;
      grounded = false;
      coyoteTimer = 0;
      justJumped = true;
    }
    pounceCharging = false;
    pounceCharge = 0;
  } else {
    pounceCharging = false;
    pounceCharge = 0;
    if (jumpBufferTimer > 0 && coyoteTimer > 0 && !crouching) {
      vy = config.jumpVelocity;
      grounded = false;
      coyoteTimer = 0;
      jumpBufferTimer = 0;
      justJumped = true;
    }
  }

  // Stage 3: Horizontal steering, agility scaling & drag
  const wading = prev.z < -2.35;
  const inputMag = Math.hypot(input.moveForward, input.moveRight);
  const normFwd = inputMag > 1 ? input.moveForward / inputMag : input.moveForward;
  const normRight = inputMag > 1 ? input.moveRight / inputMag : input.moveRight;

  const wishDirX = forwardX * normFwd + rightX * normRight;
  const wishDirZ = forwardZ * normFwd + rightZ * normRight;
  const sprintMult = getAgilitySprintMultiplier(input.agilityLevel);
  const baseSpeed = crouching
    ? config.crouchSpeed
    : input.sprint
      ? config.sprintSpeed * sprintMult
      : config.walkSpeed;
  const targetSpeed = baseSpeed * (wading ? config.wadeMultiplier : 1);

  if (grounded) {
    const scale = pounceCharging ? 0.35 : 1;
    const blend = 1 - Math.exp(-config.groundDrag * dt);
    vx += (wishDirX * targetSpeed * scale - vx) * blend;
    vz += (wishDirZ * targetSpeed * scale - vz) * blend;
  } else {
    const airControl = inPounce ? 1.4 : 4.2;
    vx += wishDirX * targetSpeed * airControl * dt;
    vz += wishDirZ * targetSpeed * airControl * dt;
    const dragFactor = Math.exp(-config.airDrag * dt);
    vx *= dragFactor;
    vz *= dragFactor;
  }

  // Stage 4: Gravity & surface landing / step-down snap
  let nextX = prev.x + vx * dt;
  let nextZ = prev.z + vz * dt;
  let nextY = prev.y;
  let justLanded = false;
  let landingImpactSpeed = 0;

  if (!grounded) {
    vy += config.gravity * dt;
    nextY += vy * dt;
  }

  const surfaceY = getIslandSurfaceHeight(nextX, nextZ, input.timeSec);
  if (grounded) {
    if (nextY - surfaceY <= config.stepDownSnap && surfaceY - nextY <= 0.35) {
      nextY = surfaceY;
      vy = 0;
    } else if (nextY > surfaceY + config.stepDownSnap) {
      grounded = false;
    } else {
      nextY = surfaceY;
      vy = 0;
    }
  } else if (nextY <= surfaceY && vy <= 0) {
    landingImpactSpeed = Math.abs(vy);
    nextY = surfaceY;
    vy = 0;
    grounded = true;
    inPounce = false;
    justLanded = true;
  }

  // Stage 5: 2D circle collisions with jump clearance + island fence clamp
  const feetClearance = Math.max(0, nextY - surfaceY);
  const collided = resolveCircleCollisions(
    nextX,
    nextZ,
    feetClearance,
    config.catRadius,
    colliders,
  );
  nextX = Math.max(config.minX, Math.min(config.maxX, collided.x));
  nextZ = Math.max(config.minZ, Math.min(config.maxZ, collided.z));

  // Stage 6: Critically-damped landing dip spring
  let dipX = prev.landingDip;
  let dipV = prev.landingDipVel;
  if (justLanded && landingImpactSpeed > 1.2) {
    const impulse = Math.min(1, landingImpactSpeed / 8.0);
    dipV -= impulse * config.landingDipMax * config.landingSpringOmega * 2.2;
  }
  const spring = stepCriticallyDampedSpring(dipX, dipV, config.landingSpringOmega, dt);
  dipX = Math.max(-config.landingDipMax, Math.min(config.landingDipMax, spring.x));
  dipV = spring.v;

  // Stage 7: Eye height, FOV, horizon-locked head-bob & quantized pounce charge
  const targetEyeHeight = crouching ? config.eyeHeightCrouch : config.eyeHeightStanding;
  const eyeHeight = prev.eyeHeight + (targetEyeHeight - prev.eyeHeight) * (1 - Math.exp(-12 * dt));

  const targetFov = input.baseFov + (crouching ? -4 : 0) + (inPounce ? 2.4 : 0);
  const currentFov = prev.currentFov + (targetFov - prev.currentFov) * (1 - Math.exp(-10 * dt));

  const horizSpeed = Math.hypot(vx, vz);
  const bobAmp = Math.max(0, Math.min(1, input.headBobIntensity / 100)) * 0.028;
  const bobPhase =
    grounded && horizSpeed > 0.25 ? prev.bobPhase + dt * (5.5 + horizSpeed * 1.35) : prev.bobPhase;
  const speedRatio = Math.min(1, horizSpeed / config.sprintSpeed);
  const cameraBobY = grounded ? Math.sin(bobPhase * 2) * bobAmp * speedRatio : 0;
  const cameraRoll = input.horizonLock
    ? 0
    : Math.sin(bobPhase) * bobAmp * 0.55 * speedRatio * (grounded ? 1 : 0);

  return {
    x: nextX,
    y: nextY,
    z: nextZ,
    vx,
    vy,
    vz,
    grounded,
    crouching,
    wading: nextZ < -2.35,
    coyoteTimer,
    jumpBufferTimer,
    pounceCharging,
    pounceCharge,
    pounceChargePct: quantizeChargePct(pounceCharge),
    inPounce,
    landingDip: dipX,
    landingDipVel: dipV,
    eyeHeight,
    currentFov,
    bobPhase,
    cameraBobY,
    cameraRoll,
    justJumped,
    justPounced,
    justLanded,
    landingImpactSpeed,
  };
}
