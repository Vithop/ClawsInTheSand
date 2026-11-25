import * as THREE from 'three';

/**
 * Procedural 3D Old Sea Turtle (Barnacle) for the Deep Realm Tide-Pool Cove.
 */
export function buildTurtleMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'BarnacleTurtle';

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x2f6f4e,
    roughness: 0.72,
    metalness: 0.06,
  });
  const scuteMat = new THREE.MeshStandardMaterial({
    color: 0x1e4d35,
    roughness: 0.65,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0x5c8d62,
    roughness: 0.82,
  });
  const plastronMat = new THREE.MeshStandardMaterial({
    color: 0xe6d2a2,
    roughness: 0.85,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.25,
  });

  // Domed carapace
  const carapace = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
    shellMat
  );
  carapace.scale.set(1.0, 0.72, 1.24);
  carapace.position.y = 0.2;
  group.add(carapace);

  // Scute ridge plaques along top
  for (let i = -1; i <= 1; i++) {
    const scute = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.06, 6), scuteMat);
    scute.position.set(0, 0.49 - Math.abs(i) * 0.04, i * 0.22);
    group.add(scute);
  }

  // Cream plastron belly
  const plastron = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.1, 16), plastronMat);
  plastron.scale.set(0.95, 1, 1.2);
  plastron.position.y = 0.16;
  group.add(plastron);

  // Head & wise brow
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), skinMat);
  head.scale.set(0.92, 0.86, 1.15);
  head.position.set(0, 0.29, 0.58);
  group.add(head);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
    eye.position.set(side * 0.095, 0.33, 0.69);
    group.add(eye);
  }

  // 4 Flipper paddles
  const flipperSpecs: Array<[number, number, number, number, number]> = [
    [-0.44, 0.14, 0.28, 0.35, 0.3],
    [0.44, 0.14, 0.28, -0.35, -0.3],
    [-0.36, 0.12, -0.34, 0.55, 0.15],
    [0.36, 0.12, -0.34, -0.55, -0.15],
  ];
  for (const [fx, fy, fz, rotY, rotZ] of flipperSpecs) {
    const flipper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.16), skinMat);
    flipper.position.set(fx, fy, fz);
    flipper.rotation.set(0, rotY, rotZ);
    group.add(flipper);
  }

  // Short tail
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 8), skinMat);
  tail.rotation.x = -Math.PI / 2;
  tail.position.set(0, 0.16, -0.58);
  group.add(tail);

  return group;
}
