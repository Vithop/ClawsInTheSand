import * as THREE from 'three';
import { clampDeltaTime } from '../interactionGuards';
import {
  type AnimationPreset,
  type RigJointInfo,
} from './rigTypes';
import {
  applyTaboonRunGait,
  applyTaboonScrubPose,
  applyTaboonWalkGait,
  stepTaboonActionPhase,
  type TaboonAnimRig,
  type TaboonPhaseState,
  updateTaboonIdleMotion,
} from './taboonAnimations';
import {
  buildTaboonFrontLimbSegment,
  buildTaboonHindLeg,
  buildTaboonPawMesh,
} from './taboonLimbBuilder';
import {
  buildTaboonHeadMesh,
  buildTaboonTorsoMesh,
  createTaboonMaterials,
} from './taboonMeshBuilder';
import {
  BACK_LOWER_LEN,
  BACK_UPPER_LEN,
  FRONT_LOWER_LEN,
  FRONT_UPPER_LEN,
  LOCAL_LEFT_HIP,
  LOCAL_LEFT_SHOULDER,
  LOCAL_RIGHT_HIP,
  LOCAL_RIGHT_SHOULDER,
  NECK_REST_POS,
  TORSO_REST_POS,
  buildTaboonRigJoints,
  solveTaboonBackLeg,
  solveTaboonFrontLeg,
} from './taboonRigHelper';

/**
 * Taboon: Full 4-legged spotted tabby cat character with sculpted feline proportions,
 * 2-bone front legs, 3-part digitigrade hind legs (thigh, forward knee, shin, hock, metatarsus),
 * 4-segment ringed tail, expressive head with green-gold eyes, and animation presets.
 */
export class TaboonCharacter {
  public group: THREE.Group;
  public torsoGroup: THREE.Group;
  public neckGroup: THREE.Group;
  public headGroup: THREE.Group;
  public jawGroup: THREE.Group;
  public mouthAnchor: THREE.Object3D;
  public leftEar: THREE.Group;
  public rightEar: THREE.Group;
  public leftEye: THREE.Group;
  public rightEye: THREE.Group;

  public tailBase: THREE.Group;
  public tailMid1: THREE.Group;
  public tailMid2: THREE.Group;
  public tailTip: THREE.Group;

  public frontLeftPaw: THREE.Group;
  public frontRightPaw: THREE.Group;
  public backLeftPaw: THREE.Group;
  public backRightPaw: THREE.Group;

  private frontLeftUpper: THREE.Group;
  private frontLeftElbow: THREE.Group;
  private frontRightUpper: THREE.Group;
  private frontRightElbow: THREE.Group;

  private backLeftUpper: THREE.Group;
  private backLeftKnee: THREE.Group;
  private backLeftHock: THREE.Group;
  private backLeftMetatarsus: THREE.Group;

  private backRightUpper: THREE.Group;
  private backRightKnee: THREE.Group;
  private backRightHock: THREE.Group;
  private backRightMetatarsus: THREE.Group;

  private frontLeftClaws: THREE.Group[] = [];
  private frontRightClaws: THREE.Group[] = [];

  private readonly restFrontLeft = new THREE.Vector3(-0.095, 0, 0.17);
  private readonly restFrontRight = new THREE.Vector3(0.095, 0, 0.17);
  private readonly restBackLeft = new THREE.Vector3(-0.11, 0, -0.18);
  private readonly restBackRight = new THREE.Vector3(0.11, 0, -0.18);

  private animState: TaboonPhaseState = {
    phase: 'idle',
    phaseTimer: 0,
    phaseDuration: 0,
    startPos: new THREE.Vector3(),
    targetPos: new THREE.Vector3(),
  };
  private petTimer = 0;
  public animationSpeed = 1.0;

  private jointOverrides = new Map<string, THREE.Euler>();
  private scrubPhase: number | null = null;
  private gaitTime = 0;
  private lastGaitMode: 'walk' | 'run' = 'walk';
  private rigJoints: RigJointInfo[] = [];
  public readonly animRig: TaboonAnimRig;

  private readonly _poleFrontLeft = new THREE.Vector3(-0.04, 0.0, -1.0);
  private readonly _poleFrontRight = new THREE.Vector3(0.04, 0.0, -1.0);
  private readonly _poleBackLeft = new THREE.Vector3(-0.04, 0.12, 1.0);
  private readonly _poleBackRight = new THREE.Vector3(0.04, 0.12, 1.0);

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'TaboonCat';

    const mats = createTaboonMaterials();

    const builtTorso = buildTaboonTorsoMesh(mats);
    this.torsoGroup = builtTorso.torsoGroup;
    this.torsoGroup.position.copy(TORSO_REST_POS);
    this.tailBase = builtTorso.tailBase;
    this.tailMid1 = builtTorso.tailMid1;
    this.tailMid2 = builtTorso.tailMid2;
    this.tailTip = builtTorso.tailTip;
    this.group.add(this.torsoGroup);

    const builtHead = buildTaboonHeadMesh(mats);
    this.neckGroup = builtHead.neckGroup;
    this.neckGroup.position.copy(NECK_REST_POS);
    this.headGroup = builtHead.headGroup;
    this.leftEar = builtHead.leftEar;
    this.rightEar = builtHead.rightEar;
    this.leftEye = builtHead.leftEye;
    this.rightEye = builtHead.rightEye;
    this.jawGroup = builtHead.jawGroup;
    this.mouthAnchor = builtHead.mouthAnchor;
    this.torsoGroup.add(this.neckGroup);

    this.frontLeftUpper = buildTaboonFrontLimbSegment(
      'FrontLeftUpperArm',
      FRONT_UPPER_LEN,
      0.042,
      0.055,
      mats
    );
    this.frontLeftElbow = new THREE.Group();
    this.frontLeftElbow.name = 'FrontLeftElbow';
    this.frontLeftElbow.position.set(0, FRONT_UPPER_LEN, 0);
    this.frontLeftElbow.add(
      buildTaboonFrontLimbSegment('FrontLeftForearm', FRONT_LOWER_LEN, 0.03, 0.041, mats)
    );
    this.frontLeftUpper.add(this.frontLeftElbow);
    this.group.add(this.frontLeftUpper);

    this.frontRightUpper = buildTaboonFrontLimbSegment(
      'FrontRightUpperArm',
      FRONT_UPPER_LEN,
      0.042,
      0.055,
      mats
    );
    this.frontRightElbow = new THREE.Group();
    this.frontRightElbow.name = 'FrontRightElbow';
    this.frontRightElbow.position.set(0, FRONT_UPPER_LEN, 0);
    this.frontRightElbow.add(
      buildTaboonFrontLimbSegment('FrontRightForearm', FRONT_LOWER_LEN, 0.03, 0.041, mats)
    );
    this.frontRightUpper.add(this.frontRightElbow);
    this.group.add(this.frontRightUpper);

    const backLeft = buildTaboonHindLeg('BackLeft', -1, BACK_UPPER_LEN, BACK_LOWER_LEN, mats);
    this.backLeftUpper = backLeft.upperGroup;
    this.backLeftKnee = backLeft.kneeGroup;
    this.backLeftHock = backLeft.hockGroup;
    this.backLeftMetatarsus = backLeft.metatarsus;
    this.group.add(this.backLeftUpper, this.backLeftHock);

    const backRight = buildTaboonHindLeg('BackRight', 1, BACK_UPPER_LEN, BACK_LOWER_LEN, mats);
    this.backRightUpper = backRight.upperGroup;
    this.backRightKnee = backRight.kneeGroup;
    this.backRightHock = backRight.hockGroup;
    this.backRightMetatarsus = backRight.metatarsus;
    this.group.add(this.backRightUpper, this.backRightHock);

    const flPaw = buildTaboonPawMesh('FrontLeft', mats, true);
    this.frontLeftPaw = flPaw.paw;
    this.frontLeftClaws = flPaw.claws;
    this.frontLeftPaw.position.copy(this.restFrontLeft);

    const frPaw = buildTaboonPawMesh('FrontRight', mats, true);
    this.frontRightPaw = frPaw.paw;
    this.frontRightClaws = frPaw.claws;
    this.frontRightPaw.position.copy(this.restFrontRight);

    const blPaw = buildTaboonPawMesh('BackLeft', mats, false);
    this.backLeftPaw = blPaw.paw;
    this.backLeftPaw.position.copy(this.restBackLeft);

    const brPaw = buildTaboonPawMesh('BackRight', mats, false);
    this.backRightPaw = brPaw.paw;
    this.backRightPaw.position.copy(this.restBackRight);

    this.group.add(this.frontLeftPaw, this.frontRightPaw, this.backLeftPaw, this.backRightPaw);

    this.animRig = {
      torsoGroup: this.torsoGroup,
      neckGroup: this.neckGroup,
      headGroup: this.headGroup,
      jawGroup: this.jawGroup,
      leftEar: this.leftEar,
      rightEar: this.rightEar,
      leftEye: this.leftEye,
      rightEye: this.rightEye,
      tailBase: this.tailBase,
      tailMid1: this.tailMid1,
      tailMid2: this.tailMid2,
      tailTip: this.tailTip,
      frontLeftPaw: this.frontLeftPaw,
      frontRightPaw: this.frontRightPaw,
      backLeftPaw: this.backLeftPaw,
      backRightPaw: this.backRightPaw,
      restFrontLeft: this.restFrontLeft,
      restFrontRight: this.restFrontRight,
      restBackLeft: this.restBackLeft,
      restBackRight: this.restBackRight,
      torsoRestPos: TORSO_REST_POS,
      setClawExtension: (t) => this.setClawExtension(t),
    };

    this.registerRigJoints();
    this.resetToIdle();
    this.enableShadows();
  }

  private enableShadows() {
    this.group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }

  private registerRigJoints() {
    this.rigJoints = buildTaboonRigJoints({
      torsoGroup: this.torsoGroup,
      neckGroup: this.neckGroup,
      headGroup: this.headGroup,
      jawGroup: this.jawGroup,
      leftEar: this.leftEar,
      rightEar: this.rightEar,
      tailBase: this.tailBase,
      tailMid1: this.tailMid1,
      tailMid2: this.tailMid2,
      tailTip: this.tailTip,
      frontLeftPaw: this.frontLeftPaw,
      frontRightPaw: this.frontRightPaw,
      backLeftPaw: this.backLeftPaw,
      backRightPaw: this.backRightPaw,
    });
  }

  public getJointOverrides(): Map<string, THREE.Euler> {
    return this.jointOverrides;
  }

  public syncRig(): void {
    this.updateLegs();
    this.applyJointOverrides();
  }

  public getRigJoints(): RigJointInfo[] {
    return this.rigJoints;
  }

  public setJointOverride(name: string, euler: THREE.Euler): void {
    this.jointOverrides.set(name, euler.clone());
    const joint = this.rigJoints.find((j) => j.name === name);
    if (joint) {
      joint.group.rotation.copy(euler);
      this.updateLegs();
    }
  }

  public clearJointOverrides(): void {
    this.jointOverrides.clear();
    this.resetToIdle();
  }

  public setAnimationSpeed(speed: number): void {
    this.animationSpeed = THREE.MathUtils.clamp(speed, 0.1, 4.0);
  }

  public getAnimationSpeed(): number {
    return this.animationSpeed;
  }

  public triggerPetReaction(): void {
    this.petTimer = 1.65;
  }

  public triggerPreset(preset: AnimationPreset): void {
    this.resetToIdle();
    switch (preset) {
      case 'idle':
        break;
      case 'walk':
        this.animState.phase = 'walk';
        this.lastGaitMode = 'walk';
        this.gaitTime = 0;
        break;
      case 'run':
        this.animState.phase = 'run';
        this.lastGaitMode = 'run';
        this.gaitTime = 0;
        break;
      case 'scratch':
        this.animState.phase = 'scratch_lift';
        this.animState.phaseTimer = 0;
        this.animState.phaseDuration = 0.28;
        this.animState.startPos.copy(this.frontRightPaw.position);
        this.animState.targetPos.set(0.08, 0.24, 0.34);
        break;
      case 'wave':
        this.animState.phase = 'wave_pose';
        this.animState.phaseTimer = 0;
        this.animState.phaseDuration = 1.6;
        break;
      case 'eat':
        this.animState.phase = 'eat_reach';
        this.animState.phaseTimer = 0;
        this.animState.phaseDuration = 0.4;
        break;
    }
  }

  public setScrubPhase(phase: number | null): void {
    if (phase === null) {
      this.scrubPhase = null;
      return;
    }
    this.scrubPhase = THREE.MathUtils.clamp(phase, 0, 1);
    const gaitMode = this.animState.phase === 'run' ? 'run' : this.lastGaitMode;
    applyTaboonScrubPose(this.animRig, this.scrubPhase, gaitMode);
    this.updateLegs();
    this.applyJointOverrides();
  }

  public resetToIdle(): void {
    this.animState.phase = 'idle';
    this.animState.phaseTimer = 0;
    this.petTimer = 0;
    this.torsoGroup.position.copy(TORSO_REST_POS);
    this.torsoGroup.rotation.set(0, 0, 0);
    this.neckGroup.position.copy(NECK_REST_POS);
    this.neckGroup.rotation.set(0.1, 0, 0);
    this.headGroup.rotation.set(-0.05, 0, 0);
    this.jawGroup.rotation.set(0, 0, 0);
    this.leftEar.rotation.set(0.12, -0.16, 0.35);
    this.rightEar.rotation.set(0.12, 0.16, -0.35);
    this.leftEye.scale.set(1, 1, 1);
    this.rightEye.scale.set(1, 1, 1);
    this.tailBase.rotation.set(-0.85, 0, 0);
    this.tailMid1.rotation.set(0.42, 0, 0);
    this.tailMid2.rotation.set(0.35, 0, 0);
    this.tailTip.rotation.set(0.22, 0, 0);

    this.frontLeftPaw.position.copy(this.restFrontLeft);
    this.frontRightPaw.position.copy(this.restFrontRight);
    this.backLeftPaw.position.copy(this.restBackLeft);
    this.backRightPaw.position.copy(this.restBackRight);
    this.frontLeftPaw.rotation.set(0, 0, 0);
    this.frontRightPaw.rotation.set(0, 0, 0);
    this.backLeftPaw.rotation.set(0, 0, 0);
    this.backRightPaw.rotation.set(0, 0, 0);

    this.setClawExtension(0);
    this.updateLegs();
  }

  public update(dt: number, totalTime: number): void {
    if (this.scrubPhase !== null) {
      this.updateLegs();
      this.applyJointOverrides();
      return;
    }

    const clampedDt = clampDeltaTime(dt, 0.05);
    if (this.petTimer > 0) {
      this.petTimer = Math.max(0, this.petTimer - clampedDt);
    }

    if (this.animState.phase === 'walk') {
      this.gaitTime += clampedDt * this.animationSpeed * 1.35;
      applyTaboonWalkGait(this.animRig, this.gaitTime, this.jointOverrides);
      this.updateLegs();
      this.applyJointOverrides();
      return;
    }

    if (this.animState.phase === 'run') {
      this.gaitTime += clampedDt * this.animationSpeed * 2.4;
      applyTaboonRunGait(this.animRig, this.gaitTime, this.jointOverrides);
      this.updateLegs();
      this.applyJointOverrides();
      return;
    }

    const petBoost = this.petTimer > 0 ? 1.5 : 1.0;
    const tTail = totalTime * 2.1 * petBoost;
    this.tailBase.rotation.set(-0.85 + (this.petTimer > 0 ? -0.25 : 0), Math.sin(tTail) * 0.24, 0);
    this.tailMid1.rotation.set(0.42, Math.sin(tTail - 0.6) * 0.28, 0);
    this.tailMid2.rotation.set(0.35, Math.sin(tTail - 1.2) * 0.3, 0);
    this.tailTip.rotation.set(0.22, Math.sin(tTail - 1.8) * 0.32, 0);

    if (this.animState.phase === 'idle') {
      updateTaboonIdleMotion(this.animRig, totalTime, this.petTimer, this.jointOverrides);
      this.updateLegs();
      this.applyJointOverrides();
      return;
    }

    this.animState.phaseTimer += clampedDt * this.animationSpeed;
    const done = stepTaboonActionPhase(this.animRig, this.animState);
    if (done) {
      this.resetToIdle();
      return;
    }

    this.updateLegs();
    this.applyJointOverrides();
  }

  public setClawExtension(t: number): void {
    const scale = 0.15 + THREE.MathUtils.clamp(t, 0, 1) * 0.85;
    for (const c of this.frontRightClaws) c.scale.setScalar(scale);
    for (const c of this.frontLeftClaws) c.scale.setScalar(scale * 0.65);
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

  private updateLegs() {
    this.torsoGroup.updateMatrix();
    solveTaboonFrontLeg(
      this.torsoGroup.matrix,
      LOCAL_LEFT_SHOULDER,
      this.frontLeftPaw,
      this._poleFrontLeft,
      this.frontLeftUpper,
      this.frontLeftElbow
    );
    solveTaboonFrontLeg(
      this.torsoGroup.matrix,
      LOCAL_RIGHT_SHOULDER,
      this.frontRightPaw,
      this._poleFrontRight,
      this.frontRightUpper,
      this.frontRightElbow
    );
    solveTaboonBackLeg(
      this.torsoGroup.matrix,
      LOCAL_LEFT_HIP,
      this.backLeftPaw,
      this._poleBackLeft,
      this.backLeftUpper,
      this.backLeftKnee,
      this.backLeftHock,
      this.backLeftMetatarsus
    );
    solveTaboonBackLeg(
      this.torsoGroup.matrix,
      LOCAL_RIGHT_HIP,
      this.backRightPaw,
      this._poleBackRight,
      this.backRightUpper,
      this.backRightKnee,
      this.backRightHock,
      this.backRightMetatarsus
    );
  }
}
