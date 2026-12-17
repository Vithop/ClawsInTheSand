import * as THREE from 'three';
import { GeometryBatchCollector } from '../shared/geometryBatcher';
import { buildStarfishMesh } from './beachProps';

export interface MajesticSandcastleHandle {
  group: THREE.Group;
  update(elapsedTime: number, breezeStrength?: number): void;
}

/**
 * Grand Castle Realm Sandcastle at (12.2, 0, 3.6):
 * Batched moat ring, driftwood drawbridge, outer curtain walls, crenellated merlons,
 * arched gatehouse with upright starfish crest, 4 bastions, 3-tier royal keep,
 * and fluttering colorful pennants (<= 6 draw calls total).
 */
export function buildMajesticSandcastle(
  position: readonly [number, number, number] = [12.2, 0, 3.6],
): MajesticSandcastleHandle {
  const group = new THREE.Group();
  group.name = 'majestic_sandcastle';
  group.position.set(position[0], position[1], position[2]);

  const sandMat = new THREE.MeshStandardMaterial({ color: '#e8c486', roughness: 0.92 });
  const warmSandMat = new THREE.MeshStandardMaterial({ color: '#d4a664', roughness: 0.94 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#9c7348', roughness: 0.88 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#22d3ee',
    roughness: 0.16,
    metalness: 0.06,
    transparent: true,
    opacity: 0.74,
  });

  const col = new GeometryBatchCollector();

  // 1. Wide moat ring & inner sand plinth
  col.add(new THREE.RingGeometry(2.35, 3.05, 32), waterMat, {
    position: [0, 0.02, 0],
    rotation: [-Math.PI / 2, 0, 0],
    castShadow: false,
    receiveShadow: true,
  });
  col.add(new THREE.CylinderGeometry(2.32, 2.48, 0.18, 24), warmSandMat, {
    position: [0, 0.09, 0],
  });

  // 2. Driftwood drawbridge across moat facing -X/-Z approach toward Shell Pavilion
  col.add(new THREE.BoxGeometry(0.95, 0.09, 1.32), woodMat, {
    position: [0, 0.16, 2.38],
    rotation: [0.06, 0, 0],
  });
  for (const side of [-0.42, 0.42]) {
    col.add(new THREE.CylinderGeometry(0.035, 0.04, 0.5, 6), woodMat, {
      position: [side, 0.36, 2.95],
    });
  }

  // 3. Outer curtain walls (square fortress footprint, side ~2.9m)
  const wallH = 1.05;
  const wallHalf = 1.45;
  const wallSpecs: Array<[number, number, number, number]> = [
    [0, -wallHalf, 2.9, 0.32],
    [-wallHalf, 0, 0.32, 2.9],
    [wallHalf, 0, 0.32, 2.9],
    [-0.95, wallHalf, 1.0, 0.32],
    [0.95, wallHalf, 1.0, 0.32],
  ];
  for (const [wx, wz, w, d] of wallSpecs) {
    col.add(new THREE.BoxGeometry(w, wallH, d), sandMat, {
      position: [wx, 0.18 + wallH * 0.5, wz],
    });
  }

  // Crenellated merlons lining all 4 wall tops
  for (let i = -3; i <= 3; i++) {
    const off = i * 0.38;
    col.add(new THREE.BoxGeometry(0.2, 0.22, 0.34), warmSandMat, {
      position: [off, 0.18 + wallH + 0.11, -wallHalf],
    });
    col.add(new THREE.BoxGeometry(0.34, 0.22, 0.2), warmSandMat, {
      position: [-wallHalf, 0.18 + wallH + 0.11, off],
    });
    col.add(new THREE.BoxGeometry(0.34, 0.22, 0.2), warmSandMat, {
      position: [wallHalf, 0.18 + wallH + 0.11, off],
    });
    if (Math.abs(i) >= 2) {
      col.add(new THREE.BoxGeometry(0.2, 0.22, 0.34), warmSandMat, {
        position: [off, 0.18 + wallH + 0.11, wallHalf],
      });
    }
  }

  // 4. Arched Gatehouse on +Z wall
  col.add(new THREE.BoxGeometry(1.16, 1.48, 0.52), sandMat, { position: [0, 0.92, wallHalf] });
  col.add(new THREE.CylinderGeometry(0.36, 0.36, 0.56, 10, 1, false, 0, Math.PI), warmSandMat, {
    position: [0, 0.84, wallHalf],
    rotation: [0, 0, Math.PI / 2],
  });
  col.add(
    new THREE.BoxGeometry(0.62, 0.72, 0.12),
    new THREE.MeshStandardMaterial({ color: '#6b4720', roughness: 0.96 }),
    {
      position: [0, 0.54, wallHalf + 0.22],
    },
  );

  // 5. Four Corner Bastions with conical sand roofs
  const corners: Array<[number, number]> = [
    [-wallHalf, -wallHalf],
    [wallHalf, -wallHalf],
    [-wallHalf, wallHalf],
    [wallHalf, wallHalf],
  ];
  for (const [cx, cz] of corners) {
    col.add(new THREE.CylinderGeometry(0.38, 0.44, 1.65, 10), sandMat, {
      position: [cx, 0.18 + 0.825, cz],
    });
    col.add(new THREE.ConeGeometry(0.46, 0.56, 10), warmSandMat, {
      position: [cx, 0.18 + 1.65 + 0.28, cz],
    });
    col.add(new THREE.CylinderGeometry(0.018, 0.022, 0.52, 6), woodMat, {
      position: [cx, 0.18 + 2.38, cz],
    });
  }

  // 6. 3-Tier Royal Central Keep
  col.add(new THREE.BoxGeometry(1.45, 1.35, 1.45), sandMat, { position: [0, 0.18 + 0.675, -0.1] });
  col.add(new THREE.CylinderGeometry(0.58, 0.66, 1.05, 12), sandMat, {
    position: [0, 0.18 + 1.35 + 0.525, -0.1],
  });
  col.add(new THREE.CylinderGeometry(0.34, 0.4, 0.82, 10), warmSandMat, {
    position: [0, 0.18 + 2.4 + 0.41, -0.1],
  });
  col.add(new THREE.ConeGeometry(0.42, 0.66, 10), warmSandMat, {
    position: [0, 0.18 + 3.22 + 0.33, -0.1],
  });
  col.add(new THREE.CylinderGeometry(0.024, 0.028, 0.72, 6), woodMat, {
    position: [0, 0.18 + 3.92, -0.1],
  });

  col.build(group, { namePrefix: 'grand_castle' });

  // Upright Starfish Crest mounted on the Gatehouse facade
  const starfishCrest = buildStarfishMesh('#fb7185', 1.6);
  starfishCrest.position.set(0, 1.34, wallHalf + 0.28);
  starfishCrest.rotation.x = Math.PI / 2;
  group.add(starfishCrest);

  // Fluttering Pennants batched into 1 animated InstancedMesh (5 flags: 4 bastions + keep)
  const flagGeo = new THREE.PlaneGeometry(0.42, 0.22);
  flagGeo.translate(0.21, 0, 0);
  const flagMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.62,
    side: THREE.DoubleSide,
  });
  const pennants = new THREE.InstancedMesh(flagGeo, flagMat, 5);
  pennants.name = 'grand_castle_pennants';
  const flagAnchors: Array<{ pos: [number, number, number]; color: string; scale: number }> = [
    { pos: [-wallHalf, 2.7, -wallHalf], color: '#fb7185', scale: 0.9 },
    { pos: [wallHalf, 2.7, -wallHalf], color: '#38bdf8', scale: 0.9 },
    { pos: [-wallHalf, 2.7, wallHalf], color: '#f59e0b', scale: 0.9 },
    { pos: [wallHalf, 2.7, wallHalf], color: '#34d399', scale: 0.9 },
    { pos: [0, 4.35, -0.1], color: '#f43f5e', scale: 1.35 },
  ];
  const colorTmp = new THREE.Color();
  for (let i = 0; i < flagAnchors.length; i++) {
    colorTmp.set(flagAnchors[i].color);
    pennants.setColorAt(i, colorTmp);
  }
  if (pennants.instanceColor) pennants.instanceColor.needsUpdate = true;
  group.add(pennants);

  const dummy = new THREE.Object3D();

  return {
    group,
    update(elapsedTime: number, breezeStrength = 1.0): void {
      for (let i = 0; i < flagAnchors.length; i++) {
        const a = flagAnchors[i];
        dummy.position.set(a.pos[0], a.pos[1], a.pos[2]);
        dummy.rotation.set(
          0,
          0.35 + Math.sin(elapsedTime * (4.6 + i * 0.4) + i * 1.1) * 0.34 * breezeStrength,
          Math.sin(elapsedTime * 3.1 + i) * 0.06 * breezeStrength,
        );
        dummy.scale.setScalar(a.scale);
        dummy.updateMatrix();
        pennants.setMatrixAt(i, dummy.matrix);
      }
      pennants.instanceMatrix.needsUpdate = true;
    },
  };
}
