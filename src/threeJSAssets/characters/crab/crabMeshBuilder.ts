import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';

/**
 * Builds the scuttling red beach crab companion with batched shell/pincers and eyes.
 */
export function buildCrabMesh(): THREE.Group {
  const crab = new THREE.Group();
  crab.name = 'BeachCrab';
  const batch = new GeometryBatchCollector();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.55 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });

  batch.add(new THREE.SphereGeometry(0.09, 12, 10), bodyMat, 'CrabShellAndPincers', {
    scale: [1.35, 0.55, 1.0],
  });

  const eyeGeo = new THREE.SphereGeometry(0.018, 6, 6);
  const pincerGeo = new THREE.SphereGeometry(0.04, 8, 8);
  for (const side of [-1, 1]) {
    batch.add(eyeGeo, eyeMat, 'CrabEyes', { position: [side * 0.045, 0.06, 0.06] }, false);
    batch.add(
      pincerGeo,
      bodyMat,
      'CrabShellAndPincers',
      { position: [side * 0.12, 0.02, 0.09], scale: [0.8, 0.5, 1.3] },
      false
    );
  }
  eyeGeo.dispose();
  pincerGeo.dispose();

  batch.flushInto(crab);
  return crab;
}
