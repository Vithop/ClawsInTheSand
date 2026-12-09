import { describe, expect, it } from 'vitest';
import { computeFpScratchKinematics, computeFpWristAlignedArmPose } from '../fpScratchKinematics';

function computeDistalWristPoint(
  pose: ReturnType<typeof computeFpWristAlignedArmPose>,
  armLen: number
) {
  const cosR = Math.cos(pose.roll);
  const sinR = Math.sin(pose.roll);
  const cosP = Math.cos(pose.pitch);
  const sinP = Math.sin(pose.pitch);
  return {
    x: pose.x + -armLen * sinR,
    y: pose.y + armLen * cosR * cosP,
    z: pose.z + armLen * cosR * sinP,
  };
}

describe('fpScratchKinematics', () => {
  it('keeps the spotted forearm distal cuff mathematically locked to the paw wrist across all swipe phases', () => {
    const armLen = 0.24;
    const baseArmPitch = -1.24;

    for (const p of [0, 0.12, 0.25, 0.38, 0.52, 0.75, 1.0]) {
      const kin = computeFpScratchKinematics(p, 0.09);
      const targetWristX = 0.14 + kin.pawOffsetX;
      const targetWristY = -0.155 + kin.pawOffsetY + 0.024;
      const targetWristZ = -0.28 + kin.pawOffsetZ + 0.018;

      const armPose = computeFpWristAlignedArmPose(
        targetWristX,
        targetWristY,
        targetWristZ,
        armLen,
        baseArmPitch + kin.armPitchDelta,
        kin.armRoll
      );
      const actualWrist = computeDistalWristPoint(armPose, armLen);

      expect(
        Math.hypot(
          actualWrist.x - targetWristX,
          actualWrist.y - targetWristY,
          actualWrist.z - targetWristZ
        )
      ).toBeLessThan(1e-6);
    }
  });

  it('produces a 3-beat feline swipe with wind-up lift, inward diagonal claw rake, left counter-brace, and clean return', () => {
    const windup = computeFpScratchKinematics(0.12);
    expect(windup.pawOffsetY).toBeGreaterThan(0.015);
    expect(windup.clawExtension).toBeGreaterThan(0.25);

    const strike = computeFpScratchKinematics(0.38);
    expect(strike.pawOffsetZ).toBeLessThan(-0.1);
    expect(strike.pawOffsetX).toBeLessThan(-0.03);
    expect(strike.clawExtension).toBeGreaterThan(0.95);
    expect(strike.leftBraceBackZ).toBeGreaterThan(0.015);
    expect(strike.leftBraceOutX).toBeGreaterThan(0.008);
    expect(strike.strikeIntensity).toBeGreaterThan(0.7);

    const finished = computeFpScratchKinematics(1.0);
    expect(finished.pawOffsetX).toBeCloseTo(0, 6);
    expect(finished.pawOffsetY).toBeCloseTo(0, 6);
    expect(finished.pawOffsetZ).toBeCloseTo(0, 6);
    expect(finished.leftBraceBackZ).toBeCloseTo(0, 6);
  });
});
