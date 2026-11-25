import * as THREE from 'three';
import { buildPalmTreeMesh, buildSandcastleMesh, buildSpiralConchMesh } from './beachProps';
import { type ObstacleCollider } from './firstPersonCatController';
import { TurtleCharacter } from './turtleCharacter';

export interface IslandLandmarksHandle {
  root: THREE.Group;
  castleGroup: THREE.Group;
  pinchyGroup: THREE.Group;
  shuffleShells: THREE.Group[];
  shufflePearl: THREE.Mesh;
  pierGroup: THREE.Group;
  squawkGroup: THREE.Group;
  squawkWings: THREE.Mesh[];
  conchButtons: THREE.Group[];
  lagoonGroup: THREE.Group;
  turtle: TurtleCharacter;
  connect4Rack: THREE.Group;
  connect4ColumnHitboxes: THREE.Mesh[];
  connect4HoverRing: THREE.Mesh;
  colliders: ObstacleCollider[];
  update: (dt: number, totalTime: number) => void;
}

function buildShuffleShellMesh(color: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.08 });
  const domeGeo = new THREE.SphereGeometry(0.19, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
  domeGeo.scale(1.05, 0.95, 1.18);
  const dome = new THREE.Mesh(domeGeo, mat);
  dome.castShadow = true;
  g.add(dome);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.185, 0.022, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.4 })
  );
  rim.rotation.x = Math.PI / 2;
  g.add(rim);
  return g;
}

function buildPinchyCrabNpc(): THREE.Group {
  const crab = new THREE.Group();
  crab.name = 'PinchyNpc';
  const redMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.45 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.5, roughness: 0.25 });
  const darkMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), redMat);
  shell.scale.set(1.3, 0.62, 1.0);
  shell.position.y = 0.14;
  crab.add(shell);

  [-0.08, 0.08].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), darkMat);
    eye.position.set(ex, 0.27, 0.14);
    crab.add(eye);
  });

  [-1, 1].forEach((side) => {
    const pincer = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), redMat);
    pincer.scale.set(0.85, 0.55, 1.35);
    pincer.position.set(side * 0.3, 0.18, 0.22);
    pincer.userData.isPincer = side;
    crab.add(pincer);
  });

  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.085, 5), goldMat);
  crown.position.set(0, 0.31, 0);
  crab.add(crown);
  return crab;
}

function buildCaptainSquawkNpc(): { group: THREE.Group; wings: THREE.Mesh[] } {
  const gull = new THREE.Group();
  gull.name = 'CaptainSquawkNpc';
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
  const wingMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65, side: THREE.DoubleSide });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.55, roughness: 0.3 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), whiteMat);
  body.scale.set(0.85, 0.9, 1.35);
  body.position.y = 0.16;
  gull.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), whiteMat);
  head.position.set(0, 0.31, 0.12);
  gull.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.14, 8), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.3, 0.24);
  gull.add(beak);

  [-0.055, 0.055].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), eyeMat);
    eye.position.set(ex, 0.33, 0.2);
    gull.add(eye);
  });

  // Pirate tricorn hat
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.145, 0.024, 3), hatMat);
  hatBrim.position.set(0, 0.41, 0.11);
  gull.add(hatBrim);
  const hatCrown = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), hatMat);
  hatCrown.scale.set(1, 0.7, 1);
  hatCrown.position.set(0, 0.43, 0.11);
  gull.add(hatCrown);
  const hatGold = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.012, 6, 3), goldMat);
  hatGold.rotation.x = Math.PI / 2;
  hatGold.position.set(0, 0.422, 0.11);
  gull.add(hatGold);

  const wings: THREE.Mesh[] = [];
  [-1, 1].forEach((side) => {
    const wGeo = new THREE.PlaneGeometry(0.28, 0.14);
    wGeo.translate(side * 0.14, 0, 0);
    const wing = new THREE.Mesh(wGeo, wingMat);
    wing.position.set(side * 0.11, 0.2, 0.02);
    gull.add(wing);
    wings.push(wing);
  });

  return { group: gull, wings };
}

export function createIslandLandmarks(
  scene: THREE.Scene,
  isSoftwareGl: boolean
): IslandLandmarksHandle {
  const root = new THREE.Group();
  root.name = 'IslandLandmarks';
  scene.add(root);

  const colliders: ObstacleCollider[] = [];

  // Scenic extra palms framing the wide 45m island
  [
    [-11.5, 6.2],
    [-16.2, 7.8],
    [10.2, 10.6],
    [15.4, 8.2],
    [18.2, 2.8],
  ].forEach(([px, pz]) => {
    const palm = buildPalmTreeMesh(px < 0 ? -1 : 1);
    palm.position.set(px, 0, pz);
    root.add(palm);
    colliders.push({
      id: `palm_${px}_${pz}`,
      getPosition: (out) => out.set(px, 0, pz),
      radius: 0.45,
    });
  });

  // 1. CASTLE REALM: Grand Sandcastle Ruins & Pinchy at (8.8, 0, 0.2)
  const castleGroup = new THREE.Group();
  castleGroup.position.set(8.8, 0, 0.2);
  root.add(castleGroup);

  const { castle: grandCastle } = buildSandcastleMesh();
  grandCastle.scale.set(2.35, 2.35, 2.35);
  grandCastle.position.set(0, 0, -0.78);
  castleGroup.add(grandCastle);

  const tableGeo = new THREE.CylinderGeometry(1.05, 1.15, 0.08, 24);
  const tableMesh = new THREE.Mesh(
    tableGeo,
    new THREE.MeshStandardMaterial({ color: 0xe7c688, roughness: 0.9 })
  );
  tableMesh.position.set(0, 0.03, 0.65);
  tableMesh.receiveShadow = !isSoftwareGl;
  castleGroup.add(tableMesh);

  const pinchyGroup = buildPinchyCrabNpc();
  pinchyGroup.position.set(0, 0.06, 0.08);
  castleGroup.add(pinchyGroup);

  const shuffleShellColors = [0xfecdd3, 0xfde68a, 0xbae6fd];
  const shuffleShells = shuffleShellColors.map((c, idx) => {
    const sh = buildShuffleShellMesh(c);
    sh.position.set((idx - 1) * 0.62, 0.04, 0.68);
    castleGroup.add(sh);
    return sh;
  });

  const shufflePearl = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 14, 12),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xf43f5e,
      emissiveIntensity: 0.55,
      roughness: 0.15,
      metalness: 0.25,
    })
  );
  shufflePearl.position.set(0, 0.1, 0.68);
  shufflePearl.visible = false;
  castleGroup.add(shufflePearl);

  colliders.push({
    id: 'castle_ruins',
    getPosition: (out) => out.set(8.8, 0, -0.58),
    radius: 1.05,
  });

  // 2. SKY REALM: Driftwood Pier & Captain Squawk at (-15.0, 0, -0.8)
  const pierGroup = new THREE.Group();
  pierGroup.position.set(-15.0, 0, -0.8);
  root.add(pierGroup);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x926036, roughness: 0.88 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.92 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 3.6), woodMat);
  deck.position.set(0, 0.34, 0.4);
  deck.receiveShadow = !isSoftwareGl;
  pierGroup.add(deck);

  for (let p = 0; p < 5; p++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.04, 0.58), darkWoodMat);
    plank.position.set(0, 0.41, -1.0 + p * 0.72);
    pierGroup.add(plank);
  }
  [
    [-1.1, -1.1],
    [1.1, -1.1],
    [-1.1, 1.8],
    [1.1, 1.8],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.95, 10), darkWoodMat);
    post.position.set(px, 0.35, pz);
    pierGroup.add(post);
  });

  const { group: squawkGroup, wings: squawkWings } = buildCaptainSquawkNpc();
  squawkGroup.position.set(0, 0.44, -0.92);
  pierGroup.add(squawkGroup);

  const conchColors = [0xf59e0b, 0xf43f5e, 0x0ea5e9, 0x2dd4bf];
  const conchButtons = conchColors.map((col, idx) => {
    const c = buildSpiralConchMesh(col);
    c.scale.setScalar(1.9);
    c.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
        child.material.emissive.setHex(col);
        child.material.emissiveIntensity = 0.16;
      }
    });
    c.position.set(-0.75 + idx * 0.5, 0.56, 0.15);
    pierGroup.add(c);
    return c;
  });

  colliders.push({
    id: 'driftwood_pier',
    getPosition: (out) => out.set(-15.0, 0, -1.4),
    radius: 0.9,
  });

  // 3. DEEP REALM: Tide-Pool Lagoon, Barnacle & Shell Connect-4 Rack at (12.5, 0, 7.8)
  const lagoonGroup = new THREE.Group();
  lagoonGroup.position.set(12.5, 0, 7.8);
  root.add(lagoonGroup);

  const poolWater = new THREE.Mesh(
    new THREE.CircleGeometry(2.15, 28),
    new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0e7490,
      emissiveIntensity: 0.25,
      roughness: 0.14,
      transparent: true,
      opacity: 0.85,
    })
  );
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(-0.6, 0.025, 0.2);
  lagoonGroup.add(poolWater);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
  for (let s = 0; s < 12; s++) {
    const ang = (s / 12) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), stoneMat);
    stone.scale.set(1.2, 0.65, 1.0);
    stone.position.set(-0.6 + Math.cos(ang) * 2.15, 0.08, 0.2 + Math.sin(ang) * 2.15);
    lagoonGroup.add(stone);
  }

  const turtle = new TurtleCharacter();
  turtle.group.position.set(-1.35, 0.04, 0.15);
  turtle.group.rotation.y = 0.65;
  lagoonGroup.add(turtle.group);

  // 7x6 Driftwood Connect-4 Rack centered at local (+0.35, 0, -0.35) -> world (12.85, 0, 7.45)
  const connect4Rack = new THREE.Group();
  connect4Rack.name = 'Connect4DriftwoodRack';
  connect4Rack.position.set(0.35, 0, -0.35);
  lagoonGroup.add(connect4Rack);

  const rackMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.85 });
  const baseBeam = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.12, 0.22), rackMat);
  baseBeam.position.set(0, 0.06, 0);
  connect4Rack.add(baseBeam);

  [-0.86, 0.86].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.38, 8), rackMat);
    pillar.position.set(px, 0.72, 0);
    connect4Rack.add(pillar);
  });
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.07, 0.12), rackMat);
  topBar.position.set(0, 1.4, 0);
  connect4Rack.add(topBar);

  // Subtle divider bars between 7 columns
  for (let c = 0; c <= 7; c++) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.3, 6), darkWoodMat);
    rail.position.set(-0.84 + c * 0.24, 0.74, 0.045);
    connect4Rack.add(rail);
  }

  const connect4ColumnHitboxes: THREE.Mesh[] = [];
  const hitGeo = new THREE.BoxGeometry(0.22, 1.45, 0.28);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  for (let c = 0; c < 7; c++) {
    const colBox = new THREE.Mesh(hitGeo, hitMat);
    colBox.position.set((c - 3) * 0.24, 0.78, 0);
    colBox.userData.colIndex = c;
    connect4Rack.add(colBox);
    connect4ColumnHitboxes.push(colBox);
  }

  const hoverGeo = new THREE.TorusGeometry(0.09, 0.018, 8, 18);
  const connect4HoverRing = new THREE.Mesh(
    hoverGeo,
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  connect4HoverRing.position.set(0, 1.56, 0);
  connect4HoverRing.visible = false;
  connect4Rack.add(connect4HoverRing);

  colliders.push({
    id: 'turtle_barnacle',
    getPosition: (out) => out.set(11.15, 0, 7.95),
    radius: 0.75,
  });
  colliders.push({
    id: 'connect4_rack',
    getPosition: (out) => out.set(12.85, 0, 7.45),
    radius: 0.95,
  });

  if (!isSoftwareGl) {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material !== hitMat) {
        obj.castShadow = true;
      }
    });
  }

  const update = (dt: number, totalTime: number) => {
    turtle.update(dt, totalTime);
    pinchyGroup.position.y = 0.06 + Math.abs(Math.sin(totalTime * 2.2)) * 0.025;
    pinchyGroup.rotation.y = Math.sin(totalTime * 1.1) * 0.14;
    squawkGroup.position.y = 0.44 + Math.sin(totalTime * 2.4) * 0.02;
    squawkWings.forEach((w, idx) => {
      const side = idx === 0 ? -1 : 1;
      w.rotation.z = side * (0.12 + Math.sin(totalTime * 4.2) * 0.18);
    });
  };

  return {
    root,
    castleGroup,
    pinchyGroup,
    shuffleShells,
    shufflePearl,
    pierGroup,
    squawkGroup,
    squawkWings,
    conchButtons,
    lagoonGroup,
    turtle,
    connect4Rack,
    connect4ColumnHitboxes,
    connect4HoverRing,
    colliders,
    update,
  };
}
