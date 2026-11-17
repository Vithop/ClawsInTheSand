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
  blushMat: THREE.MeshStandardMaterial;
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
  leftEye: THREE.Group;
  rightEye: THREE.Group;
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
    color: 0xe2a866,
    bumpMap,
    bumpScale: 0.006,
    roughness: 0.85,
    metalness: 0.02,
  });

  const buffMat = new THREE.MeshStandardMaterial({
    color: 0xecc48f,
    roughness: 0.84,
    metalness: 0.02,
  });

  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xfaf0df,
    roughness: 0.82,
    metalness: 0.02,
  });

  const spotMat = new THREE.MeshStandardMaterial({
    color: 0x522a11,
    roughness: 0.88,
    metalness: 0.02,
  });

  const pinkMat = new THREE.MeshStandardMaterial({
    color: 0xf48fb1,
    roughness: 0.42,
    metalness: 0.03,
  });

  const blushMat = new THREE.MeshStandardMaterial({
    color: 0xf8a5b5,
    roughness: 0.85,
    metalness: 0.0,
  });

  const irisMat = new THREE.MeshStandardMaterial({
    color: 0x65d438,
    emissive: 0x2f6b18,
    emissiveIntensity: 0.28,
    roughness: 0.16,
    metalness: 0.04,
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
    blushMat,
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
  const seg4Geo = new THREE.CylinderGeometry(0.02, 0.023, seg4Len, 14);
  seg4Geo.translate(0, seg4Len * 0.5, 0);
  const seg4 = new THREE.Mesh(seg4Geo, mats.spotMat);
  seg4.name = 'TailTipFur';
  tailTip.add(seg4);
  const tipCap = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 10), mats.spotMat);
  tipCap.name = 'TailTipCap';
  tipCap.position.set(0, seg4Len, 0);
  tailTip.add(tipCap);

  return { torsoGroup, tailBase, tailMid1, tailMid2, tailTip };
}

function buildSculptedEar(side: number, mats: TaboonMaterials): THREE.Group {
  const ear = new THREE.Group();
  ear.name = side < 0 ? 'LeftEar' : 'RightEar';
  ear.position.set(side * 0.102, 0.102, -0.008);
  ear.rotation.set(0.12, side * 0.16, -side * 0.35);

  const outerGeo = new THREE.ConeGeometry(0.058, 0.105, 12);
  outerGeo.scale(1.0, 1.0, 0.52);
  outerGeo.translate(0, 0.048, 0);
  const outerMesh = new THREE.Mesh(outerGeo, mats.solidFurMat);
  outerMesh.name = side < 0 ? 'LeftEarOuter' : 'RightEarOuter';
  ear.add(outerMesh);

  // Tapered soft-edged dark tabby ear tip flush with the cone silhouette
  const tipGeo = new THREE.ConeGeometry(0.023, 0.042, 12);
  tipGeo.scale(1.0, 1.0, 0.52);
  const tipMesh = new THREE.Mesh(tipGeo, mats.spotMat);
  tipMesh.name = side < 0 ? 'LeftEarTip' : 'RightEarTip';
  tipMesh.position.set(0, 0.081, 0);
  ear.add(tipMesh);

  const innerGeo = new THREE.ConeGeometry(0.042, 0.08, 12);
  innerGeo.scale(0.92, 1.0, 0.42);
  innerGeo.translate(0, 0.044, 0.012);
  const innerMesh = new THREE.Mesh(innerGeo, mats.pinkMat);
  innerMesh.name = side < 0 ? 'LeftEarInner' : 'RightEarInner';
  ear.add(innerMesh);

  const tuftGeo = new THREE.ConeGeometry(0.018, 0.036, 8);
  tuftGeo.scale(0.9, 1.0, 0.32);
  tuftGeo.rotateZ(-side * 0.38);
  const tuft = new THREE.Mesh(tuftGeo, mats.creamMat);
  tuft.name = side < 0 ? 'LeftEarTuft' : 'RightEarTuft';
  tuft.position.set(-side * 0.01, 0.022, 0.017);
  ear.add(tuft);

  return ear;
}

/**
 * Builds Taboon's cute, expressive tabby head (+Z facing) with larger kitten proportions,
 * big sparkling green eyes with soft round pupils, rosy cheek blush, petite button nose,
 * snug :3 whisker pads, and plush wide ears.
 */
export function buildTaboonHeadMesh(mats: TaboonMaterials): BuiltTaboonHead {
  const neckGroup = new THREE.Group();
  neckGroup.name = 'TaboonNeckGroup';

  const neckGeo = new THREE.SphereGeometry(0.104, 20, 16);
  neckGeo.scale(0.86, 1.12, 0.92);
  const neckMesh = new THREE.Mesh(neckGeo, mats.solidFurMat);
  neckMesh.name = 'NeckColumn';
  neckMesh.position.set(0, 0.045, 0.015);
  neckGroup.add(neckMesh);

  const headGroup = new THREE.Group();
  headGroup.name = 'TaboonHeadGroup';
  headGroup.position.set(0, 0.132, 0.046);
  neckGroup.add(headGroup);

  const skullGeo = new THREE.SphereGeometry(0.152, 28, 24);
  skullGeo.scale(1.08, 0.94, 0.96);
  const skull = new THREE.Mesh(skullGeo, mats.headMat);
  skull.name = 'HeadSkull';
  headGroup.add(skull);

  // Soft golden-buff plush cheek tufts + rosy cheek blush
  [-1, 1].forEach((side) => {
    const ruffGeo = new THREE.SphereGeometry(0.056, 12, 10);
    ruffGeo.scale(1.05, 0.68, 0.86);
    const ruff = new THREE.Mesh(ruffGeo, mats.buffMat);
    ruff.name = side < 0 ? 'LeftCheekRuff' : 'RightCheekRuff';
    ruff.position.set(side * 0.108, -0.028, 0.018);
    ruff.rotation.y = side * 0.34;
    headGroup.add(ruff);

    const blushGeo = new THREE.SphereGeometry(0.02, 10, 8);
    blushGeo.scale(1.15, 0.58, 0.35);
    const blush = new THREE.Mesh(blushGeo, mats.blushMat);
    blush.name = side < 0 ? 'LeftCheekBlush' : 'RightCheekBlush';
    blush.position.set(side * 0.082, -0.024, 0.115);
    blush.rotation.y = side * 0.48;
    headGroup.add(blush);
  });

  // Subtle nose bridge + petite snug :3 whisker pads + cute button pink nose
  const bridgeGeo = new THREE.SphereGeometry(0.032, 12, 10);
  bridgeGeo.scale(0.65, 0.55, 1.05);
  const bridge = new THREE.Mesh(bridgeGeo, mats.buffMat);
  bridge.name = 'NoseBridge';
  bridge.position.set(0, -0.008, 0.118);
  headGroup.add(bridge);

  [-1, 1].forEach((side) => {
    const padGeo = new THREE.SphereGeometry(0.03, 12, 10);
    padGeo.scale(0.98, 0.78, 0.82);
    const pad = new THREE.Mesh(padGeo, mats.creamMat);
    pad.name = side < 0 ? 'LeftWhiskerPad' : 'RightWhiskerPad';
    pad.position.set(side * 0.022, -0.034, 0.128);
    headGroup.add(pad);
  });

  const noseGeo = new THREE.SphereGeometry(0.016, 12, 10);
  noseGeo.scale(1.18, 0.82, 0.72);
  const nose = new THREE.Mesh(noseGeo, mats.pinkMat);
  nose.name = 'PinkNose';
  nose.position.set(0, -0.02, 0.154);
  headGroup.add(nose);

  // Big sparkling eyes tucked flush into the skull with rounded pupils & dual catchlights
  const eyeGroups: THREE.Group[] = [];
  [-1, 1].forEach((side) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.name = side < 0 ? 'LeftEyeGroup' : 'RightEyeGroup';
    eyeGroup.position.set(side * 0.056, 0.012, 0.12);
    eyeGroup.rotation.y = side * 0.28;
    eyeGroup.rotation.z = side * 0.05;
    headGroup.add(eyeGroup);
    eyeGroups.push(eyeGroup);

    const rimGeo = new THREE.SphereGeometry(0.04, 16, 14);
    rimGeo.scale(1.04, 1.0, 0.44);
    eyeGroup.add(Object.assign(new THREE.Mesh(rimGeo, mats.spotMat), { name: 'EyeLinerRim' }));

    const irisGeo = new THREE.SphereGeometry(0.036, 16, 14);
    irisGeo.scale(1.02, 0.98, 0.44);
    const iris = new THREE.Mesh(irisGeo, mats.irisMat);
    iris.name = 'EyeIris';
    iris.position.set(0, 0, 0.004);
    eyeGroup.add(iris);

    // Big sweet rounded-oval cat pupil (cute dilated look!)
    const pupilGeo = new THREE.SphereGeometry(0.024, 14, 12);
    pupilGeo.scale(0.76, 0.94, 0.44);
    const pupil = new THREE.Mesh(pupilGeo, mats.darkMat);
    pupil.name = 'EyeSlitPupil';
    pupil.position.set(0, 0, 0.01);
    eyeGroup.add(pupil);

    // Dual anime catchlights for extra warmth and life
    const glintMain = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 10), mats.whiteMat);
    glintMain.name = 'EyeCatchlight';
    glintMain.position.set(-0.009, 0.012, 0.018);
    eyeGroup.add(glintMain);

    const glintSparkle = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 8, 8), mats.whiteMat);
    glintSparkle.name = 'EyeCatchlightSecondary';
    glintSparkle.position.set(0.011, -0.01, 0.018);
    eyeGroup.add(glintSparkle);

    // Soft rounded tabby cheek accent markings
    for (let row = 0; row < 2; row++) {
      const stripeGeo = new THREE.SphereGeometry(0.019, 8, 6);
      stripeGeo.scale(1.4, 0.24, 0.25);
      const stripe = new THREE.Mesh(stripeGeo, mats.spotMat);
      stripe.name = `${side < 0 ? 'Left' : 'Right'}CheekStripe_${row + 1}`;
      stripe.position.set(side * 0.114, -0.004 - row * 0.022, 0.092 - row * 0.012);
      stripe.rotation.set(0, side * 0.78, -side * (0.14 + row * 0.1));
      headGroup.add(stripe);
    }
  });

  // Whiskers
  const whiskerGeo = new THREE.CylinderGeometry(0.0017, 0.0009, 0.125, 6);
  whiskerGeo.rotateZ(Math.PI / 2);
  [-1, 1].forEach((side) => {
    [-0.012, 0, 0.012].forEach((wy, idx) => {
      const whisker = new THREE.Mesh(whiskerGeo, mats.whiskerMat);
      whisker.name = `${side < 0 ? 'Left' : 'Right'}Whisker_${idx + 1}`;
      whisker.position.set(side * 0.095, -0.035 + wy * 0.75, 0.124);
      whisker.rotation.y = side * (-0.28 + idx * 0.08);
      whisker.rotation.z = side * (0.08 - idx * 0.1);
      headGroup.add(whisker);
    });
  });

  const leftEar = buildSculptedEar(-1, mats);
  const rightEar = buildSculptedEar(1, mats);
  headGroup.add(leftEar, rightEar);

  // Tucked gentle lower chin + tiny tongue
  const jawGroup = new THREE.Group();
  jawGroup.name = 'LowerJawGroup';
  jawGroup.position.set(0, -0.056, 0.082);
  headGroup.add(jawGroup);

  const chinGeo = new THREE.SphereGeometry(0.032, 12, 10);
  chinGeo.scale(1.1, 0.45, 0.95);
  const chin = new THREE.Mesh(chinGeo, mats.creamMat);
  chin.name = 'Chin';
  chin.position.set(0, -0.004, 0.038);
  jawGroup.add(chin);

  const tongueGeo = new THREE.SphereGeometry(0.018, 10, 8);
  tongueGeo.scale(0.85, 0.35, 1.25);
  const tongue = new THREE.Mesh(tongueGeo, mats.pinkMat);
  tongue.name = 'Tongue';
  tongue.position.set(0, 0.004, 0.036);
  jawGroup.add(tongue);

  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.name = 'taboonMouthAnchor';
  mouthAnchor.position.set(0, -0.045, 0.16);
  headGroup.add(mouthAnchor);

  return {
    neckGroup,
    headGroup,
    leftEar,
    rightEar,
    leftEye: eyeGroups[0],
    rightEye: eyeGroups[1],
    jawGroup,
    mouthAnchor,
  };
}
