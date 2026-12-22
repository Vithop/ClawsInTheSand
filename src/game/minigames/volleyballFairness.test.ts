import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';

vi.mock('../../threeJSAssets/textures/taboonFurTexture', () => ({
  createRingedTailTexture: () => new THREE.Texture(),
  createSpottedTabbyHeadTexture: () => new THREE.Texture(),
  createSpottedTabbyLimbTexture: () => new THREE.Texture(),
  createSpottedTabbyTorsoTexture: () => new THREE.Texture(),
  createTaboonFurBumpTexture: () => new THREE.Texture(),
}));
import {
  buildMouseMesh,
  type MouseRigController,
} from '../../threeJSAssets/characters/mouse/mouseMeshBuilder';
import {
  buildSealMesh,
  type SealRigController,
} from '../../threeJSAssets/characters/seal/sealMeshBuilder';
import { buildTaboonVolleyballAvatar } from '../../threeJSAssets/characters/taboon/taboonVolleyballAvatar';
import {
  VOLLEY_CPU_MOVE_SPEED,
  VOLLEY_CPU_Z,
  VOLLEY_HALF_COURT_X,
  computePlayerVolleyVelocity,
  formatKittenCheerSuffix,
  stepCpuVolleyballChase,
} from './volleyballFairness';

describe('hyp_010 volleyball fairness & articulated animal rigs', () => {
  it('clamps angled player shots safely inside sideline ropes even near court edges', () => {
    for (const ballX of [-2.05, 0, 2.05]) {
      for (const hitOffset of [-1.2, 0, 1.2]) {
        const { vx, vz } = computePlayerVolleyVelocity({
          ballX,
          ballZ: 1.9,
          hitOffset,
          catVelX: hitOffset * 4,
          isSpike: true,
          rallySpeedBoost: 1.25,
        });
        expect(vz).toBeLessThan(0);
        const flightSec = Math.abs(VOLLEY_CPU_Z - 1.9) / Math.abs(vz);
        const landingX = ballX + vx * flightSec;
        expect(Math.abs(landingX)).toBeLessThanOrEqual(VOLLEY_HALF_COURT_X - 0.15);
      }
    }
  });

  it('gives CPU defenders a reaction delay before speed-capped tracking and resets on return', () => {
    const delayed = stepCpuVolleyballChase({
      cpuX: 0,
      ballX: 1.6,
      ballVx: 1.2,
      ballVz: -3.5,
      reactionTimer: 0.21,
      targetX: 0,
      dt: 0.1,
    });
    expect(delayed.cpuX).toBe(0);
    expect(delayed.reactionTimer).toBeCloseTo(0.11, 5);

    const reacting = stepCpuVolleyballChase({
      cpuX: delayed.cpuX,
      ballX: 1.6,
      ballVx: 1.2,
      ballVz: -3.5,
      reactionTimer: delayed.reactionTimer,
      targetX: delayed.targetX,
      dt: 0.2,
    });
    expect(reacting.cpuX).toBeGreaterThan(0);
    expect(reacting.cpuX).toBeLessThanOrEqual(VOLLEY_CPU_MOVE_SPEED * 0.2 + 1e-6);

    const resetting = stepCpuVolleyballChase({
      cpuX: 1.2,
      ballX: 1.2,
      ballVx: 0,
      ballVz: 3.5,
      reactionTimer: 0,
      targetX: 1.2,
      dt: 0.2,
    });
    expect(resetting.targetX).toBe(0);
    expect(resetting.cpuX).toBeLessThan(1.2);
  });

  it('pluralizes kitten cheer text properly for 0, 1, and multiple kittens', () => {
    expect(formatKittenCheerSuffix(0, true, 5)).toBe('');
    expect(formatKittenCheerSuffix(1, false, 1)).toBe('');
    expect(formatKittenCheerSuffix(1, true, 1)).toBe(' 1 kitten cheers!');
    expect(formatKittenCheerSuffix(2, false, 3)).toBe(' 2 kittens cheer!');
  });

  it('animates articulated Seal, Mouse, and Taboon volleyball poses and resets cleanly', () => {
    const sealGroup = buildSealMesh();
    const sealRig = sealGroup.userData.sealRig as SealRigController;
    expect(sealRig).toBeDefined();
    sealRig.updateVolleyballPose({
      totalTime: 1.2,
      moveVelX: 2.0,
      returnProgress: 0.5,
      isDiving: true,
    });
    const sealRoot = sealGroup.children[0];
    expect(sealRoot.position.y).toBeGreaterThan(0.1);
    expect(Math.abs(sealRoot.rotation.z)).toBeGreaterThan(0.05);
    sealRig.resetPose();
    expect(sealRoot.position.y).toBe(0);
    expect(sealRoot.rotation.z).toBe(0);

    const mouseGroup = buildMouseMesh();
    const mouseRig = mouseGroup.userData.mouseRig as MouseRigController;
    expect(mouseRig).toBeDefined();
    mouseRig.updateVolleyballPose({
      totalTime: 0.8,
      moveVelX: -1.8,
      returnProgress: 0.5,
      isDiving: false,
    });
    const mouseRoot = mouseGroup.children[0];
    expect(mouseRoot.position.y).toBeGreaterThan(0.2);
    mouseRig.resetPose();
    expect(mouseRoot.position.y).toBe(0);
    expect(mouseRoot.rotation.z).toBe(0);

    const taboon = buildTaboonVolleyballAvatar();
    taboon.setKittenCount(2);
    taboon.updateAnimation(0.5, 4.2, 0.25, 0, true);
    const bodyRoot = taboon.group.children[0];
    expect(Math.abs(bodyRoot.rotation.z)).toBeGreaterThan(0.1);
    taboon.updateAnimation(0.8, 0, 0, 0.5, true);
    expect(bodyRoot.position.y).toBeGreaterThan(0.1);
  });
});
