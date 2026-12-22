import * as THREE from 'three';
import { buildCrabMesh } from '../characters/crab/crabMeshBuilder';
import { buildMouseMesh } from '../characters/mouse/mouseMeshBuilder';
import { buildSeagullMesh } from '../characters/seagull/seagullMeshBuilder';
import { buildSealMesh } from '../characters/seal/sealMeshBuilder';
import { buildTurtleMesh } from '../characters/turtle/turtleCharacter';
import { GeometryBatchCollector, freezeStaticTransform } from '../shared/geometryBatcher';
import { buildMajesticSandcastle } from './majesticSandcastleBuilder';
import { buildPalmTreeMesh } from './palmTreeMeshBuilder';
import { buildShellShufflePavilion } from './shellShufflePavilion';
import { type NpcId, type RealmId } from '../../game/worldProgress';

export interface IslandInteractable {
  id: string;
  kind: 'npc' | 'shrine' | 'kitten';
  label: string;
  position: THREE.Vector3;
  radius: number;
  npcId?: NpcId;
  realmId?: RealmId;
}

export interface IslandLandmarksHandle {
  root: THREE.Group;
  interactables: IslandInteractable[];
  colliders: Array<{ id: string; x: number; z: number; radius: number }>;
  pinchyGroup: THREE.Group;
  sealGroup: THREE.Group;
  mouseGroup: THREE.Group;
  squawkGroup: THREE.Group;
  barnacleAnchor: THREE.Group;
  shrineAnchor: THREE.Group;
  castleStationPos: THREE.Vector3;
  surfStationPos: THREE.Vector3;
  skyStationPos: THREE.Vector3;
  deepStationPos: THREE.Vector3;
  update: (totalTime: number) => void;
}

const CASTLE_LANDMARK_POS = new THREE.Vector3(12.2, 0, 3.6);
const SHELL_PAVILION_POS = new THREE.Vector3(7.1, 0, 1.8);
const SURF_STATION_POS = new THREE.Vector3(-11.5, 0, -0.6);
const SKY_STATION_POS = new THREE.Vector3(-14.0, 0, 5.5);
const DEEP_STATION_POS = new THREE.Vector3(17.5, 0, 2.0);
const SHRINE_POS = new THREE.Vector3(15.0, 0, 12.0);

/**
 * Returns the walkable ground / deck / ramp surface elevation at (x, z)
 * so First-Person Cat smoothly walks up the Driftwood Pier ramp, onto the
 * Beach Shrine steps, or wades buoyantly through the shallow ocean surf.
 */
export function getIslandSurfaceHeight(x: number, z: number): number {
  const pierRelX = x - SKY_STATION_POS.x;
  const pierRelZ = z - SKY_STATION_POS.z;
  if (Math.abs(pierRelX) <= 1.15) {
    if (pierRelZ >= -4.05 && pierRelZ <= 0.42) {
      return 0.41;
    }
    if (pierRelZ > 0.42 && pierRelZ <= 1.98) {
      const t = 1 - (pierRelZ - 0.42) / 1.56;
      return THREE.MathUtils.clamp(t, 0, 1) * 0.41;
    }
  }

  const shrineRelX = Math.abs(x - SHRINE_POS.x);
  const shrineRelZ = z - SHRINE_POS.z;
  if (shrineRelX <= 2.25 && shrineRelZ >= -1.65 && shrineRelZ <= 1.95) {
    const inner = shrineRelX <= 1.65 && shrineRelZ >= -1.1 && shrineRelZ <= 1.35;
    return inner ? 0.24 : 0.12;
  }

  if (z < -2.35) {
    return 0.08;
  }
  return 0;
}

function buildDriftwoodPier(): THREE.Group {
  const group = new THREE.Group();
  const batch = new GeometryBatchCollector();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b6239, roughness: 0.9 });
  const rampMat = new THREE.MeshStandardMaterial({ color: 0x9c7246, roughness: 0.92 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x6c4a28, roughness: 0.95 });

  const beamGeo = new THREE.BoxGeometry(0.16, 0.14, 4.15);
  for (const sx of [-0.72, 0.72]) {
    batch.add(beamGeo, postMat, 'PierPosts', { position: [sx, 0.26, -1.78] }, false);
  }
  beamGeo.dispose();

  const plankGeo = new THREE.BoxGeometry(2.2, 0.1, 0.48);
  for (let i = 0; i < 8; i++) {
    batch.add(
      plankGeo,
      woodMat,
      'PierDeck',
      {
        position: [0, 0.36, 0.16 - i * 0.56],
        rotation: [0, (i % 2 === 0 ? 1 : -1) * 0.012, 0],
      },
      false
    );
  }
  plankGeo.dispose();

  // Sloped landward wooden entrance ramp so Taboon walks smoothly onto the dock
  const rampLength = 1.56;
  const rampRise = 0.39;
  const rampPitch = Math.atan2(rampRise, rampLength);
  const rampBeamGeo = new THREE.BoxGeometry(0.14, 0.1, rampLength + 0.1);
  for (const sx of [-0.68, 0.68]) {
    batch.add(
      rampBeamGeo,
      postMat,
      'PierPosts',
      { position: [sx, rampRise * 0.44, 0.42 + rampLength * 0.5], rotation: [rampPitch, 0, 0] },
      false
    );
  }
  rampBeamGeo.dispose();

  const stepGeo = new THREE.BoxGeometry(2.05, 0.08, 0.31);
  for (let i = 0; i < 5; i++) {
    const t = (i + 0.5) / 5;
    const rz = 0.42 + t * rampLength;
    const ry = (1 - t) * rampRise + 0.02;
    batch.add(
      stepGeo,
      rampMat,
      'PierRamp',
      { position: [0, ry, rz], rotation: [rampPitch, 0, 0] },
      false
    );
  }
  stepGeo.dispose();

  const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 1.1, 10);
  const bollardGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.55, 8);
  for (const px of [-0.92, 0.92]) {
    for (const pz of [-0.15, -1.85, -3.55]) {
      batch.add(postGeo, postMat, 'PierPosts', { position: [px, 0.35, pz] }, false);
    }
    batch.add(bollardGeo, postMat, 'PierPosts', { position: [px * 1.1, 0.25, 1.88] }, false);
  }
  postGeo.dispose();
  bollardGeo.dispose();

  batch.flushInto(group);
  return group;
}

function buildBeachVolleyballCourtNet(): THREE.Group {
  const group = new THREE.Group();
  const batch = new GeometryBatchCollector();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x7c5432, roughness: 0.9 });
  const tapeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.85 });

  // Bamboo-driftwood poles spanning the full 4.3m Pong volleyball court width
  const poleGeo = new THREE.CylinderGeometry(0.055, 0.072, 1.55, 10);
  for (const px of [-2.18, 2.18]) {
    batch.add(poleGeo, poleMat, 'CourtNetPoles', { position: [px, 0.77, 0] }, false);
  }
  poleGeo.dispose();

  // Clean horizontal & vertical net mesh cords (no diagonal wireframe triangulation)
  batch.add(new THREE.BoxGeometry(4.36, 0.05, 0.03), tapeMat, 'CourtNetTape', {
    position: [0, 1.44, 0],
  });
  batch.add(new THREE.BoxGeometry(4.36, 0.035, 0.025), tapeMat, 'CourtNetTape', {
    position: [0, 0.88, 0],
  });

  const hGeo = new THREE.CylinderGeometry(0.006, 0.006, 4.32, 6);
  hGeo.rotateZ(Math.PI / 2);
  for (let r = 1; r < 5; r++) {
    batch.add(
      hGeo,
      cordMat,
      'CourtNetCords',
      { position: [0, THREE.MathUtils.lerp(0.88, 1.44, r / 5), 0] },
      false
    );
  }
  hGeo.dispose();

  const vGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.56, 6);
  for (let c = 1; c < 18; c++) {
    batch.add(
      vGeo,
      cordMat,
      'CourtNetCords',
      { position: [THREE.MathUtils.lerp(-2.12, 2.12, c / 18), 1.16, 0] },
      false
    );
  }
  vGeo.dispose();

  // Crisp sand rope boundary lines marking the out-of-bounds Pong sidelines & baselines
  const sideGeo = new THREE.BoxGeometry(0.06, 0.025, 5.1);
  for (const sx of [-2.12, 2.12]) {
    batch.add(sideGeo, ropeMat, 'CourtRopes', { position: [sx, 0.015, 0] }, false);
  }
  sideGeo.dispose();

  const baseGeo = new THREE.BoxGeometry(4.3, 0.025, 0.06);
  for (const bz of [-2.55, 2.55]) {
    batch.add(baseGeo, ropeMat, 'CourtRopes', { position: [0, 0.015, bz] }, false);
  }
  baseGeo.dispose();

  batch.flushInto(group);
  return group;
}

function buildTidePoolRocks(): THREE.Group {
  const group = new THREE.Group();
  const batch = new GeometryBatchCollector();
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92 });
  const mossyRockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 });
  const poolMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.18,
    metalness: 0.1,
    transparent: true,
    opacity: 0.82,
  });

  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.05, 24), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.03;
  group.add(pool);

  const backArcAngles = [-0.16, -0.62, -1.08, -1.57, -2.06, -2.52, -2.98];
  backArcAngles.forEach((angle, i) => {
    const radius = 0.44 + (i % 3) * 0.15;
    batch.add(
      new THREE.DodecahedronGeometry(radius, 0),
      i % 2 === 0 ? rockMat : mossyRockMat,
      i % 2 === 0 ? 'TidePoolRocks' : 'TidePoolMossyRocks',
      {
        position: [Math.cos(angle) * 2.15, 0.24, Math.sin(angle) * 2.05],
        scale: [1.05, 0.68, 0.95],
        rotation: [0, i * 0.9, 0],
      }
    );
  });

  const pebbleGeo = new THREE.DodecahedronGeometry(0.24, 0);
  for (const side of [-1, 1]) {
    batch.add(
      pebbleGeo,
      mossyRockMat,
      'TidePoolMossyRocks',
      {
        position: [side * 2.15, 0.1, 0.45],
        scale: [1.2, 0.48, 0.9],
      },
      false
    );
  }
  pebbleGeo.dispose();

  batch.flushInto(group);
  return group;
}

/**
 * Populates the 45m x 35m coastal cove with the 5 Realm zones,
 * unique animal residents (Seal & Mouse on the sand court, Shark & Octopus offshore),
 * the Seaside Shell-Shuffle Pavilion, peripheral palm groves, and the Beach Shrine.
 */
export function buildIslandLandmarks(scene: THREE.Scene): IslandLandmarksHandle {
  const root = new THREE.Group();
  root.name = 'IslandLandmarksRoot';

  const castleStationPos = SHELL_PAVILION_POS.clone();
  const surfStationPos = SURF_STATION_POS.clone();
  const skyStationPos = SKY_STATION_POS.clone();
  const deepStationPos = DEEP_STATION_POS.clone();
  const shrinePos = SHRINE_POS.clone();

  // 1. Castle Realm (East): Majestic Sandcastle + Scenic Seaside Shell-Shuffle Pavilion
  const majesticCastle = buildMajesticSandcastle();
  majesticCastle.group.position.copy(CASTLE_LANDMARK_POS);
  root.add(majesticCastle.group);

  const shellPavilion = buildShellShufflePavilion();
  shellPavilion.group.position.copy(SHELL_PAVILION_POS);
  root.add(shellPavilion.group);

  const pinchyGroup = buildCrabMesh();
  pinchyGroup.position.set(SHELL_PAVILION_POS.x - 2.02, 0.055, SHELL_PAVILION_POS.z + 0.95);
  pinchyGroup.scale.setScalar(1.0);
  pinchyGroup.rotation.y = 0.42;
  root.add(pinchyGroup);

  // 2. Surf Realm (North-West Beach Court): Sammy the Seal & Pip the Beach Mouse (proportional to Tibo)
  const volleyballCourt = buildBeachVolleyballCourtNet();
  volleyballCourt.position.set(surfStationPos.x, 0, surfStationPos.z);
  root.add(volleyballCourt);
  freezeStaticTransform(volleyballCourt);

  const sealGroup = buildSealMesh();
  sealGroup.position.set(surfStationPos.x - 1.0, 0, surfStationPos.z - 1.45);
  sealGroup.scale.setScalar(0.82);
  sealGroup.rotation.y = 0.25;
  root.add(sealGroup);

  const mouseGroup = buildMouseMesh();
  mouseGroup.position.set(surfStationPos.x + 1.0, 0, surfStationPos.z - 1.35);
  mouseGroup.scale.setScalar(0.45);
  mouseGroup.rotation.y = -0.25;
  root.add(mouseGroup);

  // 3. Sky Realm (West Walkable Driftwood Pier + Sculpted Captain Squawk)
  const pier = buildDriftwoodPier();
  pier.position.copy(skyStationPos);
  root.add(pier);
  freezeStaticTransform(pier);

  const squawkGroup = buildSeagullMesh({ perched: true, pirateHat: true });
  squawkGroup.position.set(skyStationPos.x + 0.92, 0.9, skyStationPos.z - 0.15);
  squawkGroup.scale.setScalar(0.76);
  squawkGroup.rotation.y = -0.35;
  root.add(squawkGroup);

  // 4. Deep Realm (Far East Tide-Pool Cove: Barnacle cleanly on open southern sand)
  const tidePool = buildTidePoolRocks();
  tidePool.position.copy(deepStationPos);
  root.add(tidePool);
  freezeStaticTransform(tidePool);

  const barnacleAnchor = new THREE.Group();
  barnacleAnchor.position.set(deepStationPos.x - 1.75, 0, deepStationPos.z + 2.25);
  barnacleAnchor.scale.setScalar(0.82);
  barnacleAnchor.rotation.y = 0.62;
  barnacleAnchor.add(buildTurtleMesh());
  root.add(barnacleAnchor);

  // 5. Beach Shrine Headland (North-East)
  const shrineAnchor = new THREE.Group();
  shrineAnchor.position.copy(shrinePos);
  root.add(shrineAnchor);

  // Peripheral Palm Groves framing the 45m x 35m cove
  const palmSpots: Array<[number, number, number]> = [
    [-19.5, 8.0, 1.15],
    [-17.0, 13.5, 1.0],
    [-8.0, 14.5, 1.1],
    [7.5, 14.2, 1.08],
    [19.5, 10.5, 1.2],
    [20.2, 0.2, 0.95],
  ];
  for (const [px, pz, scale] of palmSpots) {
    const palm = buildPalmTreeMesh();
    palm.position.set(px, 0, pz);
    palm.scale.setScalar(scale);
    root.add(palm);
    freezeStaticTransform(palm);
  }

  scene.add(root);

  // Tightened proximity radii so Taboon walks close up to characters before interacting
  const interactables: IslandInteractable[] = [
    {
      id: 'npc_buster',
      kind: 'npc',
      label: '[E] Talk to Buster',
      position: new THREE.Vector3(0, 0.34, -1.12),
      radius: 1.75,
      npcId: 'buster',
      realmId: 'sand',
    },
    {
      id: 'npc_water_volleyball',
      kind: 'npc',
      label: '[E] Splash & Play Volleyball with Octopus & Shark',
      position: new THREE.Vector3(-3.8, 0.35, -4.9),
      radius: 2.65,
      npcId: 'chompers',
      realmId: 'surf',
    },
    {
      id: 'npc_pinchy',
      kind: 'npc',
      label: '[E] Talk to Pinchy (Shell Pavilion)',
      position: pinchyGroup.position.clone(),
      radius: 1.85,
      npcId: 'pinchy',
      realmId: 'castle',
    },
    {
      id: 'npc_chompers',
      kind: 'npc',
      label: '[E] Talk to Sammy & Pip (Volleyball Court)',
      position: new THREE.Vector3(surfStationPos.x, 0.4, surfStationPos.z + 1.55),
      radius: 2.0,
      npcId: 'chompers',
      realmId: 'surf',
    },
    {
      id: 'npc_squawk',
      kind: 'npc',
      label: '[E] Talk to Captain Squawk (Sky Realm)',
      position: new THREE.Vector3(skyStationPos.x + 0.6, 0.85, skyStationPos.z - 0.15),
      radius: 1.85,
      npcId: 'squawk',
      realmId: 'sky',
    },
    {
      id: 'npc_barnacle',
      kind: 'npc',
      label: '[E] Talk to Barnacle (Deep Realm)',
      position: barnacleAnchor.position.clone(),
      radius: 1.85,
      npcId: 'barnacle',
      realmId: 'deep',
    },
    {
      id: 'beach_shrine',
      kind: 'shrine',
      label: '[E] Inspect Beach Shrine',
      position: new THREE.Vector3(shrinePos.x, 0.4, shrinePos.z + 0.85),
      radius: 2.2,
    },
  ];

  const pavilionPosts: Array<[number, number]> = [
    [-1.55, -0.82],
    [1.55, -0.82],
    [-1.55, 0.82],
    [1.55, 0.82],
  ];

  const colliders = [
    { id: 'castle_keep', x: CASTLE_LANDMARK_POS.x, z: CASTLE_LANDMARK_POS.z - 0.1, radius: 2.8 },
    { id: 'shell_pavilion_table', x: SHELL_PAVILION_POS.x, z: SHELL_PAVILION_POS.z, radius: 1.15 },
    ...pavilionPosts.map(([ox, oz], idx) => ({
      id: `pavilion_post_${idx}`,
      x: SHELL_PAVILION_POS.x + ox,
      z: SHELL_PAVILION_POS.z + oz,
      radius: 0.22,
    })),
    { id: 'pinchy_crab', x: pinchyGroup.position.x, z: pinchyGroup.position.z, radius: 0.3 },
    { id: 'sammy_seal', x: sealGroup.position.x, z: sealGroup.position.z, radius: 0.4 },
    { id: 'pip_mouse', x: mouseGroup.position.x, z: mouseGroup.position.z, radius: 0.22 },
    { id: 'tide_pool_center', x: deepStationPos.x, z: deepStationPos.z - 0.2, radius: 1.85 },
    {
      id: 'barnacle_turtle',
      x: barnacleAnchor.position.x,
      z: barnacleAnchor.position.z,
      radius: 0.54,
    },
    { id: 'shrine_pedestal', x: shrinePos.x, z: shrinePos.z + 0.85, radius: 0.95 },
    ...palmSpots.map(([px, pz, scale], idx) => ({
      id: `island_palm_${idx}`,
      x: px,
      z: pz,
      radius: 0.42 * scale,
    })),
  ];

  const update = (totalTime: number) => {
    majesticCastle.update(totalTime);
    shellPavilion.update(totalTime);
    pinchyGroup.position.y = 0.055 + Math.sin(totalTime * 2.2) * 0.012;
    sealGroup.position.y = Math.max(0, Math.sin(totalTime * 1.9)) * 0.04;
    sealGroup.rotation.y = 0.25 + Math.sin(totalTime * 1.2) * 0.14;
    mouseGroup.position.y = Math.abs(Math.sin(totalTime * 3.1)) * 0.05;
    mouseGroup.rotation.y = -0.25 + Math.cos(totalTime * 1.8) * 0.16;
    squawkGroup.rotation.y = -0.35 + Math.sin(totalTime * 0.9) * 0.22;
    barnacleAnchor.rotation.y = 0.62 + Math.sin(totalTime * 0.7) * 0.08;
  };

  return {
    root,
    interactables,
    colliders,
    pinchyGroup,
    sealGroup,
    mouseGroup,
    squawkGroup,
    barnacleAnchor,
    shrineAnchor,
    castleStationPos,
    surfStationPos,
    skyStationPos,
    deepStationPos,
    update,
  };
}
