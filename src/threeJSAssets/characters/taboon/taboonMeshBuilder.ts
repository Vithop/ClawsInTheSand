import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';
import {
  createTaboonFurBumpTexture,
  createTaboonHeadFurTexture,
  createTaboonLimbFurTexture,
  createTaboonTailFurTexture,
  createTaboonTorsoFurTexture,
} from '../../textures/taboonFurTexture';

export type TaboonWearable = 'none' | 'bell' | 'crown' | 'scarf';

export interface TaboonMaterialSet {
  torsoMat: THREE.MeshStandardMaterial;
  limbMat: THREE.MeshStandardMaterial;
  headMat: THREE.MeshStandardMaterial;
  tailMat: THREE.MeshStandardMaterial;
  mittenMat: THREE.MeshStandardMaterial;
  beanMat: THREE.MeshStandardMaterial;
  clawMat: THREE.MeshStandardMaterial;
  eyeMat: THREE.MeshStandardMaterial;
  pupilMat: THREE.MeshStandardMaterial;
  noseMat: THREE.MeshStandardMaterial;
  bellMat: THREE.MeshStandardMaterial;
  extraTextures: THREE.Texture[];
}

export function createTaboonMaterials(): TaboonMaterialSet {
  const torsoTex = createTaboonTorsoFurTexture();
  const limbTex = createTaboonLimbFurTexture();
  const headTex = createTaboonHeadFurTexture();
  const tailTex = createTaboonTailFurTexture();
  const bumpTex = createTaboonFurBumpTexture();

  return {
    torsoMat: new THREE.MeshStandardMaterial({
      map: torsoTex,
      bumpMap: bumpTex,
      bumpScale: 0.014,
      roughness: 0.82,
    }),
    limbMat: new THREE.MeshStandardMaterial({
      map: limbTex,
      bumpMap: bumpTex,
      bumpScale: 0.012,
      roughness: 0.8,
    }),
    headMat: new THREE.MeshStandardMaterial({
      map: headTex,
      bumpMap: bumpTex,
      bumpScale: 0.012,
      roughness: 0.8,
    }),
    tailMat: new THREE.MeshStandardMaterial({
      map: tailTex,
      bumpMap: bumpTex,
      bumpScale: 0.012,
      roughness: 0.82,
    }),
    mittenMat: new THREE.MeshStandardMaterial({
      color: '#faecd7',
      bumpMap: bumpTex,
      bumpScale: 0.008,
      roughness: 0.76,
    }),
    beanMat: new THREE.MeshStandardMaterial({ color: '#f48fb1', roughness: 0.52 }),
    clawMat: new THREE.MeshStandardMaterial({ color: '#fffbeb', roughness: 0.28 }),
    eyeMat: new THREE.MeshStandardMaterial({ color: '#84cc16', roughness: 0.2 }),
    pupilMat: new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.15 }),
    noseMat: new THREE.MeshStandardMaterial({ color: '#fb7185', roughness: 0.45 }),
    bellMat: new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      roughness: 0.28,
      metalness: 0.65,
    }),
    extraTextures: [torsoTex, limbTex, headTex, tailTex, bumpTex],
  };
}

export interface TaboonPovArmRig {
  upperBone: THREE.Group;
  lowerBone: THREE.Group;
  wristJoint: THREE.Group;
  upperMesh: THREE.Mesh;
  lowerMesh: THREE.Mesh;
  toes: THREE.Group[];
  claws: THREE.Mesh[];
  bellAccessory: THREE.Mesh;
  hitMesh: THREE.Mesh;
  upperLen: number;
  lowerLen: number;
}

/**
 * Builds a single 2-bone IK Board-POV cat arm with spotted golden-caramel fur,
 * fluffy cream-white mitten, 4 individual wiggling toes with pink toe beans,
 * curved retractable cream claws, optional ankle bell (#38), and zero-draw-call hit volume.
 */
export function buildTaboonPovArm(mats: TaboonMaterialSet, side: -1 | 1): TaboonPovArmRig {
  const upperLen = 0.46;
  const lowerLen = 0.44;

  const upperBone = new THREE.Group();
  upperBone.name = `taboon_upper_${side < 0 ? 'L' : 'R'}`;

  const upperGeo = new THREE.CylinderGeometry(0.056, 0.068, upperLen, 12);
  upperGeo.translate(0, upperLen * 0.5, 0);
  const upperMesh = new THREE.Mesh(upperGeo, mats.limbMat);
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  upperBone.add(upperMesh);

  const lowerBone = new THREE.Group();
  lowerBone.name = `taboon_lower_${side < 0 ? 'L' : 'R'}`;
  lowerBone.position.set(0, upperLen, 0);
  upperBone.add(lowerBone);

  const lowerGeo = new THREE.CylinderGeometry(0.048, 0.056, lowerLen, 12);
  lowerGeo.translate(0, lowerLen * 0.5, 0);
  const lowerMesh = new THREE.Mesh(lowerGeo, mats.limbMat);
  lowerMesh.castShadow = true;
  lowerMesh.receiveShadow = true;
  lowerBone.add(lowerMesh);

  const wristJoint = new THREE.Group();
  wristJoint.name = `taboon_wrist_${side < 0 ? 'L' : 'R'}`;
  wristJoint.position.set(0, lowerLen, 0);
  lowerBone.add(wristJoint);

  // Cream mitten palm + underside metacarpal pink bean batched into 2 draw calls
  const palmCol = new GeometryBatchCollector();
  palmCol.add(new THREE.SphereGeometry(0.064, 12, 10), mats.mittenMat, {
    position: [0, 0.042, 0.012],
    scale: [1.14, 1.12, 0.72],
    castShadow: true,
    receiveShadow: true,
  });
  palmCol.add(new THREE.SphereGeometry(0.032, 8, 6), mats.beanMat, {
    position: [0, 0.036, -0.022],
    scale: [1.15, 0.9, 0.5],
  });
  palmCol.build(wristJoint, { namePrefix: `taboon_palm_${side < 0 ? 'L' : 'R'}` });

  // 4 sculpted toes with retractable curved cream claws
  const toes: THREE.Group[] = [];
  const claws: THREE.Mesh[] = [];
  const toeOffsets = [-0.042, -0.014, 0.014, 0.042];
  const clawGeo = new THREE.ConeGeometry(0.0085, 0.048, 6);
  clawGeo.rotateX(-0.35);
  clawGeo.translate(0, 0.024, 0);

  for (let i = 0; i < toeOffsets.length; i++) {
    const toeGroup = new THREE.Group();
    const reachY = i === 1 || i === 2 ? 0.098 : 0.086;
    toeGroup.position.set(toeOffsets[i], reachY, 0.012);

    const toeCol = new GeometryBatchCollector();
    toeCol.add(new THREE.SphereGeometry(0.023, 8, 8), mats.mittenMat, {
      scale: [0.96, 1.24, 0.84],
      castShadow: true,
    });
    toeCol.add(new THREE.SphereGeometry(0.012, 6, 6), mats.beanMat, {
      position: [0, 0.004, -0.015],
      scale: [0.9, 1.0, 0.5],
    });
    toeCol.build(toeGroup, { namePrefix: `taboon_toe_${i}` });

    const clawMesh = new THREE.Mesh(clawGeo, mats.clawMat);
    clawMesh.position.set(0, 0.014, -0.004);
    clawMesh.scale.set(1, 0.01, 1);
    clawMesh.visible = false;
    toeGroup.add(clawMesh);

    wristJoint.add(toeGroup);
    toes.push(toeGroup);
    claws.push(clawMesh);
  }

  // Optional shell ankle-bell wearable (#38)
  const bellAccessory = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), mats.bellMat);
  bellAccessory.position.set(side * 0.048, -0.015, 0.036);
  bellAccessory.visible = false;
  wristJoint.add(bellAccessory);

  // Zero-draw-call paw petting hitbox
  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 6),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.name = `taboon_paw_hit_${side < 0 ? 'L' : 'R'}`;
  hitMesh.position.set(0, 0.06, 0);
  hitMesh.userData.interactiveType = 'taboon_paw';
  wristJoint.add(hitMesh);

  return {
    upperBone,
    lowerBone,
    wristJoint,
    upperMesh,
    lowerMesh,
    toes,
    claws,
    bellAccessory,
    hitMesh,
    upperLen,
    lowerLen,
  };
}

/**
 * Builds the LatheGeometry 10-point torso profile (ribcage, waist, pelvis) for quadruped Taboon.
 */
export function createTaboonTorsoGeometry(): THREE.BufferGeometry {
  const points = [
    new THREE.Vector2(0.002, -0.24),
    new THREE.Vector2(0.075, -0.22),
    new THREE.Vector2(0.115, -0.15),
    new THREE.Vector2(0.105, -0.06),
    new THREE.Vector2(0.095, 0.0),
    new THREE.Vector2(0.108, 0.07),
    new THREE.Vector2(0.125, 0.14),
    new THREE.Vector2(0.112, 0.2),
    new THREE.Vector2(0.068, 0.24),
    new THREE.Vector2(0.002, 0.26),
  ];
  const geo = new THREE.LatheGeometry(points, 28);
  geo.rotateX(Math.PI / 2);
  return geo;
}
