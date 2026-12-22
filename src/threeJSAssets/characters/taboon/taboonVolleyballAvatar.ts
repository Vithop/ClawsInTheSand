import * as THREE from 'three';
import { createTaboonMaterials } from './taboonMeshBuilder';
import { buildKittenSouvenirGroup } from '../kitten/kittenSouvenirBuilder';

export interface TaboonVolleyballAvatar {
  group: THREE.Group;
  setKittenCount: (count: number) => void;
  updateAnimation: (
    totalTime: number,
    moveSpeedX: number,
    swatProgress: number,
    bumpProgress?: number,
    ballApproaching?: boolean
  ) => void;
}

/**
 * Lightweight, production-safe 3D Taboon Cat player avatar for third-person Beach Volleyball Pong.
 * Built from shared Taboon tabby fur materials (zero studio/editor-only imports), featuring
 * animated swatting paws, swishing tabby tail, and optional rescued kittens clinging to her back.
 */
export function buildTaboonVolleyballAvatar(): TaboonVolleyballAvatar {
  const group = new THREE.Group();
  group.name = 'TaboonVolleyballPlayer';

  const mats = createTaboonMaterials();
  const bandanaMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.6 });

  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // Athletic spotted tabby cat torso facing -Z (toward the net)
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), mats.torsoMat);
  torso.scale.set(0.92, 0.88, 1.32);
  torso.position.set(0, 0.26, 0);
  bodyRoot.add(torso);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 12), mats.creamMat);
  chest.scale.set(0.9, 0.86, 0.88);
  chest.position.set(0, 0.24, -0.18);
  bodyRoot.add(chest);

  // Subtle tabby dorsal markings
  for (let i = -1; i <= 1; i++) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.024, 0.048), mats.spotMat);
    stripe.position.set(0, 0.455 - Math.abs(i) * 0.02, i * 0.12);
    bodyRoot.add(stripe);
  }

  // Coastal sky-blue adventure collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.022, 8, 16), bandanaMat);
  collar.rotation.x = Math.PI / 2 - 0.15;
  collar.position.set(0, 0.39, -0.2);
  bodyRoot.add(collar);

  // Tabby head + perked ears + eyes facing the net (-Z)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.49, -0.24);
  bodyRoot.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 14), mats.headMat);
  head.scale.set(1.06, 0.96, 1.0);
  headGroup.add(head);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.15, 8), mats.solidFurMat);
    ear.position.set(side * 0.115, 0.165, 0.02);
    ear.rotation.z = side * -0.26;
    ear.rotation.x = -0.12;
    headGroup.add(ear);

    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.095, 8), mats.pinkMat);
    innerEar.position.set(side * 0.112, 0.158, -0.005);
    innerEar.rotation.z = side * -0.26;
    innerEar.rotation.x = -0.12;
    headGroup.add(innerEar);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), mats.darkMat);
    eye.position.set(side * 0.075, 0.02, -0.168);
    headGroup.add(eye);
  }

  // Front swatting paws & hind legs
  const leftPaw = new THREE.Group();
  leftPaw.position.set(-0.18, 0.24, -0.2);
  const rightPaw = new THREE.Group();
  rightPaw.position.set(0.18, 0.24, -0.2);

  for (const pawGroup of [leftPaw, rightPaw]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.22, 10), mats.limbMat);
    arm.position.y = -0.1;
    const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), mats.creamMat);
    mitten.scale.set(1.05, 0.72, 1.25);
    mitten.position.set(0, -0.2, -0.025);
    pawGroup.add(arm, mitten);
    bodyRoot.add(pawGroup);
  }

  for (const side of [-1, 1]) {
    const hindLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.045, 0.22, 10),
      mats.limbMat
    );
    hindLeg.position.set(side * 0.15, 0.12, 0.2);
    const hindPaw = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), mats.creamMat);
    hindPaw.scale.set(1, 0.65, 1.25);
    hindPaw.position.set(side * 0.15, 0.03, 0.17);
    bodyRoot.add(hindLeg, hindPaw);
  }

  // Swishing upright ringed tabby tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.3, 0.31);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.14, 0.14),
    new THREE.Vector3(0, 0.32, 0.16),
    new THREE.Vector3(0, 0.44, 0.08),
  ]);
  const tailTube = new THREE.Mesh(
    new THREE.TubeGeometry(tailCurve, 12, 0.042, 8, false),
    mats.tailMat
  );
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), mats.creamMat);
  tailTip.position.set(0, 0.44, 0.08);
  tailPivot.add(tailTube, tailTip);
  bodyRoot.add(tailPivot);

  // Rescued mini-kittens riding piggyback on Taboon's back!
  const backKittensGroup = new THREE.Group();
  backKittensGroup.position.set(0, 0.44, 0.04);
  bodyRoot.add(backKittensGroup);
  const backKittens: THREE.Group[] = [];
  const backSlots: Array<[number, number, number]> = [
    [0, 0, -0.02],
    [-0.12, -0.02, 0.12],
    [0.12, -0.02, 0.12],
    [-0.08, 0.06, 0.05],
    [0.08, 0.06, 0.05],
  ];
  for (let i = 0; i < backSlots.length; i++) {
    const kGroup = new THREE.Group();
    const rig = buildKittenSouvenirGroup(kGroup);
    rig.shellGroup.visible = false;
    rig.setPose('shell', 0, true);
    kGroup.scale.setScalar(0.55);
    kGroup.rotation.y = Math.PI; // face forward toward the net (-Z)
    kGroup.position.set(...backSlots[i]);
    kGroup.visible = false;
    backKittens.push(kGroup);
    backKittensGroup.add(kGroup);
  }

  const setKittenCount = (count: number) => {
    backKittens.forEach((k, idx) => {
      k.visible = idx < count;
    });
  };

  const updateAnimation = (
    totalTime: number,
    moveSpeedX: number,
    swatProgress: number,
    bumpProgress = 0,
    ballApproaching = false
  ) => {
    const spikeT = THREE.MathUtils.clamp(swatProgress, 0, 1);
    const swatArc = Math.sin(spikeT * Math.PI);
    const bumpArc = Math.sin(THREE.MathUtils.clamp(bumpProgress, 0, 1) * Math.PI);
    const speedAbs = Math.abs(moveSpeedX);
    const isDivingSlide = spikeT <= 0 && speedAbs > 3.6;
    const readyCrouch = ballApproaching && spikeT <= 0 && bumpProgress <= 0 ? -0.028 : 0;

    // Bow-and-arrow beach volleyball spike: wind back right paw (0..0.38), whip down (0.38..1)
    const bowDraw = spikeT > 0 ? THREE.MathUtils.clamp(spikeT / 0.38, 0, 1) : 0;
    const spikeWhip = spikeT > 0.38 ? THREE.MathUtils.clamp((spikeT - 0.38) / 0.42, 0, 1) : 0;

    bodyRoot.position.y =
      swatArc * 0.32 +
      bumpArc * 0.16 +
      readyCrouch +
      (isDivingSlide ? -0.05 : Math.abs(Math.sin(totalTime * 6)) * Math.min(0.04, speedAbs * 0.01));
    bodyRoot.rotation.z = THREE.MathUtils.clamp(
      -moveSpeedX * (isDivingSlide ? 0.068 : 0.045),
      -0.3,
      0.3
    );
    bodyRoot.rotation.x =
      spikeT > 0
        ? bowDraw * -0.26 * (1 - spikeWhip) + spikeWhip * 0.28
        : isDivingSlide
          ? 0.24
          : bumpArc * -0.14;

    if (spikeT > 0) {
      leftPaw.rotation.x = 1.15 * swatArc;
      leftPaw.rotation.z = 0.25 * swatArc;
      rightPaw.rotation.x = bowDraw * 2.15 - spikeWhip * 1.45;
      rightPaw.rotation.z = -0.35 * (1 - spikeWhip);
    } else if (bumpArc > 0) {
      leftPaw.rotation.x = bumpArc * 1.28;
      rightPaw.rotation.x = bumpArc * 1.28;
      leftPaw.rotation.z = -0.28 * bumpArc;
      rightPaw.rotation.z = 0.28 * bumpArc;
    } else if (isDivingSlide) {
      const diveSide = Math.sign(moveSpeedX) || 1;
      leftPaw.rotation.x = diveSide < 0 ? 1.15 : 0.4;
      rightPaw.rotation.x = diveSide > 0 ? 1.15 : 0.4;
      leftPaw.rotation.z = diveSide * 0.22;
      rightPaw.rotation.z = diveSide * 0.22;
    } else {
      const scoop = ballApproaching ? 0.48 : 0.08 * Math.sin(totalTime * 3.5);
      leftPaw.rotation.x = scoop;
      rightPaw.rotation.x = scoop;
      leftPaw.rotation.z = ballApproaching ? -0.18 : 0;
      rightPaw.rotation.z = ballApproaching ? 0.18 : 0;
    }

    tailPivot.rotation.z =
      Math.sin(totalTime * (isDivingSlide ? 9 : 5.2)) * 0.28 - moveSpeedX * 0.04;
    tailPivot.rotation.x = isDivingSlide ? -0.35 : swatArc * 0.25;
    headGroup.rotation.x = swatArc * 0.24 + (isDivingSlide ? -0.25 : 0);
  };

  return { group, setKittenCount, updateAnimation };
}
