import * as THREE from 'three';

export interface SealVolleyballState {
  totalTime: number;
  moveVelX: number;
  returnProgress: number;
  isDiving: boolean;
}

export interface SealRigController {
  updateVolleyballPose: (state: SealVolleyballState) => void;
  resetPose: () => void;
}

/**
 * Procedural 3D Coastal Harbor Seal ("Sammy") for the Surf Realm beach volleyball court.
 * Articulated neck/head, twin front flippers, and rear tail flukes mapped to
 * beach volleyball nose-boop bumps, lateral slides, and coastal flipper claps.
 */
export function buildSealMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SammySeal';

  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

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
  bodyRoot.add(torso);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), bellyMat);
  belly.scale.set(0.86, 0.65, 1.38);
  belly.position.set(0, 0.19, 0.06);
  bodyRoot.add(belly);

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
    bodyRoot.add(spot);
  }

  // Articulated neck & playful seal head pivot for nose-boop bumps and tracking
  const neckHeadPivot = new THREE.Group();
  neckHeadPivot.position.set(0, 0.42, 0.26);
  bodyRoot.add(neckHeadPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.21, 0.26, 14), bodyMat);
  neck.rotation.x = 0.26;
  neckHeadPivot.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.175, 16, 14), bodyMat);
  head.scale.set(0.98, 0.94, 1.06);
  head.position.set(0, 0.14, 0.08);
  neckHeadPivot.add(head);

  // Sunny coral beach headband + visor brim
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.022, 8, 20), visorMat);
  band.rotation.x = Math.PI / 2 - 0.18;
  band.position.set(0, 0.215, 0.08);
  neckHeadPivot.add(band);

  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.17, 0.018, 12, 1, false, -0.85, 1.7),
    visorMat
  );
  visor.position.set(0, 0.21, 0.16);
  visor.rotation.x = 0.14;
  neckHeadPivot.add(visor);

  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), snoutMat);
    cheek.scale.set(1.1, 0.85, 0.95);
    cheek.position.set(side * 0.056, 0.1, 0.22);
    neckHeadPivot.add(cheek);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), eyeMat);
    eye.position.set(side * 0.09, 0.165, 0.195);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), glintMat);
    glint.position.set(side * 0.082, 0.177, 0.226);
    neckHeadPivot.add(eye, glint);

    for (let w = -1; w <= 1; w++) {
      const whisker = new THREE.Mesh(
        new THREE.CylinderGeometry(0.003, 0.0015, 0.13, 6),
        whiskerMat
      );
      whisker.position.set(side * 0.125, 0.1 + w * 0.014, 0.235);
      whisker.rotation.z = Math.PI / 2 + side * w * 0.14;
      whisker.rotation.y = side * -0.22;
      neckHeadPivot.add(whisker);
    }
  }

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), noseMat);
  nose.scale.set(1.25, 0.82, 0.85);
  nose.position.set(0, 0.128, 0.265);
  neckHeadPivot.add(nose);

  // Articulated front flippers propped jauntily on the sand
  const flipperPivots: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const fPivot = new THREE.Group();
    fPivot.position.set(side * 0.24, 0.14, 0.18);
    const flipper = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), bodyMat);
    flipper.scale.set(1.35, 0.24, 0.72);
    flipper.position.set(side * 0.06, 0, 0);
    flipper.rotation.set(0.1, side * -0.35, side * -0.38);
    fPivot.add(flipper);
    bodyRoot.add(fPivot);
    flipperPivots.push(fPivot);
  }

  // Tapered tail + twin flared rear tail flippers
  const rumpTailPivot = new THREE.Group();
  rumpTailPivot.position.set(0, 0.2, -0.45);
  bodyRoot.add(rumpTailPivot);

  const rump = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.38, 12), bodyMat);
  rump.rotation.x = -Math.PI / 2 - 0.18;
  rumpTailPivot.add(rump);

  for (const side of [-1, 1]) {
    const fluke = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), spotMat);
    fluke.scale.set(0.68, 0.22, 1.5);
    fluke.position.set(side * 0.1, -0.02, -0.21);
    fluke.rotation.y = side * 0.42;
    rumpTailPivot.add(fluke);
  }

  const rig: SealRigController = {
    resetPose: () => {
      bodyRoot.position.set(0, 0, 0);
      bodyRoot.rotation.set(0, 0, 0);
      neckHeadPivot.rotation.set(0, 0, 0);
      flipperPivots[0].rotation.set(0, 0, 0);
      flipperPivots[1].rotation.set(0, 0, 0);
      rumpTailPivot.rotation.set(0, 0, 0);
    },
    updateVolleyballPose: ({ totalTime, moveVelX, returnProgress, isDiving }) => {
      const slideAbs = Math.min(1, Math.abs(moveVelX) / 2.2);
      const boopArc = Math.sin(THREE.MathUtils.clamp(returnProgress, 0, 1) * Math.PI);
      const waddleBob = Math.abs(Math.sin(totalTime * 7.5)) * slideAbs * 0.035;

      bodyRoot.position.y = boopArc * 0.24 + waddleBob - (isDiving ? 0.04 : 0);
      bodyRoot.rotation.z = THREE.MathUtils.clamp(-moveVelX * 0.095, -0.24, 0.24);
      bodyRoot.rotation.x = isDiving ? 0.18 : -boopArc * 0.16;

      // Playful harbor-seal nose-boop pitch toward incoming volleyball + tracking yaw
      neckHeadPivot.rotation.x = -boopArc * 0.48 + (isDiving ? -0.14 : 0);
      neckHeadPivot.rotation.y = THREE.MathUtils.clamp(-moveVelX * 0.16, -0.32, 0.32);

      // Front flipper sand slide & joyful return clap
      const clap = boopArc * 0.65 + Math.sin(totalTime * 4.5) * 0.08;
      flipperPivots[0].rotation.z = -clap + (moveVelX < -0.4 ? 0.25 : 0);
      flipperPivots[1].rotation.z = clap - (moveVelX > 0.4 ? 0.25 : 0);
      flipperPivots[0].rotation.y = boopArc * 0.28;
      flipperPivots[1].rotation.y = -boopArc * 0.28;

      rumpTailPivot.rotation.x = isDiving ? 0.28 : boopArc * 0.22;
      rumpTailPivot.rotation.y = Math.sin(totalTime * 5.2) * (0.1 + slideAbs * 0.18);
    },
  };
  group.userData.sealRig = rig;

  return group;
}
