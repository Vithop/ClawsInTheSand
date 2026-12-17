import * as THREE from 'three';
import type { SouvenirCollection } from '../../game/souvenirs';
import {
  buildArcingDolphins,
  type ArcingDolphinsHandle,
} from '../characters/dolphin/dolphinMeshBuilder';
import { GeometryBatchCollector } from '../shared/geometryBatcher';
import {
  buildIslandCollectiblePools,
  buildTrophyRackPools,
  type IslandCollectiblePoolsHandle,
  type TrophyRackPoolsHandle,
} from './rpgStationsPools';

export const CAMP_LANTERN_POSITIONS: readonly [number, number, number][] = [
  [-4.4, 0.14, 11.2],
  [-2.0, 0.14, 11.1],
  [-3.2, 0.14, 12.9],
];

export interface RpgStationsHandle {
  group: THREE.Group;
  horizonGroup: THREE.Group;
  trophyPools: TrophyRackPoolsHandle;
  collectiblePools: IslandCollectiblePoolsHandle;
  dolphins: ArcingDolphinsHandle;
  syncSouvenirs(collection: SouvenirCollection): void;
  syncCampStyle(umbrellaIdx: number, towelIdx: number): void;
  syncLanterns(placedSlots: readonly number[], isNight: boolean): void;
  syncTotemPerks(activePerks: readonly string[]): void;
  setLowTidePoolOpen(isLowTide: boolean): void;
  setBoardModeCulling(isBoardOrMenu: boolean): void;
  update(elapsedTime: number): void;
}

const UMBRELLA_PALETTES = ['#fb7185', '#38bdf8', '#f59e0b', '#a855f7'] as const;
const TOWEL_PALETTES = ['#5eead4', '#fde047', '#fda4af', '#93c5fd'] as const;

/**
 * Builds all Cozy RPG Sandbox World Stations (Section 3.4.1, batched + InstancedMesh):
 * - Driftwood Signpost (#16) at (-3.4, 0, 4.8)
 * - Driftwood Trophy Rack (#21) & Inspection Table (#62) at (9.2, 0, 4.8)
 * - Beach Camp Nook (#61/#68/#69) at (-3.2, 0, 11.8) + Giant Driftwood Arch (#24) at (-3.2, 0, 9.2)
 * - Driftwood Skill Totem (#39) at (11.8, 0, 11.2)
 * - Climbable Driftwood Log Perch (#28) segment (2.4,0,7.6) -> (5.8,0.58,9.4)
 * - Tide-Gated Rocky Tide Pool (#23/#55) at (16.5,-0.05,-0.6) with instanced minnows & anemones
 * - Wordless Cove Vignettes (#26)
 * - Horizon Silhouette Group: Distant Bay Lighthouse (#22) at (-28,0,-34), Sailboat & Dolphins (#86)
 */
export function buildRpgStations(): RpgStationsHandle {
  const group = new THREE.Group();
  group.name = 'rpg_world_stations';

  const islandStationsGroup = new THREE.Group();
  islandStationsGroup.name = 'rpg_island_stations';
  group.add(islandStationsGroup);

  const woodMat = new THREE.MeshStandardMaterial({ color: '#b49269', roughness: 0.88 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#7c5c39', roughness: 0.92 });
  const sandMat = new THREE.MeshStandardMaterial({ color: '#e6c489', roughness: 0.9 });
  const creamMat = new THREE.MeshStandardMaterial({
    color: '#fff7ed',
    roughness: 0.74,
    side: THREE.DoubleSide,
  });
  const umbrellaStripeMat = new THREE.MeshStandardMaterial({
    color: UMBRELLA_PALETTES[0],
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const towelMat = new THREE.MeshStandardMaterial({ color: TOWEL_PALETTES[0], roughness: 0.8 });
  const anemoneMat = new THREE.MeshStandardMaterial({
    color: '#f472b6',
    emissive: '#ec4899',
    emissiveIntensity: 0.45,
    roughness: 0.45,
  });
  const darkAccentMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35 });

  const col = new GeometryBatchCollector();

  // 1. Driftwood Signpost (#16) at (-3.4, 0, 4.8)
  col.add(new THREE.CylinderGeometry(0.08, 0.1, 1.92, 7), woodMat, { position: [-3.4, 0.96, 4.8] });
  const signAngles = [0.45, -0.55, 1.25, -1.3];
  signAngles.forEach((ry, i) => {
    col.add(new THREE.BoxGeometry(0.92, 0.16, 0.045), i % 2 === 0 ? woodMat : darkWoodMat, {
      position: [-3.4, 1.24 + i * 0.2, 4.8],
      rotation: [0, ry, 0],
    });
  });

  // 2. Driftwood Trophy Rack (#21) & Inspection Table (#62) at (9.2, 0, 4.8)
  for (const sx of [-0.84, 0.84]) {
    col.add(new THREE.CylinderGeometry(0.06, 0.072, 1.56, 7), darkWoodMat, {
      position: [9.2 + sx, 0.78, 4.8],
    });
  }
  for (const sy of [0.45, 0.81, 1.17]) {
    col.add(new THREE.BoxGeometry(1.86, 0.06, 0.36), woodMat, { position: [9.2, sy, 4.8] });
  }
  // Low inspection table beside rack
  col.add(new THREE.BoxGeometry(0.74, 0.06, 0.56), woodMat, { position: [10.45, 0.44, 4.95] });
  col.add(new THREE.CylinderGeometry(0.055, 0.07, 0.44, 6), darkWoodMat, {
    position: [10.45, 0.22, 4.95],
  });

  // 3. Giant Driftwood Arch (#24) framing Camp Nook at (-3.2, 0, 9.2), pillars at x = -5.0, -1.4
  col.add(new THREE.CylinderGeometry(0.24, 0.32, 3.1, 8), darkWoodMat, {
    position: [-5.0, 1.5, 9.2],
    rotation: [0, 0, -0.14],
  });
  col.add(new THREE.CylinderGeometry(0.24, 0.32, 3.1, 8), darkWoodMat, {
    position: [-1.4, 1.5, 9.2],
    rotation: [0, 0, 0.14],
  });
  col.add(new THREE.TorusGeometry(1.62, 0.22, 8, 16, Math.PI), woodMat, {
    position: [-3.2, 2.7, 9.2],
  });

  // 4. Beach Camp Nook (#61/#68/#69) at (-3.2, 0, 11.8): lounger frame + umbrella pole
  col.add(new THREE.CylinderGeometry(0.042, 0.05, 2.42, 8), woodMat, {
    position: [-4.1, 1.2, 12.3],
    rotation: [0.05, 0, -0.1],
  });
  col.add(new THREE.BoxGeometry(0.95, 0.08, 1.75), darkWoodMat, {
    position: [-2.4, 0.08, 11.8],
    rotation: [0, -0.22, 0],
  });
  // Umbrella canopy wedges (alternating customizable stripe & cream)
  for (let p = 0; p < 8; p++) {
    const wedge = new THREE.ConeGeometry(
      1.32,
      0.4,
      2,
      1,
      true,
      (p / 8) * Math.PI * 2,
      (Math.PI * 2) / 8,
    );
    col.add(wedge, p % 2 === 0 ? umbrellaStripeMat : creamMat, {
      position: [-3.98, 2.34, 12.36],
      rotation: [0.05, 0, -0.1],
    });
  }
  // Cozy Nap Towel (#68)
  col.add(new THREE.BoxGeometry(1.1, 0.03, 1.85), towelMat, {
    position: [-3.25, 0.025, 11.75],
    rotation: [0, 0.12, 0],
  });

  // 5. Driftwood Skill Totem (#39) at (11.8, 0, 11.2)
  col.add(new THREE.CylinderGeometry(0.24, 0.3, 2.25, 9), darkWoodMat, {
    position: [11.8, 1.12, 11.2],
  });
  col.add(new THREE.ConeGeometry(0.32, 0.45, 7), woodMat, { position: [11.8, 2.45, 11.2] });

  // 6. Climbable Driftwood Log Perch (#28) segment (2.4, 0, 7.6) -> (5.8, 0.58, 9.4)
  const logStart = new THREE.Vector3(2.4, 0.08, 7.6);
  const logEnd = new THREE.Vector3(5.8, 0.58, 9.4);
  const logMid = logStart.clone().add(logEnd).multiplyScalar(0.5);
  const logDir = logEnd.clone().sub(logStart);
  const logLen = logDir.length();
  const logQuat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    logDir.clone().normalize(),
  );
  const logMat = new THREE.Matrix4().compose(logMid, logQuat, new THREE.Vector3(1, 1, 1));
  col.add(new THREE.CylinderGeometry(0.34, 0.4, logLen, 10), woodMat, { matrix: logMat });

  // 7. Tide-Gated Rocky Tide Pool (#23/#55) at (16.5, -0.05, -0.6): glowing anemones & basin rim
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    col.add(new THREE.SphereGeometry(0.14, 8, 6), anemoneMat, {
      position: [16.5 + Math.cos(a) * 1.35, 0.02, -0.6 + Math.sin(a) * 1.25],
      scale: [1.1, 0.65, 1.1],
    });
  }

  // 8. Wordless Cove Vignettes (#26): tiny sunglasses by cove sandcastle, crab cap, buried bone stash
  col.add(new THREE.BoxGeometry(0.14, 0.04, 0.03), darkAccentMat, {
    position: [1.62, 0.03, -0.82],
    rotation: [0, 0.4, 0],
  });
  col.add(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 8), umbrellaStripeMat, {
    position: [2.25, 0.02, -1.35],
  });
  col.add(new THREE.BoxGeometry(0.24, 0.07, 0.09), sandMat, {
    position: [-0.82, 0.03, -1.78],
    rotation: [0.1, 0.6, 0.25],
  });

  col.build(islandStationsGroup, { namePrefix: 'rpg_station' });

  // Trophy Rack 3-pool miniatures positioned at (9.2, 0, 4.8)
  const trophyPools = buildTrophyRackPools();
  trophyPools.group.position.set(9.2, 0, 4.8);
  islandStationsGroup.add(trophyPools.group);

  // Collectible Pools (Buried Mounds, Message Bottles, Keepsakes)
  const collectiblePools = buildIslandCollectiblePools();
  islandStationsGroup.add(collectiblePools.group);

  // Camp Placeable Lanterns (#69, 1 InstancedMesh)
  const lanternGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.26, 8);
  const lanternMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#f59e0b',
    emissiveIntensity: 0.9,
    roughness: 0.3,
  });
  const lanternPool = new THREE.InstancedMesh(
    lanternGeo,
    lanternMat,
    CAMP_LANTERN_POSITIONS.length,
  );
  lanternPool.name = 'camp_lanterns';
  lanternPool.visible = false;
  islandStationsGroup.add(lanternPool);

  // Skill Totem Glowing Shell Perk Slots (1 InstancedMesh of 4 shells)
  const totemShellGeo = new THREE.SphereGeometry(0.11, 8, 6);
  const totemShellMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#38bdf8',
    emissiveIntensity: 0.6,
    roughness: 0.35,
  });
  const totemShells = new THREE.InstancedMesh(totemShellGeo, totemShellMat, 4);
  totemShells.name = 'skill_totem_shells';
  islandStationsGroup.add(totemShells);

  // Tide Pool Water Disc + Instanced Darting Minnows (#23/#55)
  const poolWaterMat = new THREE.MeshStandardMaterial({
    color: '#22d3ee',
    roughness: 0.14,
    transparent: true,
    opacity: 0.68,
  });
  const poolWater = new THREE.Mesh(new THREE.CircleGeometry(1.95, 22), poolWaterMat);
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(16.5, 0.025, -0.6);
  islandStationsGroup.add(poolWater);

  const minnowGeo = new THREE.ConeGeometry(0.032, 0.16, 5);
  minnowGeo.rotateX(Math.PI / 2);
  const minnowMat = new THREE.MeshStandardMaterial({
    color: '#fb923c',
    emissive: '#f59e0b',
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });
  const minnowPool = new THREE.InstancedMesh(minnowGeo, minnowMat, 7);
  minnowPool.name = 'tide_pool_minnows';
  islandStationsGroup.add(minnowPool);

  // Horizon Group: Distant Bay Lighthouse (#22), Cruising Sailboat & Arcing Dolphins (#86)
  const horizonGroup = new THREE.Group();
  horizonGroup.name = 'bay_horizon_silhouettes';
  group.add(horizonGroup);

  const lhCol = new GeometryBatchCollector();
  const lhWhiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.72 });
  const lhRedMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.68 });
  lhCol.add(new THREE.DodecahedronGeometry(3.2, 0), darkAccentMat, {
    position: [-28, 0.4, -34],
    scale: [1.4, 0.5, 1.2],
  });
  lhCol.add(new THREE.CylinderGeometry(0.95, 1.35, 6.2, 10), lhWhiteMat, {
    position: [-28, 3.8, -34],
  });
  lhCol.add(new THREE.CylinderGeometry(1.06, 1.18, 1.6, 10), lhRedMat, {
    position: [-28, 4.2, -34],
  });
  lhCol.add(new THREE.ConeGeometry(1.15, 1.35, 10), lhRedMat, { position: [-28, 7.6, -34] });
  lhCol.build(horizonGroup, { namePrefix: 'bay_lighthouse', castShadow: false });

  const beaconMat = new THREE.MeshBasicMaterial({ color: '#fef08a', fog: false });
  const beaconMesh = new THREE.Mesh(new THREE.SphereGeometry(0.52, 8, 6), beaconMat);
  beaconMesh.position.set(-28, 6.85, -34);
  horizonGroup.add(beaconMesh);

  // Cruising Sailboat at z = -26
  const sailboat = new THREE.Group();
  sailboat.name = 'bay_sailboat';
  const boatCol = new GeometryBatchCollector();
  boatCol.add(new THREE.BoxGeometry(2.1, 0.45, 0.85), lhRedMat, { position: [0, 0.2, 0] });
  boatCol.add(new THREE.CylinderGeometry(0.05, 0.06, 2.8, 6), woodMat, { position: [0, 1.6, 0] });
  boatCol.add(new THREE.ConeGeometry(1.05, 2.35, 3), lhWhiteMat, {
    position: [0.15, 1.75, 0],
    scale: [0.9, 1, 0.08],
  });
  boatCol.build(sailboat, { namePrefix: 'sailboat', castShadow: false });
  sailboat.position.set(0, 0.05, -26);
  horizonGroup.add(sailboat);

  const dolphins = buildArcingDolphins();
  horizonGroup.add(dolphins.group);

  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();
  let lowTideOpen = true;

  // Initial totem shell placement
  const refreshTotem = (activePerks: readonly string[]) => {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const isLit = i < activePerks.length;
      dummy.position.set(11.8 + Math.cos(a) * 0.28, 0.72 + i * 0.36, 11.2 + Math.sin(a) * 0.28);
      dummy.rotation.set(0, a, 0);
      dummy.scale.setScalar(isLit ? 1.18 : 0.86);
      dummy.updateMatrix();
      totemShells.setMatrixAt(i, dummy.matrix);
      colorTmp.set(isLit ? '#fde047' : '#94a3b8');
      totemShells.setColorAt(i, colorTmp);
    }
    totemShells.instanceMatrix.needsUpdate = true;
    if (totemShells.instanceColor) totemShells.instanceColor.needsUpdate = true;
  };
  refreshTotem([]);

  return {
    group,
    horizonGroup,
    trophyPools,
    collectiblePools,
    dolphins,
    syncSouvenirs(collection: SouvenirCollection): void {
      trophyPools.syncSouvenirs(collection);
    },
    syncCampStyle(umbrellaIdx: number, towelIdx: number): void {
      umbrellaStripeMat.color.set(UMBRELLA_PALETTES[umbrellaIdx % UMBRELLA_PALETTES.length]);
      towelMat.color.set(TOWEL_PALETTES[towelIdx % TOWEL_PALETTES.length]);
    },
    syncLanterns(placedSlots: readonly number[], isNight: boolean): void {
      lanternMat.emissiveIntensity = isNight ? 1.55 : 0.45;
      const activeSet = new Set(placedSlots);
      let any = false;
      CAMP_LANTERN_POSITIONS.forEach((pos, idx) => {
        if (activeSet.has(idx)) {
          any = true;
          dummy.position.set(pos[0], pos[1], pos[2]);
          dummy.rotation.set(0, idx * 0.7, 0);
          dummy.scale.setScalar(1);
        } else {
          dummy.position.set(0, -5, 0);
          dummy.scale.setScalar(0.0001);
        }
        dummy.updateMatrix();
        lanternPool.setMatrixAt(idx, dummy.matrix);
      });
      lanternPool.visible = any;
      lanternPool.instanceMatrix.needsUpdate = true;
    },
    syncTotemPerks(activePerks: readonly string[]): void {
      refreshTotem(activePerks);
    },
    setLowTidePoolOpen(isLowTide: boolean): void {
      lowTideOpen = isLowTide;
      poolWater.position.y = isLowTide ? 0.015 : 0.085;
      poolWaterMat.opacity = isLowTide ? 0.56 : 0.84;
      minnowPool.visible = isLowTide;
    },
    setBoardModeCulling(isBoardOrMenu: boolean): void {
      islandStationsGroup.visible = !isBoardOrMenu;
      horizonGroup.visible = !isBoardOrMenu;
    },
    update(elapsedTime: number): void {
      if (horizonGroup.visible) {
        // Cruising sailboat x in [-34, 34] at z = -26
        const boatX = Math.sin(elapsedTime * 0.045) * 32;
        sailboat.position.set(boatX, 0.04 + Math.sin(elapsedTime * 1.8) * 0.05, -26);
        sailboat.rotation.set(
          Math.sin(elapsedTime * 1.5) * 0.04,
          Math.cos(elapsedTime * 0.045) >= 0 ? 0 : Math.PI,
          Math.cos(elapsedTime * 1.3) * 0.05,
        );
        beaconMesh.scale.setScalar(0.85 + Math.sin(elapsedTime * 3.0) * 0.28);
        dolphins.update(elapsedTime);
      }

      if (!islandStationsGroup.visible) return;
      collectiblePools.update(elapsedTime);

      if (lowTideOpen && minnowPool.visible) {
        for (let i = 0; i < 7; i++) {
          const angle = elapsedTime * (0.85 + (i % 3) * 0.35) + i * 1.1;
          const r = 0.55 + (i % 3) * 0.36;
          dummy.position.set(16.5 + Math.cos(angle) * r, 0.035, -0.6 + Math.sin(angle) * r);
          dummy.rotation.set(0, -angle, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          minnowPool.setMatrixAt(i, dummy.matrix);
        }
        minnowPool.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
