import * as THREE from 'three';

export type TaboonAnimPhase =
  | 'idle'
  | 'scratch_lift'
  | 'scratch_stroke1'
  | 'scratch_reposition'
  | 'scratch_stroke2'
  | 'scratch_return'
  | 'wave_pose'
  | 'eat_reach'
  | 'eat_chew'
  | 'eat_return';

export interface TaboonAnimRig {
  torsoGroup: THREE.Group;
  neckGroup: THREE.Group;
  headGroup: THREE.Group;
  jawGroup: THREE.Group;
  leftEar: THREE.Group;
  rightEar: THREE.Group;
  leftEye: THREE.Group;
  rightEye: THREE.Group;
  tailBase: THREE.Group;
  tailMid1: THREE.Group;
  tailMid2: THREE.Group;
  tailTip: THREE.Group;
  frontLeftPaw: THREE.Group;
  frontRightPaw: THREE.Group;
  backLeftPaw: THREE.Group;
  backRightPaw: THREE.Group;
  restFrontLeft: THREE.Vector3;
  restFrontRight: THREE.Vector3;
  restBackLeft: THREE.Vector3;
  restBackRight: THREE.Vector3;
  torsoRestPos: THREE.Vector3;
  setClawExtension: (t: number) => void;
}

export interface TaboonPhaseState {
  phase: TaboonAnimPhase;
  phaseTimer: number;
  phaseDuration: number;
  startPos: THREE.Vector3;
  targetPos: THREE.Vector3;
}

export function applyTaboonScrubPose(rig: TaboonAnimRig, phase: number): void {
  const p = THREE.MathUtils.clamp(phase, 0, 1);
  const stride = Math.sin(p * Math.PI * 2);
  const liftFR = Math.max(0, Math.sin(p * Math.PI * 2));
  const liftBL = Math.max(0, Math.sin(p * Math.PI * 2));
  const liftFL = Math.max(0, -Math.sin(p * Math.PI * 2));
  const liftBR = Math.max(0, -Math.sin(p * Math.PI * 2));

  rig.torsoGroup.position.set(0, rig.torsoRestPos.y + Math.abs(stride) * 0.015, stride * 0.012);
  rig.torsoGroup.rotation.set(stride * 0.05, stride * 0.04, 0);

  rig.frontRightPaw.position.set(rig.restFrontRight.x, liftFR * 0.1, rig.restFrontRight.z + stride * 0.09);
  rig.frontRightPaw.rotation.set(-liftFR * 0.45, 0, 0);
  rig.backLeftPaw.position.set(rig.restBackLeft.x, liftBL * 0.07, rig.restBackLeft.z + stride * 0.07);
  rig.backLeftPaw.rotation.set(-liftBL * 0.35, 0, 0);

  rig.frontLeftPaw.position.set(rig.restFrontLeft.x, liftFL * 0.1, rig.restFrontLeft.z - stride * 0.09);
  rig.frontLeftPaw.rotation.set(-liftFL * 0.45, 0, 0);
  rig.backRightPaw.position.set(rig.restBackRight.x, liftBR * 0.07, rig.restBackRight.z - stride * 0.07);
  rig.backRightPaw.rotation.set(-liftBR * 0.35, 0, 0);

  rig.setClawExtension(liftFR * 0.75);
  rig.headGroup.rotation.set(-0.08, stride * 0.18, 0);
  rig.tailBase.rotation.set(-0.85, stride * 0.3, 0);
  rig.tailMid1.rotation.set(0.42, stride * 0.25, 0);
  rig.tailMid2.rotation.set(0.35, -stride * 0.2, 0);
  rig.tailTip.rotation.set(0.22, -stride * 0.25, 0);
}

export function updateTaboonIdleMotion(
  rig: TaboonAnimRig,
  totalTime: number,
  petTimer: number,
  jointOverrides: Map<string, THREE.Euler>
): void {
  const breath = Math.sin(totalTime * 2.2) * 0.008;
  const sway = Math.sin(totalTime * 1.1) * 0.006;

  const isPet = petTimer > 0;
  const petEnv = isPet ? Math.sin((petTimer / 1.65) * Math.PI) : 0;
  const petPurr = isPet ? Math.sin(totalTime * 26) * 0.004 : 0;

  if (!jointOverrides.has('torso')) {
    rig.torsoGroup.position.set(sway, rig.torsoRestPos.y + breath + petEnv * 0.025 + petPurr, 0);
    rig.torsoGroup.rotation.set(-petEnv * 0.12, 0, Math.sin(totalTime * 0.9) * 0.02);
  }
  if (!jointOverrides.has('neck')) {
    rig.neckGroup.rotation.set(0.1 - petEnv * 0.15, Math.sin(totalTime * 0.8) * 0.08, 0);
  }
  if (!jointOverrides.has('head')) {
    rig.headGroup.rotation.set(
      -0.05 + Math.sin(totalTime * 1.4) * 0.03 - petEnv * 0.1,
      Math.sin(totalTime * 0.85) * 0.1,
      0.06 * Math.sin(totalTime * 0.65) + petEnv * 0.2
    );
  }
  if (!jointOverrides.has('leftEar')) {
    const earTwitch = Math.pow(Math.max(0, Math.sin(totalTime * 2.9)), 14) * 0.18;
    rig.leftEar.rotation.set(0.12 + earTwitch, -0.16, 0.35 + Math.sin(totalTime * 2.4) * 0.035);
  }
  if (!jointOverrides.has('rightEar')) {
    const earTwitch = Math.pow(Math.max(0, Math.sin(totalTime * 2.3 + 1.5)), 14) * 0.18;
    rig.rightEar.rotation.set(0.12 + earTwitch, 0.16, -0.35 - Math.sin(totalTime * 2.4 + 0.8) * 0.035);
  }
  if (!jointOverrides.has('jaw')) {
    rig.jawGroup.rotation.x = isPet ? petEnv * 0.12 : 0;
  }

  // Adorable periodic blink (happy squint when petted, brief blink every ~3.4s)
  const blinkCycle = totalTime % 3.4;
  const blinkAmount =
    blinkCycle < 0.14 ? Math.sin((blinkCycle / 0.14) * Math.PI) : 0;
  const eyeSquint = isPet ? Math.max(blinkAmount, petEnv * 0.72) : blinkAmount;
  const eyeScaleY = 1 - eyeSquint * 0.86;
  rig.leftEye.scale.y = eyeScaleY;
  rig.rightEye.scale.y = eyeScaleY;
}

/**
 * Advances active preset animations; returns true when the preset finishes and should reset to idle.
 */
export function stepTaboonActionPhase(rig: TaboonAnimRig, state: TaboonPhaseState): boolean {
  const progress = Math.min(1, state.phaseTimer / Math.max(state.phaseDuration, 0.001));
  const ease = progress * progress * (3 - 2 * progress);

  switch (state.phase) {
    case 'scratch_lift': {
      rig.torsoGroup.position.set(0, rig.torsoRestPos.y - ease * 0.02, -ease * 0.03);
      rig.torsoGroup.rotation.set(-ease * 0.14, 0, 0);
      rig.frontRightPaw.position.lerpVectors(state.startPos, state.targetPos, ease);
      rig.frontRightPaw.rotation.x = THREE.MathUtils.lerp(0, -0.55, ease);
      rig.setClawExtension(ease);
      if (progress >= 1) {
        state.phase = 'scratch_stroke1';
        state.phaseTimer = 0;
        state.phaseDuration = 0.35;
        state.startPos.copy(rig.frontRightPaw.position);
        state.targetPos.set(0.02, 0.03, 0.36);
      }
      return false;
    }

    case 'scratch_stroke1': {
      rig.frontRightPaw.position.lerpVectors(state.startPos, state.targetPos, progress);
      rig.frontRightPaw.rotation.x = THREE.MathUtils.lerp(-0.55, 0.2, progress);
      rig.headGroup.rotation.set(0.15, -0.1, 0);
      if (progress >= 1) {
        state.phase = 'scratch_reposition';
        state.phaseTimer = 0;
        state.phaseDuration = 0.22;
        state.startPos.copy(rig.frontRightPaw.position);
        state.targetPos.set(0.14, 0.22, 0.34);
      }
      return false;
    }

    case 'scratch_reposition': {
      rig.frontRightPaw.position.lerpVectors(state.startPos, state.targetPos, ease);
      rig.frontRightPaw.rotation.x = THREE.MathUtils.lerp(0.2, -0.5, ease);
      if (progress >= 1) {
        state.phase = 'scratch_stroke2';
        state.phaseTimer = 0;
        state.phaseDuration = 0.35;
        state.startPos.copy(rig.frontRightPaw.position);
        state.targetPos.set(0.04, 0.03, 0.32);
      }
      return false;
    }

    case 'scratch_stroke2': {
      rig.frontRightPaw.position.lerpVectors(state.startPos, state.targetPos, progress);
      rig.frontRightPaw.rotation.x = THREE.MathUtils.lerp(-0.5, 0.18, progress);
      if (progress >= 1) {
        state.phase = 'scratch_return';
        state.phaseTimer = 0;
        state.phaseDuration = 0.32;
        state.startPos.copy(rig.frontRightPaw.position);
        state.targetPos.copy(rig.restFrontRight);
      }
      return false;
    }

    case 'scratch_return': {
      const arc = Math.sin(progress * Math.PI) * 0.12;
      rig.frontRightPaw.position.lerpVectors(state.startPos, state.targetPos, ease);
      rig.frontRightPaw.position.y += arc;
      rig.frontRightPaw.rotation.x = THREE.MathUtils.lerp(0.18, 0, ease);
      rig.torsoGroup.position.set(0, rig.torsoRestPos.y - (1 - ease) * 0.02, -(1 - ease) * 0.03);
      rig.torsoGroup.rotation.set(-(1 - ease) * 0.14, 0, 0);
      rig.headGroup.rotation.set(THREE.MathUtils.lerp(0.15, -0.08, ease), 0, 0);
      rig.setClawExtension(1 - ease);
      return progress >= 1;
    }

    case 'wave_pose': {
      const env = Math.sin(progress * Math.PI);
      const wave = Math.sin(progress * Math.PI * 6) * 0.06;
      rig.torsoGroup.position.set(0, rig.torsoRestPos.y - env * 0.018, -env * 0.025);
      rig.torsoGroup.rotation.set(-env * 0.13, 0, 0);
      rig.headGroup.rotation.set(-0.08 + env * 0.06, wave * 1.4, env * 0.14);
      rig.frontRightPaw.position.set(
        rig.restFrontRight.x + 0.035 + wave,
        env * 0.34,
        rig.restFrontRight.z + env * 0.14
      );
      rig.frontRightPaw.rotation.set(-env * 1.05, 0, wave * 3.5);
      rig.setClawExtension(env * 0.45);
      return progress >= 1;
    }

    case 'eat_reach': {
      rig.torsoGroup.position.set(0, rig.torsoRestPos.y - ease * 0.05, ease * 0.03);
      rig.torsoGroup.rotation.set(ease * 0.24, 0, 0);
      rig.neckGroup.rotation.set(THREE.MathUtils.lerp(0.1, 0.72, ease), 0, 0);
      rig.headGroup.rotation.set(THREE.MathUtils.lerp(-0.08, 0.35, ease), 0, 0);
      rig.jawGroup.rotation.x = ease * 0.25;
      if (progress >= 1) {
        state.phase = 'eat_chew';
        state.phaseTimer = 0;
        state.phaseDuration = 1.1;
      }
      return false;
    }

    case 'eat_chew': {
      const chomp = Math.max(0, Math.sin(progress * Math.PI * 7));
      rig.torsoGroup.position.set(0, rig.torsoRestPos.y - 0.05, 0.03);
      rig.torsoGroup.rotation.set(0.24 + chomp * 0.04, 0, 0);
      rig.neckGroup.rotation.set(0.72 + chomp * 0.08, Math.sin(progress * Math.PI * 3) * 0.06, 0);
      rig.headGroup.rotation.set(0.35 + chomp * 0.1, 0, 0);
      rig.jawGroup.rotation.x = chomp * 0.42;
      if (progress >= 1) {
        state.phase = 'eat_return';
        state.phaseTimer = 0;
        state.phaseDuration = 0.4;
      }
      return false;
    }

    case 'eat_return': {
      rig.torsoGroup.position.set(0, rig.torsoRestPos.y - (1 - ease) * 0.05, (1 - ease) * 0.03);
      rig.torsoGroup.rotation.set((1 - ease) * 0.24, 0, 0);
      rig.neckGroup.rotation.set(THREE.MathUtils.lerp(0.72, 0.1, ease), 0, 0);
      rig.headGroup.rotation.set(THREE.MathUtils.lerp(0.35, -0.08, ease), 0, 0);
      rig.jawGroup.rotation.x = (1 - ease) * 0.2;
      return progress >= 1;
    }

    default:
      return false;
  }
}
