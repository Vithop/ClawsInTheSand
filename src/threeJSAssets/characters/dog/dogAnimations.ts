import * as THREE from 'three';
import { solveTwoBoneIK } from '../../shared/rigTypes';
import type { DogRigParts } from './dogMeshBuilder';

const DOG_ARM_REST_LOCAL = new THREE.Vector3(0.145, 0.045, 0.22);
const DOG_ARM_POLE_LOCAL = new THREE.Vector3(0.28, 0.32, 0.05);

export interface DogAnimState {
  isThreatened: boolean;
  petHopTimer: number;
  headTargetYaw: number;
  headTargetTilt: number;
  headYaw: number;
  headTilt: number;
  armTargetLocal: THREE.Vector3;
}

/**
 * Updates Buster's expressive procedural animations:
 * - Panting pink tongue: 1.088 * (1 + sin(4t) * 0.15)
 * - 3-segment phase-lagged tail: 7.5 idle / 13.5 threat / 18 petted
 * - Cursor head tracking: yaw +-0.32, tilt +-0.18
 * - Floppy ear perk & bounce
 * - Half-sine pet hop (0.12m)
 * - 2-bone IK right paw reach
 */
export function updateDogProceduralMotion(
  rig: DogRigParts,
  state: DogAnimState,
  dt: number,
  elapsedTime: number,
  armTargetOverride: THREE.Vector3 | null,
): void {
  // 1. Panting tongue
  const pantScaleY = 1.088 * (1 + Math.sin(elapsedTime * 4.0) * 0.15);
  rig.tongue.scale.set(1, pantScaleY, 1);

  // 2. 3-segment phase-lagged tail wag (7.5 idle / 13.5 threat / 18 petted)
  const wagFreq = state.petHopTimer > 0 ? 18.0 : state.isThreatened ? 13.5 : 7.5;
  const wagAmp = state.petHopTimer > 0 ? 0.44 : state.isThreatened ? 0.34 : 0.22;
  for (let i = 0; i < 3; i++) {
    const phaseLag = i * 0.55;
    rig.tailSegments[i].rotation.z =
      Math.sin(elapsedTime * wagFreq - phaseLag) * wagAmp * (1 + i * 0.18);
  }

  // 3. Pet hop (half-sine 0.12m) & gentle breathing bob
  let hopY = 0;
  if (state.petHopTimer > 0) {
    state.petHopTimer = Math.max(0, state.petHopTimer - dt);
    const p = 1 - state.petHopTimer / 0.55;
    hopY = Math.sin(Math.min(1, Math.max(0, p)) * Math.PI) * 0.12;
  }
  const breatheY = Math.sin(elapsedTime * 2.5) * 0.008;
  rig.bodyGroup.position.y = hopY + breatheY;

  // 4. Cursor head tracking (yaw +-0.32, tilt +-0.18)
  const alpha = 1 - Math.exp(-8.5 * dt);
  state.headYaw = THREE.MathUtils.lerp(
    state.headYaw,
    THREE.MathUtils.clamp(state.headTargetYaw, -0.32, 0.32),
    alpha,
  );
  state.headTilt = THREE.MathUtils.lerp(
    state.headTilt,
    THREE.MathUtils.clamp(state.headTargetTilt, -0.18, 0.18),
    alpha,
  );
  rig.headGroup.rotation.set(
    0.08 + Math.sin(elapsedTime * 1.6) * 0.03,
    state.headYaw,
    state.headTilt,
  );

  // 5. Floppy retriever ear perk on threat / bounce on hop
  const earPerk = state.isThreatened ? 0.22 : 0;
  const earBounce = hopY * 2.4 + Math.sin(elapsedTime * 3.1) * 0.04;
  rig.leftEar.rotation.z = -0.06 - earPerk - earBounce;
  rig.rightEar.rotation.z = 0.06 + earPerk + earBounce;

  // 6. 2-bone IK right stamping arm
  const desiredArm = armTargetOverride ?? DOG_ARM_REST_LOCAL;
  state.armTargetLocal.lerp(desiredArm, 1 - Math.exp(-16 * dt));
  solveTwoBoneIK(
    rig.rightArmUpper,
    rig.rightArmLower,
    state.armTargetLocal,
    DOG_ARM_POLE_LOCAL,
    rig.armUpperLen,
    rig.armLowerLen,
    2.6,
  );
}
