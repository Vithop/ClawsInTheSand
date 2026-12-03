import * as THREE from 'three';
import {
  attachHeroGlbUpgrade,
  indexGlbBones,
  type LoadedHeroGlb,
} from '../../shared/glbAssetLoader';
import { disposeObject3DResources } from '../../shared/resourceDisposer';
import { type AnimationPreset, type RigJointInfo } from '../../shared/rigTypes';

export interface KittenGlbDriverRig {
  shellGroup: THREE.Group;
  kittenGroup?: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  tailGroup: THREE.Group;
  frontLeftLeg: THREE.Group;
  frontRightLeg: THREE.Group;
  backLeftLeg: THREE.Group;
  backRightLeg: THREE.Group;
  setPose?: (mode: 'shell' | 'stand' | 'run', t?: number, preservePos?: boolean) => void;
  syncGlb?: () => void;
}

interface BoneRest {
  bone: THREE.Bone;
  torsoQuat: THREE.Quaternion;
}

/**
 * Progressively upgrades a Kitten-in-Shell souvenir/island collectible to our Cycles-baked
 * Blender GLBs (`shell_cradle.glb` + 7-bone rigged `kitten.glb`), cutting ~47 draw calls
 * down to ~3 while preserving all `setPose('shell' | 'stand' | 'run')` animations.
 */
export class KittenGlbAdapter {
  private readonly rig: KittenGlbDriverRig;
  private root: THREE.Group | null = null;
  private torsoBone: BoneRest | null = null;
  private headBone: BoneRest | null = null;
  private tailBone: BoneRest | null = null;
  private flBone: BoneRest | null = null;
  private frBone: BoneRest | null = null;
  private blBone: BoneRest | null = null;
  private brBone: BoneRest | null = null;

  private readonly _qInv = new THREE.Quaternion();
  private readonly _qTarget = new THREE.Quaternion();

  constructor(rig: KittenGlbDriverRig) {
    this.rig = rig;
  }

  public startUpgrades(): void {
    // 1. Upgrade ShellCradle (replace 11 procedural bowl/rib/cushion meshes with 1 fluted GLB mesh)
    attachHeroGlbUpgrade({
      id: 'shell_cradle',
      host: this.rig.shellGroup,
      castShadow: true,
      receiveShadow: true,
      onAttach: (loaded) => {
        const oldChildren = [...this.rig.shellGroup.children];
        for (const child of oldChildren) {
          this.rig.shellGroup.remove(child);
          disposeObject3DResources(child);
        }
        this.rig.shellGroup.add(loaded.scene);
      },
    });

    // 2. Upgrade KittenCharacter (replace 36 procedural meshes with 7-bone SkinnedMesh)
    attachHeroGlbUpgrade({
      id: 'kitten',
      host: this.rig.torsoGroup,
      castShadow: true,
      receiveShadow: true,
      onAttach: (loaded) => this.bindKittenGlb(loaded),
    });
  }

  private captureRest(
    bone: THREE.Bone | undefined,
    torsoWorldInv: THREE.Quaternion
  ): BoneRest | null {
    if (!bone) return null;
    const wq = new THREE.Quaternion();
    bone.getWorldQuaternion(wq);
    return {
      bone,
      torsoQuat: torsoWorldInv.clone().multiply(wq),
    };
  }

  private bindKittenGlb(loaded: LoadedHeroGlb): void {
    // Dispose all procedural visual meshes under torsoGroup while keeping the driver pivot groups!
    const meshesToDispose: THREE.Mesh[] = [];
    this.rig.torsoGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) meshesToDispose.push(obj);
    });
    for (const m of meshesToDispose) {
      m.parent?.remove(m);
      disposeObject3DResources(m);
    }

    this.root = loaded.scene;
    this.root.name = 'KittenBlenderGlbRoot';
    this.rig.torsoGroup.add(this.root);
    this.rig.torsoGroup.updateMatrixWorld(true);

    const torsoWorldQuat = new THREE.Quaternion();
    this.rig.torsoGroup.getWorldQuaternion(torsoWorldQuat);
    const torsoWorldInv = torsoWorldQuat.clone().invert();

    const bones = indexGlbBones(this.root);
    this.torsoBone = this.captureRest(bones.get('Torso'), torsoWorldInv);
    this.headBone = this.captureRest(bones.get('Head'), torsoWorldInv);
    this.tailBone = this.captureRest(bones.get('Tail'), torsoWorldInv);
    this.flBone = this.captureRest(bones.get('FrontLeg_L'), torsoWorldInv);
    this.frBone = this.captureRest(bones.get('FrontLeg_R'), torsoWorldInv);
    this.blBone = this.captureRest(bones.get('BackLeg_L'), torsoWorldInv);
    this.brBone = this.captureRest(bones.get('BackLeg_R'), torsoWorldInv);

    this.syncBones();
  }

  private applyChildDelta(
    rest: BoneRest | null,
    torsoQuat: THREE.Quaternion,
    driverQuat: THREE.Quaternion
  ): void {
    if (!rest) return;
    this._qTarget.copy(driverQuat).multiply(rest.torsoQuat);
    this._qInv.copy(torsoQuat).invert();
    rest.bone.quaternion.copy(this._qInv).multiply(this._qTarget);
  }

  /**
   * Mirrors rotations from KittenRigController's driver groups (head, tail, 4 legs)
   * directly onto the 7-bone Blender kitten armature.
   */
  public syncBones(): void {
    if (!this.root || !this.torsoBone) return;
    const tq = this.torsoBone.torsoQuat;

    this.applyChildDelta(this.headBone, tq, this.rig.headGroup.quaternion);
    this.applyChildDelta(this.tailBone, tq, this.rig.tailGroup.quaternion);
    this.applyChildDelta(this.flBone, tq, this.rig.frontLeftLeg.quaternion);
    this.applyChildDelta(this.frBone, tq, this.rig.frontRightLeg.quaternion);
    this.applyChildDelta(this.blBone, tq, this.rig.backLeftLeg.quaternion);
    this.applyChildDelta(this.brBone, tq, this.rig.backRightLeg.quaternion);
  }
}

/**
 * Studio rig adapter so Three.js Editor can preview Kitten sitting in shell, standing up,
 * and running away on all 4 legs (including live Blender skeleton bone overrides).
 */
export function createKittenStudioAdapter(
  rig: KittenGlbDriverRig & {
    setPose: (mode: 'shell' | 'stand' | 'run', t?: number, preservePos?: boolean) => void;
  }
) {
  let mode: 'shell' | 'stand' | 'run' = 'shell';
  let animSpeed = 1.0;
  let standTime = 0;
  let scrubPhase: number | null = null;
  const overrides = new Map<string, THREE.Euler>();

  const rigJoints: RigJointInfo[] = [
    {
      name: 'torso',
      label: 'Torso',
      group: rig.torsoGroup,
      defaultRotation: [0, 0, 0],
      min: [-1, -1, -1],
      max: [1, 1, 1],
    },
    {
      name: 'head',
      label: 'Head',
      group: rig.headGroup,
      defaultRotation: [0.05, 0, 0],
      min: [-0.8, -0.8, -0.5],
      max: [0.8, 0.8, 0.5],
    },
    {
      name: 'tail',
      label: 'Tail',
      group: rig.tailGroup,
      defaultRotation: [-0.4, -0.9, -0.35],
      min: [-1.2, -1.2, -1],
      max: [1, 1.2, 1],
    },
    {
      name: 'frontLeft',
      label: 'Front L Leg',
      group: rig.frontLeftLeg,
      defaultRotation: [-0.95, 0, 0.12],
      min: [-1.5, -0.5, -0.5],
      max: [1.5, 0.5, 0.5],
    },
    {
      name: 'frontRight',
      label: 'Front R Leg',
      group: rig.frontRightLeg,
      defaultRotation: [-0.95, 0, -0.12],
      min: [-1.5, -0.5, -0.5],
      max: [1.5, 0.5, 0.5],
    },
    {
      name: 'backLeft',
      label: 'Back L Leg',
      group: rig.backLeftLeg,
      defaultRotation: [-1.35, 0.25, 0.22],
      min: [-1.6, -0.5, -0.5],
      max: [1.5, 0.5, 0.5],
    },
    {
      name: 'backRight',
      label: 'Back R Leg',
      group: rig.backRightLeg,
      defaultRotation: [-1.35, -0.25, -0.22],
      min: [-1.6, -0.5, -0.5],
      max: [1.5, 0.5, 0.5],
    },
  ];

  const applyOverrides = () => {
    for (const j of rigJoints) {
      const ov = overrides.get(j.name);
      if (ov) j.group.rotation.copy(ov);
    }
    rig.syncGlb?.();
  };

  return {
    update: (dt: number, totalTime: number) => {
      if (scrubPhase !== null) {
        applyOverrides();
        return;
      }
      if (mode === 'stand') {
        standTime = Math.min(1, standTime + dt * animSpeed * 2.2);
        rig.setPose('stand', standTime);
      } else if (mode === 'run') {
        rig.setPose('run', totalTime * animSpeed);
      } else {
        rig.setPose('shell', totalTime * animSpeed);
      }
      applyOverrides();
    },
    rig: {
      getRigJoints: () => rigJoints,
      setJointOverride: (name: string, euler: THREE.Euler) => {
        overrides.set(name, euler.clone());
        applyOverrides();
      },
      clearJointOverrides: () => {
        overrides.clear();
        mode = 'shell';
        rig.setPose('shell', 0);
      },
      setScrubPhase: (phase: number | null) => {
        scrubPhase = phase;
        if (phase === null) return;
        if (phase < 0.35) {
          rig.setPose('stand', phase / 0.35);
        } else {
          rig.setPose('run', (phase - 0.35) * 1.4);
        }
        applyOverrides();
      },
      triggerPreset: (preset: AnimationPreset) => {
        scrubPhase = null;
        if (preset === 'idle') {
          mode = 'shell';
        } else if (preset === 'wave' || preset === 'scratch') {
          mode = 'stand';
          standTime = 0;
        } else {
          mode = 'run';
        }
      },
      setAnimationSpeed: (speed: number) => {
        animSpeed = THREE.MathUtils.clamp(speed, 0.1, 4.0);
      },
      getAnimationSpeed: () => animSpeed,
      triggerPet: () => {
        scrubPhase = null;
        mode = mode === 'run' ? 'shell' : 'run';
      },
    },
  };
}
