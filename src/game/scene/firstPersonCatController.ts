import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { getIslandSurfaceHeight } from '../../threeJSAssets/environment/islandLandmarks';
import { clampDeltaTime } from '../interactionGuards';
import { isEditableEventTarget } from '../keyboardActions';
import { FpSandDecalPool } from './fpSandDecalPool';
import { FpViewmodelRig } from './fpViewmodelRig';

export interface ObstacleCollider {
  id: string;
  getPosition: (out: THREE.Vector3) => void;
  radius: number;
  clearanceHeight?: number;
}

export interface FirstPersonCatOptions {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  domElement: HTMLElement;
  colliders: ObstacleCollider[];
  onScratchEmit?: (worldPos: THREE.Vector3, dir: THREE.Vector3) => void;
}

const CAT_EYE_HEIGHT = 0.34;
const CAT_RADIUS = 0.24;
const WALK_SPEED = 3.6;
const SPRINT_SPEED = 5.4;
const PAW_STEP_DIST = 0.42;
const ISLAND_MIN_X = -21.5;
const ISLAND_MAX_X = 21.5;
const ISLAND_MIN_Z = -6.4;
const ISLAND_MAX_Z = 16.5;
const SHALLOW_WATER_Z = -2.35;

export class FirstPersonCatController {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly domElement: HTMLElement;
  private readonly colliders: ObstacleCollider[];
  private readonly onScratchEmit?: (worldPos: THREE.Vector3, dir: THREE.Vector3) => void;
  private readonly decals: FpSandDecalPool;
  private readonly viewmodel: FpViewmodelRig;

  private active = false;
  private inputPaused = false;
  private savedFov = 54;
  private readonly position = new THREE.Vector3(0, CAT_EYE_HEIGHT, 1.56);
  private currentGroundY = 0;
  private yaw = 0;
  private pitch = -0.06;

  private readonly keys = new Set<string>();
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private dragMoved = false;

  private walkCycle = 0;
  private stepAccumDist = 0;
  private stepLeftNext = true;

  private readonly _colliderPos = new THREE.Vector3();
  private readonly _forward = new THREE.Vector3();
  private readonly _right = new THREE.Vector3();
  private readonly _moveDir = new THREE.Vector3();
  private readonly _euler = new THREE.Euler(0, 0, 0, 'YXZ');

  private readonly onKeyDown = (e: KeyboardEvent) => {
    if (!this.active || this.inputPaused || isEditableEventTarget(e.target)) return;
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
      code === 'ShiftRight'
    ) {
      this.keys.add(code);
    } else if (code === 'Space') {
      e.preventDefault();
      this.triggerScratch();
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private readonly onPointerDown = (e: PointerEvent) => {
    if (!this.active || this.inputPaused || e.button !== 0) return;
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
    if (!this.active || this.inputPaused) return;
    const sensitivity = 0.0024;
    if (document.pointerLockElement === this.domElement) {
      this.yaw -= e.movementX * sensitivity;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sensitivity, -0.55, 0.75);
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      if (Math.abs(dx) + Math.abs(dy) > 2) {
        this.dragMoved = true;
      }
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.yaw -= dx * sensitivity * 1.4;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sensitivity * 1.4, -0.55, 0.75);
    }
  };

  private readonly onPointerUp = (e: PointerEvent) => {
    if (!this.active || e.button !== 0) return;
    const wasClick = this.isDraggingLook && !this.dragMoved;
    this.isDraggingLook = false;
    if (wasClick) {
      this.triggerScratch();
    }
  };

  constructor(options: FirstPersonCatOptions) {
    this.camera = options.camera;
    this.domElement = options.domElement;
    this.colliders = options.colliders;
    this.onScratchEmit = options.onScratchEmit;

    this.viewmodel = new FpViewmodelRig(this.camera);
    this.decals = new FpSandDecalPool(options.scene);

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  public triggerScratch(): void {
    if (!this.active || !this.viewmodel.triggerScratch()) return;
    soundManager.playPawScrape(true);

    const dir = new THREE.Vector3(-Math.sin(this.yaw), 0.35, -Math.cos(this.yaw)).normalize();
    const targetX = THREE.MathUtils.clamp(
      this.position.x - Math.sin(this.yaw) * 0.52,
      ISLAND_MIN_X,
      ISLAND_MAX_X
    );
    const targetZ = THREE.MathUtils.clamp(
      this.position.z - Math.cos(this.yaw) * 0.52,
      ISLAND_MIN_Z,
      ISLAND_MAX_Z
    );
    this.decals.stamp(targetX, targetZ, this.yaw, true);
    const surfaceY = getIslandSurfaceHeight(targetX, targetZ);
    this.onScratchEmit?.(new THREE.Vector3(targetX, surfaceY + 0.04, targetZ), dir);
  }

  public activate(): void {
    if (this.active) return;
    this.active = true;
    this.savedFov = this.camera.fov;
    this.camera.fov = 68;
    this.camera.updateProjectionMatrix();

    this.currentGroundY = 0;
    this.position.set(0, CAT_EYE_HEIGHT, 1.56);
    this.yaw = 0;
    this.pitch = -0.06;
    this.walkCycle = 0;
    this.stepAccumDist = 0;
    this.keys.clear();
    this.isDraggingLook = false;

    this.viewmodel.reset();
    this.viewmodel.setVisible(true);
    this.syncCamera();
  }

  public deactivate(): void {
    if (!this.active || this.inputPaused) return;
    this.active = false;
    this.keys.clear();
    this.isDraggingLook = false;
    this.viewmodel.setVisible(false);

    if (document.pointerLockElement === this.domElement) {
      document.exitPointerLock?.();
    }

    this.camera.fov = this.savedFov;
    this.camera.updateProjectionMatrix();
  }

  public isActive(): boolean {
    return this.active;
  }

  public setInputPaused(paused: boolean): void {
    this.inputPaused = paused;
    if (paused) {
      this.keys.clear();
      this.isDraggingLook = false;
      if (document.pointerLockElement === this.domElement) {
        document.exitPointerLock?.();
      }
    }
  }

  public setViewmodelVisible(visible: boolean): void {
    this.viewmodel.setVisible(this.active && visible);
  }

  public getPosition(out = new THREE.Vector3()): THREE.Vector3 {
    return out.copy(this.position);
  }

  public getYawPitch(): { yaw: number; pitch: number } {
    return { yaw: this.yaw, pitch: this.pitch };
  }

  public update(dt: number, totalTime: number): void {
    const clampedDt = clampDeltaTime(dt, 0.05);
    this.decals.update(clampedDt);

    if (!this.active || this.inputPaused) return;

    let moveForward = 0;
    let moveRight = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;

    this._forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    this._moveDir.set(0, 0, 0);
    if (moveForward !== 0) this._moveDir.addScaledVector(this._forward, moveForward);
    if (moveRight !== 0) this._moveDir.addScaledVector(this._right, moveRight);

    const isMoving = this._moveDir.lengthSq() > 0.001;
    if (isMoving) {
      this._moveDir.normalize();
      const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const isWading = this.position.z < SHALLOW_WATER_Z;
      const speed = (sprinting ? SPRINT_SPEED : WALK_SPEED) * (isWading ? 0.78 : 1.0);
      const stepX = this._moveDir.x * speed * clampedDt;
      const stepZ = this._moveDir.z * speed * clampedDt;

      this.position.x += stepX;
      this.position.z += stepZ;

      for (const col of this.colliders) {
        col.getPosition(this._colliderPos);
        const dx = this.position.x - this._colliderPos.x;
        const dz = this.position.z - this._colliderPos.z;
        const minDist = CAT_RADIUS + col.radius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = (minDist - dist) / dist;
          this.position.x += dx * push;
          this.position.z += dz * push;
        }
      }

      this.position.x = THREE.MathUtils.clamp(this.position.x, ISLAND_MIN_X, ISLAND_MAX_X);
      this.position.z = THREE.MathUtils.clamp(this.position.z, ISLAND_MIN_Z, ISLAND_MAX_Z);

      const horizDist = Math.hypot(stepX, stepZ);
      this.walkCycle += clampedDt * (sprinting ? 14 : 10);
      this.stepAccumDist += horizDist;

      if (this.stepAccumDist >= PAW_STEP_DIST) {
        this.stepAccumDist = 0;
        const lateral = (this.stepLeftNext ? -1 : 1) * 0.09;
        this.stepLeftNext = !this.stepLeftNext;
        const px = this.position.x + Math.cos(this.yaw) * lateral;
        const pz = this.position.z - Math.sin(this.yaw) * lateral;
        if (pz < SHALLOW_WATER_Z) {
          this.onScratchEmit?.(new THREE.Vector3(px, 0.08, pz), new THREE.Vector3(0, 0.85, 0));
        } else {
          this.decals.stamp(px, pz, this.yaw, false);
        }
      }
    }

    const targetGroundY = getIslandSurfaceHeight(this.position.x, this.position.z);
    const groundLerp = 1 - Math.exp(-14 * clampedDt);
    this.currentGroundY = THREE.MathUtils.lerp(this.currentGroundY, targetGroundY, groundLerp);
    const waterWaveBob =
      this.position.z < SHALLOW_WATER_Z
        ? Math.sin(totalTime * 2.4 + this.position.x * 0.4) * 0.025
        : 0;
    const walkBob = isMoving
      ? Math.sin(this.walkCycle * 2) * 0.018
      : Math.sin(totalTime * 2.2) * 0.004;
    this.position.y = this.currentGroundY + CAT_EYE_HEIGHT + walkBob + waterWaveBob;
    this.syncCamera();

    this.viewmodel.update({
      dt: clampedDt,
      totalTime,
      isMoving,
      walkCycle: this.walkCycle,
    });
  }

  private syncCamera(): void {
    this.camera.position.copy(this.position);
    this._euler.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(this._euler);
  }

  public dispose(): void {
    this.deactivate();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);

    this.viewmodel.dispose();
    this.decals.dispose();
  }
}
