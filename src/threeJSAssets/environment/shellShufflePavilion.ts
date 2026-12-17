import * as THREE from 'three';
import { GeometryBatchCollector } from '../shared/geometryBatcher';

export const SHELL_PAVILION_TABLE_TOP_Y = 0.47;

export interface ShellShufflePavilionHandle {
  group: THREE.Group;
  tableTopY: number;
  setLanternGlow(intensity01: number): void;
  update(elapsedTime: number, breezeStrength?: number): void;
}

/**
 * Seaside Shell-Shuffle Pavilion at (7.1, 0, 1.8):
 * - Batched driftwood table strictly at tableTopY = 0.47
 * - Teal tabletop mat
 * - 4 bamboo corner posts
 * - Striped coral & cream pyramid canopy
 * - 4 swaying glowing lanterns (batched into 1 group, <= 6 draw calls total)
 */
export function buildShellShufflePavilion(
  position: readonly [number, number, number] = [7.1, 0, 1.8],
): ShellShufflePavilionHandle {
  const group = new THREE.Group();
  group.name = 'shell_shuffle_pavilion';
  group.position.set(position[0], position[1], position[2]);

  const woodMat = new THREE.MeshStandardMaterial({ color: '#a88459', roughness: 0.88 });
  const bambooMat = new THREE.MeshStandardMaterial({ color: '#c8a96e', roughness: 0.78 });
  const tealMat = new THREE.MeshStandardMaterial({ color: '#14b8a6', roughness: 0.72 });
  const coralMat = new THREE.MeshStandardMaterial({
    color: '#fb7185',
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: '#fff7ed',
    roughness: 0.74,
    side: THREE.DoubleSide,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#f59e0b',
    emissiveIntensity: 0.55,
    roughness: 0.35,
  });

  const col = new GeometryBatchCollector();

  // 1. Batched driftwood table strictly with top surface at y = 0.47m
  const slabThickness = 0.08;
  const slabCenterY = SHELL_PAVILION_TABLE_TOP_Y - slabThickness * 0.5;
  col.add(new THREE.BoxGeometry(2.15, slabThickness, 1.18), woodMat, {
    position: [0, slabCenterY, 0],
  });
  // Four sturdy driftwood table legs
  const legH = SHELL_PAVILION_TABLE_TOP_Y - slabThickness;
  for (const lx of [-0.88, 0.88]) {
    for (const lz of [-0.44, 0.44]) {
      col.add(new THREE.CylinderGeometry(0.055, 0.068, legH, 7), woodMat, {
        position: [lx, legH * 0.5, lz],
      });
    }
  }
  // Teal felt playing mat flush with tableTopY (0.47m)
  col.add(new THREE.BoxGeometry(1.94, 0.008, 0.96), tealMat, {
    position: [0, SHELL_PAVILION_TABLE_TOP_Y - 0.002, 0],
    castShadow: false,
    receiveShadow: true,
  });

  // 2. Four Bamboo Corner Posts supporting the Pavilion Canopy
  const postX = 1.48;
  const postZ = 1.08;
  const postH = 2.42;
  const postPositions: Array<[number, number]> = [
    [-postX, -postZ],
    [postX, -postZ],
    [-postX, postZ],
    [postX, postZ],
  ];
  for (const [px, pz] of postPositions) {
    col.add(new THREE.CylinderGeometry(0.06, 0.072, postH, 8), bambooMat, {
      position: [px, postH * 0.5, pz],
    });
  }
  // Top bamboo crossbeams
  col.add(new THREE.CylinderGeometry(0.045, 0.045, postX * 2 + 0.16, 7), bambooMat, {
    position: [0, postH - 0.06, -postZ],
    rotation: [0, 0, Math.PI / 2],
  });
  col.add(new THREE.CylinderGeometry(0.045, 0.045, postX * 2 + 0.16, 7), bambooMat, {
    position: [0, postH - 0.06, postZ],
    rotation: [0, 0, Math.PI / 2],
  });
  col.add(new THREE.CylinderGeometry(0.045, 0.045, postZ * 2 + 0.16, 7), bambooMat, {
    position: [-postX, postH - 0.06, 0],
    rotation: [Math.PI / 2, 0, 0],
  });
  col.add(new THREE.CylinderGeometry(0.045, 0.045, postZ * 2 + 0.16, 7), bambooMat, {
    position: [postX, postH - 0.06, 0],
    rotation: [Math.PI / 2, 0, 0],
  });

  // 3. Striped Coral & Cream Canopy Roof (8 triangular wedges forming a cozy pyramid roof)
  const stripes = 8;
  for (let i = 0; i < stripes; i++) {
    const wedge = new THREE.ConeGeometry(
      2.18,
      0.72,
      2,
      1,
      true,
      (i / stripes) * Math.PI * 2 + Math.PI / 8,
      (Math.PI * 2) / stripes,
    );
    col.add(wedge, i % 2 === 0 ? coralMat : creamMat, {
      position: [0, postH + 0.3, 0],
      scale: [1.02, 1, 0.82],
    });
  }

  col.build(group, { namePrefix: 'pavilion' });

  // 4. Swaying Glowing Paper Lanterns (1 InstancedMesh = 1 draw call)
  const lanternGeo = new THREE.CylinderGeometry(0.085, 0.075, 0.22, 8);
  const lanterns = new THREE.InstancedMesh(lanternGeo, lanternMat, 4);
  lanterns.name = 'pavilion_lanterns';
  group.add(lanterns);

  const dummy = new THREE.Object3D();

  return {
    group,
    tableTopY: SHELL_PAVILION_TABLE_TOP_Y,
    setLanternGlow(intensity01: number): void {
      lanternMat.emissiveIntensity = 0.35 + THREE.MathUtils.clamp(intensity01, 0, 1) * 1.15;
    },
    update(elapsedTime: number, breezeStrength = 1.0): void {
      for (let i = 0; i < postPositions.length; i++) {
        const [px, pz] = postPositions[i];
        const swayX = Math.sin(elapsedTime * 2.1 + i * 1.4) * 0.14 * breezeStrength;
        const swayZ = Math.cos(elapsedTime * 1.8 + i * 1.7) * 0.12 * breezeStrength;
        dummy.position.set(px * 0.88, postH - 0.24, pz * 0.88);
        dummy.rotation.set(swayZ, 0, swayX);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lanterns.setMatrixAt(i, dummy.matrix);
      }
      lanterns.instanceMatrix.needsUpdate = true;
    },
  };
}
