import * as THREE from 'three';
import type { SouvenirRarity, SouvenirType } from '../../game/souvenirs';
import { buildFishSouvenirMesh } from '../characters/fish/fishMeshBuilder';
import {
  buildKittenSouvenir,
  type KittenSouvenirHandle,
} from '../characters/kitten/kittenSouvenirBuilder';
import { GeometryBatchCollector } from '../shared/geometryBatcher';

export interface BuiltSouvenirAsset {
  type: SouvenirType;
  rarity: SouvenirRarity;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  kittenHandle?: KittenSouvenirHandle;
}

/**
 * Builds the sculpted Dog Bone souvenir using LatheGeometry hourglass shaft + batched sphere condyles
 * (+ Driftwood-Carved Bone rare variant #80).
 */
export function buildBoneSouvenirMesh(isRareDriftwood = false): THREE.Group {
  const group = new THREE.Group();
  group.name = isRareDriftwood ? 'souvenir_driftwood_bone' : 'souvenir_bone';

  const collector = new GeometryBatchCollector();
  const boneMat = new THREE.MeshStandardMaterial({
    color: isRareDriftwood ? '#c49a6c' : '#faf5e8',
    roughness: isRareDriftwood ? 0.82 : 0.42,
    metalness: 0.04,
  });

  // LatheGeometry hourglass central shaft
  const shaftProfile = [
    new THREE.Vector2(0.046, -0.14),
    new THREE.Vector2(0.036, -0.09),
    new THREE.Vector2(0.028, 0.0),
    new THREE.Vector2(0.036, 0.09),
    new THREE.Vector2(0.046, 0.14),
  ];
  const shaftGeo = new THREE.LatheGeometry(shaftProfile, 14);
  collector.add(shaftGeo, boneMat, { rotation: [0, 0, Math.PI / 2] });

  // 4 rounded sphere condyle knobs (2 on each end)
  for (const endX of [-0.145, 0.145]) {
    for (const knobZ of [-0.036, 0.036]) {
      collector.add(new THREE.SphereGeometry(0.046, 10, 8), boneMat, {
        position: [endX, 0.008, knobZ],
      });
    }
  }

  collector.build(group, { namePrefix: 'bone_mesh' });
  return group;
}

/**
 * Composes the 3D souvenir mesh for a completed round (fish / kitten+shell / bone)
 * with rare variant styling (#80) and a zero-draw-call raycast click proxy.
 */
export function buildSouvenirAsset(
  type: SouvenirType,
  rarity: SouvenirRarity = 'standard',
): BuiltSouvenirAsset {
  const isRare = rarity === 'rare';
  const group = new THREE.Group();
  group.name = `souvenir_root_${type}_${rarity}`;

  let kittenHandle: KittenSouvenirHandle | undefined;

  if (type === 'fish') {
    const fish = buildFishSouvenirMesh(isRare);
    fish.rotation.y = Math.PI * 0.35;
    group.add(fish);
  } else if (type === 'kitten') {
    kittenHandle = buildKittenSouvenir(isRare);
    group.add(kittenHandle.group);
  } else {
    const bone = buildBoneSouvenirMesh(isRare);
    bone.rotation.y = 0.25;
    group.add(bone);
  }

  // Zero-draw-call click proxy prioritized first in board raycast hierarchy
  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 8, 6),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.name = 'souvenir_hit_proxy';
  hitMesh.position.y = 0.1;
  hitMesh.userData.interactiveType = 'souvenir';
  group.add(hitMesh);

  return { type, rarity, group, hitMesh, kittenHandle };
}
