import * as THREE from 'three';

export type AnimationPreset = 'idle' | 'walk' | 'run' | 'scratch' | 'wave' | 'eat';
export type RigPreset = AnimationPreset;

export interface EatAnimCallback {
  onPickup?: () => void;
  onBite?: (biteIndex: number) => void;
  onComplete?: () => void;
  onParticleEmit?: (pos: THREE.Vector3, isSparkle?: boolean) => void;
}

export interface RigJointInfo {
  name: string;
  label: string;
  group: THREE.Object3D;
  defaultRotation: [number, number, number];
  min: [number, number, number];
  max: [number, number, number];
}

export type RigJointDescriptor = RigJointInfo;

export interface RigControllerHandle {
  getRigJoints: () => RigJointInfo[];
  setJointOverride: (name: string, euler: THREE.Euler) => void;
  clearJointOverrides: () => void;
  setScrubPhase: (phase: number | null) => void;
  triggerPreset: (preset: AnimationPreset) => void;
  setAnimationSpeed: (speed: number) => void;
  getAnimationSpeed: () => number;
  triggerPet?: () => void;
}

/**
 * Stores a joint Euler rotation override and immediately applies it to the matching rig joint.
 */
export function setRigJointOverride(
  joints: RigJointInfo[],
  overrides: Map<string, THREE.Euler>,
  name: string,
  euler: THREE.Euler
): boolean {
  overrides.set(name, euler.clone());
  const joint = joints.find((j) => j.name === name);
  if (!joint) return false;
  joint.group.rotation.copy(euler);
  return true;
}

/**
 * Applies all active joint rotation overrides onto their matching rig joints.
 */
export function applyRigJointOverrides(
  joints: RigJointInfo[],
  overrides: Map<string, THREE.Euler>
): void {
  if (overrides.size === 0) return;
  for (const joint of joints) {
    const ov = overrides.get(joint.name);
    if (ov) {
      joint.group.rotation.copy(ov);
    }
  }
}

export interface PoseExportJson {
  character: 'cat' | 'dog';
  timestamp: string;
  speed: number;
  joints: Record<string, [number, number, number]>;
}

const _ikToTarget = new THREE.Vector3();
const _ikDir = new THREE.Vector3();
const _ikPoleProj = new THREE.Vector3();
const _ikBendAxis = new THREE.Vector3();
const _ikUpperDir = new THREE.Vector3();
const _ikXAxis = new THREE.Vector3();
const _ikYAxis = new THREE.Vector3();
const _ikZAxis = new THREE.Vector3();
const _ikMat = new THREE.Matrix4();

/**
 * Analytic 2-bone IK solver.
 * Assumes upperGroup's bone extends along local +Y from 0 to upperLen,
 * and elbowGroup is at (0, upperLen, 0) with lower bone extending along local +Y.
 * All positions and poleDir are in the same parent coordinate space.
 */
export function solveTwoBoneIK(
  shoulderPos: THREE.Vector3,
  targetPos: THREE.Vector3,
  upperLen: number,
  lowerLen: number,
  poleDir: THREE.Vector3,
  upperGroup: THREE.Object3D,
  elbowGroup: THREE.Object3D
): void {
  _ikToTarget.subVectors(targetPos, shoulderPos);
  const rawDist = _ikToTarget.length();
  if (rawDist < 1e-5) return;

  const minDist = Math.abs(upperLen - lowerLen) + 0.002;
  const maxDist = upperLen + lowerLen - 0.002;
  const dist = THREE.MathUtils.clamp(rawDist, minDist, maxDist);

  _ikDir.copy(_ikToTarget).divideScalar(rawDist);

  const cosAlpha = THREE.MathUtils.clamp(
    (upperLen * upperLen + dist * dist - lowerLen * lowerLen) / (2 * upperLen * dist),
    -1,
    1
  );
  const alpha = Math.acos(cosAlpha);

  const cosBeta = THREE.MathUtils.clamp(
    (upperLen * upperLen + lowerLen * lowerLen - dist * dist) / (2 * upperLen * lowerLen),
    -1,
    1
  );
  const elbowBend = Math.PI - Math.acos(cosBeta);

  // Project poleDir onto plane perpendicular to _ikDir
  _ikPoleProj.copy(poleDir).addScaledVector(_ikDir, -poleDir.dot(_ikDir));
  if (_ikPoleProj.lengthSq() < 1e-6) {
    // Fallback perpendicular vector
    if (Math.abs(_ikDir.y) < 0.9) {
      _ikPoleProj.set(0, 1, 0).addScaledVector(_ikDir, -_ikDir.y);
    } else {
      _ikPoleProj.set(1, 0, 0).addScaledVector(_ikDir, -_ikDir.x);
    }
  }
  _ikPoleProj.normalize();

  // Rotating _ikDir around _ikBendAxis by +alpha moves it toward _ikPoleProj
  _ikBendAxis.crossVectors(_ikDir, _ikPoleProj).normalize();
  _ikUpperDir.copy(_ikDir).applyAxisAngle(_ikBendAxis, alpha).normalize();

  _ikYAxis.copy(_ikUpperDir);
  _ikXAxis.copy(_ikBendAxis);
  _ikZAxis.crossVectors(_ikXAxis, _ikYAxis).normalize();

  _ikMat.makeBasis(_ikXAxis, _ikYAxis, _ikZAxis);
  upperGroup.position.copy(shoulderPos);
  upperGroup.quaternion.setFromRotationMatrix(_ikMat);

  // Elbow bends back toward target around local +X
  elbowGroup.position.set(0, upperLen, 0);
  elbowGroup.rotation.set(-elbowBend, 0, 0);
}
