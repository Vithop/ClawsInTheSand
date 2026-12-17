import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';

const SCALE_INSTANCE_COUNT = 110;

/**
 * Builds the iridescent coastal fish souvenir mesh with 110 InstancedMesh shimmering scales
 * (plus Golden Koi rare variant #80).
 */
export function buildFishSouvenirMesh(isRareGoldenKoi = false): THREE.Group {
  const group = new THREE.Group();
  group.name = isRareGoldenKoi ? 'souvenir_golden_koi' : 'souvenir_fish';

  const bodyMat = new THREE.MeshStandardMaterial({
    color: isRareGoldenKoi ? '#f59e0b' : '#38bdf8',
    roughness: 0.24,
    metalness: isRareGoldenKoi ? 0.55 : 0.35,
  });
  const finMat = new THREE.MeshStandardMaterial({
    color: isRareGoldenKoi ? '#fef08a' : '#fb7185',
    roughness: 0.42,
    side: THREE.DoubleSide,
  });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.15 });
  const scleraMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 });

  const collector = new GeometryBatchCollector();
  // Streamlined fish body
  collector.add(new THREE.SphereGeometry(0.11, 14, 10), bodyMat, {
    scale: [0.58, 0.88, 1.75],
  });
  // Forked tail fin
  collector.add(new THREE.ConeGeometry(0.085, 0.14, 4), finMat, {
    position: [0, 0.025, -0.22],
    rotation: [Math.PI / 2, 0, 0],
    scale: [0.22, 1.0, 1.0],
  });
  collector.add(new THREE.ConeGeometry(0.075, 0.13, 4), finMat, {
    position: [0, -0.025, -0.22],
    rotation: [Math.PI / 2, 0, 0],
    scale: [0.22, 1.0, 1.0],
  });
  // Dorsal fin & side pectoral fins
  collector.add(new THREE.ConeGeometry(0.055, 0.1, 4), finMat, {
    position: [0, 0.105, -0.02],
    rotation: [-0.45, 0, 0],
    scale: [0.2, 1.0, 1.2],
  });
  for (const side of [-1, 1]) {
    collector.add(new THREE.ConeGeometry(0.04, 0.09, 4), finMat, {
      position: [side * 0.068, -0.02, 0.03],
      rotation: [0.4, side * 0.45, side * -1.1],
      scale: [0.22, 1.0, 0.9],
    });
    collector.add(new THREE.SphereGeometry(0.021, 8, 6), scleraMat, {
      position: [side * 0.046, 0.028, 0.12],
    });
    collector.add(new THREE.SphereGeometry(0.012, 6, 6), eyeMat, {
      position: [side * 0.055, 0.028, 0.13],
    });
  }
  collector.build(group, { namePrefix: 'fish_body' });

  // 110 InstancedMesh shimmering iridescent scales arranged along both flanks (1 draw call!)
  const scaleGeo = new THREE.CircleGeometry(0.015, 6);
  const scaleMat = new THREE.MeshStandardMaterial({
    color: isRareGoldenKoi ? '#fde047' : '#a5f3fc',
    roughness: 0.16,
    metalness: 0.65,
    side: THREE.DoubleSide,
  });
  const scales = new THREE.InstancedMesh(scaleGeo, scaleMat, SCALE_INSTANCE_COUNT);
  scales.name = 'fish_iridescent_scales';

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let idx = 0;
  for (let side = -1; side <= 1; side += 2) {
    for (let row = 0; row < 5 && idx < SCALE_INSTANCE_COUNT; row++) {
      const v = (row / 4 - 0.5) * 1.15;
      for (let col = 0; col < 11 && idx < SCALE_INSTANCE_COUNT; col++) {
        const u = (col / 10 - 0.5) * 1.35;
        const r2 = u * u * 0.65 + v * v * 0.72;
        const flank = Math.sqrt(Math.max(0.04, 1 - Math.min(0.95, r2)));
        const x = side * (0.062 * flank + 0.004);
        const y = v * 0.088;
        const z = u * 0.155;

        dummy.position.set(x, y, z);
        dummy.rotation.set(0, side > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
        dummy.scale.setScalar(0.75 + flank * 0.35);
        dummy.updateMatrix();
        scales.setMatrixAt(idx, dummy.matrix);

        if (isRareGoldenKoi) {
          color.setHSL(0.08 + ((col + row) % 4) * 0.025, 0.92, 0.62);
        } else {
          color.setHSL(0.52 + ((col + row) % 5) * 0.035, 0.88, 0.68);
        }
        scales.setColorAt(idx, color);
        idx++;
      }
    }
  }
  scales.instanceMatrix.needsUpdate = true;
  if (scales.instanceColor) scales.instanceColor.needsUpdate = true;
  group.add(scales);

  return group;
}
