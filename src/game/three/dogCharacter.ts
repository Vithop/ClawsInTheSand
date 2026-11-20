import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { clampDeltaTime } from '../interactionGuards';
import {
  type AnimationPreset,
  type EatAnimCallback,
  type RigJointInfo,
  solveTwoBoneIK,
} from './rigTypes';

export interface DogAnimCallback {
  onProgress?: (p: number) => void;
  onComplete?: () => void;
  onParticleEmit?: (pos: THREE.Vector3, dir: THREE.Vector3) => void;
}

const UPPER_LEG_LEN = 0.22;
const LOWER_LEG_LEN = 0.22;
const DOG_REST_POS = new THREE.Vector3(0, 0, -1.68);
const DOG_REST_HEAD = new THREE.Vector3(0, 0.74, 0.12);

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
  private actionTimer: number = 0;
  private actionDuration: number = 0;
  private actionPhase:
    | 'idle'
    | 'lifting'
    | 'scratching'
    | 'returning'
    | 'eating_reach'
    | 'eating_pickup'
    | 'eating_chew'
    | 'eating_return' = 'idle';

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
  public animationSpeed: number = 1.0;
  private hasBoardThreat: boolean = false;
  private cursorLookTarget: THREE.Vector3 | null = null;
  private sandHollowMesh: THREE.Mesh;

  // Inspector override & scrub state
  private jointOverrides = new Map<string, THREE.Euler>();
  private scrubPhase: number | null = null;
  private rigJoints: RigJointInfo[] = [];

  private readonly _wristTarget = new THREE.Vector3();
  private readonly _poleLeft = new THREE.Vector3(-0.25, 0.35, -0.6);
  private readonly _poleRight = new THREE.Vector3(0.25, 0.35, -0.6);
  private readonly _worldTmp = new THREE.Vector3();

  constructor() {
    this.group = new THREE.Group();
    this.group.position.copy(DOG_REST_POS);

    this.torsoGroup = new THREE.Group();
    this.group.add(this.torsoGroup);

    const furMat = new THREE.MeshStandardMaterial({
      color: 0xc27a38,
      roughness: 0.82,
      metalness: 0.05,
    });
    const creamFurMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.85 });
    const blackMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.3,
      metalness: 0.1,
    });

    // 1. Torso, Chest & Sitting Haunches
    const bodyGeo = new THREE.SphereGeometry(0.34, 16, 16);
    bodyGeo.scale(0.88, 1.05, 0.96);
    const body = new THREE.Mesh(bodyGeo, furMat);
    body.position.set(0, 0.36, 0);
    this.torsoGroup.add(body);

    const chestGeo = new THREE.SphereGeometry(0.21, 12, 12);
    chestGeo.scale(0.75, 0.95, 0.45);
    const chest = new THREE.Mesh(chestGeo, creamFurMat);
    chest.position.set(0, 0.36, 0.24);
    this.torsoGroup.add(chest);

    this.buildSittingHaunches(furMat, blackMat);

    // 2. Snug Cyan Collar, Kerchief Bandana & Gold Tag
    const bandanaMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.65 });
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.026, 10, 24), bandanaMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.56, 0.07);
    this.torsoGroup.add(collar);

    const kerchief = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.16, 3), bandanaMat);
    kerchief.position.set(0, 0.48, 0.24);
    kerchief.rotation.set(Math.PI + 0.25, Math.PI, 0);
    this.torsoGroup.add(kerchief);

    const tagMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.35,
      metalness: 0.4,
    });
    const collarTag = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 10), tagMat);
    collarTag.position.set(0, 0.53, 0.26);
    this.torsoGroup.add(collarTag);

    // 3. Neck & Head Group with Top-Pivoted Floppy Ears, Articulated Jaw & Mouth Anchor
    this.neckGroup = new THREE.Group();
    this.neckGroup.position.copy(DOG_REST_HEAD);
    this.torsoGroup.add(this.neckGroup);

    this.headGroup = new THREE.Group();
    this.neckGroup.add(this.headGroup);

    const { leftEar, rightEar, tongue, jawGroup, mouthAnchor } = this.buildHeadMeshes(
      furMat,
      creamFurMat,
      blackMat
    );
    this.leftEar = leftEar;
    this.rightEar = rightEar;
    this.tongue = tongue;
    this.jawGroup = jawGroup;
    this.mouthAnchor = mouthAnchor;

    // 4. 3-Segment Articulated Wagging Tail
    this.tailBase = new THREE.Group();
    this.tailBase.position.set(0, 0.18, -0.26);
    this.tailBase.rotation.x = -Math.PI / 3;
    this.torsoGroup.add(this.tailBase);

    const tail1Geo = new THREE.CylinderGeometry(0.048, 0.065, 0.16, 8);
    tail1Geo.translate(0, 0.08, 0);
    this.tailMesh = new THREE.Mesh(tail1Geo, furMat);
    this.tailBase.add(this.tailMesh);

    this.tailMid = new THREE.Group();
    this.tailMid.position.set(0, 0.15, 0);
    this.tailBase.add(this.tailMid);
    const tail2Geo = new THREE.CylinderGeometry(0.04, 0.048, 0.14, 8);
    tail2Geo.translate(0, 0.07, 0);
    this.tailMid.add(new THREE.Mesh(tail2Geo, furMat));

    this.tailTip = new THREE.Group();
    this.tailTip.position.set(0, 0.13, 0);
    this.tailMid.add(this.tailTip);
    const tail3Geo = new THREE.CylinderGeometry(0.025, 0.04, 0.12, 8);
    tail3Geo.translate(0, 0.06, 0);
    this.tailTip.add(new THREE.Mesh(tail3Geo, creamFurMat));

    // 5. Shoulders & Hierarchical 2-Bone Front Legs + Paws
    const shoulderGeo = new THREE.SphereGeometry(0.088, 12, 12);
    [this.leftShoulder, this.rightShoulder].forEach((pos) => {
      const shoulder = new THREE.Mesh(shoulderGeo, furMat);
      shoulder.position.copy(pos);
      this.torsoGroup.add(shoulder);
    });

    const upperLegGeo = new THREE.CylinderGeometry(0.068, 0.078, UPPER_LEG_LEN, 12);
    upperLegGeo.translate(0, UPPER_LEG_LEN * 0.5, 0);
    const lowerLegGeo = new THREE.CylinderGeometry(0.056, 0.068, LOWER_LEG_LEN, 12);
    lowerLegGeo.translate(0, LOWER_LEG_LEN * 0.5, 0);
    const elbowCapGeo = new THREE.SphereGeometry(0.066, 10, 10);

    this.leftUpperLeg = new THREE.Group();
    this.leftLeg = new THREE.Mesh(upperLegGeo, furMat);
    this.leftUpperLeg.add(this.leftLeg);
    this.leftElbow = new THREE.Group();
    this.leftElbow.position.set(0, UPPER_LEG_LEN, 0);
    this.leftElbow.add(new THREE.Mesh(elbowCapGeo, furMat));
    this.leftLowerLeg = new THREE.Group();
    this.leftLowerLeg.add(new THREE.Mesh(lowerLegGeo, furMat));
    this.leftElbow.add(this.leftLowerLeg);
    this.leftUpperLeg.add(this.leftElbow);
    this.torsoGroup.add(this.leftUpperLeg);

    this.rightUpperLeg = new THREE.Group();
    this.rightLeg = new THREE.Mesh(upperLegGeo, furMat);
    this.rightUpperLeg.add(this.rightLeg);
    this.rightElbow = new THREE.Group();
    this.rightElbow.position.set(0, UPPER_LEG_LEN, 0);
    this.rightElbow.add(new THREE.Mesh(elbowCapGeo, furMat));
    this.rightLowerLeg = new THREE.Group();
    this.rightLowerLeg.add(new THREE.Mesh(lowerLegGeo, furMat));
    this.rightElbow.add(this.rightLowerLeg);
    this.rightUpperLeg.add(this.rightElbow);
    this.torsoGroup.add(this.rightUpperLeg);

    this.leftPaw = this.buildDogPaw(furMat, blackMat);
    this.leftPaw.position.copy(this.restPawLeft);
    this.torsoGroup.add(this.leftPaw);

    this.rightPaw = this.buildDogPaw(furMat, blackMat);
    this.rightPaw.position.copy(this.restPawRight);
    this.torsoGroup.add(this.rightPaw);

    this.updateLegs();

    // Soft sand shadow beneath Buster
    this.sandHollowMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 16),
      new THREE.MeshStandardMaterial({
        color: 0xc89e58,
        roughness: 0.95,
        transparent: true,
        opacity: 0.45,
      })
    );
    this.sandHollowMesh.rotation.x = -Math.PI / 2;
    this.sandHollowMesh.position.set(0, 0.005, 0.06);
    this.sandHollowMesh.castShadow = false;
    this.sandHollowMesh.receiveShadow = false;
    this.group.add(this.sandHollowMesh);

    this.registerRigJoints();
    this.enableShadowCasting();
  }

  private registerRigJoints() {
    this.rigJoints = [
      {
        name: 'torso',
        label: 'Torso',
        group: this.torsoGroup,
        defaultRotation: [0, 0, 0],
        min: [-0.6, -0.8, -0.5],
        max: [0.6, 0.8, 0.5],
      },
      {
        name: 'neck',
        label: 'Neck',
        group: this.neckGroup,
        defaultRotation: [0, 0, 0],
        min: [-0.6, -0.8, -0.5],
        max: [0.8, 0.8, 0.5],
      },
      {
        name: 'head',
        label: 'Head',
        group: this.headGroup,
        defaultRotation: [0, 0, 0],
        min: [-0.6, -0.9, -0.5],
        max: [0.9, 0.9, 0.5],
      },
      {
        name: 'jaw',
        label: 'Jaw',
        group: this.jawGroup,
        defaultRotation: [0, 0, 0],
        min: [-0.1, -0.1, -0.1],
        max: [0.7, 0.1, 0.1],
      },
      {
        name: 'leftEar',
        label: 'Left Ear',
        group: this.leftEar,
        defaultRotation: [0.1, 0, -0.24],
        min: [-0.5, -0.4, -0.9],
        max: [0.5, 0.4, 0.3],
      },
      {
        name: 'rightEar',
        label: 'Right Ear',
        group: this.rightEar,
        defaultRotation: [0.1, 0, 0.24],
        min: [-0.5, -0.4, -0.3],
        max: [0.5, 0.4, 0.9],
      },
      {
        name: 'tailBase',
        label: 'Tail Base',
        group: this.tailBase,
        defaultRotation: [-Math.PI / 3, 0, 0],
        min: [-1.5, -0.8, -1.0],
        max: [0.4, 0.8, 1.0],
      },
      {
        name: 'tailMid',
        label: 'Tail Mid',
        group: this.tailMid,
        defaultRotation: [0, 0, 0],
        min: [-0.8, -0.8, -1.0],
        max: [0.8, 0.8, 1.0],
      },
      {
        name: 'tailTip',
        label: 'Tail Tip',
        group: this.tailTip,
        defaultRotation: [0, 0, 0],
        min: [-0.8, -0.8, -1.0],
        max: [0.8, 0.8, 1.0],
      },
      {
        name: 'rightPaw',
        label: 'Right Paw',
        group: this.rightPaw,
        defaultRotation: [0, 0, 0],
        min: [-1.0, -1.0, -1.0],
        max: [1.0, 1.0, 1.0],
      },
      {
        name: 'leftPaw',
        label: 'Left Paw',
        group: this.leftPaw,
        defaultRotation: [0, 0, 0],
        min: [-1.0, -1.0, -1.0],
        max: [1.0, 1.0, 1.0],
      },
    ];
  }

  private enableShadowCasting() {
    this.group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh && child !== this.sandHollowMesh) {
        child.castShadow = true;
      }
    });
  }

  private buildSittingHaunches(furMat: THREE.Material, padMat: THREE.Material) {
    const haunchGeo = new THREE.SphereGeometry(0.15, 12, 12);
    haunchGeo.scale(0.75, 1.05, 1.1);
    const hindPawGeo = new THREE.SphereGeometry(0.09, 10, 10);
    hindPawGeo.scale(1.0, 0.58, 1.25);

    [-1, 1].forEach((side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.23, 0.18, -0.04);
      const haunch = new THREE.Mesh(haunchGeo, furMat);
      hip.add(haunch);

      const hindAnkle = new THREE.Group();
      hindAnkle.position.set(side * 0.02, -0.14, 0.16);
      const hindPaw = new THREE.Mesh(hindPawGeo, furMat);
      const padTip = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), padMat);
      padTip.position.set(0, -0.02, 0.1);
      hindAnkle.add(hindPaw, padTip);
      hip.add(hindAnkle);

      this.torsoGroup.add(hip);
    });
  }

  private buildHeadMeshes(
    furMat: THREE.Material,
    creamFurMat: THREE.Material,
    blackMat: THREE.Material
  ): {
    leftEar: THREE.Mesh;
    rightEar: THREE.Mesh;
    tongue: THREE.Mesh;
    jawGroup: THREE.Group;
    mouthAnchor: THREE.Object3D;
  } {
    this.headGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 16), furMat));

    // Snout bridge + upper cream muzzle
    const bridgeGeo = new THREE.SphereGeometry(0.085, 10, 10);
    bridgeGeo.scale(1.1, 0.75, 1.15);
    const bridge = new THREE.Mesh(bridgeGeo, furMat);
    bridge.position.set(0, -0.02, 0.19);
    this.headGroup.add(bridge);

    const muzzleGeo = new THREE.SphereGeometry(0.125, 14, 12);
    muzzleGeo.scale(1.18, 0.65, 1.15);
    const muzzle = new THREE.Mesh(muzzleGeo, creamFurMat);
    muzzle.position.set(0, -0.04, 0.21);
    this.headGroup.add(muzzle);

    // Nose & nose specular highlight
    const noseGeo = new THREE.SphereGeometry(0.046, 10, 10);
    noseGeo.scale(1.25, 0.82, 1.0);
    const nose = new THREE.Mesh(noseGeo, blackMat);
    nose.position.set(0, -0.01, 0.34);
    this.headGroup.add(nose);

    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const noseGlint = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), whiteMat);
    noseGlint.position.set(0.015, 0.005, 0.38);
    this.headGroup.add(noseGlint);

    // Eyes & Eyebrow Puffs
    const browGeo = new THREE.SphereGeometry(0.042, 8, 8);
    browGeo.scale(1.25, 0.55, 0.7);
    [-0.09, 0.09].forEach((ex) => {
      const brow = new THREE.Mesh(browGeo, creamFurMat);
      brow.position.set(ex, 0.145, 0.215);
      this.headGroup.add(brow);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), blackMat);
      eye.position.set(ex, 0.075, 0.22);
      this.headGroup.add(eye);

      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), whiteMat);
      hl.position.set(ex + 0.012, 0.09, 0.25);
      this.headGroup.add(hl);
    });

    // Top-pivoted floppy Golden Retriever ears
    const earGeo = new THREE.SphereGeometry(0.095, 14, 12);
    earGeo.scale(0.46, 1.45, 0.82);
    earGeo.translate(0, -0.11, 0);
    const earMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.85 });

    const leftEar = new THREE.Mesh(earGeo, earMat);
    leftEar.position.set(-0.22, 0.11, 0);
    leftEar.rotation.set(0.1, 0, -0.24);
    this.headGroup.add(leftEar);

    const rightEar = new THREE.Mesh(earGeo, earMat);
    rightEar.position.set(0.22, 0.11, 0);
    rightEar.rotation.set(0.1, 0, 0.24);
    this.headGroup.add(rightEar);

    // Articulated Lower Jaw + Rounded Pink Tongue
    const jawGroup = new THREE.Group();
    jawGroup.position.set(0, -0.075, 0.12);
    this.headGroup.add(jawGroup);

    const lowerMuzzleGeo = new THREE.SphereGeometry(0.095, 12, 10);
    lowerMuzzleGeo.scale(1.1, 0.48, 1.2);
    const lowerMuzzle = new THREE.Mesh(lowerMuzzleGeo, creamFurMat);
    lowerMuzzle.position.set(0, -0.015, 0.1);
    jawGroup.add(lowerMuzzle);

    const tongueGeo = new THREE.SphereGeometry(0.042, 10, 10);
    tongueGeo.scale(0.85, 1.35, 0.35);
    const tongueMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 });
    const tongue = new THREE.Mesh(tongueGeo, tongueMat);
    tongue.name = 'Tongue';
    tongue.position.set(0.0, 0.005, 0.19);
    tongue.rotation.set(2.618, 0.0, -3.142);
    tongue.scale.set(1.75, 1.088, 1.0);
    jawGroup.add(tongue);

    // Mouth anchor for picking up 3D rewards
    const mouthAnchor = new THREE.Object3D();
    mouthAnchor.name = 'dogMouthAnchor';
    mouthAnchor.position.set(0, -0.02, 0.28);
    this.headGroup.add(mouthAnchor);

    return { leftEar, rightEar, tongue, jawGroup, mouthAnchor };
  }

  private buildDogPaw(furMat: THREE.Material, padMat: THREE.Material): THREE.Group {
    const paw = new THREE.Group();

    const mittenGeo = new THREE.SphereGeometry(0.115, 12, 12);
    mittenGeo.scale(1.05, 0.65, 1.25);
    const mitten = new THREE.Mesh(mittenGeo, furMat);
    mitten.position.set(0, 0.04, 0.06);
    paw.add(mitten);

    [-0.065, -0.022, 0.022, 0.065].forEach((cx) => {
      const clawGeo = new THREE.ConeGeometry(0.016, 0.055, 6);
      clawGeo.rotateX(-Math.PI / 3);
      const claw = new THREE.Mesh(clawGeo, padMat);
      claw.position.set(cx, 0.015, 0.17);
      paw.add(claw);
    });

    return paw;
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
    this.jointOverrides.set(name, euler.clone());
    const joint = this.rigJoints.find((j) => j.name === name);
    if (joint) {
      joint.group.rotation.copy(euler);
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

  public update(dt: number, totalTime: number) {
    if (this.scrubPhase !== null) {
      this.applyJointOverrides();
      return;
    }

    const clampedDt = clampDeltaTime(dt, 0.05);
    if (this.petReactionTimer > 0) {
      this.petReactionTimer = Math.max(0, this.petReactionTimer - clampedDt);
    }

    // Continuous hop animation smoothing
    const isHopping = (this.petReactionTimer > 0 || this.hopPhase > 0) && !this.isEating();
    if (isHopping) {
      this.hopPhase += clampedDt * 14.0;
      const hopSin = Math.sin(this.hopPhase);
      if (hopSin >= 0) {
        this.group.position.y = hopSin * 0.12;
      } else {
        if (this.petReactionTimer > 0) {
          this.hopPhase = this.hopPhase % Math.PI;
          this.group.position.y = Math.sin(this.hopPhase) * 0.12;
        } else {
          this.hopPhase = 0;
          this.group.position.y = 0;
        }
      }
    } else {
      this.group.position.y = 0;
    }

    const wagSpeed = this.petReactionTimer > 0 ? 18 : this.hasBoardThreat ? 13.5 : 7.5;
    const wagAmp = this.petReactionTimer > 0 ? 0.72 : this.hasBoardThreat ? 0.58 : 0.45;
    const earPerk = this.petReactionTimer > 0 ? 0.18 : this.hasBoardThreat ? 0.1 : 0;

    this.tailBase.rotation.z = Math.sin(totalTime * wagSpeed) * wagAmp * 0.65;
    this.tailMid.rotation.z = Math.sin(totalTime * wagSpeed - 0.5) * wagAmp * 0.55;
    this.tailTip.rotation.z = Math.sin(totalTime * wagSpeed - 1.0) * wagAmp * 0.45;

    this.leftEar.rotation.z = -0.24 - earPerk - Math.sin(totalTime * 3) * 0.05;
    this.rightEar.rotation.z = 0.24 + earPerk + Math.sin(totalTime * 3) * 0.05;

    if (!this.isEating()) {
      const targetHeadZ = this.hasBoardThreat ? 0.16 : 0.12;
      this.neckGroup.position.z = THREE.MathUtils.lerp(
        this.neckGroup.position.z,
        targetHeadZ,
        clampedDt * 6
      );
      this.neckGroup.position.y = THREE.MathUtils.lerp(
        this.neckGroup.position.y,
        DOG_REST_HEAD.y,
        clampedDt * 6
      );
    }

    if (!this.isActing) {
      if (this.cursorLookTarget) {
        const targetYaw = THREE.MathUtils.clamp(-this.cursorLookTarget.x * 0.28, -0.32, 0.32);
        const targetTilt = THREE.MathUtils.clamp(this.cursorLookTarget.x * 0.14, -0.18, 0.18);
        this.headGroup.rotation.y = THREE.MathUtils.lerp(
          this.headGroup.rotation.y,
          targetYaw,
          clampedDt * 8
        );
        this.headGroup.rotation.z = THREE.MathUtils.lerp(
          this.headGroup.rotation.z,
          targetTilt,
          clampedDt * 8
        );
      } else {
        this.headGroup.rotation.z = Math.sin(totalTime * 1.5) * 0.08;
        this.headGroup.rotation.y = Math.sin(totalTime * 0.8) * 0.12;
      }
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, 0, clampedDt * 8);
      this.tongue.scale.y = 1.088 * (1 + Math.sin(totalTime * 4) * 0.15);
      this.updateLegs();
      this.applyJointOverrides();
      return;
    }

    const actionDt = clampedDt * this.animationSpeed;
    this.actionTimer += actionDt;
    const progress = Math.min(1, this.actionTimer / Math.max(this.actionDuration, 0.001));
    const ease = progress * progress * (3 - 2 * progress);
    const localCell = this.targetCellPos.clone().sub(this.group.position);

    const updateHeadLookAtCell = () => {
      const targetYaw = THREE.MathUtils.clamp(
        Math.atan2(localCell.x, Math.max(0.25, localCell.z)) * 0.35,
        -0.45,
        0.45
      );
      this.headGroup.rotation.y = THREE.MathUtils.lerp(
        this.headGroup.rotation.y,
        targetYaw,
        clampedDt * 8
      );
      this.headGroup.rotation.x = THREE.MathUtils.lerp(
        this.headGroup.rotation.x,
        0.18,
        clampedDt * 8
      );
    };

    switch (this.actionPhase) {
      case 'lifting': {
        this.rightPaw.position.lerpVectors(this.startPawPos, this.targetPawPos, ease);
        updateHeadLookAtCell();

        if (progress >= 1) {
          this.actionPhase = 'scratching';
          this.actionTimer = 0;
          this.actionDuration = 0.48;
          this.startPawPos.copy(this.rightPaw.position);
          this.targetPawPos.set(localCell.x, 0.04, localCell.z);
          soundManager.playPawScrape(false);
        }
        break;
      }

      case 'scratching': {
        this.rightPaw.position.lerpVectors(this.startPawPos, this.targetPawPos, ease);
        updateHeadLookAtCell();

        this.callbacks?.onProgress?.(progress);
        if (this.callbacks?.onParticleEmit && progress > 0.2 && progress < 0.85) {
          const worldPaw = this.rightPaw.position.clone().add(this.group.position);
          this.callbacks.onParticleEmit(worldPaw, new THREE.Vector3(0, 0.6, -1).normalize());
        }

        if (progress >= 1) {
          this.actionPhase = 'returning';
          this.actionTimer = 0;
          this.actionDuration = 0.38;
          this.startPawPos.copy(this.rightPaw.position);
          this.targetPawPos.copy(this.restPawRight);
        }
        break;
      }

      case 'returning': {
        this.rightPaw.position.lerpVectors(this.startPawPos, this.targetPawPos, ease);
        this.headGroup.rotation.x = THREE.MathUtils.lerp(
          this.headGroup.rotation.x,
          0,
          clampedDt * 8
        );
        this.headGroup.rotation.y = THREE.MathUtils.lerp(
          this.headGroup.rotation.y,
          0,
          clampedDt * 8
        );
        this.headGroup.rotation.z = THREE.MathUtils.lerp(
          this.headGroup.rotation.z,
          0,
          clampedDt * 8
        );

        if (progress >= 1) {
          this.isActing = false;
          this.actionPhase = 'idle';
          this.rightPaw.position.copy(this.restPawRight);
          this.callbacks?.onComplete?.();
        }
        break;
      }

      case 'eating_reach': {
        // Lunge Buster forward toward eatTargetPos (0, 0.15, -0.2) so mouthAnchor physically reaches it
        const reachPos = new THREE.Vector3(this.eatTargetPos.x, 0, this.eatTargetPos.z - 0.37);
        this.group.position.lerpVectors(this.eatStartGroupPos, reachPos, ease);
        this.neckGroup.position.lerpVectors(DOG_REST_HEAD, new THREE.Vector3(0, 0.34, 0.16), ease);
        this.headGroup.rotation.x = THREE.MathUtils.lerp(0, 0.65, ease);
        this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, 0, ease);
        this.jawGroup.rotation.x = THREE.MathUtils.lerp(0, 0.48, ease);

        if (progress >= 1) {
          this.actionPhase = 'eating_pickup';
          this.actionTimer = 0;
          this.actionDuration = 0.22;
        }
        break;
      }

      case 'eating_pickup': {
        this.jawGroup.rotation.x = THREE.MathUtils.lerp(0.48, 0.02, ease);
        if (!this.eatPickupFired && progress >= 0.45) {
          this.eatPickupFired = true;
          this.group.updateMatrixWorld(true);
          this.eatCallbacks?.onPickup?.();
        }
        if (progress >= 1) {
          this.actionPhase = 'eating_chew';
          this.actionTimer = 0;
          this.actionDuration = 0.95;
          this.eatStartGroupPos.copy(this.group.position);
        }
        break;
      }

      case 'eating_chew': {
        const liftEase = Math.min(1, progress * 3);
        const chewPos = new THREE.Vector3(this.eatTargetPos.x, 0, this.eatTargetPos.z - 0.58);
        this.group.position.lerpVectors(this.eatStartGroupPos, chewPos, liftEase);
        this.neckGroup.position.lerpVectors(
          new THREE.Vector3(0, 0.34, 0.16),
          DOG_REST_HEAD,
          liftEase
        );
        this.headGroup.rotation.x =
          THREE.MathUtils.lerp(0.65, -0.05, liftEase) + Math.sin(progress * Math.PI * 6) * 0.1;
        this.jawGroup.rotation.x = Math.abs(Math.sin(progress * Math.PI * 3)) * 0.38;

        const targetBite = Math.floor(progress * 3);
        if (targetBite > this.eatBiteIndex && this.eatBiteIndex < 3) {
          this.eatCallbacks?.onBite?.(this.eatBiteIndex);
          if (this.eatCallbacks?.onParticleEmit) {
            this.mouthAnchor.getWorldPosition(this._worldTmp);
            this.eatCallbacks.onParticleEmit(this._worldTmp.clone(), true);
          }
          this.eatBiteIndex = targetBite;
        }

        if (progress >= 1) {
          this.actionPhase = 'eating_return';
          this.actionTimer = 0;
          this.actionDuration = 0.35;
          this.eatStartGroupPos.copy(this.group.position);
        }
        break;
      }

      case 'eating_return': {
        this.group.position.lerpVectors(this.eatStartGroupPos, DOG_REST_POS, ease);
        this.neckGroup.position.lerpVectors(this.neckGroup.position, DOG_REST_HEAD, ease);
        this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, 0, ease);
        this.jawGroup.rotation.x = THREE.MathUtils.lerp(this.jawGroup.rotation.x, 0, ease);

        if (progress >= 1) {
          const cb = this.eatCallbacks?.onComplete;
          this.resetToIdle();
          cb?.();
        }
        break;
      }
    }

    this.updateLegs();
    this.applyJointOverrides();
  }
}
