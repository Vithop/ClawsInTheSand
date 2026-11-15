import * as THREE from 'three';

export interface BuiltCatPaw {
  paw: THREE.Group;
  claws: THREE.Group[];
  toes: THREE.Mesh[];
  toeGroups: THREE.Group[];
}

export interface BuiltCatTorso {
  torsoGroup: THREE.Group;
  tailBase: THREE.Group;
  tailMid: THREE.Group;
  tailTip: THREE.Group;
}

export interface BuiltCatHead {
  neckGroup: THREE.Group;
  headGroup: THREE.Group;
  leftEar: THREE.Group;
  rightEar: THREE.Group;
  jawGroup: THREE.Group;
  mouthAnchor: THREE.Object3D;
}

function createGingerMaterials() {
  const furMat = new THREE.MeshStandardMaterial({
    color: 0xdf7a28,
    roughness: 0.85,
    metalness: 0.05,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0x9c4810,
    roughness: 0.9,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: 0xfff6ed,
    roughness: 0.78,
    metalness: 0.02,
  });
  const pinkMat = new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    roughness: 0.5,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.25,
    metalness: 0.1,
  });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  return { furMat, stripeMat, creamMat, pinkMat, darkMat, whiteMat };
}

/**
 * Builds a ginger tabby forearm with stripes and soft fur material.
 * Preserved for First-Person viewmodel paws and backward compatibility.
 */
export function buildCatArmMesh(): THREE.Group {
  const group = new THREE.Group();
  const { furMat, stripeMat } = createGingerMaterials();
  const armGeo = new THREE.CylinderGeometry(0.11, 0.15, 1.0, 16);
  group.add(new THREE.Mesh(armGeo, furMat));

  const stripeGeo = new THREE.TorusGeometry(0.13, 0.012, 8, 16);
  for (let i = 0; i < 2; i++) {
    const stripe = new THREE.Mesh(stripeGeo, stripeMat);
    stripe.rotation.x = Math.PI / 2;
    stripe.position.set(0, -0.18 + i * 0.36, 0);
    group.add(stripe);
  }

  return group;
}

/**
 * Builds an upper arm or forearm segment along local +Y from 0 to length.
 */
export function buildCatLimbSegment(
  length: number,
  topRadius: number,
  bottomRadius: number,
  stripeCount = 1
): THREE.Group {
  const group = new THREE.Group();
  const { furMat, stripeMat } = createGingerMaterials();

  const geo = new THREE.CylinderGeometry(topRadius, bottomRadius, length, 14);
  geo.translate(0, length * 0.5, 0);
  group.add(new THREE.Mesh(geo, furMat));

  // Joint cap sphere at origin
  const capGeo = new THREE.SphereGeometry(bottomRadius * 1.02, 12, 10);
  group.add(new THREE.Mesh(capGeo, furMat));

  for (let i = 0; i < stripeCount; i++) {
    const t = (i + 1) / (stripeCount + 1);
    const r = THREE.MathUtils.lerp(bottomRadius, topRadius, t);
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(r * 0.98, 0.011, 8, 14), stripeMat);
    stripe.rotation.x = Math.PI / 2;
    stripe.position.set(0, length * t, 0);
    group.add(stripe);
  }

  return group;
}

/**
 * Builds Whiskers' stylized ginger tabby torso, cream chest tuft, and 3-segment tail.
 */
export function buildCatTorsoMesh(): BuiltCatTorso {
  const torsoGroup = new THREE.Group();
  const { furMat, stripeMat, creamMat } = createGingerMaterials();

  const bodyGeo = new THREE.SphereGeometry(0.26, 16, 16);
  bodyGeo.scale(1.05, 0.88, 1.18);
  const body = new THREE.Mesh(bodyGeo, furMat);
  body.position.set(0, 0.04, 0);
  torsoGroup.add(body);

  // Tabby back stripes
  for (let i = 0; i < 3; i++) {
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.015, 8, 18, Math.PI * 0.8), stripeMat);
    stripe.rotation.y = Math.PI / 2;
    stripe.rotation.z = -Math.PI * 0.4;
    stripe.position.set(0, 0.08, -0.06 + i * 0.09);
    torsoGroup.add(stripe);
  }

  // Cream chest tuft
  const chestGeo = new THREE.SphereGeometry(0.16, 12, 12);
  chestGeo.scale(0.88, 0.95, 0.55);
  const chest = new THREE.Mesh(chestGeo, creamMat);
  chest.position.set(0, 0.03, -0.21);
  torsoGroup.add(chest);

  // 3-segment articulated tail (extends toward +Z behind the cat)
  const tailBase = new THREE.Group();
  tailBase.position.set(0, 0.06, 0.24);
  torsoGroup.add(tailBase);

  const seg1Geo = new THREE.CylinderGeometry(0.042, 0.052, 0.22, 10);
  seg1Geo.translate(0, 0.11, 0);
  tailBase.add(new THREE.Mesh(seg1Geo, furMat));

  const tailMid = new THREE.Group();
  tailMid.position.set(0, 0.21, 0);
  tailBase.add(tailMid);

  const seg2Geo = new THREE.CylinderGeometry(0.036, 0.042, 0.2, 10);
  seg2Geo.translate(0, 0.1, 0);
  tailMid.add(new THREE.Mesh(seg2Geo, furMat));
  const midStripe = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 6, 12), stripeMat);
  midStripe.rotation.x = Math.PI / 2;
  midStripe.position.set(0, 0.1, 0);
  tailMid.add(midStripe);

  const tailTip = new THREE.Group();
  tailTip.position.set(0, 0.19, 0);
  tailMid.add(tailTip);

  const seg3Geo = new THREE.CylinderGeometry(0.025, 0.036, 0.15, 10);
  seg3Geo.translate(0, 0.075, 0);
  tailTip.add(new THREE.Mesh(seg3Geo, creamMat));
  const tipCap = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), creamMat);
  tipCap.position.set(0, 0.15, 0);
  tailTip.add(tipCap);

  return { torsoGroup, tailBase, tailMid, tailTip };
}

/**
 * Builds Whiskers' stylized ginger tabby head, ears with inner pink detail,
 * glossy eyes, whiskers, articulated jaw, and mouthAnchor (facing -Z toward board).
 */
export function buildCatHeadMesh(): BuiltCatHead {
  const neckGroup = new THREE.Group();
  const headGroup = new THREE.Group();
  neckGroup.add(headGroup);

  const { furMat, stripeMat, creamMat, pinkMat, darkMat, whiteMat } = createGingerMaterials();

  // Cranium
  const skullGeo = new THREE.SphereGeometry(0.175, 16, 16);
  skullGeo.scale(1.08, 0.94, 1.0);
  headGroup.add(new THREE.Mesh(skullGeo, furMat));

  // Cream cheek puffs / muzzle (facing -Z)
  const muzzleGeo = new THREE.SphereGeometry(0.085, 12, 10);
  muzzleGeo.scale(1.25, 0.72, 0.85);
  const muzzle = new THREE.Mesh(muzzleGeo, creamMat);
  muzzle.position.set(0, -0.045, -0.13);
  headGroup.add(muzzle);

  // Forehead tabby stripes
  for (let i = -1; i <= 1; i++) {
    const fStripe = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.05, 0.02), stripeMat);
    fStripe.position.set(i * 0.035, 0.095, -0.145);
    fStripe.rotation.x = -0.35;
    headGroup.add(fStripe);
  }

  // Pink triangular nose
  const noseGeo = new THREE.SphereGeometry(0.024, 10, 8);
  noseGeo.scale(1.2, 0.85, 0.8);
  const nose = new THREE.Mesh(noseGeo, pinkMat);
  nose.position.set(0, -0.02, -0.19);
  headGroup.add(nose);

  // Glossy eyes + highlights
  [-0.068, 0.068].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 12), darkMat);
    eye.position.set(ex, 0.035, -0.155);
    headGroup.add(eye);

    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), whiteMat);
    hl.position.set(ex + 0.008, 0.045, -0.18);
    headGroup.add(hl);
  });

  // Whiskers
  const whiskerMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.5 });
  const whiskerGeo = new THREE.CylinderGeometry(0.003, 0.002, 0.14, 6);
  whiskerGeo.rotateZ(Math.PI / 2);
  [-1, 1].forEach((side) => {
    [-0.02, 0.02].forEach((wy, idx) => {
      const w = new THREE.Mesh(whiskerGeo, whiskerMat);
      w.position.set(side * 0.13, -0.045 + wy, -0.14);
      w.rotation.y = side * (0.22 + idx * 0.12);
      w.rotation.z = side * (idx === 0 ? 0.08 : -0.08);
      headGroup.add(w);
    });
  });

  // Base-pivoted ears with pink inner ear detail
  const buildEar = (side: number): THREE.Group => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.115, 0.12, -0.02);
    ear.rotation.z = -side * 0.24;

    const outerGeo = new THREE.ConeGeometry(0.065, 0.13, 4);
    outerGeo.rotateY(Math.PI / 4);
    outerGeo.translate(0, 0.06, 0);
    ear.add(new THREE.Mesh(outerGeo, furMat));

    const innerGeo = new THREE.ConeGeometry(0.038, 0.09, 4);
    innerGeo.rotateY(Math.PI / 4);
    innerGeo.translate(0, 0.052, -0.016);
    ear.add(new THREE.Mesh(innerGeo, pinkMat));
    return ear;
  };

  const leftEar = buildEar(-1);
  const rightEar = buildEar(1);
  headGroup.add(leftEar, rightEar);

  // Articulated lower jaw
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.065, -0.09);
  const chinGeo = new THREE.SphereGeometry(0.058, 10, 8);
  chinGeo.scale(1.15, 0.55, 1.1);
  const chin = new THREE.Mesh(chinGeo, creamMat);
  chin.position.set(0, -0.015, -0.045);
  jawGroup.add(chin);
  headGroup.add(jawGroup);

  // Mouth anchor for picking up 3D rewards
  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.name = 'catMouthAnchor';
  mouthAnchor.position.set(0, -0.04, -0.18);
  headGroup.add(mouthAnchor);

  return { neckGroup, headGroup, leftEar, rightEar, jawGroup, mouthAnchor };
}

/**
 * Procedurally builds a feline cat paw mitten with cream fur, pink toe beans,
 * articulated toeGroups, and extendable claws.
 */
export function buildCatPawMesh(isLeft: boolean): BuiltCatPaw {
  const paw = new THREE.Group();

  const mittenGeo = new THREE.SphereGeometry(0.18, 16, 16);
  mittenGeo.scale(1.1, 0.75, 1.25);
  const mittenMat = new THREE.MeshStandardMaterial({
    color: 0xfff6ed,
    roughness: 0.75,
    metalness: 0.02,
  });
  const mitten = new THREE.Mesh(mittenGeo, mittenMat);
  mitten.position.set(0, 0.08, 0);
  paw.add(mitten);

  const palmPadGeo = new THREE.SphereGeometry(0.065, 12, 12);
  palmPadGeo.scale(1.2, 0.4, 1.1);
  const padMat = new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    roughness: 0.5,
    metalness: 0.0,
  });
  const palmPad = new THREE.Mesh(palmPadGeo, padMat);
  palmPad.position.set(0, 0.02, 0.04);
  paw.add(palmPad);

  const claws: THREE.Group[] = [];
  const toes: THREE.Mesh[] = [];
  const toeGroups: THREE.Group[] = [];
  const toeOffsets = [-0.11, -0.04, 0.04, 0.11];

  toeOffsets.forEach((tx, idx) => {
    const toeGroup = new THREE.Group();
    const baseY = 0.02;
    const baseZ = -0.12 - (idx === 1 || idx === 2 ? 0.02 : 0);
    toeGroup.position.set(tx, baseY, baseZ);
    paw.add(toeGroup);
    toeGroups.push(toeGroup);

    const toeGeo = new THREE.SphereGeometry(0.042, 10, 10);
    toeGeo.scale(0.9, 0.5, 1.2);
    const toe = new THREE.Mesh(toeGeo, padMat);
    toe.userData.baseY = 0;
    toeGroup.add(toe);
    toes.push(toe);

    if (idx > 0 || !isLeft) {
      const clawGroup = new THREE.Group();
      const clawGeo = new THREE.ConeGeometry(0.015, 0.08, 8);
      clawGeo.rotateX(-Math.PI / 3);
      const clawMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.2,
        metalness: 0.1,
      });
      const claw = new THREE.Mesh(clawGeo, clawMat);
      claw.position.set(0, 0.02, -0.04);
      clawGroup.add(claw);
      clawGroup.position.set(0, 0.02, -0.04);
      clawGroup.scale.set(0.2, 0.2, 0.2);
      toeGroup.add(clawGroup);
      claws.push(clawGroup);
    }
  });

  return { paw, claws, toes, toeGroups };
}
