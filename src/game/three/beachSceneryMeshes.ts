import * as THREE from 'three';

export interface ConchVariantOptions {
  color?: number;
  lipColor?: number;
  turns?: number;
  growthRate?: number;
  spireHeight?: number;
  radialScale?: number;
  apertureRadius?: number;
  ribAmp?: number;
  scale?: number;
}

export interface BuiltSandcastle {
  castle: THREE.Group;
  flagMesh: THREE.Mesh;
  moatWaterMesh: THREE.Mesh;
  updateMoatFill: (fill: number, time?: number) => void;
}

export function buildPalmTreeMesh(leanDir = 1): THREE.Group {
  const tree = new THREE.Group();
  tree.name = 'PalmTree';

  const barkColors = [0x854d0e, 0x713f12];
  const barkMats = barkColors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.92 })
  );

  // Curved, segmented ringed trunk inspired by the palm tree emoji
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanDir * 0.14, 1.15, 0.04),
    new THREE.Vector3(leanDir * 0.42, 2.35, 0.08),
    new THREE.Vector3(leanDir * 0.68, 3.45, 0.05),
    new THREE.Vector3(leanDir * 0.78, 4.35, 0),
  ]);

  const segments = 14;
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const p0 = trunkCurve.getPointAt(t0);
    const p1 = trunkCurve.getPointAt(t1);
    const segVec = p1.clone().sub(p0);
    const len = segVec.length() * 1.08;

    const rBottom = THREE.MathUtils.lerp(0.29, 0.125, t0);
    const rTop = THREE.MathUtils.lerp(0.27, 0.115, t1) * 1.06;
    const segGeo = new THREE.CylinderGeometry(rTop, rBottom, len, 10);
    const segMesh = new THREE.Mesh(segGeo, barkMats[i % 2]);
    segMesh.name = `TrunkSegment_${i + 1}`;
    segMesh.position.copy(p0).lerp(p1, 0.5);
    segMesh.quaternion.setFromUnitVectors(up, segVec.normalize());
    tree.add(segMesh);
  }

  const crownPos = trunkCurve.getPointAt(1);

  // Cluster of 3 coconuts tucked beneath the frond crown
  const coconutMat = new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.85 });
  for (let c = 0; c < 3; c++) {
    const cAng = (c / 3) * Math.PI * 2 + 0.4;
    const coconut = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), coconutMat);
    coconut.name = `Coconut_${c + 1}`;
    coconut.scale.set(0.95, 1.12, 0.95);
    coconut.position.set(
      crownPos.x + Math.cos(cAng) * 0.16,
      crownPos.y - 0.1,
      crownPos.z + Math.sin(cAng) * 0.16
    );
    tree.add(coconut);
  }

  // Arching feathery palm fronds radiating from crown
  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const frondHighlightMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    roughness: 0.68,
    side: THREE.DoubleSide,
  });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });

  const frondCount = 8;
  const leafletGeo = new THREE.ConeGeometry(0.11, 0.72, 4);
  leafletGeo.scale(1.1, 1.0, 0.14);
  leafletGeo.translate(0, 0.36, 0);

  for (let f = 0; f < frondCount; f++) {
    const angle = (f / frondCount) * Math.PI * 2 + (f % 2) * 0.12;
    const frondGroup = new THREE.Group();
    frondGroup.name = `Frond_${f + 1}`;
    frondGroup.position.copy(crownPos);
    frondGroup.rotation.y = angle;
    // Alternate upper & lower frond tiers for lush silhouette
    const liftPitch = f % 2 === 0 ? 0.18 : -0.06;
    frondGroup.rotation.z = liftPitch;

    const spineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.65, 0.42, 0),
      new THREE.Vector3(1.45, 0.34, 0),
      new THREE.Vector3(2.15, -0.22, 0),
      new THREE.Vector3(2.45, -0.78, 0),
    ]);
    const spine = new THREE.Mesh(
      new THREE.TubeGeometry(spineCurve, 12, 0.032, 6, false),
      stemMat
    );
    spine.name = `FrondSpine_${f + 1}`;
    frondGroup.add(spine);

    // Feathered palm leaflets paired along both sides of the arching spine
    const leafPairs = 9;
    const mat = f % 2 === 0 ? frondMat : frondHighlightMat;
    for (let l = 1; l <= leafPairs; l++) {
      const t = 0.14 + (l / leafPairs) * 0.82;
      const pt = spineCurve.getPointAt(t);
      const tangent = spineCurve.getTangentAt(t);
      const sizeScale = Math.sin(((l / leafPairs) * 0.85 + 0.1) * Math.PI);

      for (const side of [-1, 1]) {
        const leaflet = new THREE.Mesh(leafletGeo, mat);
        leaflet.position.copy(pt);
        leaflet.scale.set(0.75 + sizeScale * 0.45, 0.55 + sizeScale * 0.6, 1);
        leaflet.rotation.set(
          side * (0.95 + t * 0.25),
          side * 0.28,
          Math.atan2(tangent.y, tangent.x) - 0.35
        );
        frondGroup.add(leaflet);
      }
    }

    tree.add(frondGroup);
  }

  return tree;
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

/**
 * Generates a parametric 3D logarithmic helico-spiral seashell geometry.
 */
function buildLogarithmicHelicoSpiralGeometry(opts: Required<ConchVariantOptions>): THREE.BufferGeometry {
  const thetaSteps = 120;
  const phiSteps = 22;
  const maxTheta = opts.turns * Math.PI * 2;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= thetaSteps; i++) {
    const u = i / thetaSteps;
    const theta = u * maxTheta;
    const scale = Math.exp(opts.growthRate * (theta - maxTheta));

    const cx = opts.radialScale * scale * Math.cos(theta);
    const cz = opts.radialScale * scale * Math.sin(theta);
    const cy = opts.spireHeight * (1 - scale);

    // Subtle aperture lip flare near mouth (u > 0.9) + crisp helical shell ridges
    const flare = u > 0.9 ? 1 + Math.pow((u - 0.9) / 0.1, 1.5) * 0.16 : 1;
    const rib = 1 + opts.ribAmp * Math.sin(theta * 5.0) * Math.min(1, u * 2.5);
    const tubeR = opts.apertureRadius * scale * flare * rib;

    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    for (let j = 0; j <= phiSteps; j++) {
      const v = j / phiSteps;
      const phi = v * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);

      const rU = tubeR * cosP * 0.95;
      const rV = tubeR * sinP * 1.08;

      positions.push(cx + rU * cosT, cy + rV, cz + rU * sinT);
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < thetaSteps; i++) {
    for (let j = 0; j < phiSteps; j++) {
      const p00 = i * (phiSteps + 1) + j;
      const p10 = (i + 1) * (phiSteps + 1) + j;
      const p01 = i * (phiSteps + 1) + (j + 1);
      const p11 = (i + 1) * (phiSteps + 1) + (j + 1);

      indices.push(p00, p01, p10);
      indices.push(p01, p11, p10);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

export function buildSpiralConchMesh(
  colorOrOpts: number | ConchVariantOptions = 0xfde68a
): THREE.Group {
  const raw = typeof colorOrOpts === 'number' ? { color: colorOrOpts } : colorOrOpts;
  const opts: Required<ConchVariantOptions> = {
    color: raw.color ?? 0xfde68a,
    lipColor: raw.lipColor ?? 0xfda4af,
    turns: raw.turns ?? 4.4,
    growthRate: raw.growthRate ?? 0.145,
    spireHeight: raw.spireHeight ?? 0.175,
    radialScale: raw.radialScale ?? 0.026,
    apertureRadius: raw.apertureRadius ?? 0.046,
    ribAmp: raw.ribAmp ?? 0.055,
    scale: raw.scale ?? 1.0,
  };

  const conch = new THREE.Group();
  conch.name = 'SpiralConch';

  const shellMat = new THREE.MeshStandardMaterial({
    color: opts.color,
    roughness: 0.38,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const lipMat = new THREE.MeshStandardMaterial({
    color: opts.lipColor,
    roughness: 0.3,
    metalness: 0.06,
  });
  const throatMat = new THREE.MeshStandardMaterial({
    color: 0x7c2d12,
    roughness: 0.75,
  });

  const spiralGeo = buildLogarithmicHelicoSpiralGeometry(opts);
  const spiralMesh = new THREE.Mesh(spiralGeo, shellMat);
  spiralMesh.name = 'HelicoSpiralShell';
  // Lay the shell naturally on its side on the sand
  spiralMesh.rotation.z = Math.PI / 2 - 0.15;
  spiralMesh.position.set(opts.spireHeight * 0.38, opts.apertureRadius * 0.92, 0);
  conch.add(spiralMesh);

  // Rolled flared aperture rim + shadowed inner shell throat (no protruding egg)
  const maxTheta = opts.turns * Math.PI * 2;
  const mouthX = opts.radialScale * Math.cos(maxTheta);
  const mouthZ = opts.radialScale * Math.sin(maxTheta);

  const lipRing = new THREE.Mesh(
    new THREE.TorusGeometry(opts.apertureRadius * 0.96, opts.apertureRadius * 0.16, 10, 22),
    lipMat
  );
  lipRing.name = 'ApertureLip';
  lipRing.scale.set(0.95, 1.08, 0.85);
  lipRing.position.set(mouthX, 0, mouthZ);
  lipRing.rotation.y = -maxTheta;
  spiralMesh.add(lipRing);

  const throat = new THREE.Mesh(
    new THREE.CircleGeometry(opts.apertureRadius * 0.88, 16),
    throatMat
  );
  throat.name = 'ApertureThroat';
  throat.scale.set(0.92, 1.05, 1);
  throat.position.set(mouthX, 0, mouthZ);
  throat.rotation.y = -maxTheta;
  spiralMesh.add(throat);

  conch.scale.setScalar(opts.scale);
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
