import * as THREE from 'three';
import { GeometryBatchCollector } from '../shared/geometryBatcher';

function buildFlatWideFrondGeometry(curve: THREE.CatmullRomCurve3): THREE.BufferGeometry {
  const steps = 16;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pt = curve.getPointAt(t);
    const halfWidth = 0.055 + 0.36 * Math.sin(Math.pow(t, 0.72) * Math.PI);
    const foldDrop = -halfWidth * 0.14;

    positions.push(pt.x, pt.y + foldDrop, pt.z - halfWidth);
    positions.push(pt.x, pt.y, pt.z);
    positions.push(pt.x, pt.y + foldDrop, pt.z + halfWidth);
  }

  for (let i = 0; i < steps; i++) {
    const a = i * 3;
    const b = (i + 1) * 3;
    indices.push(a, a + 1, b, b, a + 1, b + 1);
    indices.push(a + 1, a + 2, b + 1, b + 1, a + 2, b + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a stylized tropical palm tree with a curved segmented trunk,
 * 3 coconuts, and 8 flat, wide arching fronds batched by material (6 draw calls).
 */
export function buildPalmTreeMesh(leanDir = 1): THREE.Group {
  const tree = new THREE.Group();
  tree.name = 'PalmTree';
  const batch = new GeometryBatchCollector();

  const barkMats = [0x854d0e, 0x713f12].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.92 })
  );

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanDir * 0.14, 1.15, 0.04),
    new THREE.Vector3(leanDir * 0.42, 2.35, 0.08),
    new THREE.Vector3(leanDir * 0.68, 3.45, 0.05),
    new THREE.Vector3(leanDir * 0.78, 4.35, 0),
  ]);

  const segments = 14;
  const up = new THREE.Vector3(0, 1, 0);
  const segQuat = new THREE.Quaternion();
  const midPos = new THREE.Vector3();

  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const p0 = trunkCurve.getPointAt(t0);
    const p1 = trunkCurve.getPointAt(t1);
    const segVec = p1.clone().sub(p0);
    const len = segVec.length() * 1.08;

    const rBottom = THREE.MathUtils.lerp(0.29, 0.125, t0);
    const rTop = THREE.MathUtils.lerp(0.27, 0.115, t1) * 1.06;
    midPos.copy(p0).lerp(p1, 0.5);
    segQuat.setFromUnitVectors(up, segVec.normalize());

    batch.add(
      new THREE.CylinderGeometry(rTop, rBottom, len, 10),
      barkMats[i % 2],
      i % 2 === 0 ? 'TrunkBarkLight' : 'TrunkBarkDark',
      { position: midPos, quaternion: segQuat }
    );
  }

  const crownPos = trunkCurve.getPointAt(1);

  const coconutMat = new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.85 });
  const coconutGeo = new THREE.SphereGeometry(0.14, 10, 10);
  for (let c = 0; c < 3; c++) {
    const cAng = (c / 3) * Math.PI * 2 + 0.4;
    batch.add(
      coconutGeo,
      coconutMat,
      'Coconuts',
      {
        position: [
          crownPos.x + Math.cos(cAng) * 0.16,
          crownPos.y - 0.1,
          crownPos.z + Math.sin(cAng) * 0.16,
        ],
        scale: [0.95, 1.12, 0.95],
      },
      false
    );
  }
  coconutGeo.dispose();

  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const frondHighlightMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    roughness: 0.68,
    side: THREE.DoubleSide,
  });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });

  const frondCount = 8;
  const spineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.65, 0.44, 0),
    new THREE.Vector3(1.42, 0.32, 0),
    new THREE.Vector3(2.1, -0.22, 0),
    new THREE.Vector3(2.42, -0.74, 0),
  ]);
  const frondBladeGeo = buildFlatWideFrondGeometry(spineCurve);
  const spineGeo = new THREE.TubeGeometry(spineCurve, 14, 0.026, 6, false);

  for (let f = 0; f < frondCount; f++) {
    const angle = (f / frondCount) * Math.PI * 2 + (f % 2) * 0.14;
    const rotZ = f % 2 === 0 ? 0.2 : -0.05;
    const transform = {
      position: crownPos,
      rotation: [0, angle, rotZ] as [number, number, number],
    };
    batch.add(spineGeo, stemMat, 'FrondSpines', transform, false);
    batch.add(
      frondBladeGeo,
      f % 2 === 0 ? frondMat : frondHighlightMat,
      f % 2 === 0 ? 'FrondBladesPrimary' : 'FrondBladesHighlight',
      transform,
      false
    );
  }
  frondBladeGeo.dispose();
  spineGeo.dispose();

  batch.flushInto(tree);
  return tree;
}
