import { describe, expect, it } from 'vitest';
import {
  computeFpTailWag,
  computeWristAlignedForearmPose,
  evaluateFpScratchCurve,
  PAW_FLOOR_CLEARANCE_METERS,
  SCRATCH_DURATION_SEC,
} from './fpScratchKinematics';

describe('fpScratchKinematics', () => {
  it('evaluates 3-beat scratch curve and fires strikeTriggered once across p = 0.22', () => {
    expect(evaluateFpScratchCurve(-0.1).phase).toBe('idle');
    expect(evaluateFpScratchCurve(SCRATCH_DURATION_SEC + 0.01).phase).toBe('idle');

    const windup = evaluateFpScratchCurve(0.05, 0.01);
    expect(windup.phase).toBe('windup');
    expect(windup.strikeTriggered).toBe(false);

    const strike = evaluateFpScratchCurve(0.12, 0.08);
    expect(strike.phase).toBe('rake');
    expect(strike.strikeTriggered).toBe(true);
    expect(strike.clawExtension).toBe(1.0);

    const lateRake = evaluateFpScratchCurve(0.2, 0.14);
    expect(lateRake.phase).toBe('rake');
    expect(lateRake.strikeTriggered).toBe(false);

    const recoil = evaluateFpScratchCurve(0.38, 0.34);
    expect(recoil.phase).toBe('recoil');
    expect(recoil.clawExtension).toBeLessThan(1.0);
  });

  it('maintains exact forearm length and enforces floor clearance lift', () => {
    const length = 0.28;
    const pose = computeWristAlignedForearmPose(
      { x: 0.15, y: 0.01, z: -0.32 },
      length,
      0.35,
      -0.25,
      0,
    );
    expect(pose.appliedFloorLift).toBeCloseTo(PAW_FLOOR_CLEARANCE_METERS - 0.01);
    expect(pose.wristPos.y).toBeCloseTo(PAW_FLOOR_CLEARANCE_METERS);

    const dist = Math.hypot(
      pose.wristPos.x - pose.shoulderPos.x,
      pose.wristPos.y - pose.shoulderPos.y,
      pose.wristPos.z - pose.shoulderPos.z,
    );
    expect(dist).toBeCloseTo(length, 6);
  });

  it('computes 2-joint phase-lagged tail wag for calm, stalk, and pounce_coil postures', () => {
    const calm = computeFpTailWag(0.5, 'calm');
    const stalk = computeFpTailWag(0.5, 'stalk');
    const pounce = computeFpTailWag(0.5, 'pounce_coil');

    expect(calm.baseYaw).not.toBeCloseTo(calm.tipYaw);
    expect(stalk.basePitch).toBeLessThan(calm.basePitch);
    expect(pounce.basePitch).toBeGreaterThan(calm.basePitch);
  });
});
