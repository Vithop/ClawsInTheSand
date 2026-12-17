import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';

export type BusterBandanaStyle = 'cyan' | 'coral' | 'nebula' | 'stripes' | 'gold';

const BANDANA_COLORS: Record<BusterBandanaStyle, { main: string; emissive?: string }> = {
  cyan: { main: '#06b6d4' },
  coral: { main: '#fb7185' },
  nebula: { main: '#6366f1', emissive: '#312e81' },
  stripes: { main: '#0284c7' },
  gold: { main: '#f59e0b' },
};

export interface DogRigParts {
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftEar: THREE.Group;
  rightEar: THREE.Group;
  tongue: THREE.Mesh;
  mouthAnchor: THREE.Group;
  tailSegments: [THREE.Group, THREE.Group, THREE.Group];
  rightArmUpper: THREE.Group;
  rightArmLower: THREE.Group;
  leftPawGroup: THREE.Group;
  bandanaMat: THREE.MeshStandardMaterial;
  hitMesh: THREE.Mesh;
  armUpperLen: number;
  armLowerLen: number;
}

/**
 * Builds Buster the Golden Beach Pup with batched low-poly golden fur, cream chest & oval muzzle,
 * drooping rounded floppy retriever ears, glossy dark eyes with dual white catchlights,
 * panting pink tongue, unlockable neckerchief bandana + gold tag, 3-segment tail,
 * compact front paws, and 2-bone IK stamping arm.
 */
export function buildDogCharacterMeshes(): DogRigParts {
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'buster_body';

  const goldenMat = new THREE.MeshStandardMaterial({ color: '#eab354', roughness: 0.78 });
  const warmGoldMat = new THREE.MeshStandardMaterial({ color: '#d99b38', roughness: 0.8 });
  const creamMat = new THREE.MeshStandardMaterial({ color: '#fef3d8', roughness: 0.76 });
  const noseMat = new THREE.MeshStandardMaterial({ color: '#27201c', roughness: 0.28 });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: '#171412',
    roughness: 0.14,
    metalness: 0.1,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const tongueMat = new THREE.MeshStandardMaterial({ color: '#fb7185', roughness: 0.45 });
  const bandanaMat = new THREE.MeshStandardMaterial({
    color: BANDANA_COLORS.cyan.main,
    roughness: 0.62,
  });
  const tagMat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    roughness: 0.25,
    metalness: 0.72,
  });

  // Batched seated torso, haunches, cream chest ruff, bandana collar & gold tag
  const torsoCol = new GeometryBatchCollector();
  // Main chest & ribcage
  torsoCol.add(new THREE.SphereGeometry(0.24, 14, 12), goldenMat, {
    position: [0, 0.34, 0.02],
    scale: [0.95, 1.15, 0.92],
  });
  // Seated plump rump / haunches resting on sand
  torsoCol.add(new THREE.SphereGeometry(0.23, 12, 10), goldenMat, {
    position: [0, 0.17, -0.09],
    scale: [1.08, 0.82, 1.02],
  });
  // Soft cream chest ruff
  torsoCol.add(new THREE.SphereGeometry(0.165, 12, 10), creamMat, {
    position: [0, 0.34, 0.16],
    scale: [0.92, 1.05, 0.65],
  });
  // Seated back haunch legs & paws
  for (const side of [-1, 1]) {
    torsoCol.add(new THREE.SphereGeometry(0.115, 10, 8), warmGoldMat, {
      position: [side * 0.19, 0.14, -0.03],
      scale: [0.85, 0.95, 1.25],
    });
    torsoCol.add(new THREE.SphereGeometry(0.068, 8, 6), creamMat, {
      position: [side * 0.19, 0.055, 0.11],
      scale: [0.95, 0.62, 1.25],
    });
  }
  // Bright cyan neckerchief bandana wrapped around neck + triangular front bib
  torsoCol.add(new THREE.TorusGeometry(0.165, 0.036, 8, 18), bandanaMat, {
    position: [0, 0.49, 0.05],
    rotation: [Math.PI / 2 + 0.18, 0, 0],
  });
  torsoCol.add(new THREE.ConeGeometry(0.13, 0.17, 4), bandanaMat, {
    position: [0, 0.41, 0.21],
    rotation: [Math.PI + 0.22, Math.PI / 4, 0],
    scale: [1.15, 1.0, 0.35],
  });
  // Gleaming gold collar tag
  torsoCol.add(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 10), tagMat, {
    position: [0, 0.45, 0.245],
    rotation: [Math.PI / 2, 0, 0],
  });
  torsoCol.build(bodyGroup, { namePrefix: 'buster_torso' });

  // Articulated Head Group
  const headGroup = new THREE.Group();
  headGroup.name = 'buster_head';
  headGroup.position.set(0, 0.63, 0.08);
  bodyGroup.add(headGroup);

  const headCol = new GeometryBatchCollector();
  // Rounded skull
  headCol.add(new THREE.SphereGeometry(0.205, 16, 12), goldenMat, {
    scale: [1.02, 0.96, 1.04],
  });
  // Sculpted cream oval muzzle
  headCol.add(new THREE.SphereGeometry(0.115, 12, 10), creamMat, {
    position: [0, -0.04, 0.18],
    scale: [1.04, 0.78, 1.08],
  });
  // Glossy black button nose
  headCol.add(new THREE.SphereGeometry(0.044, 10, 8), noseMat, {
    position: [0, -0.005, 0.285],
    scale: [1.15, 0.85, 0.85],
  });
  // Glossy dark eyes with dual white specular catchlights
  for (const side of [-1, 1]) {
    headCol.add(new THREE.SphereGeometry(0.036, 10, 8), eyeMat, {
      position: [side * 0.088, 0.05, 0.168],
    });
    // Primary + secondary catchlights
    headCol.add(new THREE.SphereGeometry(0.012, 6, 6), catchlightMat, {
      position: [side * 0.088 + 0.012, 0.062, 0.198],
    });
    headCol.add(new THREE.SphereGeometry(0.006, 6, 6), catchlightMat, {
      position: [side * 0.088 - 0.01, 0.04, 0.197],
    });
    // Subtle friendly golden eyebrows
    headCol.add(new THREE.SphereGeometry(0.024, 6, 6), creamMat, {
      position: [side * 0.084, 0.105, 0.155],
      scale: [1.3, 0.55, 0.65],
    });
  }
  headCol.build(headGroup, { namePrefix: 'buster_head_mesh' });

  // Drooping rounded floppy retriever ears (pivoted at upper temple so they bounce softly)
  const buildFloppyEar = (side: -1 | 1): THREE.Group => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.18, 0.075, 0.01);
    const earGeo = new THREE.SphereGeometry(0.095, 10, 8);
    earGeo.scale(0.45, 1.25, 0.82);
    earGeo.translate(side * 0.025, -0.095, 0.01);
    const earMesh = new THREE.Mesh(earGeo, warmGoldMat);
    earMesh.castShadow = true;
    ear.add(earMesh);
    return ear;
  };
  const leftEar = buildFloppyEar(-1);
  const rightEar = buildFloppyEar(1);
  headGroup.add(leftEar, rightEar);

  // Panting pink tongue
  const tongueGeo = new THREE.SphereGeometry(0.036, 8, 6);
  tongueGeo.scale(0.9, 1.35, 0.42);
  tongueGeo.translate(0, -0.035, 0);
  const tongue = new THREE.Mesh(tongueGeo, tongueMat);
  tongue.position.set(0, -0.09, 0.22);
  tongue.rotation.x = 0.25;
  headGroup.add(tongue);

  // Mouth anchor for bone-eating / fetch holding
  const mouthAnchor = new THREE.Group();
  mouthAnchor.name = 'buster_mouth_anchor';
  mouthAnchor.position.set(0, -0.065, 0.27);
  headGroup.add(mouthAnchor);

  // 3-Segment wagging tail
  const tailSegments = [] as unknown as [THREE.Group, THREE.Group, THREE.Group];
  let tailParent: THREE.Object3D = bodyGroup;
  const tailLens = [0.14, 0.13, 0.12];
  const tailRadii = [0.044, 0.036, 0.024];
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? 0.2 : tailLens[i - 1], i === 0 ? -0.26 : 0);
    if (i === 0) seg.rotation.x = -0.68;
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(tailRadii[i] * 0.85, tailRadii[i], tailLens[i], 8).translate(
        0,
        tailLens[i] * 0.5,
        0,
      ),
      i === 2 ? creamMat : goldenMat,
    );
    mesh.castShadow = true;
    seg.add(mesh);
    tailParent.add(seg);
    tailParent = seg;
    tailSegments[i] = seg;
  }

  // Compact grounded left front paw (keeps Buster's face & cyan bandana clear!)
  const leftPawGroup = new THREE.Group();
  leftPawGroup.position.set(-0.145, 0.0, 0.19);
  const leftCol = new GeometryBatchCollector();
  leftCol.add(new THREE.CylinderGeometry(0.046, 0.052, 0.3, 8), goldenMat, {
    position: [0, 0.16, -0.03],
    rotation: [0.18, 0, 0],
  });
  leftCol.add(new THREE.SphereGeometry(0.062, 8, 6), creamMat, {
    position: [0, 0.045, 0.03],
    scale: [1.02, 0.68, 1.24],
  });
  leftCol.build(leftPawGroup, { namePrefix: 'buster_left_paw' });
  bodyGroup.add(leftPawGroup);

  // 2-Bone IK Right Arm for stamping Dog Paw O & carving winning lines
  const armUpperLen = 0.24;
  const armLowerLen = 0.24;
  const rightArmUpper = new THREE.Group();
  rightArmUpper.position.set(0.145, 0.34, 0.14);
  const rUpMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.052, armUpperLen, 8).translate(0, armUpperLen * 0.5, 0),
    goldenMat,
  );
  rUpMesh.castShadow = true;
  rightArmUpper.add(rUpMesh);
  bodyGroup.add(rightArmUpper);

  const rightArmLower = new THREE.Group();
  rightArmLower.position.set(0, armUpperLen, 0);
  const rLowMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.044, armLowerLen, 8).translate(0, armLowerLen * 0.5, 0),
    goldenMat,
  );
  rLowMesh.castShadow = true;
  rightArmLower.add(rLowMesh);
  const rPawMesh = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 6), creamMat);
  rPawMesh.scale.set(1.04, 0.72, 1.24);
  rPawMesh.position.set(0, armLowerLen, 0.015);
  rPawMesh.castShadow = true;
  rightArmLower.add(rPawMesh);
  rightArmUpper.add(rightArmLower);

  // Zero-draw-call Buster click/petting hit proxy
  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 8, 6),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.name = 'buster_hit_proxy';
  hitMesh.position.set(0, 0.42, 0.05);
  hitMesh.userData.interactiveType = 'buster';
  bodyGroup.add(hitMesh);

  return {
    bodyGroup,
    headGroup,
    leftEar,
    rightEar,
    tongue,
    mouthAnchor,
    tailSegments,
    rightArmUpper,
    rightArmLower,
    leftPawGroup,
    bandanaMat,
    hitMesh,
    armUpperLen,
    armLowerLen,
  };
}

export function applyBusterBandanaStyle(
  bandanaMat: THREE.MeshStandardMaterial,
  style: BusterBandanaStyle,
): void {
  const spec = BANDANA_COLORS[style] ?? BANDANA_COLORS.cyan;
  bandanaMat.color.set(spec.main);
  if (spec.emissive) {
    bandanaMat.emissive.set(spec.emissive);
    bandanaMat.emissiveIntensity = 0.4;
  } else {
    bandanaMat.emissive.set('#000000');
    bandanaMat.emissiveIntensity = 0;
  }
}
