// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { FpInputController } from '../scene/fpInputController';

describe('FpInputController virtual & hardware gamepad support', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reads virtual thumbstick movement, outer-rim auto-sprint, jump/pounce, and crouch toggle', () => {
    const domElement = document.createElement('canvas');
    const onPrimaryClick = vi.fn();
    let active = true;
    let paused = false;

    const input = new FpInputController({
      domElement,
      isActive: () => active,
      isPaused: () => paused,
      onPrimaryClick,
    });

    // Gentle virtual stick push -> move without sprinting
    input.setVirtualMove(0.3, 0.4);
    let frame = input.sampleFrame(1 / 60);
    expect(frame.moveRight).toBeCloseTo(0.3, 4);
    expect(frame.moveForward).toBeCloseTo(0.4, 4);
    expect(frame.sprinting).toBe(false);

    // Full outer-rim push -> auto-sprint enabled
    input.setVirtualMove(0, 0.95);
    frame = input.sampleFrame(1 / 60);
    expect(frame.moveForward).toBeCloseTo(0.95, 4);
    expect(frame.sprinting).toBe(true);

    // Toggle crouch + hold virtual jump -> charges pounce
    input.toggleCrouch();
    input.setVirtualJump(true);
    frame = input.sampleFrame(1 / 60);
    expect(frame.crouchDesired).toBe(true);
    expect(frame.spaceHeld).toBe(true);
    expect(frame.spaceJustPressed).toBe(true);

    // Release virtual jump -> fires spaceJustReleased
    input.setVirtualJump(false);
    frame = input.sampleFrame(1 / 60);
    expect(frame.spaceHeld).toBe(false);
    expect(frame.spaceJustReleased).toBe(true);

    // Pausing ignores crouch toggle
    paused = true;
    input.toggleCrouch();
    expect(input.isCrouchDesired()).toBe(true);
    active = false;
    input.clearTransientInputs(false);
    frame = input.sampleFrame(1 / 60);
    expect(frame.moveForward).toBe(0);
    expect(frame.moveRight).toBe(0);

    input.dispose();
  });

  it('polls hardware Gamepad API sticks and edge-triggered buttons', () => {
    const domElement = document.createElement('canvas');
    const onPrimaryClick = vi.fn();
    const input = new FpInputController({
      domElement,
      isActive: () => true,
      isPaused: () => false,
      onPrimaryClick,
    });

    const mockPad = {
      connected: true,
      axes: [0.5, -0.8, 0.5, 0],
      buttons: [
        { pressed: true }, // A: Jump
        { pressed: true }, // B: Stalk toggle
        { pressed: true }, // X: Scratch
        { pressed: false },
        { pressed: true }, // LB: Sprint
      ],
    } as unknown as Gamepad;

    const originalGetGamepads = Object.getOwnPropertyDescriptor(navigator, 'getGamepads');
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => [mockPad, null, null, null],
      configurable: true,
    });

    try {
      const initialYaw = input.yaw;
      const frame1 = input.sampleFrame(0.1);
      expect(frame1.moveRight).toBeGreaterThan(0.3);
      expect(frame1.moveForward).toBeGreaterThan(0.6);
      expect(frame1.sprinting).toBe(true);
      expect(frame1.spaceJustPressed).toBe(true);
      expect(frame1.crouchDesired).toBe(true);
      expect(input.yaw).toBeLessThan(initialYaw);
      expect(onPrimaryClick).toHaveBeenCalledTimes(1);

      // Holding buttons across next frame does not re-trigger edge events
      const frame2 = input.sampleFrame(0.1);
      expect(frame2.spaceJustPressed).toBe(false);
      expect(frame2.crouchDesired).toBe(true);
      expect(onPrimaryClick).toHaveBeenCalledTimes(1);
    } finally {
      if (originalGetGamepads) {
        Object.defineProperty(navigator, 'getGamepads', originalGetGamepads);
      } else {
        delete (navigator as unknown as { getGamepads?: unknown }).getGamepads;
      }
      input.dispose();
    }
  });
});
