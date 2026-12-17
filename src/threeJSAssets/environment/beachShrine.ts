import * as THREE from 'three';
import {
  ALL_KITTEN_IDS,
  ALL_REALM_IDS,
  BEACH_SHRINE_ANCHOR,
  KITTEN_DEFINITIONS,
  REALM_DEFINITIONS,
  type KittenId,
  type RealmId,
} from '../../game/worldProgress';
import { GeometryBatchCollector } from '../shared/geometryBatcher';

export interface BeachShrineHandle {
  group: THREE.Group;
  setSocketedRunes(socketed: readonly RealmId[]): void;
  setCrowned(isCrowned: boolean, immediate?: boolean): void;
  update(dt: number, elapsedTime: number): void;
}

export interface WorldKittensHandle {
  group: THREE.Group;
  setFoundKittens(found: readonly KittenId[]): void;
  update(elapsedTime: number): void;
}

const SUNKEN_HOARD_HIDDEN_Y = -1.4;
const SUNKEN_HOARD_CROWNED_Y = 0.26;
const HOARD_RISE_SPEED = 0.9;

/**
 * Cat-Ear Beach Shrine at (15.0, 0, 12.0):
 * - 3-tier sandstone terrace (y = 0.12 / 0.24 matching getIslandSurfaceHeight)
 * - 4 fluted sandstone columns + twin cat-ear pediment
 * - 5 rotating Octahedron rune sockets with emissive boost on socketing
 * - Sunken Pirate Chest + Gold + spinning Royal Cat Crown rising y: -1.4 -> 0.26 on Coronation
 */
export function buildBeachShrine(): BeachShrineHandle {
  const group = new THREE.Group();
  group.name = 'cat_ear_beach_shrine';
  group.position.set(BEACH_SHRINE_ANCHOR[0], BEACH_SHRINE_ANCHOR[1], BEACH_SHRINE_ANCHOR[2]);

  const stoneMat = new THREE.MeshStandardMaterial({ color: '#e6d5b8', roughness: 0.88 });
  const warmStoneMat = new THREE.MeshStandardMaterial({ color: '#cbb18a', roughness: 0.9 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    emissive: '#d97706',
    emissiveIntensity: 0.35,
    roughness: 0.28,
    metalness: 0.72,
  });
  const chestWoodMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.78 });
  const jewelMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0ea5e9',
    emissiveIntensity: 0.7,
    roughness: 0.2,
  });

  const col = new GeometryBatchCollector();

  // 1. 3-Tier Sandstone Terrace (matches getIslandSurfaceHeight: r<=3.3 -> 0.12, r<=2.3 -> 0.24)
  col.add(new THREE.CylinderGeometry(3.3, 3.45, 0.12, 24), warmStoneMat, {
    position: [0, 0.06, 0],
  });
  col.add(new THREE.CylinderGeometry(2.3, 2.42, 0.12, 20), stoneMat, {
    position: [0, 0.18, 0],
  });
  // Central altar plinth (radius ~0.92m matching collider 0.95m)
  col.add(new THREE.CylinderGeometry(0.84, 0.94, 0.56, 12), warmStoneMat, {
    position: [0, 0.24 + 0.28, 0],
  });

  // 2. Four Fluted Sandstone Columns framing the back half of the terrace
  const colPositions: Array<[number, number]> = [
    [-1.65, -1.15],
    [-0.65, -1.65],
    [0.65, -1.65],
    [1.65, -1.15],
  ];
  for (const [cx, cz] of colPositions) {
    col.add(new THREE.CylinderGeometry(0.15, 0.18, 2.35, 10), stoneMat, {
      position: [cx, 0.24 + 1.175, cz],
    });
    col.add(new THREE.BoxGeometry(0.42, 0.14, 0.42), warmStoneMat, {
      position: [cx, 0.24 + 2.4, cz],
    });
  }

  // 3. Architrave + Twin Cat-Ear Pediment crowning the Shrine
  col.add(new THREE.BoxGeometry(3.8, 0.24, 0.72), stoneMat, {
    position: [0, 0.24 + 2.58, -1.42],
  });
  // Left & right triangular cat-ear pediment spires
  for (const side of [-1, 1]) {
    col.add(new THREE.ConeGeometry(0.56, 1.15, 4), stoneMat, {
      position: [side * 1.15, 0.24 + 3.24, -1.42],
      rotation: [0, Math.PI / 4, -side * 0.14],
    });
    col.add(new THREE.ConeGeometry(0.28, 0.68, 4), warmStoneMat, {
      position: [side * 1.15, 0.24 + 3.12, -1.24],
      rotation: [0, Math.PI / 4, -side * 0.14],
    });
  }
  col.build(group, { namePrefix: 'shrine_arch' });

  // 4. Five Rotating Octahedron Rune Sockets around the altar
  const runeMeshes = new Map<RealmId, { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }>();
  const runeGeo = new THREE.OctahedronGeometry(0.17, 0);
  ALL_REALM_IDS.forEach((realmId, idx) => {
    const def = REALM_DEFINITIONS[realmId];
    const angle = ((idx - 2) / 4) * Math.PI * 0.92;
    const mat = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      emissive: def.hex,
      emissiveIntensity: 0.08,
      roughness: 0.35,
      metalness: 0.25,
    });
    const mesh = new THREE.Mesh(runeGeo, mat);
    mesh.name = `shrine_rune_${realmId}`;
    mesh.position.set(Math.sin(angle) * 0.72, 1.04, Math.cos(angle) * 0.72);
    mesh.scale.setScalar(0.75);
    group.add(mesh);
    runeMeshes.set(realmId, { mesh, mat });
  });

  // 5. Sunken Pirate Chest + Gold Hoard + Spinning Royal Cat Crown (y: -1.4 -> 0.26)
  const hoardGroup = new THREE.Group();
  hoardGroup.name = 'shrine_pirate_hoard';
  hoardGroup.position.set(0, SUNKEN_HOARD_HIDDEN_Y, 1.45);
  hoardGroup.visible = false;

  const hoardCol = new GeometryBatchCollector();
  // Pirate Chest base & open lid
  hoardCol.add(new THREE.BoxGeometry(0.95, 0.52, 0.62), chestWoodMat, { position: [0, 0.26, 0] });
  hoardCol.add(new THREE.BoxGeometry(0.98, 0.12, 0.65), goldMat, { position: [0, 0.48, 0] });
  hoardCol.add(new THREE.BoxGeometry(0.95, 0.26, 0.58), chestWoodMat, {
    position: [0, 0.64, -0.32],
    rotation: [-0.85, 0, 0],
  });
  // Overflowing golden coin pile
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    hoardCol.add(new THREE.CylinderGeometry(0.14, 0.16, 0.14, 8), goldMat, {
      position: [Math.cos(a) * 0.22, 0.52 + (i % 3) * 0.05, Math.sin(a) * 0.14],
    });
  }
  hoardCol.build(hoardGroup, { namePrefix: 'pirate_chest' });

  // Spinning Royal Cat Crown hovering above chest
  const crownGroup = new THREE.Group();
  crownGroup.name = 'royal_cat_crown';
  crownGroup.position.set(0, 0.98, 0);
  const crownCol = new GeometryBatchCollector();
  crownCol.add(new THREE.CylinderGeometry(0.24, 0.21, 0.14, 12, 1, true), goldMat, {
    position: [0, 0, 0],
  });
  // Twin cat-ear crown points + center sapphire spire
  for (const side of [-1, 1]) {
    crownCol.add(new THREE.ConeGeometry(0.085, 0.22, 5), goldMat, {
      position: [side * 0.14, 0.14, 0],
      rotation: [0, 0, -side * 0.2],
    });
  }
  crownCol.add(new THREE.OctahedronGeometry(0.075, 0), jewelMat, { position: [0, 0.14, 0.22] });
  crownCol.build(crownGroup, { namePrefix: 'royal_crown' });
  hoardGroup.add(crownGroup);
  group.add(hoardGroup);

  let socketedSet = new Set<RealmId>();
  let targetHoardY = SUNKEN_HOARD_HIDDEN_Y;
  let curHoardY = SUNKEN_HOARD_HIDDEN_Y;

  return {
    group,
    setSocketedRunes(socketed: readonly RealmId[]): void {
      socketedSet = new Set(socketed);
      for (const realmId of ALL_REALM_IDS) {
        const entry = runeMeshes.get(realmId);
        if (!entry) continue;
        const isLit = socketedSet.has(realmId);
        const def = REALM_DEFINITIONS[realmId];
        entry.mat.color.set(isLit ? def.hex : '#94a3b8');
        entry.mat.emissiveIntensity = isLit ? 1.15 : 0.08;
        entry.mesh.scale.setScalar(isLit ? 1.05 : 0.72);
      }
    },
    setCrowned(isCrowned: boolean, immediate = false): void {
      targetHoardY = isCrowned ? SUNKEN_HOARD_CROWNED_Y : SUNKEN_HOARD_HIDDEN_Y;
      if (immediate) {
        curHoardY = targetHoardY;
        hoardGroup.position.y = curHoardY;
        hoardGroup.visible = isCrowned;
      } else if (isCrowned) {
        hoardGroup.visible = true;
      }
    },
    update(dt: number, elapsedTime: number): void {
      let idx = 0;
      for (const realmId of ALL_REALM_IDS) {
        const entry = runeMeshes.get(realmId);
        if (!entry) continue;
        const isLit = socketedSet.has(realmId);
        entry.mesh.rotation.y = elapsedTime * (isLit ? 1.6 : 0.45) + idx * 0.8;
        entry.mesh.position.y = 1.04 + Math.sin(elapsedTime * 2.2 + idx) * (isLit ? 0.08 : 0.02);
        idx++;
      }

      if (Math.abs(curHoardY - targetHoardY) > 0.005) {
        const dir = Math.sign(targetHoardY - curHoardY);
        curHoardY += dir * HOARD_RISE_SPEED * dt;
        if ((dir > 0 && curHoardY >= targetHoardY) || (dir < 0 && curHoardY <= targetHoardY)) {
          curHoardY = targetHoardY;
        }
        hoardGroup.position.y = curHoardY;
        hoardGroup.visible = curHoardY > SUNKEN_HOARD_HIDDEN_Y + 0.02;
      }

      if (hoardGroup.visible) {
        crownGroup.rotation.y = elapsedTime * 1.4;
        crownGroup.position.y = 0.98 + Math.sin(elapsedTime * 2.6) * 0.07;
      }
    },
  };
}

const KITTEN_COAT_HEX: readonly string[] = ['#f6c27a', '#fb923c', '#fde68a', '#fed7aa', '#fca5a5'];

/**
 * Spawns all 5 world-roaming Escaped Kittens at their canonical Section 3.4 coordinates.
 * Each kitten is tightly batched into 2 draw calls (fur + dark/pink details) with playful bobbing.
 */
export function buildEscapedWorldKittens(): WorldKittensHandle {
  const group = new THREE.Group();
  group.name = 'world_escaped_kittens';

  const eyeMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.16 });
  const kittenEntries: Array<{ id: KittenId; root: THREE.Group; baseY: number; phase: number }> =
    [];

  ALL_KITTEN_IDS.forEach((id, idx) => {
    const def = KITTEN_DEFINITIONS[id];
    const root = new THREE.Group();
    root.name = `world_${id}`;
    root.position.set(def.position[0], def.position[1], def.position[2]);

    const furMat = new THREE.MeshStandardMaterial({
      color: KITTEN_COAT_HEX[idx % KITTEN_COAT_HEX.length],
      roughness: 0.78,
    });
    const col = new GeometryBatchCollector();
    col.add(new THREE.SphereGeometry(0.14, 10, 8), furMat, {
      position: [0, 0.12, 0],
      scale: [0.92, 0.85, 1.25],
    });
    col.add(new THREE.SphereGeometry(0.12, 10, 8), furMat, {
      position: [0, 0.21, 0.13],
      scale: [1.05, 0.95, 0.95],
    });
    for (const side of [-1, 1]) {
      col.add(new THREE.ConeGeometry(0.045, 0.095, 5), furMat, {
        position: [side * 0.072, 0.31, 0.12],
        rotation: [0, 0, -side * 0.25],
      });
      col.add(new THREE.SphereGeometry(0.022, 6, 6), eyeMat, {
        position: [side * 0.05, 0.23, 0.23],
      });
    }
    col.add(new THREE.CylinderGeometry(0.022, 0.028, 0.2, 6), furMat, {
      position: [0, 0.22, -0.17],
      rotation: [-0.45, 0, 0],
    });
    col.build(root, { namePrefix: id });

    group.add(root);
    kittenEntries.push({ id, root, baseY: def.position[1], phase: idx * 1.3 });
  });

  return {
    group,
    setFoundKittens(found: readonly KittenId[]): void {
      const foundSet = new Set(found);
      for (const entry of kittenEntries) {
        entry.root.visible = !foundSet.has(entry.id);
      }
    },
    update(elapsedTime: number): void {
      for (const entry of kittenEntries) {
        if (!entry.root.visible) continue;
        const hop = Math.abs(Math.sin(elapsedTime * 2.8 + entry.phase)) * 0.065;
        entry.root.position.y = entry.baseY + hop;
        entry.root.rotation.y = Math.sin(elapsedTime * 1.1 + entry.phase) * 0.55;
      }
    },
  };
}
