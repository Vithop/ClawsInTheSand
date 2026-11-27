import * as THREE from 'three';
import { buildCrabMesh } from '../characters/crab/crabMeshBuilder';
import { buildOctopusMesh } from '../characters/octopus/octopusMeshBuilder';
import { buildSeagullMesh } from '../characters/seagull/seagullMeshBuilder';
import { buildSharkMesh } from '../characters/shark/sharkMeshBuilder';
import { buildTurtleMesh } from '../characters/turtle/turtleCharacter';
import { buildMajesticSandcastle } from './majesticSandcastleBuilder';
import { buildPalmTreeMesh } from './palmTreeMeshBuilder';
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
  chompersGroup: THREE.Group;
  inkyGroup: THREE.Group;
  squawkGroup: THREE.Group;
  barnacleAnchor: THREE.Group;
  shrineAnchor: THREE.Group;
  castleStationPos: THREE.Vector3;
  surfStationPos: THREE.Vector3;
  skyStationPos: THREE.Vector3;
  deepStationPos: THREE.Vector3;
  update: (totalTime: number) => void;
}

const CASTLE_STATION_POS = new THREE.Vector3(11.5, 0, 3.5);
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
  // 1. Sky Realm Driftwood Pier deck & sloped south entrance ramp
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

  // 2. Beach Shrine tiered sandstone terrace steps
  const shrineRelX = Math.abs(x - SHRINE_POS.x);
  const shrineRelZ = z - SHRINE_POS.z;
  if (shrineRelX <= 2.25 && shrineRelZ >= -1.65 && shrineRelZ <= 1.95) {
    const inner = shrineRelX <= 1.65 && shrineRelZ >= -1.1 && shrineRelZ <= 1.35;
    return inner ? 0.24 : 0.12;
  }

  // 3. Shallow coastal wading water lifts eye baseline cleanly above gentle waves
  if (z < -2.35) {
    return 0.08;
  }
  return 0;
}

function buildDriftwoodPier(): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b6239, roughness: 0.9 });
  const rampMat = new THREE.MeshStandardMaterial({ color: 0x9c7246, roughness: 0.92 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x6c4a28, roughness: 0.95 });

  // Under-deck longitudinal stringers
  for (const sx of [-0.72, 0.72]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 4.15), postMat);
    beam.position.set(sx, 0.26, -1.78);
    group.add(beam);
  }

  // Main walkable pier planks (top surface at y = 0.41)
  for (let i = 0; i < 8; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.48), woodMat);
    plank.position.set(0, 0.36, 0.16 - i * 0.56);
    plank.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.012;
    group.add(plank);
  }

  // Sloped landward wooden entrance ramp so Taboon walks smoothly onto the dock
  const rampLength = 1.56;
  const rampRise = 0.39;
  const rampPitch = Math.atan2(rampRise, rampLength);
  for (const sx of [-0.68, 0.68]) {
    const rampBeam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, rampLength + 0.1), postMat);
    rampBeam.position.set(sx, rampRise * 0.44, 0.42 + rampLength * 0.5);
    rampBeam.rotation.x = rampPitch;
    group.add(rampBeam);
  }
  for (let i = 0; i < 5; i++) {
    const t = (i + 0.5) / 5;
    const rz = 0.42 + t * rampLength;
    const ry = (1 - t) * rampRise + 0.02;
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.08, 0.31), rampMat);
    step.position.set(0, ry, rz);
    step.rotation.x = rampPitch;
    group.add(step);
  }

  // Pilings (height 1.1 centered at y = 0.35 -> top cleanly at y = 0.90)
  for (const px of [-0.92, 0.92]) {
    for (const pz of [-0.15, -1.85, -3.55]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.1, 10), postMat);
      post.position.set(px, 0.35, pz);
      group.add(post);
    }
    // Low entrance bollards flanking the beach ramp
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.55, 8), postMat);
    bollard.position.set(px * 1.1, 0.25, 1.88);
    group.add(bollard);
  }
  return group;
}

function buildVolleyballNet(): THREE.Group {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x7c5432, roughness: 0.9 });
  const netMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.7,
    wireframe: true,
  });

  const leftPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.75, 8), poleMat);
  leftPole.position.set(-1.6, 0.85, 0);
  const rightPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.75, 8), poleMat);
  rightPole.position.set(1.6, 0.85, 0);
  const net = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.65, 12, 4), netMat);
  net.position.set(0, 1.3, 0);

  group.add(leftPole, rightPole, net);
  return group;
}

function buildTidePoolRocks(): THREE.Group {
  const group = new THREE.Group();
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

  // Scenic crescent of coastal boulders around the northern/back rim ONLY,
  // keeping the entire southern sandy clearing completely open for Barnacle & Connect-4.
  const backArcAngles = [-0.16, -0.62, -1.08, -1.57, -2.06, -2.52, -2.98];
  backArcAngles.forEach((angle, i) => {
    const radius = 0.44 + (i % 3) * 0.15;
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(radius, 0),
      i % 2 === 0 ? rockMat : mossyRockMat
    );
    rock.position.set(Math.cos(angle) * 2.15, 0.24, Math.sin(angle) * 2.05);
    rock.scale.set(1.05, 0.68, 0.95);
    rock.rotation.y = i * 0.9;
    group.add(rock);
  });

  // Two small low shoreline pebbles flanking the pool edges (well clear of NPC & rack)
  for (const side of [-1, 1]) {
    const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), mossyRockMat);
    pebble.position.set(side * 2.15, 0.1, 0.45);
    pebble.scale.set(1.2, 0.48, 0.9);
    group.add(pebble);
  }
  return group;
}

/**
 * Populates the 45m x 35m coastal cove with the 5 Realm zones,
 * peripheral palm groves, and the Beach Shrine headland.
 */
export function buildIslandLandmarks(scene: THREE.Scene): IslandLandmarksHandle {
  const root = new THREE.Group();
  root.name = 'IslandLandmarksRoot';

  const castleStationPos = CASTLE_STATION_POS.clone();
  const surfStationPos = SURF_STATION_POS.clone();
  const skyStationPos = SKY_STATION_POS.clone();
  const deepStationPos = DEEP_STATION_POS.clone();
  const shrinePos = SHRINE_POS.clone();

  // 1. Castle Realm (East): Majestic Multi-Tiered Sandcastle + Pinchy
  const majesticCastle = buildMajesticSandcastle();
  majesticCastle.group.position.copy(castleStationPos);
  root.add(majesticCastle.group);

  const pinchyGroup = buildCrabMesh();
  pinchyGroup.position.set(castleStationPos.x - 1.9, 0.08, castleStationPos.z + 3.25);
  pinchyGroup.scale.setScalar(1.35);
  root.add(pinchyGroup);

  // 2. Surf Realm (North-West Shallows)
  const volleyballNet = buildVolleyballNet();
  volleyballNet.position.set(surfStationPos.x, 0, surfStationPos.z);
  root.add(volleyballNet);

  const chompersGroup = buildSharkMesh();
  chompersGroup.position.set(surfStationPos.x - 1.1, 0.22, surfStationPos.z - 0.8);
  chompersGroup.rotation.y = 0.4;
  root.add(chompersGroup);

  const inkyGroup = buildOctopusMesh();
  inkyGroup.position.set(surfStationPos.x + 1.1, 0.14, surfStationPos.z - 0.6);
  root.add(inkyGroup);

  // 3. Sky Realm (West Walkable Driftwood Pier + Sculpted Captain Squawk)
  const pier = buildDriftwoodPier();
  pier.position.copy(skyStationPos);
  root.add(pier);

  const squawkGroup = buildSeagullMesh({ perched: true, pirateHat: true });
  // Webbed feet sit flush on top of the right front pier piling (y = 0.90)
  squawkGroup.position.set(skyStationPos.x + 0.92, 0.9, skyStationPos.z - 0.15);
  squawkGroup.scale.setScalar(1.35);
  squawkGroup.rotation.y = -0.35;
  root.add(squawkGroup);

  // 4. Deep Realm (Far East Tide-Pool Cove: Barnacle cleanly on open southern sand)
  const tidePool = buildTidePoolRocks();
  tidePool.position.copy(deepStationPos);
  root.add(tidePool);

  const barnacleAnchor = new THREE.Group();
  barnacleAnchor.position.set(deepStationPos.x - 1.95, 0, deepStationPos.z + 2.05);
  barnacleAnchor.rotation.y = -0.38;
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
  }

  scene.add(root);

  const interactables: IslandInteractable[] = [
    {
      id: 'npc_buster',
      kind: 'npc',
      label: '[E] Talk to Buster',
      position: new THREE.Vector3(0, 0.4, -0.8),
      radius: 2.8,
      npcId: 'buster',
      realmId: 'sand',
    },
    {
      id: 'npc_water_volleyball',
      kind: 'npc',
      label: '[E] Splash & Play Volleyball with Octopus & Shark',
      position: new THREE.Vector3(-3.8, 0.35, -4.8),
      radius: 3.9,
      npcId: 'chompers',
      realmId: 'surf',
    },
    {
      id: 'npc_pinchy',
      kind: 'npc',
      label: '[E] Talk to Pinchy (Castle Realm)',
      position: pinchyGroup.position.clone(),
      radius: 3.0,
      npcId: 'pinchy',
      realmId: 'castle',
    },
    {
      id: 'npc_chompers',
      kind: 'npc',
      label: '[E] Talk to Chompers & Inky (Surf Realm)',
      position: new THREE.Vector3(surfStationPos.x, 0.4, surfStationPos.z + 1.2),
      radius: 3.6,
      npcId: 'chompers',
      realmId: 'surf',
    },
    {
      id: 'npc_squawk',
      kind: 'npc',
      label: '[E] Talk to Captain Squawk (Sky Realm)',
      position: new THREE.Vector3(skyStationPos.x + 0.5, 0.8, skyStationPos.z - 0.15),
      radius: 3.4,
      npcId: 'squawk',
      realmId: 'sky',
    },
    {
      id: 'npc_barnacle',
      kind: 'npc',
      label: '[E] Talk to Barnacle (Deep Realm)',
      position: barnacleAnchor.position.clone(),
      radius: 3.2,
      npcId: 'barnacle',
      realmId: 'deep',
    },
    {
      id: 'beach_shrine',
      kind: 'shrine',
      label: '[E] Inspect Beach Shrine',
      position: shrinePos.clone(),
      radius: 3.5,
    },
  ];

  const colliders = [
    { id: 'castle_keep', x: castleStationPos.x, z: castleStationPos.z - 0.1, radius: 2.75 },
    { id: 'tide_pool_center', x: deepStationPos.x, z: deepStationPos.z - 0.2, radius: 1.85 },
    {
      id: 'barnacle_turtle',
      x: barnacleAnchor.position.x,
      z: barnacleAnchor.position.z,
      radius: 0.65,
    },
    { id: 'shrine_pedestal', x: shrinePos.x, z: shrinePos.z + 0.85, radius: 0.95 },
  ];

  const update = (totalTime: number) => {
    majesticCastle.update(totalTime);
    pinchyGroup.position.y = 0.08 + Math.sin(totalTime * 2.2) * 0.015;
    chompersGroup.position.y = 0.2 + Math.sin(totalTime * 1.8) * 0.04;
    inkyGroup.rotation.y = Math.sin(totalTime * 1.1) * 0.2;
    squawkGroup.rotation.y = -0.35 + Math.sin(totalTime * 0.9) * 0.22;
  };

  return {
    root,
    interactables,
    colliders,
    pinchyGroup,
    chompersGroup,
    inkyGroup,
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
