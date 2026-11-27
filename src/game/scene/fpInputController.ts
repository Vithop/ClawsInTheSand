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

const MIN_PITCH_RAD = -1.18;
const MAX_PITCH_RAD = 0.75;
const LOOK_SENSITIVITY = 0.0024;

/**
 * Manages DOM keyboard, pointer-lock, and click-drag look inputs for First-Person Cat mode,
 * including tap-C / hold-Ctrl stalk posture and ergonomic Hold-C + Hold-Space charged pounce.
 */
export class FpInputController {
  private readonly domElement: HTMLElement;
  private readonly isActive: () => boolean;
  private readonly isPaused: () => boolean;
  private readonly onPrimaryClick: () => void;

  public yaw = 0;
  public pitch = -0.06;

  private readonly keys = new Set<string>();
  private crouchToggled = false;
  private cKeyHeld = false;
  private cKeyUsedForPounce = false;
  private spaceHeld = false;
  private spaceJustPressed = false;
  private spaceJustReleased = false;

  private isDraggingLook = false;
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
    if (!this.isActive() || this.isPaused() || e.button !== 0) return;
    this.isDraggingLook = true;
    this.dragMoved = false;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (document.pointerLockElement !== this.domElement) {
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
      this.yaw -= e.movementX * LOOK_SENSITIVITY;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - e.movementY * LOOK_SENSITIVITY,
        MIN_PITCH_RAD,
        MAX_PITCH_RAD
      );
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      if (Math.abs(dx) + Math.abs(dy) > 2) {
        this.dragMoved = true;
      }
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.yaw -= dx * LOOK_SENSITIVITY * 1.4;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - dy * LOOK_SENSITIVITY * 1.4,
        MIN_PITCH_RAD,
        MAX_PITCH_RAD
      );
    }
  };

  private readonly onPointerUp = (e: PointerEvent) => {
    if (!this.isActive() || e.button !== 0) return;
    const wasClick = this.isDraggingLook && !this.dragMoved;
    this.isDraggingLook = false;
    if (wasClick) {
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
  }

  public isCrouchDesired(): boolean {
    return this.crouchToggled || this.keys.has('ControlLeft') || this.keys.has('ControlRight');
  }

  public consumeCrouchToggle(): void {
    this.crouchToggled = false;
  }

  public sampleFrame(): FpInputFrame {
    let moveForward = 0;
    let moveRight = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;

    const crouchDesired = this.isCrouchDesired();
    if (this.cKeyHeld && this.spaceHeld && crouchDesired) {
      this.cKeyUsedForPounce = true;
    }

    const frame: FpInputFrame = {
      moveForward,
      moveRight,
      sprinting: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      crouchDesired,
      spaceHeld: this.spaceHeld,
      spaceJustPressed: this.spaceJustPressed,
      spaceJustReleased: this.spaceJustReleased,
    };
    this.spaceJustPressed = false;
    this.spaceJustReleased = false;
    return frame;
  }

  public resetPose(yaw = 0, pitch = -0.06): void {
    this.yaw = yaw;
    this.pitch = pitch;
    this.crouchToggled = false;
    this.clearTransientInputs();
  }

  public clearTransientInputs(exitPointerLock = false): void {
    this.keys.clear();
    this.isDraggingLook = false;
    this.cKeyHeld = false;
    this.cKeyUsedForPounce = false;
    this.spaceHeld = false;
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
  }
}
