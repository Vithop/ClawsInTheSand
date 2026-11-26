import * as THREE from 'three';
import { buildKittenSouvenirGroup } from '../characters/kitten/kittenSouvenirBuilder';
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
  kitten_castle: [13.2, 5.4],
  kitten_pier: [-15.2, 4.2],
  kitten_surf: [-9.2, 2.2],
  kitten_tidepool: [19.0, 4.4],
};

/**
 * Builds the 5 hidden escaped kittens, the Cat-Ear Stone Shrine with 5 Rune sockets,
 * and the Sunken Pirate Treasure Hoard + Royal Cat Crown that rise upon 5/5 coronation.
 */
export function buildBeachShrineAndKittens(
  scene: THREE.Scene,
  shrineAnchor: THREE.Group
): BeachShrineHandle {
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88 });
  const coralMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.72 });

  // Ancient Cat-Ear Stone Arch
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 2.3, 10), stoneMat);
    pillar.position.set(side * 1.15, 1.15, 0);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.65, 4), stoneMat);
    ear.position.set(side * 0.95, 2.65, 0);
    ear.rotation.y = Math.PI / 4;
    shrineAnchor.add(pillar, ear);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.42, 0.55), stoneMat);
  lintel.position.set(0, 2.35, 0);
  shrineAnchor.add(lintel);

  // 5-Socket Coral Pedestal
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.92, 0.75, 16), coralMat);
  pedestal.position.set(0, 0.37, 0.85);
  shrineAnchor.add(pedestal);

  const runeMeshes: Record<RealmId, THREE.Mesh> = {} as Record<RealmId, THREE.Mesh>;
  ALL_REALMS.forEach((realm, idx) => {
    const angle = ((idx - 2) / 4) * Math.PI * 0.85;
    const mat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: new THREE.Color(REALM_METADATA[realm].colorHex),
      emissiveIntensity: 0.08,
      roughness: 0.3,
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), mat);
    gem.position.set(Math.sin(angle) * 0.52, 0.88, 0.85 + Math.cos(angle) * 0.42);
    shrineAnchor.add(gem);
    runeMeshes[realm] = gem;
  });

  // Sunken Pirate Hoard Chest + Royal Cat Crown (rises on 5/5 Coronation)
  const hoardGroup = new THREE.Group();
  hoardGroup.position.set(0, -1.4, -1.6);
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
      shrineWorldPos.x + Math.sin(angle) * 2.1,
      0.06,
      shrineWorldPos.z + 1.8 + Math.cos(angle) * 0.7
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
      mat.color.set(socketed ? REALM_METADATA[realm].colorHex : '#334155');
      mat.emissiveIntensity = socketed ? 1.15 : 0.08;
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
      hoardTargetY = 0.05;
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

    for (const realm of ALL_REALMS) {
      runeMeshes[realm].rotation.y = totalTime * 1.1;
    }

    if (hoardGroup.visible && hoardGroup.position.y < hoardTargetY) {
      hoardGroup.position.y = Math.min(hoardTargetY, hoardGroup.position.y + dt * 0.9);
      crown.rotation.y = totalTime * 1.4;
    }
  };

  return { kittenInteractables, syncProgress, update };
}
