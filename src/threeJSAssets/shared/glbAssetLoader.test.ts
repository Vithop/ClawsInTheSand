import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearHeroGlbByteCache,
  HERO_MODEL_PATHS,
  indexGlbBones,
  isHeroGlbEnabled,
  loadHeroGlb,
  prepareHeroGlbShadows,
  resolveHeroModelUrl,
  setHeroGlbEnabled,
} from './glbAssetLoader';
import { disposeObject3DResources } from './resourceDisposer';

describe('glbAssetLoader', () => {
  afterEach(() => {
    clearHeroGlbByteCache();
    setHeroGlbEnabled(true);
    vi.restoreAllMocks();
  });

  it('resolves relative model URLs safely for ./ and subpath bases', () => {
    expect(resolveHeroModelUrl('sandcastle', './')).toBe('./models/environment/sandcastle.glb');
    expect(resolveHeroModelUrl('buster', '/claws/')).toBe('/claws/models/characters/buster.glb');
    expect(resolveHeroModelUrl('taboon_paw', '/claws')).toBe(
      '/claws/models/characters/taboon_paw.glb'
    );
    expect(Object.keys(HERO_MODEL_PATHS)).toEqual([
      'sandcastle',
      'buster',
      'taboon_paw',
      'kitten',
      'shell_cradle',
    ]);
  });

  it('returns null gracefully when disabled or aborted', async () => {
    setHeroGlbEnabled(false);
    expect(isHeroGlbEnabled()).toBe(false);
    expect(await loadHeroGlb('buster')).toBeNull();

    setHeroGlbEnabled(true);
    const ac = new AbortController();
    ac.abort();
    expect(await loadHeroGlb('sandcastle', ac.signal)).toBeNull();
  });

  it('configures shadows and disables frustum culling on SkinnedMeshes', () => {
    const root = new THREE.Group();
    const regular = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial()
    );
    const skinned = new THREE.SkinnedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial()
    );
    const bone = new THREE.Bone();
    bone.name = 'Head';
    root.add(regular, skinned, bone);

    prepareHeroGlbShadows(root, true, false);
    expect(regular.castShadow).toBe(true);
    expect(regular.receiveShadow).toBe(false);
    expect(skinned.castShadow).toBe(true);
    expect(skinned.frustumCulled).toBe(false);

    const bones = indexGlbBones(root);
    expect(bones.get('Head')).toBe(bone);

    disposeObject3DResources(root);
  });

  it('disposes SkinnedMesh skeleton and shared textures without double-disposal errors', () => {
    const sharedTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    const texDisposeSpy = vi.spyOn(sharedTex, 'dispose');
    const matA = new THREE.MeshStandardMaterial({ map: sharedTex });
    const matB = new THREE.MeshStandardMaterial({ map: sharedTex });
    const bone = new THREE.Bone();
    const skeleton = new THREE.Skeleton([bone]);
    const skelDisposeSpy = vi.spyOn(skeleton, 'dispose');

    const root = new THREE.Group();
    const meshA = new THREE.SkinnedMesh(new THREE.BoxGeometry(1, 1, 1), matA);
    meshA.bind(skeleton);
    const meshB = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), matB);
    root.add(meshA, meshB);

    disposeObject3DResources(root);
    expect(texDisposeSpy).toHaveBeenCalledTimes(1);
    expect(skelDisposeSpy).toHaveBeenCalledTimes(1);
  });
});
