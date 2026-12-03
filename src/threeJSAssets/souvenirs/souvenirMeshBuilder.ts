import * as THREE from 'three';
import { type SouvenirType } from '../../game/souvenirs';
import { buildFishMesh } from '../characters/fish/fishMeshBuilder';
import { buildKittenSouvenirGroup } from '../characters/kitten/kittenSouvenirBuilder';
import { GeometryBatchCollector } from '../shared/geometryBatcher';
import { disposeObject3DResources } from '../shared/resourceDisposer';

export { disposeObject3DResources };

function buildBoneSouvenir(group: THREE.Group) {
  const boneGroup = new THREE.Group();
  const batch = new GeometryBatchCollector();
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    roughness: 0.4,
    metalness: 0.06,
  });

  // Flared hourglass shaft via LatheGeometry
  const lathePoints = [
    new THREE.Vector2(0.068, -0.185),
    new THREE.Vector2(0.052, -0.12),
    new THREE.Vector2(0.041, 0.0),
    new THREE.Vector2(0.052, 0.12),
    new THREE.Vector2(0.068, 0.185),
  ];
  batch.add(new THREE.LatheGeometry(lathePoints, 16), boneMat, 'BoneMesh', {
    rotation: [0, 0, Math.PI / 2],
  });

  // Sculpted asymmetric condyle lobes at both ends
  const condyleGeo = new THREE.SphereGeometry(0.068, 14, 12);
  for (const endDir of [-1, 1]) {
    batch.add(
      condyleGeo,
      boneMat,
      'BoneMesh',
      { position: [endDir * 0.215, 0.052, 0.014], scale: [1.12, 1.05, 0.96] },
      false
    );
    batch.add(
      condyleGeo,
      boneMat,
      'BoneMesh',
      { position: [endDir * 0.205, -0.048, -0.016], scale: [1.04, 0.96, 1.02] },
      false
    );
  }
  condyleGeo.dispose();

  batch.flushInto(boneGroup);
  group.add(boneGroup);
}

/**
 * Populates a THREE.Group with the procedural 3D souvenir mesh for a given SouvenirType,
 * composing the fish & kitten character models alongside the sculpted dog bone.
 */
export function populateSouvenirGroup(group: THREE.Group, type: SouvenirType) {
  // Dispose previous children only so the reusable host `group` is never marked disposed
  // (which would cancel async Blender GLB upgrades attached to its newly built children).
  for (const child of [...group.children]) {
    group.remove(child);
    disposeObject3DResources(child);
  }
  delete group.userData.kittenRig;
  group.position.set(0, 0.15, -0.2);

  if (type === 'fish') {
    group.add(buildFishMesh());
  } else if (type === 'kitten') {
    group.userData.kittenRig = buildKittenSouvenirGroup(group);
  } else {
    buildBoneSouvenir(group);
  }
}
