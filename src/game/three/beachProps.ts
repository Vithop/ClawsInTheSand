import * as THREE from 'three';

export interface BeachPropsHandle {
  beachBall: THREE.Group;
  sandcastleFlag: THREE.Mesh;
  sunDiscMesh: THREE.Mesh;
  sunDiscMat: THREE.MeshBasicMaterial;
  moonMesh: THREE.Mesh;
  moonMat: THREE.MeshBasicMaterial;
  starsMat: THREE.PointsMaterial;
}

/**
 * Populates the coastal cove with palm trees, a playful beach ball, sandcastle,
 * starfish, spiral conches, and sky celestials (sunset disc, moon, starfield).
 */
export function populateBeachProps(scene: THREE.Scene): BeachPropsHandle {
  // Palm Trees framing the tropical cove within standard viewports
  addPalmTree(scene, -3.1, -4.0);
  addPalmTree(scene, -5.8, -5.2);
  addPalmTree(scene, 3.1, -4.2);
  addPalmTree(scene, 5.8, -5.5);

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

  return {
    beachBall,
    sandcastleFlag: flagMesh,
    sunDiscMesh,
    sunDiscMat,
    moonMesh,
    moonMat,
    starsMat,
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
}

function addPalmTree(scene: THREE.Scene, x: number, z: number) {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 4.5, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.set(0, 2.2, 0);
  trunk.rotation.z = x > 0 ? -0.15 : 0.15;
  tree.add(trunk);

  const frondMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
  for (let i = 0; i < 7; i++) {
    const frondGeo = new THREE.ConeGeometry(0.45, 2.2, 4);
    frondGeo.scale(1.2, 1, 0.2);
    const frond = new THREE.Mesh(frondGeo, frondMat);
    const angle = (i / 7) * Math.PI * 2;
    frond.position.set(Math.cos(angle) * 0.8, 4.4, Math.sin(angle) * 0.8);
    frond.rotation.set(Math.sin(angle) * 0.8, angle, Math.cos(angle) * 0.8);
    tree.add(frond);
  }

  scene.add(tree);
}

function addStarfish(scene: THREE.Scene, x: number, z: number, color: number, rotY: number) {
  const star = new THREE.Group();
  star.position.set(x, 0.02, z);
  star.rotation.y = rotY;
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
  for (let i = 0; i < 5; i++) {
    const armGeo = new THREE.ConeGeometry(0.04, 0.14, 5);
    armGeo.rotateX(Math.PI / 2);
    const arm = new THREE.Mesh(armGeo, mat);
    const ang = (i / 5) * Math.PI * 2;
    arm.position.set(Math.sin(ang) * 0.05, 0, Math.cos(ang) * 0.05);
    arm.rotation.y = ang;
    star.add(arm);
  }
  scene.add(star);
}

function addSpiralConch(
  scene: THREE.Scene,
  x: number,
  z: number,
  color: number,
  rotY: number
) {
  const conch = new THREE.Group();
  conch.position.set(x, 0.032, z);
  conch.rotation.y = rotY;

  const shellMat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.08 });
  const bodyGeo = new THREE.SphereGeometry(0.068, 12, 10);
  bodyGeo.scale(1.2, 0.72, 0.85);
  conch.add(new THREE.Mesh(bodyGeo, shellMat));

  const spireMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.5,
  });
  for (let i = 1; i <= 3; i++) {
    const r = 0.052 - i * 0.012;
    const whorl = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), i % 2 === 0 ? spireMat : shellMat);
    whorl.position.set(0.04 + i * 0.028, 0.005 * i, 0);
    whorl.scale.set(1.1, 0.8, 0.8);
    conch.add(whorl);
  }

  scene.add(conch);
}

function buildBeachBallMesh(): THREE.Group {
  const ball = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 16), whiteMat);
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
    ball.add(new THREE.Mesh(bandGeo, bandMat));
  });

  const capGeo = new THREE.CircleGeometry(0.055, 12);
  const capMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.3 });
  const topCap = new THREE.Mesh(capGeo, capMat);
  topCap.position.y = 0.242;
  topCap.rotation.x = -Math.PI / 2;
  ball.add(topCap);

  return ball;
}

function buildSandcastleMesh(): { castle: THREE.Group; flagMesh: THREE.Mesh } {
  const castle = new THREE.Group();
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd9ae68, roughness: 0.92 });

  // Central keep
  const keep = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.34, 10), sandMat);
  keep.position.y = 0.17;
  castle.add(keep);

  // Corner turrets
  const turretOffsets = [
    [-0.17, -0.15],
    [0.17, -0.15],
    [-0.17, 0.15],
    [0.17, 0.15],
  ];
  turretOffsets.forEach(([tx, tz]) => {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.24, 8), sandMat);
    tower.position.set(tx, 0.12, tz);
    castle.add(tower);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(0.082, 0.1, 8),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 })
    );
    roof.position.set(tx, 0.28, tz);
    castle.add(roof);
  });

  // Flagpole & coral pennant
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.009, 0.25, 6),
    new THREE.MeshStandardMaterial({ color: 0x78350f })
  );
  pole.position.set(0, 0.45, 0);
  castle.add(pole);

  const flagGeo = new THREE.PlaneGeometry(0.13, 0.075);
  flagGeo.translate(0.065, 0, 0);
  const flagMesh = new THREE.Mesh(
    flagGeo,
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide })
  );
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
