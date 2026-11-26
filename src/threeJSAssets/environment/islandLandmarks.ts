import * as THREE from 'three';
import { buildCrabMesh } from '../characters/crab/crabMeshBuilder';
import { buildOctopusMesh } from '../characters/octopus/octopusMeshBuilder';
import { buildSeagullMesh } from '../characters/seagull/seagullMeshBuilder';
import { buildSharkMesh } from '../characters/shark/sharkMeshBuilder';
import { buildTurtleMesh } from '../characters/turtle/turtleCharacter';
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

function buildSandcastleRuins(): THREE.Group {
  const group = new THREE.Group();
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xe3ba76, roughness: 0.9 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xc99c58, roughness: 0.85 });

  // Base mound
  const mound = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.8, 0.45, 16), sandMat);
  mound.position.y = 0.22;
  group.add(mound);

  // Corner turrets
  const turretOffsets = [
    [-1.2, -1.0],
    [1.2, -1.0],
    [-1.2, 1.0],
    [1.2, 1.0],
  ];
  for (const [tx, tz] of turretOffsets) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 1.3, 12), sandMat);
    tower.position.set(tx, 0.85, tz);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.45, 12), trimMat);
    cap.position.set(tx, 1.72, tz);
    group.add(tower, cap);
  }

  // Central keep arch
  const keep = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 1.2), trimMat);
  keep.position.set(0, 0.78, -0.5);
  group.add(keep);

  return group;
}

function buildDriftwoodPier(): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b6239, roughness: 0.92 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x6c4a28, roughness: 0.95 });

  for (let i = 0; i < 7; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.48), woodMat);
    plank.position.set(0, 0.36, -i * 0.56);
    plank.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.015;
    group.add(plank);
  }

  for (const px of [-0.9, 0.9]) {
    for (const pz of [-0.2, -1.8, -3.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.1, 8), postMat);
      post.position.set(px, 0.35, pz);
      group.add(post);
    }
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
  const poolMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.18,
    metalness: 0.1,
    transparent: true,
    opacity: 0.82,
  });

  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.2, 20), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.03;
  group.add(pool);

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42 + (i % 3) * 0.16, 0), rockMat);
    rock.position.set(Math.cos(angle) * 2.25, 0.22, Math.sin(angle) * 2.15);
    rock.scale.y = 0.65;
    group.add(rock);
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

  const castleStationPos = new THREE.Vector3(11.5, 0, 3.5);
  const surfStationPos = new THREE.Vector3(-11.5, 0, -0.6);
  const skyStationPos = new THREE.Vector3(-14.0, 0, 5.5);
  const deepStationPos = new THREE.Vector3(17.5, 0, 2.0);
  const shrinePos = new THREE.Vector3(15.0, 0, 12.0);

  // 1. Castle Realm (East)
  const sandcastle = buildSandcastleRuins();
  sandcastle.position.copy(castleStationPos);
  root.add(sandcastle);

  const pinchyGroup = buildCrabMesh();
  pinchyGroup.position.set(castleStationPos.x - 1.3, 0.08, castleStationPos.z + 1.5);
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

  // 3. Sky Realm (West Driftwood Pier)
  const pier = buildDriftwoodPier();
  pier.position.copy(skyStationPos);
  root.add(pier);

  const squawkGroup = buildSeagullMesh();
  squawkGroup.position.set(skyStationPos.x + 0.9, 1.02, skyStationPos.z - 0.2);
  squawkGroup.scale.setScalar(1.3);
  root.add(squawkGroup);

  // 4. Deep Realm (Far East Tide-Pool Cove)
  const tidePool = buildTidePoolRocks();
  tidePool.position.copy(deepStationPos);
  root.add(tidePool);

  const barnacleAnchor = new THREE.Group();
  barnacleAnchor.position.set(deepStationPos.x - 1.5, 0, deepStationPos.z + 1.4);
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
    [18.0, -0.5, 0.95],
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
      radius: 3.4,
      npcId: 'chompers',
      realmId: 'surf',
    },
    {
      id: 'npc_squawk',
      kind: 'npc',
      label: '[E] Talk to Captain Squawk (Sky Realm)',
      position: new THREE.Vector3(skyStationPos.x, 0.4, skyStationPos.z + 0.6),
      radius: 3.2,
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
      radius: 3.4,
    },
  ];

  const colliders = [
    { id: 'castle_keep', x: castleStationPos.x, z: castleStationPos.z - 0.3, radius: 1.8 },
    { id: 'tide_pool_center', x: deepStationPos.x, z: deepStationPos.z, radius: 1.5 },
    { id: 'shrine_pedestal', x: shrinePos.x, z: shrinePos.z, radius: 1.2 },
  ];

  const update = (totalTime: number) => {
    pinchyGroup.position.y = 0.08 + Math.sin(totalTime * 2.2) * 0.015;
    chompersGroup.position.y = 0.2 + Math.sin(totalTime * 1.8) * 0.04;
    inkyGroup.rotation.y = Math.sin(totalTime * 1.1) * 0.2;
    squawkGroup.rotation.y = Math.sin(totalTime * 0.9) * 0.25;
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
