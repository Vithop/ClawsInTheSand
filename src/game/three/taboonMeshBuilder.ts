import * as THREE from 'three';
import {
  createRingedTailTexture,
  createSpottedTabbyHeadTexture,
  createSpottedTabbyLimbTexture,
  createSpottedTabbyTorsoTexture,
  createTaboonFurBumpTexture,
} from './taboonFurTexture';

export interface TaboonMaterials {
  torsoMat: THREE.MeshStandardMaterial;
  limbMat: THREE.MeshStandardMaterial;
  headMat: THREE.MeshStandardMaterial;
  tailMat: THREE.MeshStandardMaterial;
  solidFurMat: THREE.MeshStandardMaterial;
  buffMat: THREE.MeshStandardMaterial;
  creamMat: THREE.MeshStandardMaterial;
  spotMat: THREE.MeshStandardMaterial;
  pinkMat: THREE.MeshStandardMaterial;
  irisMat: THREE.MeshStandardMaterial;
  darkMat: THREE.MeshStandardMaterial;
  whiteMat: THREE.MeshBasicMaterial;
  clawMat: THREE.MeshStandardMaterial;
  whiskerMat: THREE.MeshStandardMaterial;
}

export interface BuiltTaboonTorso {
  torsoGroup: THREE.Group;
  tailBase: THREE.Group;
  tailMid1: THREE.Group;
  tailMid2: THREE.Group;
  tailTip: THREE.Group;
}

export interface BuiltTaboonHead {
  neckGroup: THREE.Group;
  headGroup: THREE.Group;
  leftEar: THREE.Group;
  rightEar: THREE.Group;
  jawGroup: THREE.Group;
  mouthAnchor: THREE.Object3D;
}

export function createTaboonMaterials(): TaboonMaterials {
  const bumpMap = createTaboonFurBumpTexture(256);
  const torsoMap = createSpottedTabbyTorsoTexture(512, 512);
  const limbMap = createSpottedTabbyLimbTexture(256);
  const headMap = createSpottedTabbyHeadTexture(256);
  const tailMap = createRingedTailTexture(256);

  const torsoMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: torsoMap,
    bumpMap,
    bumpScale: 0.008,
    roughness: 0.86,
    metalness: 0.02,
  });

  const limbMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: limbMap,
    bumpMap,
    bumpScale: 0.006,
    roughness: 0.86,
    metalness: 0.02,
  });

  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: headMap,
    bumpMap,
    bumpScale: 0.006,
    roughness: 0.84,
    metalness: 0.02,
  });

  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tailMap,
    bumpMap,
    bumpScale: 0.006,
    roughness: 0.86,
    metalness: 0.02,
  });

  const solidFurMat = new THREE.MeshStandardMaterial({
    color: 0xd89b56,
    bumpMap,
    bumpScale: 0.006,
    roughness: 0.85,
    metalness: 0.02,
  });

  const buffMat = new THREE.MeshStandardMaterial({
    color: 0xe6b980,
    roughness: 0.84,
    metalness: 0.02,
  });

  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xf6e6ce,
    roughness: 0.82,
    metalness: 0.02,
  });

  const spotMat = new THREE.MeshStandardMaterial({
    color: 0x3e200d,
    roughness: 0.88,
    metalness: 0.02,
  });

  const pinkMat = new THREE.MeshStandardMaterial({
    color: 0xf4728c,
    roughness: 0.45,
    metalness: 0.03,
  });

  const irisMat = new THREE.MeshStandardMaterial({
    color: 0x84cc16,
    emissive: 0x365314,
    emissiveIntensity: 0.25,
    roughness: 0.18,
    metalness: 0.05,
  });

  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x111114,
    roughness: 0.16,
    metalness: 0.08,
  });

  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const clawMat = new THREE.MeshStandardMaterial({
    color: 0xfefce8,
    roughness: 0.24,
    metalness: 0.08,
  });
  const whiskerMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    roughness: 0.55,
  });

  return {
    torsoMat,
    limbMat,
    headMat,
    tailMat,
    solidFurMat,
    buffMat,
    creamMat,
    spotMat,
    pinkMat,
    irisMat,
    darkMat,
    whiteMat,
    clawMat,
    whiskerMat,
  };
}

/**
 * Builds Taboon's sculpted feline torso (ribcage, slender waist, pelvis, shoulder blades,
 * fluffy cream chest ruff, cream underbelly) and 4-segment ringed tabby tail.
 */
export function buildTaboonTorsoMesh(mats: TaboonMaterials): BuiltTaboonTorso {
  const torsoGroup = new THREE.Group();
  torsoGroup.name = 'TaboonTorsoGroup';

  // Sculpted Lathe torso profile along Z (-0.275 rump -> +0.26 chest)
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -0.275),
    new THREE.Vector2(0.082, -0.255),
    new THREE.Vector2(0.132, -0.205),
    new THREE.Vector2(0.152, -0.145), // Pelvis / hips
    new THREE.Vector2(0.138, -0.055), // Slender feline waist
    new THREE.Vector2(0.154, 0.045),  // Ribcage
    new THREE.Vector2(0.162, 0.145),  // Deep chest / shoulders
    new THREE.Vector2(0.128, 0.22),   // Neck taper
    new THREE.Vector2(0.065, 0.255),
    new THREE.Vector2(0.001, 0.265),
  ];
  const bodyGeo = new THREE.LatheGeometry(profile, 28);
  bodyGeo.rotateX(Math.PI / 2);
  bodyGeo.scale(0.84, 0.95, 1.0);
  const bodyMesh = new THREE.Mesh(bodyGeo, mats.torsoMat);
  bodyMesh.name = 'TorsoBody';
  torsoGroup.add(bodyMesh);

  // Subtle sculpted shoulder blades for organic 4-legged silhouette
  [-1, 1].forEach((side) => {
    const scapulaGeo = new THREE.SphereGeometry(0.072, 14, 12);
    scapulaGeo.scale(0.58, 1.12, 1.05);
    const scapula = new THREE.Mesh(scapulaGeo, mats.solidFurMat);
    scapula.name = side < 0 ? 'LeftScapula' : 'RightScapula';
    scapula.position.set(side * 0.086, 0.015, 0.145);
    scapula.rotation.z = -side * 0.18;
    torsoGroup.add(scapula);
  });

  // Fluffy cream chest ruff + slender underbelly
  const chestGeo = new THREE.SphereGeometry(0.102, 16, 14);
  chestGeo.scale(0.76, 0.96, 0.62);
  const chest = new THREE.Mesh(chestGeo, mats.creamMat);
  chest.name = 'ChestRuff';
  chest.position.set(0, -0.02, 0.198);
  torsoGroup.add(chest);

  const bellyGeo = new THREE.SphereGeometry(0.11, 14, 12);
  bellyGeo.scale(0.68, 0.42, 1.75);
  const belly = new THREE.Mesh(bellyGeo, mats.creamMat);
  belly.name = 'BellyUndercoat';
  belly.position.set(0, -0.115, -0.01);
  torsoGroup.add(belly);

  // 4-segment articulated ringed tabby tail (flush furry tabby bands)
  const tailBase = new THREE.Group();
  tailBase.name = 'TailBase';
  tailBase.position.set(0, 0.065, -0.252);
  torsoGroup.add(tailBase);

  const seg1Len = 0.13;
  const seg1Geo = new THREE.CylinderGeometry(0.032, 0.039, seg1Len, 14);
  seg1Geo.translate(0, seg1Len * 0.5, 0);
  const seg1 = new THREE.Mesh(seg1Geo, mats.tailMat);
  seg1.name = 'TailSegment1';
  tailBase.add(seg1);
  tailBase.add(Object.assign(new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), mats.solidFurMat), { name: 'TailRootCap' }));

  const tailMid1 = new THREE.Group();
  tailMid1.name = 'TailMid1';
  tailMid1.position.set(0, seg1Len - 0.005, 0);
  tailBase.add(tailMid1);

  const seg2Len = 0.125;
  const seg2Geo = new THREE.CylinderGeometry(0.027, 0.032, seg2Len, 14);
  seg2Geo.translate(0, seg2Len * 0.5, 0);
  const seg2 = new THREE.Mesh(seg2Geo, mats.tailMat);
  seg2.name = 'TailSegment2';
  tailMid1.add(seg2);

  const tailMid2 = new THREE.Group();
  tailMid2.name = 'TailMid2';
  tailMid2.position.set(0, seg2Len - 0.005, 0);
  tailMid1.add(tailMid2);

  const seg3Len = 0.115;
  const seg3Geo = new THREE.CylinderGeometry(0.022, 0.027, seg3Len, 14);
  seg3Geo.translate(0, seg3Len * 0.5, 0);
  const seg3 = new THREE.Mesh(seg3Geo, mats.tailMat);
  seg3.name = 'TailSegment3';
  tailMid2.add(seg3);

  const tailTip = new THREE.Group();
  tailTip.name = 'TailTip';
  tailTip.position.set(0, seg3Len - 0.004, 0);
  tailMid2.add(tailTip);

  const seg4Len = 0.095;
  const seg4Geo = new THREE.CylinderGeometry(0.015, 0.022, seg4Len, 14);
  seg4Geo.translate(0, seg4Len * 0.5, 0);
  const seg4 = new THREE.Mesh(seg4Geo, mats.spotMat);
  seg4.name = 'TailTipFur';
  tailTip.add(seg4);
  const tipCap = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), mats.spotMat);
  tipCap.name = 'TailTipCap';
  tipCap.position.set(0, seg4Len, 0);
  tailTip.add(tipCap);

  return { torsoGroup, tailBase, tailMid1, tailMid2, tailTip };
}

function buildSculptedEar(side: number, mats: TaboonMaterials): THREE.Group {
  const ear = new THREE.Group();
  ear.name = side < 0 ? 'LeftEar' : 'RightEar';
  ear.position.set(side * 0.088, 0.096, -0.01);
  ear.rotation.set(0.14, side * 0.14, -side * 0.28);

  const outerGeo = new THREE.ConeGeometry(0.054, 0.115, 10);
  outerGeo.scale(0.95, 1.0, 0.52);
  outerGeo.translate(0, 0.052, 0);
  const outerMesh = new THREE.Mesh(outerGeo, mats.solidFurMat);
  outerMesh.name = side < 0 ? 'LeftEarOuter' : 'RightEarOuter';
  ear.add(outerMesh);

  const tipGeo = new THREE.ConeGeometry(0.023, 0.044, 10);
  tipGeo.scale(0.95, 1.0, 0.52);
  const tipMesh = new THREE.Mesh(tipGeo, mats.spotMat);
  tipMesh.name = side < 0 ? 'LeftEarTip' : 'RightEarTip';
  tipMesh.position.set(0, 0.092, 0);
  ear.add(tipMesh);

  const innerGeo = new THREE.ConeGeometry(0.036, 0.084, 10);
  innerGeo.scale(0.9, 1.0, 0.42);
  innerGeo.translate(0, 0.046, 0.011);
  const innerMesh = new THREE.Mesh(innerGeo, mats.pinkMat);
  innerMesh.name = side < 0 ? 'LeftEarInner' : 'RightEarInner';
  ear.add(innerMesh);

  // Tucked flat ear-furnishing tuft inside lower pinna
  const tuftGeo = new THREE.ConeGeometry(0.016, 0.034, 8);
  tuftGeo.scale(0.85, 1.0, 0.32);
  tuftGeo.rotateZ(-side * 0.35);
  const tuft = new THREE.Mesh(tuftGeo, mats.creamMat);
  tuft.name = side < 0 ? 'LeftEarTuft' : 'RightEarTuft';
  tuft.position.set(-side * 0.008, 0.022, 0.016);
  ear.add(tuft);

  return ear;
}

/**
 * Builds Taboon's sculpted tabby head (+Z facing) with peanut whisker pads,
 * almond green-gold eyes with vertical slit pupils, painted forehead tabby "M",
 * cheek mascara stripes, cheek ruffs, articulated jaw, and curved whiskers.
 */
export function buildTaboonHeadMesh(mats: TaboonMaterials): BuiltTaboonHead {
  const neckGroup = new THREE.Group();
  neckGroup.name = 'TaboonNeckGroup';

  const neckGeo = new THREE.SphereGeometry(0.102, 20, 16);
  neckGeo.scale(0.86, 1.12, 0.92);
  const neckMesh = new THREE.Mesh(neckGeo, mats.solidFurMat);
  neckMesh.name = 'NeckColumn';
  neckMesh.position.set(0, 0.045, 0.015);
  neckGroup.add(neckMesh);

  const headGroup = new THREE.Group();
  headGroup.name = 'TaboonHeadGroup';
  headGroup.position.set(0, 0.125, 0.045);
  neckGroup.add(headGroup);

  const skullGeo = new THREE.SphereGeometry(0.138, 26, 22);
  skullGeo.scale(1.05, 0.94, 0.98);
  const skull = new THREE.Mesh(skullGeo, mats.headMat);
  skull.name = 'HeadSkull';
  headGroup.add(skull);

  // Tapered golden-buff cheek ruffs blending into skull
  [-1, 1].forEach((side) => {
    const ruffGeo = new THREE.SphereGeometry(0.052, 12, 10);
    ruffGeo.scale(1.05, 0.65, 0.85);
    const ruff = new THREE.Mesh(ruffGeo, mats.buffMat);
    ruff.name = side < 0 ? 'LeftCheekRuff' : 'RightCheekRuff';
    ruff.position.set(side * 0.098, -0.028, 0.015);
    ruff.rotation.y = side * 0.35;
    headGroup.add(ruff);
  });

  // Sleek nose bridge + tucked twin whisker pads + pink triangular nose
  const bridgeGeo = new THREE.SphereGeometry(0.038, 12, 10);
  bridgeGeo.scale(0.62, 0.56, 1.15);
  const bridge = new THREE.Mesh(bridgeGeo, mats.buffMat);
  bridge.name = 'NoseBridge';
  bridge.position.set(0, -0.002, 0.106);
  headGroup.add(bridge);

  [-1, 1].forEach((side) => {
    const padGeo = new THREE.SphereGeometry(0.036, 12, 10);
    padGeo.scale(0.98, 0.76, 0.88);
    const pad = new THREE.Mesh(padGeo, mats.creamMat);
    pad.name = side < 0 ? 'LeftWhiskerPad' : 'RightWhiskerPad';
    pad.position.set(side * 0.026, -0.032, 0.116);
    headGroup.add(pad);
  });

  const noseGeo = new THREE.ConeGeometry(0.018, 0.016, 3);
  noseGeo.rotateX(Math.PI / 2);
  noseGeo.rotateZ(Math.PI);
  const nose = new THREE.Mesh(noseGeo, mats.pinkMat);
  nose.name = 'PinkNose';
  nose.position.set(0, -0.014, 0.15);
  headGroup.add(nose);

  // Almond green-gold cat eyes + vertical slit pupils + cheek mascara stripes
  [-1, 1].forEach((side) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.name = side < 0 ? 'LeftEyeGroup' : 'RightEyeGroup';
    eyeGroup.position.set(side * 0.056, 0.022, 0.116);
    eyeGroup.rotation.y = side * 0.24;
    eyeGroup.rotation.z = side * 0.14;
    headGroup.add(eyeGroup);

    const rimGeo = new THREE.SphereGeometry(0.028, 12, 12);
    rimGeo.scale(1.18, 0.92, 0.55);
    eyeGroup.add(Object.assign(new THREE.Mesh(rimGeo, mats.spotMat), { name: 'EyeLinerRim' }));

    const irisGeo = new THREE.SphereGeometry(0.024, 12, 12);
    irisGeo.scale(1.1, 0.88, 0.52);
    const iris = new THREE.Mesh(irisGeo, mats.irisMat);
    iris.name = 'EyeIris';
    iris.position.set(0, 0, 0.005);
    eyeGroup.add(iris);

    const pupilGeo = new THREE.SphereGeometry(0.014, 10, 10);
    pupilGeo.scale(0.38, 1.18, 0.48);
    const pupil = new THREE.Mesh(pupilGeo, mats.darkMat);
    pupil.name = 'EyeSlitPupil';
    pupil.position.set(0, 0, 0.011);
    eyeGroup.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), mats.whiteMat);
    glint.name = 'EyeCatchlight';
    glint.position.set(0.007, 0.008, 0.017);
    eyeGroup.add(glint);

    // Sweeping tabby cheek mascara lines
    for (let row = 0; row < 2; row++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.009, 0.008), mats.spotMat);
      stripe.name = `${side < 0 ? 'Left' : 'Right'}CheekStripe_${row + 1}`;
      stripe.position.set(side * 0.098, 0.006 - row * 0.024, 0.088 - row * 0.01);
      stripe.rotation.set(0, side * 0.72, -side * (0.14 + row * 0.1));
      headGroup.add(stripe);
    }
  });

  // Whiskers
  const whiskerGeo = new THREE.CylinderGeometry(0.0018, 0.001, 0.125, 6);
  whiskerGeo.rotateZ(Math.PI / 2);
  [-1, 1].forEach((side) => {
    [-0.014, 0, 0.014].forEach((wy, idx) => {
      const whisker = new THREE.Mesh(whiskerGeo, mats.whiskerMat);
      whisker.name = `${side < 0 ? 'Left' : 'Right'}Whisker_${idx + 1}`;
      whisker.position.set(side * 0.095, -0.032 + wy * 0.7, 0.118);
      whisker.rotation.y = side * (-0.28 + idx * 0.08);
      whisker.rotation.z = side * (0.1 - idx * 0.12);
      headGroup.add(whisker);
    });
  });

  // Sculpted ears
  const leftEar = buildSculptedEar(-1, mats);
  const rightEar = buildSculptedEar(1, mats);
  headGroup.add(leftEar, rightEar);

  // Articulated lower jaw + tiny pink tongue
  const jawGroup = new THREE.Group();
  jawGroup.name = 'LowerJawGroup';
  jawGroup.position.set(0, -0.056, 0.072);
  headGroup.add(jawGroup);

  const chinGeo = new THREE.SphereGeometry(0.044, 12, 10);
  chinGeo.scale(1.15, 0.5, 1.15);
  const chin = new THREE.Mesh(chinGeo, mats.creamMat);
  chin.name = 'Chin';
  chin.position.set(0, -0.008, 0.042);
  jawGroup.add(chin);

  const tongueGeo = new THREE.SphereGeometry(0.022, 10, 8);
  tongueGeo.scale(0.85, 0.35, 1.35);
  const tongue = new THREE.Mesh(tongueGeo, mats.pinkMat);
  tongue.name = 'Tongue';
  tongue.position.set(0, 0.004, 0.044);
  jawGroup.add(tongue);

  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.name = 'taboonMouthAnchor';
  mouthAnchor.position.set(0, -0.042, 0.155);
  headGroup.add(mouthAnchor);

  return { neckGroup, headGroup, leftEar, rightEar, jawGroup, mouthAnchor };
}
