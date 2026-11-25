import * as THREE from 'three';

/**
 * Builds a coastal seagull with two articulated wings for soaring flap animation.
 */
export function buildSeagullMesh(): THREE.Group {
  const gull = new THREE.Group();
  gull.name = 'Seagull';
  const wingMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  [-1, 1].forEach((side) => {
    const wingGeo = new THREE.PlaneGeometry(0.38, 0.12);
    const wing = new THREE.Mesh(wingGeo, wingMat);
    wing.name = side < 0 ? 'Wing_Left' : 'Wing_Right';
    wing.position.set(side * 0.18, 0, 0);
    wing.rotation.x = Math.PI / 2;
    wing.rotation.y = side * 0.25;
    gull.add(wing);
  });
  return gull;
}
