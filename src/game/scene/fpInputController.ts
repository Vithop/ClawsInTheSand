import * as THREE from 'three';
import { isEditableEventTarget } from '../keyboardActions';

export interface FpInputFrame {
  moveForward: number;
  moveRight: number;
  sprinting: boolean;
  crouchDesired: boolean;
  spaceHeld: boolean;
  spaceJustPressed: boolean;
  spaceJustReleased: boolean;
}

export interface FpInputControllerOptions {
  domElement: HTMLElement;
  isActive: () => boolean;
  isPaused: () => boolean;
  onPrimaryClick: () => void;
}

const MIN_PITCH_RAD = -1.22;
const MAX_PITCH_RAD = 0.88;
const LOOK_SENSITIVITY = 0.0024;
const GAMEPAD_DEADZONE = 0.16;
const GAMEPAD_LOOK_SPEED = 2.4;
const VIRTUAL_SPRINT_THRESHOLD = 0.88;

function applyDeadzone(value: number, deadzone = GAMEPAD_DEADZONE): number {
  const abs = Math.abs(value);
  if (abs <= deadzone) return 0;
  return Math.sign(value) * ((abs - deadzone) / (1 - deadzone));
}

/**
 * Manages DOM keyboard, pointer-lock, multi-touch drag look, virtual touch gamepad,
 * and hardware Gamepad API inputs for First-Person Cat mode, including tap-C / hold-Ctrl
 * stalk posture and ergonomic Hold-C + Hold-Space charged pounce.
 */
export class FpInputController {
  private readonly domElement: HTMLElement;
  private readonly isActive: () => boolean;
  private readonly isPaused: () => boolean;
  private readonly onPrimaryClick: () => void;

  public yaw = 0;
  public pitch = -0.07;

  private readonly keys = new Set<string>();
  private crouchToggled = false;
  private cKeyHeld = false;
  private cKeyUsedForPounce = false;
  private spaceHeld = false;
  private spaceJustPressed = false;
  private spaceJustReleased = false;

  private virtualMoveRight = 0;
  private virtualMoveForward = 0;
  private virtualJumpHeld = false;

  private prevGamepadJump = false;
  private prevGamepadCrouch = false;
  private prevGamepadScratch = false;
  private readonly _gpOut = { moveForward: 0, moveRight: 0, sprinting: false, jumpHeld: false };
  private readonly _frameOut: FpInputFrame = {
    moveForward: 0,
    moveRight: 0,
    sprinting: false,
    crouchDesired: false,
    spaceHeld: false,
    spaceJustPressed: false,
    spaceJustReleased: false,
  };

  private isDraggingLook = false;
  private activeLookPointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private dragMoved = false;

  private readonly onKeyDown = (e: KeyboardEvent) => {
    if (!this.isActive() || this.isPaused() || isEditableEventTarget(e.target)) return;
    const code = e.code;
    if (e.shiftKey && code === 'KeyD') return;
    if (
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight' ||
      code === 'ControlLeft' ||
      code === 'ControlRight'
    ) {
      this.keys.add(code);
    } else if (code === 'KeyC') {
      if (!e.repeat) {
        this.crouchToggled = !this.crouchToggled;
        this.cKeyHeld = true;
        this.cKeyUsedForPounce = false;
      }
    } else if (code === 'Space') {
      e.preventDefault();
      this.spaceHeld = true;
      if (!e.repeat) {
        this.spaceJustPressed = true;
      }
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    const code = e.code;
    this.keys.delete(code);
    if (code === 'KeyC') {
      this.cKeyHeld = false;
      if (this.cKeyUsedForPounce) {
        this.crouchToggled = false;
        this.cKeyUsedForPounce = false;
      }
    } else if (code === 'Space') {
      if (this.spaceHeld) {
        this.spaceJustReleased = true;
      }
      this.spaceHeld = false;
    }
  };

  private readonly onPointerDown = (e: PointerEvent) => {
    if (!this.isActive() || this.isPaused()) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.activeLookPointerId !== null) return;
    this.activeLookPointerId = e.pointerId;
    this.isDraggingLook = true;
    this.dragMoved = false;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (e.pointerType === 'mouse' && document.pointerLockElement !== this.domElement) {
      try {
        Promise.resolve(this.domElement.requestPointerLock?.()).catch(() => {
          // Fallback click-drag continues to work in headless/iframe environments
        });
      } catch {
        // Fallback click-drag continues to work in headless/iframe environments
      }
    }
  };

  private readonly onPointerMove = (e: PointerEvent) => {
    if (!this.isActive() || this.isPaused()) return;
    if (document.pointerLockElement === this.domElement) {
      if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) {
        this.dragMoved = true;
      }
      this.yaw -= e.movementX * LOOK_SENSITIVITY;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - e.movementY * LOOK_SENSITIVITY,
        MIN_PITCH_RAD,
        MAX_PITCH_RAD
      );
    } else if (this.isDraggingLook && e.pointerId === this.activeLookPointerId) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      if (Math.abs(dx) + Math.abs(dy) > 2) {
        this.dragMoved = true;
      }
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      const mult = e.pointerType === 'touch' ? 1.8 : 1.4;
      this.yaw -= dx * LOOK_SENSITIVITY * mult;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - dy * LOOK_SENSITIVITY * mult,
        MIN_PITCH_RAD,
        MAX_PITCH_RAD
      );
    }
  };

  private readonly onPointerUp = (e: PointerEvent) => {
    if (e.pointerId !== this.activeLookPointerId) return;
    const wasClick = this.isActive() && this.isDraggingLook && !this.dragMoved;
    this.activeLookPointerId = null;
    this.isDraggingLook = false;
    if (wasClick && e.type === 'pointerup') {
      this.onPrimaryClick();
    }
  };

  constructor(options: FpInputControllerOptions) {
    this.domElement = options.domElement;
    this.isActive = options.isActive;
    this.isPaused = options.isPaused;
    this.onPrimaryClick = options.onPrimaryClick;

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  public isCrouchDesired(): boolean {
    return this.crouchToggled || this.keys.has('ControlLeft') || this.keys.has('ControlRight');
  }

  public consumeCrouchToggle(): void {
    this.crouchToggled = false;
  }

  public toggleCrouch(): void {
    if (!this.isActive() || this.isPaused()) return;
    this.crouchToggled = !this.crouchToggled;
  }

  public setVirtualMove(moveRight: number, moveForward: number): void {
    this.virtualMoveRight = THREE.MathUtils.clamp(moveRight, -1, 1);
    this.virtualMoveForward = THREE.MathUtils.clamp(moveForward, -1, 1);
  }

  public setVirtualJump(held: boolean): void {
    if (held && !this.virtualJumpHeld) {
      this.spaceJustPressed = true;
    } else if (!held && this.virtualJumpHeld) {
      this.spaceJustReleased = true;
    }
    this.virtualJumpHeld = held;
  }

  public applyLookDelta(deltaYaw: number, deltaPitch: number): void {
    if (!this.isActive() || this.isPaused()) return;
    this.yaw -= deltaYaw;
    this.pitch = THREE.MathUtils.clamp(this.pitch - deltaPitch, MIN_PITCH_RAD, MAX_PITCH_RAD);
  }

  private pollHardwareGamepad(dt: number): {
    moveForward: number;
    moveRight: number;
    sprinting: boolean;
    jumpHeld: boolean;
  } {
    const out = this._gpOut;
    out.moveForward = 0;
    out.moveRight = 0;
    out.sprinting = false;
    out.jumpHeld = false;
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return out;
    }
    const pads = navigator.getGamepads();
    let pad: Gamepad | null = null;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i]?.connected) {
        pad = pads[i];
        break;
      }
    }
    if (!pad) {
      this.prevGamepadJump = false;
      this.prevGamepadCrouch = false;
      this.prevGamepadScratch = false;
      return out;
    }

    const moveRight = applyDeadzone(pad.axes[0] ?? 0);
    const moveForward = -applyDeadzone(pad.axes[1] ?? 0);
    const lookX = applyDeadzone(pad.axes[2] ?? 0);
    const lookY = applyDeadzone(pad.axes[3] ?? 0);
    if (dt > 0 && (lookX !== 0 || lookY !== 0)) {
      this.yaw -= lookX * GAMEPAD_LOOK_SPEED * dt;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - lookY * GAMEPAD_LOOK_SPEED * dt,
        MIN_PITCH_RAD,
        MAX_PITCH_RAD
      );
    }

    const jumpHeld = Boolean(pad.buttons[0]?.pressed);
    if (jumpHeld && !this.prevGamepadJump) this.spaceJustPressed = true;
    else if (!jumpHeld && this.prevGamepadJump) this.spaceJustReleased = true;
    this.prevGamepadJump = jumpHeld;

    const crouchPressed = Boolean(pad.buttons[1]?.pressed);
    if (crouchPressed && !this.prevGamepadCrouch) {
      this.crouchToggled = !this.crouchToggled;
    }
    this.prevGamepadCrouch = crouchPressed;

    const scratchPressed = Boolean(pad.buttons[2]?.pressed);
    if (scratchPressed && !this.prevGamepadScratch) {
      this.onPrimaryClick();
    }
    this.prevGamepadScratch = scratchPressed;

    out.moveForward = moveForward;
    out.moveRight = moveRight;
    out.sprinting = Boolean(
      pad.buttons[4]?.pressed || pad.buttons[6]?.pressed || pad.buttons[10]?.pressed
    );
    out.jumpHeld = jumpHeld;
    return out;
  }

  public sampleFrame(dt = 0): FpInputFrame {
    let moveForward = this.virtualMoveForward;
    let moveRight = this.virtualMoveRight;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;

    const gp = this.pollHardwareGamepad(dt);
    moveForward = THREE.MathUtils.clamp(moveForward + gp.moveForward, -1, 1);
    moveRight = THREE.MathUtils.clamp(moveRight + gp.moveRight, -1, 1);

    const crouchDesired = this.isCrouchDesired();
    const anyJumpHeld = this.spaceHeld || this.virtualJumpHeld || gp.jumpHeld;
    if ((this.cKeyHeld || crouchDesired) && anyJumpHeld && crouchDesired) {
      this.cKeyUsedForPounce = true;
    }

    const virtualMag = Math.hypot(this.virtualMoveRight, this.virtualMoveForward);
    const sprinting =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      gp.sprinting ||
      virtualMag >= VIRTUAL_SPRINT_THRESHOLD;

    const frame = this._frameOut;
    frame.moveForward = moveForward;
    frame.moveRight = moveRight;
    frame.sprinting = sprinting;
    frame.crouchDesired = crouchDesired;
    frame.spaceHeld = anyJumpHeld;
    frame.spaceJustPressed = this.spaceJustPressed;
    frame.spaceJustReleased = this.spaceJustReleased;
    this.spaceJustPressed = false;
    this.spaceJustReleased = false;
    return frame;
  }

  public resetPose(yaw = 0, pitch = -0.07): void {
    this.yaw = yaw;
    this.pitch = pitch;
    this.crouchToggled = false;
    this.clearTransientInputs();
  }

  public clearTransientInputs(exitPointerLock = false): void {
    this.keys.clear();
    this.isDraggingLook = false;
    this.activeLookPointerId = null;
    this.cKeyHeld = false;
    this.cKeyUsedForPounce = false;
    this.spaceHeld = false;
    this.virtualMoveRight = 0;
    this.virtualMoveForward = 0;
    this.virtualJumpHeld = false;
    this.prevGamepadJump = false;
    this.prevGamepadCrouch = false;
    this.prevGamepadScratch = false;
    this.spaceJustPressed = false;
    this.spaceJustReleased = false;
    if (exitPointerLock && document.pointerLockElement === this.domElement) {
      document.exitPointerLock?.();
    }
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
  }
}
