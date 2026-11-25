import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';
import { type RigJointInfo } from '../../shared/rigTypes';

export interface DogMeshParts {
  torsoGroup: THREE.Group;
  neckGroup: THREE.Group;
  headGroup: THREE.Group;
  jawGroup: THREE.Group;
  mouthAnchor: THREE.Object3D;
  tailMesh: THREE.Mesh;
  tailBase: THREE.Group;
  tailMid: THREE.Group;
  tailTip: THREE.Group;
  leftEar: THREE.Mesh;
  rightEar: THREE.Mesh;
  rightPaw: THREE.Group;
  leftPaw: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  tongue: THREE.Mesh;
  leftUpperLeg: THREE.Group;
  leftElbow: THREE.Group;
  leftLowerLeg: THREE.Group;
  rightUpperLeg: THREE.Group;
  rightElbow: THREE.Group;
  rightLowerLeg: THREE.Group;
  sandHollowMesh: THREE.Mesh;
}

export interface DogMeshBuildOptions {
  group: THREE.Group;
  restHead: THREE.Vector3;
  upperLegLen: number;
  lowerLegLen: number;
  leftShoulder: THREE.Vector3;
  rightShoulder: THREE.Vector3;
  restPawLeft: THREE.Vector3;
  restPawRight: THREE.Vector3;
}

function addSittingHaunchesToBatch(
  batch: GeometryBatchCollector,
  furMat: THREE.Material,
  padMat: THREE.Material
): void {
  const haunchGeo = new THREE.SphereGeometry(0.15, 12, 12);
  haunchGeo.scale(0.75, 1.05, 1.1);
  const hindPawGeo = new THREE.SphereGeometry(0.09, 10, 10);
  hindPawGeo.scale(1.0, 0.58, 1.25);
  const padTipGeo = new THREE.SphereGeometry(0.022, 6, 6);

  for (const side of [-1, 1]) {
    batch.add(haunchGeo, furMat, 'DogTorsoFur', { position: [side * 0.23, 0.18, -0.04] }, false);
    batch.add(hindPawGeo, furMat, 'DogTorsoFur', { position: [side * 0.25, 0.04, 0.12] }, false);
    batch.add(padTipGeo, padMat, 'DogTorsoPads', { position: [side * 0.25, 0.02, 0.22] }, false);
  }
  haunchGeo.dispose();
  hindPawGeo.dispose();
  padTipGeo.dispose();
}

function buildHeadMeshes(
  headGroup: THREE.Group,
  furMat: THREE.Material,
  creamFurMat: THREE.Material,
  blackMat: THREE.Material
): {
  leftEar: THREE.Mesh;
  rightEar: THREE.Mesh;
  tongue: THREE.Mesh;
  jawGroup: THREE.Group;
  mouthAnchor: THREE.Object3D;
} {
  const batch = new GeometryBatchCollector();
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  batch.add(new THREE.SphereGeometry(0.25, 16, 16), furMat, 'DogHeadFur');

  const bridgeGeo = new THREE.SphereGeometry(0.085, 10, 10);
  bridgeGeo.scale(1.1, 0.75, 1.15);
  batch.add(bridgeGeo, furMat, 'DogHeadFur', { position: [0, -0.02, 0.19] });

  const muzzleGeo = new THREE.SphereGeometry(0.125, 14, 12);
  muzzleGeo.scale(1.18, 0.65, 1.15);
  batch.add(muzzleGeo, creamFurMat, 'DogHeadCream', { position: [0, -0.04, 0.21] });

  const noseGeo = new THREE.SphereGeometry(0.046, 10, 10);
  noseGeo.scale(1.25, 0.82, 1.0);
  batch.add(noseGeo, blackMat, 'DogHeadDark', { position: [0, -0.01, 0.34] });

  batch.add(new THREE.SphereGeometry(0.011, 6, 6), whiteMat, 'DogHeadGlints', {
    position: [0.015, 0.005, 0.38],
  });

  const browGeo = new THREE.SphereGeometry(0.042, 8, 8);
  browGeo.scale(1.25, 0.55, 0.7);
  const eyeGeo = new THREE.SphereGeometry(0.038, 10, 10);
  const hlGeo = new THREE.SphereGeometry(0.012, 6, 6);
  for (const ex of [-0.09, 0.09]) {
    batch.add(browGeo, creamFurMat, 'DogHeadCream', { position: [ex, 0.145, 0.215] }, false);
    batch.add(eyeGeo, blackMat, 'DogHeadDark', { position: [ex, 0.075, 0.22] }, false);
    batch.add(hlGeo, whiteMat, 'DogHeadGlints', { position: [ex + 0.012, 0.09, 0.25] }, false);
  }
  browGeo.dispose();
  eyeGeo.dispose();
  hlGeo.dispose();
  batch.flushInto(headGroup);

  const earGeo = new THREE.SphereGeometry(0.095, 14, 12);
  earGeo.scale(0.46, 1.45, 0.82);
  earGeo.translate(0, -0.11, 0);
  const earMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.85 });

  const leftEar = new THREE.Mesh(earGeo, earMat);
  leftEar.position.set(-0.22, 0.11, 0);
  leftEar.rotation.set(0.1, 0, -0.24);
  headGroup.add(leftEar);

  const rightEar = new THREE.Mesh(earGeo, earMat);
  rightEar.position.set(0.22, 0.11, 0);
  rightEar.rotation.set(0.1, 0, 0.24);
  headGroup.add(rightEar);

  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.075, 0.12);
  headGroup.add(jawGroup);

  const lowerMuzzleGeo = new THREE.SphereGeometry(0.095, 12, 10);
  lowerMuzzleGeo.scale(1.1, 0.48, 1.2);
  const lowerMuzzle = new THREE.Mesh(lowerMuzzleGeo, creamFurMat);
  lowerMuzzle.position.set(0, -0.015, 0.1);
  jawGroup.add(lowerMuzzle);

  const tongueGeo = new THREE.SphereGeometry(0.042, 10, 10);
  tongueGeo.scale(0.85, 1.35, 0.35);
  const tongueMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 });
  const tongue = new THREE.Mesh(tongueGeo, tongueMat);
  tongue.name = 'Tongue';
  tongue.position.set(0.0, 0.005, 0.19);
  tongue.rotation.set(2.618, 0.0, -3.142);
  tongue.scale.set(1.75, 1.088, 1.0);
  jawGroup.add(tongue);

  const mouthAnchor = new THREE.Object3D();
  mouthAnchor.name = 'dogMouthAnchor';
  mouthAnchor.position.set(0, -0.02, 0.28);
  headGroup.add(mouthAnchor);

  return { leftEar, rightEar, tongue, jawGroup, mouthAnchor };
}

function buildDogPaw(furMat: THREE.Material, padMat: THREE.Material): THREE.Group {
  const paw = new THREE.Group();
  const batch = new GeometryBatchCollector();
  const mittenGeo = new THREE.SphereGeometry(0.115, 12, 12);
  mittenGeo.scale(1.05, 0.65, 1.25);
  batch.add(mittenGeo, furMat, 'DogPawMitten', { position: [0, 0.04, 0.06] });

  const clawGeo = new THREE.ConeGeometry(0.016, 0.055, 6);
  clawGeo.rotateX(-Math.PI / 3);
  for (const cx of [-0.065, -0.022, 0.022, 0.065]) {
    batch.add(clawGeo, padMat, 'DogPawClaws', { position: [cx, 0.015, 0.17] }, false);
  }
  clawGeo.dispose();

  batch.flushInto(paw);
  return paw;
}

function buildFrontLegChain(
  torsoGroup: THREE.Group,
  upperLegGeo: THREE.BufferGeometry,
  lowerLegGeo: THREE.BufferGeometry,
  elbowCapGeo: THREE.BufferGeometry,
  furMat: THREE.Material,
  upperLegLen: number
): {
  upperLeg: THREE.Group;
  legMesh: THREE.Mesh;
  elbow: THREE.Group;
  lowerLeg: THREE.Group;
} {
  const upperLeg = new THREE.Group();
  const legMesh = new THREE.Mesh(upperLegGeo, furMat);
  upperLeg.add(legMesh);

  const elbow = new THREE.Group();
  elbow.position.set(0, upperLegLen, 0);
  elbow.add(new THREE.Mesh(elbowCapGeo, furMat));

  const lowerLeg = new THREE.Group();
  lowerLeg.add(new THREE.Mesh(lowerLegGeo, furMat));
  elbow.add(lowerLeg);
  upperLeg.add(elbow);
  torsoGroup.add(upperLeg);

  return { upperLeg, legMesh, elbow, lowerLeg };
}

/**
 * Builds Buster the beach dog's procedural 3D meshes and articulated hierarchy.
 * Static sub-meshes on torso, head, and paws are batched per material to minimize draw calls.
 */
export function buildDogRigMeshes(options: DogMeshBuildOptions): DogMeshParts {
  const {
    group,
    restHead,
    upperLegLen,
    lowerLegLen,
    leftShoulder,
    rightShoulder,
    restPawLeft,
    restPawRight,
  } = options;

  const torsoGroup = new THREE.Group();
  group.add(torsoGroup);

  const furMat = new THREE.MeshStandardMaterial({
    color: 0xc27a38,
    roughness: 0.82,
    metalness: 0.05,
  });
  const creamFurMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.85 });
  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.3,
    metalness: 0.1,
  });
  const bandanaMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.65 });
  const tagMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.35,
    metalness: 0.4,
  });

  // 1. Batched Torso, Chest, Sitting Haunches, Shoulders & Bandana
  const torsoBatch = new GeometryBatchCollector();
  const bodyGeo = new THREE.SphereGeometry(0.34, 16, 16);
  bodyGeo.scale(0.88, 1.05, 0.96);
  torsoBatch.add(bodyGeo, furMat, 'DogTorsoFur', { position: [0, 0.36, 0] });

  const chestGeo = new THREE.SphereGeometry(0.21, 12, 12);
  chestGeo.scale(0.75, 0.95, 0.45);
  torsoBatch.add(chestGeo, creamFurMat, 'DogChestFur', { position: [0, 0.36, 0.24] });

  addSittingHaunchesToBatch(torsoBatch, furMat, blackMat);

  const shoulderGeo = new THREE.SphereGeometry(0.088, 12, 12);
  torsoBatch.add(shoulderGeo, furMat, 'DogTorsoFur', { position: leftShoulder }, false);
  torsoBatch.add(shoulderGeo, furMat, 'DogTorsoFur', { position: rightShoulder }, false);
  shoulderGeo.dispose();

  torsoBatch.add(new THREE.TorusGeometry(0.2, 0.026, 10, 24), bandanaMat, 'DogBandana', {
    position: [0, 0.56, 0.07],
    rotation: [Math.PI / 2, 0, 0],
  });
  torsoBatch.add(new THREE.ConeGeometry(0.13, 0.16, 3), bandanaMat, 'DogBandana', {
    position: [0, 0.48, 0.24],
    rotation: [Math.PI + 0.25, Math.PI, 0],
  });
  torsoBatch.add(new THREE.SphereGeometry(0.03, 10, 10), tagMat, 'DogCollarTag', {
    position: [0, 0.53, 0.26],
  });
  torsoBatch.flushInto(torsoGroup);

  // 2. Neck & Head Group
  const neckGroup = new THREE.Group();
  neckGroup.position.copy(restHead);
  torsoGroup.add(neckGroup);

  const headGroup = new THREE.Group();
  neckGroup.add(headGroup);

  const { leftEar, rightEar, tongue, jawGroup, mouthAnchor } = buildHeadMeshes(
    headGroup,
    furMat,
    creamFurMat,
    blackMat
  );

  // 3. 3-Segment Articulated Wagging Tail
  const tailBase = new THREE.Group();
  tailBase.position.set(0, 0.18, -0.26);
  tailBase.rotation.x = -Math.PI / 3;
  torsoGroup.add(tailBase);

  const tail1Geo = new THREE.CylinderGeometry(0.048, 0.065, 0.16, 8);
  tail1Geo.translate(0, 0.08, 0);
  const tailMesh = new THREE.Mesh(tail1Geo, furMat);
  tailBase.add(tailMesh);

  const tailMid = new THREE.Group();
  tailMid.position.set(0, 0.15, 0);
  tailBase.add(tailMid);
  const tail2Geo = new THREE.CylinderGeometry(0.04, 0.048, 0.14, 8);
  tail2Geo.translate(0, 0.07, 0);
  tailMid.add(new THREE.Mesh(tail2Geo, furMat));

  const tailTip = new THREE.Group();
  tailTip.position.set(0, 0.13, 0);
  tailMid.add(tailTip);
  const tail3Geo = new THREE.CylinderGeometry(0.025, 0.04, 0.12, 8);
  tail3Geo.translate(0, 0.06, 0);
  tailTip.add(new THREE.Mesh(tail3Geo, creamFurMat));

  // 4. Hierarchical 2-Bone Front Legs + Paws
  const upperLegGeo = new THREE.CylinderGeometry(0.068, 0.078, upperLegLen, 12);
  upperLegGeo.translate(0, upperLegLen * 0.5, 0);
  const lowerLegGeo = new THREE.CylinderGeometry(0.056, 0.068, lowerLegLen, 12);
  lowerLegGeo.translate(0, lowerLegLen * 0.5, 0);
  const elbowCapGeo = new THREE.SphereGeometry(0.066, 10, 10);

  const leftChain = buildFrontLegChain(
    torsoGroup,
    upperLegGeo,
    lowerLegGeo,
    elbowCapGeo,
    furMat,
    upperLegLen
  );
  const rightChain = buildFrontLegChain(
    torsoGroup,
    upperLegGeo,
    lowerLegGeo,
    elbowCapGeo,
    furMat,
    upperLegLen
  );

  const leftPaw = buildDogPaw(furMat, blackMat);
  leftPaw.position.copy(restPawLeft);
  torsoGroup.add(leftPaw);

  const rightPaw = buildDogPaw(furMat, blackMat);
  rightPaw.position.copy(restPawRight);
  torsoGroup.add(rightPaw);

  const sandHollowMesh = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 16),
    new THREE.MeshStandardMaterial({
      color: 0xc89e58,
      roughness: 0.95,
      transparent: true,
      opacity: 0.45,
    })
  );
  sandHollowMesh.rotation.x = -Math.PI / 2;
  sandHollowMesh.position.set(0, 0.005, 0.06);
  sandHollowMesh.castShadow = false;
  sandHollowMesh.receiveShadow = false;
  group.add(sandHollowMesh);

  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh && child !== sandHollowMesh) {
      child.castShadow = true;
    }
  });

  return {
    torsoGroup,
    neckGroup,
    headGroup,
    jawGroup,
    mouthAnchor,
    tailMesh,
    tailBase,
    tailMid,
    tailTip,
    leftEar,
    rightEar,
    rightPaw,
    leftPaw,
    leftLeg: leftChain.legMesh,
    rightLeg: rightChain.legMesh,
    tongue,
    leftUpperLeg: leftChain.upperLeg,
    leftElbow: leftChain.elbow,
    leftLowerLeg: leftChain.lowerLeg,
    rightUpperLeg: rightChain.upperLeg,
    rightElbow: rightChain.elbow,
    rightLowerLeg: rightChain.lowerLeg,
    sandHollowMesh,
  };
}

export function buildDogRigJoints(parts: DogMeshParts): RigJointInfo[] {
  return [
    {
      name: 'torso',
      label: 'Torso',
      group: parts.torsoGroup,
      defaultRotation: [0, 0, 0],
      min: [-0.6, -0.8, -0.5],
      max: [0.6, 0.8, 0.5],
    },
    {
      name: 'neck',
      label: 'Neck',
      group: parts.neckGroup,
      defaultRotation: [0, 0, 0],
      min: [-0.6, -0.8, -0.5],
      max: [0.8, 0.8, 0.5],
    },
    {
      name: 'head',
      label: 'Head',
      group: parts.headGroup,
      defaultRotation: [0, 0, 0],
      min: [-0.6, -0.9, -0.5],
      max: [0.9, 0.9, 0.5],
    },
    {
      name: 'jaw',
      label: 'Jaw',
      group: parts.jawGroup,
      defaultRotation: [0, 0, 0],
      min: [-0.1, -0.1, -0.1],
      max: [0.7, 0.1, 0.1],
    },
    {
      name: 'leftEar',
      label: 'Left Ear',
      group: parts.leftEar,
      defaultRotation: [0.1, 0, -0.24],
      min: [-0.5, -0.4, -0.9],
      max: [0.5, 0.4, 0.3],
    },
    {
      name: 'rightEar',
      label: 'Right Ear',
      group: parts.rightEar,
      defaultRotation: [0.1, 0, 0.24],
      min: [-0.5, -0.4, -0.3],
      max: [0.5, 0.4, 0.9],
    },
    {
      name: 'tailBase',
      label: 'Tail Base',
      group: parts.tailBase,
      defaultRotation: [-Math.PI / 3, 0, 0],
      min: [-1.5, -0.8, -1.0],
      max: [0.4, 0.8, 1.0],
    },
    {
      name: 'tailMid',
      label: 'Tail Mid',
      group: parts.tailMid,
      defaultRotation: [0, 0, 0],
      min: [-0.8, -0.8, -1.0],
      max: [0.8, 0.8, 1.0],
    },
    {
      name: 'tailTip',
      label: 'Tail Tip',
      group: parts.tailTip,
      defaultRotation: [0, 0, 0],
      min: [-0.8, -0.8, -1.0],
      max: [0.8, 0.8, 1.0],
    },
    {
      name: 'rightPaw',
      label: 'Right Paw',
      group: parts.rightPaw,
      defaultRotation: [0, 0, 0],
      min: [-1.0, -1.0, -1.0],
      max: [1.0, 1.0, 1.0],
    },
    {
      name: 'leftPaw',
      label: 'Left Paw',
      group: parts.leftPaw,
      defaultRotation: [0, 0, 0],
      min: [-1.0, -1.0, -1.0],
      max: [1.0, 1.0, 1.0],
    },
  ];
}
