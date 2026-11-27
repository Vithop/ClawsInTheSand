import * as THREE from 'three';

/**
 * Procedural 3D Coastal Beach Mouse ("Pip") for the Surf Realm beach volleyball court.
 * Warm sandy-cream fur, oversized pink-lined ears, twitchy pink nose, whiskers,
 * cute little paws, coastal red-striped bandana, and long curling pink tail.
 */
export function buildMouseMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'PipBeachMouse';

  const furMat = new THREE.MeshStandardMaterial({ color: 0xd6bfa2, roughness: 0.8 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.55 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.35 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1 });
  const glintMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.45,
    roughness: 0.1,
  });
  const bandanaMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.65 });
  const whiskerMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.4 });

  // Plump upright pear-shaped beach mouse body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 14), furMat);
  body.scale.set(0.95, 1.12, 1.02);
  body.position.set(0, 0.21, 0);
  group.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 12), bellyMat);
  belly.scale.set(0.88, 1.02, 0.72);
  belly.position.set(0, 0.19, 0.085);
  group.add(belly);

  // Cute coastal red neck bandana
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.022, 8, 16), bandanaMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.35, 0.02);
  group.add(collar);

  const kerchief = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.11, 3), bandanaMat);
  kerchief.rotation.x = Math.PI;
  kerchief.position.set(0, 0.305, 0.145);
  group.add(kerchief);

  // Expressive pointed mouse head + big round ears
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), furMat);
  head.scale.set(0.96, 0.88, 1.12);
  head.position.set(0, 0.45, 0.06);
  group.add(head);

  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.15, 12), furMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, 0.43, 0.21);
  group.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), noseMat);
  nose.position.set(0, 0.435, 0.285);
  group.add(nose);

  for (const side of [-1, 1]) {
    // Oversized round mouse ears with soft pink inner cup
    const outerEar = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.028, 16), furMat);
    outerEar.rotation.x = Math.PI / 2;
    outerEar.rotation.z = side * -0.18;
    outerEar.rotation.y = side * -0.25;
    outerEar.position.set(side * 0.135, 0.585, 0.01);
    group.add(outerEar);

    const innerEar = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.018, 14), pinkMat);
    innerEar.rotation.x = Math.PI / 2;
    innerEar.rotation.z = side * -0.18;
    innerEar.rotation.y = side * -0.25;
    innerEar.position.set(side * 0.132, 0.585, 0.022);
    group.add(innerEar);

    // Big glossy mouse eyes + catchlights
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), eyeMat);
    eye.position.set(side * 0.076, 0.475, 0.17);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), glintMat);
    glint.position.set(side * 0.068, 0.486, 0.197);
    group.add(eye, glint);

    // Delicate whiskers
    for (let w = -1; w <= 1; w++) {
      const whisker = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0025, 0.0012, 0.12, 6),
        whiskerMat
      );
      whisker.position.set(side * 0.088, 0.425 + w * 0.012, 0.245);
      whisker.rotation.z = Math.PI / 2 + side * w * 0.16;
      whisker.rotation.y = side * -0.18;
      group.add(whisker);
    }

    // Little front paws & hind feet
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), pinkMat);
    paw.scale.set(0.9, 0.72, 1.25);
    paw.position.set(side * 0.12, 0.25, 0.155);
    group.add(paw);

    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), pinkMat);
    foot.scale.set(0.9, 0.45, 1.55);
    foot.position.set(side * 0.095, 0.025, 0.08);
    group.add(foot);
  }

  // Long playful curling pink mouse tail
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.1, -0.16),
    new THREE.Vector3(0.04, 0.08, -0.32),
    new THREE.Vector3(0.14, 0.16, -0.42),
    new THREE.Vector3(0.09, 0.28, -0.46),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 14, 0.018, 8, false), pinkMat);
  group.add(tail);

  return group;
}
