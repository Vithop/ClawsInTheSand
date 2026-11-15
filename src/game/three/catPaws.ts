import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { clampDeltaTime } from '../interactionGuards';
import {
  buildCatHeadMesh,
  buildCatLimbSegment,
  buildCatPawMesh,
  buildCatTorsoMesh,
} from './catPawMeshBuilder';
import {
  type AnimationPreset,
  type EatAnimCallback,
  type RigJointInfo,
  solveTwoBoneIK,
} from './rigTypes';

export type CatAnimPhase =
  | 'idle'
  | 'lifting'
  | 'reaching'
  | 'stroke1'
  | 'reposition'
  | 'stroke2'
  | 'returning'
  | 'eating_reach'
  | 'eating_pickup'
  | 'eating_chew'
  | 'eating_return';

export interface DrawAnimCallback {
  onStroke1Progress?: (p: number) => void;
  onStroke2Progress?: (p: number) => void;
  onComplete?: () => void;
  onParticleEmit?: (pos: THREE.Vector3, dir: THREE.Vector3) => void;
}

const UPPER_ARM_LEN = 0.36;
const FOREARM_LEN = 0.38;
const CAT_REST_TORSO = new THREE.Vector3(0, 0.14, 1.54);
const CAT_REST_NECK = new THREE.Vector3(0, 0.14, -0.06);
const CAT_REST_HEAD = new THREE.Vector3(0, 0.04, 0);

export class CatPaws {
  public group: THREE.Group;
  public leftPaw: THREE.Group;
  public rightPaw: THREE.Group;
  public rightArm: THREE.Group;
  public leftArm: THREE.Group;
  public rightClaws: THREE.Group[] = [];
  private rightToes: THREE.Mesh[] = [];
  private leftToes: THREE.Mesh[] = [];
  private rightToeGroups: THREE.Group[] = [];
  private leftToeGroups: THREE.Group[] = [];

  // Hierarchical rig joints
  public torsoGroup: THREE.Group;
  public neckGroup: THREE.Group;
  public headGroup: THREE.Group;
  public leftEar: THREE.Group;
  public rightEar: THREE.Group;
  public jawGroup: THREE.Group;
  public mouthAnchor: THREE.Object3D;
  public tailBase: THREE.Group;
  public tailMid: THREE.Group;
  public tailTip: THREE.Group;

  private leftUpperArm: THREE.Group;
  private leftElbow: THREE.Group;
  private leftForearm: THREE.Group;
  private rightUpperArm: THREE.Group;
  private rightElbow: THREE.Group;
  private rightForearm: THREE.Group;

  public rightShoulder = new THREE.Vector3(0.55, 0.38, 1.05);
  public leftShoulder = new THREE.Vector3(-0.55, 0.38, 1.05);

  public phase: CatAnimPhase = 'idle';
  private phaseTimer = 0;
  private phaseDuration = 0;

  public restPosLeft = new THREE.Vector3(-0.56, 0.1, 0.72);
  public restPosRight = new THREE.Vector3(0.56, 0.1, 0.72);

  public targetTrackPos = new THREE.Vector3();
  public lastHoverPoint = new THREE.Vector3();
  public isTracking = false;
  public isHoveringCell = false;
  private currentClawExt = 0;
  private happyWaveTimer = 0;
  private prevTrackPos = new THREE.Vector3(0.56, 0.1, 0.72);
  private trackVelX = 0;
  private trackVelZ = 0;

  private startPos = new THREE.Vector3();
  private targetPos = new THREE.Vector3();
  private cellWorldPos = new THREE.Vector3();
  private callbacks: DrawAnimCallback | null = null;
  public animationSpeed = 1.0;

  // Eating animation state
  private eatCallbacks: EatAnimCallback | null = null;
  private eatTargetPos = new THREE.Vector3(0, 0.15, -0.2);
  private eatPickupFired = false;
  private eatBiteIndex = 0;
  private eatTorsoStart = new THREE.Vector3();

  // Inspector override & scrub state
  private jointOverrides = new Map<string, THREE.Euler>();
  private scrubPhase: number | null = null;
  private rigJoints: RigJointInfo[] = [];

  private readonly _wristTarget = new THREE.Vector3();
  private readonly _wristOffset = new THREE.Vector3(0, 0.05, 0.07);
  private readonly _poleRight = new THREE.Vector3(-0.18, -0.55, 0.65);
  private readonly _poleLeft = new THREE.Vector3(0.18, -0.55, 0.65);
  private readonly _worldTmp = new THREE.Vector3();

  constructor() {
    this.group = new THREE.Group();

    // 1. Torso & 3-segment tail (kept behind/below Board View sightline in idle)
    const builtTorso = buildCatTorsoMesh();
    this.torsoGroup = builtTorso.torsoGroup;
    this.torsoGroup.position.copy(CAT_REST_TORSO);
    this.tailBase = builtTorso.tailBase;
    this.tailMid = builtTorso.tailMid;
    this.tailTip = builtTorso.tailTip;
    this.group.add(this.torsoGroup);

    // 2. Neck, Head, Ears, Jaw & Mouth Anchor
    const builtHead = buildCatHeadMesh();
    this.neckGroup = builtHead.neckGroup;
    this.neckGroup.position.copy(CAT_REST_NECK);
    this.headGroup = builtHead.headGroup;
    this.headGroup.position.copy(CAT_REST_HEAD);
    this.leftEar = builtHead.leftEar;
    this.rightEar = builtHead.rightEar;
    this.jawGroup = builtHead.jawGroup;
    this.mouthAnchor = builtHead.mouthAnchor;
    this.torsoGroup.add(this.neckGroup);

    // 3. Hierarchical 2-bone arms (shoulder -> upperArm -> elbow -> forearm -> wrist)
    this.leftUpperArm = buildCatLimbSegment(UPPER_ARM_LEN, 0.11, 0.135, 1);
    this.leftElbow = new THREE.Group();
    this.leftElbow.position.set(0, UPPER_ARM_LEN, 0);
    this.leftForearm = buildCatLimbSegment(FOREARM_LEN, 0.095, 0.11, 2);
    this.leftElbow.add(this.leftForearm);
    this.leftUpperArm.add(this.leftElbow);
    this.group.add(this.leftUpperArm);
    this.leftArm = this.leftUpperArm;

    this.rightUpperArm = buildCatLimbSegment(UPPER_ARM_LEN, 0.11, 0.135, 1);
    this.rightElbow = new THREE.Group();
    this.rightElbow.position.set(0, UPPER_ARM_LEN, 0);
    this.rightForearm = buildCatLimbSegment(FOREARM_LEN, 0.095, 0.11, 2);
    this.rightElbow.add(this.rightForearm);
    this.rightUpperArm.add(this.rightElbow);
    this.group.add(this.rightUpperArm);
    this.rightArm = this.rightUpperArm;

    // 4. Articulated Paws
    const leftBuilt = buildCatPawMesh(true);
    this.leftPaw = leftBuilt.paw;
    this.leftToes = leftBuilt.toes;
    this.leftToeGroups = leftBuilt.toeGroups;
    this.leftPaw.position.copy(this.restPosLeft);
    this.leftPaw.scale.set(1.12, 1.12, 1.12);
    this.createPawHitProxy(this.leftPaw);
    this.group.add(this.leftPaw);

    const rightBuilt = buildCatPawMesh(false);
    this.rightPaw = rightBuilt.paw;
    this.rightClaws = rightBuilt.claws;
    this.rightToes = rightBuilt.toes;
    this.rightToeGroups = rightBuilt.toeGroups;
    this.rightPaw.position.copy(this.restPosRight);
    this.rightPaw.scale.set(1.12, 1.12, 1.12);
    this.createPawHitProxy(this.rightPaw);
    this.group.add(this.rightPaw);

    this.registerRigJoints();
    this.updateArms();
    this.enableShadowCasting();
  }

  private registerRigJoints() {
    this.rigJoints = [
      {
        name: 'torso',
        label: 'Torso',
        group: this.torsoGroup,
        defaultRotation: [0, 0, 0],
        min: [-0.8, -0.8, -0.5],
        max: [0.8, 0.8, 0.5],
      },
      {
        name: 'neck',
        label: 'Neck',
        group: this.neckGroup,
        defaultRotation: [0, 0, 0],
        min: [-0.8, -0.8, -0.5],
        max: [0.6, 0.8, 0.5],
      },
      {
        name: 'head',
        label: 'Head',
        group: this.headGroup,
        defaultRotation: [0, 0, 0],
        min: [-0.9, -1.0, -0.6],
        max: [0.7, 1.0, 0.6],
      },
      {
        name: 'jaw',
        label: 'Jaw',
        group: this.jawGroup,
        defaultRotation: [0, 0, 0],
        min: [-0.7, -0.1, -0.1],
        max: [0.2, 0.1, 0.1],
      },
      {
        name: 'leftEar',
        label: 'Left Ear',
        group: this.leftEar,
        defaultRotation: [0, 0, 0.24],
        min: [-0.5, -0.4, -0.2],
        max: [0.5, 0.4, 0.8],
      },
      {
        name: 'rightEar',
        label: 'Right Ear',
        group: this.rightEar,
        defaultRotation: [0, 0, -0.24],
        min: [-0.5, -0.4, -0.8],
        max: [0.5, 0.4, 0.2],
      },
      {
        name: 'tailBase',
        label: 'Tail Base',
        group: this.tailBase,
        defaultRotation: [-0.45, 0, 0],
        min: [-1.2, -1.0, -1.0],
        max: [0.8, 1.0, 1.0],
      },
      {
        name: 'tailMid',
        label: 'Tail Mid',
        group: this.tailMid,
        defaultRotation: [0.2, 0, 0],
        min: [-1.0, -1.0, -1.0],
        max: [1.0, 1.0, 1.0],
      },
      {
        name: 'tailTip',
        label: 'Tail Tip',
        group: this.tailTip,
        defaultRotation: [0.15, 0, 0],
        min: [-1.0, -1.0, -1.0],
        max: [1.0, 1.0, 1.0],
      },
      {
        name: 'rightPaw',
        label: 'Right Wrist / Paw',
        group: this.rightPaw,
        defaultRotation: [-0.05, 0, 0],
        min: [-1.0, -1.0, -1.0],
        max: [1.0, 1.0, 1.0],
      },
      {
        name: 'leftPaw',
        label: 'Left Wrist / Paw',
        group: this.leftPaw,
        defaultRotation: [-0.05, 0, 0],
        min: [-1.0, -1.0, -1.0],
        max: [1.0, 1.0, 1.0],
      },
    ];
  }

  private createPawHitProxy(paw: THREE.Group): THREE.Mesh {
    const hitGeo = new THREE.SphereGeometry(0.32, 12, 10);
    hitGeo.scale(1.25, 0.85, 1.4);
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const hitProxy = new THREE.Mesh(hitGeo, hitMat);
    hitProxy.name = 'catPawHitProxy';
    hitProxy.userData.isHitProxy = true;
    hitProxy.position.set(0, 0.07, -0.04);
    hitProxy.castShadow = false;
    hitProxy.receiveShadow = false;
    paw.add(hitProxy);
    return hitProxy;
  }

  private enableShadowCasting() {
    this.group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh && !child.userData.isHitProxy) {
        child.castShadow = true;
      }
    });
  }

  private updateArms() {
    this.solveStretchyArm(
      this.rightShoulder, this.rightPaw, this._poleRight,
      this.rightUpperArm, this.rightElbow, this.rightForearm
    );
    this.solveStretchyArm(
      this.leftShoulder, this.leftPaw, this._poleLeft,
      this.leftUpperArm, this.leftElbow, this.leftForearm
    );
  }

  /**
   * Two-bone IK with cartoony limb stretch: when the paw target is beyond the natural
   * arm length (e.g. far board row), both segments lengthen so the wrist always meets the paw.
   */
  private solveStretchyArm(
    shoulder: THREE.Vector3,
    paw: THREE.Group,
    pole: THREE.Vector3,
    upper: THREE.Group,
    elbow: THREE.Group,
    forearm: THREE.Group
  ) {
    this._wristTarget.copy(paw.position).add(this._wristOffset);
    const dist = this._wristTarget.distanceTo(shoulder);
    const stretch = Math.max(1, dist / ((UPPER_ARM_LEN + FOREARM_LEN) * 0.97));
    solveTwoBoneIK(
      shoulder, this._wristTarget,
      UPPER_ARM_LEN * stretch, FOREARM_LEN * stretch,
      pole, upper, elbow
    );
    this.applyLimbStretch(upper, stretch);
    this.applyLimbStretch(forearm, stretch);
  }

  private applyLimbStretch(limb: THREE.Group, stretch: number) {
    const thin = 1 / Math.pow(stretch, 0.35);
    limb.children.forEach((child, i) => {
      if (i === 0) {
        child.scale.set(thin, stretch, thin);
      } else if (i >= 2 && child instanceof THREE.Mesh) {
        if (child.userData.baseY === undefined) child.userData.baseY = child.position.y;
        child.position.y = (child.userData.baseY as number) * stretch;
        child.scale.set(thin, thin, thin);
      }
    });
  }

  private applyJointOverrides() {
    if (this.jointOverrides.size === 0) return;
    for (const joint of this.rigJoints) {
      const ov = this.jointOverrides.get(joint.name);
      if (ov) {
        joint.group.rotation.copy(ov);
      }
    }
  }

  public getMouthAnchor(): THREE.Object3D {
    return this.mouthAnchor;
  }

  public isEating(): boolean {
    return (
      this.phase === 'eating_reach' ||
      this.phase === 'eating_pickup' ||
      this.phase === 'eating_chew' ||
      this.phase === 'eating_return'
    );
  }

  public getRigJoints(): RigJointInfo[] {
    return this.rigJoints;
  }

  public setJointOverride(name: string, euler: THREE.Euler): void {
    this.jointOverrides.set(name, euler.clone());
    const joint = this.rigJoints.find((j) => j.name === name);
    if (joint) {
      joint.group.rotation.copy(euler);
      // Raise head/torso into view if user inspects torso/neck/head/jaw
      if (name === 'head' || name === 'neck' || name === 'jaw') {
        this.torsoGroup.position.set(0, 0.24, 1.28);
        this.neckGroup.position.set(0, 0.24, -0.10);
      }
    }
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
    const totalCycle = this.scrubPhase;
    // Scrub across a representative draw + reach pose
    if (totalCycle < 0.5) {
      const p = totalCycle * 2;
      this.rightPaw.position.lerpVectors(
        this.restPosRight,
        new THREE.Vector3(0.15, 0.35, -0.2),
        p
      );
      this.setClawExtension(p);
    } else {
      const p = (totalCycle - 0.5) * 2;
      this.rightPaw.position.lerpVectors(
        new THREE.Vector3(0.15, 0.35, -0.2),
        this.restPosRight,
        p
      );
      this.setClawExtension(1 - p);
    }
    this.updateArms();
    this.applyJointOverrides();
  }

  public triggerPreset(preset: AnimationPreset): void {
    switch (preset) {
      case 'idle':
        this.resetToIdle();
        break;
      case 'wave':
        this.resetToIdle();
        this.triggerHappyWave();
        break;
      case 'scratch':
        this.startDrawAnimation(4, new THREE.Vector3(0, 0.03, -0.2), {});
        break;
      case 'eat':
        this.startEatAnimation();
        break;
    }
  }

  public setMouseTrackPoint(pointOnSand: THREE.Vector3 | null, isHoveringCell: boolean) {
    if (pointOnSand) {
      this.isTracking = true;
      this.isHoveringCell = isHoveringCell;

      const reachX = THREE.MathUtils.clamp(pointOnSand.x + 0.1, -0.22, 0.52);
      const reachZ = THREE.MathUtils.clamp(pointOnSand.z + 0.14, -0.78, 0.58);
      const reachY = isHoveringCell ? 0.05 : 0.09 + Math.max(0, 0.58 - reachZ) * 0.04;

      this.targetTrackPos.set(reachX, reachY, reachZ);
      this.lastHoverPoint.copy(pointOnSand);
    } else {
      this.isTracking = false;
      this.isHoveringCell = false;
      this.targetTrackPos.copy(this.restPosRight);
    }
  }

  public resetToIdle() {
    this.phase = 'idle';
    this.phaseTimer = 0;
    this.callbacks = null;
    this.eatCallbacks = null;
    this.happyWaveTimer = 0;
    this.trackVelX = 0;
    this.trackVelZ = 0;
    this.rightPaw.position.copy(this.restPosRight);
    this.leftPaw.position.copy(this.restPosLeft);
    this.prevTrackPos.copy(this.restPosRight);
    this.rightPaw.rotation.set(-0.05, 0, 0);
    this.leftPaw.rotation.set(-0.05, 0, 0);
    this.torsoGroup.position.copy(CAT_REST_TORSO);
    this.torsoGroup.rotation.set(0, 0, 0);
    this.neckGroup.position.copy(CAT_REST_NECK);
    this.neckGroup.rotation.set(0, 0, 0);
    this.headGroup.position.copy(CAT_REST_HEAD);
    this.headGroup.rotation.set(0, 0, 0);
    this.jawGroup.rotation.set(0, 0, 0);
    this.leftEar.rotation.set(0, 0, 0.24);
    this.rightEar.rotation.set(0, 0, -0.24);
    this.resetToeBeans(this.rightToes, this.rightToeGroups);
    this.resetToeBeans(this.leftToes, this.leftToeGroups);
    this.setClawExtension(0);
    this.updateArms();
  }

  private resetToeBeans(toes: THREE.Mesh[], toeGroups: THREE.Group[]) {
    for (const toe of toes) {
      toe.position.y = (toe.userData.baseY as number) ?? 0;
      toe.scale.set(1, 1, 1);
    }
    for (const tg of toeGroups) {
      tg.rotation.x = 0;
    }
  }

  public triggerHappyWave() {
    this.happyWaveTimer = 0.85;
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
    if (this.phase === 'idle') return;
    if (this.isEating()) {
      const cb = this.eatCallbacks?.onComplete;
      this.resetToIdle();
      cb?.();
      return;
    }
    this.callbacks?.onStroke1Progress?.(1);
    this.callbacks?.onStroke2Progress?.(1);
    const cb = this.callbacks?.onComplete;
    this.resetToIdle();
    cb?.();
  }

  public startDrawAnimation(
    _cellIndex: number,
    cellWorldPos: THREE.Vector3,
    callbacks: DrawAnimCallback
  ) {
    if (this.phase !== 'idle' && this.callbacks?.onComplete) {
      const priorOnComplete = this.callbacks.onComplete;
      this.callbacks.onComplete = undefined;
      priorOnComplete();
    }

    this.cellWorldPos.copy(cellWorldPos);
    this.callbacks = callbacks;
    this.eatCallbacks = null;
    this.happyWaveTimer = 0;
    this.resetToeBeans(this.rightToes, this.rightToeGroups);
    this.resetToeBeans(this.leftToes, this.leftToeGroups);

    this.phase = 'lifting';
    this.phaseTimer = 0;
    this.phaseDuration = 0.22;

    this.startPos.copy(this.rightPaw.position);
    this.targetPos.set(this.startPos.x, this.startPos.y + 0.35, this.startPos.z - 0.15);

    soundManager.playPawScrape(true);
  }

  public startEatAnimation(callbacks?: EatAnimCallback, targetWorldPos?: THREE.Vector3): void {
    if (this.phase !== 'idle') {
      this.completeCurrentAnimation();
    }

    this.eatCallbacks = callbacks ?? null;
    this.eatTargetPos.copy(targetWorldPos ?? new THREE.Vector3(0, 0.15, -0.2));
    this.eatPickupFired = false;
    this.eatBiteIndex = 0;
    this.happyWaveTimer = 0;

    this.phase = 'eating_reach';
    this.phaseTimer = 0;
    this.phaseDuration = 0.35;
    this.eatTorsoStart.copy(this.torsoGroup.position);
  }

  public update(dt: number, totalTime: number) {
    if (this.scrubPhase !== null) {
      this.applyJointOverrides();
      return;
    }

    const clampedDt = clampDeltaTime(dt, 0.05);

    // Subtle tail sway in all phases
    this.tailBase.rotation.set(-0.45, Math.sin(totalTime * 2.2) * 0.25, 0);
    this.tailMid.rotation.set(0.2, Math.sin(totalTime * 2.2 - 0.7) * 0.28, 0);
    this.tailTip.rotation.set(0.15, Math.sin(totalTime * 2.2 - 1.4) * 0.3, 0);

    if (this.phase === 'idle') {
      this.updateIdlePhase(clampedDt, totalTime);
      this.updateArms();
      this.applyJointOverrides();
      return;
    }

    const animDt = clampedDt * this.animationSpeed;
    this.phaseTimer += animDt;
    const progress = Math.min(1, this.phaseTimer / Math.max(this.phaseDuration, 0.001));
    const ease = progress * progress * (3 - 2 * progress);

    switch (this.phase) {
      case 'lifting': {
        this.rightPaw.position.lerpVectors(this.startPos, this.targetPos, ease);
        this.rightPaw.rotation.x = THREE.MathUtils.lerp(-0.08, -0.25, ease);
        this.setClawExtension(ease * 0.5);

        if (progress >= 1) {
          this.phase = 'reaching';
          this.phaseTimer = 0;
          this.phaseDuration = 0.28;
          this.startPos.copy(this.rightPaw.position);
          this.targetPos.set(this.cellWorldPos.x - 0.22, 0.35, this.cellWorldPos.z - 0.22);
        }
        break;
      }

      case 'reaching': {
        this.rightPaw.position.lerpVectors(this.startPos, this.targetPos, ease);
        this.setClawExtension(0.5 + ease * 0.5);

        if (progress >= 1) {
          this.phase = 'stroke1';
          this.phaseTimer = 0;
          this.phaseDuration = 0.4;
          this.startPos.copy(this.rightPaw.position);
          this.targetPos.set(this.cellWorldPos.x + 0.22, 0.02, this.cellWorldPos.z + 0.22);
          soundManager.playPawScrape(true);
        }
        break;
      }

      case 'stroke1': {
        this.rightPaw.position.lerpVectors(this.startPos, this.targetPos, progress);
        this.rightPaw.rotation.z = Math.sin(progress * Math.PI) * 0.2;
        this.callbacks?.onStroke1Progress?.(progress);

        if (this.callbacks?.onParticleEmit && progress > 0.1 && progress < 0.9) {
          const clawTip = this.rightPaw.position.clone().add(new THREE.Vector3(0, -0.02, -0.1));
          const dir = new THREE.Vector3(1, 0.5, 1).normalize();
          this.callbacks.onParticleEmit(clawTip, dir);
        }

        if (progress >= 1) {
          this.phase = 'reposition';
          this.phaseTimer = 0;
          this.phaseDuration = 0.2;
          this.startPos.copy(this.rightPaw.position);
          this.targetPos.set(this.cellWorldPos.x + 0.22, 0.32, this.cellWorldPos.z - 0.22);
        }
        break;
      }

      case 'reposition': {
        this.rightPaw.position.lerpVectors(this.startPos, this.targetPos, ease);
        this.rightPaw.rotation.z = THREE.MathUtils.lerp(0.2, 0, ease);

        if (progress >= 1) {
          this.phase = 'stroke2';
          this.phaseTimer = 0;
          this.phaseDuration = 0.4;
          this.startPos.copy(this.rightPaw.position);
          this.targetPos.set(this.cellWorldPos.x - 0.22, 0.02, this.cellWorldPos.z + 0.22);
          soundManager.playPawScrape(true);
        }
        break;
      }

      case 'stroke2': {
        this.rightPaw.position.lerpVectors(this.startPos, this.targetPos, progress);
        this.rightPaw.rotation.z = -Math.sin(progress * Math.PI) * 0.2;
        this.callbacks?.onStroke2Progress?.(progress);

        if (this.callbacks?.onParticleEmit && progress > 0.1 && progress < 0.9) {
          const clawTip = this.rightPaw.position.clone().add(new THREE.Vector3(0, -0.02, -0.1));
          const dir = new THREE.Vector3(-1, 0.5, 1).normalize();
          this.callbacks.onParticleEmit(clawTip, dir);
        }

        if (progress >= 1) {
          this.phase = 'returning';
          this.phaseTimer = 0;
          this.phaseDuration = 0.35;
          this.startPos.copy(this.rightPaw.position);
          this.targetPos.copy(this.restPosRight);
        }
        break;
      }

      case 'returning': {
        const arcY = Math.sin(progress * Math.PI) * 0.25;
        this.rightPaw.position.lerpVectors(this.startPos, this.targetPos, ease);
        this.rightPaw.position.y += arcY;
        this.rightPaw.rotation.set(-0.05, 0, 0);
        this.setClawExtension(1 - ease);

        if (progress >= 1) {
          this.phase = 'idle';
          this.rightPaw.position.copy(this.restPosRight);
          this.prevTrackPos.copy(this.restPosRight);
          this.setClawExtension(0);
          const cb = this.callbacks?.onComplete;
          this.callbacks = null;
          cb?.();
        }
        break;
      }

      case 'eating_reach': {
        // First-person cat: both paws reach forward to grab the fish/reward on the sand
        const grabL = new THREE.Vector3(this.eatTargetPos.x - 0.14, this.eatTargetPos.y + 0.02, this.eatTargetPos.z + 0.04);
        const grabR = new THREE.Vector3(this.eatTargetPos.x + 0.14, this.eatTargetPos.y + 0.02, this.eatTargetPos.z + 0.04);
        this.leftPaw.position.lerpVectors(this.restPosLeft, grabL, ease);
        this.rightPaw.position.lerpVectors(this.restPosRight, grabR, ease);
        this.leftPaw.rotation.set(THREE.MathUtils.lerp(0, 0.25, ease), 0, THREE.MathUtils.lerp(0, -0.35, ease));
        this.rightPaw.rotation.set(THREE.MathUtils.lerp(0, 0.25, ease), 0, THREE.MathUtils.lerp(0, 0.35, ease));
        this.setClawExtension(ease * 0.4);

        if (progress >= 1) {
          this.phase = 'eating_pickup';
          this.phaseTimer = 0;
          this.phaseDuration = 0.42;
        }
        break;
      }

      case 'eating_pickup': {
        // Grab reward between both paws and lift it up to the player's mouth (first-person POV)
        const grabL = new THREE.Vector3(this.eatTargetPos.x - 0.14, this.eatTargetPos.y + 0.02, this.eatTargetPos.z + 0.04);
        const grabR = new THREE.Vector3(this.eatTargetPos.x + 0.14, this.eatTargetPos.y + 0.02, this.eatTargetPos.z + 0.04);
        const mouthL = new THREE.Vector3(-0.12, 0.58, 0.72);
        const mouthR = new THREE.Vector3(0.12, 0.58, 0.72);
        this.leftPaw.position.lerpVectors(grabL, mouthL, ease);
        this.rightPaw.position.lerpVectors(grabR, mouthR, ease);
        this.leftPaw.rotation.set(THREE.MathUtils.lerp(0.25, -0.45, ease), 0, THREE.MathUtils.lerp(-0.35, -0.55, ease));
        this.rightPaw.rotation.set(THREE.MathUtils.lerp(0.25, -0.45, ease), 0, THREE.MathUtils.lerp(0.35, 0.55, ease));

        if (!this.eatPickupFired && progress >= 0.15) {
          this.eatPickupFired = true;
          this.rightPaw.updateMatrixWorld(true);
          this.eatCallbacks?.onPickup?.();
        }
        if (progress >= 1) {
          this.phase = 'eating_chew';
          this.phaseTimer = 0;
          this.phaseDuration = 0.95;
        }
        break;
      }

      case 'eating_chew': {
        // Hold reward at mouth and nibble/chomp in first-person view
        const bobY = Math.sin(progress * Math.PI * 6) * 0.035;
        const bobZ = Math.cos(progress * Math.PI * 6) * 0.025;
        this.leftPaw.position.set(-0.12, 0.58 + bobY, 0.72 + bobZ);
        this.rightPaw.position.set(0.12, 0.58 + bobY, 0.72 + bobZ);
        this.leftPaw.rotation.set(-0.45 + Math.sin(progress * Math.PI * 6) * 0.1, 0, -0.55);
        this.rightPaw.rotation.set(-0.45 + Math.sin(progress * Math.PI * 6) * 0.1, 0, 0.55);

        const targetBite = Math.floor(progress * 3);
        if (targetBite > this.eatBiteIndex && this.eatBiteIndex < 3) {
          this.eatCallbacks?.onBite?.(this.eatBiteIndex);
          if (this.eatCallbacks?.onParticleEmit) {
            this.rightPaw.getWorldPosition(this._worldTmp);
            this.eatCallbacks.onParticleEmit(this._worldTmp.clone(), true);
          }
          this.eatBiteIndex = targetBite;
        }

        if (progress >= 1) {
          this.phase = 'eating_return';
          this.phaseTimer = 0;
          this.phaseDuration = 0.35;
        }
        break;
      }

      case 'eating_return': {
        const mouthL = new THREE.Vector3(-0.12, 0.58, 0.72);
        const mouthR = new THREE.Vector3(0.12, 0.58, 0.72);
        this.leftPaw.position.lerpVectors(mouthL, this.restPosLeft, ease);
        this.rightPaw.position.lerpVectors(mouthR, this.restPosRight, ease);
        this.leftPaw.rotation.set(THREE.MathUtils.lerp(-0.45, 0, ease), 0, THREE.MathUtils.lerp(-0.55, 0, ease));
        this.rightPaw.rotation.set(THREE.MathUtils.lerp(-0.45, 0, ease), 0, THREE.MathUtils.lerp(0.55, 0, ease));
        this.setClawExtension(0);

        if (progress >= 1) {
          const cb = this.eatCallbacks?.onComplete;
          this.resetToIdle();
          cb?.();
        }
        break;
      }
    }

    this.updateArms();
    this.applyJointOverrides();
  }

  private updateIdlePhase(clampedDt: number, totalTime: number) {
    const breath = Math.sin(totalTime * 2.5) * 0.012;
    if (this.happyWaveTimer > 0) {
      this.happyWaveTimer = Math.max(0, this.happyWaveTimer - clampedDt);
    }

    const isWaving = this.happyWaveTimer > 0;
    const waveOffset = isWaving ? Math.sin(this.happyWaveTimer * 22) * 0.08 : 0;
    const waveLift = isWaving ? Math.sin((this.happyWaveTimer / 0.85) * Math.PI) * 0.14 : 0;
    const beanPeekPitch = isWaving ? Math.sin((this.happyWaveTimer / 0.85) * Math.PI) * 0.42 : 0;

    // Keep torso/head behind/below Board View sightline in idle, peeking slightly only during happy wave
    if (!this.jointOverrides.has('head') && !this.jointOverrides.has('neck')) {
      const waveHeadLift = isWaving ? Math.sin((this.happyWaveTimer / 0.85) * Math.PI) * 0.18 : 0;
      this.torsoGroup.position.set(0, CAT_REST_TORSO.y + breath * 0.4, CAT_REST_TORSO.z - waveHeadLift * 0.5);
      this.neckGroup.position.set(0, CAT_REST_NECK.y + waveHeadLift, CAT_REST_NECK.z);
      this.leftEar.rotation.z = 0.24 + Math.sin(totalTime * 3.5) * 0.04;
      this.rightEar.rotation.z = -0.24 - Math.sin(totalTime * 3.5 + 1.2) * 0.04;
    }

    if (this.isTracking) {
      const t = 1 - Math.exp(-15 * clampedDt);
      this.rightPaw.position.lerp(this.targetTrackPos, t);
      this.rightPaw.position.y += breath * 0.3 + waveLift * 0.4;

      if (clampedDt > 0.0001) {
        const instVelX = (this.rightPaw.position.x - this.prevTrackPos.x) / clampedDt;
        const instVelZ = (this.rightPaw.position.z - this.prevTrackPos.z) / clampedDt;
        this.trackVelX = THREE.MathUtils.lerp(this.trackVelX, instVelX, t);
        this.trackVelZ = THREE.MathUtils.lerp(this.trackVelZ, instVelZ, t);
      }
      this.prevTrackPos.copy(this.rightPaw.position);

      const dx = this.lastHoverPoint.x - this.rightPaw.position.x;
      const dz = this.lastHoverPoint.z - this.rightPaw.position.z;
      const targetAngleY = Math.atan2(dx, -dz) * 0.65;
      const reachDepth = Math.min(1, Math.abs(this.rightPaw.position.z - this.restPosRight.z) / 0.8);
      const velocityPitch = THREE.MathUtils.clamp(-this.trackVelZ * 0.04, -0.14, 0.14);
      const velocityRoll = THREE.MathUtils.clamp(-this.trackVelX * 0.08, -0.22, 0.22);
      const targetAngleX = THREE.MathUtils.lerp(-0.08, -0.25, reachDepth) + velocityPitch + beanPeekPitch;
      const targetAngleZ = (this.rightPaw.position.x - this.restPosRight.x) * 0.22 + velocityRoll;

      this.rightPaw.rotation.y = THREE.MathUtils.lerp(this.rightPaw.rotation.y, targetAngleY, t);
      this.rightPaw.rotation.x = THREE.MathUtils.lerp(this.rightPaw.rotation.x, targetAngleX, t);
      this.rightPaw.rotation.z = THREE.MathUtils.lerp(this.rightPaw.rotation.z, targetAngleZ, t);

      const targetClawExt = this.isHoveringCell
        ? 0.85
        : Math.min(0.45, Math.abs(this.rightPaw.position.z - this.restPosRight.z) * 0.5);
      this.currentClawExt = THREE.MathUtils.lerp(this.currentClawExt, targetClawExt, t);
      this.setClawExtension(this.currentClawExt);

      const shiftX = (this.rightPaw.position.x - this.restPosRight.x) * 0.05;
      const shiftZ = (this.rightPaw.position.z - this.restPosRight.z) * 0.04;
      this.leftPaw.position.x = this.restPosLeft.x - shiftX + waveOffset;
      this.leftPaw.position.z = this.restPosLeft.z - shiftZ;
      this.leftPaw.position.y = this.restPosLeft.y + breath + waveLift;
      this.leftPaw.rotation.x = -0.05 + beanPeekPitch;
      this.leftPaw.rotation.z = waveOffset * 2.2;
    } else {
      const t = 1 - Math.exp(-9 * clampedDt);
      this.trackVelX = THREE.MathUtils.lerp(this.trackVelX, 0, t);
      this.trackVelZ = THREE.MathUtils.lerp(this.trackVelZ, 0, t);
      this.rightPaw.position.lerp(this.restPosRight, t);
      this.prevTrackPos.copy(this.rightPaw.position);
      this.rightPaw.position.y = this.restPosRight.y + breath + waveLift * 0.5;
      this.rightPaw.rotation.x = THREE.MathUtils.lerp(this.rightPaw.rotation.x, -0.05 + beanPeekPitch, t);
      this.rightPaw.rotation.y = THREE.MathUtils.lerp(this.rightPaw.rotation.y, 0, t);
      this.rightPaw.rotation.z = THREE.MathUtils.lerp(this.rightPaw.rotation.z, waveOffset * 1.8, t);

      this.currentClawExt = THREE.MathUtils.lerp(this.currentClawExt, isWaving ? 0.45 : 0, t);
      this.setClawExtension(this.currentClawExt);

      this.leftPaw.position.lerp(this.restPosLeft, t);
      this.leftPaw.position.x += waveOffset;
      this.leftPaw.position.y = this.restPosLeft.y + breath + waveLift;
      this.leftPaw.rotation.x = -0.05 + beanPeekPitch;
      this.leftPaw.rotation.z = waveOffset * 2.2;
    }

    this.animateToeBeans(this.rightToes, this.rightToeGroups, totalTime, isWaving);
    this.animateToeBeans(this.leftToes, this.leftToeGroups, totalTime + 0.4, isWaving);
  }

  private animateToeBeans(
    toes: THREE.Mesh[],
    toeGroups: THREE.Group[],
    totalTime: number,
    isWaving: boolean
  ) {
    toes.forEach((toe, idx) => {
      const baseY = (toe.userData.baseY as number) ?? 0;
      const tg = toeGroups[idx];
      if (isWaving) {
        const wiggle = Math.sin(totalTime * 22 + idx * 1.1);
        toe.position.y = baseY + Math.max(0, wiggle) * 0.018;
        toe.scale.setScalar(1 + wiggle * 0.14);
        if (tg) tg.rotation.x = wiggle * 0.25;
      } else {
        toe.position.y = baseY;
        toe.scale.setScalar(1);
        if (tg) tg.rotation.x = 0;
      }
    });
  }

  private setClawExtension(t: number) {
    const scale = 0.2 + Math.min(1, Math.max(0, t)) * 0.8;
    this.rightClaws.forEach((c) => {
      c.scale.set(scale, scale, scale);
    });
  }
}
