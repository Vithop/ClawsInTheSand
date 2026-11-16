import * as THREE from 'three';

export interface BeachPropsHandle {
  beachBall: THREE.Group;
  sandcastleFlag: THREE.Mesh;
  sunDiscMesh: THREE.Mesh;
  sunDiscMat: THREE.MeshBasicMaterial;
  moonMesh: THREE.Mesh;
  moonMat: THREE.MeshBasicMaterial;
  starsMat: THREE.PointsMaterial;
  octopus: THREE.Group;
  shark: THREE.Group;
  volleyball: THREE.Group;
}

/**
 * Populates the coastal cove with palm trees, a playful beach ball, sandcastle,
 * starfish, spiral conches, water volleyball (octopus vs shark), and sky celestials.
 */
export function populateBeachProps(scene: THREE.Scene): BeachPropsHandle {
  // Palm Trees on the sandy beach behind the cat
  addPalmTree(scene, -3.4, 2.8);
  addPalmTree(scene, -5.6, 3.6);
  addPalmTree(scene, 3.4, 2.8);
  addPalmTree(scene, 5.6, 3.6);

  // Decorative Starfish & Sculpted Spiral Conches around the sand board perimeter
  addStarfish(scene, -1.16, -0.35, 0xf97316, 0.2);
  addStarfish(scene, 1.18, 0.22, 0xf43f5e, -0.5);
  addSpiralConch(scene, -1.12, 0.38, 0xfde68a, 0.4);
  addSpiralConch(scene, 1.14, -0.8, 0xfecdd3, -0.8);
  addSpiralConch(scene, -1.32, -0.95, 0xfdba74, 1.1);

  // Playground Beach Ball & Turreted Sandcastle
  const beachBall = buildBeachBallMesh();
  beachBall.position.set(-1.38, 0.22, -1.25);
  scene.add(beachBall);

  const { castle, flagMesh } = buildSandcastleMesh();
  castle.position.set(1.48, 0, -1.42);
  castle.rotation.y = -0.35;
  scene.add(castle);

  // Horizon Sunset Sun Disc, Starlight Moon, and Twinkling Starfield
  const sunDiscMat = new THREE.MeshBasicMaterial({
    color: 0xfdba74,
    transparent: true,
    opacity: 0,
    fog: false,
  });
  const sunDiscMesh = new THREE.Mesh(new THREE.CircleGeometry(2.6, 32), sunDiscMat);
  sunDiscMesh.position.set(-4.5, 4.2, -32);
  sunDiscMesh.visible = false;
  scene.add(sunDiscMesh);

  const moonMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0,
    fog: false,
  });
  const moonMesh = new THREE.Mesh(new THREE.CircleGeometry(1.5, 28), moonMat);
  moonMesh.position.set(5.2, 6.2, -31);
  moonMesh.visible = false;
  scene.add(moonMesh);

  const starsMat = new THREE.PointsMaterial({
    color: 0xf0f9ff,
    size: 0.16,
    transparent: true,
    opacity: 0,
    fog: false,
    sizeAttenuation: true,
  });
  const stars = buildStarfieldPoints(starsMat);
  scene.add(stars);

  // Octopus & Shark playing beach volleyball in the water
  const octopus = buildOctopusMesh();
  octopus.position.set(-2.2, 0.05, -5.2);
  scene.add(octopus);

  const shark = buildSharkMesh();
  shark.position.set(2.2, 0.05, -5.2);
  scene.add(shark);

  const volleyballNet = buildVolleyballNetMesh();
  volleyballNet.position.set(0, 0, -5.2);
  scene.add(volleyballNet);

  const volleyball = buildVolleyballMesh();
  volleyball.position.set(0, 1.2, -5.2);
  scene.add(volleyball);

  return {
    beachBall,
    sandcastleFlag: flagMesh,
    sunDiscMesh,
    sunDiscMat,
    moonMesh,
    moonMat,
    starsMat,
    octopus,
    shark,
    volleyball,
  };
}

/**
 * Updates subtle ambient motion for playground props and time-of-day sky celestials.
 */
export function updateBeachProps(
  props: BeachPropsHandle,
  totalTime: number,
  sunsetFactor: number,
  starlightFactor: number,
  ballBounceProgress = 0
) {
  const bounceHop =
    ballBounceProgress > 0 ? Math.abs(Math.sin(ballBounceProgress * Math.PI * 2.5)) * 0.28 : 0;
  const spinBoost = ballBounceProgress > 0 ? Math.sin(ballBounceProgress * Math.PI) * 1.4 : 0;

  props.beachBall.rotation.z = Math.sin(totalTime * 1.1) * 0.12 + spinBoost;
  props.beachBall.rotation.x = Math.cos(totalTime * 0.9) * 0.08 + spinBoost * 0.5;
  props.beachBall.position.y =
    0.22 + Math.abs(Math.sin(totalTime * 1.4)) * 0.025 + bounceHop;

  props.sandcastleFlag.rotation.y = Math.sin(totalTime * 4.5) * 0.22;

  props.sunDiscMat.opacity = sunsetFactor * 0.92;
  props.sunDiscMesh.visible = sunsetFactor > 0.02;
  props.sunDiscMesh.position.y = 3.2 + sunsetFactor * 1.2;

  props.moonMat.opacity = starlightFactor * 0.95;
  props.moonMesh.visible = starlightFactor > 0.02;

  const twinkle = 0.8 + Math.sin(totalTime * 2.2) * 0.2;
  props.starsMat.opacity = starlightFactor * 0.9 * twinkle;

  // Octopus vs Shark water volleyball rally
  const rallyT = totalTime * 1.8;
  const ballX = Math.sin(rallyT) * 2.0;
  const ballY = 0.75 + Math.abs(Math.cos(rallyT)) * 1.15;
  props.volleyball.position.set(ballX, ballY, -5.2);
  props.volleyball.rotation.z -= 0.06;
  props.volleyball.rotation.x += 0.04;

  props.octopus.position.y = 0.05 + Math.max(0, -Math.sin(rallyT)) * 0.25;
  props.octopus.rotation.z = Math.sin(totalTime * 3.0) * 0.08;
  const tentacles = props.octopus.userData.tentacles as
    | Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number }>
    | undefined;
  if (tentacles) {
    for (const t of tentacles) {
      t.mesh.rotation.x = t.baseX + Math.sin(totalTime * 5.2 + t.phase) * 0.28;
      t.mesh.rotation.z = t.baseZ + Math.cos(totalTime * 4.6 + t.phase) * 0.28;
    }
  }

  props.shark.position.y = 0.05 + Math.max(0, Math.sin(rallyT)) * 0.28;
  props.shark.rotation.z = Math.cos(totalTime * 2.6) * 0.07;
  props.shark.rotation.y = Math.sin(totalTime * 2.2) * 0.08;
}

export function buildPalmTreeMesh(leanDir = 1): THREE.Group {
  const tree = new THREE.Group();
  tree.name = 'PalmTree';

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 4.5, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.name = 'Trunk';
  trunk.position.set(0, 2.2, 0);
  trunk.rotation.z = leanDir > 0 ? -0.15 : 0.15;
  tree.add(trunk);

  const frondMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
  for (let i = 0; i < 7; i++) {
    const frondGeo = new THREE.ConeGeometry(0.45, 2.2, 4);
    frondGeo.scale(1.2, 1, 0.2);
    const frond = new THREE.Mesh(frondGeo, frondMat);
    frond.name = `Frond_${i + 1}`;
    const angle = (i / 7) * Math.PI * 2;
    frond.position.set(Math.cos(angle) * 0.8, 4.4, Math.sin(angle) * 0.8);
    frond.rotation.set(Math.sin(angle) * 0.8, angle, Math.cos(angle) * 0.8);
    tree.add(frond);
  }

  return tree;
}

function addPalmTree(scene: THREE.Scene, x: number, z: number) {
  const tree = buildPalmTreeMesh(x > 0 ? 1 : -1);
  tree.position.set(x, 0, z);
  scene.add(tree);
}

export function buildStarfishMesh(color = 0xf97316): THREE.Group {
  const star = new THREE.Group();
  star.name = 'Starfish';
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
  for (let i = 0; i < 5; i++) {
    const armGeo = new THREE.ConeGeometry(0.04, 0.14, 5);
    armGeo.rotateX(Math.PI / 2);
    const arm = new THREE.Mesh(armGeo, mat);
    arm.name = `Arm_${i + 1}`;
    const ang = (i / 5) * Math.PI * 2;
    arm.position.set(Math.sin(ang) * 0.05, 0, Math.cos(ang) * 0.05);
    arm.rotation.y = ang;
    star.add(arm);
  }
  return star;
}

function addStarfish(scene: THREE.Scene, x: number, z: number, color: number, rotY: number) {
  const star = buildStarfishMesh(color);
  star.position.set(x, 0.02, z);
  star.rotation.y = rotY;
  scene.add(star);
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

function addSpiralConch(
  scene: THREE.Scene,
  x: number,
  z: number,
  color: number,
  rotY: number
) {
  const conch = buildSpiralConchMesh(color);
  conch.position.set(x, 0.032, z);
  conch.rotation.y = rotY;
  scene.add(conch);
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

export function buildSandcastleMesh(): { castle: THREE.Group; flagMesh: THREE.Mesh } {
  const castle = new THREE.Group();
  castle.name = 'Sandcastle';
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd9ae68, roughness: 0.92 });

  // Central keep
  const keep = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.34, 10), sandMat);
  keep.name = 'CentralKeep';
  keep.position.y = 0.17;
  castle.add(keep);

  // Corner turrets
  const turretOffsets = [
    [-0.17, -0.15],
    [0.17, -0.15],
    [-0.17, 0.15],
    [0.17, 0.15],
  ];
  turretOffsets.forEach(([tx, tz], idx) => {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.24, 8), sandMat);
    tower.name = `Turret_${idx + 1}`;
    tower.position.set(tx, 0.12, tz);
    castle.add(tower);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(0.082, 0.1, 8),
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

  return { castle, flagMesh };
}

function buildStarfieldPoints(starsMat: THREE.PointsMaterial): THREE.Points {
  const count = 140;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 44;
    positions[i * 3 + 1] = 3.5 + Math.random() * 14;
    positions[i * 3 + 2] = -22 - Math.random() * 14;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return new THREE.Points(geo, starsMat);
}

export function buildOctopusMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Octopus';
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, roughness: 0.45 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), bodyMat);
  head.name = 'Head';
  head.position.y = 0.28;
  group.add(head);

  for (const side of [-1, 1]) {
    const label = side < 0 ? 'Left' : 'Right';
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), eyeWhiteMat);
    eye.name = `Eye_${label}`;
    eye.position.set(side * 0.14, 0.3, 0.26);
    group.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), pupilMat);
    pupil.name = `Pupil_${label}`;
    pupil.position.set(side * 0.14, 0.3, 0.31);
    group.add(pupil);
  }

  const tentacles: Array<{ mesh: THREE.Mesh; baseX: number; baseZ: number; phase: number }> = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const tentacleGeo = new THREE.CylinderGeometry(0.05, 0.015, 0.48, 8);
    tentacleGeo.translate(0, -0.2, 0);
    const tentacle = new THREE.Mesh(tentacleGeo, bodyMat);
    tentacle.name = `Tentacle_${i + 1}`;
    tentacle.position.set(Math.cos(angle) * 0.22, 0.14, Math.sin(angle) * 0.22);
    const baseX = Math.sin(angle) * 0.75;
    const baseZ = -Math.cos(angle) * 0.75;
    tentacle.rotation.set(baseX, 0, baseZ);
    group.add(tentacle);
    tentacles.push({ mesh: tentacle, baseX, baseZ, phase: i * 0.8 });
  }
  group.userData.tentacles = tentacles;

  return group;
}

export function buildSharkMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Shark';
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.38 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.6 });
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });

  // Streamlined body + white countershaded belly
  const bodyGeo = new THREE.SphereGeometry(0.34, 18, 14);
  bodyGeo.scale(1.7, 0.78, 0.85);
  const body = new THREE.Mesh(bodyGeo, skinMat);
  body.name = 'Body';
  body.position.y = 0.24;
  group.add(body);

  const bellyGeo = new THREE.SphereGeometry(0.31, 16, 12);
  bellyGeo.scale(1.65, 0.52, 0.78);
  const belly = new THREE.Mesh(bellyGeo, bellyMat);
  belly.name = 'WhiteBelly';
  belly.position.set(-0.02, 0.13, 0);
  group.add(belly);

  // First (main) dorsal fin
  const dorsal1 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 4), skinMat);
  dorsal1.name = 'DorsalFin_Main';
  dorsal1.position.set(0.02, 0.56, 0);
  dorsal1.rotation.z = -0.28;
  group.add(dorsal1);

  // Second (rear) dorsal fin
  const dorsal2 = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 4), skinMat);
  dorsal2.name = 'DorsalFin_Rear';
  dorsal2.position.set(0.36, 0.42, 0);
  dorsal2.rotation.z = -0.35;
  group.add(dorsal2);

  // Pectoral & Pelvic fins (left & right)
  for (const side of [-1, 1]) {
    const label = side < 0 ? 'Left' : 'Right';
    const pectoral = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 4), skinMat);
    pectoral.name = `PectoralFin_${label}`;
    pectoral.position.set(-0.08, 0.14, side * 0.28);
    pectoral.rotation.x = side * 1.15;
    pectoral.rotation.z = -0.35;
    group.add(pectoral);

    // Pelvic fins (smaller, further back)
    const pelvic = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 4), skinMat);
    pelvic.name = `PelvicFin_${label}`;
    pelvic.position.set(0.22, 0.11, side * 0.18);
    pelvic.rotation.x = side * 1.1;
    pelvic.rotation.z = -0.4;
    group.add(pelvic);
  }

  // Anal fin
  const anal = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.15, 4), skinMat);
  anal.name = 'AnalFin';
  anal.position.set(0.38, 0.1, 0);
  anal.rotation.z = Math.PI - 0.35;
  group.add(anal);

  // Forked caudal (tail) fin: upper + lower lobes
  const tailUpper = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 4), skinMat);
  tailUpper.name = 'CaudalFin_Upper';
  tailUpper.position.set(0.62, 0.36, 0);
  tailUpper.rotation.z = -0.55;
  group.add(tailUpper);

  const tailLower = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 4), skinMat);
  tailLower.name = 'CaudalFin_Lower';
  tailLower.position.set(0.6, 0.16, 0);
  tailLower.rotation.z = Math.PI + 0.55;
  group.add(tailLower);

  // Mouth + sharp white teeth
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.22), mouthMat);
  mouth.name = 'Mouth';
  mouth.position.set(-0.46, 0.17, 0);
  group.add(mouth);

  for (let i = -2; i <= 2; i++) {
    const upperTooth = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.045, 4), toothMat);
    upperTooth.name = `UpperTooth_${i + 3}`;
    upperTooth.position.set(-0.52, 0.19, i * 0.042);
    upperTooth.rotation.z = Math.PI;
    group.add(upperTooth);

    const lowerTooth = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.04, 4), toothMat);
    lowerTooth.name = `LowerTooth_${i + 3}`;
    lowerTooth.position.set(-0.51, 0.145, i * 0.042);
    group.add(lowerTooth);
  }

  // Eyes
  for (const side of [-1, 1]) {
    const label = side < 0 ? 'Left' : 'Right';
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), pupilMat);
    eye.name = `Eye_${label}`;
    eye.position.set(-0.38, 0.29, side * 0.19);
    group.add(eye);
  }

  return group;
}

export function buildVolleyballNetMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'VolleyballNet';
  const postMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 });
  const netMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.8,
    wireframe: true,
  });

  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 8), postMat);
    post.name = side < 0 ? 'NetPost_Left' : 'NetPost_Right';
    post.position.set(0, 0.55, side * 0.65);
    group.add(post);
  }

  const netBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 1.3), netMat);
  netBar.name = 'NetMesh';
  netBar.position.set(0, 0.85, 0);
  group.add(netBar);

  return group;
}

export function buildVolleyballMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Volleyball';
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.35 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 });

  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 14), ballMat);
  sphere.name = 'BallSphere';
  group.add(sphere);

  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.015, 6, 18), stripeMat);
  stripe.name = 'BallStripe';
  group.add(stripe);

  return group;
}
