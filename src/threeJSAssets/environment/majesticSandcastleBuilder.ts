import * as THREE from 'three';
import { GeometryBatchCollector } from '../shared/geometryBatcher';
import { buildSpiralConchMesh, buildStarfishMesh } from './beachSceneryMeshes';

export interface MajesticSandcastleHandle {
  group: THREE.Group;
  update: (totalTime: number) => void;
}

/**
 * Builds the majestic multi-tiered Grand Sandcastle for Castle Realm:
 * moat & driftwood drawbridge, crenellated curtain walls, 4 corner bastion towers,
 * grand arched gatehouse with scallop crest, soaring 3-tier royal keep spire,
 * coastal shell embellishments, and fluttering coral-gold pennants.
 */
export function buildMajesticSandcastle(): MajesticSandcastleHandle {
  const group = new THREE.Group();
  group.name = 'MajesticSandcastle';
  const batch = new GeometryBatchCollector();

  const sandMat = new THREE.MeshStandardMaterial({ color: 0xe6bf7c, roughness: 0.9 });
  const warmTrimMat = new THREE.MeshStandardMaterial({ color: 0xc99652, roughness: 0.85 });
  const wetSandMat = new THREE.MeshStandardMaterial({ color: 0x9f753d, roughness: 0.72 });
  const spireMat = new THREE.MeshStandardMaterial({ color: 0xd97736, roughness: 0.68 });
  const darkArchMat = new THREE.MeshStandardMaterial({ color: 0x3b2313, roughness: 0.92 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4d2b, roughness: 0.88 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.38,
    metalness: 0.35,
  });

  // 1. Broad wet-sand moat channel, outer sand berm, and shimmering moat water
  const moatBed = new THREE.RingGeometry(2.35, 2.98, 40);
  moatBed.rotateX(-Math.PI / 2);
  batch.add(moatBed, wetSandMat, 'CastleMoatBed', { position: [0, 0.01, 0] });

  const outerBerm = new THREE.TorusGeometry(3.02, 0.16, 8, 40);
  outerBerm.rotateX(Math.PI / 2);
  outerBerm.scale(1, 0.42, 1);
  batch.add(outerBerm, sandMat, 'CastleSandMain', { position: [0, 0.04, 0] });

  const moatWaterGeo = new THREE.RingGeometry(2.4, 2.94, 40);
  moatWaterGeo.rotateX(-Math.PI / 2);
  const moatWaterMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    roughness: 0.14,
    metalness: 0.1,
    transparent: true,
    opacity: 0.68,
  });
  const moatWater = new THREE.Mesh(moatWaterGeo, moatWaterMat);
  moatWater.position.y = 0.028;
  group.add(moatWater);

  // 2. Sculpted tiered octagonal base plateau & inner courtyard terrace
  batch.add(new THREE.CylinderGeometry(2.25, 2.55, 0.38, 16), sandMat, 'CastleSandMain', {
    position: [0, 0.19, 0],
  });
  batch.add(new THREE.CylinderGeometry(1.48, 1.72, 0.56, 12), warmTrimMat, 'CastleSandTrim', {
    position: [0, 0.62, -0.08],
  });

  // 3. Outer curtain walls (East, West, North, and South Gatehouse Wall) + crenellations
  const sideWallGeo = new THREE.BoxGeometry(2.75, 1.12, 0.34);
  const merlonGeo = new THREE.BoxGeometry(0.22, 0.24, 0.36);

  const wallConfigs: Array<[number, number, number]> = [
    [0, -1.35, 0],
    [-1.45, 0, Math.PI / 2],
    [1.45, 0, Math.PI / 2],
    [0, 1.35, 0],
  ];
  for (const [wx, wz, rotY] of wallConfigs) {
    batch.add(
      sideWallGeo,
      sandMat,
      'CastleSandMain',
      { position: [wx, 0.88, wz], rotation: [0, rotY, 0] },
      false
    );
    for (let m = -4; m <= 4; m += 2) {
      const offset = m * 0.26;
      const mx = rotY === 0 ? wx + offset : wx;
      const mz = rotY === 0 ? wz : wz + offset;
      batch.add(
        merlonGeo,
        warmTrimMat,
        'CastleSandTrim',
        { position: [mx, 1.56, mz], rotation: [0, rotY, 0] },
        false
      );
    }
  }
  sideWallGeo.dispose();

  // 4. Grand South Gatehouse with twin flanking gate turrets, recessed archway & drawbridge
  batch.add(new THREE.BoxGeometry(1.18, 1.58, 0.52), sandMat, 'CastleSandMain', {
    position: [0, 1.12, 1.46],
  });
  for (const side of [-1, 1]) {
    batch.add(new THREE.CylinderGeometry(0.24, 0.3, 1.82, 12), warmTrimMat, 'CastleSandTrim', {
      position: [side * 0.62, 1.15, 1.52],
    });
    batch.add(new THREE.ConeGeometry(0.28, 0.48, 12), spireMat, 'CastleSpires', {
      position: [side * 0.62, 2.28, 1.52],
    });
  }
  batch.add(new THREE.BoxGeometry(0.58, 0.72, 0.14), darkArchMat, 'CastleRecess', {
    position: [0, 0.74, 1.68],
  });
  batch.add(new THREE.CylinderGeometry(0.29, 0.29, 0.16, 14), darkArchMat, 'CastleRecess', {
    position: [0, 1.1, 1.68],
    rotation: [Math.PI / 2, 0, 0],
  });
  // Timber portcullis ribs & driftwood drawbridge spanning the moat
  for (let bar = -2; bar <= 2; bar++) {
    batch.add(new THREE.BoxGeometry(0.035, 0.85, 0.04), woodMat, 'CastleWood', {
      position: [bar * 0.11, 0.82, 1.72],
    });
  }
  for (let p = 0; p < 7; p++) {
    batch.add(new THREE.BoxGeometry(0.76, 0.06, 0.18), woodMat, 'CastleWood', {
      position: [0, 0.14 - p * 0.016, 1.82 + p * 0.21],
      rotation: [0.06, 0, 0],
    });
  }

  // 5. Four Tall Corner Bastion Towers with corbelled crowns & conical spires
  const bastionGeo = new THREE.CylinderGeometry(0.38, 0.48, 1.95, 14);
  const collarGeo = new THREE.CylinderGeometry(0.46, 0.4, 0.24, 14);
  const spireGeo = new THREE.ConeGeometry(0.45, 0.78, 14);
  const finialGeo = new THREE.SphereGeometry(0.06, 8, 8);
  const cornerOffsets: Array<[number, number]> = [
    [-1.48, -1.38],
    [1.48, -1.38],
    [-1.48, 1.38],
    [1.48, 1.38],
  ];

  const pennants: THREE.Mesh[] = [];
  const smallFlagMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    roughness: 0.6,
    side: THREE.DoubleSide,
  });

  for (const [tx, tz] of cornerOffsets) {
    batch.add(bastionGeo, sandMat, 'CastleSandMain', { position: [tx, 1.24, tz] }, false);
    batch.add(collarGeo, warmTrimMat, 'CastleSandTrim', { position: [tx, 2.24, tz] }, false);
    batch.add(spireGeo, spireMat, 'CastleSpires', { position: [tx, 2.74, tz] }, false);
    batch.add(finialGeo, goldMat, 'CastleGold', { position: [tx, 3.16, tz] }, false);

    // Small turret pennant flag
    const flagGeo = new THREE.PlaneGeometry(0.32, 0.16);
    flagGeo.translate(0.16, 0, 0);
    const flag = new THREE.Mesh(flagGeo, smallFlagMat);
    flag.position.set(tx, 3.18, tz);
    group.add(flag);
    pennants.push(flag);
  }
  bastionGeo.dispose();
  collarGeo.dispose();
  spireGeo.dispose();
  finialGeo.dispose();

  // 6. Soaring 3-Tiered Central Royal Keep Spire & Upper Fairy-Tale Turrets
  batch.add(new THREE.CylinderGeometry(0.88, 1.05, 1.9, 16), sandMat, 'CastleSandMain', {
    position: [0, 1.72, -0.1],
  });
  batch.add(new THREE.CylinderGeometry(0.98, 0.88, 0.28, 16), warmTrimMat, 'CastleSandTrim', {
    position: [0, 2.72, -0.1],
  });
  // Keep battlement crown merlons
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    batch.add(
      merlonGeo,
      sandMat,
      'CastleSandMain',
      {
        position: [Math.cos(a) * 0.9, 2.95, -0.1 + Math.sin(a) * 0.9],
        rotation: [0, -a, 0],
        scale: [0.85, 0.9, 0.65],
      },
      false
    );
  }
  merlonGeo.dispose();

  // Upper royal tower lantern + grand pinnacle spire + flagpole
  batch.add(new THREE.CylinderGeometry(0.56, 0.68, 0.95, 14), warmTrimMat, 'CastleSandTrim', {
    position: [0, 3.22, -0.1],
  });
  batch.add(new THREE.ConeGeometry(0.64, 1.15, 14), spireMat, 'CastleSpires', {
    position: [0, 4.24, -0.1],
  });
  batch.add(new THREE.CylinderGeometry(0.032, 0.038, 0.82, 8), woodMat, 'CastleWood', {
    position: [0, 5.05, -0.1],
  });
  batch.add(new THREE.SphereGeometry(0.085, 10, 8), goldMat, 'CastleGold', {
    position: [0, 5.48, -0.1],
  });

  // 4 slender upper spirelets flanking the central keep
  const miniSpireGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.95, 10);
  const miniConeGeo = new THREE.ConeGeometry(0.18, 0.42, 10);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const sx = Math.cos(a) * 0.78;
    const sz = -0.1 + Math.sin(a) * 0.78;
    batch.add(miniSpireGeo, sandMat, 'CastleSandMain', { position: [sx, 3.15, sz] }, false);
    batch.add(miniConeGeo, spireMat, 'CastleSpires', { position: [sx, 3.82, sz] }, false);
  }
  miniSpireGeo.dispose();
  miniConeGeo.dispose();

  batch.flushInto(group);

  // Grand animated Royal Cat-Kingdom Banner at peak
  const bannerGeo = new THREE.PlaneGeometry(0.74, 0.34);
  bannerGeo.translate(0.37, 0, 0);
  const bannerMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.18,
    roughness: 0.5,
    side: THREE.DoubleSide,
  });
  const royalBanner = new THREE.Mesh(bannerGeo, bannerMat);
  royalBanner.name = 'RoyalSandcastleBanner';
  royalBanner.position.set(0, 5.26, -0.1);
  group.add(royalBanner);
  pennants.push(royalBanner);

  // Sculpted coastal shell & starfish accents decorating the gatehouse and terraces
  // Euler (PI/2, PI, 0) maps dorsal papillae (+Y) outward (+Z) and top crown arm (+Z) upward (+Y)
  const crestStar = buildStarfishMesh(0xf472b6);
  crestStar.scale.setScalar(2.4);
  crestStar.rotation.set(Math.PI / 2, Math.PI, 0);
  crestStar.position.set(0, 1.64, 1.74);
  group.add(crestStar);

  const conchLeft = buildSpiralConchMesh(0xfde68a);
  conchLeft.scale.setScalar(2.2);
  conchLeft.position.set(-1.15, 0.44, 1.85);
  conchLeft.rotation.y = 0.6;
  group.add(conchLeft);

  const conchRight = buildSpiralConchMesh(0xfbcfe8);
  conchRight.scale.setScalar(2.2);
  conchRight.position.set(1.15, 0.44, 1.85);
  conchRight.rotation.y = -0.8;
  group.add(conchRight);

  const update = (totalTime: number) => {
    pennants.forEach((flag, idx) => {
      flag.rotation.y = Math.sin(totalTime * 4.2 + idx * 1.1) * 0.24;
    });
    moatWater.position.y = 0.028 + Math.sin(totalTime * 2.2) * 0.005;
  };

  return { group, update };
}
