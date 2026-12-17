export const SCRATCH_DURATION_SEC = 0.48;
export const SCRATCH_STRIKE_PROGRESS = 0.22;
export const SCRATCH_STRIKE_REACH_METERS = 0.78;
export const PAW_FLOOR_CLEARANCE_METERS = 0.036;

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface ScratchBeatSample {
  phase: 'idle' | 'windup' | 'rake' | 'recoil';
  progress: number;
  rightPawOffset: Vec3Tuple;
  rightPawPitch: number;
  rightPawRoll: number;
  leftBraceOffset: Vec3Tuple;
  clawExtension: number;
  strikeTriggered: boolean;
}

export interface ForearmAlignmentResult {
  shoulderPos: Vec3Tuple;
  wristPos: Vec3Tuple;
  appliedFloorLift: number;
}

export interface TailWagSample {
  baseYaw: number;
  tipYaw: number;
  basePitch: number;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * 3-Beat 0.48s Scratch / Paw-Boop Kinematic Curve:
 * - Beat 1 (0.00..0.22): Crisp wind-up & claw unsheathe
 * - Beat 2 (0.22..0.58): Diagonal forward rake striking at p = 0.22 (0.78m reach)
 * - Beat 3 (0.58..1.00): Cushioned recoil back to rest with left-paw counter-brace
 */
export function evaluateFpScratchCurve(elapsedSec: number, prevElapsedSec = -1): ScratchBeatSample {
  if (!Number.isFinite(elapsedSec) || elapsedSec < 0 || elapsedSec >= SCRATCH_DURATION_SEC) {
    return {
      phase: 'idle',
      progress: 0,
      rightPawOffset: { x: 0, y: 0, z: 0 },
      rightPawPitch: 0,
      rightPawRoll: 0,
      leftBraceOffset: { x: 0, y: 0, z: 0 },
      clawExtension: 0,
      strikeTriggered: false,
    };
  }

  const p = elapsedSec / SCRATCH_DURATION_SEC;
  const prevP = prevElapsedSec >= 0 ? prevElapsedSec / SCRATCH_DURATION_SEC : -1;
  const strikeTriggered = prevP < SCRATCH_STRIKE_PROGRESS && p >= SCRATCH_STRIKE_PROGRESS;

  if (p < SCRATCH_STRIKE_PROGRESS) {
    const t = smoothstep(0, SCRATCH_STRIKE_PROGRESS, p);
    return {
      phase: 'windup',
      progress: p,
      rightPawOffset: {
        x: 0.045 * t,
        y: 0.085 * t,
        z: 0.05 * t,
      },
      rightPawPitch: 0.36 * t,
      rightPawRoll: -0.22 * t,
      leftBraceOffset: {
        x: -0.02 * t,
        y: -0.015 * t,
        z: -0.02 * t,
      },
      clawExtension: 0.9 * t,
      strikeTriggered,
    };
  }

  if (p < 0.58) {
    const t = smoothstep(SCRATCH_STRIKE_PROGRESS, 0.58, p);
    const arcY = Math.sin(t * Math.PI) * 0.045;
    return {
      phase: 'rake',
      progress: p,
      rightPawOffset: {
        x: 0.045 - 0.175 * t,
        y: 0.085 - 0.145 * t + arcY,
        z: 0.05 - 0.24 * Math.sin(t * Math.PI * 0.85),
      },
      rightPawPitch: 0.36 - 0.84 * t,
      rightPawRoll: -0.22 + 0.56 * t,
      leftBraceOffset: {
        x: -0.02 - 0.025 * Math.sin(t * Math.PI),
        y: -0.015 - 0.02 * Math.sin(t * Math.PI),
        z: -0.02 + 0.03 * t,
      },
      clawExtension: 1.0,
      strikeTriggered,
    };
  }

  const t = smoothstep(0.58, 1.0, p);
  const inv = 1 - t;
  return {
    phase: 'recoil',
    progress: p,
    rightPawOffset: {
      x: -0.13 * inv,
      y: -0.06 * inv,
      z: -0.06 * inv,
    },
    rightPawPitch: -0.48 * inv,
    rightPawRoll: 0.34 * inv,
    leftBraceOffset: {
      x: -0.02 * inv,
      y: -0.015 * inv,
      z: 0.01 * inv,
    },
    clawExtension: inv,
    strikeTriggered,
  };
}

/**
 * Analytical wrist-aligned forearm pose ensuring zero-gap wrist continuity:
 * shoulderPos = wrist - L * [-sinR, cosR * cosP, cosR * sinP]
 * Also enforces PAW_FLOOR_CLEARANCE_METERS above groundY so paws never clip sand.
 */
export function computeWristAlignedForearmPose(
  wristPos: Vec3Tuple,
  forearmLength: number,
  pitchRad: number,
  rollRad: number,
  groundY: number,
): ForearmAlignmentResult {
  const minWristY = groundY + PAW_FLOOR_CLEARANCE_METERS;
  const appliedFloorLift = wristPos.y < minWristY ? minWristY - wristPos.y : 0;
  const liftedWrist: Vec3Tuple = {
    x: wristPos.x,
    y: wristPos.y + appliedFloorLift,
    z: wristPos.z,
  };

  const sinR = Math.sin(rollRad);
  const cosR = Math.cos(rollRad);
  const sinP = Math.sin(pitchRad);
  const cosP = Math.cos(pitchRad);

  const dirX = -sinR;
  const dirY = cosR * cosP;
  const dirZ = cosR * sinP;

  return {
    wristPos: liftedWrist,
    shoulderPos: {
      x: liftedWrist.x - forearmLength * dirX,
      y: liftedWrist.y - forearmLength * dirY,
      z: liftedWrist.z - forearmLength * dirZ,
    },
    appliedFloorLift,
  };
}

/**
 * 2-Joint phase-lagged tail wag for Taboon's Look-Down Body:
 * calm: 2.6 rad/s, crouch/stalk: 4.6 rad/s, charged pounce coil: 16.5 rad/s.
 */
export function computeFpTailWag(
  timeSec: number,
  posture: 'calm' | 'stalk' | 'pounce_coil',
): TailWagSample {
  const freq = posture === 'pounce_coil' ? 16.5 : posture === 'stalk' ? 4.6 : 2.6;
  const amp = posture === 'pounce_coil' ? 0.24 : posture === 'stalk' ? 0.34 : 0.28;
  const basePitch = posture === 'pounce_coil' ? 0.32 : posture === 'stalk' ? -0.08 : 0.14;

  const baseYaw = Math.sin(timeSec * freq) * amp;
  const tipYaw = Math.sin(timeSec * freq - 0.85) * (amp * 1.25);

  return { baseYaw, tipYaw, basePitch };
}
