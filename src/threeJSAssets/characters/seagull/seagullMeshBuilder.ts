import * as THREE from 'three';

export interface SeagullMeshOptions {
  perched?: boolean;
  pirateHat?: boolean;
}

/**
 * Builds a sculpted 3D coastal seagull with plump white body, silver-gray wing coverts,
 * black primary wingtips, yellow hooked beak with red spot, eyes, webbed feet, and
 * optional jaunty pirate tricorn hat for Captain Squawk.
 */
export function buildSeagullMesh(options: SeagullMeshOptions = {}): THREE.Group {
  const { perched = false, pirateHat = false } = options;
  const gull = new THREE.Group();
  gull.name = perched ? 'SeagullPerched' : 'Seagull';

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
  const mantleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.74 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
  const spotMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.42 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.52 });

  const bodyY = perched ? 0.21 : 0.0;

  // Plump teardrop coastal gull torso
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 12), whiteMat);
  body.name = 'Body';
  body.scale.set(0.84, 0.82, 1.48);
  body.position.set(0, bodyY, 0);
  body.rotation.x = perched ? -0.22 : 0.04;
  gull.add(body);

  // Silver-gray coastal mantle saddle across the back
  const mantle = new THREE.Mesh(
    new THREE.SphereGeometry(0.128, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    mantleMat
  );
  mantle.name = 'Mantle';
  mantle.scale.set(0.84, 0.72, 1.32);
  mantle.position.set(0, bodyY + 0.025, -0.02);
  mantle.rotation.x = perched ? -0.22 : 0.04;
  gull.add(mantle);

  // White fanned tail + dark subterminal tip band
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.2, 6), whiteMat);
  tail.name = 'Tail';
  tail.scale.set(1.15, 1, 0.26);
  tail.rotation.x = Math.PI / 2 + (perched ? -0.24 : 0.05);
  tail.position.set(0, bodyY - (perched ? 0.045 : 0.005), -0.22);
  gull.add(tail);

  const tailBand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.04), tipMat);
  tailBand.position.set(0, bodyY - (perched ? 0.068 : 0.002), -0.285);
  tailBand.rotation.x = perched ? -0.24 : 0.05;
  gull.add(tailBand);

  // Graceful white neck & rounded head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.08, 0.13, 12), whiteMat);
  neck.position.set(0, bodyY + (perched ? 0.12 : 0.04), perched ? 0.12 : 0.16);
  neck.rotation.x = perched ? 0.22 : 1.05;
  gull.add(neck);

  const headGroup = new THREE.Group();
  headGroup.name = 'Head';
  headGroup.position.set(0, bodyY + (perched ? 0.2 : 0.07), perched ? 0.145 : 0.23);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 12), whiteMat);
  head.scale.set(0.92, 0.92, 1.08);
  headGroup.add(head);

  // Glossy eyes with tiny bright catchlights
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), eyeMat);
    eye.position.set(side * 0.062, 0.015, 0.048);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), whiteMat);
    glint.position.set(side * 0.069, 0.022, 0.058);
    headGroup.add(eye, glint);
  }

  // Iconic golden-yellow hooked gull beak + red gonys spot
  const upperBill = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.125, 8), beakMat);
  upperBill.rotation.x = Math.PI / 2 + 0.08;
  upperBill.position.set(0, -0.002, 0.12);
  headGroup.add(upperBill);

  const billHook = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.036, 6), beakMat);
  billHook.rotation.x = Math.PI * 0.72;
  billHook.position.set(0, -0.016, 0.175);
  headGroup.add(billHook);

  const redSpot = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), spotMat);
  redSpot.position.set(0, -0.018, 0.142);
  headGroup.add(redSpot);

  if (pirateHat) {
    const hatGroup = new THREE.Group();
    hatGroup.name = 'CaptainTricornHat';
    hatGroup.position.set(0, 0.072, 0.0);
    hatGroup.rotation.set(-0.08, 0.08, 0.12);
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.35,
      metalness: 0.45,
    });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.024, 3), hatMat);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.076, 0.068, 10), hatMat);
    crown.position.y = 0.034;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.079, 0.018, 10), goldTrimMat);
    band.position.y = 0.016;
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.018, 0), goldTrimMat);
    emblem.position.set(0, 0.042, 0.068);
    hatGroup.add(brim, crown, band, emblem);
    headGroup.add(hatGroup);
  }
  gull.add(headGroup);

  // Articulated wings (folded sleekly when perched, gull-arched when soaring)
  for (const side of [-1, 1]) {
    const wingPivot = new THREE.Group();
    wingPivot.name = side < 0 ? 'Wing_Left' : 'Wing_Right';

    if (perched) {
      wingPivot.position.set(side * 0.088, bodyY + 0.012, -0.01);
      const covert = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), mantleMat);
      covert.scale.set(0.36, 0.68, 1.55);
      covert.rotation.x = -0.24;
      covert.rotation.y = side * -0.08;
      const primary = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.21, 7), tipMat);
      primary.scale.set(0.55, 1, 0.9);
      primary.rotation.x = -Math.PI / 2 - 0.16;
      primary.rotation.z = side * 0.16;
      primary.position.set(side * -0.012, -0.065, -0.17);
      const whiteMirror = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 6), whiteMat);
      whiteMirror.position.set(side * 0.008, -0.055, -0.19);
      wingPivot.add(covert, primary, whiteMirror);
    } else {
      wingPivot.position.set(side * 0.07, bodyY + 0.03, 0.02);
      const innerWing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.024, 0.14), mantleMat);
      innerWing.position.set(side * 0.14, 0.035, 0);
      innerWing.rotation.z = side * 0.24;
      innerWing.rotation.y = side * -0.08;

      const outerWing = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.018, 0.1), tipMat);
      outerWing.position.set(side * 0.36, 0.042, -0.045);
      outerWing.rotation.z = side * -0.14;
      outerWing.rotation.y = side * -0.24;

      const edgeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.016, 0.035), whiteMat);
      edgeTrim.position.set(side * 0.14, 0.032, -0.072);
      edgeTrim.rotation.z = side * 0.24;

      wingPivot.add(innerWing, outerWing, edgeTrim);
    }
    gull.add(wingPivot);
  }

  // Slender orange legs & webbed feet (standing cleanly at y = 0 when perched)
  for (const side of [-1, 1]) {
    if (perched) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.01, 0.145, 7), legMat);
      leg.position.set(side * 0.048, 0.08, 0.01);
      const foot = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.085, 3), legMat);
      foot.scale.set(1.1, 1, 0.22);
      foot.rotation.x = Math.PI / 2;
      foot.position.set(side * 0.048, 0.012, 0.038);
      gull.add(leg, foot);
    } else {
      const tuckedFoot = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.014, 0.065), legMat);
      tuckedFoot.position.set(side * 0.035, bodyY - 0.065, -0.11);
      gull.add(tuckedFoot);
    }
  }

  return gull;
}
