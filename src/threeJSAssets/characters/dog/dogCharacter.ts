import * as THREE from 'three';
import { getBoardCellWorldPosition } from '../../environment/sandBoardMeshes';
import type { AnimationPreset, RigControllerHandle, RigJointInfo } from '../../shared/rigTypes';
import { updateDogProceduralMotion, type DogAnimState } from './dogAnimations';
import {
  applyBusterBandanaStyle,
  buildDogCharacterMeshes,
  type BusterBandanaStyle,
  type DogRigParts,
} from './dogMeshBuilder';

export const BUSTER_BOARD_POS = new THREE.Vector3(0, 0, -1.34);

type DogAction =
  | { kind: 'idle' }
  | {
      kind: 'stamp_o';
      cellIndex: number;
      elapsed: number;
      stamped: boolean;
      onStamp?: () => void;
      onComplete?: () => void;
    }
  | {
      kind: 'win_line';
      combo: readonly [number, number, number];
      elapsed: number;
      onProgress?: (p: number) => void;
      onComplete?: () => void;
    }
  | {
      kind: 'eat_bone';
      targetWorld: THREE.Vector3;
      elapsed: number;
      chompsFired: number;
      onBite?: () => void;
      onComplete?: () => void;
    };

/**
 * Buster the Golden Beach Pup seated across the sand board at (0, 0, -1.34).
 * Implements RigControllerHandle for DevTools inspection as well as live gameplay actions:
 * 2-bone IK paw stamps, win-line carve, lunge-and-chomp bone eating, cursor head tracking,
 * threat alertness, and joyful pet hop.
 */
export class DogCharacter implements RigControllerHandle {
  readonly id = 'buster_dog';
  readonly name = 'Buster (Golden Pup)';
  readonly root = new THREE.Group();
  readonly rig: DogRigParts;

  private readonly joints: RigJointInfo[] = [];
  private readonly animState: DogAnimState = {
    isThreatened: false,
    petHopTimer: 0,
    headTargetYaw: 0,
    headTargetTilt: 0,
    headYaw: 0,
    headTilt: 0,
    armTargetLocal: new THREE.Vector3(0.145, 0.045, 0.22),
  };

  private readonly tmpWorld = new THREE.Vector3();
  private readonly tmpEndWorld = new THREE.Vector3();
  private readonly tmpLocal = new THREE.Vector3();

  private action: DogAction = { kind: 'idle' };
  private preset: AnimationPreset = 'idle';
  private manualOverride = false;

  constructor() {
    this.root.name = 'buster_root';
    this.root.position.copy(BUSTER_BOARD_POS);
    this.rig = buildDogCharacterMeshes();
    this.root.add(this.rig.bodyGroup);

    this.joints = [
      { id: 'body', label: 'Body', object: this.rig.bodyGroup, defaultRotation: [0, 0, 0] },
      { id: 'head', label: 'Head', object: this.rig.headGroup, defaultRotation: [0.08, 0, 0] },
      {
        id: 'left_ear',
        label: 'Left Ear',
        object: this.rig.leftEar,
        defaultRotation: [0, 0, -0.06],
      },
      {
        id: 'right_ear',
        label: 'Right Ear',
        object: this.rig.rightEar,
        defaultRotation: [0, 0, 0.06],
      },
      {
        id: 'tail_0',
        label: 'Tail Base',
        object: this.rig.tailSegments[0],
        defaultRotation: [-0.68, 0, 0],
      },
      {
        id: 'tail_1',
        label: 'Tail Mid',
        object: this.rig.tailSegments[1],
        defaultRotation: [0, 0, 0],
      },
      {
        id: 'tail_2',
        label: 'Tail Tip',
        object: this.rig.tailSegments[2],
        defaultRotation: [0, 0, 0],
      },
      {
        id: 'arm_upper',
        label: 'Right Arm Upper',
        object: this.rig.rightArmUpper,
        defaultRotation: [0, 0, 0],
      },
      {
        id: 'arm_lower',
        label: 'Right Arm Lower',
        object: this.rig.rightArmLower,
        defaultRotation: [0, 0, 0],
      },
    ];
  }

  get hitMesh(): THREE.Mesh {
    return this.rig.hitMesh;
  }

  get mouthAnchor(): THREE.Group {
    return this.rig.mouthAnchor;
  }

  setBandanaStyle(style: BusterBandanaStyle): void {
    applyBusterBandanaStyle(this.rig.bandanaMat, style);
  }

  setThreatState(hasThreat: boolean): void {
    this.animState.isThreatened = hasThreat;
  }

  setHoverTarget(worldPos: THREE.Vector3 | null): void {
    if (!worldPos) {
      this.animState.headTargetYaw = 0;
      this.animState.headTargetTilt = 0;
      return;
    }
    const dx = worldPos.x - this.root.position.x;
    this.animState.headTargetYaw = THREE.MathUtils.clamp(dx * 0.42, -0.32, 0.32);
    this.animState.headTargetTilt = THREE.MathUtils.clamp(-dx * 0.16, -0.18, 0.18);
  }

  triggerPetReaction(): void {
    this.animState.petHopTimer = 0.55;
  }

  playStampO(cellIndex: number, onStamp?: () => void, onComplete?: () => void): void {
    this.action = { kind: 'stamp_o', cellIndex, elapsed: 0, stamped: false, onStamp, onComplete };
  }

  playWinLine(
    combo: readonly [number, number, number],
    onProgress?: (p: number) => void,
    onComplete?: () => void,
  ): void {
    this.action = { kind: 'win_line', combo, elapsed: 0, onProgress, onComplete };
  }

  playEatBone(targetWorld: THREE.Vector3, onBite?: () => void, onComplete?: () => void): void {
    this.action = {
      kind: 'eat_bone',
      targetWorld: targetWorld.clone(),
      elapsed: 0,
      chompsFired: 0,
      onBite,
      onComplete,
    };
  }

  resetToBoardSeat(): void {
    this.action = { kind: 'idle' };
    this.root.position.copy(BUSTER_BOARD_POS);
    this.root.rotation.set(0, 0, 0);
    this.rig.bodyGroup.position.set(0, 0, 0);
    this.rig.bodyGroup.rotation.set(0, 0, 0);
  }

  getJoints(): readonly RigJointInfo[] {
    return this.joints;
  }

  getActivePreset(): AnimationPreset {
    return this.preset;
  }

  setPreset(preset: AnimationPreset): void {
    this.preset = preset;
  }

  setManualOverride(enabled: boolean): void {
    this.manualOverride = enabled;
  }

  resetPose(): void {
    for (const j of this.joints) {
      j.object.rotation.set(j.defaultRotation[0], j.defaultRotation[1], j.defaultRotation[2]);
    }
  }

  exportPoseJson(): Record<string, [number, number, number]> {
    const out: Record<string, [number, number, number]> = {};
    for (const j of this.joints) {
      out[j.id] = [
        Number(j.object.rotation.x.toFixed(3)),
        Number(j.object.rotation.y.toFixed(3)),
        Number(j.object.rotation.z.toFixed(3)),
      ];
    }
    return out;
  }

  update(dt: number, elapsedTime: number): void {
    if (this.manualOverride) return;

    let armOverride: THREE.Vector3 | null = null;
    let bodyLeanX = 0;
    let bodyLungeZ = 0;

    if (this.action.kind === 'stamp_o') {
      this.action.elapsed += dt;
      const t = this.action.elapsed;
      getBoardCellWorldPosition(this.action.cellIndex, this.tmpWorld);
      this.tmpLocal.copy(this.tmpWorld);
      this.root.worldToLocal(this.tmpLocal);

      if (t < 0.18) {
        this.tmpLocal.y += 0.24;
        armOverride = this.tmpLocal;
        bodyLeanX = 0.14;
      } else if (t < 0.36) {
        this.tmpLocal.y += 0.03;
        armOverride = this.tmpLocal;
        bodyLeanX = 0.24;
        if (!this.action.stamped) {
          this.action.stamped = true;
          this.action.onStamp?.();
        }
      } else if (t < 0.56) {
        this.tmpLocal.y += 0.18;
        armOverride = this.tmpLocal;
        bodyLeanX = 0.08;
      } else {
        const done = this.action.onComplete;
        this.action = { kind: 'idle' };
        done?.();
      }
    } else if (this.action.kind === 'win_line') {
      this.action.elapsed += dt;
      const t = this.action.elapsed;
      getBoardCellWorldPosition(this.action.combo[0], this.tmpWorld);
      getBoardCellWorldPosition(this.action.combo[2], this.tmpEndWorld);

      if (t < 0.14) {
        this.tmpLocal.copy(this.tmpWorld);
        this.root.worldToLocal(this.tmpLocal);
        this.tmpLocal.y += 0.22;
        armOverride = this.tmpLocal;
        bodyLeanX = 0.18;
      } else if (t < 0.52) {
        const p = (t - 0.14) / 0.38;
        this.tmpLocal.lerpVectors(this.tmpWorld, this.tmpEndWorld, p);
        this.root.worldToLocal(this.tmpLocal);
        this.tmpLocal.y += 0.04;
        armOverride = this.tmpLocal;
        bodyLeanX = 0.24;
        this.action.onProgress?.(p);
      } else {
        this.action.onProgress?.(1.0);
        const done = this.action.onComplete;
        this.action = { kind: 'idle' };
        done?.();
      }
    } else if (this.action.kind === 'eat_bone') {
      this.action.elapsed += dt;
      const t = this.action.elapsed;
      if (t < 0.24) {
        const p = t / 0.24;
        bodyLungeZ = p * 0.42;
        bodyLeanX = p * 0.34;
      } else if (t < 0.84) {
        bodyLungeZ = 0.42;
        bodyLeanX = 0.34 + Math.sin((t - 0.24) * 26) * 0.1;
        const expected = Math.min(3, Math.floor((t - 0.24) / 0.2) + 1);
        while (this.action.chompsFired < expected) {
          this.action.chompsFired++;
          this.action.onBite?.();
        }
      } else if (t < 1.04) {
        const p = 1 - (t - 0.84) / 0.2;
        bodyLungeZ = p * 0.42;
        bodyLeanX = p * 0.34;
      } else {
        const done = this.action.onComplete;
        this.action = { kind: 'idle' };
        done?.();
      }
    }

    const alpha = 1 - Math.exp(-12 * dt);
    this.rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(
      this.rig.bodyGroup.rotation.x,
      bodyLeanX,
      alpha,
    );
    this.rig.bodyGroup.position.z = THREE.MathUtils.lerp(
      this.rig.bodyGroup.position.z,
      bodyLungeZ,
      alpha,
    );

    updateDogProceduralMotion(this.rig, this.animState, dt, elapsedTime, armOverride);
  }
}
