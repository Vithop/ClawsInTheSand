/**
 * Pure, WebGL-free kinematics for Taboon's first-person paw scratch swipe
 * and wrist-aligned forearm joint continuity.
 */

export interface FpArmPose {
  x: number;
  y: number;
  z: number;
  pitch: number;
  roll: number;
}

export interface FpScratchKinematics {
  pawOffsetX: number;
  pawOffsetY: number;
  pawOffsetZ: number;
  pawPitchDelta: number;
  pawYawDelta: number;
  pawRollDelta: number;
  armPitchDelta: number;
  armRoll: number;
  clawExtension: number;
  leftBraceBackZ: number;
  leftBraceOutX: number;
  strikeIntensity: number;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-5, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Computes the exact shoulder-origin placement for a +Y-extruded forearm cylinder of `armLen`
 * rotated by `Euler(armPitch, 0, armRoll, 'XYZ')` so its distal wrist cuff connects seamlessly
 * at `(wristX, wristY, wristZ)` with zero joint gap.
 */
export function computeFpWristAlignedArmPose(
  wristX: number,
  wristY: number,
  wristZ: number,
  armLen: number,
  armPitch: number,
  armRoll: number
): FpArmPose {
  const cosR = Math.cos(armRoll);
  const sinR = Math.sin(armRoll);
  const cosP = Math.cos(armPitch);
  const sinP = Math.sin(armPitch);

  const wristDeltaX = -armLen * sinR;
  const wristDeltaY = armLen * cosR * cosP;
  const wristDeltaZ = armLen * cosR * sinP;

  return {
    x: wristX - wristDeltaX,
    y: wristY - wristDeltaY,
    z: wristZ - wristDeltaZ,
    pitch: armPitch,
    roll: armRoll,
  };
}

/**
 * Evaluates Taboon's 3-beat first-person claw swipe curve at normalized progress `p` in [0, 1]:
 * 1) [0.00, 0.20] agile wind-up coil & claw unsheathe,
 * 2) [0.20, 0.58] rapid diagonal forward-inward claw rake across the sand,
 * 3) [0.58, 1.00] cushioned recoil back to resting stance + left-paw counter-brace.
 */
export function computeFpScratchKinematics(
  progress: number,
  baseArmRoll = 0.09
): FpScratchKinematics {
  const p = clamp01(progress);
  const windup = smoothstep(0, 0.2, p) * (1 - smoothstep(0.2, 0.34, p));
  const reach = smoothstep(0.16, 0.42, p) * (1 - smoothstep(0.54, 1.0, p));
  const sweepAcross = smoothstep(0.22, 0.56, p) * (1 - smoothstep(0.62, 1.0, p));
  const rakeDown = Math.sin(smoothstep(0.2, 0.58, p) * Math.PI);

  const pawOffsetX = windup * 0.022 - sweepAcross * 0.078;
  const pawOffsetY = windup * 0.044 - rakeDown * 0.024 + reach * 0.008;
  const pawOffsetZ = windup * 0.024 - reach * 0.165;

  const pawPitchDelta = -windup * 0.18 + reach * 0.44;
  const pawYawDelta = -windup * 0.06 + sweepAcross * 0.16;
  const pawRollDelta = windup * 0.1 - sweepAcross * 0.24;

  const armPitchDelta = windup * 0.1 - reach * 0.16;
  const armRoll = baseArmRoll + sweepAcross * 0.14 - windup * 0.04;
  const clawExtension = clamp01(
    0.22 + smoothstep(0.06, 0.28, p) * 0.78 * (1 - smoothstep(0.66, 1.0, p))
  );

  const brace = Math.max(windup * 0.4, reach);
  return {
    pawOffsetX,
    pawOffsetY,
    pawOffsetZ,
    pawPitchDelta,
    pawYawDelta,
    pawRollDelta,
    armPitchDelta,
    armRoll,
    clawExtension,
    leftBraceBackZ: brace * 0.024,
    leftBraceOutX: brace * 0.014,
    strikeIntensity: rakeDown,
  };
}
