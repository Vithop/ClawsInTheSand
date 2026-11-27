import * as THREE from 'three';

/**
 * Procedural 3D Coastal Harbor Seal ("Sammy") for the Surf Realm beach volleyball court.
 * Sleek silver-blue spotted body, expressive dark eyes, whiskered snout, flippers,
 * flared tail flukes, and sunny coral headband.
 */
export function buildSealMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SammySeal';

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.42,
    metalness: 0.08,
  });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });
  const spotMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5 });
  const snoutMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.48 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12 });
  const glintMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.45,
    roughness: 0.1,
  });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.48 });
  const whiskerMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });

  // Plump tapered coastal seal torso + pale belly
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), bodyMat);
  torso.scale.set(0.92, 0.85, 1.55);
  torso.position.set(0, 0.25, 0);
  torso.rotation.x = -0.12;
  group.add(torso);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), bellyMat);
  belly.scale.set(0.86, 0.65, 1.38);
  belly.position.set(0, 0.19, 0.06);
  group.add(belly);

  // Cute dark harbor-seal dappled spots along the flanks
  const spotOffsets: Array<[number, number, number, number]> = [
    [-0.22, 0.31, -0.05, 0.045],
    [0.21, 0.33, 0.02, 0.04],
    [-0.18, 0.28, -0.22, 0.036],
    [0.19, 0.27, -0.18, 0.042],
    [0, 0.44, -0.14, 0.048],
  ];
  for (const [sx, sy, sz, sr] of spotOffsets) {
    const spot = new THREE.Mesh(new THREE.SphereGeometry(sr, 8, 6), spotMat);
    spot.scale.set(1, 0.45, 1.15);
    spot.position.set(sx, sy, sz);
    group.add(spot);
  }

  // Upward-curving chest neck & rounded playful seal head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.21, 0.26, 14), bodyMat);
  neck.position.set(0, 0.42, 0.26);
  neck.rotation.x = 0.26;
  group.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.175, 16, 14), bodyMat);
  head.scale.set(0.98, 0.94, 1.06);
  head.position.set(0, 0.56, 0.34);
  group.add(head);

  // Sunny coral beach headband + visor brim
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.022, 8, 20), visorMat);
  band.rotation.x = Math.PI / 2 - 0.18;
  band.position.set(0, 0.635, 0.34);
  group.add(band);

  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.17, 0.018, 12, 1, false, -0.85, 1.7),
    visorMat
  );
  visor.position.set(0, 0.63, 0.42);
  visor.rotation.x = 0.14;
  group.add(visor);

  // Chubby whisker cheeks, button nose & whiskers
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), snoutMat);
    cheek.scale.set(1.1, 0.85, 0.95);
    cheek.position.set(side * 0.056, 0.52, 0.48);
    group.add(cheek);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), eyeMat);
    eye.position.set(side * 0.09, 0.585, 0.455);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), glintMat);
    glint.position.set(side * 0.082, 0.597, 0.486);
    group.add(eye, glint);

    for (let w = -1; w <= 1; w++) {
      const whisker = new THREE.Mesh(
        new THREE.CylinderGeometry(0.003, 0.0015, 0.13, 6),
        whiskerMat
      );
      whisker.position.set(side * 0.125, 0.52 + w * 0.014, 0.495);
      whisker.rotation.z = Math.PI / 2 + side * w * 0.14;
      whisker.rotation.y = side * -0.22;
      group.add(whisker);
    }
  }

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), noseMat);
  nose.scale.set(1.25, 0.82, 0.85);
  nose.position.set(0, 0.548, 0.525);
  group.add(nose);

  // Front flippers propped jauntily on the sand
  for (const side of [-1, 1]) {
    const flipper = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), bodyMat);
    flipper.scale.set(1.35, 0.24, 0.72);
    flipper.position.set(side * 0.3, 0.14, 0.18);
    flipper.rotation.set(0.1, side * -0.35, side * -0.38);
    group.add(flipper);
  }

  // Tapered tail + twin flared rear tail flippers
  const rump = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.38, 12), bodyMat);
  rump.rotation.x = -Math.PI / 2 - 0.18;
  rump.position.set(0, 0.2, -0.45);
  group.add(rump);

  for (const side of [-1, 1]) {
    const fluke = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), spotMat);
    fluke.scale.set(0.68, 0.22, 1.5);
    fluke.position.set(side * 0.1, 0.18, -0.66);
    fluke.rotation.y = side * 0.42;
    group.add(fluke);
  }

  return group;
}
