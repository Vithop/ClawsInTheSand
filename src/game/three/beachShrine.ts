import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import {
  HIDDEN_KITTEN_LOCATIONS,
  KITTEN_IDS,
  REALM_IDS,
  REALM_METADATA,
  type KittenId,
  type RealmId,
  type WorldProgressState,
} from '../worldProgress';
import { type ObstacleCollider } from './firstPersonCatController';
import { buildKittenSouvenirGroup, type KittenRigController } from './kittenSouvenirBuilder';

export const SHRINE_POSITION = new THREE.Vector3(17.0, 0, -0.5);
export const KITTEN_PET_RADIUS = 1.85;
export const SHRINE_INTERACT_RADIUS = 2.9;

interface KittenActor {
  id: KittenId;
  group: THREE.Group;
  rig: KittenRigController;
  found: boolean;
  hopProgress: number;
  startPos: THREE.Vector3;
  gatherPos: THREE.Vector3;
}

export interface BeachShrineHandle {
  root: THREE.Group;
  shrineGroup: THREE.Group;
  colliders: ObstacleCollider[];
  syncWorldProgress: (state: WorldProgressState) => void;
  triggerCoronationSequence: () => void;
  getNearestUnfoundKitten: (pos: THREE.Vector3) => { id: KittenId; dist: number; name: string } | null;
  getDistanceToShrine: (pos: THREE.Vector3) => number;
  getCoronationCameraPose: () => { pos: THREE.Vector3; lookAt: THREE.Vector3 };
  update: (dt: number, totalTime: number) => void;
}

function buildCatEarStoneArch(): THREE.Group {
  const arch = new THREE.Group();
  arch.name = 'CatEarStoneArch';
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.9 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.6,
    roughness: 0.3,
  });

  [-1.25, 1.25].forEach((px, idx) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.55, 0.55), stoneMat);
    pillar.position.set(px, 1.25, 0);
    arch.add(pillar);

    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.92, 4), stoneMat);
    ear.position.set(px * 0.92, 3.02, 0);
    ear.rotation.y = Math.PI / 4;
    ear.rotation.z = idx === 0 ? 0.14 : -0.14;
    arch.add(ear);

    const sigil = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.58), glowMat);
    sigil.position.set(px, 1.35, 0);
    arch.add(sigil);
  });

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.48, 0.62), stoneMat);
  lintel.position.set(0, 2.55, 0);
  arch.add(lintel);

  const moss = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.66), mossMat);
  moss.position.set(-0.4, 2.82, 0);
  arch.add(moss);

  return arch;
}

function buildHoardChestAndCrown(): {
  chestGroup: THREE.Group;
  lidPivot: THREE.Group;
  crownGroup: THREE.Group;
} {
  const chestGroup = new THREE.Group();
  chestGroup.name = 'SunkenPirateHoardChest';

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.72 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.35,
    metalness: 0.75,
    roughness: 0.2,
  });
  const gemMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.75,
    roughness: 0.15,
  });

  const baseBox = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.64, 0.76), woodMat);
  baseBox.position.y = 0.32;
  chestGroup.add(baseBox);

  [-0.42, 0.42].forEach((bx) => {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.68, 0.8), goldMat);
    band.position.set(bx, 0.34, 0);
    chestGroup.add(band);
  });

  // Gold doubloons & gems inside open chest
  for (let i = 0; i < 14; i++) {
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 10), goldMat);
    coin.position.set(-0.36 + (i % 5) * 0.18, 0.62 + (i % 3) * 0.04, -0.18 + Math.floor(i / 5) * 0.18);
    coin.rotation.set(0.2 * i, i, 0.3);
    chestGroup.add(coin);
  }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), gemMat);
  gem.position.set(0, 0.72, 0.04);
  chestGroup.add(gem);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.64, -0.38);
  const lidMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.18, 12, 1, false, 0, Math.PI), woodMat);
  lidMesh.rotation.z = Math.PI / 2;
  lidMesh.position.set(0, 0, 0.38);
  lidPivot.add(lidMesh);
  chestGroup.add(lidPivot);

  // Royal Golden Cat-Eared Crown
  const crownGroup = new THREE.Group();
  crownGroup.name = 'RoyalGoldenCatCrown';
  const bandRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 10, 24), goldMat);
  bandRing.rotation.x = Math.PI / 2;
  crownGroup.add(bandRing);

  [-0.17, 0.17].forEach((cx) => {
    const catEar = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 4), goldMat);
    catEar.position.set(cx, 0.14, 0);
    catEar.rotation.y = Math.PI / 4;
    crownGroup.add(catEar);
  });
  const centerJewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), gemMat);
  centerJewel.position.set(0, 0.08, 0.24);
  crownGroup.add(centerJewel);
  crownGroup.position.set(0, 1.18, 0);
  chestGroup.add(crownGroup);

  return { chestGroup, lidPivot, crownGroup };
}

export function createBeachShrine(
  scene: THREE.Scene,
  isSoftwareGl: boolean,
  onEmitParticles: (pos: THREE.Vector3, count?: number) => void
): BeachShrineHandle {
  const root = new THREE.Group();
  root.name = 'EasternHeadlandShrineAndKittens';
  scene.add(root);

  const shrineGroup = new THREE.Group();
  shrineGroup.position.copy(SHRINE_POSITION);
  shrineGroup.rotation.y = -0.35;
  root.add(shrineGroup);

  const arch = buildCatEarStoneArch();
  shrineGroup.add(arch);

  // 5-Socket Coral Pedestal
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.35, 0.38, 16),
    new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.7 })
  );
  pedestal.position.set(0, 0.19, 0.85);
  shrineGroup.add(pedestal);

  const socketRunes = {} as Record<RealmId, THREE.Mesh>;
  REALM_IDS.forEach((realmId, idx) => {
    const meta = REALM_METADATA[realmId];
    const angle = -0.9 + idx * 0.45;
    const sx = Math.sin(angle) * 0.72;
    const sz = 0.85 + Math.cos(angle) * 0.34;

    const bowl = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.028, 8, 14),
      new THREE.MeshStandardMaterial({ color: 0xfecdd3, roughness: 0.5 })
    );
    bowl.rotation.x = Math.PI / 2;
    bowl.position.set(sx, 0.39, sz);
    shrineGroup.add(bowl);

    const runeOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.105, 0),
      new THREE.MeshStandardMaterial({
        color: meta.runeColorHex,
        emissive: meta.runeColorHex,
        emissiveIntensity: 0.08,
        roughness: 0.2,
      })
    );
    runeOrb.position.set(sx, 0.5, sz);
    runeOrb.visible = false;
    shrineGroup.add(runeOrb);
    socketRunes[realmId] = runeOrb;
  });

  // Sunken Pirate Hoard Chest & Crown in shallow surf behind/left of Shrine
  const { chestGroup, lidPivot, crownGroup } = buildHoardChestAndCrown();
  chestGroup.position.set(SHRINE_POSITION.x - 1.9, -1.65, -2.55);
  chestGroup.rotation.y = 0.3;
  chestGroup.visible = false;
  root.add(chestGroup);

  // 5 Hidden Escaped Kittens
  const kittens: KittenActor[] = KITTEN_IDS.map((id, idx) => {
    const meta = HIDDEN_KITTEN_LOCATIONS[id];
    const kGroup = new THREE.Group();
    kGroup.name = `HiddenKitten_${id}`;
    const rig = buildKittenSouvenirGroup(kGroup);
    kGroup.position.set(...meta.position);
    root.add(kGroup);

    const gatherAngle = -1.2 + idx * 0.6;
    const gatherPos = new THREE.Vector3(
      SHRINE_POSITION.x + Math.sin(gatherAngle) * 2.15,
      0.04,
      SHRINE_POSITION.z + 1.45 + Math.cos(gatherAngle) * 0.75
    );

    return {
      id,
      group: kGroup,
      rig,
      found: false,
      hopProgress: 0,
      startPos: new THREE.Vector3(...meta.position),
      gatherPos,
    };
  });

  if (!isSoftwareGl) {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
      }
    });
  }

  let coronationActive = false;
  let coronationTimer = 0;
  let chestRevealed = false;

  const syncWorldProgress = (state: WorldProgressState) => {
    for (const id of REALM_IDS) {
      socketRunes[id].visible = state.runesPlaced[id];
      const mat = socketRunes[id].material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = state.runesPlaced[id] ? 0.95 : 0.1;
    }

    for (const k of kittens) {
      const wasFound = k.found;
      const isFound = state.kittensFound[k.id];
      k.found = isFound;
      if (isFound && !wasFound) {
        k.hopProgress = 0;
        k.startPos.copy(k.group.position);
      } else if (!isFound) {
        k.hopProgress = 0;
        k.group.position.set(...HIDDEN_KITTEN_LOCATIONS[k.id].position);
      }
    }

    if (state.isKingOfTheBeach && !coronationActive) {
      chestRevealed = true;
      chestGroup.visible = true;
      chestGroup.position.y = 0.08;
      lidPivot.rotation.x = -1.15;
    } else if (!state.isKingOfTheBeach) {
      coronationActive = false;
      chestRevealed = false;
      chestGroup.visible = false;
      chestGroup.position.y = -1.65;
      lidPivot.rotation.x = 0;
    }
  };

  const triggerCoronationSequence = () => {
    coronationActive = true;
    coronationTimer = 0;
    chestRevealed = true;
    chestGroup.visible = true;
    chestGroup.position.y = -1.65;
    lidPivot.rotation.x = 0;
    soundManager.playCoronationFanfare();
    onEmitParticles(new THREE.Vector3(SHRINE_POSITION.x, 0.7, SHRINE_POSITION.z + 0.8), 18);
  };

  const getNearestUnfoundKitten = (pos: THREE.Vector3) => {
    let best: { id: KittenId; dist: number; name: string } | null = null;
    for (const k of kittens) {
      if (k.found) continue;
      const d = Math.hypot(pos.x - k.group.position.x, pos.z - k.group.position.z);
      if (d <= KITTEN_PET_RADIUS && (!best || d < best.dist)) {
        best = { id: k.id, dist: d, name: HIDDEN_KITTEN_LOCATIONS[k.id].name };
      }
    }
    return best;
  };

  const getDistanceToShrine = (pos: THREE.Vector3) =>
    Math.hypot(pos.x - SHRINE_POSITION.x, pos.z - (SHRINE_POSITION.z + 0.6));

  const getCoronationCameraPose = () => ({
    pos: new THREE.Vector3(SHRINE_POSITION.x - 0.8, 2.25, 3.85),
    lookAt: new THREE.Vector3(SHRINE_POSITION.x - 0.6, 0.85, -1.25),
  });

  const update = (dt: number, totalTime: number) => {
    // Animate socketed runes
    REALM_IDS.forEach((id, idx) => {
      const mesh = socketRunes[id];
      if (!mesh.visible) return;
      mesh.rotation.y = totalTime * 1.8 + idx;
      mesh.position.y = 0.54 + Math.sin(totalTime * 3 + idx) * 0.04;
    });

    // Animate hidden / hopping / gathered kittens
    for (const k of kittens) {
      if (!k.found) {
        k.rig.setPose('shell', totalTime);
      } else if (k.hopProgress < 1) {
        k.hopProgress = Math.min(1, k.hopProgress + dt * 0.42);
        const ease = k.hopProgress * k.hopProgress * (3 - 2 * k.hopProgress);
        k.group.position.lerpVectors(k.startPos, k.gatherPos, ease);
        k.group.position.y += Math.sin(k.hopProgress * Math.PI * 5) * 0.14;
        k.group.lookAt(k.gatherPos.x, k.group.position.y, k.gatherPos.z);
        k.rig.setPose('run', totalTime, true);
      } else {
        k.group.position.copy(k.gatherPos);
        k.group.lookAt(SHRINE_POSITION.x, 0.04, SHRINE_POSITION.z);
        k.rig.setPose('shell', totalTime);
      }
    }

    // Animate chest emergence & royal crown glow
    if (coronationActive) {
      coronationTimer += dt;
      const riseP = Math.min(1, coronationTimer / 1.9);
      const easeRise = 1 - Math.pow(1 - riseP, 3);
      chestGroup.position.y = THREE.MathUtils.lerp(-1.65, 0.08, easeRise);
      if (coronationTimer > 1.5) {
        const lidP = Math.min(1, (coronationTimer - 1.5) / 0.85);
        lidPivot.rotation.x = THREE.MathUtils.lerp(0, -1.15, lidP);
      }
      if (coronationTimer >= 3.4) {
        coronationActive = false;
      }
    }
    if (chestRevealed) {
      crownGroup.position.y = 1.2 + Math.sin(totalTime * 2.6) * 0.08;
      crownGroup.rotation.y = totalTime * 0.9;
    }
  };

  const colliders: ObstacleCollider[] = [
    {
      id: 'shrine_pedestal',
      getPosition: (out) => out.set(SHRINE_POSITION.x, 0, SHRINE_POSITION.z + 0.75),
      radius: 1.05,
    },
  ];

  return {
    root,
    shrineGroup,
    colliders,
    syncWorldProgress,
    triggerCoronationSequence,
    getNearestUnfoundKitten,
    getDistanceToShrine,
    getCoronationCameraPose,
    update,
  };
}
