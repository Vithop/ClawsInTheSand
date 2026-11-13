import * as THREE from 'three';

export interface BuiltCatPaw {
  paw: THREE.Group;
  claws: THREE.Group[];
  toes: THREE.Mesh[];
}

/**
 * Builds a ginger tabby forearm with stripes and soft fur material.
 */
export function buildCatArmMesh(): THREE.Group {
  const group = new THREE.Group();
  const armGeo = new THREE.CylinderGeometry(0.11, 0.15, 1.0, 16);
  const armMat = new THREE.MeshStandardMaterial({
    color: 0xdf7a28,
    roughness: 0.85,
    metalness: 0.05,
  });
  group.add(new THREE.Mesh(armGeo, armMat));

  const stripeGeo = new THREE.TorusGeometry(0.13, 0.012, 8, 16);
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x9c4810, roughness: 0.9 });
  for (let i = 0; i < 2; i++) {
    const stripe = new THREE.Mesh(stripeGeo, stripeMat);
    stripe.rotation.x = Math.PI / 2;
    stripe.position.set(0, -0.18 + i * 0.36, 0);
    group.add(stripe);
  }

  return group;
}

/**
 * Procedurally builds a feline cat paw mitten with cream fur, pink toe beans, and claws.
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
  const toeOffsets = [-0.11, -0.04, 0.04, 0.11];

  toeOffsets.forEach((tx, idx) => {
    const toeGeo = new THREE.SphereGeometry(0.042, 10, 10);
    toeGeo.scale(0.9, 0.5, 1.2);
    const toe = new THREE.Mesh(toeGeo, padMat);
    const baseY = 0.02;
    const baseZ = -0.12 - (idx === 1 || idx === 2 ? 0.02 : 0);
    toe.position.set(tx, baseY, baseZ);
    toe.userData.baseY = baseY;
    paw.add(toe);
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
      clawGroup.position.set(tx, 0.04, -0.16);
      clawGroup.scale.set(0.2, 0.2, 0.2);
      paw.add(clawGroup);
      claws.push(clawGroup);
    }
  });

  return { paw, claws, toes };
}
