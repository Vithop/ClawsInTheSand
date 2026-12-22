import * as THREE from 'three';

export interface MouseVolleyballState {
  totalTime: number;
  moveVelX: number;
  returnProgress: number;
  isDiving: boolean;
}

export interface MouseRigController {
  updateVolleyballPose: (state: MouseVolleyballState) => void;
  resetPose: () => void;
}

/**
 * Procedural 3D Coastal Beach Mouse ("Pip") for the Surf Realm beach volleyball court.
 * Articulated head/ears, twin bump-set forearms, and curling tail mapped to
 * quick lateral dashes and high double-foot volleyball hop-bumps.
 */
export function buildMouseMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'PipBeachMouse';

  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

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
  bodyRoot.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 12), bellyMat);
  belly.scale.set(0.88, 1.02, 0.72);
  belly.position.set(0, 0.19, 0.085);
  bodyRoot.add(belly);

  // Cute coastal red neck bandana
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.022, 8, 16), bandanaMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.35, 0.02);
  bodyRoot.add(collar);

  const kerchief = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.11, 3), bandanaMat);
  kerchief.rotation.x = Math.PI;
  kerchief.position.set(0, 0.305, 0.145);
  bodyRoot.add(kerchief);

  // Expressive pointed mouse head + big round ears pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.45, 0.06);
  bodyRoot.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), furMat);
  head.scale.set(0.96, 0.88, 1.12);
  headPivot.add(head);

  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.15, 12), furMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, -0.02, 0.15);
  headPivot.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), noseMat);
  nose.position.set(0, -0.015, 0.225);
  headPivot.add(nose);

  const earPivots: THREE.Group[] = [];
  const armPivots: THREE.Group[] = [];

  for (const side of [-1, 1]) {
    const earPivot = new THREE.Group();
    earPivot.position.set(side * 0.135, 0.135, -0.05);
    const outerEar = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.028, 16), furMat);
    outerEar.rotation.x = Math.PI / 2;
    outerEar.rotation.z = side * -0.18;
    outerEar.rotation.y = side * -0.25;
    const innerEar = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.076, 0.018, 14), pinkMat);
    innerEar.rotation.x = Math.PI / 2;
    innerEar.rotation.z = side * -0.18;
    innerEar.rotation.y = side * -0.25;
    innerEar.position.set(side * -0.003, 0, 0.012);
    earPivot.add(outerEar, innerEar);
    earPivots.push(earPivot);
    headPivot.add(earPivot);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), eyeMat);
    eye.position.set(side * 0.076, 0.025, 0.11);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), glintMat);
    glint.position.set(side * 0.068, 0.036, 0.137);
    headPivot.add(eye, glint);

    for (let w = -1; w <= 1; w++) {
      const whisker = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0025, 0.0012, 0.12, 6),
        whiskerMat
      );
      whisker.position.set(side * 0.088, -0.025 + w * 0.012, 0.185);
      whisker.rotation.z = Math.PI / 2 + side * w * 0.16;
      whisker.rotation.y = side * -0.18;
      headPivot.add(whisker);
    }

    // Little front bump-set paws
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.12, 0.25, 0.12);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), pinkMat);
    paw.scale.set(0.9, 0.72, 1.25);
    paw.position.set(0, 0, 0.035);
    armPivot.add(paw);
    armPivots.push(armPivot);
    bodyRoot.add(armPivot);

    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), pinkMat);
    foot.scale.set(0.9, 0.45, 1.55);
    foot.position.set(side * 0.095, 0.025, 0.08);
    bodyRoot.add(foot);
  }

  // Long playful curling pink mouse tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.1, -0.16);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.04, -0.02, -0.16),
    new THREE.Vector3(0.14, 0.06, -0.26),
    new THREE.Vector3(0.09, 0.18, -0.3),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 14, 0.018, 8, false), pinkMat);
  tailPivot.add(tail);
  bodyRoot.add(tailPivot);

  const rig: MouseRigController = {
    resetPose: () => {
      bodyRoot.position.set(0, 0, 0);
      bodyRoot.rotation.set(0, 0, 0);
      headPivot.rotation.set(0, 0, 0);
      earPivots[0].rotation.set(0, 0, 0);
      earPivots[1].rotation.set(0, 0, 0);
      armPivots[0].rotation.set(0, 0, 0);
      armPivots[1].rotation.set(0, 0, 0);
      tailPivot.rotation.set(0, 0, 0);
    },
    updateVolleyballPose: ({ totalTime, moveVelX, returnProgress, isDiving }) => {
      const dashAbs = Math.min(1, Math.abs(moveVelX) / 2.2);
      const hopArc = Math.sin(THREE.MathUtils.clamp(returnProgress, 0, 1) * Math.PI);
      const scurries = Math.abs(Math.sin(totalTime * 11.5)) * dashAbs * 0.045;

      bodyRoot.position.y = hopArc * 0.34 + scurries;
      bodyRoot.rotation.z = THREE.MathUtils.clamp(-moveVelX * 0.11, -0.26, 0.26);
      bodyRoot.rotation.x = isDiving ? 0.24 : -hopArc * 0.18;

      headPivot.rotation.x = -hopArc * 0.32;
      headPivot.rotation.y = THREE.MathUtils.clamp(-moveVelX * 0.18, -0.35, 0.35);

      const earFlatten = hopArc * 0.35 + dashAbs * 0.18;
      const earTwitch = Math.sin(totalTime * 9) * 0.06;
      earPivots[0].rotation.x = -earFlatten;
      earPivots[1].rotation.x = -earFlatten;
      earPivots[0].rotation.z = earTwitch;
      earPivots[1].rotation.z = -earTwitch;

      // Raise twin little pink paws together into an eager forearm bump pass
      const armRaise = -hopArc * 1.45 - (isDiving ? 0.7 : 0);
      armPivots[0].rotation.x = armRaise;
      armPivots[1].rotation.x = armRaise;
      armPivots[0].rotation.y = hopArc * 0.35;
      armPivots[1].rotation.y = -hopArc * 0.35;

      tailPivot.rotation.y = Math.sin(totalTime * 8.5) * (0.14 + dashAbs * 0.24);
      tailPivot.rotation.x = hopArc * 0.4 + (isDiving ? 0.3 : 0);
    },
  };
  group.userData.mouseRig = rig;

  return group;
}
