import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { clampDeltaTime } from '../interactionGuards';
import { type AnimationPreset, type EatAnimCallback, type RigJointInfo } from './rigTypes';
import { TaboonCharacter } from './taboonCharacter';
import {
  type DrawAnimCallback,
  TABOON_REST_POS,
  TABOON_REST_YAW,
  TABOON_SCALE,
  type TaboonPlayerMotionState,
  stepTaboonPlayerAction,
  updateTaboonPlayerIdle,
} from './taboonPlayerActions';

export type { DrawAnimCallback } from './taboonPlayerActions';

const APPROACH_DIST = 0.36;

/**
 * Composes TaboonCharacter for in-game Sunny Beach Cove play:
 * handles sideline placement, cursor eye/head tracking, pet waves,
 * 4-legged locomotion to scratch X marks, and souvenir eating.
 */
export class TaboonPlayerController {
  public readonly group: THREE.Group;
  public readonly taboon: TaboonCharacter;
  public readonly leftPaw: THREE.Group;
  public readonly rightPaw: THREE.Group;
  public animationSpeed = 1.0;

  private scrubPhase: number | null = null;
  private readonly _tmpDir = new THREE.Vector3();

  private readonly state: TaboonPlayerMotionState = {
    phase: 'idle',
    phaseTimer: 0,
    phaseDuration: 0,
    gaitCycle: 0,
    isTracking: false,
    isHoveringCell: false,
    hoverWorldPoint: new THREE.Vector3(0, 0.02, -0.2),
    lookYaw: 0,
    lookPitch: 0,
    readyLift: 0,
    petTimer: 0,
    happyWaveTimer: 0,
    startGroupPos: new THREE.Vector3(),
    targetGroupPos: new THREE.Vector3(),
    startYaw: TABOON_REST_YAW,
    targetYaw: TABOON_REST_YAW,
    startPawLocal: new THREE.Vector3(),
    targetPawLocal: new THREE.Vector3(),
    targetCellPos: new THREE.Vector3(),
    drawCallbacks: null,
    eatCallbacks: null,
    eatPickupFired: false,
    eatBiteIndex: 0,
  };

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'TaboonPlayer';

    this.taboon = new TaboonCharacter();
    this.taboon.group.scale.setScalar(TABOON_SCALE);
    this.taboon.group.position.copy(TABOON_REST_POS);
    this.taboon.group.rotation.y = TABOON_REST_YAW;

    this.leftPaw = this.taboon.frontLeftPaw;
    this.rightPaw = this.taboon.frontRightPaw;

    this.attachBodyHitProxy();
    this.group.add(this.taboon.group);
  }

  private attachBodyHitProxy(): void {
    const hitGeo = new THREE.SphereGeometry(0.36, 12, 10);
    hitGeo.scale(1.05, 1.15, 1.45);
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const proxy = new THREE.Mesh(hitGeo, hitMat);
    proxy.name = 'taboonHitProxy';
    proxy.userData.isHitProxy = true;
    proxy.position.set(0, 0.06, 0.04);
    proxy.castShadow = false;
    proxy.receiveShadow = false;
    this.taboon.torsoGroup.add(proxy);
  }

  public getMouthAnchor(): THREE.Object3D {
    return this.taboon.mouthAnchor;
  }

  public getPetParticlePos(): THREE.Vector3 {
    const pos = new THREE.Vector3(0, 0.56, 0.12);
    this.taboon.group.updateMatrixWorld(true);
    return this.taboon.group.localToWorld(pos);
  }

  public isEating(): boolean {
    return this.state.phase.startsWith('eating_');
  }

  public setAnimationSpeed(speed: number): void {
    this.animationSpeed = THREE.MathUtils.clamp(speed, 0.1, 4.0);
    this.taboon.setAnimationSpeed(this.animationSpeed);
  }

  public getAnimationSpeed(): number {
    return this.animationSpeed;
  }

  public fastForward(multiplier: number): void {
    this.setAnimationSpeed(multiplier);
  }

  public getRigJoints(): RigJointInfo[] {
    return this.taboon.getRigJoints();
  }

  public setJointOverride(name: string, euler: THREE.Euler): void {
    this.taboon.setJointOverride(name, euler);
  }

  public clearJointOverrides(): void {
    this.taboon.clearJointOverrides();
  }

  public setScrubPhase(phase: number | null): void {
    this.scrubPhase = phase;
    this.taboon.setScrubPhase(phase);
  }

  public triggerPreset(preset: AnimationPreset): void {
    this.resetToIdle();
    if (preset === 'wave') {
      this.triggerHappyWave();
    } else if (preset === 'scratch') {
      this.startDrawAnimation(4, new THREE.Vector3(0, 0.02, -0.2), {});
    } else if (preset === 'eat') {
      this.startEatAnimation();
    } else {
      this.taboon.triggerPreset(preset);
    }
  }

  public setMouseTrackPoint(pointOnSand: THREE.Vector3 | null, isHoveringCell = false): void {
    if (!pointOnSand) {
      this.state.isTracking = false;
      this.state.isHoveringCell = false;
      return;
    }
    this.state.isTracking = true;
    this.state.isHoveringCell = isHoveringCell;
    this.state.hoverWorldPoint.copy(pointOnSand);
  }

  public triggerHappyWave(): void {
    this.state.petTimer = 1.65;
    this.state.happyWaveTimer = 1.05;
    this.taboon.triggerPetReaction();
  }

  public resetToIdle(): void {
    this.state.phase = 'idle';
    this.state.phaseTimer = 0;
    this.state.phaseDuration = 0;
    this.state.drawCallbacks = null;
    this.state.eatCallbacks = null;
    this.state.petTimer = 0;
    this.state.happyWaveTimer = 0;
    this.state.lookYaw = 0;
    this.state.lookPitch = 0;
    this.state.readyLift = 0;
    this.taboon.group.position.copy(TABOON_REST_POS);
    this.taboon.group.rotation.set(0, TABOON_REST_YAW, 0);
    this.taboon.resetToIdle();
  }

  public completeCurrentAnimation(): void {
    const s = this.state;
    if (s.phase === 'idle') return;
    if (s.drawCallbacks) {
      if (s.phase === 'walk_to_cell' || s.phase === 'scratch_lift' || s.phase === 'scratch_stroke1') {
        s.drawCallbacks.onStroke1Progress?.(1);
        s.drawCallbacks.onStroke2Progress?.(1);
      } else if (s.phase === 'scratch_reposition' || s.phase === 'scratch_stroke2') {
        s.drawCallbacks.onStroke2Progress?.(1);
      }
      const cb = s.drawCallbacks.onComplete;
      this.resetToIdle();
      cb?.();
      return;
    }
    if (s.eatCallbacks) {
      if (!s.eatPickupFired) {
        s.eatPickupFired = true;
        s.eatCallbacks.onPickup?.();
      }
      while (s.eatBiteIndex < 3) {
        s.eatCallbacks.onBite?.(s.eatBiteIndex);
        s.eatBiteIndex += 1;
      }
      const cb = s.eatCallbacks.onComplete;
      this.resetToIdle();
      cb?.();
      return;
    }
    this.resetToIdle();
  }

  public startDrawAnimation(
    _cellIndex: number,
    cellWorldPos: THREE.Vector3,
    callbacks: DrawAnimCallback
  ): void {
    if (this.state.phase !== 'idle') {
      this.completeCurrentAnimation();
    }
    this.state.drawCallbacks = callbacks;
    this.state.targetCellPos.copy(cellWorldPos);
    this.state.happyWaveTimer = 0;

    this.setupApproach(cellWorldPos, 0.34, 'walk_to_cell');
    soundManager.playPawScrape(true);
  }

  public startEatAnimation(callbacks?: EatAnimCallback, targetWorldPos?: THREE.Vector3): void {
    if (this.state.phase !== 'idle') {
      this.completeCurrentAnimation();
    }
    const target = targetWorldPos ?? new THREE.Vector3(0, 0.15, -0.2);
    this.state.eatCallbacks = callbacks ?? null;
    this.state.eatPickupFired = false;
    this.state.eatBiteIndex = 0;
    this.state.happyWaveTimer = 0;

    this.setupApproach(target, 0.34, 'eating_walk_to');
  }

  private setupApproach(
    targetWorld: THREE.Vector3,
    duration: number,
    nextPhase: 'walk_to_cell' | 'eating_walk_to'
  ): void {
    const s = this.state;
    s.startGroupPos.copy(this.taboon.group.position);
    s.startYaw = this.taboon.group.rotation.y;

    this._tmpDir.set(s.startGroupPos.x - targetWorld.x, 0, s.startGroupPos.z - targetWorld.z);
    if (this._tmpDir.lengthSq() < 0.001) {
      this._tmpDir.set(-1, 0, 0);
    }
    this._tmpDir.normalize();

    s.targetGroupPos.set(
      targetWorld.x + this._tmpDir.x * APPROACH_DIST,
      0,
      targetWorld.z + this._tmpDir.z * APPROACH_DIST
    );
    s.targetYaw = Math.atan2(
      targetWorld.x - s.targetGroupPos.x,
      targetWorld.z - s.targetGroupPos.z
    );

    s.phase = nextPhase;
    s.phaseTimer = 0;
    s.phaseDuration = duration;
    s.gaitCycle = 0;
  }

  public update(dt: number, totalTime: number): void {
    if (this.scrubPhase !== null) {
      this.taboon.update(dt, totalTime);
      return;
    }

    const clampedDt = clampDeltaTime(dt, 0.05);
    const s = this.state;

    if (s.petTimer > 0) s.petTimer = Math.max(0, s.petTimer - clampedDt);
    if (s.happyWaveTimer > 0) s.happyWaveTimer = Math.max(0, s.happyWaveTimer - clampedDt);

    if (s.phase === 'idle') {
      updateTaboonPlayerIdle(this.taboon, s, clampedDt, totalTime);
      this.taboon.syncRig();
      return;
    }

    const animDt = clampedDt * this.animationSpeed;
    s.phaseTimer += animDt;

    const done = stepTaboonPlayerAction(this.taboon, s, animDt, totalTime);
    if (done) {
      const drawCb = s.drawCallbacks?.onComplete;
      const eatCb = s.eatCallbacks?.onComplete;
      this.resetToIdle();
      drawCb?.();
      eatCb?.();
      return;
    }

    this.taboon.syncRig();
  }
}
