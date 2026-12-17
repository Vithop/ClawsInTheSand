import * as THREE from 'three';

export type AnimationPreset = 'idle' | 'walk' | 'run' | 'scratch' | 'wave' | 'eat';

export interface RigJointInfo {
  id: string;
  label: string;
  object: THREE.Object3D;
  defaultRotation: [number, number, number];
  minRotation?: [number, number, number];
  maxRotation?: [number, number, number];
}

export interface RigControllerHandle {
  readonly id: string;
  readonly name: string;
  readonly root: THREE.Object3D;
  getJoints(): readonly RigJointInfo[];
  getActivePreset(): AnimationPreset;
  setPreset(preset: AnimationPreset): void;
  setManualOverride(enabled: boolean): void;
  resetPose(): void;
  update(dt: number, elapsedTime: number): void;
  exportPoseJson(): Record<string, [number, number, number]>;
}

// Module-scoped scratch math objects for strictly allocation-free 2-bone IK solving
const _toTarget = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _poleProj = new THREE.Vector3();
const _side = new THREE.Vector3();
const _bendAxis = new THREE.Vector3();
const _upperDir = new THREE.Vector3();
const _upperForward = new THREE.Vector3();
const _basisMat = new THREE.Matrix4();
const _targetQuat = new THREE.Quaternion();
const _parentInvQuat = new THREE.Quaternion();
const _localUpperQuat = new THREE.Quaternion();

export interface TwoBoneIKResult {
  stretchRatio: number;
  reachedDistance: number;
  elbowBendRad: number;
}

const _ikResult: TwoBoneIKResult = {
  stretchRatio: 1,
  reachedDistance: 0,
  elbowBendRad: 0,
};

/**
 * Allocation-free analytic 2-bone IK solver using the Law of Cosines.
 * Convention:
 * - `upper` bone extends along its local `+Y` axis by `upperLen`.
 * - `lower` bone is a child of `upper` placed at `(0, upperLen, 0)` and extends along local `+Y` by `lowerLen`.
 * - Elbow bends around local `+X` (`lower.rotation.set(-elbowBend, 0, 0)`).
 * - `targetLocal` and `poleLocal` are in `upper.parent`'s local coordinate space.
 * - Optional `maxStretch` (> 1.0) allows stretchy cartoon limbs while returning `stretchRatio`.
 */
export function solveTwoBoneIK(
  upper: THREE.Object3D,
  lower: THREE.Object3D,
  targetLocal: THREE.Vector3,
  poleLocal: THREE.Vector3,
  upperLen: number,
  lowerLen: number,
  maxStretch = 1.0,
): TwoBoneIKResult {
  _toTarget.subVectors(targetLocal, upper.position);
  const rawDist = _toTarget.length();
  const minDist = Math.max(0.001, Math.abs(upperLen - lowerLen) + 0.001);
  const restMax = upperLen + lowerLen - 0.0005;
  const maxDist = restMax * Math.max(1.0, maxStretch);

  let effectiveUpper = upperLen;
  let effectiveLower = lowerLen;
  let stretchRatio = 1.0;

  let clampedDist = Math.max(minDist, Math.min(maxDist, rawDist));
  if (rawDist > restMax && maxStretch > 1.0) {
    stretchRatio = clampedDist / restMax;
    effectiveUpper = upperLen * stretchRatio;
    effectiveLower = lowerLen * stretchRatio;
    clampedDist = Math.min(clampedDist, effectiveUpper + effectiveLower - 0.0005);
  }

  if (rawDist < 1e-5) {
    _dir.set(0, -1, 0);
  } else {
    _dir.copy(_toTarget).divideScalar(rawDist);
  }

  // Law of cosines for shoulder angle and interior elbow bend
  const cosShoulder = THREE.MathUtils.clamp(
    (effectiveUpper * effectiveUpper +
      clampedDist * clampedDist -
      effectiveLower * effectiveLower) /
      (2 * effectiveUpper * clampedDist),
    -1,
    1,
  );
  const shoulderAngle = Math.acos(cosShoulder);

  const cosElbow = THREE.MathUtils.clamp(
    (effectiveUpper * effectiveUpper +
      effectiveLower * effectiveLower -
      clampedDist * clampedDist) /
      (2 * effectiveUpper * effectiveLower),
    -1,
    1,
  );
  const elbowBend = Math.PI - Math.acos(cosElbow);

  // Project pole vector onto plane perpendicular to target direction
  _poleProj.copy(poleLocal).addScaledVector(_dir, -poleLocal.dot(_dir));
  if (_poleProj.lengthSq() < 1e-6) {
    _poleProj.set(0, 1, 0).addScaledVector(_dir, -_dir.y);
    if (_poleProj.lengthSq() < 1e-6) {
      _poleProj.set(0, 0, 1).addScaledVector(_dir, -_dir.z);
    }
  }
  _poleProj.normalize();

  // Compute upper bone direction rotated toward pole by shoulderAngle
  _upperDir
    .copy(_dir)
    .multiplyScalar(Math.cos(shoulderAngle))
    .addScaledVector(_poleProj, Math.sin(shoulderAngle))
    .normalize();

  // Local +X = bend axis perpendicular to target & pole plane
  _bendAxis.crossVectors(_poleProj, _dir);
  if (_bendAxis.lengthSq() < 1e-6) {
    _bendAxis.set(1, 0, 0);
  } else {
    _bendAxis.normalize();
  }

  // Local +Z = side X upperDir so right-handed orthonormal frame (X=_bendAxis, Y=_upperDir, Z=_upperForward)
  _upperForward.crossVectors(_bendAxis, _upperDir).normalize();
  _side.crossVectors(_upperDir, _upperForward).normalize();

  _basisMat.makeBasis(_side, _upperDir, _upperForward);
  _targetQuat.setFromRotationMatrix(_basisMat);

  upper.quaternion.copy(_targetQuat);
  lower.position.set(0, upperLen, 0);
  lower.rotation.set(-elbowBend, 0, 0);

  _ikResult.stretchRatio = stretchRatio;
  _ikResult.reachedDistance = clampedDist;
  _ikResult.elbowBendRad = elbowBend;
  return _ikResult;
}

/**
 * Helper to transform a world-space point into an object's parent space without allocations.
 */
export function worldToParentLocal(
  parent: THREE.Object3D,
  worldPoint: THREE.Vector3,
  out: THREE.Vector3,
): THREE.Vector3 {
  out.copy(worldPoint);
  parent.worldToLocal(out);
  return out;
}

/**
 * Helper to smoothly slerp an object's quaternion toward a target orientation.
 */
export function dampQuaternion(
  current: THREE.Quaternion,
  target: THREE.Quaternion,
  lambda: number,
  dt: number,
): void {
  const alpha = 1 - Math.exp(-lambda * dt);
  current.slerp(target, alpha);
}

export function resetParentQuatScratch(): void {
  _parentInvQuat.identity();
  _localUpperQuat.identity();
}
