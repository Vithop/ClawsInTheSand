import * as THREE from 'three';
import { soundManager } from '../../../audio/soundEffects';
import { clampDeltaTime } from '../../../game/interactionGuards';
import {
  applyRigJointOverrides,
  setRigJointOverride,
  type AnimationPreset,
  type EatAnimCallback,
  type RigJointInfo,
  solveTwoBoneIK,
} from '../../shared/rigTypes';
import {
  DOG_REST_HEAD,
  DOG_REST_POS,
  stepDogActionPhase,
  stepDogAmbientAndIdle,
  type DogActionPhase,
  type DogAnimCallback,
  type DogAnimationContext,
} from './dogAnimations';
import { buildDogRigJoints, buildDogRigMeshes } from './dogMeshBuilder';
import { DogGlbRigAdapter } from './dogGlbAdapter';

export type { DogAnimCallback };

const UPPER_LEG_LEN = 0.22;
const LOWER_LEG_LEN = 0.22;

export class DogCharacter {
  public group: THREE.Group;
  public torsoGroup: THREE.Group;
  public neckGroup: THREE.Group;
  public headGroup: THREE.Group;
  public jawGroup: THREE.Group;
  public mouthAnchor: THREE.Object3D;

  public tailMesh: THREE.Mesh;
  public tailBase: THREE.Group;
  public tailMid: THREE.Group;
  public tailTip: THREE.Group;

  public leftEar: THREE.Mesh;
  public rightEar: THREE.Mesh;
  public rightPaw: THREE.Group;
  public leftPaw: THREE.Group;
  public leftLeg: THREE.Mesh;
  public rightLeg: THREE.Mesh;
  public tongue: THREE.Mesh;

  private leftUpperLeg: THREE.Group;
  private leftElbow: THREE.Group;
  private leftLowerLeg: THREE.Group;
  private rightUpperLeg: THREE.Group;
  private rightElbow: THREE.Group;
  private rightLowerLeg: THREE.Group;

  // Animation states
  public isActing: boolean = false;
  public animationSpeed: number = 1.0;
  private actionTimer: number = 0;
  private actionDuration: number = 0;
  private actionPhase: DogActionPhase = 'idle';

  // Positions
  public restPawRight = new THREE.Vector3(0.21, 0.04, 0.32);
  public restPawLeft = new THREE.Vector3(-0.21, 0.04, 0.32);
  private leftShoulder = new THREE.Vector3(-0.19, 0.4, 0.1);
  private rightShoulder = new THREE.Vector3(0.19, 0.4, 0.1);
  private startPawPos = new THREE.Vector3();
  private targetPawPos = new THREE.Vector3();
  private targetCellPos = new THREE.Vector3();
  private callbacks: DogAnimCallback | null = null;
  private eatCallbacks: EatAnimCallback | null = null;
  private eatTargetPos = new THREE.Vector3(0, 0.15, -0.2);
  private eatStartGroupPos = new THREE.Vector3();
  private eatPickupFired = false;
  private eatBiteIndex = 0;

  private petReactionTimer: number = 0;
  private hopPhase: number = 0;
  private hasBoardThreat: boolean = false;
  private cursorLookTarget: THREE.Vector3 | null = null;

  // Inspector override & scrub state
  private jointOverrides = new Map<string, THREE.Euler>();
  private scrubPhase: number | null = null;
  private rigJoints: RigJointInfo[] = [];

  private readonly _wristTarget = new THREE.Vector3();
  private readonly _poleLeft = new THREE.Vector3(-0.25, 0.35, -0.6);
  private readonly _poleRight = new THREE.Vector3(0.25, 0.35, -0.6);
  private readonly _worldTmp = new THREE.Vector3();
  private readonly glbAdapter: DogGlbRigAdapter;

  constructor() {
    this.group = new THREE.Group();
    this.group.position.copy(DOG_REST_POS);

    const parts = buildDogRigMeshes({
      group: this.group,
      restHead: DOG_REST_HEAD,
      upperLegLen: UPPER_LEG_LEN,
      lowerLegLen: LOWER_LEG_LEN,
      leftShoulder: this.leftShoulder,
      rightShoulder: this.rightShoulder,
      restPawLeft: this.restPawLeft,
      restPawRight: this.restPawRight,
    });

    this.torsoGroup = parts.torsoGroup;
    this.neckGroup = parts.neckGroup;
    this.headGroup = parts.headGroup;
    this.jawGroup = parts.jawGroup;
    this.mouthAnchor = parts.mouthAnchor;
    this.tailMesh = parts.tailMesh;
    this.tailBase = parts.tailBase;
    this.tailMid = parts.tailMid;
    this.tailTip = parts.tailTip;
    this.leftEar = parts.leftEar;
    this.rightEar = parts.rightEar;
    this.rightPaw = parts.rightPaw;
    this.leftPaw = parts.leftPaw;
    this.leftLeg = parts.leftLeg;
    this.rightLeg = parts.rightLeg;
    this.tongue = parts.tongue;
    this.leftUpperLeg = parts.leftUpperLeg;
    this.leftElbow = parts.leftElbow;
    this.leftLowerLeg = parts.leftLowerLeg;
    this.rightUpperLeg = parts.rightUpperLeg;
    this.rightElbow = parts.rightElbow;
    this.rightLowerLeg = parts.rightLowerLeg;

    this.updateLegs();
    this.rigJoints = buildDogRigJoints(parts);

    this.glbAdapter = new DogGlbRigAdapter({
      torsoGroup: this.torsoGroup,
      neckGroup: this.neckGroup,
      headGroup: this.headGroup,
      jawGroup: this.jawGroup,
      leftEar: this.leftEar,
      rightEar: this.rightEar,
      tailBase: this.tailBase,
      tailMid: this.tailMid,
      tailTip: this.tailTip,
      leftShoulder: this.leftShoulder,
      rightShoulder: this.rightShoulder,
      leftUpperLeg: this.leftUpperLeg,
      leftElbow: this.leftElbow,
      rightUpperLeg: this.rightUpperLeg,
      rightElbow: this.rightElbow,
      leftPaw: this.leftPaw,
      rightPaw: this.rightPaw,
      tongue: this.tongue,
      upperLegLen: UPPER_LEG_LEN,
      lowerLegLen: LOWER_LEG_LEN,
      sandHollowMesh: parts.sandHollowMesh,
    });
    this.glbAdapter.startUpgrade();
  }

  private updateLegs() {
    this._wristTarget.copy(this.leftPaw.position).add(new THREE.Vector3(0, 0.05, 0.04));
    solveTwoBoneIK(
      this.leftShoulder,
      this._wristTarget,
      UPPER_LEG_LEN,
      LOWER_LEG_LEN,
      this._poleLeft,
      this.leftUpperLeg,
      this.leftElbow
    );

    this._wristTarget.copy(this.rightPaw.position).add(new THREE.Vector3(0, 0.05, 0.04));
    solveTwoBoneIK(
      this.rightShoulder,
      this._wristTarget,
      UPPER_LEG_LEN,
      LOWER_LEG_LEN,
      this._poleRight,
      this.rightUpperLeg,
      this.rightElbow
    );
  }

  private applyJointOverrides() {
    applyRigJointOverrides(this.rigJoints, this.jointOverrides);
  }

  public getMouthAnchor(): THREE.Object3D {
    return this.mouthAnchor;
  }

  public isEating(): boolean {
    return (
      this.actionPhase === 'eating_reach' ||
      this.actionPhase === 'eating_pickup' ||
      this.actionPhase === 'eating_chew' ||
      this.actionPhase === 'eating_return'
    );
  }

  public getRigJoints(): RigJointInfo[] {
    return this.rigJoints;
  }

  public setJointOverride(name: string, euler: THREE.Euler): void {
    setRigJointOverride(this.rigJoints, this.jointOverrides, name, euler);
  }

  public clearJointOverrides(): void {
    this.jointOverrides.clear();
    this.resetToIdle();
  }

  public setScrubPhase(phase: number | null): void {
    if (phase === null) {
      this.scrubPhase = null;
      return;
    }
    this.scrubPhase = THREE.MathUtils.clamp(phase, 0, 1);
    if (this.scrubPhase < 0.5) {
      const p = this.scrubPhase * 2;
      this.rightPaw.position.lerpVectors(this.restPawRight, new THREE.Vector3(0.15, 0.32, 0.65), p);
    } else {
      const p = (this.scrubPhase - 0.5) * 2;
      this.rightPaw.position.lerpVectors(new THREE.Vector3(0.15, 0.32, 0.65), this.restPawRight, p);
    }
    this.updateLegs();
    this.applyJointOverrides();
  }

  public triggerPreset(preset: AnimationPreset): void {
    switch (preset) {
      case 'idle':
        this.resetToIdle();
        break;
      case 'wave':
        this.resetToIdle();
        this.triggerPetReaction();
        break;
      case 'scratch':
        this.startDogMoveAnimation(new THREE.Vector3(0, 0.03, -0.2), {});
        break;
      case 'eat':
        this.startEatAnimation();
        break;
    }
  }

  /**
   * Immediately resets Buster to his idle pose, cancelling any active animation callbacks.
   */
  public resetToIdle() {
    this.isActing = false;
    this.actionPhase = 'idle';
    this.actionTimer = 0;
    this.callbacks = null;
    this.eatCallbacks = null;
    this.petReactionTimer = 0;
    this.hopPhase = 0;
    this.rightPaw.position.copy(this.restPawRight);
    this.leftPaw.position.copy(this.restPawLeft);
    this.torsoGroup.rotation.set(0, 0, 0);
    this.neckGroup.position.copy(DOG_REST_HEAD);
    this.neckGroup.rotation.set(0, 0, 0);
    this.headGroup.rotation.set(0, 0, 0);
    this.jawGroup.rotation.set(0, 0, 0);
    this.tailBase.rotation.set(-Math.PI / 3, 0, 0);
    this.tailMid.rotation.set(0, 0, 0);
    this.tailTip.rotation.set(0, 0, 0);
    this.group.position.copy(DOG_REST_POS);
    this.updateLegs();
  }

  public triggerPetReaction() {
    if (this.petReactionTimer <= 0) {
      this.petReactionTimer = 0.9;
      this.hopPhase = 0;
    } else {
      this.petReactionTimer = Math.min(1.8, Math.max(this.petReactionTimer, 0.6) + 0.45);
    }
  }

  public setAnimationSpeed(speed: number) {
    this.animationSpeed = THREE.MathUtils.clamp(speed, 0.2, 5.0);
  }

  public getAnimationSpeed(): number {
    return this.animationSpeed;
  }

  public fastForward(multiplier = 2.0) {
    this.animationSpeed = THREE.MathUtils.clamp(multiplier, 1.0, 5.0);
  }

  public completeCurrentAnimation() {
    if (!this.isActing) return;
    if (this.isEating()) {
      const cb = this.eatCallbacks?.onComplete;
      this.resetToIdle();
      cb?.();
      return;
    }
    this.callbacks?.onProgress?.(1);
    const cb = this.callbacks?.onComplete;
    this.resetToIdle();
    cb?.();
  }

  public setCursorLookTarget(worldPoint: THREE.Vector3 | null) {
    this.cursorLookTarget = worldPoint ? worldPoint.clone() : null;
  }

  public setBoardThreat(hasThreat: boolean) {
    this.hasBoardThreat = hasThreat;
  }

  public startDogMoveAnimation(cellWorldPos: THREE.Vector3, callbacks: DogAnimCallback) {
    if (this.isActing && this.callbacks?.onComplete) {
      const pendingComplete = this.callbacks.onComplete;
      this.callbacks.onComplete = undefined;
      pendingComplete();
    }

    this.callbacks = callbacks;
    this.eatCallbacks = null;
    this.targetCellPos.copy(cellWorldPos);

    this.isActing = true;
    this.actionPhase = 'lifting';
    this.actionTimer = 0;
    this.actionDuration = 0.35;

    const localTarget = cellWorldPos.clone().sub(this.group.position);
    this.startPawPos.copy(this.rightPaw.position);
    this.targetPawPos.set(localTarget.x, 0.42, localTarget.z - 0.16);

    soundManager.playDogBark();
  }

  public startWinLineAnimation(
    startWorldPos: THREE.Vector3,
    endWorldPos: THREE.Vector3,
    callbacks: DogAnimCallback
  ) {
    if (this.isActing && this.callbacks?.onComplete) {
      const pendingComplete = this.callbacks.onComplete;
      this.callbacks.onComplete = undefined;
      pendingComplete();
    }

    this.callbacks = callbacks;
    this.eatCallbacks = null;
    this.targetCellPos.copy(startWorldPos);
    this.eatTargetPos.copy(endWorldPos);

    this.isActing = true;
    this.actionPhase = 'win_reach';
    this.actionTimer = 0;
    this.actionDuration = 0.34;

    const localStart = startWorldPos.clone().sub(this.group.position);
    this.startPawPos.copy(this.rightPaw.position);
    this.targetPawPos.set(localStart.x, 0.04, localStart.z - 0.06);
  }

  public startEatAnimation(callbacks?: EatAnimCallback, targetWorldPos?: THREE.Vector3): void {
    if (this.isActing) {
      this.completeCurrentAnimation();
    }

    this.eatCallbacks = callbacks ?? null;
    this.callbacks = null;
    this.eatTargetPos.copy(targetWorldPos ?? new THREE.Vector3(0, 0.15, -0.2));
    this.eatPickupFired = false;
    this.eatBiteIndex = 0;

    this.isActing = true;
    this.actionPhase = 'eating_reach';
    this.actionTimer = 0;
    this.actionDuration = 0.35;
    this.eatStartGroupPos.copy(this.group.position);
  }

  private createAnimationContext(): DogAnimationContext {
    return {
      group: this.group,
      neckGroup: this.neckGroup,
      headGroup: this.headGroup,
      jawGroup: this.jawGroup,
      mouthAnchor: this.mouthAnchor,
      tailBase: this.tailBase,
      tailMid: this.tailMid,
      tailTip: this.tailTip,
      leftEar: this.leftEar,
      rightEar: this.rightEar,
      rightPaw: this.rightPaw,
      tongue: this.tongue,
      restPawRight: this.restPawRight,
      isActing: this.isActing,
      actionPhase: this.actionPhase,
      actionTimer: this.actionTimer,
      actionDuration: this.actionDuration,
      startPawPos: this.startPawPos,
      targetPawPos: this.targetPawPos,
      targetCellPos: this.targetCellPos,
      callbacks: this.callbacks,
      eatCallbacks: this.eatCallbacks,
      eatTargetPos: this.eatTargetPos,
      eatStartGroupPos: this.eatStartGroupPos,
      eatPickupFired: this.eatPickupFired,
      eatBiteIndex: this.eatBiteIndex,
      petReactionTimer: this.petReactionTimer,
      hopPhase: this.hopPhase,
      animationSpeed: this.animationSpeed,
      hasBoardThreat: this.hasBoardThreat,
      cursorLookTarget: this.cursorLookTarget,
      worldTmp: this._worldTmp,
      isEating: () => this.isEating(),
      resetToIdle: () => this.resetToIdle(),
    };
  }

  private syncFromAnimationContext(ctx: DogAnimationContext) {
    this.isActing = ctx.isActing;
    this.actionPhase = ctx.actionPhase;
    this.actionTimer = ctx.actionTimer;
    this.actionDuration = ctx.actionDuration;
    this.eatPickupFired = ctx.eatPickupFired;
    this.eatBiteIndex = ctx.eatBiteIndex;
    this.petReactionTimer = ctx.petReactionTimer;
    this.hopPhase = ctx.hopPhase;
  }

  public update(dt: number, totalTime: number) {
    if (this.scrubPhase !== null) {
      this.applyJointOverrides();
      this.glbAdapter.sync(0, totalTime, false, false);
      return;
    }

    const clampedDt = clampDeltaTime(dt, 0.05);
    const ctx = this.createAnimationContext();
    const isIdle = stepDogAmbientAndIdle(ctx, clampedDt, totalTime);
    const onComplete = isIdle ? undefined : stepDogActionPhase(ctx, clampedDt);
    this.syncFromAnimationContext(ctx);
    if (onComplete && this.actionPhase === 'idle') {
      this.callbacks = null;
      this.eatCallbacks = null;
    }
    this.updateLegs();
    this.applyJointOverrides();
    this.glbAdapter.sync(clampedDt, totalTime, this.petReactionTimer > 0, this.isEating());
    onComplete?.();
  }
}
