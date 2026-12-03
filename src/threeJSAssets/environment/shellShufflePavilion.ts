import * as THREE from 'three';
import { GeometryBatchCollector } from '../shared/geometryBatcher';
import { buildSpiralConchMesh, buildStarfishMesh } from './beachSceneryMeshes';

export interface ShellShufflePavilionHandle {
  group: THREE.Group;
  tableTopY: number;
  update: (totalTime: number) => void;
}

/**
 * Builds a scenic Seaside Shell-Shuffle Pavilion with a driftwood & woven-mat game table,
 * 4 bamboo canopy posts, fluttering coral-and-cream shade canopy, hanging warm lanterns,
 * and coastal starfish/shell accents perched overlooking the ocean & Grand Sandcastle.
 */
export function buildShellShufflePavilion(): ShellShufflePavilionHandle {
  const group = new THREE.Group();
  group.name = 'ShellShufflePavilion';
  const batch = new GeometryBatchCollector();

  const driftwoodMat = new THREE.MeshStandardMaterial({ color: 0x7c4f2b, roughness: 0.9 });
  const bambooMat = new THREE.MeshStandardMaterial({ color: 0xd4a363, roughness: 0.74 });
  const matWeaveMat = new THREE.MeshStandardMaterial({ color: 0x115e59, roughness: 0.92 });
  const matBorderMat = new THREE.MeshStandardMaterial({ color: 0x5c3419, roughness: 0.88 });
  const canopyCoralMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.65 });
  const canopyCreamMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.72 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xe7d3a8, roughness: 0.9 });
  const sandPadMat = new THREE.MeshStandardMaterial({ color: 0xe8c78a, roughness: 0.92 });

  // Soft circular compacted sand terrace under the pavilion
  batch.add(new THREE.CylinderGeometry(2.05, 2.28, 0.06, 20), sandPadMat, 'PavilionPad', {
    position: [0, 0.03, 0],
  });

  // Driftwood game table base & deep tropical-teal playing mat for high pearl & coconut contrast (top y = 0.47)
  batch.add(new THREE.BoxGeometry(2.55, 0.1, 1.18), driftwoodMat, 'PavilionWood', {
    position: [0, 0.39, 0],
  });
  batch.add(new THREE.BoxGeometry(2.42, 0.024, 1.04), matBorderMat, 'PavilionMatBorder', {
    position: [0, 0.446, 0],
  });
  batch.add(new THREE.BoxGeometry(2.34, 0.03, 0.96), matWeaveMat, 'PavilionMat', {
    position: [0, 0.455, 0],
  });

  const legOffsets: Array<[number, number]> = [
    [-1.08, -0.45],
    [1.08, -0.45],
    [-1.08, 0.45],
    [1.08, 0.45],
  ];
  const legGeo = new THREE.CylinderGeometry(0.065, 0.08, 0.38, 8);
  for (const [lx, lz] of legOffsets) {
    batch.add(legGeo, driftwoodMat, 'PavilionWood', { position: [lx, 0.19, lz] }, false);
  }
  legGeo.dispose();

  // Four tall bamboo shade-canopy posts + crossbar rafters + rope lashings
  const postOffsets: Array<[number, number]> = [
    [-1.55, -0.82],
    [1.55, -0.82],
    [-1.55, 0.82],
    [1.55, 0.82],
  ];
  const postGeo = new THREE.CylinderGeometry(0.052, 0.062, 2.38, 8);
  const ropeGeo = new THREE.TorusGeometry(0.072, 0.018, 6, 12);
  for (const [px, pz] of postOffsets) {
    batch.add(postGeo, bambooMat, 'PavilionBamboo', { position: [px, 1.19, pz] }, false);
    batch.add(
      ropeGeo,
      ropeMat,
      'PavilionRope',
      { position: [px, 2.28, pz], rotation: [Math.PI / 2, 0, 0] },
      false
    );
  }
  postGeo.dispose();
  ropeGeo.dispose();

  // Longitudinal & cross roof rails
  for (const rz of [-0.82, 0.82]) {
    batch.add(new THREE.CylinderGeometry(0.038, 0.038, 3.25, 8), bambooMat, 'PavilionBamboo', {
      position: [0, 2.32, rz],
      rotation: [0, 0, Math.PI / 2],
    });
  }
  for (const rx of [-1.55, 1.55]) {
    batch.add(new THREE.CylinderGeometry(0.036, 0.036, 1.78, 8), bambooMat, 'PavilionBamboo', {
      position: [rx, 2.32, 0],
      rotation: [Math.PI / 2, 0, 0],
    });
  }

  // Striped coral-and-cream sunshade canopy roof + scalloped valance
  const stripCount = 7;
  const stripWidth = 3.16 / stripCount;
  const stripGeo = new THREE.BoxGeometry(stripWidth + 0.01, 0.045, 1.88);
  for (let i = 0; i < stripCount; i++) {
    const sx = -1.58 + stripWidth * (i + 0.5);
    const isCoral = i % 2 === 0;
    batch.add(
      stripGeo,
      isCoral ? canopyCoralMat : canopyCreamMat,
      isCoral ? 'CanopyCoral' : 'CanopyCream',
      { position: [sx, 2.38, 0], rotation: [0.06, 0, 0] },
      false
    );
  }
  stripGeo.dispose();

  batch.flushInto(group);

  // Two warm glowing beach lanterns hanging from front bamboo corners
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.72,
    roughness: 0.3,
  });
  const lanternCapMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
  const lanterns: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const lantern = new THREE.Group();
    lantern.position.set(side * 1.46, 2.26, 0.76);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.24, 6), ropeMat);
    cord.position.y = -0.12;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), lanternMat);
    bulb.scale.set(0.92, 1.18, 0.92);
    bulb.position.y = -0.32;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.05, 8), lanternCapMat);
    cap.position.y = -0.21;
    lantern.add(cord, cap, bulb);
    group.add(lantern);
    lanterns.push(lantern);
  }

  // Coastal starfish & spiral shells decorating the pavilion corners
  const starLeft = buildStarfishMesh(0xf472b6);
  starLeft.scale.setScalar(1.3);
  starLeft.position.set(-1.14, 0.46, 0.44);
  starLeft.rotation.y = 0.5;
  group.add(starLeft);

  const conchRight = buildSpiralConchMesh(0xfde68a);
  conchRight.scale.setScalar(1.35);
  conchRight.position.set(1.12, 0.48, -0.4);
  conchRight.rotation.y = -0.7;
  group.add(conchRight);

  const update = (totalTime: number) => {
    lanterns.forEach((l, idx) => {
      l.rotation.z = Math.sin(totalTime * 1.8 + idx * 1.3) * 0.08;
    });
  };

  return { group, tableTopY: 0.47, update };
}
