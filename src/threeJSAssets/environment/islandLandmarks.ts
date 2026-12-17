import * as THREE from 'three';
import { GeometryBatchCollector } from '../shared/geometryBatcher';
import { buildIslandCast, type IslandCastHandle } from './islandCastBuilder';
import type { PalmPlacement } from './palmTreeMeshBuilder';

export const ISLAND_PALM_PLACEMENTS: readonly PalmPlacement[] = [
  { x: -16.8, z: 8.6, scale: 1.12, leanX: 0.34, leanZ: -0.22, rotationY: 0.6 },
  { x: -12.6, z: 9.8, scale: 1.0, leanX: 0.24, leanZ: -0.2, rotationY: 2.1 },
  { x: -7.8, z: 12.6, scale: 1.16, leanX: 0.26, leanZ: -0.18, rotationY: 1.3 },
  { x: -0.4, z: 13.8, scale: 1.08, leanX: -0.22, leanZ: -0.24, rotationY: -0.8 },
  { x: 4.8, z: 12.2, scale: 1.04, leanX: -0.28, leanZ: -0.2, rotationY: 2.6 },
  { x: 9.8, z: 13.4, scale: 1.12, leanX: -0.3, leanZ: -0.18, rotationY: 0.3 },
  { x: 18.8, z: 9.8, scale: 1.08, leanX: -0.34, leanZ: -0.22, rotationY: -1.4 },
  { x: 15.6, z: 1.2, scale: 0.96, leanX: -0.25, leanZ: -0.26, rotationY: 1.8 },
  { x: -18.2, z: 2.2, scale: 0.98, leanX: 0.32, leanZ: -0.24, rotationY: -0.4 },
];

export interface IslandLandmarksHandle {
  group: THREE.Group;
  pierGroup: THREE.Group;
  volleyballCourtGroup: THREE.Group;
  tidePoolRockCoveGroup: THREE.Group;
  cast: IslandCastHandle;
}

/**
 * Builds the 3 batched Realm Landmark structures (<= 9 draw calls total):
 * 1. Walkable Driftwood Pier at (-14.0, 0, 5.5): deck z in [1.45, 5.92] at y = 0.41m,
 *    ramp z in (5.92, 7.48] rising smoothly from 0 -> 0.41m (matching getIslandSurfaceHeight).
 * 2. Surf Volleyball Court at (-11.5, 0, -0.6): rope boundaries, bamboo net posts, woven net.
 * 3. Tide-Pool Rock Cove at (17.5, 0, 2.0): chunky coastal basalt boulders framing Deep Realm.
 */
export function buildIslandLandmarks(): IslandLandmarksHandle {
  const group = new THREE.Group();
  group.name = 'island_landmarks';

  const driftwoodMat = new THREE.MeshStandardMaterial({ color: '#a88459', roughness: 0.88 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#785838', roughness: 0.92 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#e6cfa3', roughness: 0.9 });
  const bambooMat = new THREE.MeshStandardMaterial({ color: '#c8a96e', roughness: 0.78 });
  const netMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.8,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
  });
  const rockMat = new THREE.MeshStandardMaterial({
    color: '#73706a',
    roughness: 0.92,
    flatShading: true,
  });
  const mossyRockMat = new THREE.MeshStandardMaterial({
    color: '#5c6b5a',
    roughness: 0.9,
    flatShading: true,
  });

  // 1. Walkable Driftwood Pier (Sky Realm anchor (-14.0, 0, 5.5))
  const pierGroup = new THREE.Group();
  pierGroup.name = 'driftwood_pier';
  const pierCol = new GeometryBatchCollector();
  const pierX = -14.0;
  const deckY = 0.41;

  // Main deck planks spanning z in [1.45, 5.92]
  const plankCount = 15;
  const zStart = 1.48;
  const zEnd = 5.9;
  for (let i = 0; i < plankCount; i++) {
    const pz = THREE.MathUtils.lerp(zStart, zEnd, i / (plankCount - 1));
    pierCol.add(new THREE.BoxGeometry(2.26, 0.07, 0.25), i % 3 === 0 ? darkWoodMat : driftwoodMat, {
      position: [pierX, deckY - 0.035, pz],
    });
  }
  // Support beams & vertical pilings
  for (const sx of [-0.95, 0.95]) {
    pierCol.add(new THREE.BoxGeometry(0.14, 0.14, 4.48), darkWoodMat, {
      position: [pierX + sx, deckY - 0.12, 3.68],
    });
    for (const pz of [1.65, 3.1, 4.5, 5.85]) {
      pierCol.add(new THREE.CylinderGeometry(0.1, 0.12, 0.92, 7), darkWoodMat, {
        position: [pierX + sx * 1.04, 0.14, pz],
      });
    }
    // Bollard posts along pier edges
    for (const pz of [1.65, 3.7, 5.75]) {
      pierCol.add(new THREE.CylinderGeometry(0.085, 0.095, 0.56, 7), driftwoodMat, {
        position: [pierX + sx * 1.08, deckY + 0.26, pz],
      });
    }
  }
  // Walkable Ramp spanning z in (5.92, 7.48] rising smoothly 0 -> 0.41m
  const rampLen = Math.hypot(7.48 - 5.92, deckY);
  const rampPitch = Math.atan2(deckY, 7.48 - 5.92);
  pierCol.add(new THREE.BoxGeometry(2.18, 0.08, rampLen), driftwoodMat, {
    position: [pierX, deckY * 0.5 - 0.03, (5.92 + 7.48) * 0.5],
    rotation: [rampPitch, 0, 0],
  });
  pierCol.build(pierGroup, { namePrefix: 'pier' });
  group.add(pierGroup);

  // 2. Surf Volleyball Court at (-11.5, 0, -0.6)
  const volleyballCourtGroup = new THREE.Group();
  volleyballCourtGroup.name = 'surf_volleyball_court';
  const courtCol = new GeometryBatchCollector();
  const cx = -11.5;
  const cz = -0.6;
  const halfW = 2.12;
  const halfL = 2.35;

  // Rope boundary lines on sand
  courtCol.add(new THREE.CylinderGeometry(0.025, 0.025, halfW * 2, 6), ropeMat, {
    position: [cx, 0.022, cz - halfL],
    rotation: [0, 0, Math.PI / 2],
    castShadow: false,
  });
  courtCol.add(new THREE.CylinderGeometry(0.025, 0.025, halfW * 2, 6), ropeMat, {
    position: [cx, 0.022, cz + halfL],
    rotation: [0, 0, Math.PI / 2],
    castShadow: false,
  });
  courtCol.add(new THREE.CylinderGeometry(0.025, 0.025, halfL * 2, 6), ropeMat, {
    position: [cx - halfW, 0.022, cz],
    rotation: [Math.PI / 2, 0, 0],
    castShadow: false,
  });
  courtCol.add(new THREE.CylinderGeometry(0.025, 0.025, halfL * 2, 6), ropeMat, {
    position: [cx + halfW, 0.022, cz],
    rotation: [Math.PI / 2, 0, 0],
    castShadow: false,
  });
  // Bamboo net poles & woven center net
  for (const side of [-1, 1]) {
    courtCol.add(new THREE.CylinderGeometry(0.052, 0.064, 1.56, 7), bambooMat, {
      position: [cx + side * (halfW + 0.12), 0.78, cz],
    });
  }
  // Net top tape + translucent mesh strip
  courtCol.add(new THREE.BoxGeometry(halfW * 2 + 0.24, 0.06, 0.04), ropeMat, {
    position: [cx, 1.38, cz],
  });
  courtCol.add(new THREE.PlaneGeometry(halfW * 2 + 0.16, 0.62), netMat, {
    position: [cx, 1.05, cz],
    castShadow: false,
  });
  courtCol.build(volleyballCourtGroup, { namePrefix: 'volleyball_court' });
  group.add(volleyballCourtGroup);

  // 3. Tide-Pool Rock Cove at (17.5, 0, 2.0) (Deep Realm framing)
  const tidePoolRockCoveGroup = new THREE.Group();
  tidePoolRockCoveGroup.name = 'tide_pool_rock_cove';
  const rockCol = new GeometryBatchCollector();
  const coveRocks: Array<[number, number, number, number, number, number, boolean]> = [
    [17.5, 0.68, 2.0, 2.1, 1.35, 1.85, false],
    [19.2, 0.52, 1.2, 1.45, 1.05, 1.35, true],
    [16.2, 0.36, 1.4, 1.05, 0.72, 1.0, false],
    [18.8, 0.38, 3.0, 1.15, 0.78, 1.05, true],
    [14.7, 0.28, -0.9, 0.9, 0.55, 0.85, false],
    [18.4, 0.34, -1.2, 1.1, 0.62, 0.95, true],
    [20.4, 0.56, 3.8, 1.55, 1.1, 1.4, false],
  ];
  for (let i = 0; i < coveRocks.length; i++) {
    const [rx, ry, rz, sx, sy, sz, mossy] = coveRocks[i];
    rockCol.add(new THREE.DodecahedronGeometry(0.68, 0), mossy ? mossyRockMat : rockMat, {
      position: [rx, ry, rz],
      rotation: [i * 0.45, i * 1.05, i * 0.2],
      scale: [sx, sy, sz],
    });
  }
  rockCol.build(tidePoolRockCoveGroup, { namePrefix: 'tide_cove_rocks' });
  group.add(tidePoolRockCoveGroup);

  const cast = buildIslandCast();
  group.add(cast.group);

  return { group, pierGroup, volleyballCourtGroup, tidePoolRockCoveGroup, cast };
}
