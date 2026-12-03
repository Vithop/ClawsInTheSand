import * as THREE from 'three';
import { soundManager } from '../../../audio/soundEffects';
import { clampDeltaTime } from '../../../game/interactionGuards';
import {
  applyRigJointOverrides,
  setRigJointOverride,
  type AnimationPreset,
  type EatAnimCallback,
  type RigJointInfo,
} from '../../shared/rigTypes';
import { buildTaboonFrontLimbSegment, buildTaboonPawMesh } from './taboonLimbBuilder';
import { buildTaboonTorsoMesh, createTaboonMaterials } from './taboonMeshBuilder';
import {
  type DrawAnimCallback,
  FOREARM_LEN,
  REST_PAW_LEFT,
  REST_PAW_RIGHT,
  type TaboonFpRig,
  type TaboonFpState,
  UPPER_ARM_LEN,
  stepTaboonFpAction,
  updateTaboonFpArms,
  updateTaboonFpIdle,
} from './taboonPlayerActions';

export type { DrawAnimCallback } from './taboonPlayerActions';

const TORSO_REST_POS = new THREE.Vector3(0, 0.1, 1.06);
const PAW_VISUAL_SCALE = 1.82;

/**
 * First-person POV player controller for Taboon the spotted tabby cat:
 * frames Taboon's spotted forearms & cream-socked clawed paws in the lower foreground,
 * tracks cursor hovering across the sand board, scratches X marks, and lifts souvenirs to eat.
 */
export class TaboonPlayerController {
  public readonly group: THREE.Group;
  public readonly torsoGroup: THREE.Group;
  public readonly leftPaw: THREE.Group;
  public readonly rightPaw: THREE.Group;
  public readonly holdAnchor: THREE.Object3D;
  public animationSpeed = 1.0;

  private readonly rig: TaboonFpRig;
  private readonly rightClaws: THREE.Group[];
  private readonly leftClaws: THREE.Group[];
  private readonly jointOverrides = new Map<string, THREE.Euler>();
  private readonly rigJoints: RigJointInfo[];
  private scrubPhase: number | null = null;

  private readonly state: TaboonFpState = {
    phase: 'idle',
    phaseTimer: 0,
    phaseDuration: 0,
    startPos: new THREE.Vector3(),
    targetPos: new THREE.Vector3(),
    cellWorldPos: new THREE.Vector3(),
    targetTrackPos: new THREE.Vector3(),
    lastHoverPoint: new THREE.Vector3(),
    prevTrackPos: REST_PAW_RIGHT.clone(),
    isTracking: false,
    isHoveringCell: false,
    currentClawExt: 0,
    happyWaveTimer: 0,
    trackVelX: 0,
    trackVelZ: 0,
    drawCallbacks: null,
    eatCallbacks: null,
    eatTargetPos: new THREE.Vector3(0, 0.15, -0.2),
    eatPickupFired: false,
    eatBiteIndex: 0,
  };

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'TaboonFirstPerson';

    const mats = createTaboonMaterials();

    // Tucked spotted torso & 4-segment ringed tail behind/below camera sightline
    const builtTorso = buildTaboonTorsoMesh(mats);
    this.torsoGroup = builtTorso.torsoGroup;
    this.torsoGroup.position.copy(TORSO_REST_POS);
    this.torsoGroup.rotation.y = Math.PI;
    this.torsoGroup.scale.setScalar(1.42);
    this.group.add(this.torsoGroup);

    // Stretchy 2-bone spotted tabby forearms in first-person foreground
    const leftUpperArm = buildTaboonFrontLimbSegment(
      'FpLeftUpper',
      UPPER_ARM_LEN,
      0.078,
      0.095,
      mats
    );
    const leftElbow = new THREE.Group();
    leftElbow.position.set(0, UPPER_ARM_LEN, 0);
    const leftForearm = buildTaboonFrontLimbSegment(
      'FpLeftForearm',
      FOREARM_LEN,
      0.066,
      0.078,
      mats
    );
    leftElbow.add(leftForearm);
    leftUpperArm.add(leftElbow);
    this.group.add(leftUpperArm);

    const rightUpperArm = buildTaboonFrontLimbSegment(
      'FpRightUpper',
      UPPER_ARM_LEN,
      0.078,
      0.095,
      mats
    );
    const rightElbow = new THREE.Group();
    rightElbow.position.set(0, UPPER_ARM_LEN, 0);
    const rightForearm = buildTaboonFrontLimbSegment(
      'FpRightForearm',
      FOREARM_LEN,
      0.066,
      0.078,
      mats
    );
    rightElbow.add(rightForearm);
    rightUpperArm.add(rightElbow);
    this.group.add(rightUpperArm);

    // Cream-socked paws rotated PI around Y inside wrapper pivots so world pitch/yaw stay unflipped
    const leftBuilt = buildTaboonPawMesh('FpLeft', mats, true);
    leftBuilt.paw.rotation.y = Math.PI;
    leftBuilt.paw.scale.setScalar(PAW_VISUAL_SCALE);
    this.leftClaws = leftBuilt.claws;
    this.leftPaw = new THREE.Group();
    this.leftPaw.name = 'TaboonFpLeftPaw';
    this.leftPaw.position.copy(REST_PAW_LEFT);
    this.leftPaw.add(leftBuilt.paw);
    this.createPawHitProxy(this.leftPaw);
    this.group.add(this.leftPaw);

    const rightBuilt = buildTaboonPawMesh('FpRight', mats, true);
    rightBuilt.paw.rotation.y = Math.PI;
    rightBuilt.paw.scale.setScalar(PAW_VISUAL_SCALE);
    this.rightClaws = rightBuilt.claws;
    this.rightPaw = new THREE.Group();
    this.rightPaw.name = 'TaboonFpRightPaw';
    this.rightPaw.position.copy(REST_PAW_RIGHT);
    this.rightPaw.add(rightBuilt.paw);
    this.createPawHitProxy(this.rightPaw);
    this.group.add(this.rightPaw);

    this.holdAnchor = new THREE.Object3D();
    this.holdAnchor.name = 'taboonHoldAnchor';
    this.holdAnchor.position.set(-0.21, 0.11, -0.14);
    this.holdAnchor.rotation.set(0.18, 0.35, 0);
    this.rightPaw.add(this.holdAnchor);

    this.rig = {
      leftPaw: this.leftPaw,
      rightPaw: this.rightPaw,
      leftUpperArm,
      leftElbow,
      leftForearm,
      rightUpperArm,
      rightElbow,
      rightForearm,
      leftToes: leftBuilt.toes,
      rightToes: rightBuilt.toes,
      torsoGroup: this.torsoGroup,
      tailBase: builtTorso.tailBase,
      tailMid1: builtTorso.tailMid1,
      tailMid2: builtTorso.tailMid2,
      tailTip: builtTorso.tailTip,
      setClawExtension: (t) => this.setClawExtension(t),
    };

    this.rigJoints = [
      {
        name: 'torso',
        label: 'Torso',
        group: this.torsoGroup,
        defaultRotation: [0, Math.PI, 0],
        min: [-0.6, 2.4, -0.4],
        max: [0.6, 3.8, 0.4],
      },
      {
        name: 'tailBase',
        label: 'Tail Base',
        group: builtTorso.tailBase,
        defaultRotation: [-0.85, 0, 0],
        min: [-1.4, -0.9, -0.9],
        max: [0.6, 0.9, 0.9],
      },
      {
        name: 'rightPaw',
        label: 'Right Paw',
        group: this.rightPaw,
        defaultRotation: [-0.05, 0, 0],
        min: [-1, -1, -1],
        max: [1, 1, 1],
      },
      {
        name: 'leftPaw',
        label: 'Left Paw',
        group: this.leftPaw,
        defaultRotation: [-0.05, 0, 0],
        min: [-1, -1, -1],
        max: [1, 1, 1],
      },
    ];

    this.enableShadows();
    this.setClawExtension(0);
    updateTaboonFpArms(this.rig);
  }

  private createPawHitProxy(paw: THREE.Group): void {
    const hitGeo = new THREE.SphereGeometry(0.32, 12, 10);
    hitGeo.scale(1.25, 0.85, 1.4);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitProxy = new THREE.Mesh(hitGeo, hitMat);
    hitProxy.name = 'taboonPawHitProxy';
    hitProxy.userData.isHitProxy = true;
    hitProxy.position.set(0, 0.07, -0.04);
    hitProxy.castShadow = false;
    hitProxy.receiveShadow = false;
    paw.add(hitProxy);
  }

  private enableShadows(): void {
    this.group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh && !child.userData.isHitProxy) {
        child.castShadow = true;
      }
    });
  }

  private setClawExtension(t: number): void {
    const scale = 0.2 + THREE.MathUtils.clamp(t, 0, 1) * 0.8;
    for (const c of this.rightClaws) c.scale.setScalar(scale);
    for (const c of this.leftClaws) c.scale.setScalar(scale * 0.45);
  }

  public getMouthAnchor(): THREE.Object3D {
    return this.holdAnchor;
  }

  public getPetParticlePos(): THREE.Vector3 {
    return new THREE.Vector3(0.26, 0.18, 0.34);
  }

  public isEating(): boolean {
    return this.state.phase.startsWith('eating_') || this.state.phase.startsWith('kitten_');
  }

  public setAnimationSpeed(speed: number): void {
    this.animationSpeed = THREE.MathUtils.clamp(speed, 0.1, 4.0);
  }

  public getAnimationSpeed(): number {
    return this.animationSpeed;
  }

  public fastForward(multiplier: number): void {
    this.setAnimationSpeed(multiplier);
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
    const p = this.scrubPhase;
    const wave = Math.sin(p * Math.PI);
    this.rightPaw.position.lerpVectors(REST_PAW_RIGHT, new THREE.Vector3(0.15, 0.25, -0.15), wave);
    this.rightPaw.rotation.set(-wave * 0.3, 0, Math.sin(p * Math.PI * 2) * 0.15);
    this.setClawExtension(wave);
    updateTaboonFpArms(this.rig);
  }

  public triggerPreset(preset: AnimationPreset): void {
    this.resetToIdle();
    if (preset === 'wave') this.triggerHappyWave();
    else if (preset === 'scratch') this.startDrawAnimation(4, new THREE.Vector3(0, 0.02, -0.2), {});
    else if (preset === 'eat') this.startEatAnimation();
  }

  public setMouseTrackPoint(pointOnSand: THREE.Vector3 | null, isHoveringCell = false): void {
    if (!pointOnSand) {
      this.state.isTracking = false;
      this.state.isHoveringCell = false;
      return;
    }
    this.state.isTracking = true;
    this.state.isHoveringCell = isHoveringCell;
    this.state.lastHoverPoint.copy(pointOnSand);

    const clampedX = Math.max(-0.64, Math.min(0.64, pointOnSand.x));
    const clampedZ = Math.max(-0.82, Math.min(0.48, pointOnSand.z));
    this.state.targetTrackPos.set(
      THREE.MathUtils.lerp(REST_PAW_RIGHT.x, clampedX + 0.08, 0.65),
      isHoveringCell ? 0.18 : 0.12,
      THREE.MathUtils.lerp(REST_PAW_RIGHT.z, clampedZ + 0.12, 0.58)
    );
  }

  public triggerHappyWave(): void {
    this.state.happyWaveTimer = 0.85;
  }

  public resetToIdle(): void {
    const s = this.state;
    s.phase = 'idle';
    s.phaseTimer = 0;
    s.happyWaveTimer = 0;
    s.drawCallbacks = null;
    s.eatCallbacks = null;
    this.torsoGroup.position.copy(TORSO_REST_POS);
    this.rightPaw.position.copy(REST_PAW_RIGHT);
    this.leftPaw.position.copy(REST_PAW_LEFT);
    this.rightPaw.rotation.set(-0.05, 0, 0);
    this.leftPaw.rotation.set(-0.05, 0, 0);
    s.prevTrackPos.copy(REST_PAW_RIGHT);
    this.setClawExtension(0);
    updateTaboonFpArms(this.rig);
  }

  public completeCurrentAnimation(): void {
    const s = this.state;
    if (s.phase === 'idle') return;
    if (s.drawCallbacks) {
      if (s.phase === 'lifting' || s.phase === 'reaching' || s.phase === 'stroke1') {
        s.drawCallbacks.onStroke1Progress?.(1);
        s.drawCallbacks.onStroke2Progress?.(1);
      } else if (s.phase === 'reposition' || s.phase === 'stroke2') {
        s.drawCallbacks.onStroke2Progress?.(1);
      } else if (s.phase === 'win_reach' || s.phase === 'win_draw') {
        s.drawCallbacks.onStroke1Progress?.(1);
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
    const s = this.state;
    s.cellWorldPos.copy(cellWorldPos);
    s.drawCallbacks = callbacks;
    s.happyWaveTimer = 0;

    s.phase = 'lifting';
    s.phaseTimer = 0;
    s.phaseDuration = 0.22;
    s.startPos.copy(this.rightPaw.position);
    s.targetPos.set(s.startPos.x, s.startPos.y + 0.35, s.startPos.z - 0.15);
    soundManager.playPawScrape(true);
  }

  public startWinLineAnimation(
    startWorldPos: THREE.Vector3,
    endWorldPos: THREE.Vector3,
    callbacks: {
      onProgress?: (progress: number) => void;
      onParticleEmit?: (pos: THREE.Vector3, dir: THREE.Vector3) => void;
      onComplete?: () => void;
    }
  ): void {
    if (this.state.phase !== 'idle') {
      this.completeCurrentAnimation();
    }
    const s = this.state;
    s.cellWorldPos.copy(startWorldPos);
    s.eatTargetPos.copy(endWorldPos);
    s.drawCallbacks = {
      onStroke1Progress: callbacks.onProgress,
      onParticleEmit: callbacks.onParticleEmit,
      onComplete: callbacks.onComplete,
    };
    s.happyWaveTimer = 0;

    s.phase = 'win_reach';
    s.phaseTimer = 0;
    s.phaseDuration = 0.34;
    s.startPos.copy(this.rightPaw.position);
    s.targetPos.set(startWorldPos.x, 0.045, startWorldPos.z + 0.09);
  }

  public startEatAnimation(
    callbacks?: EatAnimCallback,
    targetWorldPos?: THREE.Vector3,
    mode: 'eat' | 'kitten' = 'eat'
  ): void {
    if (this.state.phase !== 'idle') {
      this.completeCurrentAnimation();
    }
    const s = this.state;
    s.eatCallbacks = callbacks ?? null;
    s.eatTargetPos.copy(targetWorldPos ?? new THREE.Vector3(0, 0.15, -0.2));
    s.eatPickupFired = false;
    s.eatBiteIndex = 0;
    s.happyWaveTimer = 0;

    s.phase = mode === 'kitten' ? 'kitten_reach' : 'eating_reach';
    s.phaseTimer = 0;
    s.phaseDuration = mode === 'kitten' ? 0.36 : 0.35;
  }

  public update(dt: number, totalTime: number): void {
    if (this.scrubPhase !== null) {
      this.applyJointOverrides();
      return;
    }

    const clampedDt = clampDeltaTime(dt, 0.05);

    this.rig.tailBase.rotation.set(-0.85, Math.sin(totalTime * 2.2) * 0.24, 0);
    this.rig.tailMid1.rotation.set(0.42, Math.sin(totalTime * 2.2 - 0.6) * 0.28, 0);
    this.rig.tailMid2.rotation.set(0.35, Math.sin(totalTime * 2.2 - 1.2) * 0.3, 0);
    this.rig.tailTip.rotation.set(0.22, Math.sin(totalTime * 2.2 - 1.8) * 0.32, 0);

    if (this.state.phase === 'idle') {
      updateTaboonFpIdle(this.rig, this.state, clampedDt, totalTime);
      updateTaboonFpArms(this.rig);
      this.applyJointOverrides();
      return;
    }

    this.state.phaseTimer += clampedDt * this.animationSpeed;
    const { done, resetAfterEat } = stepTaboonFpAction(this.rig, this.state);
    if (done) {
      if (resetAfterEat) {
        const cb = this.state.eatCallbacks?.onComplete;
        this.resetToIdle();
        cb?.();
      } else {
        const cb = this.state.drawCallbacks?.onComplete;
        this.state.drawCallbacks = null;
        cb?.();
      }
      return;
    }

    updateTaboonFpArms(this.rig);
    this.applyJointOverrides();
  }

  private applyJointOverrides(): void {
    applyRigJointOverrides(this.rigJoints, this.jointOverrides);
  }
}
