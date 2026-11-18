import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { type EatAnimCallback } from './rigTypes';
import { applyTaboonRunGait, type TaboonAnimRig, updateTaboonIdleMotion } from './taboonAnimations';
import { type TaboonCharacter } from './taboonCharacter';

export interface DrawAnimCallback {
  onStroke1Progress?: (progress: number) => void;
  onStroke2Progress?: (progress: number) => void;
  onComplete?: () => void;
  onParticleEmit?: (pos: THREE.Vector3, dir: THREE.Vector3) => void;
}

export type TaboonPlayerPhase =
  | 'idle'
  | 'walk_to_cell'
  | 'scratch_lift'
  | 'scratch_stroke1'
  | 'scratch_reposition'
  | 'scratch_stroke2'
  | 'walk_back'
  | 'eating_walk_to'
  | 'eating_reach'
  | 'eating_chew'
  | 'eating_walk_back';

export const TABOON_REST_POS = new THREE.Vector3(-1.12, 0, -0.26);
export const TABOON_REST_YAW = 1.25;
export const TABOON_SCALE = 1.05;
const CROUCH_SHOULDER_LOCAL = new THREE.Vector3(0.095, 0.23, 0.19);
const MAX_LOCAL_REACH = 0.285;

const _tmpWorld = new THREE.Vector3();
const _tmpLocal = new THREE.Vector3();

export interface TaboonPlayerMotionState {
  phase: TaboonPlayerPhase;
  phaseTimer: number;
  phaseDuration: number;
  gaitCycle: number;
  isTracking: boolean;
  isHoveringCell: boolean;
  hoverWorldPoint: THREE.Vector3;
  lookYaw: number;
  lookPitch: number;
  readyLift: number;
  petTimer: number;
  happyWaveTimer: number;
  startGroupPos: THREE.Vector3;
  targetGroupPos: THREE.Vector3;
  startYaw: number;
  targetYaw: number;
  startPawLocal: THREE.Vector3;
  targetPawLocal: THREE.Vector3;
  targetCellPos: THREE.Vector3;
  drawCallbacks: DrawAnimCallback | null;
  eatCallbacks: EatAnimCallback | null;
  eatPickupFired: boolean;
  eatBiteIndex: number;
}

export function lerpTaboonAngle(a: number, b: number, t: number): number {
  const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + diff * t;
}

function worldToClampedLocalPaw(
  taboon: TaboonCharacter,
  wx: number,
  wy: number,
  wz: number,
  out: THREE.Vector3
): THREE.Vector3 {
  taboon.group.updateMatrixWorld(true);
  _tmpWorld.set(wx, wy, wz);
  taboon.group.worldToLocal(out.copy(_tmpWorld));

  _tmpLocal.subVectors(out, CROUCH_SHOULDER_LOCAL);
  const len = _tmpLocal.length();
  if (len > MAX_LOCAL_REACH) {
    _tmpLocal.multiplyScalar(MAX_LOCAL_REACH / len);
    out.copy(CROUCH_SHOULDER_LOCAL).add(_tmpLocal);
  }
  out.y = Math.max(0.01, out.y);
  return out;
}

function plantSupportPaws(rig: TaboonAnimRig, includeFrontRight = false): void {
  rig.frontLeftPaw.position.copy(rig.restFrontLeft);
  rig.backLeftPaw.position.copy(rig.restBackLeft);
  rig.backRightPaw.position.copy(rig.restBackRight);
  rig.frontLeftPaw.rotation.set(0, 0, 0);
  rig.backLeftPaw.rotation.set(0, 0, 0);
  rig.backRightPaw.rotation.set(0, 0, 0);
  if (includeFrontRight) {
    rig.frontRightPaw.position.copy(rig.restFrontRight);
    rig.frontRightPaw.rotation.set(0, 0, 0);
  }
}

function applyScratchCrouch(rig: TaboonAnimRig, amount: number): void {
  rig.torsoGroup.position.set(0, rig.torsoRestPos.y - amount * 0.065, amount * 0.025);
  rig.torsoGroup.rotation.set(amount * 0.2, 0, 0);
  rig.neckGroup.rotation.set(THREE.MathUtils.lerp(0.1, 0.44, amount), 0, 0);
  rig.headGroup.rotation.set(THREE.MathUtils.lerp(-0.05, 0.28, amount), 0, 0);
  plantSupportPaws(rig, false);
}

/**
 * Updates Taboon's sideline idle motion, cursor look tracking, and pet happy paw wave.
 */
export function updateTaboonPlayerIdle(
  taboon: TaboonCharacter,
  s: TaboonPlayerMotionState,
  clampedDt: number,
  totalTime: number
): void {
  const rig = taboon.animRig;
  const overrides = taboon.getJointOverrides();

  const petBoost = s.petTimer > 0 ? 1.65 : 1.0;
  const tTail = totalTime * 2.1 * petBoost;
  rig.tailBase.rotation.set(-0.85 + (s.petTimer > 0 ? -0.25 : 0), Math.sin(tTail) * 0.24, 0);
  rig.tailMid1.rotation.set(0.42, Math.sin(tTail - 0.6) * 0.28, 0);
  rig.tailMid2.rotation.set(0.35, Math.sin(tTail - 1.2) * 0.3, 0);
  rig.tailTip.rotation.set(0.22, Math.sin(tTail - 1.8) * 0.32, 0);

  updateTaboonIdleMotion(rig, totalTime, s.petTimer, overrides);

  const smooth = 1 - Math.exp(-10 * clampedDt);
  let desiredYaw = 0;
  let desiredPitch = 0;
  if (s.isTracking && s.happyWaveTimer <= 0) {
    taboon.group.updateMatrixWorld(true);
    taboon.group.worldToLocal(_tmpLocal.copy(s.hoverWorldPoint));
    desiredYaw = THREE.MathUtils.clamp(
      Math.atan2(_tmpLocal.x, Math.max(0.15, _tmpLocal.z)) * 0.55,
      -0.75,
      0.75
    );
    desiredPitch = THREE.MathUtils.clamp(0.18 - _tmpLocal.y * 0.15, -0.1, 0.32);
  }
  s.lookYaw = THREE.MathUtils.lerp(s.lookYaw, desiredYaw, smooth);
  s.lookPitch = THREE.MathUtils.lerp(s.lookPitch, desiredPitch, smooth);

  if (!overrides.has('neck')) {
    rig.neckGroup.rotation.y += s.lookYaw * 0.45;
    rig.neckGroup.rotation.x += s.lookPitch * 0.5;
  }
  if (!overrides.has('head')) {
    rig.headGroup.rotation.y += s.lookYaw * 0.55;
    rig.headGroup.rotation.x += s.lookPitch * 0.5;
  }

  if (s.happyWaveTimer > 0) {
    const env = Math.sin((s.happyWaveTimer / 1.05) * Math.PI);
    const wave = Math.sin(totalTime * 20) * 0.045;
    rig.torsoGroup.rotation.x -= env * 0.14;
    rig.frontRightPaw.position.set(
      rig.restFrontRight.x + 0.035 + wave,
      env * 0.27,
      rig.restFrontRight.z + env * 0.12
    );
    rig.frontRightPaw.rotation.set(-env * 0.95, 0, wave * 4.0);
    taboon.setClawExtension(env * 0.45);
    return;
  }

  const targetReady = s.isTracking && s.isHoveringCell ? 1 : 0;
  s.readyLift = THREE.MathUtils.lerp(s.readyLift, targetReady, smooth);
  rig.frontRightPaw.position.set(
    rig.restFrontRight.x,
    s.readyLift * 0.055,
    rig.restFrontRight.z + s.readyLift * 0.045
  );
  rig.frontRightPaw.rotation.set(-s.readyLift * 0.32, 0, 0);
  plantSupportPaws(rig, false);
  taboon.setClawExtension(s.readyLift * 0.55);
}

/**
 * Advances active scratch / eat locomotion phases. Returns true when finished and back at rest.
 */
export function stepTaboonPlayerAction(
  taboon: TaboonCharacter,
  s: TaboonPlayerMotionState,
  animDt: number,
  totalTime: number
): boolean {
  const rig = taboon.animRig;
  const overrides = taboon.getJointOverrides();
  const progress = Math.min(1, s.phaseTimer / Math.max(s.phaseDuration, 0.001));
  const ease = progress * progress * (3 - 2 * progress);

  switch (s.phase) {
    case 'walk_to_cell':
    case 'eating_walk_to': {
      taboon.group.position.lerpVectors(s.startGroupPos, s.targetGroupPos, ease);
      taboon.group.rotation.y = lerpTaboonAngle(s.startYaw, s.targetYaw, ease);
      s.gaitCycle += animDt * 2.5;
      applyTaboonRunGait(rig, s.gaitCycle, overrides);
      if (progress >= 1) {
        taboon.group.position.copy(s.targetGroupPos);
        taboon.group.rotation.y = s.targetYaw;
        plantSupportPaws(rig, true);
        if (s.phase === 'walk_to_cell') {
          s.phase = 'scratch_lift';
          s.phaseTimer = 0;
          s.phaseDuration = 0.14;
          s.startPawLocal.copy(rig.restFrontRight);
          worldToClampedLocalPaw(
            taboon,
            s.targetCellPos.x - 0.16,
            0.15,
            s.targetCellPos.z - 0.16,
            s.targetPawLocal
          );
        } else {
          s.phase = 'eating_reach';
          s.phaseTimer = 0;
          s.phaseDuration = 0.25;
        }
      }
      return false;
    }

    case 'scratch_lift': {
      applyScratchCrouch(rig, ease);
      rig.frontRightPaw.position.lerpVectors(s.startPawLocal, s.targetPawLocal, ease);
      rig.frontRightPaw.rotation.set(-ease * 0.45, 0, 0);
      taboon.setClawExtension(ease);
      if (progress >= 1) {
        s.phase = 'scratch_stroke1';
        s.phaseTimer = 0;
        s.phaseDuration = 0.3;
        s.startPawLocal.copy(rig.frontRightPaw.position);
        worldToClampedLocalPaw(
          taboon,
          s.targetCellPos.x + 0.16,
          0.015,
          s.targetCellPos.z + 0.16,
          s.targetPawLocal
        );
        soundManager.playPawScrape(true);
      }
      return false;
    }

    case 'scratch_stroke1': {
      applyScratchCrouch(rig, 1);
      rig.frontRightPaw.position.lerpVectors(s.startPawLocal, s.targetPawLocal, progress);
      rig.frontRightPaw.rotation.set(
        THREE.MathUtils.lerp(-0.45, 0.18, progress),
        0,
        Math.sin(progress * Math.PI) * 0.18
      );
      s.drawCallbacks?.onStroke1Progress?.(progress);
      if (s.drawCallbacks?.onParticleEmit && progress > 0.1 && progress < 0.9) {
        rig.frontRightPaw.getWorldPosition(_tmpWorld);
        s.drawCallbacks.onParticleEmit(
          _tmpWorld.clone(),
          new THREE.Vector3(0.4, 0.8, 0.4).normalize()
        );
      }
      if (progress >= 1) {
        s.phase = 'scratch_reposition';
        s.phaseTimer = 0;
        s.phaseDuration = 0.14;
        s.startPawLocal.copy(rig.frontRightPaw.position);
        worldToClampedLocalPaw(
          taboon,
          s.targetCellPos.x + 0.16,
          0.14,
          s.targetCellPos.z - 0.16,
          s.targetPawLocal
        );
      }
      return false;
    }

    case 'scratch_reposition': {
      applyScratchCrouch(rig, 1);
      rig.frontRightPaw.position.lerpVectors(s.startPawLocal, s.targetPawLocal, ease);
      rig.frontRightPaw.position.y += Math.sin(progress * Math.PI) * 0.06;
      rig.frontRightPaw.rotation.set(THREE.MathUtils.lerp(0.18, -0.45, ease), 0, 0);
      if (progress >= 1) {
        s.phase = 'scratch_stroke2';
        s.phaseTimer = 0;
        s.phaseDuration = 0.3;
        s.startPawLocal.copy(rig.frontRightPaw.position);
        worldToClampedLocalPaw(
          taboon,
          s.targetCellPos.x - 0.16,
          0.015,
          s.targetCellPos.z + 0.16,
          s.targetPawLocal
        );
        soundManager.playPawScrape(true);
      }
      return false;
    }

    case 'scratch_stroke2': {
      applyScratchCrouch(rig, 1);
      rig.frontRightPaw.position.lerpVectors(s.startPawLocal, s.targetPawLocal, progress);
      rig.frontRightPaw.rotation.set(
        THREE.MathUtils.lerp(-0.45, 0.18, progress),
        0,
        -Math.sin(progress * Math.PI) * 0.18
      );
      s.drawCallbacks?.onStroke2Progress?.(progress);
      if (s.drawCallbacks?.onParticleEmit && progress > 0.1 && progress < 0.9) {
        rig.frontRightPaw.getWorldPosition(_tmpWorld);
        s.drawCallbacks.onParticleEmit(
          _tmpWorld.clone(),
          new THREE.Vector3(-0.4, 0.8, 0.4).normalize()
        );
      }
      if (progress >= 1) {
        taboon.setClawExtension(0);
        s.phase = 'walk_back';
        s.phaseTimer = 0;
        s.phaseDuration = 0.38;
        s.startGroupPos.copy(taboon.group.position);
        s.targetGroupPos.copy(TABOON_REST_POS);
        s.startYaw = taboon.group.rotation.y;
        s.targetYaw = Math.atan2(
          TABOON_REST_POS.x - s.startGroupPos.x,
          TABOON_REST_POS.z - s.startGroupPos.z
        );
        s.gaitCycle = 0;
      }
      return false;
    }

    case 'eating_reach': {
      rig.torsoGroup.position.set(0, rig.torsoRestPos.y - ease * 0.06, ease * 0.03);
      rig.torsoGroup.rotation.set(ease * 0.28, 0, 0);
      rig.neckGroup.rotation.set(THREE.MathUtils.lerp(0.1, 0.72, ease), 0, 0);
      rig.headGroup.rotation.set(THREE.MathUtils.lerp(-0.05, 0.34, ease), 0, 0);
      rig.jawGroup.rotation.x = ease * 0.38;
      if (!s.eatPickupFired && progress >= 0.8) {
        s.eatPickupFired = true;
        taboon.mouthAnchor.updateMatrixWorld(true);
        s.eatCallbacks?.onPickup?.();
      }
      if (progress >= 1) {
        s.phase = 'eating_chew';
        s.phaseTimer = 0;
        s.phaseDuration = 0.85;
      }
      return false;
    }

    case 'eating_chew': {
      const chomp = Math.max(0, Math.sin(progress * Math.PI * 6));
      rig.torsoGroup.position.set(0, rig.torsoRestPos.y - 0.015, 0);
      rig.torsoGroup.rotation.set(chomp * 0.04, 0, 0);
      rig.neckGroup.rotation.set(0.12 + chomp * 0.08, Math.sin(totalTime * 4) * 0.08, 0);
      rig.headGroup.rotation.set(-0.08 + chomp * 0.1, 0, Math.sin(progress * Math.PI * 4) * 0.1);
      rig.jawGroup.rotation.x = chomp * 0.42;

      const targetBite = Math.floor(progress * 3);
      if (targetBite > s.eatBiteIndex && s.eatBiteIndex < 3) {
        s.eatCallbacks?.onBite?.(s.eatBiteIndex);
        if (s.eatCallbacks?.onParticleEmit) {
          taboon.mouthAnchor.getWorldPosition(_tmpWorld);
          s.eatCallbacks.onParticleEmit(_tmpWorld.clone(), true);
        }
        s.eatBiteIndex = targetBite;
      }

      if (progress >= 1) {
        s.phase = 'eating_walk_back';
        s.phaseTimer = 0;
        s.phaseDuration = 0.38;
        s.startGroupPos.copy(taboon.group.position);
        s.targetGroupPos.copy(TABOON_REST_POS);
        s.startYaw = taboon.group.rotation.y;
        s.targetYaw = Math.atan2(
          TABOON_REST_POS.x - s.startGroupPos.x,
          TABOON_REST_POS.z - s.startGroupPos.z
        );
        s.gaitCycle = 0;
      }
      return false;
    }

    case 'walk_back':
    case 'eating_walk_back': {
      taboon.group.position.lerpVectors(s.startGroupPos, s.targetGroupPos, ease);
      taboon.group.rotation.y =
        progress < 0.72
          ? lerpTaboonAngle(s.startYaw, s.targetYaw, Math.min(1, progress * 2.2))
          : lerpTaboonAngle(s.targetYaw, TABOON_REST_YAW, (progress - 0.72) / 0.28);
      s.gaitCycle += animDt * 2.4;
      applyTaboonRunGait(rig, s.gaitCycle, overrides);
      return progress >= 1;
    }

    default:
      return false;
  }
}
