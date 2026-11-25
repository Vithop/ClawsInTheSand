import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';

/**
 * Builds a smoothly tapered tube along a 3D curve (used for curved octopus tentacles).
 */
export function createTaperedTubeGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  tubularSegments: number,
  radialSegments: number,
  radiusStart: number,
  radiusEnd: number
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const vertex = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    curve.getPointAt(u, P);
    const radius = THREE.MathUtils.lerp(radiusStart, radiusEnd, Math.pow(u, 0.85));
    const normal = frames.normals[i];
    const binormal = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);

      N.x = cos * normal.x + sin * binormal.x;
      N.y = cos * normal.y + sin * binormal.y;
      N.z = cos * normal.z + sin * binormal.z;
      N.normalize();

      vertex.x = P.x + radius * N.x;
      vertex.y = P.y + radius * N.y;
      vertex.z = P.z + radius * N.z;

      positions.push(vertex.x, vertex.y, vertex.z);
      normals.push(N.x, N.y, N.z);
      uvs.push(u, j / radialSegments);
    }
  }

  for (let j = 1; j <= tubularSegments; j++) {
    for (let i = 1; i <= radialSegments; i++) {
      const a = (radialSegments + 1) * (j - 1) + (i - 1);
      const b = (radialSegments + 1) * j + (i - 1);
      const c = (radialSegments + 1) * j + i;
      const d = (radialSegments + 1) * (j - 1) + i;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

export function buildOctopusMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Octopus';
  const batch = new GeometryBatchCollector();

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, roughness: 0.45 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 });
  const smileMat = new THREE.MeshStandardMaterial({ color: 0x3b0764, roughness: 0.45 });
  const blushMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.6 });

  const headGeo = new THREE.SphereGeometry(0.32, 20, 16);
  headGeo.scale(1.0, 0.96, 1.0);
  batch.add(headGeo, bodyMat, 'OctopusBody', { position: [0, 0.31, 0] });

  // Expressive eyes with catchlights + rosy cheeks
  const eyeGeo = new THREE.SphereGeometry(0.062, 12, 12);
  const pupilGeo = new THREE.SphereGeometry(0.034, 10, 10);
  const glintGeo = new THREE.SphereGeometry(0.011, 8, 8);
  const blushGeo = new THREE.SphereGeometry(0.034, 10, 8);
  blushGeo.scale(1.25, 0.65, 0.4);

  for (const side of [-1, 1]) {
    batch.add(eyeGeo, eyeWhiteMat, 'Eyes', { position: [side * 0.135, 0.34, 0.258] }, false);
    batch.add(pupilGeo, pupilMat, 'Pupils', { position: [side * 0.135, 0.34, 0.304] }, false);
    batch.add(glintGeo, eyeWhiteMat, 'Eyes', { position: [side * 0.125, 0.354, 0.33] }, false);
    batch.add(
      blushGeo,
      blushMat,
      'CheekBlush',
      { position: [side * 0.19, 0.26, 0.245], rotation: [0, side * 0.45, 0] },
      false
    );
  }
  eyeGeo.dispose();
  pupilGeo.dispose();
  glintGeo.dispose();
  blushGeo.dispose();

  // Cartoony smile arc
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.085, 0.25, 0.285),
    new THREE.Vector3(-0.04, 0.215, 0.312),
    new THREE.Vector3(0, 0.205, 0.318),
    new THREE.Vector3(0.04, 0.215, 0.312),
    new THREE.Vector3(0.085, 0.25, 0.285),
  ]);
  batch.add(new THREE.TubeGeometry(smileCurve, 16, 0.012, 8, false), smileMat, 'CartoonySmile');

  // 8 static curved, tapered tentacles + 80 instanced two-tone suction cups (2 draw calls total)
  const suckerRimMat = new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.35 });
  const suckerCupMat = new THREE.MeshStandardMaterial({ color: 0xd946ef, roughness: 0.45 });
  const rimGeo = new THREE.TorusGeometry(0.76, 0.25, 10, 18);
  rimGeo.rotateX(Math.PI / 2);
  const cupDimpleGeo = new THREE.SphereGeometry(0.66, 10, 8);
  cupDimpleGeo.scale(1, 0.38, 1);
  cupDimpleGeo.translate(0, -0.04, 0);

  const suckerCount = 8 * 5 * 2;
  const suckerRims = new THREE.InstancedMesh(rimGeo, suckerRimMat, suckerCount);
  suckerRims.name = 'SuckerRims';
  const suckerDimples = new THREE.InstancedMesh(cupDimpleGeo, suckerCupMat, suckerCount);
  suckerDimples.name = 'SuckerDimples';

  const tipCapGeo = new THREE.SphereGeometry(0.014, 8, 8);
  const upVec = new THREE.Vector3(0, 1, 0);
  const sideDir = new THREE.Vector3();
  const normalDir = new THREE.Vector3();
  const dummy = new THREE.Object3D();
  let suckerIdx = 0;

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const swirl = (i % 2 === 0 ? 1 : -1) * 0.06;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cos * 0.18, 0.16, sin * 0.18),
      new THREE.Vector3(cos * 0.31, 0.065, sin * 0.31),
      new THREE.Vector3(cos * 0.45 - sin * swirl, 0.055, sin * 0.45 + cos * swirl),
      new THREE.Vector3(cos * 0.54 - sin * swirl * 1.3, 0.145, sin * 0.54 + cos * swirl * 1.3),
      new THREE.Vector3(cos * 0.48 - sin * swirl * 1.4, 0.255, sin * 0.48 + cos * swirl * 1.4),
    ]);

    batch.add(createTaperedTubeGeometry(curve, 20, 12, 0.058, 0.013), bodyMat, 'OctopusBody');
    batch.add(tipCapGeo, bodyMat, 'OctopusBody', { position: curve.getPoint(1) }, false);

    // Paired visible suction cups along the flanks and curled upper tips
    for (let s = 0; s < 5; s++) {
      const t = 0.24 + s * 0.16;
      const pt = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t).normalize();
      sideDir.crossVectors(tangent, upVec).normalize();
      const rTube = THREE.MathUtils.lerp(0.058, 0.013, Math.pow(t, 0.85));
      const cupR = Math.max(0.011, rTube * 0.52);

      const flankPairs = s >= 3 ? [-0.75, 0.75] : [-1, 1];
      for (const flankSign of flankPairs) {
        normalDir
          .set(0, 0, 0)
          .addScaledVector(sideDir, flankSign * 0.85)
          .addScaledVector(upVec, s >= 3 ? 0.35 : -0.35)
          .normalize();
        dummy.position.copy(pt).addScaledVector(normalDir, rTube * 0.92);
        dummy.quaternion.setFromUnitVectors(upVec, normalDir);
        dummy.scale.set(cupR, cupR * 0.85, cupR);
        dummy.updateMatrix();

        suckerRims.setMatrixAt(suckerIdx, dummy.matrix);
        suckerDimples.setMatrixAt(suckerIdx, dummy.matrix);
        suckerIdx++;
      }
    }
  }
  tipCapGeo.dispose();

  suckerRims.instanceMatrix.needsUpdate = true;
  suckerDimples.instanceMatrix.needsUpdate = true;
  batch.flushInto(group);
  group.add(suckerRims, suckerDimples);

  return group;
}
