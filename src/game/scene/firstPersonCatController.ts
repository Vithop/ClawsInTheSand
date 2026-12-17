import * as THREE from 'three';
import { soundEffects, type SurfaceFoleyType } from '../../audio/soundEffects';
import {
  createInitialFpMovementState,
  FP_SPAWN_X,
  FP_SPAWN_Z,
  getIslandSurfaceHeight,
  ISLAND_STATIC_COLLIDERS,
  stepFpMovement,
  type CircleCollider2D,
  type FpMovementState,
} from '../fpMovementPhysics';
import { SCRATCH_STRIKE_REACH_METERS } from '../fpScratchKinematics';
import { EMPTY_FP_INPUT_SAMPLE, FpInputController } from './fpInputController';
import { FpPropInteractionController } from './fpPropInteractionController';
import { FpSandDecalPool } from './fpSandDecalPool';
import { FpViewmodelRig } from './fpViewmodelRig';

export interface FpComfortSettings {
  fpFov: number;
  headBobIntensity: number;
  horizonLock: boolean;
  lookSensitivity: number;
  agilityLevel: 1 | 2 | 3;
}

export interface FpHudTelemetry {
  posture: 'standing' | 'crouching' | 'airborne' | 'wading';
  pounceChargePct: number;
  isMoving: boolean;
  sketchMode: boolean;
  catSenseActive: boolean;
  carryingLabel: string | null;
  compassActive: boolean;
  crabRaceActive: boolean;
  crabRaceTimeSec: number;
}

const MORPH_DURATION_SEC = 0.45;
const MAX_PITCH_RAD = 1.28;
const MIN_PITCH_RAD = -1.32;

function cubicEaseInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * First-Person Cat Embodiment Controller driving:
 * - Pure stepFpMovement + getIslandSurfaceHeight + static & dynamic jump-clearable colliders
 * - Seamless 0.45s cubic ease-in-out Board <-> FP camera morph (#96)
 * - Horizon-lock & head-bob comfort settings (#9/#95)
 * - Surface foley (#93), wading splashes, 64-slot paw prints, 180-slot Free Sand Sketching [F] (#67)
 * - Unconditional, idempotent deactivate() & dispose()
 */
export class FirstPersonCatController {
  readonly viewmodel: FpViewmodelRig;
  readonly input: FpInputController;
  readonly decals: FpSandDecalPool;
  readonly props: FpPropInteractionController;

  private readonly camera: THREE.PerspectiveCamera;
  private active = false;
  private paused = false;
  private sketchMode = false;
  private catSenseHeld = false;
  private stepDistAccum = 0;
  private stepFootSide = 1;
  private sketchCooldown = 0;

  private movement: FpMovementState = createInitialFpMovementState(68);
  private yaw = 0;
  private pitch = -0.06;

  private comfort: FpComfortSettings = {
    fpFov: 68,
    headBobIntensity: 35,
    horizonLock: true,
    lookSensitivity: 1.0,
    agilityLevel: 1,
  };

  // Seamless 0.45s cubic Board <-> FP camera morph (#96)
  private morphKind: 'none' | 'to_fp' | 'to_board' = 'none';
  private morphElapsed = 0;
  private readonly morphStartPos = new THREE.Vector3();
  private readonly morphStartQuat = new THREE.Quaternion();
  private morphStartFov = 54;
  private readonly morphTargetPos = new THREE.Vector3();
  private readonly morphTargetQuat = new THREE.Quaternion();
  private morphTargetFov = 68;
  private onMorphToBoardDone: (() => void) | null = null;

  private readonly dynColliders: CircleCollider2D[] = [];
  private readonly playerPosVec = new THREE.Vector3();
  private readonly scratchPoint = new THREE.Vector3();
  private readonly fpEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  private readonly onSandBurst: (pos: THREE.Vector3, count: number, sparkle: boolean) => void;
  private readonly onToggleFpFromGamepad: () => void;

  constructor(deps: {
    camera: THREE.PerspectiveCamera;
    domElement: HTMLElement;
    props: FpPropInteractionController;
    onSandBurst: (pos: THREE.Vector3, count: number, sparkle: boolean) => void;
    onToggleFpFromGamepad: () => void;
  }) {
    this.camera = deps.camera;
    this.props = deps.props;
    this.onSandBurst = deps.onSandBurst;
    this.onToggleFpFromGamepad = deps.onToggleFpFromGamepad;

    this.viewmodel = new FpViewmodelRig();
    this.input = new FpInputController(deps.domElement);
    this.decals = new FpSandDecalPool();

    this.camera.add(this.viewmodel.cameraMount);
  }

  isActive = (): boolean => this.active;
  isMorphing = (): boolean => this.morphKind !== 'none';
  getYaw = (): number => this.yaw;
  getPitch = (): number => this.pitch;
  getMovementState = (): FpMovementState => this.movement;
  isCatSenseHeld = (): boolean => this.active && this.catSenseHeld;

  getPlayerPosition(out = this.playerPosVec): THREE.Vector3 {
    return out.set(this.movement.x, this.movement.y, this.movement.z);
  }

  setComfortSettings(settings: FpComfortSettings): void {
    this.comfort = settings;
    this.input.setLookSensitivity(settings.lookSensitivity);
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.input.setPaused(paused);
  }

  toggleSketchMode(): boolean {
    this.sketchMode = !this.sketchMode;
    return this.sketchMode;
  }

  toggleCompass(): boolean {
    const next = !this.viewmodel.isCompassVisible();
    this.viewmodel.setCompassVisible(next);
    return next;
  }

  activate(resetToSpawn = true): void {
    this.morphStartPos.copy(this.camera.position);
    this.morphStartQuat.copy(this.camera.quaternion);
    this.morphStartFov = this.camera.fov;

    if (resetToSpawn) {
      this.movement = createInitialFpMovementState(this.comfort.fpFov);
      this.movement.x = FP_SPAWN_X;
      this.movement.z = FP_SPAWN_Z;
      this.movement.y = getIslandSurfaceHeight(FP_SPAWN_X, FP_SPAWN_Z, 0);
      this.yaw = 0;
      this.pitch = -0.06;
    }

    this.active = true;
    this.morphKind = 'to_fp';
    this.morphElapsed = 0;
    this.onMorphToBoardDone = null;
    this.camera.near = 0.06;
    this.camera.updateProjectionMatrix();

    this.viewmodel.setActive(true);
    this.input.setActive(true);
  }

  beginMorphToBoard(
    boardPos: THREE.Vector3,
    boardLookAt: THREE.Vector3,
    boardFov: number,
    onDone: () => void,
  ): void {
    this.morphStartPos.copy(this.camera.position);
    this.morphStartQuat.copy(this.camera.quaternion);
    this.morphStartFov = this.camera.fov;
    this.morphTargetPos.copy(boardPos);
    const lookMat = new THREE.Matrix4().lookAt(boardPos, boardLookAt, new THREE.Vector3(0, 1, 0));
    this.morphTargetQuat.setFromRotationMatrix(lookMat);
    this.morphTargetFov = boardFov;

    this.morphKind = 'to_board';
    this.morphElapsed = 0;
    this.onMorphToBoardDone = onDone;
    this.viewmodel.setActive(false);
    this.input.setActive(false);
    this.catSenseHeld = false;
  }

  /**
   * Unconditional, idempotent teardown — never early-returns on transient flags.
   */
  deactivate(): void {
    this.active = false;
    this.morphKind = 'none';
    this.onMorphToBoardDone = null;
    this.sketchMode = false;
    this.catSenseHeld = false;
    this.viewmodel.setActive(false);
    this.viewmodel.setCarryingVisual(false);
    this.input.setActive(false);
    this.props.resetOnExit();

    this.camera.near = 0.1;
    this.camera.fov = 54;
    this.camera.updateProjectionMatrix();
  }

  dropCarriedProp(): boolean {
    if (!this.active) return false;
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const dropPos = new THREE.Vector3(
      this.movement.x + fx * 0.55,
      this.movement.y,
      this.movement.z + fz * 0.55,
    );
    const dropped = this.props.dropCarriedProp(dropPos);
    if (dropped) {
      this.viewmodel.setCarryingVisual(false);
      return true;
    }
    return false;
  }

  private applyCameraMorph(
    targetPos: THREE.Vector3,
    targetQuat: THREE.Quaternion,
    targetFov: number,
    dt: number,
  ): boolean {
    this.morphElapsed += dt;
    const t = Math.min(1, this.morphElapsed / MORPH_DURATION_SEC);
    const ease = cubicEaseInOut(t);
    this.camera.position.lerpVectors(this.morphStartPos, targetPos, ease);
    this.camera.quaternion.slerpQuaternions(this.morphStartQuat, targetQuat, ease);
    this.camera.fov = THREE.MathUtils.lerp(this.morphStartFov, targetFov, ease);
    this.camera.updateProjectionMatrix();
    return t >= 1;
  }

  private resolveSurfaceFoley(x: number, z: number, wading: boolean): SurfaceFoleyType {
    if (wading) return 'wet_swash';
    if (Math.abs(x + 14.0) <= 1.2 && z >= 1.4 && z <= 7.5) return 'driftwood';
    if (Math.hypot(x - 15.0, z - 12.0) <= 3.3) return 'shell';
    return 'dry_sand';
  }

  update(opts: {
    dt: number;
    elapsedTime: number;
    beachBallPos: THREE.Vector3;
    crabPos: THREE.Vector3;
    objectiveAnchor: readonly [number, number, number] | null;
    catSenseFovOffset: number;
  }): FpHudTelemetry {
    const { dt, elapsedTime } = opts;

    if (this.morphKind === 'to_board') {
      if (
        this.applyCameraMorph(this.morphTargetPos, this.morphTargetQuat, this.morphTargetFov, dt)
      ) {
        const done = this.onMorphToBoardDone;
        this.deactivate();
        done?.();
      }
      return this.buildHudTelemetry(0);
    }

    this.decals.update(dt);
    if (!this.active) return this.buildHudTelemetry(0);

    const sample = this.paused
      ? { ...EMPTY_FP_INPUT_SAMPLE, crouch: this.movement.crouching }
      : this.input.sample(dt);

    if (sample.gamepadToggleFpPressed) {
      this.onToggleFpFromGamepad();
    }

    this.catSenseHeld = sample.catSenseHeld;
    this.yaw += sample.yawDelta;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch + sample.pitchDelta,
      MIN_PITCH_RAD,
      MAX_PITCH_RAD,
    );

    this.dynColliders.length = 0;
    for (const c of ISLAND_STATIC_COLLIDERS) {
      if (c.id !== 'buster') this.dynColliders.push(c);
    }
    this.dynColliders.push(
      {
        id: 'beach_ball',
        x: opts.beachBallPos.x,
        z: opts.beachBallPos.z,
        radius: 0.32,
        clearanceHeight: 0.34,
      },
      { id: 'crab', x: opts.crabPos.x, z: opts.crabPos.z, radius: 0.28, clearanceHeight: 0.2 },
    );

    const prevX = this.movement.x;
    const prevZ = this.movement.z;

    this.movement = stepFpMovement(
      this.movement,
      {
        moveForward: sample.moveForward,
        moveRight: sample.moveRight,
        yaw: this.yaw,
        sprint: sample.sprint,
        crouch: sample.crouch,
        jumpPressed: sample.jumpPressed,
        jumpHeld: sample.jumpHeld,
        baseFov: this.comfort.fpFov + opts.catSenseFovOffset,
        headBobIntensity: this.comfort.headBobIntensity,
        horizonLock: this.comfort.horizonLock,
        agilityLevel: this.comfort.agilityLevel,
        timeSec: elapsedTime,
      },
      dt,
      this.dynColliders,
    );

    const stepDist = Math.hypot(this.movement.x - prevX, this.movement.z - prevZ);
    const horizSpeed = Math.hypot(this.movement.vx, this.movement.vz);
    this.playerPosVec.set(this.movement.x, this.movement.y, this.movement.z);

    // Jump, Pounce, Landing, and Step Foley + Footprint Decals (#6/#30/#93)
    if (this.movement.justJumped || this.movement.justPounced) {
      soundEffects.playFpJump(this.movement.justPounced);
      this.onSandBurst(this.playerPosVec, this.movement.justPounced ? 12 : 6, false);
    }
    if (this.movement.justLanded) {
      const surface = this.resolveSurfaceFoley(
        this.movement.x,
        this.movement.z,
        this.movement.wading,
      );
      soundEffects.playSurfaceFoley(surface, this.playerPosVec);
      this.onSandBurst(this.playerPosVec, 9, false);
    }

    if (this.movement.grounded && stepDist > 0.001) {
      this.stepDistAccum += stepDist;
      if (this.stepDistAccum >= 0.44) {
        this.stepDistAccum = 0;
        this.stepFootSide *= -1;
        const surface = this.resolveSurfaceFoley(
          this.movement.x,
          this.movement.z,
          this.movement.wading,
        );
        soundEffects.playSurfaceFoley(surface, this.playerPosVec);
        if (surface === 'dry_sand' || surface === 'wet_swash') {
          const perpX = Math.cos(this.yaw) * 0.09 * this.stepFootSide;
          const perpZ = -Math.sin(this.yaw) * 0.09 * this.stepFootSide;
          const isWetZone = this.movement.z >= -3.2 && this.movement.z <= -1.85;
          this.decals.stampFootprint(
            this.movement.x + perpX,
            this.movement.y,
            this.movement.z + perpZ,
            this.yaw,
            isWetZone,
          );
          if (this.movement.wading) this.onSandBurst(this.playerPosVec, 5, false);
        }
      }
    }

    if (this.sketchCooldown > 0) this.sketchCooldown -= dt;
    if (this.sketchMode && sample.primaryHeld && this.sketchCooldown <= 0) {
      this.sketchCooldown = 0.09;
      this.stampForwardSandDecal(elapsedTime, 0.85, false);
    } else if (sample.primaryActionPressed && !this.viewmodel.isScratching()) {
      this.viewmodel.triggerScratch();
    }

    this.props.update(dt, this.playerPosVec);

    // Apply camera position + rotation (with 0.45s cubic morph when entering FP)
    const eyeY =
      this.movement.y +
      this.movement.eyeHeight +
      this.movement.landingDip +
      this.movement.cameraBobY;
    this.morphTargetPos.set(this.movement.x, eyeY, this.movement.z);
    this.fpEuler.set(this.pitch, this.yaw, this.movement.cameraRoll, 'YXZ');
    this.morphTargetQuat.setFromEuler(this.fpEuler);

    if (this.morphKind === 'to_fp') {
      if (
        this.applyCameraMorph(
          this.morphTargetPos,
          this.morphTargetQuat,
          this.movement.currentFov,
          dt,
        )
      ) {
        this.morphKind = 'none';
      }
    } else {
      this.camera.position.copy(this.morphTargetPos);
      this.camera.quaternion.copy(this.morphTargetQuat);
      if (Math.abs(this.camera.fov - this.movement.currentFov) > 0.02) {
        this.camera.fov = this.movement.currentFov;
        this.camera.updateProjectionMatrix();
      }
    }

    // Update Viewmodel Rig + Scratch strike callback
    this.viewmodel.update({
      dt,
      elapsedTime,
      feetX: this.movement.x,
      feetY: this.movement.y,
      feetZ: this.movement.z,
      eyeHeight: this.movement.eyeHeight,
      yaw: this.yaw,
      pitch: this.pitch,
      yawDelta: sample.yawDelta,
      strafeInput: sample.moveRight,
      speed: horizSpeed,
      grounded: this.movement.grounded,
      crouching: this.movement.crouching,
      wading: this.movement.wading,
      pounceCharging: this.movement.pounceCharging,
      landingDip: this.movement.landingDip,
      isCarrying: this.props.getCarriedItem() !== null,
      objectiveAnchor: opts.objectiveAnchor,
      onScratchStrike: () => {
        if (!this.props.tryPawBoop(this.playerPosVec, this.yaw)) {
          this.stampForwardSandDecal(elapsedTime, 1.0, true);
        }
      },
    });

    return this.buildHudTelemetry(horizSpeed);
  }

  private stampForwardSandDecal(elapsedTime: number, scale: number, withBurst: boolean): void {
    const sx = this.movement.x - Math.sin(this.yaw) * SCRATCH_STRIKE_REACH_METERS;
    const sz = this.movement.z - Math.cos(this.yaw) * SCRATCH_STRIKE_REACH_METERS;
    const sy = getIslandSurfaceHeight(sx, sz, elapsedTime);
    this.scratchPoint.set(sx, sy, sz);
    this.decals.stampScratchOrSketch(sx, sy, sz, this.yaw, scale);
    if (withBurst) {
      soundEffects.playPawSandScrape('cat', this.scratchPoint);
      this.onSandBurst(this.scratchPoint, 8, false);
    } else {
      soundEffects.playSurfaceFoley('dry_sand', this.playerPosVec);
    }
  }

  private buildHudTelemetry(horizSpeed: number): FpHudTelemetry {
    const posture: FpHudTelemetry['posture'] = !this.movement.grounded
      ? 'airborne'
      : this.movement.wading
        ? 'wading'
        : this.movement.crouching
          ? 'crouching'
          : 'standing';
    const race = this.props.getCrabRaceStatus();
    return {
      posture,
      pounceChargePct: this.movement.pounceChargePct,
      isMoving: horizSpeed > 0.2,
      sketchMode: this.sketchMode,
      catSenseActive: this.catSenseHeld,
      carryingLabel: this.props.getCarriedItem()?.label ?? null,
      compassActive: this.viewmodel.isCompassVisible(),
      crabRaceActive: race.active,
      crabRaceTimeSec: Number(race.timeRemainingSec.toFixed(1)),
    };
  }

  dispose(): void {
    this.deactivate();
    this.input.dispose();
    this.camera.remove(this.viewmodel.cameraMount);
  }
}
