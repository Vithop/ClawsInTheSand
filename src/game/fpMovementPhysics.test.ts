import { describe, expect, it } from 'vitest';
import {
  createInitialFpMovementState,
  DEFAULT_FP_MOVEMENT_CONFIG,
  getAgilityPounceMultiplier,
  getAgilitySprintMultiplier,
  getIslandSurfaceHeight,
  stepFpMovement,
  type CircleCollider2D,
  type FpMovementInput,
} from './fpMovementPhysics';

function makeInput(overrides: Partial<FpMovementInput> = {}): FpMovementInput {
  return {
    moveForward: 0,
    moveRight: 0,
    yaw: 0,
    sprint: false,
    crouch: false,
    jumpPressed: false,
    jumpHeld: false,
    baseFov: 68,
    headBobIntensity: 35,
    horizonLock: true,
    agilityLevel: 1,
    timeSec: 0,
    ...overrides,
  };
}

describe('fpMovementPhysics (7-stage feline movement)', () => {
  it('evaluates island surface heights for Pier, Ramp, Shrine, Driftwood Log, Water, and Sand', () => {
    expect(getIslandSurfaceHeight(-14.0, 3.0)).toBeCloseTo(0.41);
    expect(getIslandSurfaceHeight(-14.0, 6.7)).toBeGreaterThan(0.15);
    expect(getIslandSurfaceHeight(15.0, 12.0)).toBeCloseTo(0.24);
    expect(getIslandSurfaceHeight(17.8, 12.0)).toBeCloseTo(0.12);
    // Climbable log midpoint (2.4, 7.6) -> (5.8, 9.4)
    expect(getIslandSurfaceHeight(4.1, 8.5)).toBeCloseTo(0.29, 2);
    // Shallow surf
    expect(getIslandSurfaceHeight(0, -3.5, 0)).toBeCloseTo(0.08, 2);
    // Dry sand
    expect(getIslandSurfaceHeight(0, 2.0)).toBe(0);
  });

  it('scales sprint and pounce speeds by agility mastery level', () => {
    expect(getAgilitySprintMultiplier(1)).toBe(1.0);
    expect(getAgilitySprintMultiplier(2)).toBe(1.06);
    expect(getAgilitySprintMultiplier(3)).toBe(1.12);
    expect(getAgilityPounceMultiplier(1)).toBe(1.0);
    expect(getAgilityPounceMultiplier(2)).toBe(1.05);
    expect(getAgilityPounceMultiplier(3)).toBe(1.1);
  });

  it('executes jump, apex, landing dip spring, and horizon-lock roll guarantees', () => {
    let state = createInitialFpMovementState(68);
    // Walk forward with horizonLock = true -> roll strictly 0
    for (let i = 0; i < 10; i++) {
      state = stepFpMovement(
        state,
        makeInput({ moveForward: 1, sprint: true, horizonLock: true }),
        0.016,
      );
    }
    expect(state.cameraRoll).toBe(0);

    // Jump
    state = stepFpMovement(state, makeInput({ jumpPressed: true, jumpHeld: true }), 0.016);
    expect(state.justJumped).toBe(true);
    expect(state.grounded).toBe(false);

    // Step until landing
    let landed = false;
    for (let i = 0; i < 80; i++) {
      state = stepFpMovement(state, makeInput({ horizonLock: false, moveForward: 1 }), 0.016);
      if (state.justLanded) {
        landed = true;
        break;
      }
    }
    expect(landed).toBe(true);
    expect(state.grounded).toBe(true);
    expect(state.landingDip).toBeLessThan(0);
    expect(Math.abs(state.landingDip)).toBeLessThanOrEqual(
      DEFAULT_FP_MOVEMENT_CONFIG.landingDipMax,
    );
  });

  it('charges crouch-pounce with 5%-quantized charge pct and launches horizontally on release', () => {
    let state = createInitialFpMovementState(68);
    // Hold crouch + jump for 0.4s
    for (let i = 0; i < 20; i++) {
      state = stepFpMovement(state, makeInput({ crouch: true, jumpHeld: true }), 0.02);
    }
    expect(state.pounceCharging).toBe(true);
    expect(state.pounceChargePct % 5).toBe(0);
    expect(state.pounceChargePct).toBeGreaterThanOrEqual(65);
    expect(state.eyeHeight).toBeLessThan(0.45);

    // Release jump -> pounce!
    state = stepFpMovement(
      state,
      makeInput({ crouch: true, jumpHeld: false, agilityLevel: 3 }),
      0.016,
    );
    expect(state.justPounced).toBe(true);
    expect(state.inPounce).toBe(true);
    expect(Math.hypot(state.vx, state.vz)).toBeGreaterThan(5.5);
  });

  it('respects 2D circle colliders, jump clearance over low props, and island fence bounds', () => {
    const ballCollider: CircleCollider2D[] = [
      { id: 'beach_ball', x: 0, z: 0, radius: 0.32, clearanceHeight: 0.34 },
    ];
    let groundedState = createInitialFpMovementState();
    groundedState = { ...groundedState, x: 0, y: 0, z: 0.1 };
    const pushed = stepFpMovement(groundedState, makeInput(), 0.016, ballCollider);
    expect(Math.hypot(pushed.x, pushed.z)).toBeGreaterThanOrEqual(0.55);

    // Jumping high enough clears the beach ball
    const airborneState = { ...groundedState, y: 0.5, vy: 0.5, grounded: false, z: 0.1 };
    const cleared = stepFpMovement(airborneState, makeInput(), 0.016, ballCollider);
    expect(Math.hypot(cleared.x, cleared.z)).toBeLessThan(0.3);

    // Island fence bounds clamp extreme coordinates
    const outOfBounds = { ...groundedState, x: 99, z: -50 };
    const clamped = stepFpMovement(outOfBounds, makeInput(), 0.016, []);
    expect(clamped.x).toBe(DEFAULT_FP_MOVEMENT_CONFIG.maxX);
    expect(clamped.z).toBe(DEFAULT_FP_MOVEMENT_CONFIG.minZ);
  });
});
