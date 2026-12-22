// @vitest-environment happy-dom
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { publishFpPosture, useFpPosture } from '../fpPostureStore';
import { freezeStaticTransform } from '../../threeJSAssets/shared/geometryBatcher';
import { buildIslandLandmarks } from '../../threeJSAssets/environment/islandLandmarks';
import {
  createParticlePool3D,
  updateParticlePool3D,
} from '../../threeJSAssets/environment/sandBoardMeshes';
import { FpSandDecalPool } from './fpSandDecalPool';

vi.mock('../../threeJSAssets/textures/fpCatDecalTextures', () => ({
  createFpPawPrintTexture: () => new THREE.DataTexture(new Uint8Array(4), 1, 1),
  createFpScratchTexture: () => new THREE.DataTexture(new Uint8Array(4), 1, 1),
}));

describe('performance optimization invariants', () => {
  it('freezes static transforms with accurate world matrices', () => {
    const parent = new THREE.Group();
    parent.position.set(4, 1, -2);
    const child = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    child.position.set(2, 0, 3);
    parent.add(child);

    freezeStaticTransform(parent);

    expect(parent.matrixAutoUpdate).toBe(false);
    expect(parent.matrixWorldAutoUpdate).toBe(false);
    expect(child.matrixAutoUpdate).toBe(false);
    expect(child.matrixWorldAutoUpdate).toBe(false);

    const worldPos = new THREE.Vector3().setFromMatrixPosition(child.matrixWorld);
    expect(worldPos.x).toBeCloseTo(6, 5);
    expect(worldPos.y).toBeCloseTo(1, 5);
    expect(worldPos.z).toBeCloseTo(1, 5);
  });

  it('publishes fpPosture transitions to subscribed leaf hooks without redundant notifications', () => {
    publishFpPosture(null);
    let renderCount = 0;
    const { result } = renderHook(() => {
      renderCount++;
      return useFpPosture();
    });
    expect(result.current).toBeNull();
    const afterMount = renderCount;

    act(() => publishFpPosture({ mode: 'stalking', pounceChargePct: 0, isCrouched: true }));
    expect(result.current?.mode).toBe('stalking');
    expect(renderCount).toBe(afterMount + 1);

    // Identical posture snapshot should not re-render
    act(() => publishFpPosture({ mode: 'stalking', pounceChargePct: 0, isCrouched: true }));
    expect(renderCount).toBe(afterMount + 1);

    act(() => publishFpPosture(null));
    expect(result.current).toBeNull();
  });

  it('uses 2 InstancedMesh pools for FpSandDecalPool with 0 draw calls when idle and clean fade/dispose', () => {
    const scene = new THREE.Scene();
    const pool = new FpSandDecalPool(scene);

    const instanced: THREE.InstancedMesh[] = [];
    scene.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh) instanced.push(obj);
    });
    expect(instanced.length).toBe(2);
    expect(instanced.every((m) => !m.visible && !m.matrixAutoUpdate)).toBe(true);

    // Stamp dry-sand paw print and scratch
    pool.stamp(0, 1.5, 0.2, false);
    pool.stamp(0.5, 1.5, 0.4, true);
    expect(instanced.every((m) => m.visible)).toBe(true);

    // Advance past 12s decal lifetime -> both channels auto-hide
    pool.update(6.0);
    expect(instanced.every((m) => m.visible)).toBe(true);
    pool.update(6.5);
    expect(instanced.every((m) => !m.visible)).toBe(true);

    // Shallow water / elevated pier skip stamping
    pool.stamp(0, -4.0, 0, false);
    expect(instanced.every((m) => !m.visible)).toBe(true);

    pool.dispose();
    expect(scene.children.length).toBe(0);
  });

  it('short-circuits idle particle pool updates and batches static island landmarks', () => {
    const scene = new THREE.Scene();
    const pool = createParticlePool3D(scene);
    expect(pool.activeCount).toBe(0);
    expect(pool.mesh.matrixAutoUpdate).toBe(false);

    // Idle update returns immediately without marking instanceMatrix dirty
    pool.mesh.instanceMatrix.needsUpdate = false;
    updateParticlePool3D(pool, 0.016);
    expect(pool.mesh.visible).toBe(false);

    const landmarkScene = new THREE.Scene();
    const landmarks = buildIslandLandmarks(landmarkScene);
    let frozenMeshCount = 0;
    let totalNetCords = 0;
    landmarks.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && !obj.matrixAutoUpdate) frozenMeshCount++;
      if (obj.name === 'CourtNetCords') totalNetCords++;
    });
    expect(frozenMeshCount).toBeGreaterThanOrEqual(40);
    expect(totalNetCords).toBe(1);
  });
});
