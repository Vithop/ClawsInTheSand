import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FP_MOVEMENT_CONFIG,
  computeFpGaitCameraOffsets,
  computeFpPostureSnapshot,
  computeLookDownTailWag,
  computeViewmodelGroundLift,
  createInitialFpMovementState,
  isSameFpPosture,
  stepFpMovement,
  type FpMovementStepInput,
} from '../fpMovementPhysics';

function baseInput(overrides: Partial<FpMovementStepInput> = {}): FpMovementStepInput {
  return {
    dt: 1 / 60,
    groundY: 0,
    forwardX: 0,
    forwardZ: -1,
    crouchDesired: false,
    spaceHeld: false,
    spaceJustPressed: false,
    spaceJustReleased: false,
    sprinting: false,
    isWading: false,
    ...overrides,
  };
}

describe('fpMovementPhysics', () => {
  it('reaches ~0.73m jump apex under feline gravity and lands cleanly back on ground', () => {
    const state = createInitialFpMovementState(0);
    const launch = stepFpMovement(state, baseInput({ spaceHeld: true, spaceJustPressed: true }));
    expect(launch.jumped).toBe(true);
    expect(launch.pounced).toBe(false);
    expect(state.grounded).toBe(false);

    let maxFeetY = state.feetY;
    let landedStep = false;
    let elapsed = 1 / 60;

    for (let i = 0; i < 80; i++) {
      const res = stepFpMovement(state, baseInput({ dt: 1 / 60 }));
      elapsed += 1 / 60;
      if (state.feetY > maxFeetY) maxFeetY = state.feetY;
      if (res.landed) {
        landedStep = true;
        expect(res.landingImpactStrength).toBeGreaterThan(0.5);
        break;
      }
    }

    // Theoretical apex: 4.6^2 / (2 * 14.5) = 0.7297m
    expect(maxFeetY).toBeGreaterThan(0.69);
    expect(maxFeetY).toBeLessThan(0.77);
    expect(landedStep).toBe(true);
    expect(state.grounded).toBe(true);
    expect(state.feetY).toBe(0);
    expect(elapsed).toBeGreaterThan(0.55);
    expect(elapsed).toBeLessThan(0.75);
  });

  it('supports 110ms coyote time after stepping off an elevated pier and expires afterwards', () => {
    // Walk off Driftwood Pier (y = 0.41 -> 0.0) and jump 90ms later -> succeeds
    const stateWithin = createInitialFpMovementState(0.41);
    stepFpMovement(stateWithin, baseInput({ dt: 0.016, groundY: 0 }));
    expect(stateWithin.grounded).toBe(false);

    for (let i = 0; i < 4; i++) {
      stepFpMovement(stateWithin, baseInput({ dt: 0.02, groundY: 0 }));
    }
    const coyoteJump = stepFpMovement(
      stateWithin,
      baseInput({ dt: 0.01, groundY: 0, spaceHeld: true, spaceJustPressed: true })
    );
    expect(coyoteJump.jumped).toBe(true);
    expect(stateWithin.verticalVelocity).toBeGreaterThan(3.5);

    // Wait > 120ms after stepping off ledge -> coyote expired, jump must not fire mid-air
    const stateExpired = createInitialFpMovementState(0.41);
    stepFpMovement(stateExpired, baseInput({ dt: 0.016, groundY: 0 }));
    for (let i = 0; i < 7; i++) {
      stepFpMovement(stateExpired, baseInput({ dt: 0.02, groundY: 0 }));
    }
    const lateJump = stepFpMovement(
      stateExpired,
      baseInput({ dt: 0.016, groundY: 0, spaceHeld: true, spaceJustPressed: true })
    );
    expect(lateJump.jumped).toBe(false);
    expect(stateExpired.verticalVelocity).toBeLessThan(0);
  });

  it('buffers a Space jump pressed up to 120ms before landing and fires immediately on touchdown', () => {
    const state = createInitialFpMovementState(0);
    // Falling toward sand ~0.08s from landing
    state.grounded = false;
    state.coyoteTimer = 0;
    state.feetY = 0.25;
    state.verticalVelocity = -3.2;

    const prePress = stepFpMovement(
      state,
      baseInput({ dt: 0.016, spaceHeld: true, spaceJustPressed: true })
    );
    expect(prePress.jumped).toBe(false);
    expect(state.jumpBufferTimer).toBeGreaterThan(0.08);

    let reJumped = false;
    for (let i = 0; i < 10; i++) {
      const res = stepFpMovement(state, baseInput({ dt: 0.016, spaceHeld: true }));
      if (res.jumped) {
        reJumped = true;
        break;
      }
    }
    expect(reJumped).toBe(true);
    expect(state.grounded).toBe(false);
    expect(state.verticalVelocity).toBeGreaterThan(3.5);
  });

  it('keeps Taboon smoothly grounded when walking down small ramp steps <= stepDownSnap', () => {
    const state = createInitialFpMovementState(0.35);
    stepFpMovement(state, baseInput({ dt: 0.02, groundY: 0.28 }));
    expect(state.grounded).toBe(true);
    expect(state.feetY).toBeLessThan(0.35);
    expect(state.feetY).toBeGreaterThanOrEqual(0.28);
  });

  it('smoothly lowers eye height, walk speed, and FOV in crouch/stalk posture', () => {
    const state = createInitialFpMovementState(0);
    let lastRes = stepFpMovement(state, baseInput({ dt: 0.016, crouchDesired: true }));

    for (let i = 0; i < 60; i++) {
      lastRes = stepFpMovement(
        state,
        baseInput({ dt: 0.02, crouchDesired: true, sprinting: true })
      );
    }

    expect(state.crouchBlend).toBeGreaterThan(0.99);
    expect(lastRes.eyeHeight).toBeCloseTo(DEFAULT_FP_MOVEMENT_CONFIG.crouchEyeHeight, 2);
    expect(lastRes.targetFov).toBeCloseTo(DEFAULT_FP_MOVEMENT_CONFIG.crouchFov, 1);
    expect(lastRes.moveSpeed).toBeCloseTo(DEFAULT_FP_MOVEMENT_CONFIG.crouchSpeed, 2);

    const wadingRes = stepFpMovement(
      state,
      baseInput({ dt: 0.02, crouchDesired: true, isWading: true })
    );
    expect(wadingRes.moveSpeed).toBeCloseTo(
      DEFAULT_FP_MOVEMENT_CONFIG.crouchSpeed * DEFAULT_FP_MOVEMENT_CONFIG.wadeSpeedMultiplier,
      2
    );
  });

  it('charges a feline pounce while crouched and launches forward at ~7.8 m/s horiz and ~3.6 m/s up', () => {
    const state = createInitialFpMovementState(0);
    // Enter crouch first
    for (let i = 0; i < 30; i++) {
      stepFpMovement(state, baseInput({ dt: 0.02, crouchDesired: true }));
    }

    // Press Space to begin charging pounce
    const startCharge = stepFpMovement(
      state,
      baseInput({ dt: 0.02, crouchDesired: true, spaceHeld: true, spaceJustPressed: true })
    );
    expect(state.isChargingPounce).toBe(true);
    expect(startCharge.jumped).toBe(false);
    expect(startCharge.pounced).toBe(false);

    // Hold Space for 0.6s to reach 100% charge
    let coiledRes = startCharge;
    for (let i = 0; i < 30; i++) {
      coiledRes = stepFpMovement(
        state,
        baseInput({ dt: 0.02, crouchDesired: true, spaceHeld: true })
      );
    }
    expect(state.pounceCharge).toBe(1);
    // Coiling dips eye height below normal crouch eye height and slows walking
    expect(coiledRes.eyeHeight).toBeLessThan(DEFAULT_FP_MOVEMENT_CONFIG.crouchEyeHeight);
    expect(coiledRes.moveSpeed).toBeLessThan(DEFAULT_FP_MOVEMENT_CONFIG.crouchSpeed * 0.5);

    // Release Space facing diagonal northeast (normalized inside physics)
    const launch = stepFpMovement(
      state,
      baseInput({
        dt: 0.016,
        forwardX: 3,
        forwardZ: -4,
        crouchDesired: true,
        spaceHeld: false,
        spaceJustReleased: true,
      })
    );
    expect(launch.pounced).toBe(true);
    expect(launch.consumedCrouchToggle).toBe(true);
    expect(launch.pounceChargeUsed).toBe(1);
    expect(state.isPouncing).toBe(true);
    expect(state.grounded).toBe(false);

    const launchHorizSpeed = Math.hypot(launch.pounceStepX, launch.pounceStepZ) / 0.016;
    expect(launchHorizSpeed).toBeCloseTo(DEFAULT_FP_MOVEMENT_CONFIG.pounceMaxHorizSpeed, 1);

    // Track full pounce arc: clears low props (>= 0.38m) and covers > 2.0m horizontal distance
    let maxHeight = state.feetY;
    let totalDist = Math.hypot(launch.pounceStepX, launch.pounceStepZ);
    for (let i = 0; i < 60; i++) {
      const res = stepFpMovement(state, baseInput({ dt: 1 / 60 }));
      totalDist += Math.hypot(res.pounceStepX, res.pounceStepZ);
      if (state.feetY > maxHeight) maxHeight = state.feetY;
      if (res.landed) break;
    }
    expect(maxHeight).toBeGreaterThan(0.38);
    expect(maxHeight).toBeLessThan(0.52);
    expect(totalDist).toBeGreaterThan(2.0);
    expect(state.grounded).toBe(true);
    expect(state.isPouncing).toBe(false);
  });

  it('converts a quick Space tap while crouched into an agile hop and cancels charge when uncrouched', () => {
    const stateTap = createInitialFpMovementState(0);
    stepFpMovement(
      stateTap,
      baseInput({ dt: 0.016, crouchDesired: true, spaceHeld: true, spaceJustPressed: true })
    );
    const quickRelease = stepFpMovement(
      stateTap,
      baseInput({ dt: 0.016, crouchDesired: true, spaceHeld: false, spaceJustReleased: true })
    );
    expect(quickRelease.jumped).toBe(true);
    expect(quickRelease.pounced).toBe(false);
    expect(quickRelease.consumedCrouchToggle).toBe(true);

    // Cancelling crouch mid-charge resets cleanly without launching
    const stateCancel = createInitialFpMovementState(0);
    stepFpMovement(
      stateCancel,
      baseInput({ dt: 0.02, crouchDesired: true, spaceHeld: true, spaceJustPressed: true })
    );
    stepFpMovement(stateCancel, baseInput({ dt: 0.2, crouchDesired: true, spaceHeld: true }));
    expect(stateCancel.pounceCharge).toBeGreaterThan(0);

    const cancelled = stepFpMovement(
      stateCancel,
      baseInput({ dt: 0.02, crouchDesired: false, spaceHeld: true })
    );
    expect(stateCancel.isChargingPounce).toBe(false);
    expect(stateCancel.pounceCharge).toBe(0);
    expect(cancelled.pounced).toBe(false);
    expect(cancelled.jumped).toBe(false);
  });

  it('applies a damped landing camera dip up to ~-0.06m and recovers smoothly to zero', () => {
    const state = createInitialFpMovementState(0);
    state.grounded = false;
    state.coyoteTimer = 0;
    state.feetY = 0.02;
    state.verticalVelocity = -5.4;

    const touch = stepFpMovement(state, baseInput({ dt: 1 / 60 }));
    expect(touch.landed).toBe(true);
    expect(touch.landingImpactStrength).toBe(1);

    let minDip = state.landingDip;
    for (let i = 0; i < 45; i++) {
      stepFpMovement(state, baseInput({ dt: 1 / 60 }));
      if (state.landingDip < minDip) minDip = state.landingDip;
    }

    expect(minDip).toBeLessThan(-0.04);
    expect(minDip).toBeGreaterThan(-0.065);
    expect(Math.abs(state.landingDip)).toBeLessThan(0.002);
  });

  it('applies authentic cat eye height (0.38m walk / 0.34m sprint / 0.22m stalk), glide inertia, and head-stabilized banking', () => {
    const state = createInitialFpMovementState(0);
    // Standing rest starts at 0.38m eye height and 74 deg FOV
    const idle = stepFpMovement(state, baseInput({ dt: 1 / 60 }));
    expect(idle.eyeHeight).toBeCloseTo(0.38, 3);
    expect(idle.targetFov).toBeCloseTo(74, 1);

    // Sprinting accelerates smoothly (glide inertia) and lowers head height toward 0.34m with 78 deg FOV
    let sprintRes = idle;
    for (let i = 0; i < 45; i++) {
      sprintRes = stepFpMovement(
        state,
        baseInput({
          dt: 1 / 60,
          sprinting: true,
          moveInputX: 0,
          moveInputZ: -1,
          yawDelta: 0.04,
          strafeInput: -1,
        })
      );
    }
    expect(sprintRes.horizSpeed).toBeGreaterThan(4.9);
    expect(sprintRes.eyeHeight).toBeLessThan(0.355);
    expect(sprintRes.eyeHeight).toBeGreaterThan(0.335);
    expect(sprintRes.targetFov).toBeGreaterThan(77.2);
    expect(Math.abs(sprintRes.cameraBankRoll)).toBeGreaterThan(0.015);
    expect(Math.abs(sprintRes.cameraBankRoll)).toBeLessThanOrEqual(0.045);

    // Releasing movement glides cleanly to a stop rather than teleport-halting in 1 frame
    const decel1 = stepFpMovement(state, baseInput({ dt: 1 / 60 }));
    expect(decel1.horizSpeed).toBeGreaterThan(2.0);
    expect(decel1.horizSpeed).toBeLessThan(sprintRes.horizSpeed);

    // Neck-stabilized gait offsets stay low-bounce with figure-8 sway and subtle stride roll
    const gait = computeFpGaitCameraOffsets({
      walkCycle: Math.PI / 2,
      totalTime: 1.0,
      speedRatio: 1,
      sprintBlend: 0,
      crouchBlend: 0,
      grounded: true,
      isWading: false,
      playerX: 0,
    });
    expect(Math.abs(gait.verticalBob)).toBeLessThan(0.015);
    expect(gait.lateralSway).toBeCloseTo(0.01, 3);
    expect(gait.gaitRoll).toBeCloseTo(0.012, 3);
  });

  it('produces discrete, quantized HUD posture snapshots and detects equality cleanly', () => {
    const state = createInitialFpMovementState(0);
    const standing = computeFpPostureSnapshot(state, false);
    expect(standing).toEqual({ mode: 'standing', pounceChargePct: 0, isCrouched: false });
    expect(isSameFpPosture(standing, { ...standing })).toBe(true);
    expect(isSameFpPosture(standing, null)).toBe(false);
    expect(isSameFpPosture(null, null)).toBe(true);

    const stalking = computeFpPostureSnapshot(state, true);
    expect(stalking).toEqual({ mode: 'stalking', pounceChargePct: 0, isCrouched: true });
    expect(isSameFpPosture(standing, stalking)).toBe(false);

    state.isChargingPounce = true;
    state.pounceCharge = 0.47;
    const charging = computeFpPostureSnapshot(state, true);
    expect(charging.mode).toBe('charging');
    expect(charging.pounceChargePct).toBe(45);

    state.isChargingPounce = false;
    state.isPouncing = true;
    state.grounded = false;
    expect(computeFpPostureSnapshot(state, false).mode).toBe('pouncing');

    state.isPouncing = false;
    expect(computeFpPostureSnapshot(state, false).mode).toBe('airborne');
  });

  it('prevents viewmodel arms and paws from sinking below the sand floor when crouching or coiling', () => {
    // High standing camera needs zero lift
    expect(computeViewmodelGroundLift(0.5, -0.06, 0.036, -0.155, -0.28, -0.21, -0.06)).toBe(0);

    // Low coiled crouch pitched downward must lift arms & paws back above sandFloorY = 0.036
    const pitch = -0.32;
    const cameraY = 0.24;
    const pawY = -0.15;
    const pawZ = -0.3;
    const armY = -0.2;
    const armZ = -0.08;
    const lift = computeViewmodelGroundLift(cameraY, pitch, 0.036, pawY, pawZ, armY, armZ);
    expect(lift).toBeGreaterThan(0);

    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);
    const liftedPawBottom = cameraY + (pawY + lift - 0.038) * cosP - pawZ * sinP;
    const liftedArmBottom = cameraY + (armY + lift - 0.038) * cosP - armZ * sinP;
    expect(Math.min(liftedPawBottom, liftedArmBottom)).toBeGreaterThanOrEqual(0.0359);
  });

  it('animates Tabby look-down 2-joint tail wag across idle, stalk, and pounce coil states', () => {
    const t0 = computeLookDownTailWag(0.1, false, 0, 0, 0);
    const t1 = computeLookDownTailWag(0.65, false, 0, 0, 0);
    const t2 = computeLookDownTailWag(1.8, false, 0, 0, 0);

    // Idle wag sweeps meaningfully across both positive and negative yaw with phase-lagged tip
    expect(Math.max(t0.baseYaw, t1.baseYaw, t2.baseYaw)).toBeGreaterThan(0.2);
    expect(Math.min(t0.baseYaw, t1.baseYaw, t2.baseYaw)).toBeLessThan(-0.2);
    expect(
      Math.max(Math.abs(t0.tipYaw - t0.baseYaw), Math.abs(t1.tipYaw - t1.baseYaw))
    ).toBeGreaterThan(0.15);

    // Pounce coil adds noticeable rapid tail tip twitch
    const coiled = computeLookDownTailWag(0.1, false, 0, 1, 1);
    const calmStalk = computeLookDownTailWag(0.1, false, 0, 1, 0);
    expect(Math.abs(coiled.tipYaw - calmStalk.tipYaw)).toBeGreaterThan(0.2);
  });
});
