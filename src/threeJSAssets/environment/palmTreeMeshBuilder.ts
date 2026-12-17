import * as THREE from 'three';
import { GeometryBatchCollector } from '../shared/geometryBatcher';

export interface PalmPlacement {
  x: number;
  z: number;
  scale?: number;
  leanX?: number;
  leanZ?: number;
  rotationY?: number;
}

export interface PalmGroveHandle {
  group: THREE.Group;
  update(elapsedTime: number, breezeStrength?: number): void;
}

/**
 * Builds a single V-folded palm frond BufferGeometry along a CatmullRomCurve3 spine
 * with width profile `0.055 + 0.36 * sin(t^0.72 * pi)` and natural droop.
 */
function createVFoldedFrondGeometry(length: number, droop: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, length * 0.28, length * 0.32),
    new THREE.Vector3(0, length * 0.24 - droop * 0.2, length * 0.68),
    new THREE.Vector3(0, -droop, length),
  ]);

  const segments = 12;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPoint(t);
    const halfW = 0.055 + 0.36 * Math.sin(Math.pow(t, 0.72) * Math.PI);
    const vDrop = halfW * 0.32;
    const notch = i > 1 && i < segments && i % 2 === 0 ? 0.84 : 1.0;

    // 3 columns per ring: left edge, central ridge, right edge (V-folded cross section)
    positions.push(
      pt.x - halfW * notch,
      pt.y - vDrop,
      pt.z,
      pt.x,
      pt.y + 0.025,
      pt.z,
      pt.x + halfW * notch,
      pt.y - vDrop,
      pt.z,
    );
    uvs.push(0, t, 0.5, t, 1, t);
  }

  for (let i = 0; i < segments; i++) {
    const row = i * 3;
    const next = (i + 1) * 3;
    // Left blade
    indices.push(row, next, row + 1, row + 1, next, next + 1);
    // Right blade
    indices.push(row + 1, next + 1, row + 2, row + 2, next + 1, next + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function addPalmToCollectors(
  trunkCollector: GeometryBatchCollector,
  canopyCollector: GeometryBatchCollector,
  trunkMat: THREE.Material,
  coconutMat: THREE.Material,
  frondMatA: THREE.Material,
  frondMatB: THREE.Material,
  placement: PalmPlacement,
): void {
  const s = placement.scale ?? 1.0;
  const leanX = placement.leanX ?? 0.32;
  const leanZ = placement.leanZ ?? -0.18;
  const rotY = placement.rotationY ?? 0;

  const rootMat = new THREE.Matrix4().compose(
    new THREE.Vector3(placement.x, 0, placement.z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)),
    new THREE.Vector3(s, s, s),
  );

  // Curved banded palm trunk (9 tapered rings following gentle curve)
  const height = 4.6;
  const segCount = 9;
  const segH = height / segCount;
  const prevPos = new THREE.Vector3(0, 0, 0);
  const nextPos = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const segQuat = new THREE.Quaternion();
  const localMat = new THREE.Matrix4();
  const finalMat = new THREE.Matrix4();

  for (let i = 0; i < segCount; i++) {
    const t0 = i / segCount;
    const t1 = (i + 1) / segCount;
    nextPos.set(Math.pow(t1, 1.45) * leanX * 2.1, t1 * height, Math.pow(t1, 1.45) * leanZ * 2.1);
    dir.subVectors(nextPos, prevPos);
    const len = dir.length();
    segQuat.setFromUnitVectors(up, dir.clone().normalize());

    const rBot = THREE.MathUtils.lerp(0.24, 0.11, t0);
    const rTop = THREE.MathUtils.lerp(0.22, 0.095, t1);
    const cyl = new THREE.CylinderGeometry(rTop, rBot * 1.07, len * 1.06, 8);
    const mid = prevPos.clone().add(nextPos).multiplyScalar(0.5);
    localMat.compose(mid, segQuat, new THREE.Vector3(1, 1, 1));
    finalMat.multiplyMatrices(rootMat, localMat);
    trunkCollector.add(cyl, trunkMat, { matrix: finalMat, castShadow: true, receiveShadow: true });
    prevPos.copy(nextPos);
  }

  // Crown position at top of trunk
  const crown = prevPos.clone();

  // 3 tucked coconuts beneath fronds
  for (let c = 0; c < 3; c++) {
    const angle = (c / 3) * Math.PI * 2 + 0.4;
    const coco = new THREE.SphereGeometry(0.115, 8, 7);
    const pos = new THREE.Vector3(
      crown.x + Math.cos(angle) * 0.14,
      crown.y - 0.12 - (c % 2) * 0.03,
      crown.z + Math.sin(angle) * 0.14,
    );
    localMat.compose(pos, new THREE.Quaternion(), new THREE.Vector3(1, 1.15, 1));
    finalMat.multiplyMatrices(rootMat, localMat);
    trunkCollector.add(coco, coconutMat, { matrix: finalMat, castShadow: true });
  }

  // 7 sweeping V-folded fronds alternating two warm sunlit tropical greens
  const frondCount = 7;
  for (let f = 0; f < frondCount; f++) {
    const angle = (f / frondCount) * Math.PI * 2 + (f % 2) * 0.14;
    const frondLen = 1.95 + (f % 3) * 0.22;
    const droop = 0.62 + (f % 2) * 0.24;
    const frondGeo = createVFoldedFrondGeometry(frondLen, droop);
    const q = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(-0.18 + (f % 2) * 0.14, angle, 0),
    );
    localMat.compose(
      new THREE.Vector3(crown.x, crown.y + 0.04, crown.z),
      q,
      new THREE.Vector3(1, 1, 1),
    );
    finalMat.multiplyMatrices(rootMat, localMat);
    canopyCollector.add(frondGeo, f % 2 === 0 ? frondMatA : frondMatB, {
      matrix: finalMat,
      castShadow: true,
      receiveShadow: false,
    });
  }

  // Suppress unused variable warning for segH
  void segH;
}

/**
 * Builds an entire grove of coastal palm trees batched across the whole island
 * into strictly <= 4 draw calls (1 trunk, 1 coconut, 2 frond shades).
 */
export function buildPalmGroveBatched(placements: readonly PalmPlacement[]): PalmGroveHandle {
  const group = new THREE.Group();
  group.name = 'palm_grove_batched';

  const trunkMat = new THREE.MeshStandardMaterial({
    color: '#9c6b3b',
    roughness: 0.9,
    metalness: 0.02,
  });
  const coconutMat = new THREE.MeshStandardMaterial({
    color: '#5c3a1d',
    roughness: 0.85,
    metalness: 0.02,
  });
  const frondMatA = new THREE.MeshStandardMaterial({
    color: '#3f9b4c',
    roughness: 0.72,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const frondMatB = new THREE.MeshStandardMaterial({
    color: '#52b458',
    roughness: 0.7,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const trunkCollector = new GeometryBatchCollector();
  const canopyCollector = new GeometryBatchCollector();

  for (const p of placements) {
    addPalmToCollectors(
      trunkCollector,
      canopyCollector,
      trunkMat,
      coconutMat,
      frondMatA,
      frondMatB,
      p,
    );
  }

  const trunksGroup = trunkCollector.build(undefined, { namePrefix: 'palm_trunks' });
  const canopyGroup = canopyCollector.build(undefined, { namePrefix: 'palm_fronds' });
  group.add(trunksGroup, canopyGroup);

  return {
    group,
    update(elapsedTime: number, breezeStrength = 1.0): void {
      // Gentle cross-grove canopy breeze sway without per-tree draw calls
      const sway = Math.sin(elapsedTime * 1.15) * 0.018 * breezeStrength;
      const swayZ = Math.cos(elapsedTime * 0.85) * 0.014 * breezeStrength;
      canopyGroup.position.set(sway * 1.4, 0, swayZ * 1.1);
      canopyGroup.rotation.set(swayZ * 0.25, 0, sway * 0.3);
    },
  };
}

/**
 * Builds a single standalone palm tree (useful for DevTools Studio / isolated inspection).
 */
export function buildSinglePalmTree(scale = 1.0): THREE.Group {
  return buildPalmGroveBatched([{ x: 0, z: 0, scale }]).group;
}
