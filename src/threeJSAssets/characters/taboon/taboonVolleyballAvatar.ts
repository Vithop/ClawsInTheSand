import * as THREE from 'three';
import { createTaboonMaterials } from './taboonMeshBuilder';
import { buildKittenSouvenirGroup } from '../kitten/kittenSouvenirBuilder';

export interface TaboonVolleyballAvatar {
  group: THREE.Group;
  setKittenCount: (count: number) => void;
  updateAnimation: (totalTime: number, moveSpeedX: number, swatProgress: number) => void;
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

  const updateAnimation = (totalTime: number, moveSpeedX: number, swatProgress: number) => {
    const swatArc = Math.sin(THREE.MathUtils.clamp(swatProgress, 0, 1) * Math.PI);
    bodyRoot.position.y =
      swatArc * 0.28 +
      Math.abs(Math.sin(totalTime * 6)) * Math.min(0.04, Math.abs(moveSpeedX) * 0.01);
    bodyRoot.rotation.z = THREE.MathUtils.clamp(-moveSpeedX * 0.045, -0.22, 0.22);
    bodyRoot.rotation.x = swatArc * -0.22;

    // Paws rise eagerly to volley/spike the ball
    leftPaw.rotation.x = swatArc * 1.45;
    rightPaw.rotation.x = swatArc * 1.65;
    tailPivot.rotation.z = Math.sin(totalTime * 5.2) * 0.26 - moveSpeedX * 0.04;
    headGroup.rotation.x = swatArc * 0.22;
  };

  return { group, setKittenCount, updateAnimation };
}
