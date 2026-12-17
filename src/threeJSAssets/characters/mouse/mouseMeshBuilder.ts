import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';

export interface MouseHandle {
  group: THREE.Group;
  update(elapsedTime: number): void;
}

/**
 * Pip the Surf Mouse (Sammy's partner in Surf Realm):
 * - Warm sandy-gray body, cream belly, round disc ears with pink inner cups
 * - Red neck bandana, whiskers, pink nose, and swept TubeGeometry tail
 */
export function buildPipMouse(scale = 1.0): MouseHandle {
  const group = new THREE.Group();
  group.name = 'pip_mouse';

  const furMat = new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.72 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: '#f3f4f6', roughness: 0.76 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: '#fda4af', roughness: 0.58 });
  const bandanaMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.55 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.18 });
  const whiskerMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.5 });

  const col = new GeometryBatchCollector();

  // Body & belly
  col.add(new THREE.SphereGeometry(0.14 * scale, 12, 10), furMat, {
    position: [0, 0.14 * scale, 0],
    scale: [0.92, 1.08, 1.18],
  });
  col.add(new THREE.SphereGeometry(0.1 * scale, 10, 8), bellyMat, {
    position: [0, 0.13 * scale, 0.06 * scale],
    scale: [0.82, 0.96, 0.9],
  });

  // Head & pointed snout
  col.add(new THREE.SphereGeometry(0.11 * scale, 12, 10), furMat, {
    position: [0, 0.29 * scale, 0.07 * scale],
    scale: [0.95, 0.92, 1.15],
  });
  col.add(new THREE.ConeGeometry(0.055 * scale, 0.12 * scale, 8), furMat, {
    position: [0, 0.28 * scale, 0.19 * scale],
    rotation: [Math.PI / 2, 0, 0],
  });
  col.add(new THREE.SphereGeometry(0.02 * scale, 8, 6), pinkMat, {
    position: [0, 0.285 * scale, 0.255 * scale],
  });

  // Red bandana
  col.add(new THREE.TorusGeometry(0.095 * scale, 0.022 * scale, 7, 14), bandanaMat, {
    position: [0, 0.22 * scale, 0.04 * scale],
    rotation: [Math.PI / 2 + 0.12, 0, 0],
  });
  col.add(new THREE.ConeGeometry(0.06 * scale, 0.1 * scale, 4), bandanaMat, {
    position: [0, 0.18 * scale, -0.04 * scale],
    rotation: [Math.PI, Math.PI / 4, 0],
  });

  // Disc ears, eyes, paws, whiskers
  for (const side of [-1, 1]) {
    col.add(new THREE.CylinderGeometry(0.072 * scale, 0.072 * scale, 0.018 * scale, 12), furMat, {
      position: [side * 0.09 * scale, 0.39 * scale, 0.03 * scale],
      rotation: [Math.PI / 2 - 0.2, side * 0.35, 0],
    });
    col.add(new THREE.CylinderGeometry(0.05 * scale, 0.05 * scale, 0.022 * scale, 10), pinkMat, {
      position: [side * 0.09 * scale, 0.39 * scale, 0.034 * scale],
      rotation: [Math.PI / 2 - 0.2, side * 0.35, 0],
    });
    col.add(new THREE.SphereGeometry(0.018 * scale, 8, 6), darkMat, {
      position: [side * 0.048 * scale, 0.315 * scale, 0.16 * scale],
    });
    col.add(new THREE.SphereGeometry(0.032 * scale, 8, 6), pinkMat, {
      position: [side * 0.075 * scale, 0.025 * scale, 0.09 * scale],
      scale: [0.9, 0.55, 1.35],
    });
    // Whiskers
    for (const wy of [-0.012, 0.012]) {
      col.add(
        new THREE.CylinderGeometry(0.003 * scale, 0.003 * scale, 0.11 * scale, 4),
        whiskerMat,
        {
          position: [side * 0.075 * scale, (0.285 + wy) * scale, 0.2 * scale],
          rotation: [0, side * 0.25, Math.PI / 2 + side * wy * 8],
        },
      );
    }
  }

  // TubeGeometry curved tail
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.08 * scale, -0.13 * scale),
    new THREE.Vector3(0.06 * scale, 0.04 * scale, -0.26 * scale),
    new THREE.Vector3(-0.04 * scale, 0.05 * scale, -0.39 * scale),
    new THREE.Vector3(0.02 * scale, 0.11 * scale, -0.47 * scale),
  ]);
  col.add(new THREE.TubeGeometry(tailCurve, 14, 0.012 * scale, 6, false), pinkMat);

  col.build(group, { namePrefix: 'pip_part' });

  return {
    group,
    update(elapsedTime: number): void {
      group.position.y = Math.abs(Math.sin(elapsedTime * 3.8 + 0.4)) * 0.02 * scale;
      group.rotation.y = Math.sin(elapsedTime * 2.1) * 0.18;
    },
  };
}
