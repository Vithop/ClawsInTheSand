import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';

/**
 * Procedural 3D Ancient Sea Turtle (Barnacle) for the Deep Realm Tide-Pool Cove.
 * Features a sculpted multi-scute hexagonal carapace (vertebral, costal, marginal rim),
 * concentric growth rings, tiny limestone sea-barnacles, sculpted paddle flippers,
 * and wise expressive brows.
 */
export function buildTurtleMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'BarnacleTurtle';

  const batch = new GeometryBatchCollector();
  const shellBaseMat = new THREE.MeshStandardMaterial({
    color: 0x245940,
    roughness: 0.76,
    metalness: 0.05,
  });
  const scuteOuterMat = new THREE.MeshStandardMaterial({
    color: 0x357554,
    roughness: 0.66,
    metalness: 0.06,
  });
  const scuteCenterMat = new THREE.MeshStandardMaterial({
    color: 0x5f8f5c,
    roughness: 0.6,
  });
  const rimScuteMat = new THREE.MeshStandardMaterial({
    color: 0x8a9a5b,
    roughness: 0.72,
  });
  const grooveMat = new THREE.MeshStandardMaterial({
    color: 0x163828,
    roughness: 0.88,
  });
  const barnacleMat = new THREE.MeshStandardMaterial({
    color: 0xe2dcc8,
    roughness: 0.85,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0x5c8d62,
    roughness: 0.8,
  });
  const scaleMat = new THREE.MeshStandardMaterial({
    color: 0x3e6b48,
    roughness: 0.75,
  });
  const plastronMat = new THREE.MeshStandardMaterial({
    color: 0xe6d2a2,
    roughness: 0.85,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.14,
  });
  const glintMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.4,
    roughness: 0.1,
  });

  // 1. Domed carapace core + warm cream plastron belly
  const carapaceGeo = new THREE.SphereGeometry(0.46, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52);
  batch.add(carapaceGeo, shellBaseMat, 'CarapaceBase', {
    position: [0, 0.19, 0],
    scale: [1.0, 0.72, 1.24],
  });

  const plastronGeo = new THREE.CylinderGeometry(0.43, 0.39, 0.1, 18);
  batch.add(plastronGeo, plastronMat, 'PlastronBelly', {
    position: [0, 0.15, 0],
    scale: [0.96, 1.0, 1.2],
  });

  // 2. Scalloped marginal scute skirt (16 beveled plates ringing the shell edge)
  const rimPlateGeo = new THREE.BoxGeometry(0.16, 0.055, 0.12);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rx = Math.sin(a) * 0.455;
    const rz = Math.cos(a) * 0.56;
    batch.add(
      rimPlateGeo,
      i % 2 === 0 ? rimScuteMat : scuteOuterMat,
      i % 2 === 0 ? 'MarginalRimLight' : 'ScuteOuter',
      {
        position: [rx, 0.205, rz],
        rotation: [Math.cos(a) * 0.24, a, -Math.sin(a) * 0.24],
      },
      false
    );
  }
  rimPlateGeo.dispose();

  // 3. Central hexagonal vertebral scutes along spine with concentric growth-ring caps
  const vertebralZ = [-0.36, -0.18, 0.0, 0.18, 0.36];
  const hexGrooveGeo = new THREE.CylinderGeometry(0.125, 0.145, 0.045, 6);
  const hexMainGeo = new THREE.CylinderGeometry(0.105, 0.122, 0.05, 6);
  const hexRingGeo = new THREE.CylinderGeometry(0.062, 0.075, 0.036, 6);

  vertebralZ.forEach((zPos, idx) => {
    const t = Math.abs(zPos) / 0.54;
    const ySurf = 0.19 + Math.sqrt(Math.max(0.05, 1 - t * t)) * 0.325;
    const pitch = zPos * 0.82;
    const scaleFactor = idx === 2 ? 1.08 : idx === 0 || idx === 4 ? 0.78 : 0.96;

    batch.add(
      hexGrooveGeo,
      grooveMat,
      'ScuteGrooves',
      {
        position: [0, ySurf - 0.005, zPos],
        rotation: [pitch, Math.PI / 6, 0],
        scale: [scaleFactor, 1, scaleFactor],
      },
      false
    );
    batch.add(
      hexMainGeo,
      scuteOuterMat,
      'ScuteOuter',
      {
        position: [0, ySurf + 0.012, zPos],
        rotation: [pitch, Math.PI / 6, 0],
        scale: [scaleFactor, 1, scaleFactor],
      },
      false
    );
    batch.add(
      hexRingGeo,
      scuteCenterMat,
      'ScuteHighlight',
      {
        position: [0, ySurf + 0.028, zPos],
        rotation: [pitch, Math.PI / 6, 0],
        scale: [scaleFactor, 1, scaleFactor],
      },
      false
    );
  });

  // 4. Lateral costal scutes (4 sculpted angled hexagonal plates per flank)
  const costalSpecs: Array<[number, number, number]> = [
    [0.24, -0.26, 0.82],
    [0.29, -0.09, 0.96],
    [0.29, 0.09, 0.96],
    [0.24, 0.26, 0.82],
  ];
  for (const side of [-1, 1]) {
    for (const [cx, cz, sc] of costalSpecs) {
      const nx = (side * cx) / 0.46;
      const nz = cz / 0.57;
      const rSq = Math.min(0.92, nx * nx + nz * nz);
      const cy = 0.19 + Math.sqrt(1 - rSq) * 0.32;
      const roll = -side * 0.62;
      const pitch = cz * 0.68;

      batch.add(
        hexGrooveGeo,
        grooveMat,
        'ScuteGrooves',
        {
          position: [side * cx, cy - 0.006, cz],
          rotation: [pitch, 0, roll],
          scale: [sc * 0.95, 0.9, sc * 1.05],
        },
        false
      );
      batch.add(
        hexMainGeo,
        scuteOuterMat,
        'ScuteOuter',
        {
          position: [side * cx * 1.02, cy + 0.01, cz],
          rotation: [pitch, 0, roll],
          scale: [sc * 0.9, 0.9, sc * 0.98],
        },
        false
      );
      batch.add(
        hexRingGeo,
        scuteCenterMat,
        'ScuteHighlight',
        {
          position: [side * cx * 1.04, cy + 0.024, cz],
          rotation: [pitch, 0, roll],
          scale: [sc * 0.82, 0.9, sc * 0.9],
        },
        false
      );
    }
  }
  hexGrooveGeo.dispose();
  hexMainGeo.dispose();
  hexRingGeo.dispose();

  // 5. Signature ancient sea-barnacles nestled charmingly on Barnacle's shell
  const barnacleSpots: Array<[number, number, number, number]> = [
    [0.26, 0.39, -0.18, 1.0],
    [0.32, 0.34, -0.11, 0.78],
    [-0.28, 0.37, 0.15, 0.9],
    [-0.22, 0.42, 0.22, 0.68],
  ];
  const barnacleGeo = new THREE.CylinderGeometry(0.024, 0.044, 0.042, 7);
  for (const [bx, by, bz, bs] of barnacleSpots) {
    batch.add(
      barnacleGeo,
      barnacleMat,
      'ShellBarnacles',
      {
        position: [bx, by, bz],
        rotation: [bz * 0.6, bx * 2, -bx * 0.9],
        scale: [bs, bs, bs],
      },
      false
    );
  }
  barnacleGeo.dispose();

  // 6. Neck, expressive wise head, drooping brows & glossy catchlight eyes
  batch.add(new THREE.CylinderGeometry(0.09, 0.115, 0.22, 12), skinMat, 'TurtleSkin', {
    position: [0, 0.24, 0.46],
    rotation: [1.18, 0, 0],
  });
  batch.add(new THREE.SphereGeometry(0.155, 16, 14), skinMat, 'TurtleSkin', {
    position: [0, 0.295, 0.6],
    scale: [0.94, 0.86, 1.15],
  });
  for (const side of [-1, 1]) {
    batch.add(new THREE.SphereGeometry(0.032, 10, 10), eyeMat, 'TurtleEyes', {
      position: [side * 0.095, 0.33, 0.7],
    });
    batch.add(new THREE.SphereGeometry(0.011, 6, 6), glintMat, 'TurtleEyeGlints', {
      position: [side * 0.104, 0.342, 0.724],
    });
    batch.add(new THREE.BoxGeometry(0.072, 0.02, 0.045), scaleMat, 'TurtleScales', {
      position: [side * 0.092, 0.365, 0.695],
      rotation: [0.1, side * -0.15, side * -0.22],
    });
  }

  // 7. Sculpted tapered paddle flippers with coastal scale accents (replaces boxes)
  const flipperSpecs: Array<[number, number, number, number, number, number]> = [
    [-0.45, 0.14, 0.3, 0.36, 0.22, 1.0],
    [0.45, 0.14, 0.3, -0.36, -0.22, 1.0],
    [-0.36, 0.12, -0.35, 0.62, 0.16, 0.78],
    [0.36, 0.12, -0.35, -0.62, -0.16, 0.78],
  ];
  const paddleGeo = new THREE.SphereGeometry(0.18, 12, 10);
  const scaleDotGeo = new THREE.CylinderGeometry(0.034, 0.038, 0.018, 6);
  for (const [fx, fy, fz, rotY, rotZ, sc] of flipperSpecs) {
    batch.add(
      paddleGeo,
      skinMat,
      'TurtleSkin',
      {
        position: [fx, fy, fz],
        rotation: [0, rotY, rotZ],
        scale: [1.35 * sc, 0.22, 0.62 * sc],
      },
      false
    );
    batch.add(
      scaleDotGeo,
      scaleMat,
      'TurtleScales',
      {
        position: [fx * 1.04, fy + 0.032, fz],
        rotation: [0, rotY, rotZ],
        scale: [sc, 1, sc],
      },
      false
    );
  }
  paddleGeo.dispose();
  scaleDotGeo.dispose();

  // Short tapered tail
  batch.add(new THREE.ConeGeometry(0.055, 0.2, 8), skinMat, 'TurtleSkin', {
    position: [0, 0.155, -0.6],
    rotation: [-Math.PI / 2, 0, 0],
  });

  batch.flushInto(group);
  return group;
}
