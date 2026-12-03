import * as THREE from 'three';
import {
  attachHeroGlbUpgrade,
  indexGlbBones,
  type LoadedHeroGlb,
} from '../../shared/glbAssetLoader';
import { disposeObject3DResources } from '../../shared/resourceDisposer';
import { DOG_REST_HEAD } from './dogAnimations';

export interface DogGlbDriverState {
  torsoGroup: THREE.Group;
  neckGroup: THREE.Group;
  headGroup: THREE.Group;
  jawGroup: THREE.Group;
  leftEar: THREE.Object3D;
  rightEar: THREE.Object3D;
  tailBase: THREE.Group;
  tailMid: THREE.Group;
  tailTip: THREE.Group;
  leftShoulder: THREE.Vector3;
  rightShoulder: THREE.Vector3;
  leftUpperLeg: THREE.Group;
  leftElbow: THREE.Group;
  rightUpperLeg: THREE.Group;
  rightElbow: THREE.Group;
  leftPaw: THREE.Group;
  rightPaw: THREE.Group;
  tongue: THREE.Object3D;
  upperLegLen: number;
  lowerLegLen: number;
  sandHollowMesh?: THREE.Mesh;
}

interface BoneRestPose {
  bone: THREE.Bone;
  localPos: THREE.Vector3;
  localQuat: THREE.Quaternion;
  torsoQuat: THREE.Quaternion;
  torsoPos: THREE.Vector3;
}

interface ArmChainRest {
  upper: BoneRestPose;
  forearm: BoneRestPose;
  paw: BoneRestPose;
  restUpperDir: THREE.Vector3;
  restForearmDir: THREE.Vector3;
}

/**
 * Drives the Blender-authored Buster SkinnedMesh (16 bones + Blink/HappySquint morph targets)
 * directly from DogCharacter's existing articulated pivots & 2-bone IK solver.
 */
export class DogGlbRigAdapter {
  private readonly driver: DogGlbDriverState;
  private root: THREE.Group | null = null;
  private torsoPose: BoneRestPose | null = null;
  private neckPose: BoneRestPose | null = null;
  private headPose: BoneRestPose | null = null;
  private jawPose: BoneRestPose | null = null;
  private tonguePose: BoneRestPose | null = null;
  private earLPose: BoneRestPose | null = null;
  private earRPose: BoneRestPose | null = null;
  private tail1Pose: BoneRestPose | null = null;
  private tail2Pose: BoneRestPose | null = null;
  private tail3Pose: BoneRestPose | null = null;
  private leftArm: ArmChainRest | null = null;
  private rightArm: ArmChainRest | null = null;

  private eyelidsMesh: THREE.SkinnedMesh | null = null;
  private blinkIndex = -1;
  private happyIndex = -1;
  private happyBlend = 0;
  private blinkTimer = 2.4;
  private blinkPhase = -1;

  // Reusable scratch math objects (0 per-frame allocations)
  private readonly _q1 = new THREE.Quaternion();
  private readonly _q2 = new THREE.Quaternion();
  private readonly _q3 = new THREE.Quaternion();
  private readonly _q4 = new THREE.Quaternion();
  private readonly _qHead = new THREE.Quaternion();
  private readonly _qJaw = new THREE.Quaternion();
  private readonly _qOut = new THREE.Quaternion();
  private readonly _qT1 = new THREE.Quaternion();
  private readonly _qT2 = new THREE.Quaternion();
  private readonly _qT3 = new THREE.Quaternion();
  private readonly _qInv = new THREE.Quaternion();
  private readonly _euler = new THREE.Euler();
  private readonly _v1 = new THREE.Vector3();
  private readonly _v2 = new THREE.Vector3();
  private readonly _v3 = new THREE.Vector3();
  private readonly _v4 = new THREE.Vector3();
  private readonly _yAxis = new THREE.Vector3(0, 1, 0);

  constructor(driver: DogGlbDriverState) {
    this.driver = driver;
  }

  public startUpgrade(): void {
    attachHeroGlbUpgrade({
      id: 'buster',
      host: this.driver.torsoGroup,
      castShadow: true,
      receiveShadow: true,
      onAttach: (loaded) => this.bindLoadedGlb(loaded),
    });
  }

  private stripProceduralMeshes(): void {
    const keepEmptyDrivers = new Set<THREE.Object3D>([
      this.driver.leftEar,
      this.driver.rightEar,
      this.driver.tongue,
    ]);
    const meshesToDispose: THREE.Mesh[] = [];

    this.driver.torsoGroup.traverse((obj) => {
      if (obj === this.driver.sandHollowMesh) return;
      if (obj instanceof THREE.Mesh) {
        meshesToDispose.push(obj);
      }
    });

    for (const mesh of meshesToDispose) {
      if (keepEmptyDrivers.has(mesh)) {
        disposeObject3DResources(mesh);
        mesh.geometry = new THREE.BufferGeometry();
        mesh.visible = false;
      } else {
        mesh.parent?.remove(mesh);
        disposeObject3DResources(mesh);
      }
    }
  }

  private captureRest(
    bone: THREE.Bone | undefined,
    torsoWorldInv: THREE.Quaternion
  ): BoneRestPose | null {
    if (!bone) return null;
    const worldQuat = new THREE.Quaternion();
    const worldPos = new THREE.Vector3();
    bone.getWorldQuaternion(worldQuat);
    bone.getWorldPosition(worldPos);
    const torsoPos = worldPos.clone();
    this.driver.torsoGroup.worldToLocal(torsoPos);
    return {
      bone,
      localPos: bone.position.clone(),
      localQuat: bone.quaternion.clone(),
      torsoQuat: torsoWorldInv.clone().multiply(worldQuat),
      torsoPos,
    };
  }

  private bindLoadedGlb(loaded: LoadedHeroGlb): void {
    this.stripProceduralMeshes();

    this.root = loaded.scene;
    this.root.name = 'BusterBlenderGlbRoot';
    this.driver.torsoGroup.add(this.root);
    this.driver.torsoGroup.updateMatrixWorld(true);

    const torsoWorldQuat = new THREE.Quaternion();
    this.driver.torsoGroup.getWorldQuaternion(torsoWorldQuat);
    const torsoWorldInv = torsoWorldQuat.clone().invert();

    const bones = indexGlbBones(this.root);
    this.torsoPose = this.captureRest(bones.get('Torso'), torsoWorldInv);
    this.neckPose = this.captureRest(bones.get('Neck'), torsoWorldInv);
    this.headPose = this.captureRest(bones.get('Head'), torsoWorldInv);
    this.jawPose = this.captureRest(bones.get('Jaw'), torsoWorldInv);
    this.tonguePose = this.captureRest(bones.get('Tongue'), torsoWorldInv);
    this.earLPose = this.captureRest(bones.get('Ear_L'), torsoWorldInv);
    this.earRPose = this.captureRest(bones.get('Ear_R'), torsoWorldInv);
    this.tail1Pose = this.captureRest(bones.get('Tail_01'), torsoWorldInv);
    this.tail2Pose = this.captureRest(bones.get('Tail_02'), torsoWorldInv);
    this.tail3Pose = this.captureRest(bones.get('Tail_03'), torsoWorldInv);

    this.leftArm = this.buildArmRest(bones, 'L', torsoWorldInv);
    this.rightArm = this.buildArmRest(bones, 'R', torsoWorldInv);

    this.root.traverse((obj) => {
      if (obj instanceof THREE.SkinnedMesh && obj.morphTargetDictionary) {
        const bIdx = obj.morphTargetDictionary['Blink'];
        const hIdx = obj.morphTargetDictionary['HappySquint'];
        if (bIdx !== undefined || hIdx !== undefined) {
          this.eyelidsMesh = obj;
          this.blinkIndex = bIdx ?? -1;
          this.happyIndex = hIdx ?? -1;
          if (obj.morphTargetInfluences) {
            if (this.blinkIndex >= 0) obj.morphTargetInfluences[this.blinkIndex] = 0;
            if (this.happyIndex >= 0) obj.morphTargetInfluences[this.happyIndex] = 0;
          }
        }
      }
    });
  }

  private buildArmRest(
    bones: Map<string, THREE.Bone>,
    side: 'L' | 'R',
    torsoWorldInv: THREE.Quaternion
  ): ArmChainRest | null {
    const upper = this.captureRest(bones.get(`UpperArm_${side}`), torsoWorldInv);
    const forearm = this.captureRest(bones.get(`Forearm_${side}`), torsoWorldInv);
    const paw = this.captureRest(bones.get(`Paw_${side}`), torsoWorldInv);
    if (!upper || !forearm || !paw) return null;

    const restUpperDir = forearm.torsoPos.clone().sub(upper.torsoPos).normalize();
    const restForearmDir = paw.torsoPos.clone().sub(forearm.torsoPos).normalize();
    return { upper, forearm, paw, restUpperDir, restForearmDir };
  }

  private applyTorsoSpaceDelta(
    pose: BoneRestPose | null,
    parentTorsoQuat: THREE.Quaternion,
    deltaTorsoQuat: THREE.Quaternion,
    outTorsoQuat: THREE.Quaternion
  ): void {
    if (!pose) return;
    outTorsoQuat.copy(deltaTorsoQuat).multiply(pose.torsoQuat);
    this._qInv.copy(parentTorsoQuat).invert();
    pose.bone.quaternion.copy(this._qInv).multiply(outTorsoQuat);
  }

  private syncArmChain(
    chain: ArmChainRest | null,
    torsoQuat: THREE.Quaternion,
    shoulder: THREE.Vector3,
    upperDriver: THREE.Group,
    pawDriver: THREE.Group
  ): void {
    if (!chain) return;

    // Derive live elbow & wrist positions in torsoGroup space from DogCharacter's 2-bone IK solver
    this._v1
      .copy(this._yAxis)
      .applyQuaternion(upperDriver.quaternion)
      .multiplyScalar(this.driver.upperLegLen)
      .add(shoulder);
    this._v2.copy(pawDriver.position).add(this._v4.set(0, 0.05, 0.04));

    const curUpperDir = this._v3.subVectors(this._v1, shoulder).normalize();
    const curForearmDir = this._v4.subVectors(this._v2, this._v1).normalize();
    if (curUpperDir.lengthSq() < 1e-4 || curForearmDir.lengthSq() < 1e-4) return;

    // 1. UpperArm bone: rotate from restUpperDir to curUpperDir in torso space
    this._q1.setFromUnitVectors(chain.restUpperDir, curUpperDir);
    const qUpperTorso = this._q2.copy(this._q1).multiply(chain.upper.torsoQuat);
    this._qInv.copy(torsoQuat).invert();
    chain.upper.bone.quaternion.copy(this._qInv).multiply(qUpperTorso);

    // 2. Forearm bone: bend smoothly from rotated restForearmDir to curForearmDir
    const rotatedRestForearm = this._v1.copy(chain.restForearmDir).applyQuaternion(this._q1);
    this._q3.setFromUnitVectors(rotatedRestForearm, curForearmDir);
    const qForearmTorso = this._q3.multiply(this._q1).multiply(chain.forearm.torsoQuat);
    this._qInv.copy(qUpperTorso).invert();
    chain.forearm.bone.quaternion.copy(this._qInv).multiply(qForearmTorso);

    // 3. Paw bone: keep paw naturally level while following arm reach
    this._qInv.copy(qForearmTorso).invert();
    chain.paw.bone.quaternion.copy(this._qInv).multiply(chain.paw.torsoQuat);
  }

  public sync(dt: number, totalTime: number, isHappyOrPet: boolean, isEating: boolean): void {
    if (!this.root || !this.torsoPose) return;

    // Subtle organic breathing on torso bone
    const breath = 1 + Math.sin(totalTime * 2.6) * 0.014;
    this.torsoPose.bone.scale.set(1 + (breath - 1) * 0.6, breath, 1 + (breath - 1) * 0.6);

    const qTorso = this.torsoPose.torsoQuat;

    // Neck lunge offset (during souvenir eating) converted into Torso bone local space
    const qNeckTorso = this.neckPose ? this.neckPose.torsoQuat : qTorso;
    if (this.neckPose) {
      this._v1.subVectors(this.driver.neckGroup.position, DOG_REST_HEAD);
      this._qInv.copy(qTorso).invert();
      this._v1.applyQuaternion(this._qInv);
      this.neckPose.bone.position.copy(this.neckPose.localPos).add(this._v1);
    }

    // Head look-at & tilt
    this._q1.copy(this.driver.neckGroup.quaternion).multiply(this.driver.headGroup.quaternion);
    this.applyTorsoSpaceDelta(this.headPose, qNeckTorso, this._q1, this._qHead);

    // Jaw chew / bark open
    this._q2.copy(this._q1).multiply(this.driver.jawGroup.quaternion);
    this.applyTorsoSpaceDelta(this.jawPose, this._qHead, this._q2, this._qJaw);

    // Tongue happy panting bounce
    if (this.tonguePose) {
      const pant = 1 + Math.sin(totalTime * 4.5) * 0.12;
      this.tonguePose.bone.scale.set(1, pant, 1);
    }

    // Floppy ears (relative to their procedural default [0.1, 0, ±0.24])
    const earLDeltaZ = this.driver.leftEar.rotation.z - -0.24;
    const earRDeltaZ = this.driver.rightEar.rotation.z - 0.24;
    this._euler.set(this.driver.leftEar.rotation.x - 0.1, 0, earLDeltaZ);
    this._q2.copy(this._q1).multiply(this._q3.setFromEuler(this._euler));
    this.applyTorsoSpaceDelta(this.earLPose, this._qHead, this._q2, this._qOut);

    this._euler.set(this.driver.rightEar.rotation.x - 0.1, 0, earRDeltaZ);
    this._q2.copy(this._q1).multiply(this._q3.setFromEuler(this._euler));
    this.applyTorsoSpaceDelta(this.earRPose, this._qHead, this._q2, this._qOut);

    // 3-segment wagging fluffy tail
    this._euler.set(
      this.driver.tailBase.rotation.x - -Math.PI / 3,
      0,
      this.driver.tailBase.rotation.z
    );
    this._q1.setFromEuler(this._euler);
    this.applyTorsoSpaceDelta(this.tail1Pose, qTorso, this._q1, this._qT1);

    this._euler.set(this.driver.tailMid.rotation.x, 0, this.driver.tailMid.rotation.z);
    this._q2.copy(this._q1).multiply(this._q3.setFromEuler(this._euler));
    this.applyTorsoSpaceDelta(this.tail2Pose, this._qT1, this._q2, this._qT2);

    this._euler.set(this.driver.tailTip.rotation.x, 0, this.driver.tailTip.rotation.z);
    this._q3.copy(this._q2).multiply(this._q4.setFromEuler(this._euler));
    this.applyTorsoSpaceDelta(this.tail3Pose, this._qT2, this._q3, this._qT3);

    // 2-bone IK front arms & paws
    this.syncArmChain(
      this.leftArm,
      qTorso,
      this.driver.leftShoulder,
      this.driver.leftUpperLeg,
      this.driver.leftPaw
    );
    this.syncArmChain(
      this.rightArm,
      qTorso,
      this.driver.rightShoulder,
      this.driver.rightUpperLeg,
      this.driver.rightPaw
    );

    // Expressive Blink & HappySquint facial shape keys!
    this.updateFacialShapeKeys(dt, isHappyOrPet || isEating);
  }

  private updateFacialShapeKeys(dt: number, happyActive: boolean): void {
    const influences = this.eyelidsMesh?.morphTargetInfluences;
    if (!influences) return;

    const targetHappy = happyActive ? 0.85 : 0;
    this.happyBlend = THREE.MathUtils.lerp(this.happyBlend, targetHappy, Math.min(1, dt * 10));
    if (this.happyIndex >= 0) {
      influences[this.happyIndex] = this.happyBlend;
    }

    if (this.blinkIndex >= 0) {
      if (this.happyBlend > 0.35) {
        influences[this.blinkIndex] = 0;
        this.blinkPhase = -1;
        return;
      }

      if (this.blinkPhase >= 0) {
        this.blinkPhase += dt / 0.15;
        if (this.blinkPhase >= 1) {
          this.blinkPhase = -1;
          influences[this.blinkIndex] = 0;
        } else {
          influences[this.blinkIndex] = Math.sin(this.blinkPhase * Math.PI);
        }
      } else {
        this.blinkTimer -= dt;
        if (this.blinkTimer <= 0) {
          this.blinkPhase = 0;
          this.blinkTimer = 2.8 + (Math.sin(dt * 1234.5) + 1) * 0.5 * 1.8;
        }
      }
    }
  }
}
