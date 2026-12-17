import * as THREE from 'three';
import { LOST_KEEPSAKES } from '../../game/rpg/rpgActivities';
import type { SouvenirCollection } from '../../game/souvenirs';

export interface BuriedMoundSite {
  id: string;
  position: readonly [number, number, number];
}

export const BURIED_MOUND_SITES: readonly BuriedMoundSite[] = [
  { id: 'mound_cove_east', position: [3.8, 0, 1.2] },
  { id: 'mound_surf_trail', position: [-7.2, 0, 3.4] },
  { id: 'mound_castle_dune', position: [10.6, 0, 8.2] },
  { id: 'mound_pier_meadow', position: [-11.8, 0, 9.5] },
  { id: 'mound_camp_ridge', position: [6.4, 0, 13.4] },
];

export const SHORELINE_BOTTLE_SITES: readonly {
  id: string;
  position: readonly [number, number, number];
}[] = [
  { id: 'bottle_west', position: [-5.6, 0.05, -1.95] },
  { id: 'bottle_east', position: [4.8, 0.05, -1.92] },
  { id: 'bottle_surf', position: [-14.4, 0.05, -1.98] },
];

export interface TrophyRackPoolsHandle {
  group: THREE.Group;
  syncSouvenirs(collection: SouvenirCollection): void;
}

/**
 * Builds the 3 InstancedMesh souvenir miniature pools (Fish / Kitten / Bone = 3 draw calls max,
 * 0 when empty) seated cleanly across the Driftwood Trophy Rack shelves at (9.2, 0, 4.8).
 */
export function buildTrophyRackPools(): TrophyRackPoolsHandle {
  const group = new THREE.Group();
  group.name = 'trophy_rack_miniatures';

  const maxPerRow = 8;
  const fishGeo = new THREE.SphereGeometry(0.085, 8, 6);
  fishGeo.scale(1.65, 0.72, 0.52);
  const fishMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    roughness: 0.26,
    metalness: 0.35,
  });
  const fishPool = new THREE.InstancedMesh(fishGeo, fishMat, maxPerRow);
  fishPool.count = 0;
  fishPool.visible = false;

  const kittenGeo = new THREE.SphereGeometry(0.08, 8, 6);
  kittenGeo.scale(1.0, 0.95, 1.15);
  const kittenMat = new THREE.MeshStandardMaterial({ color: '#f6c27a', roughness: 0.72 });
  const kittenPool = new THREE.InstancedMesh(kittenGeo, kittenMat, maxPerRow);
  kittenPool.count = 0;
  kittenPool.visible = false;

  const boneGeo = new THREE.BoxGeometry(0.18, 0.055, 0.065);
  const boneMat = new THREE.MeshStandardMaterial({ color: '#faf5e8', roughness: 0.42 });
  const bonePool = new THREE.InstancedMesh(boneGeo, boneMat, maxPerRow);
  bonePool.count = 0;
  bonePool.visible = false;

  group.add(fishPool, kittenPool, bonePool);

  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  const layoutRow = (
    mesh: THREE.InstancedMesh,
    total: number,
    rareCount: number,
    shelfY: number,
    baseColor: string,
    rareColor: string,
  ) => {
    const visibleCount = Math.min(maxPerRow, Math.max(0, total));
    mesh.count = visibleCount;
    mesh.visible = visibleCount > 0;
    for (let i = 0; i < visibleCount; i++) {
      const x = (i - (visibleCount - 1) * 0.5) * 0.21;
      dummy.position.set(x, shelfY, 0.02);
      dummy.rotation.set(0, (i % 2 === 0 ? 1 : -1) * 0.14, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      colorTmp.set(i < rareCount ? rareColor : baseColor);
      mesh.setColorAt(i, colorTmp);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  return {
    group,
    syncSouvenirs(collection: SouvenirCollection): void {
      layoutRow(fishPool, collection.fish, collection.rareFish, 1.24, '#38bdf8', '#fbbf24');
      layoutRow(kittenPool, collection.kittens, collection.rareKittens, 0.88, '#f6c27a', '#fb923c');
      layoutRow(bonePool, collection.bones, collection.rareBones, 0.52, '#faf5e8', '#c49a6c');
    },
  };
}

export interface IslandCollectiblePoolsHandle {
  group: THREE.Group;
  syncDugMounds(dugIds: readonly string[]): void;
  syncFoundKeepsakes(foundIds: readonly string[]): void;
  setActiveBottleIndex(idx: number | null): void;
  update(elapsedTime: number): void;
}

/**
 * Builds mandatory InstancedMesh pools (1 draw call each) for:
 * - Buried Treasure Mounds (#25, 5 sites)
 * - Shoreline Message Bottles / Flotsam (#29/#51)
 * - 5 Lost-and-Found Keepsakes (#59)
 */
export function buildIslandCollectiblePools(): IslandCollectiblePoolsHandle {
  const group = new THREE.Group();
  group.name = 'island_collectible_pools';

  // 1. Buried Sand Mounds (1 InstancedMesh)
  const moundGeo = new THREE.SphereGeometry(0.42, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55);
  moundGeo.scale(1.18, 0.56, 1.05);
  const moundMat = new THREE.MeshStandardMaterial({ color: '#d8b071', roughness: 0.94 });
  const moundPool = new THREE.InstancedMesh(moundGeo, moundMat, BURIED_MOUND_SITES.length);
  moundPool.name = 'buried_treasure_mounds';
  moundPool.receiveShadow = true;
  group.add(moundPool);

  // 2. Shoreline Message Bottles (1 InstancedMesh)
  const bottleGeo = new THREE.CylinderGeometry(0.045, 0.052, 0.24, 8);
  bottleGeo.rotateZ(Math.PI / 2);
  const bottleMat = new THREE.MeshStandardMaterial({
    color: '#67e8f9',
    emissive: '#0891b2',
    emissiveIntensity: 0.35,
    roughness: 0.18,
    metalness: 0.1,
    transparent: true,
    opacity: 0.86,
  });
  const bottlePool = new THREE.InstancedMesh(bottleGeo, bottleMat, SHORELINE_BOTTLE_SITES.length);
  bottlePool.name = 'shoreline_bottles';
  group.add(bottlePool);

  // 3. 5 Lost-and-Found Keepsakes (1 glowing golden InstancedMesh)
  const keepsakeGeo = new THREE.OctahedronGeometry(0.11, 0);
  const keepsakeMat = new THREE.MeshStandardMaterial({
    color: '#fde047',
    emissive: '#f59e0b',
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.5,
  });
  const keepsakePool = new THREE.InstancedMesh(keepsakeGeo, keepsakeMat, LOST_KEEPSAKES.length);
  keepsakePool.name = 'lost_keepsakes';
  group.add(keepsakePool);

  const dummy = new THREE.Object3D();
  let dugSet = new Set<string>();
  let foundKeepsakeSet = new Set<string>();
  let activeBottleIdx: number | null = 0;

  const refreshMounds = () => {
    let visibleAny = false;
    BURIED_MOUND_SITES.forEach((site, i) => {
      const dug = dugSet.has(site.id);
      if (dug) {
        dummy.position.set(site.position[0], -2, site.position[2]);
        dummy.scale.setScalar(0.0001);
      } else {
        visibleAny = true;
        dummy.position.set(site.position[0], 0.01, site.position[2]);
        dummy.rotation.set(0, i * 0.9, 0);
        dummy.scale.setScalar(1);
      }
      dummy.updateMatrix();
      moundPool.setMatrixAt(i, dummy.matrix);
    });
    moundPool.visible = visibleAny;
    moundPool.instanceMatrix.needsUpdate = true;
  };

  refreshMounds();

  return {
    group,
    syncDugMounds(dugIds: readonly string[]): void {
      dugSet = new Set(dugIds);
      refreshMounds();
    },
    syncFoundKeepsakes(foundIds: readonly string[]): void {
      foundKeepsakeSet = new Set(foundIds);
    },
    setActiveBottleIndex(idx: number | null): void {
      activeBottleIdx = idx;
    },
    update(elapsedTime: number): void {
      let anyBottle = false;
      SHORELINE_BOTTLE_SITES.forEach((site, i) => {
        const show = activeBottleIdx === null || activeBottleIdx === i;
        if (show) {
          anyBottle = true;
          dummy.position.set(
            site.position[0],
            site.position[1] + Math.sin(elapsedTime * 2.2 + i) * 0.018,
            site.position[2],
          );
          dummy.rotation.set(0.15, i * 0.7 + Math.sin(elapsedTime * 1.4 + i) * 0.16, 0.12);
          dummy.scale.setScalar(1);
        } else {
          dummy.position.set(0, -5, 0);
          dummy.scale.setScalar(0.0001);
        }
        dummy.updateMatrix();
        bottlePool.setMatrixAt(i, dummy.matrix);
      });
      bottlePool.visible = anyBottle;
      bottlePool.instanceMatrix.needsUpdate = true;

      let anyKeepsake = false;
      LOST_KEEPSAKES.forEach((ks, i) => {
        if (foundKeepsakeSet.has(ks.id)) {
          dummy.position.set(0, -5, 0);
          dummy.scale.setScalar(0.0001);
        } else {
          anyKeepsake = true;
          dummy.position.set(
            ks.position[0],
            ks.position[1] + 0.12 + Math.sin(elapsedTime * 2.8 + i * 1.2) * 0.045,
            ks.position[2],
          );
          dummy.rotation.set(0.3, elapsedTime * 1.6 + i, 0.2);
          dummy.scale.setScalar(1);
        }
        dummy.updateMatrix();
        keepsakePool.setMatrixAt(i, dummy.matrix);
      });
      keepsakePool.visible = anyKeepsake;
      keepsakePool.instanceMatrix.needsUpdate = true;
    },
  };
}
