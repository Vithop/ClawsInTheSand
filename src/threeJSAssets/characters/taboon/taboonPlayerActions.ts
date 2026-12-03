import * as THREE from 'three';
import { soundManager } from '../../../audio/soundEffects';
import { type EatAnimCallback } from '../../shared/rigTypes';
import { REST_PAW_LEFT, REST_PAW_RIGHT } from './taboonFpIdle';

export {
  FOREARM_LEN,
  REST_PAW_LEFT,
  REST_PAW_RIGHT,
  SHOULDER_LEFT,
  SHOULDER_RIGHT,
  UPPER_ARM_LEN,
  updateTaboonFpArms,
  updateTaboonFpIdle,
} from './taboonFpIdle';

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
  | 'win_reach'
  | 'win_draw'
  | 'win_return'
  | 'eating_reach'
  | 'eating_pickup'
  | 'eating_chew'
  | 'eating_return'
  | 'kitten_reach'
  | 'kitten_watch';

const _worldTmp = new THREE.Vector3();
const MOUTH_LEFT = new THREE.Vector3(-0.15, 0.42, 0.5);
const MOUTH_RIGHT = new THREE.Vector3(0.15, 0.42, 0.5);
const _grabL = new THREE.Vector3();
const _grabR = new THREE.Vector3();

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
        s.targetPos.set(s.cellWorldPos.x - 0.15, 0.28, s.cellWorldPos.z - 0.15);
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
        s.targetPos.set(s.cellWorldPos.x + 0.15, 0.02, s.cellWorldPos.z + 0.15);
        soundManager.playPawScrape(true);
      }
      return { done: false, resetAfterEat: false };
    }

    case 'stroke1': {
      rig.rightPaw.position.lerpVectors(s.startPos, s.targetPos, progress);
      rig.rightPaw.rotation.z = Math.sin(progress * Math.PI) * 0.2;
      s.drawCallbacks?.onStroke1Progress?.(progress);
      if (s.drawCallbacks?.onParticleEmit && progress > 0.1 && progress < 0.9) {
        const tip = rig.rightPaw.position.clone().add(new THREE.Vector3(0, -0.02, -0.08));
        s.drawCallbacks.onParticleEmit(tip, new THREE.Vector3(1, 0.5, 1).normalize());
      }
      if (progress >= 1) {
        s.phase = 'reposition';
        s.phaseTimer = 0;
        s.phaseDuration = 0.2;
        s.startPos.copy(rig.rightPaw.position);
        s.targetPos.set(s.cellWorldPos.x + 0.15, 0.26, s.cellWorldPos.z - 0.15);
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
        s.targetPos.set(s.cellWorldPos.x - 0.15, 0.02, s.cellWorldPos.z + 0.15);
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

    case 'win_reach': {
      rig.rightPaw.position.lerpVectors(s.startPos, s.targetPos, ease);
      rig.rightPaw.position.y += Math.sin(progress * Math.PI) * 0.28;
      rig.rightPaw.rotation.x = THREE.MathUtils.lerp(-0.08, -0.32, ease);
      rig.setClawExtension(ease);
      if (progress >= 1) {
        s.phase = 'win_draw';
        s.phaseTimer = 0;
        s.phaseDuration = 0.85;
        s.startPos.copy(s.targetPos);
        s.targetPos.set(s.eatTargetPos.x, 0.045, s.eatTargetPos.z + 0.09);
        soundManager.playPawScrape(true);
      }
      return { done: false, resetAfterEat: false };
    }

    case 'win_draw': {
      rig.rightPaw.position.lerpVectors(s.startPos, s.targetPos, ease);
      rig.rightPaw.rotation.x = -0.32;
      rig.rightPaw.rotation.z = Math.sin(ease * Math.PI) * 0.18;
      rig.setClawExtension(1);
      s.drawCallbacks?.onStroke1Progress?.(ease);
      if (s.drawCallbacks?.onParticleEmit && ease > 0.04 && ease < 0.96) {
        const tip = rig.rightPaw.position.clone().add(new THREE.Vector3(0, -0.02, -0.09));
        s.drawCallbacks.onParticleEmit(tip, new THREE.Vector3(0, 0.85, 0.3).normalize());
      }
      if (progress >= 1) {
        s.phase = 'win_return';
        s.phaseTimer = 0;
        s.phaseDuration = 0.36;
        s.startPos.copy(rig.rightPaw.position);
        s.targetPos.copy(REST_PAW_RIGHT);
      }
      return { done: false, resetAfterEat: false };
    }

    case 'win_return': {
      const arcY = Math.sin(progress * Math.PI) * 0.26;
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
      _grabL.set(s.eatTargetPos.x - 0.19, s.eatTargetPos.y + 0.02, s.eatTargetPos.z + 0.04);
      _grabR.set(s.eatTargetPos.x + 0.19, s.eatTargetPos.y + 0.02, s.eatTargetPos.z + 0.04);
      rig.leftPaw.position.lerpVectors(REST_PAW_LEFT, _grabL, ease);
      rig.rightPaw.position.lerpVectors(REST_PAW_RIGHT, _grabR, ease);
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
      _grabL.set(s.eatTargetPos.x - 0.19, s.eatTargetPos.y + 0.02, s.eatTargetPos.z + 0.04);
      _grabR.set(s.eatTargetPos.x + 0.19, s.eatTargetPos.y + 0.02, s.eatTargetPos.z + 0.04);
      rig.leftPaw.position.lerpVectors(_grabL, MOUTH_LEFT, ease);
      rig.rightPaw.position.lerpVectors(_grabR, MOUTH_RIGHT, ease);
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
      rig.leftPaw.position.set(MOUTH_LEFT.x, MOUTH_LEFT.y + bobY, MOUTH_LEFT.z + bobZ);
      rig.rightPaw.position.set(MOUTH_RIGHT.x, MOUTH_RIGHT.y + bobY, MOUTH_RIGHT.z + bobZ);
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
      rig.leftPaw.position.lerpVectors(MOUTH_LEFT, REST_PAW_LEFT, ease);
      rig.rightPaw.position.lerpVectors(MOUTH_RIGHT, REST_PAW_RIGHT, ease);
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
      return { done: progress >= 1, resetAfterEat: progress >= 1 };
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
        s.phaseDuration = 0.42;
      }
      return { done: false, resetAfterEat: false };
    }

    case 'kitten_watch': {
      const nudgeR = new THREE.Vector3(
        s.eatTargetPos.x + 0.14,
        s.eatTargetPos.y + 0.06,
        s.eatTargetPos.z + 0.06
      );
      rig.rightPaw.position.lerpVectors(nudgeR, REST_PAW_RIGHT, ease);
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
