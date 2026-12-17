import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { getIslandSurfaceHeight } from '../../threeJSAssets/environment/islandLandmarks';
import {
  DEFAULT_FP_MOVEMENT_CONFIG,
  computeFpPostureSnapshot,
  createInitialFpMovementState,
  isSameFpPosture,
  stepFpMovement,
  type FpMovementState,
  type FpPostureState,
} from '../fpMovementPhysics';
import { clampDeltaTime } from '../interactionGuards';
import { FpInputController } from './fpInputController';
import { FpSandDecalPool } from './fpSandDecalPool';
import { FpViewmodelRig } from './fpViewmodelRig';

export interface ObstacleCollider {
  id: string;
  getPosition: (out: THREE.Vector3) => void;
  radius: number;
  /** Jump clearance height in meters; when Taboon's feet above ground reach this height, Taboon leaps over it. */
  clearanceHeight?: number;
}

export interface FirstPersonCatOptions {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  domElement: HTMLElement;
  colliders: ObstacleCollider[];
  onScratchEmit?: (worldPos: THREE.Vector3, dir: THREE.Vector3) => void;
  onPostureChange?: (posture: FpPostureState | null) => void;
}

const CAT_RADIUS = 0.24;
const PAW_STEP_DIST = 0.42;
const ISLAND_MIN_X = -21.5;
const ISLAND_MAX_X = 21.5;
const ISLAND_MIN_Z = -6.4;
const ISLAND_MAX_Z = 16.5;
const SHALLOW_WATER_Z = -2.35;
const FP_CAMERA_NEAR = 0.06;

/**
 * Orchestrates Taboon's first-person beach exploration by composing DOM inputs,
 * pure feline movement physics, pooled sand decals, and the viewmodel/body rig.
 */
export class FirstPersonCatController {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly colliders: ObstacleCollider[];
  private readonly onScratchEmit?: (worldPos: THREE.Vector3, dir: THREE.Vector3) => void;
  private readonly onPostureChange?: (posture: FpPostureState | null) => void;
  private readonly input: FpInputController;
  private readonly decals: FpSandDecalPool;
  private readonly viewmodel: FpViewmodelRig;

  private active = false;
  private hasActivatedOnce = false;
  private inputPaused = false;
  private savedFov = 54;
  private savedNear = 0.1;
  private readonly position = new THREE.Vector3(
    0,
    DEFAULT_FP_MOVEMENT_CONFIG.standingEyeHeight,
    1.06
  );
  private physics: FpMovementState = createInitialFpMovementState(0);
  private lastPosture: FpPostureState | null = null;
  private walkCycle = 0;
  private stepAccumDist = 0;
  private stepLeftNext = true;
  private scratchTimer = 0;
  private scratchPendingStrike = false;
  private swipeRecoilTimer = 0;
  private reducedMotion = false;

  private readonly _colliderPos = new THREE.Vector3();
  private readonly _forward = new THREE.Vector3();
  private readonly _right = new THREE.Vector3();
  private readonly _moveDir = new THREE.Vector3();
  private readonly _emitPos = new THREE.Vector3();
  private readonly _emitDir = new THREE.Vector3();
  private readonly _euler = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(options: FirstPersonCatOptions) {
    this.camera = options.camera;
    this.colliders = options.colliders;
    this.onScratchEmit = options.onScratchEmit;
    this.onPostureChange = options.onPostureChange;

    this.viewmodel = new FpViewmodelRig(options.scene, this.camera);
    this.decals = new FpSandDecalPool(options.scene);
    this.input = new FpInputController({
      domElement: options.domElement,
      isActive: () => this.active,
      isPaused: () => this.inputPaused,
      onPrimaryClick: () => this.triggerScratch(),
    });
  }

  public triggerScratch(): void {
    if (!this.active || !this.viewmodel.triggerScratch()) return;
    soundManager.playPawScrape(true);
    this.scratchTimer = 0.48;
    this.scratchPendingStrike = true;
  }

  private executeScratchStrike(): void {
    const yaw = this.input.yaw;
    const targetX = THREE.MathUtils.clamp(
      this.position.x - Math.sin(yaw) * 0.78,
      ISLAND_MIN_X,
      ISLAND_MAX_X
    );
    const targetZ = THREE.MathUtils.clamp(
      this.position.z - Math.cos(yaw) * 0.78,
      ISLAND_MIN_Z,
      ISLAND_MAX_Z
    );
    this.decals.stamp(targetX, targetZ, yaw - 0.16, true);
    const surfaceY = getIslandSurfaceHeight(targetX, targetZ);

    for (const sideOffset of [-0.07, 0.07] as const) {
      this._emitPos.set(
        targetX + Math.cos(yaw) * sideOffset,
        surfaceY + 0.05,
        targetZ - Math.sin(yaw) * sideOffset
      );
      this._emitDir
        .set(
          -Math.sin(yaw) * 0.55 - Math.cos(yaw) * 0.45,
          targetZ < SHALLOW_WATER_Z ? 0.95 : 0.65,
          -Math.cos(yaw) * 0.55 + Math.sin(yaw) * 0.45
        )
        .normalize();
      this.onScratchEmit?.(this._emitPos, this._emitDir);
    }

    if (!this.reducedMotion) {
      this.swipeRecoilTimer = 0.18;
    }
  }

  private stampLandingPawScuffs(): void {
    const yaw = this.input.yaw;
    const fwdX = -Math.sin(yaw) * 0.16;
    const fwdZ = -Math.cos(yaw) * 0.16;
    for (const side of [-1, 1] as const) {
      const lateral = side * 0.13;
      const px = THREE.MathUtils.clamp(
        this.position.x + Math.cos(yaw) * lateral + fwdX,
        ISLAND_MIN_X,
        ISLAND_MAX_X
      );
      const pz = THREE.MathUtils.clamp(
        this.position.z - Math.sin(yaw) * lateral + fwdZ,
        ISLAND_MIN_Z,
        ISLAND_MAX_Z
      );
      this.decals.stamp(px, pz, yaw, false);
    }
  }

  private emitTwinSandPuffs(upwardBoost: number, backwardBias: number): void {
    if (!this.onScratchEmit) return;
    const yaw = this.input.yaw;
    const groundY = getIslandSurfaceHeight(this.position.x, this.position.z);
    for (const side of [-1, 1] as const) {
      const lateral = side * 0.14;
      const px = this.position.x + Math.cos(yaw) * lateral + Math.sin(yaw) * backwardBias;
      const pz = this.position.z - Math.sin(yaw) * lateral + Math.cos(yaw) * backwardBias;
      this._emitPos.set(px, groundY + 0.04, pz);
      this._emitDir
        .set(
          Math.cos(yaw) * side * 0.45 + Math.sin(yaw) * 0.5,
          upwardBoost,
          -Math.sin(yaw) * side * 0.45 + Math.cos(yaw) * 0.5
        )
        .normalize();
      this.onScratchEmit(this._emitPos, this._emitDir);
    }
  }

  private emitPostureIfChanged(next: FpPostureState | null): void {
    if (isSameFpPosture(this.lastPosture, next)) return;
    this.lastPosture = next;
    this.onPostureChange?.(next);
  }

  public activate(preservePose = false): void {
    if (this.active) return;
    this.active = true;
    this.savedFov = this.camera.fov;
    this.savedNear = this.camera.near;
    this.camera.fov = DEFAULT_FP_MOVEMENT_CONFIG.standingFov;
    this.camera.near = FP_CAMERA_NEAR;
    this.camera.updateProjectionMatrix();

    if (preservePose && this.hasActivatedOnce) {
      const groundY = getIslandSurfaceHeight(this.position.x, this.position.z);
      this.physics = createInitialFpMovementState(groundY);
      this.position.y = groundY + DEFAULT_FP_MOVEMENT_CONFIG.standingEyeHeight;
      this.input.clearTransientInputs(false);
    } else {
      this.physics = createInitialFpMovementState(0);
      this.position.set(0, DEFAULT_FP_MOVEMENT_CONFIG.standingEyeHeight, 1.06);
      this.walkCycle = 0;
      this.stepAccumDist = 0;
      this.input.resetPose(0, -0.06);
    }
    this.hasActivatedOnce = true;

    this.viewmodel.reset();
    this.viewmodel.setVisible(true);
    this.syncCamera();
    this.emitPostureIfChanged(computeFpPostureSnapshot(this.physics, this.input.isCrouchDesired()));
  }

  public deactivate(): void {
    if (!this.active) return;
    this.active = false;
    this.scratchTimer = 0;
    this.scratchPendingStrike = false;
    this.swipeRecoilTimer = 0;
    this.input.consumeCrouchToggle();
    this.input.clearTransientInputs(true);
    this.viewmodel.reset();
    this.viewmodel.setVisible(false);
    this.emitPostureIfChanged(null);

    this.camera.fov = this.savedFov;
    this.camera.near = this.savedNear;
    this.camera.updateProjectionMatrix();
  }

  public isActive(): boolean {
    return this.active;
  }

  public setInputPaused(paused: boolean): void {
    this.inputPaused = paused;
    if (paused) {
      this.scratchTimer = 0;
      this.scratchPendingStrike = false;
      this.swipeRecoilTimer = 0;
      this.input.clearTransientInputs(true);
    }
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) {
      this.swipeRecoilTimer = 0;
    }
  }

  public setViewmodelVisible(visible: boolean): void {
    this.viewmodel.setVisible(this.active && visible);
  }

  public getPosition(out = new THREE.Vector3()): THREE.Vector3 {
    return out.copy(this.position);
  }

  public getYawPitch(): { yaw: number; pitch: number } {
    return { yaw: this.input.yaw, pitch: this.input.pitch };
  }

  public setVirtualMove(moveRight: number, moveForward: number): void {
    this.input.setVirtualMove(moveRight, moveForward);
  }

  public setVirtualJump(held: boolean): void {
    this.input.setVirtualJump(held);
  }

  public toggleCrouch(): void {
    this.input.toggleCrouch();
  }

  public applyLookDelta(deltaYaw: number, deltaPitch: number): void {
    this.input.applyLookDelta(deltaYaw, deltaPitch);
  }

  public update(dt: number, totalTime: number): void {
    const clampedDt = clampDeltaTime(dt, 0.05);
    this.decals.update(clampedDt);

    if (!this.active || this.inputPaused) return;

    const yaw = this.input.yaw;
    const pitch = this.input.pitch;
    this._forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    this._right.set(Math.cos(yaw), 0, -Math.sin(yaw));

    const frame = this.input.sampleFrame(clampedDt);
    const isWading = this.position.z < SHALLOW_WATER_Z;
    const preGroundY = getIslandSurfaceHeight(this.position.x, this.position.z);

    const step = stepFpMovement(this.physics, {
      dt: clampedDt,
      groundY: preGroundY,
      forwardX: this._forward.x,
      forwardZ: this._forward.z,
      crouchDesired: frame.crouchDesired,
      spaceHeld: frame.spaceHeld,
      spaceJustPressed: frame.spaceJustPressed,
      spaceJustReleased: frame.spaceJustReleased,
      sprinting: frame.sprinting,
      isWading,
    });

    if (step.consumedCrouchToggle) {
      this.input.consumeCrouchToggle();
    }
    if (step.pounced) {
      soundManager.playCatJump(true);
      this.emitTwinSandPuffs(0.75, 0.14);
    } else if (step.jumped) {
      soundManager.playCatJump(false);
      this.emitTwinSandPuffs(0.5, 0.06);
    }
    if (step.landed) {
      soundManager.playSandLand(step.landingImpactStrength);
      this.emitTwinSandPuffs(0.55 + step.landingImpactStrength * 0.35, 0.04);
      if (step.landingImpactStrength > 0.35) {
        this.stampLandingPawScuffs();
      }
    }

    if (this.scratchTimer > 0) {
      this.scratchTimer = Math.max(0, this.scratchTimer - clampedDt);
      const scratchProgress = 1 - this.scratchTimer / 0.48;
      if (this.scratchPendingStrike && scratchProgress >= 0.22) {
        this.scratchPendingStrike = false;
        this.executeScratchStrike();
      }
    }
    if (this.swipeRecoilTimer > 0) {
      this.swipeRecoilTimer = Math.max(0, this.swipeRecoilTimer - clampedDt);
    }

    this._moveDir.set(0, 0, 0);
    if (frame.moveForward !== 0) this._moveDir.addScaledVector(this._forward, frame.moveForward);
    if (frame.moveRight !== 0) this._moveDir.addScaledVector(this._right, frame.moveRight);

    const inputMagSq = this._moveDir.lengthSq();
    const isInputMoving = inputMagSq > 0.001;
    let stepX = step.pounceStepX;
    let stepZ = step.pounceStepZ;
    if (isInputMoving) {
      const analogScale = Math.min(1, Math.sqrt(inputMagSq));
      this._moveDir.normalize();
      const speed = step.moveSpeed * step.airControlFactor * analogScale;
      stepX += this._moveDir.x * speed * clampedDt;
      stepZ += this._moveDir.z * speed * clampedDt;
    }

    const movedHoriz = Math.abs(stepX) + Math.abs(stepZ) > 1e-6;
    if (movedHoriz) {
      this.position.x += stepX;
      this.position.z += stepZ;
    }

    const groundY = getIslandSurfaceHeight(this.position.x, this.position.z);
    const feetClearance = Math.max(0, this.physics.feetY - groundY);
    if (movedHoriz || this.physics.grounded) {
      this.resolveObstaclesAndBounds(feetClearance);
    }

    const isWalkingOnGround = isInputMoving && this.physics.grounded;
    if (isWalkingOnGround) {
      this.stepFootprints(clampedDt, Math.hypot(stepX, stepZ), frame.sprinting);
    }

    const bobMultiplier = this.reducedMotion ? 0 : 1 - this.physics.crouchBlend * 0.55;
    const waterWaveBob =
      !this.reducedMotion && this.physics.grounded && this.position.z < SHALLOW_WATER_Z
        ? Math.sin(totalTime * 2.4 + this.position.x * 0.4) * 0.025
        : 0;
    const walkBob = isWalkingOnGround
      ? Math.sin(this.walkCycle * 2) * 0.018 * bobMultiplier
      : this.physics.grounded
        ? Math.sin(totalTime * 2.2) * 0.004 * bobMultiplier
        : 0;
    const swipeDip =
      this.swipeRecoilTimer > 0 ? -Math.sin((this.swipeRecoilTimer / 0.18) * Math.PI) * 0.018 : 0;

    this.position.y = this.physics.feetY + step.eyeHeight + walkBob + waterWaveBob + swipeDip;

    if (Math.abs(this.camera.fov - step.targetFov) > 0.04) {
      this.camera.fov = THREE.MathUtils.lerp(
        this.camera.fov,
        step.targetFov,
        1 - Math.exp(-12 * clampedDt)
      );
      this.camera.updateProjectionMatrix();
    }

    this.syncCamera();
    this.emitPostureIfChanged(computeFpPostureSnapshot(this.physics, this.input.isCrouchDesired()));

    this.viewmodel.update({
      dt: clampedDt,
      totalTime,
      isMoving: isWalkingOnGround,
      walkCycle: this.walkCycle,
      playerX: this.position.x,
      cameraY: this.position.y,
      feetY: this.physics.feetY,
      playerZ: this.position.z,
      yaw,
      pitch,
      crouchBlend: this.physics.crouchBlend,
      pounceCharge: this.physics.pounceCharge,
      grounded: this.physics.grounded,
      isPouncing: this.physics.isPouncing,
      verticalVelocity: this.physics.verticalVelocity,
      landingDip: this.physics.landingDip,
    });
  }

  private resolveObstaclesAndBounds(feetClearance: number): void {
    for (const col of this.colliders) {
      if (col.clearanceHeight !== undefined && feetClearance >= col.clearanceHeight) {
        continue;
      }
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
  }

  private stepFootprints(dt: number, horizDist: number, sprinting: boolean): void {
    const isStalking = this.physics.crouchBlend > 0.55;
    const cycleRate = isStalking ? 7.2 : sprinting ? 14 : 10;
    this.walkCycle += dt * cycleRate;
    this.stepAccumDist += horizDist;

    // Quiet feline stalk suppresses noisy paw-print dust and splashes
    if (this.stepAccumDist >= PAW_STEP_DIST && !isStalking) {
      this.stepAccumDist = 0;
      const yaw = this.input.yaw;
      const lateral = (this.stepLeftNext ? -1 : 1) * 0.09;
      this.stepLeftNext = !this.stepLeftNext;
      const px = this.position.x + Math.cos(yaw) * lateral;
      const pz = this.position.z - Math.sin(yaw) * lateral;
      if (pz < SHALLOW_WATER_Z) {
        this._emitPos.set(px, 0.08, pz);
        this._emitDir.set(0, 0.85, 0);
        this.onScratchEmit?.(this._emitPos, this._emitDir);
        soundManager.playCatStep(true);
      } else {
        this.decals.stamp(px, pz, yaw, false);
        soundManager.playCatStep(false);
      }
    }
  }

  private syncCamera(): void {
    this.camera.position.copy(this.position);
    const swipePitch =
      this.swipeRecoilTimer > 0 ? -Math.sin((this.swipeRecoilTimer / 0.18) * Math.PI) * 0.022 : 0;
    const swipeRoll =
      this.swipeRecoilTimer > 0 ? Math.sin((this.swipeRecoilTimer / 0.18) * Math.PI) * 0.028 : 0;
    this._euler.set(this.input.pitch + swipePitch, this.input.yaw, swipeRoll, 'YXZ');
    this.camera.quaternion.setFromEuler(this._euler);
  }

  public dispose(): void {
    this.deactivate();
    this.input.dispose();
    this.viewmodel.dispose();
    this.decals.dispose();
  }
}
