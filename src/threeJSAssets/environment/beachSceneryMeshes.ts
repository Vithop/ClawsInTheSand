import * as THREE from 'three';
import { GeometryBatchCollector } from '../shared/geometryBatcher';

/**
 * Builds batched low-poly storybook coastal basalt rocks, striped beach umbrella & lounger,
 * and weathered driftwood logs framing the cove in minimal draw calls (~6 total).
 */
export function buildBeachSceneryMeshes(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'beach_scenery_batched';

  const collector = new GeometryBatchCollector();

  const rockMat = new THREE.MeshStandardMaterial({
    color: '#7c7872',
    roughness: 0.92,
    metalness: 0.04,
    flatShading: true,
  });
  const rockMossMat = new THREE.MeshStandardMaterial({
    color: '#677463',
    roughness: 0.9,
    metalness: 0.03,
    flatShading: true,
  });
  const driftwoodMat = new THREE.MeshStandardMaterial({
    color: '#b89b74',
    roughness: 0.88,
    metalness: 0.02,
  });
  const coralStripeMat = new THREE.MeshStandardMaterial({
    color: '#fb7185',
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const creamStripeMat = new THREE.MeshStandardMaterial({
    color: '#fff7ed',
    roughness: 0.74,
    side: THREE.DoubleSide,
  });
  const mintMat = new THREE.MeshStandardMaterial({
    color: '#5eead4',
    roughness: 0.78,
  });

  // Chunky stylized basalt coastal rock clusters framing left & right cove edges
  // (keeping x in [4.6, 8.2] clear so SandMenuStage3D at x=6.2 has an unobstructed shoreline!)
  const rockDefs: Array<[number, number, number, number, number, number, boolean]> = [
    [-4.8, 0.35, -2.5, 1.3, 0.85, 1.05, false],
    [-5.6, 0.22, -1.7, 0.85, 0.55, 0.78, true],
    [-3.9, 0.16, -2.85, 0.58, 0.4, 0.52, false],
    [3.55, 0.28, -2.75, 0.95, 0.62, 0.78, false],
    [-8.6, 0.55, -2.2, 1.9, 1.25, 1.5, false],
    [9.6, 0.48, -2.4, 1.75, 1.1, 1.35, true],
    [-2.8, 0.12, 3.6, 0.55, 0.34, 0.48, false],
    [3.4, 0.14, 3.2, 0.62, 0.38, 0.5, true],
  ];

  for (let i = 0; i < rockDefs.length; i++) {
    const [x, y, z, sx, sy, sz, mossy] = rockDefs[i];
    const geo = new THREE.DodecahedronGeometry(0.65, 0);
    collector.add(geo, mossy ? rockMossMat : rockMat, {
      position: [x, y, z],
      rotation: [i * 0.4, i * 1.1, i * 0.25],
      scale: [sx, sy, sz],
      castShadow: true,
      receiveShadow: true,
    });
  }

  // Weathered driftwood logs resting along the upper beach berm
  const driftDefs: Array<[number, number, number, number, number]> = [
    [-3.6, 0.11, -0.5, 0.38, 1.35],
    [3.65, 0.1, 0.75, -0.52, 1.2],
    [-1.9, 0.08, -2.15, 0.16, 0.9],
  ];
  for (const [x, y, z, ry, len] of driftDefs) {
    const log = new THREE.CylinderGeometry(0.085, 0.115, len, 7);
    collector.add(log, driftwoodMat, {
      position: [x, y, z],
      rotation: [Math.PI / 2, ry, 0.08],
      castShadow: true,
      receiveShadow: true,
    });
  }

  // Cozy striped beach umbrella + wooden lounger on the left cove edge (-3.4, 0, -1.2)
  const umbX = -3.35;
  const umbZ = -1.25;
  collector.add(new THREE.CylinderGeometry(0.036, 0.042, 2.25, 8), driftwoodMat, {
    position: [umbX, 1.08, umbZ],
    rotation: [0.06, 0, -0.14],
    castShadow: true,
  });

  const panelCount = 8;
  for (let p = 0; p < panelCount; p++) {
    const wedge = new THREE.ConeGeometry(
      1.18,
      0.36,
      2,
      1,
      true,
      (p / panelCount) * Math.PI * 2,
      (Math.PI * 2) / panelCount,
    );
    collector.add(wedge, p % 2 === 0 ? coralStripeMat : creamStripeMat, {
      position: [umbX + 0.15, 2.1, umbZ + 0.05],
      rotation: [0.06, 0, -0.14],
      castShadow: true,
    });
  }

  // Beach lounger towel beside umbrella
  collector.add(new THREE.BoxGeometry(0.76, 0.05, 1.48), driftwoodMat, {
    position: [-2.65, 0.09, -0.85],
    rotation: [0, 0.38, 0],
    castShadow: true,
    receiveShadow: true,
  });
  collector.add(new THREE.BoxGeometry(0.68, 0.03, 1.38), mintMat, {
    position: [-2.65, 0.125, -0.85],
    rotation: [0, 0.38, 0],
    receiveShadow: true,
  });

  collector.build(group, { namePrefix: 'scenery' });
  return group;
}
