import * as THREE from 'three';
import { GeometryBatchCollector } from '../shared/geometryBatcher';
import { attachHeroGlbUpgrade } from '../shared/glbAssetLoader';
export { buildPalmTreeMesh } from './palmTreeMeshBuilder';

export interface BuiltSandcastle {
  castle: THREE.Group;
  flagMesh: THREE.Mesh;
  moatWaterMesh: THREE.Mesh;
  updateMoatFill: (fill: number, time?: number) => void;
}

export function buildStarfishMesh(color = 0xf472b6): THREE.Group {
  const star = new THREE.Group();
  star.name = 'Starfish';
  const batch = new GeometryBatchCollector();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.72 });
  const dotMat = new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.65 });

  batch.add(new THREE.SphereGeometry(0.052, 12, 10), mat, 'StarfishBody', {
    scale: [1.0, 0.45, 1.0],
  });

  const armGeo = new THREE.ConeGeometry(0.038, 0.14, 7);
  armGeo.rotateX(Math.PI / 2);
  armGeo.scale(1.0, 0.55, 1.0);
  const dotGeo = new THREE.SphereGeometry(0.0065, 6, 6);

  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    batch.add(
      armGeo,
      mat,
      'StarfishBody',
      { position: [Math.sin(ang) * 0.058, 0, Math.cos(ang) * 0.058], rotation: [0, ang, 0] },
      false
    );

    for (let d = 1; d <= 2; d++) {
      const dist = 0.032 + d * 0.032;
      batch.add(
        dotGeo,
        dotMat,
        'StarfishPapillae',
        { position: [Math.sin(ang) * dist, 0.017 - d * 0.003, Math.cos(ang) * dist] },
        false
      );
    }
  }
  armGeo.dispose();
  dotGeo.dispose();

  batch.flushInto(star);
  return star;
}

export function buildSpiralConchMesh(color = 0xfde68a): THREE.Group {
  const conch = new THREE.Group();
  conch.name = 'SpiralConch';
  const batch = new GeometryBatchCollector();

  const shellMat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.08 });
  const spireMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 });

  const bodyGeo = new THREE.SphereGeometry(0.068, 12, 10);
  bodyGeo.scale(1.2, 0.72, 0.85);
  batch.add(bodyGeo, shellMat, 'ShellBody');

  for (let i = 1; i <= 3; i++) {
    const r = 0.052 - i * 0.012;
    batch.add(
      new THREE.SphereGeometry(r, 10, 8),
      i % 2 === 0 ? spireMat : shellMat,
      i % 2 === 0 ? 'ShellSpire' : 'ShellBody',
      { position: [0.04 + i * 0.028, 0.005 * i, 0], scale: [1.1, 0.8, 0.8] }
    );
  }

  batch.flushInto(conch);
  return conch;
}

export function buildBeachBallMesh(): THREE.Group {
  const ball = new THREE.Group();
  ball.name = 'BeachBall';
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 16), whiteMat);
  sphere.name = 'BaseSphere';
  ball.add(sphere);

  const stripeColors = [0xef4444, 0xfacc15, 0x0ea5e9];
  stripeColors.forEach((col, idx) => {
    const bandGeo = new THREE.SphereGeometry(0.243, 14, 12, (idx / 3) * Math.PI * 2, Math.PI / 3);
    const bandMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.25 });
    const band = new THREE.Mesh(bandGeo, bandMat);
    band.name = `Stripe_${idx + 1}`;
    ball.add(band);
  });

  const capGeo = new THREE.CircleGeometry(0.055, 12);
  const capMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.3 });
  const topCap = new THREE.Mesh(capGeo, capMat);
  topCap.name = 'TopCap';
  topCap.position.y = 0.242;
  topCap.rotation.x = -Math.PI / 2;
  ball.add(topCap);

  return ball;
}

export function buildSandcastleMesh(): BuiltSandcastle {
  const castle = new THREE.Group();
  castle.name = 'Sandcastle';
  const batch = new GeometryBatchCollector();

  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd9ae68, roughness: 0.92 });
  const wetSandMat = new THREE.MeshStandardMaterial({ color: 0xa67c3d, roughness: 0.72 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.85 });
  const darkRecessMat = new THREE.MeshStandardMaterial({ color: 0x29180b, roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x78350f });

  // Sunken wet-sand moat channel & outer sand berm encircling the castle
  const moatBedGeo = new THREE.RingGeometry(0.25, 0.42, 36);
  moatBedGeo.rotateX(-Math.PI / 2);
  batch.add(moatBedGeo, wetSandMat, 'MoatTrench', { position: [0, 0.003, 0] });

  const outerBermGeo = new THREE.TorusGeometry(0.43, 0.032, 8, 36);
  outerBermGeo.rotateX(Math.PI / 2);
  outerBermGeo.scale(1, 0.45, 1);
  batch.add(outerBermGeo, sandMat, 'CastleSand', { position: [0, 0.01, 0] });

  // Tide-filling moat water ring (animated independently)
  const moatWaterMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.15,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.12,
  });
  const moatWaterGeo = new THREE.RingGeometry(0.255, 0.415, 36);
  moatWaterGeo.rotateX(-Math.PI / 2);
  const moatWaterMesh = new THREE.Mesh(moatWaterGeo, moatWaterMat);
  moatWaterMesh.name = 'MoatWater';
  moatWaterMesh.position.y = 0.004;
  castle.add(moatWaterMesh);

  // Central keep, curtain walls, gatehouse & battlements
  batch.add(new THREE.CylinderGeometry(0.15, 0.2, 0.34, 12), sandMat, 'CastleSand', {
    position: [0, 0.17, 0],
  });

  const wallGeo = new THREE.BoxGeometry(0.32, 0.16, 0.055);
  const wallSides: Array<[number, number, number]> = [
    [0, -0.15, 0],
    [-0.17, 0, Math.PI / 2],
    [0.17, 0, Math.PI / 2],
  ];
  for (const [wx, wz, rotY] of wallSides) {
    batch.add(
      wallGeo,
      sandMat,
      'CastleSand',
      { position: [wx, 0.08, wz], rotation: [0, rotY, 0] },
      false
    );
  }
  wallGeo.dispose();

  batch.add(new THREE.BoxGeometry(0.32, 0.19, 0.065), sandMat, 'CastleSand', {
    position: [0, 0.095, 0.15],
  });

  const merlonGeo = new THREE.BoxGeometry(0.045, 0.04, 0.068);
  for (let m = -2; m <= 2; m += 2) {
    batch.add(merlonGeo, sandMat, 'CastleSand', { position: [m * 0.048, 0.205, 0.15] }, false);
  }
  merlonGeo.dispose();

  batch.add(new THREE.BoxGeometry(0.09, 0.115, 0.02), darkRecessMat, 'CastleGateRecess', {
    position: [0, 0.058, 0.178],
  });
  batch.add(
    new THREE.CylinderGeometry(0.045, 0.045, 0.025, 12),
    darkRecessMat,
    'CastleGateRecess',
    {
      position: [0, 0.115, 0.178],
      rotation: [Math.PI / 2, 0, 0],
    }
  );

  batch.add(new THREE.BoxGeometry(0.082, 0.11, 0.012), doorMat, 'CastleGateWood', {
    position: [0, 0.055, 0.174],
  });
  batch.add(new THREE.BoxGeometry(0.1, 0.015, 0.24), doorMat, 'CastleGateWood', {
    position: [0, 0.024, 0.31],
    rotation: [0.06, 0, 0],
  });

  // Corner turrets + roofs
  const towerGeo = new THREE.CylinderGeometry(0.07, 0.085, 0.24, 10);
  const roofGeo = new THREE.ConeGeometry(0.082, 0.1, 10);
  const turretOffsets: Array<[number, number]> = [
    [-0.17, -0.15],
    [0.17, -0.15],
    [-0.17, 0.15],
    [0.17, 0.15],
  ];
  for (const [tx, tz] of turretOffsets) {
    batch.add(towerGeo, sandMat, 'CastleSand', { position: [tx, 0.12, tz] }, false);
    batch.add(roofGeo, roofMat, 'TurretRoofs', { position: [tx, 0.28, tz] }, false);
  }
  towerGeo.dispose();
  roofGeo.dispose();

  // Flagpole (static) & coral pennant (animated independently)
  batch.add(new THREE.CylinderGeometry(0.009, 0.009, 0.25, 6), poleMat, 'Flagpole', {
    position: [0, 0.45, 0],
  });

  const proceduralStaticGroup = new THREE.Group();
  proceduralStaticGroup.name = 'SandcastleProceduralFallback';
  batch.flushInto(proceduralStaticGroup);
  castle.add(proceduralStaticGroup);

  // Progressively upgrade the static sandcastle geometry to our Cycles-baked Blender GLB
  attachHeroGlbUpgrade({
    id: 'sandcastle',
    host: castle,
    fallbackGroup: proceduralStaticGroup,
    castShadow: true,
    receiveShadow: true,
  });

  const flagGeo = new THREE.PlaneGeometry(0.13, 0.075);
  flagGeo.translate(0.065, 0, 0);
  const flagMesh = new THREE.Mesh(
    flagGeo,
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide })
  );
  flagMesh.name = 'Flag';
  flagMesh.position.set(0, 0.54, 0);
  castle.add(flagMesh);

  const updateMoatFill = (fill: number, time = 0) => {
    const clamped = THREE.MathUtils.clamp(fill, 0, 1);
    const shimmer = Math.sin(time * 3.2) * 0.0018 * clamped;
    moatWaterMesh.position.y = THREE.MathUtils.lerp(0.001, 0.022, clamped) + shimmer;
    const scale = THREE.MathUtils.lerp(0.94, 1.04, clamped);
    moatWaterMesh.scale.set(scale, 1, scale);
    moatWaterMat.opacity = THREE.MathUtils.lerp(0.08, 0.84, clamped);
  };

  return { castle, flagMesh, moatWaterMesh, updateMoatFill };
}

export function buildVolleyballNetMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'VolleyballNet';
  const batch = new GeometryBatchCollector();

  const postMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 });
  const tapeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });

  const postGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.12, 10);
  const capGeo = new THREE.SphereGeometry(0.04, 10, 8);
  for (const side of [-1, 1]) {
    batch.add(postGeo, postMat, 'NetPosts', { position: [0, 0.56, side * 0.68] }, false);
    batch.add(capGeo, postMat, 'NetPosts', { position: [0, 1.12, side * 0.68] }, false);
  }
  postGeo.dispose();
  capGeo.dispose();

  batch.add(new THREE.BoxGeometry(0.026, 0.038, 1.36), tapeMat, 'NetTapes', {
    position: [0, 1.06, 0],
  });
  batch.add(new THREE.BoxGeometry(0.016, 0.02, 1.36), tapeMat, 'NetTapes', {
    position: [0, 0.62, 0],
  });

  // All 20 horizontal & vertical grid cords merged into 1 draw call
  const hCordGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 1.34, 6);
  hCordGeo.rotateX(Math.PI / 2);
  const hRows = 6;
  for (let r = 1; r < hRows; r++) {
    const y = THREE.MathUtils.lerp(0.62, 1.06, r / hRows);
    batch.add(hCordGeo, cordMat, 'NetGridCords', { position: [0, y, 0] }, false);
  }
  hCordGeo.dispose();

  const vCordGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.44, 6);
  const vCols = 16;
  for (let c = 1; c < vCols; c++) {
    const z = THREE.MathUtils.lerp(-0.66, 0.66, c / vCols);
    batch.add(vCordGeo, cordMat, 'NetGridCords', { position: [0, 0.84, z] }, false);
  }
  vCordGeo.dispose();

  batch.flushInto(group);
  return group;
}
