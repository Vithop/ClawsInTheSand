import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';

export interface SealHandle {
  group: THREE.Group;
  update(elapsedTime: number): void;
}

/**
 * Sammy the Surf Seal (Surf Realm Guardian):
 * - Sleek pearl-gray dappled body, cream muzzle, glossy dark eyes & nose
 * - Bright coral headband & sun visor
 * - Paddle flippers & tail fluke
 */
export function buildSammySeal(scale = 1.0): SealHandle {
  const group = new THREE.Group();
  group.name = 'sammy_seal';

  const coatMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.56 });
  const spotMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.62 });
  const creamMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.64 });
  const coralMat = new THREE.MeshStandardMaterial({ color: '#fb7185', roughness: 0.42 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.16 });

  const col = new GeometryBatchCollector();

  // Torso & neck
  col.add(new THREE.SphereGeometry(0.26 * scale, 14, 12), coatMat, {
    position: [0, 0.24 * scale, 0],
    scale: [0.95, 0.85, 1.45],
  });
  col.add(new THREE.CylinderGeometry(0.14 * scale, 0.21 * scale, 0.28 * scale, 10), coatMat, {
    position: [0, 0.42 * scale, 0.22 * scale],
    rotation: [0.35, 0, 0],
  });

  // Head & cream muzzle
  col.add(new THREE.SphereGeometry(0.16 * scale, 12, 10), coatMat, {
    position: [0, 0.56 * scale, 0.28 * scale],
    scale: [1.0, 0.92, 1.08],
  });
  col.add(new THREE.SphereGeometry(0.08 * scale, 10, 8), creamMat, {
    position: [0, 0.52 * scale, 0.41 * scale],
    scale: [1.1, 0.82, 0.88],
  });
  col.add(new THREE.SphereGeometry(0.026 * scale, 8, 6), darkMat, {
    position: [0, 0.55 * scale, 0.47 * scale],
  });

  // Coral headband + visor
  col.add(new THREE.TorusGeometry(0.148 * scale, 0.022 * scale, 8, 16), coralMat, {
    position: [0, 0.62 * scale, 0.28 * scale],
    rotation: [Math.PI / 2 - 0.18, 0, 0],
  });
  col.add(
    new THREE.CylinderGeometry(0.17 * scale, 0.17 * scale, 0.016 * scale, 12, 1, false, -0.9, 1.8),
    coralMat,
    {
      position: [0, 0.61 * scale, 0.34 * scale],
      rotation: [0.15, 0, 0],
    },
  );

  // Eyes & dappled spots
  for (const side of [-1, 1]) {
    col.add(new THREE.SphereGeometry(0.028 * scale, 8, 6), darkMat, {
      position: [side * 0.08 * scale, 0.59 * scale, 0.39 * scale],
    });
    // Front flippers
    col.add(new THREE.SphereGeometry(0.11 * scale, 8, 6), coatMat, {
      position: [side * 0.24 * scale, 0.12 * scale, 0.16 * scale],
      scale: [1.65, 0.25, 0.72],
      rotation: [0, side * -0.45, side * -0.22],
    });
    // Rear tail flippers
    col.add(new THREE.SphereGeometry(0.095 * scale, 8, 6), coatMat, {
      position: [side * 0.09 * scale, 0.1 * scale, -0.4 * scale],
      scale: [0.78, 0.24, 1.5],
      rotation: [0, side * 0.35, 0],
    });
  }

  // Dappled coat spots
  const spots: Array<[number, number, number, number]> = [
    [-0.16, 0.32, 0.06, 0.04],
    [0.18, 0.28, -0.08, 0.045],
    [0.05, 0.38, -0.14, 0.038],
    [-0.12, 0.26, -0.2, 0.042],
  ];
  for (const [sx, sy, sz, sr] of spots) {
    col.add(new THREE.SphereGeometry(sr * scale, 7, 6), spotMat, {
      position: [sx * scale, sy * scale, sz * scale],
      scale: [1, 0.5, 1],
    });
  }

  col.build(group, { namePrefix: 'sammy_part' });

  return {
    group,
    update(elapsedTime: number): void {
      group.position.y = Math.abs(Math.sin(elapsedTime * 2.6)) * 0.025 * scale;
      group.rotation.y = Math.sin(elapsedTime * 1.3) * 0.12;
      group.rotation.z = Math.sin(elapsedTime * 2.6) * 0.04;
    },
  };
}
