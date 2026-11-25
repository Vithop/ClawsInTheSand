import * as THREE from 'three';
import { GeometryBatchCollector } from '../shared/geometryBatcher';
import { disposeObject3DResources } from '../shared/resourceDisposer';

export { disposeObject3DResources };
import { type SouvenirType } from '../../game/souvenirs';
import { DynamicSandBoardTexture } from '../textures/beachTextures';
import { buildKittenSouvenirGroup } from './kittenSouvenirBuilder';

export interface SandParticle3D {
  x: number;
  y: number;
  z: number;
  scale: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  active: boolean;
}

export interface SandParticlePool3D {
  mesh: THREE.InstancedMesh;
  particles: SandParticle3D[];
}

const _particleMatrix = new THREE.Matrix4();
const _particlePos = new THREE.Vector3();
const _particleQuat = new THREE.Quaternion();
const _particleScale = new THREE.Vector3();
const _zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * Creates a reusable pool of 60 3D sand & sparkle particles rendered in a single
 * InstancedMesh draw call (0 draw calls when idle).
 */
export function createParticlePool3D(scene: THREE.Scene): SandParticlePool3D {
  const count = 60;
  const geo = new THREE.SphereGeometry(0.018, 6, 6);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.65,
    metalness: 0.05,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = 'SandParticlesInstanced';
  mesh.visible = false;
  mesh.frustumCulled = false;

  const initColor = new THREE.Color(0xdfb872);
  const particles: SandParticle3D[] = [];
  for (let i = 0; i < count; i++) {
    mesh.setMatrixAt(i, _zeroMatrix);
    mesh.setColorAt(i, initColor);
    particles.push({
      x: 0,
      y: 0,
      z: 0,
      scale: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.6,
      active: false,
    });
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);

  return { mesh, particles };
}

export function updateParticlePool3D(pool: SandParticlePool3D, dt: number) {
  let anyActive = false;
  let dirty = false;

  for (let i = 0; i < pool.particles.length; i++) {
    const p = pool.particles[i];
    if (!p.active) continue;

    dirty = true;
    p.life += dt;
    if (p.life >= p.maxLife) {
      p.active = false;
      p.scale = 0;
      pool.mesh.setMatrixAt(i, _zeroMatrix);
      continue;
    }

    anyActive = true;
    p.vy -= 4.2 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;

    const lifeRatio = Math.min(1, p.life / Math.max(p.maxLife, 0.01));
    p.scale = Math.max(0.15, 1 - lifeRatio * 0.75);

    if (p.y < 0.015) {
      p.y = 0.015;
      p.vx *= 0.5;
      p.vz *= 0.5;
    }

    _particlePos.set(p.x, p.y, p.z);
    _particleScale.setScalar(p.scale);
    _particleMatrix.compose(_particlePos, _particleQuat, _particleScale);
    pool.mesh.setMatrixAt(i, _particleMatrix);
  }

  if (dirty) {
    pool.mesh.instanceMatrix.needsUpdate = true;
  }
  pool.mesh.visible = anyActive;
}

/**
 * Creates the 3D sand board plane and 9 invisible raycast hitboxes.
 */
export function buildSandBoardMeshes(
  scene: THREE.Scene,
  boardTexture: DynamicSandBoardTexture,
  isSoftwareGl: boolean
): { boardPlane: THREE.Mesh; cellBoxes: THREE.Mesh[] } {
  const size = 1.85;
  const geo = new THREE.PlaneGeometry(size, size);
  const mat = new THREE.MeshStandardMaterial({
    map: boardTexture.texture,
    transparent: true,
    roughness: 0.95,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const boardPlane = new THREE.Mesh(geo, mat);
  boardPlane.rotation.x = -Math.PI / 2;
  boardPlane.position.set(0, 0.02, -0.2);
  boardPlane.receiveShadow = !isSoftwareGl;

  const cellBoxes: THREE.Mesh[] = [];
  const step =
    ((boardTexture.size - DynamicSandBoardTexture.PADDING * 2) / 3 / boardTexture.size) * size;
  const hitGeo = new THREE.BoxGeometry(step * 0.96, 0.1, step * 0.96);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  for (let i = 0; i < 9; i++) {
    const { x, y } = boardTexture.getCellCenter(i);
    const worldX = boardPlane.position.x + (x / boardTexture.size - 0.5) * size;
    const worldZ = boardPlane.position.z + (y / boardTexture.size - 0.5) * size;

    const box = new THREE.Mesh(hitGeo, hitMat);
    box.position.set(worldX, 0.05, worldZ);
    box.userData = { cellIndex: i };
    scene.add(box);
    cellBoxes.push(box);
  }

  return { boardPlane, cellBoxes };
}

/**
 * Creates the surging 3D ocean tide wave mesh.
 */
export function buildOceanTideWaveMesh(): THREE.Mesh {
  const waveGeo = new THREE.PlaneGeometry(12, 4, 32, 8);
  const waveMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    roughness: 0.1,
    metalness: 0.2,
  });
  const wave = new THREE.Mesh(waveGeo, waveMat);
  wave.rotation.x = -Math.PI / 2;
  wave.position.set(0, 0.06, -7);
  wave.visible = false;
  return wave;
}

function buildFishSouvenir(group: THREE.Group) {
  const fishGroup = new THREE.Group();

  // Tapered stylized metallic fish body
  const bodyGeo = new THREE.SphereGeometry(0.2, 24, 20);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.14,
    metalness: 0.8,
  });
  const fishBody = new THREE.Mesh(bodyGeo, bodyMat);
  fishBody.scale.set(1.45, 0.68, 0.44);
  fishGroup.add(fishBody);

  // Pearlescent belly highlight strip
  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 16, 12),
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      roughness: 0.18,
      metalness: 0.58,
    })
  );
  belly.scale.set(1.38, 0.44, 0.38);
  belly.position.set(0.01, -0.048, 0);
  fishGroup.add(belly);

  // Cute stylized mouth/lip at front
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.028, 0.009, 8, 14),
    new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.22, metalness: 0.55 })
  );
  mouth.rotation.y = Math.PI / 2;
  mouth.position.set(0.285, -0.01, 0);
  fishGroup.add(mouth);

  // Dense overlapping metallic iridescent scales across both flanks
  const scaleColors = [0x7dd3fc, 0xe0f2fe, 0x38bdf8, 0xa5f3fc, 0x99f6e4, 0xfef08a];
  const scaleGeo = new THREE.CircleGeometry(0.025, 12);
  const scaleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.72,
    roughness: 0.1,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.24,
    side: THREE.DoubleSide,
  });
  const rowConfigs = [
    { y: 0.076, count: 6, xStart: 0.07, xStep: 0.042 },
    { y: 0.05, count: 8, xStart: 0.09, xStep: 0.041 },
    { y: 0.025, count: 9, xStart: 0.1, xStep: 0.04 },
    { y: 0.0, count: 9, xStart: 0.105, xStep: 0.04 },
    { y: -0.025, count: 9, xStart: 0.095, xStep: 0.04 },
    { y: -0.05, count: 8, xStart: 0.085, xStep: 0.041 },
    { y: -0.076, count: 6, xStart: 0.06, xStep: 0.042 },
  ];
  const totalScales = rowConfigs.reduce((acc, r) => acc + r.count * 2, 0);
  const scalesMesh = new THREE.InstancedMesh(scaleGeo, scaleMat, totalScales);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let instanceIdx = 0;

  for (const side of [-1, 1]) {
    rowConfigs.forEach((row, rowIdx) => {
      const stagger = rowIdx % 2 === 1 ? -0.02 : 0;
      const normY = THREE.MathUtils.clamp(row.y / 0.136, -0.92, 0.92);
      for (let i = 0; i < row.count; i++) {
        const x = row.xStart - i * row.xStep + stagger;
        const normX = THREE.MathUtils.clamp(x / 0.29, -0.92, 0.92);
        const radialSq = Math.max(0.03, 1 - normX * normX - normY * normY * 0.72);
        const bodyHalfWidth = Math.sqrt(radialSq) * 0.088;

        dummy.position.set(x, row.y, side * (bodyHalfWidth + 0.004));
        dummy.rotation.set(-side * normY * 0.35, side * (-normX * 0.42 + 0.14), 0);
        dummy.scale.set(1.06, 0.95, 1);
        dummy.updateMatrix();
        scalesMesh.setMatrixAt(instanceIdx, dummy.matrix);

        color.setHex(scaleColors[(instanceIdx + rowIdx * 2) % scaleColors.length]);
        scalesMesh.setColorAt(instanceIdx, color);
        instanceIdx++;
      }
    });
  }
  scalesMesh.instanceMatrix.needsUpdate = true;
  if (scalesMesh.instanceColor) scalesMesh.instanceColor.needsUpdate = true;
  fishGroup.add(scalesMesh);

  // Layered forked caudal tail fin
  const tailPrimaryMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.28,
    metalness: 0.35,
  });
  const tailTipMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    roughness: 0.22,
    metalness: 0.3,
    transparent: true,
    opacity: 0.86,
  });

  [-1, 1].forEach((dir) => {
    const lobe = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 6), tailPrimaryMat);
    lobe.scale.set(1, 1, 0.25);
    lobe.position.set(-0.33, dir * 0.065, 0);
    lobe.rotation.z = dir > 0 ? Math.PI * 0.34 : Math.PI * 0.66;
    fishGroup.add(lobe);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.12, 6), tailTipMat);
    tip.scale.set(1, 1, 0.22);
    tip.position.set(-0.38, dir * 0.1, 0);
    tip.rotation.z = dir > 0 ? Math.PI * 0.34 : Math.PI * 0.66;
    fishGroup.add(tip);
  });

  // Layered dorsal fin
  const dorsalBase = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.16, 5), tailPrimaryMat);
  dorsalBase.scale.set(1.2, 1, 0.22);
  dorsalBase.position.set(-0.02, 0.16, 0);
  dorsalBase.rotation.z = 0.28;
  fishGroup.add(dorsalBase);

  const dorsalCrest = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 5), tailTipMat);
  dorsalCrest.scale.set(1.15, 1, 0.18);
  dorsalCrest.position.set(-0.045, 0.185, 0);
  dorsalCrest.rotation.z = 0.38;
  fishGroup.add(dorsalCrest);

  // Paired pectoral fins + small ventral fin
  [-1, 1].forEach((side) => {
    const pectoral = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.13, 5), tailTipMat);
    pectoral.scale.set(1, 1, 0.2);
    pectoral.position.set(0.06, -0.025, side * 0.092);
    pectoral.rotation.z = Math.PI * 0.62;
    pectoral.rotation.y = side * -0.45;
    fishGroup.add(pectoral);
  });

  const ventral = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 4), tailPrimaryMat);
  ventral.scale.set(1, 1, 0.22);
  ventral.position.set(-0.07, -0.13, 0);
  ventral.rotation.z = Math.PI - 0.35;
  fishGroup.add(ventral);

  // Curved gill arcs + expressive glossy eyes with catchlights on BOTH sides
  const gillMat = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.35 });
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.15,
  });
  const catchlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.45,
    roughness: 0.1,
  });

  [-1, 1].forEach((side) => {
    const gill = new THREE.Mesh(
      new THREE.TorusGeometry(0.055, 0.008, 8, 14, Math.PI * 0.72),
      gillMat
    );
    gill.position.set(0.115, 0.0, side * 0.078);
    gill.rotation.z = -Math.PI * 0.36;
    gill.rotation.y = side * 0.2;
    fishGroup.add(gill);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), scleraMat);
    sclera.position.set(0.185, 0.044, side * 0.066);
    fishGroup.add(sclera);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.023, 10, 10), pupilMat);
    pupil.position.set(0.195, 0.044, side * 0.084);
    fishGroup.add(pupil);

    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 8), catchlightMat);
    catchlight.position.set(0.205, 0.055, side * 0.098);
    fishGroup.add(catchlight);
  });

  group.add(fishGroup);
}

function buildBoneSouvenir(group: THREE.Group) {
  const boneGroup = new THREE.Group();
  const batch = new GeometryBatchCollector();
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    roughness: 0.4,
    metalness: 0.06,
  });

  // Flared hourglass shaft via LatheGeometry
  const lathePoints = [
    new THREE.Vector2(0.068, -0.185),
    new THREE.Vector2(0.052, -0.12),
    new THREE.Vector2(0.041, 0.0),
    new THREE.Vector2(0.052, 0.12),
    new THREE.Vector2(0.068, 0.185),
  ];
  batch.add(new THREE.LatheGeometry(lathePoints, 16), boneMat, 'BoneMesh', {
    rotation: [0, 0, Math.PI / 2],
  });

  // Sculpted asymmetric condyle lobes at both ends
  const condyleGeo = new THREE.SphereGeometry(0.068, 14, 12);
  for (const endDir of [-1, 1]) {
    batch.add(
      condyleGeo,
      boneMat,
      'BoneMesh',
      { position: [endDir * 0.215, 0.052, 0.014], scale: [1.12, 1.05, 0.96] },
      false
    );
    batch.add(
      condyleGeo,
      boneMat,
      'BoneMesh',
      { position: [endDir * 0.205, -0.048, -0.016], scale: [1.04, 0.96, 1.02] },
      false
    );
  }
  condyleGeo.dispose();

  batch.flushInto(boneGroup);
  group.add(boneGroup);
}

/**
 * Populates a THREE.Group with the procedural 3D souvenir mesh for a given SouvenirType.
 */
export function populateSouvenirGroup(group: THREE.Group, type: SouvenirType) {
  disposeObject3DResources(group);
  group.clear();
  delete group.userData.kittenRig;
  group.position.set(0, 0.15, -0.2);

  if (type === 'fish') {
    buildFishSouvenir(group);
  } else if (type === 'kitten') {
    group.userData.kittenRig = buildKittenSouvenirGroup(group);
  } else {
    buildBoneSouvenir(group);
  }
}
