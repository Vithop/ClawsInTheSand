import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';

export interface TurtleCharacterHandle {
  group: THREE.Group;
  update(elapsedTime: number): void;
}

/**
 * Projects a point (x, z) onto the upper carapace ellipsoid surface y(x, z)
 * and computes its outward surface normal for flush scute & barnacle placement.
 */
function projectCarapace(
  x: number,
  z: number,
  rx = 0.56,
  ry = 0.27,
  rz = 0.72,
): { pos: THREE.Vector3; quat: THREE.Quaternion } {
  const nx = x / rx;
  const nz = z / rz;
  const r2 = Math.min(0.92, nx * nx + nz * nz);
  const y = ry * Math.sqrt(Math.max(0.04, 1 - r2));
  const normal = new THREE.Vector3(x / (rx * rx), y / (ry * ry), z / (rz * rz)).normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
  return { pos: new THREE.Vector3(x, y + 0.16, z), quat };
}

/**
 * Barnacle the Ancient Sea Turtle (Deep Realm Guardian):
 * - Batched domed carapace with 16 scalloped marginal rim plates
 * - 13 ellipsoid-projected 3-layer hexagonal scutes (dark border, emerald bevel, mossy center)
 * - 4 limestone barnacles
 * - Wise hooded brows, glossy eyes, beak, and 4 animated tapered paddle flippers
 */
export function buildBarnacleTurtle(scale = 1.0): TurtleCharacterHandle {
  const group = new THREE.Group();
  group.name = 'barnacle_turtle';

  const shellBaseMat = new THREE.MeshStandardMaterial({ color: '#1b4332', roughness: 0.78 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#40916c', roughness: 0.72 });
  const scuteOuterMat = new THREE.MeshStandardMaterial({ color: '#143326', roughness: 0.8 });
  const scuteMidMat = new THREE.MeshStandardMaterial({ color: '#2d6a4f', roughness: 0.68 });
  const scuteInnerMat = new THREE.MeshStandardMaterial({ color: '#52b788', roughness: 0.62 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#6b8e6b', roughness: 0.74 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: '#e9d8a6', roughness: 0.76 });
  const barnacleMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.85 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.18 });
  const browMat = new THREE.MeshStandardMaterial({ color: '#d8f3dc', roughness: 0.7 });

  const bodyCol = new GeometryBatchCollector();

  // Domed carapace + cream plastron belly
  bodyCol.add(
    new THREE.SphereGeometry(0.55 * scale, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    shellBaseMat,
    {
      position: [0, 0.16 * scale, 0],
      scale: [1.0, 0.49, 1.3],
    },
  );
  bodyCol.add(new THREE.CylinderGeometry(0.48 * scale, 0.44 * scale, 0.08 * scale, 14), bellyMat, {
    position: [0, 0.12 * scale, 0],
    scale: [1.02, 1.0, 1.28],
  });

  // 16 scalloped marginal rim plates around carapace perimeter
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const px = Math.sin(a) * 0.55 * scale;
    const pz = Math.cos(a) * 0.71 * scale;
    bodyCol.add(new THREE.BoxGeometry(0.16 * scale, 0.055 * scale, 0.14 * scale), rimMat, {
      position: [px, 0.17 * scale, pz],
      rotation: [0.18 * Math.cos(a), a, -0.18 * Math.sin(a)],
    });
  }

  // 13 ellipsoid-projected 3-layer hexagonal scutes (5 central + 4 left + 4 right)
  const scuteCoords: Array<[number, number, number]> = [
    [0, -0.44, 0.12],
    [0, -0.22, 0.135],
    [0, 0.0, 0.14],
    [0, 0.22, 0.135],
    [0, 0.44, 0.12],
    [-0.23, -0.31, 0.115],
    [-0.26, -0.09, 0.12],
    [-0.26, 0.13, 0.12],
    [-0.22, 0.34, 0.11],
    [0.23, -0.31, 0.115],
    [0.26, -0.09, 0.12],
    [0.26, 0.13, 0.12],
    [0.22, 0.34, 0.11],
  ];
  const _m = new THREE.Matrix4();
  const _s = new THREE.Vector3(1, 1, 1);
  for (const [sx, sz, rad] of scuteCoords) {
    const { pos, quat } = projectCarapace(
      sx * scale,
      sz * scale,
      0.56 * scale,
      0.27 * scale,
      0.72 * scale,
    );
    _m.compose(pos, quat, _s);
    bodyCol.add(
      new THREE.CylinderGeometry(rad * scale, rad * 1.04 * scale, 0.016 * scale, 6),
      scuteOuterMat,
      {
        matrix: _m,
      },
    );
    const posMid = pos.clone().add(new THREE.Vector3(0, 0.012 * scale, 0).applyQuaternion(quat));
    _m.compose(posMid, quat, _s);
    bodyCol.add(
      new THREE.CylinderGeometry(rad * 0.84 * scale, rad * 0.88 * scale, 0.016 * scale, 6),
      scuteMidMat,
      {
        matrix: _m,
      },
    );
    const posIn = pos.clone().add(new THREE.Vector3(0, 0.022 * scale, 0).applyQuaternion(quat));
    _m.compose(posIn, quat, _s);
    bodyCol.add(
      new THREE.CylinderGeometry(rad * 0.58 * scale, rad * 0.64 * scale, 0.016 * scale, 6),
      scuteInnerMat,
      {
        matrix: _m,
      },
    );
  }

  // 4 limestone barnacles
  const barnacles: Array<[number, number, number]> = [
    [-0.14, 0.18, 0.042],
    [0.19, -0.18, 0.036],
    [-0.29, -0.19, 0.032],
    [0.14, 0.31, 0.038],
  ];
  for (const [bx, bz, br] of barnacles) {
    const { pos, quat } = projectCarapace(
      bx * scale,
      bz * scale,
      0.56 * scale,
      0.27 * scale,
      0.72 * scale,
    );
    const bPos = pos.clone().add(new THREE.Vector3(0, 0.025 * scale, 0).applyQuaternion(quat));
    _m.compose(bPos, quat, _s);
    bodyCol.add(
      new THREE.CylinderGeometry(br * 0.55 * scale, br * scale, 0.045 * scale, 7),
      barnacleMat,
      {
        matrix: _m,
      },
    );
  }

  // Short tail
  bodyCol.add(new THREE.ConeGeometry(0.05 * scale, 0.16 * scale, 6), skinMat, {
    position: [0, 0.13 * scale, -0.74 * scale],
    rotation: [-Math.PI / 2.2, 0, 0],
  });

  bodyCol.build(group, { namePrefix: 'barnacle_shell' });

  // Head group (bobbing & wise gaze)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.23 * scale, 0.74 * scale);
  const headCol = new GeometryBatchCollector();
  headCol.add(new THREE.CylinderGeometry(0.085 * scale, 0.105 * scale, 0.22 * scale, 8), skinMat, {
    position: [0, -0.02 * scale, -0.04 * scale],
    rotation: [Math.PI / 2.4, 0, 0],
  });
  headCol.add(new THREE.SphereGeometry(0.145 * scale, 12, 10), skinMat, {
    position: [0, 0.03 * scale, 0.12 * scale],
    scale: [0.95, 0.85, 1.15],
  });
  for (const side of [-1, 1]) {
    headCol.add(new THREE.SphereGeometry(0.026 * scale, 8, 6), eyeMat, {
      position: [side * 0.095 * scale, 0.065 * scale, 0.18 * scale],
    });
    // Wise bushy brows
    headCol.add(new THREE.BoxGeometry(0.065 * scale, 0.022 * scale, 0.03 * scale), browMat, {
      position: [side * 0.088 * scale, 0.105 * scale, 0.175 * scale],
      rotation: [0, 0, side * -0.18],
    });
  }
  headCol.build(headGroup, { namePrefix: 'barnacle_head' });
  group.add(headGroup);

  // 4 Tapered Paddle Flippers
  const makeFlipper = (side: -1 | 1, front: boolean): THREE.Group => {
    const f = new THREE.Group();
    f.position.set(
      side * (front ? 0.44 : 0.34) * scale,
      0.14 * scale,
      (front ? 0.36 : -0.44) * scale,
    );
    const col = new GeometryBatchCollector();
    const len = (front ? 0.44 : 0.3) * scale;
    const w = (front ? 0.14 : 0.11) * scale;
    col.add(new THREE.SphereGeometry(w, 8, 6), skinMat, {
      position: [side * len * 0.55, -0.02 * scale, (front ? 0.04 : -0.08) * scale],
      scale: [len / w, 0.24, 0.72],
      rotation: [0, side * (front ? -0.35 : 0.45), side * -0.12],
    });
    col.build(f, { namePrefix: `barnacle_flipper_${front ? 'F' : 'B'}_${side < 0 ? 'L' : 'R'}` });
    group.add(f);
    return f;
  };

  const fl = makeFlipper(-1, true);
  const fr = makeFlipper(1, true);
  const bl = makeFlipper(-1, false);
  const br = makeFlipper(1, false);

  return {
    group,
    update(elapsedTime: number): void {
      headGroup.position.y = 0.23 * scale + Math.sin(elapsedTime * 1.4) * 0.015 * scale;
      headGroup.rotation.y = Math.sin(elapsedTime * 0.7) * 0.14;
      headGroup.rotation.x = Math.sin(elapsedTime * 1.1) * 0.05;
      const flap = Math.sin(elapsedTime * 1.8) * 0.09;
      fl.rotation.z = flap;
      fr.rotation.z = -flap;
      bl.rotation.z = -flap * 0.6;
      br.rotation.z = flap * 0.6;
    },
  };
}
