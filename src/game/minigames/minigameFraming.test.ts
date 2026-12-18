import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { ATMOSPHERE_PRESETS } from '../../threeJSAssets/environment/atmospherePresets';
import { populateBeachProps, updateBeachProps } from '../../threeJSAssets/environment/beachProps';
import {
  BOARD_CAMERA_NEUTRAL_LOOK_AT,
  BOARD_CAMERA_NEUTRAL_POS,
} from '../scene/boardOrbitController';
import { resolveResponsiveCameraTarget } from '../scene/islandInteractionManager';
import { BeachVolleyball3D } from './beachVolleyball3D';
import { ConchMelody3D } from './conchMelody3D';
import { Connect4Game3D } from './connect4Game3D';
import { ShellShuffle3D } from './shellShuffle3D';

vi.mock('../../threeJSAssets/characters/taboon/taboonVolleyballAvatar', () => ({
  buildTaboonVolleyballAvatar: () => ({
    group: new THREE.Group(),
    updateAnimation: vi.fn(),
    setKittenCount: vi.fn(),
  }),
}));

function projectPoint(
  target: { position: THREE.Vector3; lookAt: THREE.Vector3; fov?: number },
  worldPoint: THREE.Vector3,
  aspect = 16 / 9
): THREE.Vector3 {
  const cam = new THREE.PerspectiveCamera(target.fov ?? 52, aspect, 0.1, 120);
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

  it('keeps desktop 16:9 mini-game cameras unchanged and fits all 4 mini-games cleanly inside 390x844 phones', () => {
    const mobileAspect = 390 / 844;
    const scene = new THREE.Scene();

    const skyStationPos = new THREE.Vector3(-14.0, 0, 5.5);
    const conchBase = new ConchMelody3D(
      scene,
      skyStationPos,
      () => {},
      () => {}
    ).getCameraTarget();
    const conchDesktop = resolveResponsiveCameraTarget(conchBase, 16 / 9);
    expect(conchDesktop.fov).toBe(conchBase.fov);
    expect(conchDesktop.position.distanceTo(conchBase.position)).toBeLessThan(1e-6);

    const conchPhone = resolveResponsiveCameraTarget(conchBase, mobileAspect);
    const leftConchNdc = projectPoint(
      conchPhone,
      new THREE.Vector3(skyStationPos.x - 0.98, 0.59, skyStationPos.z - 0.85),
      mobileAspect
    );
    const squawkNdc = projectPoint(
      conchPhone,
      new THREE.Vector3(skyStationPos.x + 0.92, 1.5, skyStationPos.z - 0.15),
      mobileAspect
    );
    expect(leftConchNdc.x).toBeGreaterThan(-0.95);
    expect(squawkNdc.x).toBeLessThan(0.95);

    const deepPos = new THREE.Vector3(17.5, 0, 2.0);
    const c4Phone = resolveResponsiveCameraTarget(
      new Connect4Game3D(
        scene,
        deepPos,
        () => {},
        () => {}
      ).getCameraTarget(),
      mobileAspect
    );
    const rackLeft = projectPoint(
      c4Phone,
      new THREE.Vector3(deepPos.x + 0.65 - 1.24, 1.0, deepPos.z + 2.95),
      mobileAspect
    );
    const rackRight = projectPoint(
      c4Phone,
      new THREE.Vector3(deepPos.x + 0.65 + 1.24, 1.0, deepPos.z + 2.95),
      mobileAspect
    );
    expect(rackLeft.x).toBeGreaterThan(-0.95);
    expect(rackRight.x).toBeLessThan(0.95);

    const pavilionPos = new THREE.Vector3(6.0, 0, -2.0);
    const shufflePhone = resolveResponsiveCameraTarget(
      new ShellShuffle3D(
        scene,
        pavilionPos,
        () => {},
        () => {}
      ).getCameraTarget(),
      mobileAspect
    );
    const coconutLeft = projectPoint(
      shufflePhone,
      new THREE.Vector3(pavilionPos.x - 0.96, 0.58, pavilionPos.z),
      mobileAspect
    );
    const coconutRight = projectPoint(
      shufflePhone,
      new THREE.Vector3(pavilionPos.x + 0.96, 0.58, pavilionPos.z),
      mobileAspect
    );
    expect(coconutLeft.x).toBeGreaterThan(-0.95);
    expect(coconutRight.x).toBeLessThan(0.95);

    const surfPos = new THREE.Vector3(-11.5, 0, -0.6);
    const volleyPhone = resolveResponsiveCameraTarget(
      new BeachVolleyball3D(
        scene,
        surfPos,
        new THREE.Group(),
        new THREE.Group(),
        () => 0,
        () => {},
        () => {}
      ).getCameraTarget(),
      mobileAspect
    );
    const sidelineLeft = projectPoint(
      volleyPhone,
      new THREE.Vector3(surfPos.x - 2.08, 0, surfPos.z + 2.22),
      mobileAspect
    );
    const sidelineRight = projectPoint(
      volleyPhone,
      new THREE.Vector3(surfPos.x + 2.08, 0, surfPos.z + 2.22),
      mobileAspect
    );
    expect(sidelineLeft.x).toBeGreaterThan(-0.96);
    expect(sidelineRight.x).toBeLessThan(0.96);
  });

  it('frames Sunset sun, Starlight moon, and offshore Octopus cleanly inside neutral Board camera', () => {
    const scene = new THREE.Scene();
    const props = populateBeachProps(scene);
    const boardCam = {
      position: BOARD_CAMERA_NEUTRAL_POS,
      lookAt: BOARD_CAMERA_NEUTRAL_LOOK_AT,
      fov: 54,
    };

    updateBeachProps(props, 0, 1, 0);
    expect(props.sunDiscMesh.visible).toBe(true);
    const sunTop = projectPoint(
      boardCam,
      props.sunDiscMesh.position.clone().add(new THREE.Vector3(0, 1.05, 0))
    );
    expect(sunTop.y).toBeLessThan(0.99);
    expect(sunTop.x).toBeGreaterThan(-0.95);

    updateBeachProps(props, 0, 0, 1);
    expect(props.moonMesh.visible).toBe(true);
    const moonTop = projectPoint(
      boardCam,
      props.moonMesh.position.clone().add(new THREE.Vector3(0, 0.9, 0))
    );
    expect(moonTop.y).toBeLessThan(0.99);
    expect(moonTop.x).toBeLessThan(0.95);

    const octopusProj = projectPoint(boardCam, props.octopus.position);
    expect(octopusProj.x).toBeGreaterThan(-0.9);
    expect(ATMOSPHERE_PRESETS.starlight.celestialDir.y).toBeGreaterThan(0);
  });

  it('attenuates ShellShuffle3D table shadows on lift and activates Volleyball Match-Point halo at 4 points', () => {
    const scene = new THREE.Scene();
    const shuffle = new ShellShuffle3D(
      scene,
      new THREE.Vector3(7.1, 0, 1.8),
      () => {},
      () => {}
    );
    shuffle.start();
    const shadows = (shuffle as unknown as { shellShadows: THREE.Mesh[] }).shellShadows;
    expect(shadows).toHaveLength(3);
    const restingScale = shadows[0].scale.x;
    shuffle.update(0.3, 0.3);
    expect(shadows[0].scale.x).toBeLessThan(restingScale);
    shuffle.dispose();

    const volley = new BeachVolleyball3D(
      scene,
      new THREE.Vector3(-11.5, 0, -0.6),
      new THREE.Group(),
      new THREE.Group(),
      () => 0,
      () => {},
      () => {}
    );
    volley.start();
    volley.update(0.016, 0.1);
    const vfx = (volley as unknown as { vfx: { matchPointGlow: THREE.Mesh } }).vfx;
    expect(vfx.matchPointGlow.visible).toBe(false);
    (volley as unknown as { playerScore: number }).playerScore = 4;
    volley.update(0.016, 0.2);
    expect(vfx.matchPointGlow.visible).toBe(true);
    volley.dispose();
  });
});
