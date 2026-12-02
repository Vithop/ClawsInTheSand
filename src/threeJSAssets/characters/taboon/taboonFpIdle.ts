import * as THREE from 'three';
import { solveTwoBoneIK } from '../../shared/rigTypes';
import type { TaboonFpRig, TaboonFpState } from './taboonPlayerActions';

export const UPPER_ARM_LEN = 0.27;
export const FOREARM_LEN = 0.29;
export const REST_PAW_LEFT = new THREE.Vector3(-0.46, 0.06, 0.34);
export const REST_PAW_RIGHT = new THREE.Vector3(0.46, 0.06, 0.34);
export const SHOULDER_LEFT = new THREE.Vector3(-0.38, 0.28, 0.78);
export const SHOULDER_RIGHT = new THREE.Vector3(0.38, 0.28, 0.78);

const _wristTarget = new THREE.Vector3();
const _wristOffset = new THREE.Vector3(0, 0.045, 0.05);
const _poleRight = new THREE.Vector3(-0.14, -0.42, 0.5);
const _poleLeft = new THREE.Vector3(0.14, -0.42, 0.5);

function applyLimbStretch(limb: THREE.Group, stretch: number): void {
  const thin = 1 / Math.pow(stretch, 0.35);
  limb.children.forEach((child, i) => {
    if (i === 0) {
      child.scale.set(thin, stretch, thin);
    } else if (i >= 1 && child instanceof THREE.Mesh) {
      if (child.userData.baseY === undefined) child.userData.baseY = child.position.y;
      child.position.y = (child.userData.baseY as number) * stretch;
      child.scale.set(thin, thin, thin);
    }
  });
}

function solveStretchyArm(
  shoulder: THREE.Vector3,
  paw: THREE.Group,
  pole: THREE.Vector3,
  upper: THREE.Group,
  elbow: THREE.Group,
  forearm: THREE.Group
): void {
  _wristTarget.copy(paw.position).add(_wristOffset);
  const dist = _wristTarget.distanceTo(shoulder);
  const stretch = Math.max(1, dist / ((UPPER_ARM_LEN + FOREARM_LEN) * 0.97));
  solveTwoBoneIK(
    shoulder,
    _wristTarget,
    UPPER_ARM_LEN * stretch,
    FOREARM_LEN * stretch,
    pole,
    upper,
    elbow
  );
  applyLimbStretch(upper, stretch);
  applyLimbStretch(forearm, stretch);
}

export function updateTaboonFpArms(rig: TaboonFpRig): void {
  solveStretchyArm(
    SHOULDER_RIGHT,
    rig.rightPaw,
    _poleRight,
    rig.rightUpperArm,
    rig.rightElbow,
    rig.rightForearm
  );
  solveStretchyArm(
    SHOULDER_LEFT,
    rig.leftPaw,
    _poleLeft,
    rig.leftUpperArm,
    rig.leftElbow,
    rig.leftForearm
  );
}

function animateToeBeans(toes: THREE.Group[], totalTime: number, isWaving: boolean): void {
  toes.forEach((toe, idx) => {
    const baseY = (toe.userData.baseY as number) ?? toe.position.y;
    if (toe.userData.baseY === undefined) toe.userData.baseY = baseY;
    if (isWaving) {
      const wiggle = Math.sin(totalTime * 22 + idx * 1.1);
      toe.position.y = baseY + Math.max(0, wiggle) * 0.008;
      toe.rotation.x = wiggle * 0.25;
    } else {
      toe.position.y = baseY;
      toe.rotation.x = 0;
    }
  });
}

/**
 * Updates first-person Taboon foreground paws during idle hovering and happy pet waves.
 */
export function updateTaboonFpIdle(
  rig: TaboonFpRig,
  s: TaboonFpState,
  clampedDt: number,
  totalTime: number
): void {
  const breath = Math.sin(totalTime * 2.5) * 0.01;
  if (s.happyWaveTimer > 0) {
    s.happyWaveTimer = Math.max(0, s.happyWaveTimer - clampedDt);
  }

  const isWaving = s.happyWaveTimer > 0;
  const waveEnv = isWaving ? Math.sin((s.happyWaveTimer / 0.85) * Math.PI) : 0;
  const waveOffset = isWaving ? Math.sin(s.happyWaveTimer * 22) * 0.08 : 0;
  const waveLift = waveEnv * 0.16;
  const beanPeekPitch = waveEnv * 0.42;

  if (s.isTracking) {
    const t = 1 - Math.exp(-15 * clampedDt);
    rig.rightPaw.position.lerp(s.targetTrackPos, t);
    rig.rightPaw.position.y += breath * 0.3 + waveLift * 0.45;

    if (clampedDt > 0.0001) {
      const instVelX = (rig.rightPaw.position.x - s.prevTrackPos.x) / clampedDt;
      const instVelZ = (rig.rightPaw.position.z - s.prevTrackPos.z) / clampedDt;
      s.trackVelX = THREE.MathUtils.lerp(s.trackVelX, instVelX, t);
      s.trackVelZ = THREE.MathUtils.lerp(s.trackVelZ, instVelZ, t);
    }
    s.prevTrackPos.copy(rig.rightPaw.position);

    const dx = s.lastHoverPoint.x - rig.rightPaw.position.x;
    const dz = s.lastHoverPoint.z - rig.rightPaw.position.z;
    const targetAngleY = Math.atan2(dx, -dz) * 0.65;
    const reachDepth = Math.min(1, Math.abs(rig.rightPaw.position.z - REST_PAW_RIGHT.z) / 0.8);
    const velocityPitch = THREE.MathUtils.clamp(-s.trackVelZ * 0.04, -0.14, 0.14);
    const velocityRoll = THREE.MathUtils.clamp(-s.trackVelX * 0.08, -0.22, 0.22);
    const targetAngleX =
      THREE.MathUtils.lerp(-0.08, -0.25, reachDepth) + velocityPitch + beanPeekPitch;
    const targetAngleZ = (rig.rightPaw.position.x - REST_PAW_RIGHT.x) * 0.22 + velocityRoll;

    rig.rightPaw.rotation.y = THREE.MathUtils.lerp(rig.rightPaw.rotation.y, targetAngleY, t);
    rig.rightPaw.rotation.x = THREE.MathUtils.lerp(rig.rightPaw.rotation.x, targetAngleX, t);
    rig.rightPaw.rotation.z = THREE.MathUtils.lerp(rig.rightPaw.rotation.z, targetAngleZ, t);

    const targetClawExt = s.isHoveringCell
      ? 0.85
      : Math.min(0.45, Math.abs(rig.rightPaw.position.z - REST_PAW_RIGHT.z) * 0.5);
    s.currentClawExt = THREE.MathUtils.lerp(s.currentClawExt, targetClawExt, t);
    rig.setClawExtension(s.currentClawExt);

    const shiftX = (rig.rightPaw.position.x - REST_PAW_RIGHT.x) * 0.05;
    const shiftZ = (rig.rightPaw.position.z - REST_PAW_RIGHT.z) * 0.04;
    rig.leftPaw.position.set(
      REST_PAW_LEFT.x - shiftX + waveOffset,
      REST_PAW_LEFT.y + breath + waveLift,
      REST_PAW_LEFT.z - shiftZ
    );
    rig.leftPaw.rotation.x = -0.05 + beanPeekPitch;
    rig.leftPaw.rotation.z = waveOffset * 2.2;
  } else {
    const t = 1 - Math.exp(-9 * clampedDt);
    s.trackVelX = THREE.MathUtils.lerp(s.trackVelX, 0, t);
    s.trackVelZ = THREE.MathUtils.lerp(s.trackVelZ, 0, t);
    rig.rightPaw.position.lerp(REST_PAW_RIGHT, t);
    s.prevTrackPos.copy(rig.rightPaw.position);
    rig.rightPaw.position.y = REST_PAW_RIGHT.y + breath + waveLift * 0.6;
    rig.rightPaw.rotation.x = THREE.MathUtils.lerp(
      rig.rightPaw.rotation.x,
      -0.05 + beanPeekPitch,
      t
    );
    rig.rightPaw.rotation.y = THREE.MathUtils.lerp(rig.rightPaw.rotation.y, 0, t);
    rig.rightPaw.rotation.z = THREE.MathUtils.lerp(rig.rightPaw.rotation.z, waveOffset * 1.8, t);

    s.currentClawExt = THREE.MathUtils.lerp(s.currentClawExt, isWaving ? 0.45 : 0, t);
    rig.setClawExtension(s.currentClawExt);

    rig.leftPaw.position.lerp(REST_PAW_LEFT, t);
    rig.leftPaw.position.x += waveOffset;
    rig.leftPaw.position.y = REST_PAW_LEFT.y + breath + waveLift;
    rig.leftPaw.rotation.x = -0.05 + beanPeekPitch;
    rig.leftPaw.rotation.z = waveOffset * 2.2;
  }

  animateToeBeans(rig.rightToes, totalTime, isWaving);
  animateToeBeans(rig.leftToes, totalTime + 0.4, isWaving);
}
