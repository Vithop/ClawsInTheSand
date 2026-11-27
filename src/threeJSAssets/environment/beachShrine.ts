import * as THREE from 'three';
import { buildKittenSouvenirGroup } from '../characters/kitten/kittenSouvenirBuilder';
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
  hidePos: THREE.Vector3;
  shrinePos: THREE.Vector3;
  found: boolean;
  hopProgress: number;
}

export interface BeachShrineHandle {
  kittenInteractables: IslandInteractable[];
  syncProgress: (progress: WorldProgressState) => void;
  update: (dt: number, totalTime: number) => void;
}

const KITTEN_SPOTS: Record<KittenId, [number, number]> = {
  kitten_dunes: [-5.5, 11.5],
  kitten_castle: [14.2, 6.8],
  kitten_pier: [-15.8, 4.4],
  kitten_surf: [-9.2, 2.2],
  kitten_tidepool: [19.8, 5.8],
};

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

  // 4 Fluted Sandstone Columns (outer sentinels + tall inner sanctum columns)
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
  // Golden Sun-Shell Medallion centered in the pediment
  batch.add(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14), goldInlayMat, 'ShrineGold', {
    position: [0, 3.12, 0.32],
    rotation: [Math.PI / 2, 0, 0],
  });

  // Ornate Stepped Sandstone & Coral Rune Altar (replaces flat pink cylinder)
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

  // Delicate coral branch clusters flanking the altar foot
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
 * Builds the 5 hidden escaped kittens, the sculpted Sandstone & Coral Cat-Kingdom Shrine
 * with 5 Shell Rune sockets, and the Sunken Pirate Treasure Hoard + Royal Cat Crown.
 */
export function buildBeachShrineAndKittens(
  scene: THREE.Scene,
  shrineAnchor: THREE.Group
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

  // 5 Hidden Escaped Kittens
  const kittens: KittenInstance[] = [];
  const kittenInteractables: IslandInteractable[] = [];
  const shrineWorldPos = shrineAnchor.position;

  ALL_KITTENS.forEach((id, idx) => {
    const [hx, hz] = KITTEN_SPOTS[id];
    const hidePos = new THREE.Vector3(hx, 0.06, hz);
    const angle = ((idx - 2) / 4) * Math.PI * 0.75;
    const shrinePos = new THREE.Vector3(
      shrineWorldPos.x + Math.sin(angle) * 2.25,
      0.06,
      shrineWorldPos.z + 2.35 + Math.cos(angle) * 0.55
    );
    const group = new THREE.Group();
    const rig = buildKittenSouvenirGroup(group);
    rig.setPose('stand');
    group.position.copy(hidePos);
    group.scale.setScalar(1.35);
    scene.add(group);

    kittens.push({
      id,
      group,
      hidePos,
      shrinePos,
      found: false,
      hopProgress: 0,
    });

    kittenInteractables.push({
      id,
      kind: 'kitten',
      label: '[E] Pet Escaped Kitten',
      position: hidePos.clone(),
      radius: 2.6,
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

    for (const k of kittens) {
      const isFound = progress.kittensFound.includes(k.id);
      if (isFound && !k.found) {
        k.found = true;
      } else if (!isFound && k.found) {
        k.found = false;
        k.hopProgress = 0;
        k.group.position.copy(k.hidePos);
      }
      const inter = kittenInteractables.find((i) => i.id === k.id);
      if (inter) {
        inter.radius = k.found ? 0 : 2.6;
      }
    }

    if (progress.isKingOfTheBeach) {
      hoardGroup.visible = true;
      hoardTargetY = 0.26;
    } else {
      hoardGroup.visible = false;
      hoardTargetY = -1.4;
      hoardGroup.position.y = -1.4;
    }
  };

  const update = (dt: number, totalTime: number) => {
    for (let i = 0; i < kittens.length; i++) {
      const k = kittens[i];
      if (k.found && k.hopProgress < 1) {
        k.hopProgress = Math.min(1, k.hopProgress + dt * 0.45);
        k.group.position.lerpVectors(k.hidePos, k.shrinePos, k.hopProgress);
        k.group.position.y = 0.06 + Math.abs(Math.sin(k.hopProgress * Math.PI * 5)) * 0.35;
      } else {
        k.group.position.y = 0.06 + Math.abs(Math.sin(totalTime * 2.6 + i)) * 0.06;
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

  return { kittenInteractables, syncProgress, update };
}
