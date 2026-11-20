import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { type EatAnimCallback, solveTwoBoneIK } from './rigTypes';

export interface DrawAnimCallback {
  onStroke1Progress?: (progress: number) => void;
  onStroke2Progress?: (progress: number) => void;
  onComplete?: () => void;
  onParticleEmit?: (pos: THREE.Vector3, dir: THREE.Vector3) => void;
}

export type TaboonFpPhase =
  | 'idle'
  | 'lifting'
  | 'reaching'
  | 'stroke1'
  | 'reposition'
  | 'stroke2'
  | 'returning'
  | 'eating_reach'
  | 'eating_pickup'
  | 'eating_chew'
  | 'eating_return'
  | 'kitten_reach'
  | 'kitten_watch';

export const UPPER_ARM_LEN = 0.36;
export const FOREARM_LEN = 0.38;
export const REST_PAW_LEFT = new THREE.Vector3(-0.68, 0.08, 0.48);
export const REST_PAW_RIGHT = new THREE.Vector3(0.68, 0.08, 0.48);
export const SHOULDER_LEFT = new THREE.Vector3(-0.56, 0.38, 1.08);
export const SHOULDER_RIGHT = new THREE.Vector3(0.56, 0.38, 1.08);

const _wristTarget = new THREE.Vector3();
const _wristOffset = new THREE.Vector3(0, 0.06, 0.07);
const _poleRight = new THREE.Vector3(-0.18, -0.55, 0.65);
const _poleLeft = new THREE.Vector3(0.18, -0.55, 0.65);
const _worldTmp = new THREE.Vector3();

export interface TaboonFpRig {
  leftPaw: THREE.Group;
  rightPaw: THREE.Group;
  leftUpperArm: THREE.Group;
  leftElbow: THREE.Group;
  leftForearm: THREE.Group;
  rightUpperArm: THREE.Group;
  rightElbow: THREE.Group;
  rightForearm: THREE.Group;
  leftToes: THREE.Group[];
  rightToes: THREE.Group[];
  torsoGroup: THREE.Group;
  tailBase: THREE.Group;
  tailMid1: THREE.Group;
  tailMid2: THREE.Group;
  tailTip: THREE.Group;
  setClawExtension: (t: number) => void;
}

export interface TaboonFpState {
  phase: TaboonFpPhase;
  phaseTimer: number;
  phaseDuration: number;
  startPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  cellWorldPos: THREE.Vector3;
  targetTrackPos: THREE.Vector3;
  lastHoverPoint: THREE.Vector3;
  prevTrackPos: THREE.Vector3;
  isTracking: boolean;
  isHoveringCell: boolean;
  currentClawExt: number;
  happyWaveTimer: number;
  trackVelX: number;
  trackVelZ: number;
  drawCallbacks: DrawAnimCallback | null;
  eatCallbacks: EatAnimCallback | null;
  eatTargetPos: THREE.Vector3;
  eatPickupFired: boolean;
  eatBiteIndex: number;
}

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

/**
 * Steps first-person scratch X & souvenir eating paw phases. Returns true on completion.
 */
export function stepTaboonFpAction(
  rig: TaboonFpRig,
  s: TaboonFpState
): { done: boolean; resetAfterEat: boolean } {
  const progress = Math.min(1, s.phaseTimer / Math.max(s.phaseDuration, 0.001));
  const ease = progress * progress * (3 - 2 * progress);

  switch (s.phase) {
    case 'lifting': {
      rig.rightPaw.position.lerpVectors(s.startPos, s.targetPos, ease);
      rig.rightPaw.rotation.x = THREE.MathUtils.lerp(-0.08, -0.25, ease);
      rig.setClawExtension(ease * 0.5);
      if (progress >= 1) {
        s.phase = 'reaching';
        s.phaseTimer = 0;
        s.phaseDuration = 0.28;
        s.startPos.copy(rig.rightPaw.position);
        s.targetPos.set(s.cellWorldPos.x - 0.22, 0.35, s.cellWorldPos.z - 0.22);
      }
      return { done: false, resetAfterEat: false };
    }

    case 'reaching': {
      rig.rightPaw.position.lerpVectors(s.startPos, s.targetPos, ease);
      rig.setClawExtension(0.5 + ease * 0.5);
      if (progress >= 1) {
        s.phase = 'stroke1';
        s.phaseTimer = 0;
        s.phaseDuration = 0.4;
        s.startPos.copy(rig.rightPaw.position);
        s.targetPos.set(s.cellWorldPos.x + 0.22, 0.02, s.cellWorldPos.z + 0.22);
        soundManager.playPawScrape(true);
      }
      return { done: false, resetAfterEat: false };
    }

    case 'stroke1': {
      rig.rightPaw.position.lerpVectors(s.startPos, s.targetPos, progress);
      rig.rightPaw.rotation.z = Math.sin(progress * Math.PI) * 0.2;
      s.drawCallbacks?.onStroke1Progress?.(progress);
      if (s.drawCallbacks?.onParticleEmit && progress > 0.1 && progress < 0.9) {
        const tip = rig.rightPaw.position.clone().add(new THREE.Vector3(0, -0.02, -0.1));
        s.drawCallbacks.onParticleEmit(tip, new THREE.Vector3(1, 0.5, 1).normalize());
      }
      if (progress >= 1) {
        s.phase = 'reposition';
        s.phaseTimer = 0;
        s.phaseDuration = 0.2;
        s.startPos.copy(rig.rightPaw.position);
        s.targetPos.set(s.cellWorldPos.x + 0.22, 0.32, s.cellWorldPos.z - 0.22);
      }
      return { done: false, resetAfterEat: false };
    }

    case 'reposition': {
      rig.rightPaw.position.lerpVectors(s.startPos, s.targetPos, ease);
      rig.rightPaw.rotation.z = THREE.MathUtils.lerp(0.2, 0, ease);
      if (progress >= 1) {
        s.phase = 'stroke2';
        s.phaseTimer = 0;
        s.phaseDuration = 0.4;
        s.startPos.copy(rig.rightPaw.position);
        s.targetPos.set(s.cellWorldPos.x - 0.22, 0.02, s.cellWorldPos.z + 0.22);
        soundManager.playPawScrape(true);
      }
      return { done: false, resetAfterEat: false };
    }

    case 'stroke2': {
      rig.rightPaw.position.lerpVectors(s.startPos, s.targetPos, progress);
      rig.rightPaw.rotation.z = -Math.sin(progress * Math.PI) * 0.2;
      s.drawCallbacks?.onStroke2Progress?.(progress);
      if (s.drawCallbacks?.onParticleEmit && progress > 0.1 && progress < 0.9) {
        const tip = rig.rightPaw.position.clone().add(new THREE.Vector3(0, -0.02, -0.1));
        s.drawCallbacks.onParticleEmit(tip, new THREE.Vector3(-1, 0.5, 1).normalize());
      }
      if (progress >= 1) {
        s.phase = 'returning';
        s.phaseTimer = 0;
        s.phaseDuration = 0.35;
        s.startPos.copy(rig.rightPaw.position);
        s.targetPos.copy(REST_PAW_RIGHT);
      }
      return { done: false, resetAfterEat: false };
    }

    case 'returning': {
      const arcY = Math.sin(progress * Math.PI) * 0.25;
      rig.rightPaw.position.lerpVectors(s.startPos, s.targetPos, ease);
      rig.rightPaw.position.y += arcY;
      rig.rightPaw.rotation.set(-0.05, 0, 0);
      rig.setClawExtension(1 - ease);
      if (progress >= 1) {
        s.phase = 'idle';
        rig.rightPaw.position.copy(REST_PAW_RIGHT);
        s.prevTrackPos.copy(REST_PAW_RIGHT);
        rig.setClawExtension(0);
        return { done: true, resetAfterEat: false };
      }
      return { done: false, resetAfterEat: false };
    }

    case 'eating_reach': {
      const grabL = new THREE.Vector3(
        s.eatTargetPos.x - 0.19,
        s.eatTargetPos.y + 0.02,
        s.eatTargetPos.z + 0.04
      );
      const grabR = new THREE.Vector3(
        s.eatTargetPos.x + 0.19,
        s.eatTargetPos.y + 0.02,
        s.eatTargetPos.z + 0.04
      );
      rig.leftPaw.position.lerpVectors(REST_PAW_LEFT, grabL, ease);
      rig.rightPaw.position.lerpVectors(REST_PAW_RIGHT, grabR, ease);
      rig.leftPaw.rotation.set(
        THREE.MathUtils.lerp(0, 0.2, ease),
        0,
        THREE.MathUtils.lerp(0, -0.25, ease)
      );
      rig.rightPaw.rotation.set(
        THREE.MathUtils.lerp(0, 0.2, ease),
        0,
        THREE.MathUtils.lerp(0, 0.25, ease)
      );
      rig.setClawExtension(ease * 0.35);
      if (progress >= 1) {
        s.phase = 'eating_pickup';
        s.phaseTimer = 0;
        s.phaseDuration = 0.42;
      }
      return { done: false, resetAfterEat: false };
    }

    case 'eating_pickup': {
      const grabL = new THREE.Vector3(
        s.eatTargetPos.x - 0.19,
        s.eatTargetPos.y + 0.02,
        s.eatTargetPos.z + 0.04
      );
      const grabR = new THREE.Vector3(
        s.eatTargetPos.x + 0.19,
        s.eatTargetPos.y + 0.02,
        s.eatTargetPos.z + 0.04
      );
      const mouthL = new THREE.Vector3(-0.21, 0.54, 0.68);
      const mouthR = new THREE.Vector3(0.21, 0.54, 0.68);
      rig.leftPaw.position.lerpVectors(grabL, mouthL, ease);
      rig.rightPaw.position.lerpVectors(grabR, mouthR, ease);
      rig.leftPaw.rotation.set(
        THREE.MathUtils.lerp(0.2, -0.35, ease),
        0,
        THREE.MathUtils.lerp(-0.25, -0.38, ease)
      );
      rig.rightPaw.rotation.set(
        THREE.MathUtils.lerp(0.2, -0.35, ease),
        0,
        THREE.MathUtils.lerp(0.25, 0.38, ease)
      );
      if (!s.eatPickupFired && progress >= 0.15) {
        s.eatPickupFired = true;
        rig.rightPaw.updateMatrixWorld(true);
        s.eatCallbacks?.onPickup?.();
      }
      if (progress >= 1) {
        s.phase = 'eating_chew';
        s.phaseTimer = 0;
        s.phaseDuration = 0.95;
      }
      return { done: false, resetAfterEat: false };
    }

    case 'eating_chew': {
      const bobY = Math.sin(progress * Math.PI * 6) * 0.032;
      const bobZ = Math.cos(progress * Math.PI * 6) * 0.022;
      rig.leftPaw.position.set(-0.21, 0.54 + bobY, 0.68 + bobZ);
      rig.rightPaw.position.set(0.21, 0.54 + bobY, 0.68 + bobZ);
      rig.leftPaw.rotation.set(-0.35 + Math.sin(progress * Math.PI * 6) * 0.1, 0, -0.38);
      rig.rightPaw.rotation.set(-0.35 + Math.sin(progress * Math.PI * 6) * 0.1, 0, 0.38);

      const targetBite = Math.floor(progress * 3);
      if (targetBite > s.eatBiteIndex && s.eatBiteIndex < 3) {
        s.eatCallbacks?.onBite?.(s.eatBiteIndex);
        if (s.eatCallbacks?.onParticleEmit) {
          rig.rightPaw.getWorldPosition(_worldTmp);
          s.eatCallbacks.onParticleEmit(_worldTmp.clone(), true);
        }
        s.eatBiteIndex = targetBite;
      }
      if (progress >= 1) {
        s.phase = 'eating_return';
        s.phaseTimer = 0;
        s.phaseDuration = 0.35;
      }
      return { done: false, resetAfterEat: false };
    }

    case 'eating_return': {
      const mouthL = new THREE.Vector3(-0.21, 0.54, 0.68);
      const mouthR = new THREE.Vector3(0.21, 0.54, 0.68);
      rig.leftPaw.position.lerpVectors(mouthL, REST_PAW_LEFT, ease);
      rig.rightPaw.position.lerpVectors(mouthR, REST_PAW_RIGHT, ease);
      rig.leftPaw.rotation.set(
        THREE.MathUtils.lerp(-0.35, 0, ease),
        0,
        THREE.MathUtils.lerp(-0.38, 0, ease)
      );
      rig.rightPaw.rotation.set(
        THREE.MathUtils.lerp(-0.35, 0, ease),
        0,
        THREE.MathUtils.lerp(0.38, 0, ease)
      );
      rig.setClawExtension(0);
      if (progress >= 1) {
        return { done: true, resetAfterEat: true };
      }
      return { done: false, resetAfterEat: false };
    }

    case 'kitten_reach': {
      const nudgeR = new THREE.Vector3(
        s.eatTargetPos.x + 0.14,
        s.eatTargetPos.y + 0.06,
        s.eatTargetPos.z + 0.06
      );
      rig.rightPaw.position.lerpVectors(REST_PAW_RIGHT, nudgeR, ease);
      rig.rightPaw.rotation.set(THREE.MathUtils.lerp(-0.05, 0.18, ease), 0, 0);
      rig.setClawExtension(0);
      if (!s.eatPickupFired && progress >= 0.85) {
        s.eatPickupFired = true;
        s.eatCallbacks?.onPickup?.();
      }
      if (progress >= 1) {
        s.phase = 'kitten_watch';
        s.phaseTimer = 0;
        s.phaseDuration = 1.45;
      }
      return { done: false, resetAfterEat: false };
    }

    case 'kitten_watch': {
      const nudgeR = new THREE.Vector3(
        s.eatTargetPos.x + 0.14,
        s.eatTargetPos.y + 0.06,
        s.eatTargetPos.z + 0.06
      );
      const returnT = Math.min(1, progress / 0.35);
      const returnEase = returnT * returnT * (3 - 2 * returnT);
      rig.rightPaw.position.lerpVectors(nudgeR, REST_PAW_RIGHT, returnEase);
      const happyBounce = Math.sin(progress * Math.PI * 5) * 0.04 * (1 - progress);
      rig.rightPaw.position.y += Math.max(0, happyBounce);
      rig.leftPaw.position.y = REST_PAW_LEFT.y + Math.max(0, -happyBounce);
      rig.rightPaw.rotation.set(-0.05, 0, 0);
      if (progress >= 1) {
        return { done: true, resetAfterEat: true };
      }
      return { done: false, resetAfterEat: false };
    }

    default:
      return { done: false, resetAfterEat: false };
  }
}
