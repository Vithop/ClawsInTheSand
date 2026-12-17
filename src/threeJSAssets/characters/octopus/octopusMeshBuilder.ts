import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';

export interface OctopusHandle {
  group: THREE.Group;
  update(elapsedTime: number): void;
}

/**
 * Builds a tapered Frenet tube geometry along a CatmullRomCurve3 with radius lerped
 * by r(u) = lerp(rStart, rEnd, u^0.85) so tentacles taper organically without pinch.
 */
function buildTaperedTentacleGeometry(
  curve: THREE.CatmullRomCurve3,
  rStart: number,
  rEnd: number,
  tubularSegs = 16,
  radialSegs = 8,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    curve.getPointAt(u, p);
    const r = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(u, 0.85));
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radialSegs; j++) {
      const theta = (j / radialSegs) * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      n.set(cos * N.x + sin * B.x, cos * N.y + sin * B.y, cos * N.z + sin * B.z).normalize();
      v.copy(p).addScaledVector(n, r);
      positions.push(v.x, v.y, v.z);
      normals.push(n.x, n.y, n.z);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * Octo the Octopus (Offshore Volleyball Rally & Opt-In Rival):
 * - Bulbous purple mantle + expressive golden-ringed eyes + headband
 * - 8 tapered Frenet CatmullRomCurve3 tentacles (lerp(rStart, rEnd, u^0.85))
 * - 80 two-tone instanced suction cups (strictly 2 InstancedMeshes)
 */
export function buildOctopusCharacter(scale = 1.0): OctopusHandle {
  const group = new THREE.Group();
  group.name = 'octopus_character';

  const bodyMat = new THREE.MeshStandardMaterial({ color: '#9333ea', roughness: 0.48 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#f5d0fe', roughness: 0.55 });
  const cupInnerMat = new THREE.MeshStandardMaterial({ color: '#c026d3', roughness: 0.5 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: '#fef08a', roughness: 0.25 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.15 });
  const bandMat = new THREE.MeshStandardMaterial({ color: '#22d3ee', roughness: 0.65 });

  const col = new GeometryBatchCollector();

  // Mantle & head
  col.add(new THREE.SphereGeometry(0.28 * scale, 14, 12), bodyMat, {
    position: [0, 0.44 * scale, -0.02 * scale],
    scale: [0.95, 1.24, 1.02],
  });
  col.add(new THREE.SphereGeometry(0.22 * scale, 12, 10), bodyMat, {
    position: [0, 0.22 * scale, 0.04 * scale],
    scale: [1.05, 0.85, 1.0],
  });
  // Sporty cyan headband
  col.add(new THREE.TorusGeometry(0.25 * scale, 0.026 * scale, 8, 18), bandMat, {
    position: [0, 0.37 * scale, 0.01 * scale],
    rotation: [Math.PI / 2 - 0.12, 0, 0],
  });

  // Eyes
  for (const side of [-1, 1]) {
    col.add(new THREE.SphereGeometry(0.052 * scale, 10, 8), eyeWhiteMat, {
      position: [side * 0.125 * scale, 0.28 * scale, 0.21 * scale],
    });
    col.add(new THREE.BoxGeometry(0.045 * scale, 0.018 * scale, 0.02 * scale), pupilMat, {
      position: [side * 0.128 * scale, 0.28 * scale, 0.255 * scale],
    });
  }

  // 8 Tapered Frenet Tentacles + collect 80 suction cup transforms (10 per tentacle)
  const cupTransforms: THREE.Matrix4[] = [];
  const _pos = new THREE.Vector3();
  const _tan = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _up = new THREE.Vector3(0, 1, 0);
  const _scaleVec = new THREE.Vector3();
  const _mat = new THREE.Matrix4();

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const wave = i % 2 === 0 ? 1 : -1;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cos * 0.14 * scale, 0.14 * scale, sin * 0.14 * scale),
      new THREE.Vector3(cos * 0.32 * scale, 0.09 * scale, sin * 0.32 * scale),
      new THREE.Vector3(
        cos * 0.52 * scale - sin * 0.06 * wave * scale,
        0.04 * scale,
        sin * 0.52 * scale + cos * 0.06 * wave * scale,
      ),
      new THREE.Vector3(
        cos * 0.64 * scale + sin * 0.05 * wave * scale,
        0.13 * scale,
        sin * 0.64 * scale - cos * 0.05 * wave * scale,
      ),
    ]);

    const tentacleGeo = buildTaperedTentacleGeometry(curve, 0.072 * scale, 0.016 * scale, 14, 7);
    col.add(tentacleGeo, bodyMat);

    // 10 suction cups along underside of each tentacle (80 total)
    for (let c = 0; c < 10; c++) {
      const u = 0.14 + (c / 9) * 0.78;
      curve.getPointAt(u, _pos);
      curve.getTangentAt(u, _tan);
      const r = THREE.MathUtils.lerp(0.072 * scale, 0.016 * scale, Math.pow(u, 0.85));
      // Offset cup slightly downward along -Y
      _pos.y -= r * 0.82;
      _quat.setFromUnitVectors(_up, new THREE.Vector3(0, -1, 0));
      const s = THREE.MathUtils.lerp(1.0, 0.38, u) * scale;
      _scaleVec.set(s, s, s);
      _mat.compose(_pos, _quat, _scaleVec);
      cupTransforms.push(_mat.clone());
    }
  }

  col.build(group, { namePrefix: 'octo_body' });

  // 2 InstancedMeshes for 80 two-tone suction cups (outer cream rim + inner magenta cup)
  const rimGeo = new THREE.TorusGeometry(0.024, 0.008, 6, 10);
  rimGeo.rotateX(Math.PI / 2);
  const rimInstanced = new THREE.InstancedMesh(rimGeo, rimMat, cupTransforms.length);
  rimInstanced.name = 'octo_suction_rims';

  const innerGeo = new THREE.CylinderGeometry(0.017, 0.014, 0.01, 8);
  const innerInstanced = new THREE.InstancedMesh(innerGeo, cupInnerMat, cupTransforms.length);
  innerInstanced.name = 'octo_suction_inners';

  for (let i = 0; i < cupTransforms.length; i++) {
    rimInstanced.setMatrixAt(i, cupTransforms[i]);
    innerInstanced.setMatrixAt(i, cupTransforms[i]);
  }
  rimInstanced.instanceMatrix.needsUpdate = true;
  innerInstanced.instanceMatrix.needsUpdate = true;
  group.add(rimInstanced, innerInstanced);

  return {
    group,
    update(elapsedTime: number): void {
      group.position.y = Math.sin(elapsedTime * 2.2) * 0.04 * scale;
      group.rotation.y = Math.sin(elapsedTime * 1.1) * 0.16;
      group.rotation.z = Math.sin(elapsedTime * 2.4) * 0.04;
    },
  };
}
