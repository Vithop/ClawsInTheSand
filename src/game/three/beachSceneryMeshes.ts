import * as THREE from 'three';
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
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.72 });
  const dotMat = new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.65 });

  const centerDisc = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), mat);
  centerDisc.name = 'CentralDisc';
  centerDisc.scale.set(1.0, 0.45, 1.0);
  star.add(centerDisc);

  for (let i = 0; i < 5; i++) {
    const armGeo = new THREE.ConeGeometry(0.038, 0.14, 7);
    armGeo.rotateX(Math.PI / 2);
    armGeo.scale(1.0, 0.55, 1.0);
    const arm = new THREE.Mesh(armGeo, mat);
    arm.name = `Arm_${i + 1}`;
    const ang = (i / 5) * Math.PI * 2;
    arm.position.set(Math.sin(ang) * 0.058, 0, Math.cos(ang) * 0.058);
    arm.rotation.y = ang;
    star.add(arm);

    for (let d = 1; d <= 2; d++) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 6, 6), dotMat);
      dot.name = `Papilla_${i + 1}_${d}`;
      const dist = 0.032 + d * 0.032;
      dot.position.set(Math.sin(ang) * dist, 0.017 - d * 0.003, Math.cos(ang) * dist);
      star.add(dot);
    }
  }
  return star;
}

export function buildSpiralConchMesh(color = 0xfde68a): THREE.Group {
  const conch = new THREE.Group();
  conch.name = 'SpiralConch';

  const shellMat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.08 });
  const bodyGeo = new THREE.SphereGeometry(0.068, 12, 10);
  bodyGeo.scale(1.2, 0.72, 0.85);
  const mainBody = new THREE.Mesh(bodyGeo, shellMat);
  mainBody.name = 'ShellBody';
  conch.add(mainBody);

  const spireMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.5,
  });
  for (let i = 1; i <= 3; i++) {
    const r = 0.052 - i * 0.012;
    const whorl = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), i % 2 === 0 ? spireMat : shellMat);
    whorl.name = `Whorl_${i}`;
    whorl.position.set(0.04 + i * 0.028, 0.005 * i, 0);
    whorl.scale.set(1.1, 0.8, 0.8);
    conch.add(whorl);
  }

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
    const bandGeo = new THREE.SphereGeometry(
      0.243,
      14,
      12,
      (idx / 3) * Math.PI * 2,
      Math.PI / 3
    );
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
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd9ae68, roughness: 0.92 });
  const wetSandMat = new THREE.MeshStandardMaterial({ color: 0xa67c3d, roughness: 0.72 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.85 });
  const darkRecessMat = new THREE.MeshStandardMaterial({ color: 0x29180b, roughness: 0.9 });

  // Sunken wet-sand moat channel & outer sand berm encircling the castle
  const moatBedGeo = new THREE.RingGeometry(0.25, 0.42, 36);
  moatBedGeo.rotateX(-Math.PI / 2);
  const moatBed = new THREE.Mesh(moatBedGeo, wetSandMat);
  moatBed.name = 'MoatTrench';
  moatBed.position.y = 0.003;
  castle.add(moatBed);

  const outerBermGeo = new THREE.TorusGeometry(0.43, 0.032, 8, 36);
  outerBermGeo.rotateX(Math.PI / 2);
  outerBermGeo.scale(1, 0.45, 1);
  const outerBerm = new THREE.Mesh(outerBermGeo, sandMat);
  outerBerm.name = 'MoatOuterBerm';
  outerBerm.position.y = 0.01;
  castle.add(outerBerm);

  // Tide-filling moat water ring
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

  // Central keep + battlements
  const keep = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.34, 12), sandMat);
  keep.name = 'CentralKeep';
  keep.position.y = 0.17;
  castle.add(keep);

  // Curtain walls connecting the 4 corner turrets
  const wallSides: Array<[number, number, number]> = [
    [0, -0.15, 0],
    [-0.17, 0, Math.PI / 2],
    [0.17, 0, Math.PI / 2],
  ];
  wallSides.forEach(([wx, wz, rotY], idx) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.055), sandMat);
    wall.name = `CurtainWall_${idx + 1}`;
    wall.position.set(wx, 0.08, wz);
    wall.rotation.y = rotY;
    castle.add(wall);
  });

  // Front Gatehouse Wall + Arched Gate + Wooden Drawbridge over the front moat
  const gateWall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.19, 0.065), sandMat);
  gateWall.name = 'GatehouseWall';
  gateWall.position.set(0, 0.095, 0.15);
  castle.add(gateWall);

  for (let m = -2; m <= 2; m += 2) {
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 0.068), sandMat);
    merlon.name = `GateBattlement_${m}`;
    merlon.position.set(m * 0.048, 0.205, 0.15);
    castle.add(merlon);
  }

  const archRecess = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.115, 0.02), darkRecessMat);
  archRecess.name = 'CastleGateRecess';
  archRecess.position.set(0, 0.058, 0.178);
  castle.add(archRecess);

  const archTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.025, 12),
    darkRecessMat
  );
  archTop.name = 'CastleGateArch';
  archTop.rotation.x = Math.PI / 2;
  archTop.position.set(0, 0.115, 0.178);
  castle.add(archTop);

  const gateDoor = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.11, 0.012), doorMat);
  gateDoor.name = 'CastleGateDoor';
  gateDoor.position.set(0, 0.055, 0.174);
  castle.add(gateDoor);

  const drawbridge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.015, 0.24), doorMat);
  drawbridge.name = 'GateDrawbridge';
  drawbridge.position.set(0, 0.024, 0.31);
  drawbridge.rotation.x = 0.06;
  castle.add(drawbridge);

  // Corner turrets
  const turretOffsets = [
    [-0.17, -0.15],
    [0.17, -0.15],
    [-0.17, 0.15],
    [0.17, 0.15],
  ];
  turretOffsets.forEach(([tx, tz], idx) => {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.24, 10), sandMat);
    tower.name = `Turret_${idx + 1}`;
    tower.position.set(tx, 0.12, tz);
    castle.add(tower);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(0.082, 0.1, 10),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 })
    );
    roof.name = `TurretRoof_${idx + 1}`;
    roof.position.set(tx, 0.28, tz);
    castle.add(roof);
  });

  // Flagpole & coral pennant
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.009, 0.25, 6),
    new THREE.MeshStandardMaterial({ color: 0x78350f })
  );
  pole.name = 'Flagpole';
  pole.position.set(0, 0.45, 0);
  castle.add(pole);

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
