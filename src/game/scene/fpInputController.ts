import { isEditableEventTarget } from '../interactionGuards';

export interface FpInputSample {
  moveForward: number;
  moveRight: number;
  yawDelta: number;
  pitchDelta: number;
  sprint: boolean;
  crouch: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  catSenseHeld: boolean;
  primaryActionPressed: boolean;
  primaryHeld: boolean;
  gamepadToggleFpPressed: boolean;
}

export const EMPTY_FP_INPUT_SAMPLE: Readonly<FpInputSample> = {
  moveForward: 0,
  moveRight: 0,
  yawDelta: 0,
  pitchDelta: 0,
  sprint: false,
  crouch: false,
  jumpPressed: false,
  jumpHeld: false,
  catSenseHeld: false,
  primaryActionPressed: false,
  primaryHeld: false,
  gamepadToggleFpPressed: false,
};

const POINTER_LOCK_SENS = 0.0024;
const DRAG_THRESHOLD_PX = 8;
const GAMEPAD_DEADZONE = 0.16;
const GAMEPAD_LOOK_SPEED = 2.4;

/**
 * Unified First-Person Input Controller supporting:
 * - Keyboard WASD/Arrows, Shift sprint, C toggle / Ctrl hold crouch, Space jump/pounce, Q Cat-Sense
 * - Pointer Lock (0.0024 rad/px) + unlocked click/drag fallback (>= 8px threshold)
 * - Web Gamepad API (deadzone 0.16, A/B/X/Y, sticks, bumpers #99)
 * - Mobile touch joystick & action button bridge
 * Every window keydown listener strictly guards editable targets via isEditableEventTarget.
 */
export class FpInputController {
  private readonly domElement: HTMLElement;
  private active = false;
  private paused = false;
  private lookSensitivity = 1.0;

  private readonly keysDown = new Set<string>();
  private crouchToggled = false;
  private pendingJumpPress = false;
  private pendingPrimaryPress = false;
  private pointerHeld = false;

  private yawAccum = 0;
  private pitchAccum = 0;

  // Unlocked pointer drag fallback
  private dragging = false;
  private dragPointerId: number | null = null;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragLastX = 0;
  private dragLastY = 0;
  private dragMovedPastThreshold = false;
  private pointerDownTimeMs = 0;

  // Mobile virtual input bridge
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private virtualSprint = false;
  private virtualJumpHeld = false;
  private virtualCatSenseHeld = false;

  // Gamepad previous button edge detectors
  private prevGpA = false;
  private prevGpB = false;
  private prevGpX = false;
  private prevGpY = false;

  constructor(domElement: HTMLElement) {
    this.domElement = domElement;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('mousemove', this.handleMouseMove);
    domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
  }

  setActive(active: boolean): void {
    this.active = active;
    if (!active) {
      this.resetTransientInputs();
      this.exitPointerLock();
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.resetTransientInputs();
      this.exitPointerLock();
    }
  }

  setLookSensitivity(sens: number): void {
    this.lookSensitivity = Math.max(0.3, Math.min(2.5, sens));
  }

  exitPointerLock(): void {
    if (typeof document !== 'undefined' && document.pointerLockElement === this.domElement) {
      try {
        document.exitPointerLock();
      } catch {
        // Ignore browser pointer lock exit restrictions
      }
    }
  }

  // Mobile Exploration Gamepad bridge methods
  setVirtualMove(x: number, y: number, autoSprint: boolean): void {
    this.virtualMoveX = Math.max(-1, Math.min(1, x));
    this.virtualMoveY = Math.max(-1, Math.min(1, y));
    this.virtualSprint = autoSprint;
  }

  addVirtualLook(dxRad: number, dyRad: number): void {
    if (!this.active || this.paused) return;
    this.yawAccum += dxRad * this.lookSensitivity;
    this.pitchAccum += dyRad * this.lookSensitivity;
  }

  setVirtualJump(held: boolean): void {
    if (held && !this.virtualJumpHeld) {
      this.pendingJumpPress = true;
    }
    this.virtualJumpHeld = held;
  }

  toggleCrouch(): void {
    this.crouchToggled = !this.crouchToggled;
  }

  triggerPrimaryAction(): void {
    this.pendingPrimaryPress = true;
  }

  setVirtualCatSense(held: boolean): void {
    this.virtualCatSenseHeld = held;
  }

  private resetTransientInputs(): void {
    this.keysDown.clear();
    this.pendingJumpPress = false;
    this.pendingPrimaryPress = false;
    this.pointerHeld = false;
    this.dragging = false;
    this.dragPointerId = null;
    this.yawAccum = 0;
    this.pitchAccum = 0;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualSprint = false;
    this.virtualJumpHeld = false;
    this.virtualCatSenseHeld = false;
  }

  private readonly handleBlur = (): void => {
    this.resetTransientInputs();
  };

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (isEditableEventTarget(e.target)) return;
    if (!this.active || this.paused) return;

    const code = e.code;
    if (code === 'Space' && !e.repeat) {
      this.pendingJumpPress = true;
    }
    if (code === 'KeyC' && !e.repeat && !e.ctrlKey && !e.metaKey) {
      this.crouchToggled = !this.crouchToggled;
    }
    this.keysDown.add(code);
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code);
  };

  private readonly handleMouseMove = (e: MouseEvent): void => {
    if (!this.active || this.paused) return;
    if (document.pointerLockElement === this.domElement) {
      this.yawAccum -= e.movementX * POINTER_LOCK_SENS * this.lookSensitivity;
      this.pitchAccum -= e.movementY * POINTER_LOCK_SENS * this.lookSensitivity;
    }
  };

  private readonly handlePointerDown = (e: PointerEvent): void => {
    if (!this.active || this.paused) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    if (document.pointerLockElement === this.domElement) {
      this.pendingPrimaryPress = true;
      this.pointerHeld = true;
      return;
    }

    this.dragging = true;
    this.dragPointerId = e.pointerId;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.dragLastX = e.clientX;
    this.dragLastY = e.clientY;
    this.dragMovedPastThreshold = false;
    this.pointerDownTimeMs = performance.now();
    this.pointerHeld = true;
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    if (!this.active || this.paused || !this.dragging || e.pointerId !== this.dragPointerId) return;
    const dx = e.clientX - this.dragLastX;
    const dy = e.clientY - this.dragLastY;
    this.dragLastX = e.clientX;
    this.dragLastY = e.clientY;

    if (
      !this.dragMovedPastThreshold &&
      Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY) >= DRAG_THRESHOLD_PX
    ) {
      this.dragMovedPastThreshold = true;
    }

    if (this.dragMovedPastThreshold) {
      const mult = e.pointerType === 'touch' ? 1.8 : 1.4;
      this.yawAccum -= dx * POINTER_LOCK_SENS * mult * this.lookSensitivity;
      this.pitchAccum -= dy * POINTER_LOCK_SENS * mult * this.lookSensitivity;
    }
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerId === this.dragPointerId) {
      const durationMs = performance.now() - this.pointerDownTimeMs;
      if (this.active && !this.paused && !this.dragMovedPastThreshold && durationMs < 240) {
        this.pendingPrimaryPress = true;
      }
      this.dragging = false;
      this.dragPointerId = null;
    }
    this.pointerHeld = false;
  };

  private applyDeadzone(v: number): number {
    return Math.abs(v) < GAMEPAD_DEADZONE
      ? 0
      : (v - Math.sign(v) * GAMEPAD_DEADZONE) / (1 - GAMEPAD_DEADZONE);
  }

  sample(dt: number): FpInputSample {
    let moveForward = 0;
    let moveRight = 0;

    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) moveForward += 1;
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) moveForward -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) moveRight += 1;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) moveRight -= 1;

    moveForward += this.virtualMoveY;
    moveRight += this.virtualMoveX;

    let sprint =
      this.keysDown.has('ShiftLeft') || this.keysDown.has('ShiftRight') || this.virtualSprint;
    const ctrlCrouch = this.keysDown.has('ControlLeft') || this.keysDown.has('ControlRight');
    let jumpHeld = this.keysDown.has('Space') || this.virtualJumpHeld;
    let jumpPressed = this.pendingJumpPress;
    let primaryPressed = this.pendingPrimaryPress;
    const catSenseHeld = this.keysDown.has('KeyQ') || this.virtualCatSenseHeld;
    let gamepadToggleFpPressed = false;

    // Web Gamepad API (#99)
    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      const pads = navigator.getGamepads();
      for (const gp of pads) {
        if (!gp || !gp.connected) continue;
        const lx = this.applyDeadzone(gp.axes[0] ?? 0);
        const ly = this.applyDeadzone(gp.axes[1] ?? 0);
        const rx = this.applyDeadzone(gp.axes[2] ?? 0);
        const ry = this.applyDeadzone(gp.axes[3] ?? 0);
        moveRight += lx;
        moveForward -= ly;
        this.yawAccum -= rx * GAMEPAD_LOOK_SPEED * this.lookSensitivity * dt;
        this.pitchAccum -= ry * GAMEPAD_LOOK_SPEED * this.lookSensitivity * dt;

        const btnA = Boolean(gp.buttons[0]?.pressed);
        const btnB = Boolean(gp.buttons[1]?.pressed);
        const btnX = Boolean(gp.buttons[2]?.pressed);
        const btnY = Boolean(gp.buttons[3]?.pressed);
        const bumper = Boolean(gp.buttons[4]?.pressed || gp.buttons[5]?.pressed);

        if (btnA) jumpHeld = true;
        if (btnA && !this.prevGpA) jumpPressed = true;
        if (btnB && !this.prevGpB) this.crouchToggled = !this.crouchToggled;
        if (btnX && !this.prevGpX) primaryPressed = true;
        if (btnY && !this.prevGpY) gamepadToggleFpPressed = true;
        if (bumper) sprint = true;

        this.prevGpA = btnA;
        this.prevGpB = btnB;
        this.prevGpX = btnX;
        this.prevGpY = btnY;
        break;
      }
    }

    const yawDelta = this.yawAccum;
    const pitchDelta = this.pitchAccum;
    this.yawAccum = 0;
    this.pitchAccum = 0;
    this.pendingJumpPress = false;
    this.pendingPrimaryPress = false;

    return {
      moveForward: Math.max(-1, Math.min(1, moveForward)),
      moveRight: Math.max(-1, Math.min(1, moveRight)),
      yawDelta,
      pitchDelta,
      sprint,
      crouch: this.crouchToggled || ctrlCrouch,
      jumpPressed,
      jumpHeld,
      catSenseHeld,
      primaryActionPressed: primaryPressed,
      primaryHeld: this.pointerHeld,
      gamepadToggleFpPressed,
    };
  }

  dispose(): void {
    this.exitPointerLock();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('mousemove', this.handleMouseMove);
    this.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
  }
}
