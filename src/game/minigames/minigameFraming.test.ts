import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { BeachVolleyball3D } from './beachVolleyball3D';
import { ConchMelody3D } from './conchMelody3D';
import { Connect4Game3D } from './connect4Game3D';

vi.mock('../../threeJSAssets/characters/taboon/taboonVolleyballAvatar', () => ({
  buildTaboonVolleyballAvatar: () => ({
    group: new THREE.Group(),
  }),
}));

function projectPoint(
  target: { position: THREE.Vector3; lookAt: THREE.Vector3; fov?: number },
  worldPoint: THREE.Vector3
): THREE.Vector3 {
  const cam = new THREE.PerspectiveCamera(target.fov ?? 52, 16 / 9, 0.1, 120);
  cam.position.copy(target.position);
  cam.lookAt(target.lookAt);
  cam.updateMatrixWorld();
  return worldPoint.clone().project(cam);
}

describe('Mini-game 3D camera framing & craft guarantees', () => {
  it('keeps Captain Squawk pirate hat cleanly framed with sky headroom in ConchMelody3D', () => {
    const scene = new THREE.Scene();
    const skyStationPos = new THREE.Vector3(-14.0, 0, 5.5);
    const conch = new ConchMelody3D(
      scene,
      skyStationPos,
      () => {},
      () => {}
    );
    const target = conch.getCameraTarget();

    // Captain Squawk perched at (skyStationPos.x + 0.92, 0.9, skyStationPos.z - 0.15) * scale 1.35 -> hat top ~ y=1.65
    const hatTopNdc = projectPoint(
      target,
      new THREE.Vector3(skyStationPos.x + 0.92, 1.65, skyStationPos.z - 0.15)
    );
    expect(hatTopNdc.y).toBeLessThan(0.75);
    expect(hatTopNdc.x).toBeGreaterThan(-0.9);
    expect(hatTopNdc.x).toBeLessThan(0.9);

    // Ensure recessed cavity extends in front of the pearlescent lipWing along local shell +Z
    const cavityFronts: number[] = [];
    const lipFronts: number[] = [];
    scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.geometry.computeBoundingBox();
      const bb = obj.geometry.boundingBox;
      if (!bb) return;
      const frontZ = obj.position.z + bb.max.z * obj.scale.z;
      if (obj.name === 'conch-lip-wing') {
        lipFronts.push(frontZ);
      } else if (obj.name === 'conch-cavity') {
        cavityFronts.push(frontZ);
      }
    });
    expect(lipFronts.length).toBe(4);
    expect(cavityFronts.length).toBe(4);
    for (let i = 0; i < 4; i++) {
      expect(cavityFronts[i]).toBeGreaterThan(lipFronts[i] + 0.01);
    }
  });

  it('clears the Connect-4 top crossbar below the top HUD banner and base above bottom controls', () => {
    const scene = new THREE.Scene();
    const deepStationPos = new THREE.Vector3(17.5, 0, 2.0);
    const connect4 = new Connect4Game3D(
      scene,
      deepStationPos,
      () => {},
      () => {}
    );
    const target = connect4.getCameraTarget();
    const rackCenter = new THREE.Vector3(deepStationPos.x + 0.65, 0, deepStationPos.z + 2.95);

    const topBeamNdc = projectPoint(target, rackCenter.clone().add(new THREE.Vector3(0, 2.06, 0)));
    const baseNdc = projectPoint(target, rackCenter);

    // Top MinigameStationHud banner occupies roughly NDC y >= 0.68
    expect(topBeamNdc.y).toBeLessThan(0.55);
    // Bottom Return-to-Beach pill occupies roughly NDC y <= -0.80
    expect(baseNdc.y).toBeGreaterThan(-0.72);
  });

  it('frames Taboon above bottom Volleyball action buttons while keeping net & opponents clear', () => {
    const scene = new THREE.Scene();
    const surfPos = new THREE.Vector3(-11.5, 0, -0.6);
    const seal = new THREE.Group();
    const mouse = new THREE.Group();
    const volleyball = new BeachVolleyball3D(
      scene,
      surfPos,
      seal,
      mouse,
      () => 0,
      () => {},
      () => {}
    );
    const target = volleyball.getCameraTarget();

    const taboonFeetNdc = projectPoint(target, new THREE.Vector3(surfPos.x, 0, surfPos.z + 2.22));
    const cpuFeetNdc = projectPoint(target, new THREE.Vector3(surfPos.x, 0, surfPos.z - 2.22));
    const leftCornerNdc = projectPoint(
      target,
      new THREE.Vector3(surfPos.x - 2.08, 0, surfPos.z + 2.22)
    );
    const rightCornerNdc = projectPoint(
      target,
      new THREE.Vector3(surfPos.x + 2.08, 0, surfPos.z + 2.22)
    );

    // Bottom Volleyball buttons + Return to Beach occupy roughly NDC y <= -0.62
    expect(taboonFeetNdc.y).toBeGreaterThan(-0.55);
    expect(cpuFeetNdc.y).toBeLessThan(0.62);
    expect(leftCornerNdc.x).toBeGreaterThan(-0.92);
    expect(rightCornerNdc.x).toBeLessThan(0.92);
  });
});
