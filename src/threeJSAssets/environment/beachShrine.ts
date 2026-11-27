import * as THREE from 'three';
import {
  buildKittenSouvenirGroup,
  type KittenRigController,
} from '../characters/kitten/kittenSouvenirBuilder';
import { GeometryBatchCollector } from '../shared/geometryBatcher';
import { buildStarfishMesh } from './beachSceneryMeshes';
import {
  ALL_KITTENS,
  ALL_REALMS,
  REALM_METADATA,
  type KittenId,
  type RealmId,
  type WorldProgressState,
} from '../../game/worldProgress';
import { type IslandInteractable } from './islandLandmarks';

interface KittenInstance {
  id: KittenId;
  group: THREE.Group;
  rig: KittenRigController;
  hidePos: THREE.Vector3;
  found: boolean;
  mountSlot: number;
}

export interface BeachShrineHandle {
  kittenInteractables: IslandInteractable[];
  getCarriedKittenCount: () => number;
  syncProgress: (progress: WorldProgressState) => void;
  update: (dt: number, totalTime: number, showPiggyback?: boolean) => void;
}

const KITTEN_SPOTS: Record<KittenId, [number, number]> = {
  kitten_dunes: [-5.5, 11.5],
  kitten_castle: [14.2, 6.8],
  kitten_pier: [-15.8, 4.4],
  kitten_surf: [-9.2, 2.2],
  kitten_tidepool: [19.8, 5.8],
};

// Camera-relative shoulder & back piggyback perches so Taboon visibly carries rescued kittens
// along her shoulders/back like a mama cat without obstructing center vision.
const PIGGYBACK_SLOTS: ReadonlyArray<{ pos: [number, number, number]; rotY: number }> = [
  { pos: [-0.32, -0.17, -0.38], rotY: Math.PI + 0.78 },
  { pos: [0.32, -0.17, -0.38], rotY: Math.PI - 0.78 },
  { pos: [-0.38, -0.08, -0.43], rotY: Math.PI + 0.65 },
  { pos: [0.38, -0.08, -0.43], rotY: Math.PI - 0.65 },
  { pos: [-0.31, 0.01, -0.47], rotY: Math.PI + 0.55 },
];

function applyPiggybackClingPose(rig: KittenRigController, totalTime: number, idx: number): void {
  const sway = Math.sin(totalTime * 2.5 + idx * 1.4);
  rig.kittenGroup.position.set(0, 0, 0);
  rig.kittenGroup.rotation.set(0, 0, 0);
  rig.torsoGroup.position.set(0, sway * 0.006, 0);
  rig.torsoGroup.rotation.set(0.28, 0, sway * 0.04);
  rig.headGroup.position.set(0, 0.195, 0.075);
  rig.headGroup.rotation.set(-0.18, Math.sin(totalTime * 1.7 + idx) * 0.12, sway * 0.05);

  // Front paws stretch forward clinging snugly onto Mama Taboon's shoulder fur
  rig.frontLeftLeg.rotation.set(-1.18, 0, 0.16);
  rig.frontRightLeg.rotation.set(-1.18, 0, -0.16);
  rig.backLeftLeg.rotation.set(-0.82, 0.22, 0.18);
  rig.backRightLeg.rotation.set(-0.82, -0.22, -0.18);
  rig.tailGroup.rotation.set(-0.25, Math.sin(totalTime * 3.4 + idx) * 0.28, 0);
}

function buildSculptedTempleShrine(shrineAnchor: THREE.Group): void {
  const batch = new GeometryBatchCollector();
  const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xd6b588, roughness: 0.86 });
  const carvedTrimMat = new THREE.MeshStandardMaterial({ color: 0xb58d5c, roughness: 0.82 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xd97757, roughness: 0.78 });
  const coralAccentMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.68 });
  const goldInlayMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.35,
    metalness: 0.4,
  });

  // 3-Tiered Weathered Sandstone Terrace Steps
  batch.add(new THREE.BoxGeometry(4.4, 0.12, 3.3), sandstoneMat, 'ShrineStone', {
    position: [0, 0.06, 0.2],
  });
  batch.add(new THREE.BoxGeometry(3.6, 0.12, 2.5), carvedTrimMat, 'ShrineTrim', {
    position: [0, 0.18, 0.15],
  });
  batch.add(new THREE.BoxGeometry(2.85, 0.08, 1.75), sandstoneMat, 'ShrineStone', {
    position: [0, 0.28, 0.0],
  });

  // 4 Fluted Sandstone Columns
  const colSpecs: Array<[number, number, number]> = [
    [-1.45, 1.95, 0.2],
    [1.45, 1.95, 0.2],
    [-0.95, 2.52, -0.05],
    [0.95, 2.52, -0.05],
  ];
  for (const [cx, height, cz] of colSpecs) {
    batch.add(new THREE.BoxGeometry(0.56, 0.18, 0.56), carvedTrimMat, 'ShrineTrim', {
      position: [cx, 0.33, cz],
    });
    batch.add(new THREE.CylinderGeometry(0.2, 0.24, height, 10), sandstoneMat, 'ShrineStone', {
      position: [cx, 0.38 + height / 2, cz],
    });
    batch.add(new THREE.BoxGeometry(0.54, 0.16, 0.54), carvedTrimMat, 'ShrineTrim', {
      position: [cx, 0.42 + height, cz],
    });
  }

  // Stepped Temple Architrave & Sculpted Twin Cat-Ear Pediment
  batch.add(new THREE.BoxGeometry(3.55, 0.28, 0.72), sandstoneMat, 'ShrineStone', {
    position: [0, 2.98, -0.02],
  });
  batch.add(new THREE.BoxGeometry(2.9, 0.22, 0.58), carvedTrimMat, 'ShrineTrim', {
    position: [0, 3.22, -0.02],
  });
  for (const side of [-1, 1]) {
    batch.add(new THREE.ConeGeometry(0.42, 0.85, 4), sandstoneMat, 'ShrineStone', {
      position: [side * 0.92, 3.68, -0.02],
      rotation: [0, Math.PI / 4, side * -0.1],
    });
    batch.add(new THREE.ConeGeometry(0.22, 0.52, 4), terracottaMat, 'ShrineTerracotta', {
      position: [side * 0.91, 3.62, 0.14],
      rotation: [0, Math.PI / 4, side * -0.1],
    });
  }
  batch.add(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14), goldInlayMat, 'ShrineGold', {
    position: [0, 3.12, 0.32],
    rotation: [Math.PI / 2, 0, 0],
  });

  // Ornate Stepped Sandstone & Coral Rune Altar
  batch.add(new THREE.CylinderGeometry(0.76, 0.92, 0.18, 8), carvedTrimMat, 'ShrineTrim', {
    position: [0, 0.33, 0.85],
  });
  batch.add(new THREE.CylinderGeometry(0.46, 0.62, 0.42, 8), sandstoneMat, 'ShrineStone', {
    position: [0, 0.58, 0.85],
  });
  batch.add(new THREE.CylinderGeometry(0.84, 0.64, 0.18, 12), sandstoneMat, 'ShrineStone', {
    position: [0, 0.84, 0.85],
  });
  batch.add(new THREE.TorusGeometry(0.78, 0.036, 8, 24), goldInlayMat, 'ShrineGold', {
    position: [0, 0.92, 0.85],
    rotation: [Math.PI / 2, 0, 0],
  });

  for (const side of [-1, 1]) {
    batch.add(new THREE.CylinderGeometry(0.035, 0.06, 0.36, 7), coralAccentMat, 'ShrineCoral', {
      position: [side * 0.88, 0.42, 0.92],
      rotation: [0.12, 0, side * -0.35],
    });
    batch.add(new THREE.CylinderGeometry(0.025, 0.04, 0.24, 7), coralAccentMat, 'ShrineCoral', {
      position: [side * 1.02, 0.46, 0.82],
      rotation: [-0.15, 0, side * -0.58],
    });
  }

  batch.flushInto(shrineAnchor);

  const altarStar = buildStarfishMesh(0xf472b6);
  altarStar.scale.setScalar(1.45);
  altarStar.rotation.x = Math.PI / 2;
  altarStar.position.set(0, 0.6, 1.44);
  shrineAnchor.add(altarStar);
}

/**
 * Builds the sculpted Sandstone & Coral Cat-Kingdom Shrine with 5 Shell Rune sockets,
 * Sunken Pirate Treasure Hoard, and 5 hidden escaped kittens that cling piggyback
 * onto Taboon's back/shoulders once rescued!
 */
export function buildBeachShrineAndKittens(
  scene: THREE.Scene,
  shrineAnchor: THREE.Group,
  camera?: THREE.PerspectiveCamera
): BeachShrineHandle {
  buildSculptedTempleShrine(shrineAnchor);

  const basinMat = new THREE.MeshStandardMaterial({ color: 0x9c7648, roughness: 0.8 });
  const runeMeshes: Record<RealmId, THREE.Mesh> = {} as Record<RealmId, THREE.Mesh>;
  ALL_REALMS.forEach((realm, idx) => {
    const angle = ((idx - 2) / 4) * Math.PI * 0.88;
    const rx = Math.sin(angle) * 0.56;
    const rz = 0.85 + Math.cos(angle) * 0.44;
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.07, 8), basinMat);
    basin.position.set(rx, 0.96, rz);
    shrineAnchor.add(basin);

    const mat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: new THREE.Color(REALM_METADATA[realm].colorHex),
      emissiveIntensity: 0.14,
      roughness: 0.25,
      metalness: 0.2,
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), mat);
    gem.position.set(rx, 1.15, rz);
    shrineAnchor.add(gem);
    runeMeshes[realm] = gem;
  });

  // Sunken Pirate Hoard Chest + Royal Cat Crown (rises on 5/5 Coronation)
  const hoardGroup = new THREE.Group();
  hoardGroup.position.set(0, -1.4, -1.4);
  hoardGroup.visible = false;

  const chestWood = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.35,
    metalness: 0.7,
    roughness: 0.25,
  });
  const chestBody = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.72), chestWood);
  chestBody.position.y = 0.32;
  const goldPile = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), goldMat);
  goldPile.scale.set(1.1, 0.5, 0.8);
  goldPile.position.y = 0.62;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.22, 8, 1, true), goldMat);
  crown.position.y = 0.98;
  hoardGroup.add(chestBody, goldPile, crown);
  shrineAnchor.add(hoardGroup);

  // Piggyback anchor attached to Taboon's First-Person camera/shoulders
  const piggybackAnchor = new THREE.Group();
  piggybackAnchor.name = 'TaboonPiggybackKittens';
  piggybackAnchor.visible = false;
  if (camera) {
    camera.add(piggybackAnchor);
  } else {
    scene.add(piggybackAnchor);
  }

  // 5 Hidden Escaped Kittens (pure 4-legged kittens without souvenir bowl saucers)
  const kittens: KittenInstance[] = [];
  const kittenInteractables: IslandInteractable[] = [];
  let carriedCount = 0;

  ALL_KITTENS.forEach((id) => {
    const [hx, hz] = KITTEN_SPOTS[id];
    const hidePos = new THREE.Vector3(hx, 0.04, hz);
    const group = new THREE.Group();
    const rig = buildKittenSouvenirGroup(group);
    rig.shellGroup.visible = false;
    rig.setPose('stand', 1, true);
    group.position.copy(hidePos);
    group.scale.setScalar(1.3);
    scene.add(group);

    kittens.push({
      id,
      group,
      rig,
      hidePos,
      found: false,
      mountSlot: -1,
    });

    kittenInteractables.push({
      id,
      kind: 'kitten',
      label: '[E] Carry Escaped Kitten',
      position: hidePos.clone(),
      radius: 1.65,
    });
  });

  let hoardTargetY = -1.4;

  const syncProgress = (progress: WorldProgressState) => {
    for (const realm of ALL_REALMS) {
      const socketed = progress.runesSocketed.includes(realm);
      const mat = runeMeshes[realm].material as THREE.MeshStandardMaterial;
      mat.color.set(socketed ? REALM_METADATA[realm].colorHex : '#475569');
      mat.emissiveIntensity = socketed ? 1.15 : 0.14;
    }

    let nextSlot = 0;
    for (const k of kittens) {
      const isFound = progress.kittensFound.includes(k.id);
      if (isFound) {
        k.found = true;
        k.mountSlot = nextSlot;
        nextSlot++;
        if (k.group.parent !== piggybackAnchor) {
          piggybackAnchor.add(k.group);
        }
        const slot = PIGGYBACK_SLOTS[Math.min(k.mountSlot, PIGGYBACK_SLOTS.length - 1)];
        k.group.scale.setScalar(0.37);
        k.group.position.set(...slot.pos);
        k.group.rotation.set(0, slot.rotY, 0);
      } else {
        k.found = false;
        k.mountSlot = -1;
        if (k.group.parent !== scene) {
          scene.add(k.group);
        }
        k.group.scale.setScalar(1.3);
        k.group.position.copy(k.hidePos);
        k.group.rotation.set(0, 0, 0);
        k.rig.setPose('stand', 1, true);
      }

      const inter = kittenInteractables.find((i) => i.id === k.id);
      if (inter) {
        inter.radius = k.found ? 0 : 1.65;
      }
    }
    carriedCount = nextSlot;

    if (progress.isKingOfTheBeach) {
      hoardGroup.visible = true;
      hoardTargetY = 0.26;
    } else {
      hoardGroup.visible = false;
      hoardTargetY = -1.4;
      hoardGroup.position.y = -1.4;
    }
  };

  const update = (dt: number, totalTime: number, showPiggyback = false) => {
    piggybackAnchor.visible = showPiggyback && carriedCount > 0;

    for (let i = 0; i < kittens.length; i++) {
      const k = kittens[i];
      if (k.found) {
        if (piggybackAnchor.visible) {
          applyPiggybackClingPose(k.rig, totalTime, i);
        }
      } else {
        k.group.position.y = 0.04 + Math.abs(Math.sin(totalTime * 2.6 + i)) * 0.05;
        k.rig.headGroup.rotation.y = Math.sin(totalTime * 1.6 + i) * 0.28;
        k.rig.tailGroup.rotation.z = Math.sin(totalTime * 3.8 + i) * 0.25;
      }
    }

    ALL_REALMS.forEach((realm, idx) => {
      runeMeshes[realm].rotation.y = totalTime * 1.1 + idx * 0.6;
      runeMeshes[realm].position.y = 1.15 + Math.sin(totalTime * 2.2 + idx) * 0.04;
    });

    if (hoardGroup.visible && hoardGroup.position.y < hoardTargetY) {
      hoardGroup.position.y = Math.min(hoardTargetY, hoardGroup.position.y + dt * 0.9);
      crown.rotation.y = totalTime * 1.4;
    }
  };

  return {
    kittenInteractables,
    getCarriedKittenCount: () => carriedCount,
    syncProgress,
    update,
  };
}
