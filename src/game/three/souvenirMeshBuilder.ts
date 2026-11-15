import * as THREE from 'three';
import { type SouvenirType } from '../souvenirs';
import { DynamicSandBoardTexture } from './beachTextures';
import { type SandParticle3D } from './beachScene3D';

/**
 * Creates a reusable pool of 60 3D sand & sparkle particles.
 */
export function createParticlePool3D(scene: THREE.Scene): SandParticle3D[] {
  const particles: SandParticle3D[] = [];
  const geo = new THREE.SphereGeometry(0.018, 6, 6);
  const colors = [0xdfb872, 0xc99f57, 0xfde047, 0xfb7185, 0xffedd5];

  for (let i = 0; i < 60; i++) {
    const isSparkle = i % 5 === 2 || i % 5 === 3;
    const color = colors[i % colors.length];
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: isSparkle ? color : 0x000000,
      emissiveIntensity: isSparkle ? 0.45 : 0,
      roughness: isSparkle ? 0.35 : 0.75,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    scene.add(mesh);

    particles.push({
      mesh,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.6,
      active: false,
    });
  }
  return particles;
}

export function updateParticlePool3D(particles: SandParticle3D[], dt: number) {
  for (const p of particles) {
    if (!p.active) continue;
    p.life += dt;
    p.vy -= 4.2 * dt;
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y += p.vy * dt;
    p.mesh.position.z += p.vz * dt;

    const lifeRatio = Math.min(1, p.life / Math.max(p.maxLife, 0.01));
    p.mesh.scale.setScalar(Math.max(0.15, 1 - lifeRatio * 0.75));

    if (p.mesh.position.y < 0.015) {
      p.mesh.position.y = 0.015;
      p.vx *= 0.5;
      p.vz *= 0.5;
    }

    if (p.life >= p.maxLife) {
      p.active = false;
      p.mesh.visible = false;
    }
  }
}

/**
 * Creates the 3D sand board plane and 9 invisible raycast hitboxes.
 */
export function buildSandBoardMeshes(
  scene: THREE.Scene,
  boardTexture: DynamicSandBoardTexture,
  isSoftwareGl: boolean
): { boardPlane: THREE.Mesh; cellBoxes: THREE.Mesh[] } {
  const size = 1.85;
  const geo = new THREE.PlaneGeometry(size, size);
  const mat = new THREE.MeshStandardMaterial({
    map: boardTexture.texture,
    transparent: true,
    roughness: 0.95,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const boardPlane = new THREE.Mesh(geo, mat);
  boardPlane.rotation.x = -Math.PI / 2;
  boardPlane.position.set(0, 0.02, -0.2);
  boardPlane.receiveShadow = !isSoftwareGl;

  const cellBoxes: THREE.Mesh[] = [];
  const step =
    ((boardTexture.size - DynamicSandBoardTexture.PADDING * 2) / 3 / boardTexture.size) * size;
  const hitGeo = new THREE.BoxGeometry(step * 0.96, 0.1, step * 0.96);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  for (let i = 0; i < 9; i++) {
    const { x, y } = boardTexture.getCellCenter(i);
    const worldX = boardPlane.position.x + (x / boardTexture.size - 0.5) * size;
    const worldZ = boardPlane.position.z + (y / boardTexture.size - 0.5) * size;

    const box = new THREE.Mesh(hitGeo, hitMat);
    box.position.set(worldX, 0.05, worldZ);
    box.userData = { cellIndex: i };
    scene.add(box);
    cellBoxes.push(box);
  }

  return { boardPlane, cellBoxes };
}

/**
 * Creates the surging 3D ocean tide wave mesh.
 */
export function buildOceanTideWaveMesh(): THREE.Mesh {
  const waveGeo = new THREE.PlaneGeometry(12, 4, 32, 8);
  const waveMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    roughness: 0.1,
    metalness: 0.2,
  });
  const wave = new THREE.Mesh(waveGeo, waveMat);
  wave.rotation.x = -Math.PI / 2;
  wave.position.set(0, 0.06, -7);
  wave.visible = false;
  return wave;
}

function disposeMaterialResources(mat: THREE.Material) {
  const std = mat as THREE.MeshStandardMaterial & {
    alphaMap?: THREE.Texture | null;
    normalMap?: THREE.Texture | null;
    envMap?: THREE.Texture | null;
    metalnessMap?: THREE.Texture | null;
    aoMap?: THREE.Texture | null;
  };
  std.map?.dispose();
  std.bumpMap?.dispose();
  std.roughnessMap?.dispose();
  std.emissiveMap?.dispose();
  std.alphaMap?.dispose();
  std.normalMap?.dispose();
  std.envMap?.dispose();
  std.metalnessMap?.dispose();
  std.aoMap?.dispose();
  mat.dispose();
}

/**
 * Disposes all geometries, materials, textures, and InstancedMesh GPU resources
 * under a Three.js Object3D hierarchy before clearing it.
 */
export function disposeObject3DResources(root: THREE.Object3D) {
  root.traverse((obj) => {
    const renderable = obj as THREE.Mesh | THREE.Points;
    if (renderable.geometry) {
      renderable.geometry.dispose();
    }
    if (renderable.material) {
      if (Array.isArray(renderable.material)) {
        renderable.material.forEach(disposeMaterialResources);
      } else {
        disposeMaterialResources(renderable.material);
      }
    }
    if (obj instanceof THREE.InstancedMesh) {
      obj.dispose();
    }
  });
}

function buildFishSouvenir(group: THREE.Group) {
  const fishGroup = new THREE.Group();

  // Tapered stylized fish body
  const bodyGeo = new THREE.SphereGeometry(0.2, 22, 18);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.22,
    metalness: 0.56,
  });
  const fishBody = new THREE.Mesh(bodyGeo, bodyMat);
  fishBody.scale.set(1.45, 0.68, 0.44);
  fishGroup.add(fishBody);

  // Pearlescent belly highlight strip
  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 16, 12),
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      roughness: 0.28,
      metalness: 0.35,
    })
  );
  belly.scale.set(1.38, 0.44, 0.38);
  belly.position.set(0.01, -0.048, 0);
  fishGroup.add(belly);

  // Cute stylized mouth/lip at front
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.028, 0.009, 8, 14),
    new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.3, metalness: 0.3 })
  );
  mouth.rotation.y = Math.PI / 2;
  mouth.position.set(0.285, -0.01, 0);
  fishGroup.add(mouth);

  // Overlapping iridescent scales along both flanks using InstancedMesh
  const scaleColors = [0x22d3ee, 0x67e8f9, 0xa5f3fc, 0x38bdf8, 0x5eead4];
  const scaleGeo = new THREE.CircleGeometry(0.031, 10);
  const scaleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.72,
    roughness: 0.16,
    emissive: 0x0891b2,
    emissiveIntensity: 0.15,
    side: THREE.DoubleSide,
  });
  const rowConfigs = [
    { y: 0.048, count: 5, xStart: 0.08, xStep: 0.056, zScale: 0.72 },
    { y: 0.0, count: 6, xStart: 0.1, xStep: 0.055, zScale: 0.96 },
    { y: -0.046, count: 5, xStart: 0.07, xStep: 0.055, zScale: 0.74 },
  ];
  const totalScales = rowConfigs.reduce((acc, r) => acc + r.count * 2, 0);
  const scalesMesh = new THREE.InstancedMesh(scaleGeo, scaleMat, totalScales);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let instanceIdx = 0;

  for (const side of [-1, 1]) {
    rowConfigs.forEach((row, rowIdx) => {
      const stagger = rowIdx % 2 === 1 ? -0.025 : 0;
      for (let i = 0; i < row.count; i++) {
        const x = row.xStart - i * row.xStep + stagger;
        const normX = THREE.MathUtils.clamp(x / 0.28, -0.95, 0.95);
        const bodyHalfWidth = Math.sqrt(Math.max(0.04, 1 - normX * normX)) * 0.088 * row.zScale;

        dummy.position.set(x, row.y, side * (bodyHalfWidth + 0.004));
        dummy.rotation.set(0, side * -normX * 0.38, 0);
        dummy.scale.set(1, 0.92, 1);
        dummy.updateMatrix();
        scalesMesh.setMatrixAt(instanceIdx, dummy.matrix);

        color.setHex(scaleColors[(instanceIdx + rowIdx) % scaleColors.length]);
        scalesMesh.setColorAt(instanceIdx, color);
        instanceIdx++;
      }
    });
  }
  scalesMesh.instanceMatrix.needsUpdate = true;
  if (scalesMesh.instanceColor) scalesMesh.instanceColor.needsUpdate = true;
  fishGroup.add(scalesMesh);

  // Layered forked caudal tail fin
  const tailPrimaryMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.28,
    metalness: 0.35,
  });
  const tailTipMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    roughness: 0.22,
    metalness: 0.3,
    transparent: true,
    opacity: 0.86,
  });

  [-1, 1].forEach((dir) => {
    const lobe = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 6), tailPrimaryMat);
    lobe.scale.set(1, 1, 0.25);
    lobe.position.set(-0.33, dir * 0.065, 0);
    lobe.rotation.z = dir > 0 ? Math.PI * 0.34 : Math.PI * 0.66;
    fishGroup.add(lobe);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.12, 6), tailTipMat);
    tip.scale.set(1, 1, 0.22);
    tip.position.set(-0.38, dir * 0.1, 0);
    tip.rotation.z = dir > 0 ? Math.PI * 0.34 : Math.PI * 0.66;
    fishGroup.add(tip);
  });

  // Layered dorsal fin
  const dorsalBase = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.16, 5), tailPrimaryMat);
  dorsalBase.scale.set(1.2, 1, 0.22);
  dorsalBase.position.set(-0.02, 0.16, 0);
  dorsalBase.rotation.z = 0.28;
  fishGroup.add(dorsalBase);

  const dorsalCrest = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 5), tailTipMat);
  dorsalCrest.scale.set(1.15, 1, 0.18);
  dorsalCrest.position.set(-0.045, 0.185, 0);
  dorsalCrest.rotation.z = 0.38;
  fishGroup.add(dorsalCrest);

  // Paired pectoral fins + small ventral fin
  [-1, 1].forEach((side) => {
    const pectoral = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.13, 5), tailTipMat);
    pectoral.scale.set(1, 1, 0.2);
    pectoral.position.set(0.06, -0.025, side * 0.092);
    pectoral.rotation.z = Math.PI * 0.62;
    pectoral.rotation.y = side * -0.45;
    fishGroup.add(pectoral);
  });

  const ventral = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 4), tailPrimaryMat);
  ventral.scale.set(1, 1, 0.22);
  ventral.position.set(-0.07, -0.13, 0);
  ventral.rotation.z = Math.PI - 0.35;
  fishGroup.add(ventral);

  // Curved gill arcs + expressive glossy eyes with catchlights on BOTH sides
  const gillMat = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.35 });
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.15 });
  const catchlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.45,
    roughness: 0.1,
  });

  [-1, 1].forEach((side) => {
    const gill = new THREE.Mesh(
      new THREE.TorusGeometry(0.055, 0.008, 8, 14, Math.PI * 0.72),
      gillMat
    );
    gill.position.set(0.115, 0.0, side * 0.078);
    gill.rotation.z = -Math.PI * 0.36;
    gill.rotation.y = side * 0.2;
    fishGroup.add(gill);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), scleraMat);
    sclera.position.set(0.185, 0.044, side * 0.066);
    fishGroup.add(sclera);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.023, 10, 10), pupilMat);
    pupil.position.set(0.195, 0.044, side * 0.084);
    fishGroup.add(pupil);

    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 8), catchlightMat);
    catchlight.position.set(0.205, 0.055, side * 0.098);
    fishGroup.add(catchlight);
  });

  group.add(fishGroup);
}

function buildKittenSouvenir(group: THREE.Group) {
  const kittenGroup = new THREE.Group();

  // Fluted scallop shell cradle
  const shellMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    roughness: 0.38,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });
  const shellBowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 22, 14, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52),
    shellMat
  );
  shellBowl.scale.set(1.18, 0.48, 1.15);
  shellBowl.position.set(0, 0.04, 0);
  kittenGroup.add(shellBowl);

  // Radial fluted shell ribs
  const ribMat = new THREE.MeshStandardMaterial({ color: 0xfed7aa, roughness: 0.42 });
  for (let i = -4; i <= 4; i++) {
    const angle = i * 0.24;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.022, 0.27, 8), ribMat);
    rib.rotation.x = Math.PI / 2;
    rib.rotation.z = -angle;
    rib.position.set(Math.sin(angle) * 0.14, -0.02, Math.cos(angle) * 0.12 - 0.04);
    kittenGroup.add(rib);
  }

  // Soft pastel shell cushion
  const cushion = new THREE.Mesh(
    new THREE.SphereGeometry(0.19, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xfecdd3, roughness: 0.85 })
  );
  cushion.scale.set(1.12, 0.34, 1.05);
  cushion.position.set(0, 0.01, 0.01);
  kittenGroup.add(cushion);

  // Kitten body & cream belly patch
  const furMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.78 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.82 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.55 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 14), furMat);
  body.scale.set(1.02, 0.9, 1.15);
  body.position.set(0, 0.075, -0.02);
  kittenGroup.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 12), creamMat);
  belly.scale.set(0.95, 0.85, 0.9);
  belly.position.set(0, 0.07, 0.055);
  kittenGroup.add(belly);

  // Curled paws resting on shell rim with pink toe-bean accents
  [-1, 1].forEach((side) => {
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), creamMat);
    paw.scale.set(0.9, 0.72, 1.2);
    paw.position.set(side * 0.072, 0.065, 0.135);
    kittenGroup.add(paw);

    const toeBean = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), pinkMat);
    toeBean.position.set(side * 0.072, 0.068, 0.175);
    kittenGroup.add(toeBean);
  });

  // Curled tail wrapping around the right side
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.03, 0.05, -0.13),
    new THREE.Vector3(0.14, 0.065, -0.11),
    new THREE.Vector3(0.17, 0.08, 0.02),
    new THREE.Vector3(0.125, 0.095, 0.12),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 14, 0.024, 8, false), furMat);
  kittenGroup.add(tail);

  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), creamMat);
  tailTip.position.set(0.125, 0.095, 0.12);
  kittenGroup.add(tailTip);

  // Rounded head & cheek puffs
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.132, 18, 16), furMat);
  head.scale.set(1.05, 0.96, 1.0);
  head.position.set(0, 0.195, 0.045);
  kittenGroup.add(head);

  [-1, 1].forEach((side) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 10), creamMat);
    cheek.scale.set(1.1, 0.85, 0.85);
    cheek.position.set(side * 0.052, 0.162, 0.13);
    kittenGroup.add(cheek);
  });

  // Pointed cat ears with pink inner ear detail
  const earOuterMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.72 });
  [-1, 1].forEach((side) => {
    const outerEar = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.105, 10), earOuterMat);
    outerEar.position.set(side * 0.084, 0.305, 0.03);
    outerEar.rotation.z = side * -0.28;
    outerEar.rotation.x = 0.14;
    kittenGroup.add(outerEar);

    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.068, 10), pinkMat);
    innerEar.position.set(side * 0.082, 0.298, 0.046);
    innerEar.rotation.z = side * -0.28;
    innerEar.rotation.x = 0.14;
    kittenGroup.add(innerEar);
  });

  // Big glossy eyes with dual catchlights
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.08, metalness: 0.15 });
  const sparkleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.5,
    roughness: 0.1,
  });

  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.031, 12, 12), eyeMat);
    eye.position.set(side * 0.052, 0.205, 0.152);
    kittenGroup.add(eye);

    const catchlightMain = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), sparkleMat);
    catchlightMain.position.set(side * 0.044, 0.217, 0.178);
    kittenGroup.add(catchlightMain);

    const catchlightSub = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 6, 6), sparkleMat);
    catchlightSub.position.set(side * 0.06, 0.195, 0.178);
    kittenGroup.add(catchlightSub);
  });

  // Tiny pink nose
  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(0.016, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.35 })
  );
  nose.scale.set(1.2, 0.85, 0.85);
  nose.position.set(0, 0.175, 0.176);
  kittenGroup.add(nose);

  // Delicate whiskers (3 per cheek)
  const whiskerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  const whiskerGeo = new THREE.CylinderGeometry(0.0024, 0.0014, 0.105, 6);
  [-1, 1].forEach((side) => {
    [-0.18, 0, 0.18].forEach((tilt, idx) => {
      const whisker = new THREE.Mesh(whiskerGeo, whiskerMat);
      whisker.position.set(side * 0.098, 0.168 + (idx - 1) * 0.011, 0.148);
      whisker.rotation.z = Math.PI / 2 + side * tilt;
      whisker.rotation.y = side * -0.22;
      kittenGroup.add(whisker);
    });
  });

  group.add(kittenGroup);
}

function buildBoneSouvenir(group: THREE.Group) {
  const boneGroup = new THREE.Group();
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    roughness: 0.4,
    metalness: 0.06,
  });
  const creaseMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    roughness: 0.55,
  });

  // Flared hourglass shaft via LatheGeometry
  const lathePoints = [
    new THREE.Vector2(0.068, -0.185),
    new THREE.Vector2(0.052, -0.12),
    new THREE.Vector2(0.041, 0.0),
    new THREE.Vector2(0.052, 0.12),
    new THREE.Vector2(0.068, 0.185),
  ];
  const shaftGeo = new THREE.LatheGeometry(lathePoints, 16);
  const shaft = new THREE.Mesh(shaftGeo, boneMat);
  shaft.rotation.z = Math.PI / 2;
  boneGroup.add(shaft);

  // Sculpted asymmetric condyle lobes + subtle joint crease rings at both ends
  const condyleGeo = new THREE.SphereGeometry(0.068, 14, 12);
  [-1, 1].forEach((endDir) => {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.01, 8, 16), creaseMat);
    collar.rotation.y = Math.PI / 2;
    collar.position.set(endDir * 0.165, 0, 0);
    boneGroup.add(collar);

    const upperLobe = new THREE.Mesh(condyleGeo, boneMat);
    upperLobe.scale.set(1.12, 1.05, 0.96);
    upperLobe.position.set(endDir * 0.215, 0.052, 0.014);
    boneGroup.add(upperLobe);

    const lowerLobe = new THREE.Mesh(condyleGeo, boneMat);
    lowerLobe.scale.set(1.04, 0.96, 1.02);
    lowerLobe.position.set(endDir * 0.205, -0.048, -0.016);
    boneGroup.add(lowerLobe);
  });

  // Stylized coral-orange ribbon collar around center for sand contrast
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
  const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.011, 8, 16), ribbonMat);
  ribbon.rotation.y = Math.PI / 2;
  boneGroup.add(ribbon);

  [-1, 1].forEach((side) => {
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.055, 6), ribbonMat);
    tail.position.set(side * 0.02, 0.052, 0.028);
    tail.rotation.z = side * -0.45;
    tail.rotation.x = 0.35;
    boneGroup.add(tail);
  });

  group.add(boneGroup);
}

/**
 * Populates a THREE.Group with the procedural 3D souvenir mesh for a given SouvenirType.
 */
export function populateSouvenirGroup(group: THREE.Group, type: SouvenirType) {
  disposeObject3DResources(group);
  group.clear();
  group.position.set(0, 0.15, -0.2);

  if (type === 'fish') {
    buildFishSouvenir(group);
  } else if (type === 'kitten') {
    buildKittenSouvenir(group);
  } else {
    buildBoneSouvenir(group);
  }
}
