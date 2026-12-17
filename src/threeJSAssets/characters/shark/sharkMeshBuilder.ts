import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';

export interface SharkHandle {
  group: THREE.Group;
  update(elapsedTime: number): void;
}

/**
 * Builds a world-up-stabilized flat ribbon geometry along a CatmullRomCurve3
 * so Captain Shark's handlebar moustache never corkscrews or twists.
 */
function buildStabilizedRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  halfWidthStart: number,
  halfWidthEnd: number,
  thickness: number,
  segs = 18,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const worldUp = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    curve.getPointAt(u, p);
    curve.getTangentAt(u, tan).normalize();
    side.crossVectors(tan, worldUp);
    if (side.lengthSq() < 1e-5) side.set(1, 0, 0);
    else side.normalize();
    up.crossVectors(side, tan).normalize();

    const w = THREE.MathUtils.lerp(halfWidthStart, halfWidthEnd, u);
    const h = thickness * 0.5;
    // 4-vertex cross section per ring
    const corners = [
      p.clone().addScaledVector(side, -w).addScaledVector(up, h),
      p.clone().addScaledVector(side, w).addScaledVector(up, h),
      p.clone().addScaledVector(side, w).addScaledVector(up, -h),
      p.clone().addScaledVector(side, -w).addScaledVector(up, -h),
    ];
    for (const c of corners) {
      positions.push(c.x, c.y, c.z);
      normals.push(up.x, up.y, up.z);
    }
  }

  for (let i = 0; i < segs; i++) {
    const r0 = i * 4;
    const r1 = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kNext = (k + 1) % 4;
      indices.push(r0 + k, r1 + k, r1 + kNext, r0 + k, r1 + kNext, r0 + kNext);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an extruded swept quadratic-bezier dorsal fin with bevels.
 */
function buildExtrudedFinGeometry(
  width: number,
  height: number,
  depth: number,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(width * 0.35, height * 0.72, width * 0.85, height);
  shape.quadraticCurveTo(width * 0.62, height * 0.4, width, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.35,
    bevelSize: depth * 0.25,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(-width * 0.5, 0, -depth * 0.5);
  geo.rotateY(Math.PI / 2);
  return geo;
}

/**
 * Captain Shark (Offshore Volleyball Rally & Opt-In Rival):
 * - Sleek slate-blue body + cream underbelly
 * - Extruded swept dorsal fin + pectoral fins + crescent tail
 * - World-up-stabilized flat ribbon handlebar moustache
 * - 5 gill slits per side
 */
export function buildSharkCharacter(scale = 1.0): SharkHandle {
  const group = new THREE.Group();
  group.name = 'shark_character';

  const skinMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.46 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.55 });
  const gillMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.15 });
  const stacheMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65 });

  const col = new GeometryBatchCollector();

  // Torpedo torso + snout + belly
  col.add(new THREE.SphereGeometry(0.28 * scale, 14, 12), skinMat, {
    position: [0, 0.32 * scale, 0],
    scale: [0.85, 0.88, 1.95],
  });
  col.add(new THREE.SphereGeometry(0.24 * scale, 12, 10), bellyMat, {
    position: [0, 0.25 * scale, 0.04 * scale],
    scale: [0.76, 0.65, 1.65],
  });
  // Conical snout
  col.add(new THREE.ConeGeometry(0.2 * scale, 0.36 * scale, 12), skinMat, {
    position: [0, 0.33 * scale, 0.54 * scale],
    rotation: [Math.PI / 2, 0, 0],
    scale: [0.95, 1.0, 0.72],
  });

  // Extruded dorsal fin
  col.add(buildExtrudedFinGeometry(0.32 * scale, 0.36 * scale, 0.04 * scale), skinMat, {
    position: [0, 0.5 * scale, -0.05 * scale],
  });

  // Pectoral fins
  for (const side of [-1, 1]) {
    col.add(buildExtrudedFinGeometry(0.26 * scale, 0.28 * scale, 0.03 * scale), skinMat, {
      position: [side * 0.2 * scale, 0.22 * scale, 0.1 * scale],
      rotation: [0.2, 0, side * -1.25],
    });
    // Eyes
    col.add(new THREE.SphereGeometry(0.036 * scale, 8, 6), eyeMat, {
      position: [side * 0.16 * scale, 0.37 * scale, 0.38 * scale],
    });
    // 5 gill slits per side
    for (let g = 0; g < 5; g++) {
      col.add(new THREE.BoxGeometry(0.015 * scale, 0.095 * scale, 0.016 * scale), gillMat, {
        position: [side * 0.22 * scale, 0.31 * scale, (0.2 - g * 0.042) * scale],
        rotation: [0.12, 0, 0],
      });
    }
  }

  // Tail fin
  col.add(buildExtrudedFinGeometry(0.24 * scale, 0.34 * scale, 0.032 * scale), skinMat, {
    position: [0, 0.34 * scale, -0.58 * scale],
    rotation: [-0.28, 0, 0],
  });

  // World-up-stabilized handlebar moustache (left & right swept tips)
  for (const side of [-1, 1]) {
    const stacheCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.28 * scale, 0.54 * scale),
      new THREE.Vector3(side * 0.12 * scale, 0.265 * scale, 0.52 * scale),
      new THREE.Vector3(side * 0.24 * scale, 0.25 * scale, 0.45 * scale),
      new THREE.Vector3(side * 0.29 * scale, 0.32 * scale, 0.42 * scale),
    ]);
    col.add(
      buildStabilizedRibbonGeometry(stacheCurve, 0.036 * scale, 0.008 * scale, 0.02 * scale),
      stacheMat,
    );
  }

  col.build(group, { namePrefix: 'shark_part' });

  return {
    group,
    update(elapsedTime: number): void {
      group.position.y = Math.sin(elapsedTime * 2.1 + 1.2) * 0.04 * scale;
      group.rotation.y = Math.sin(elapsedTime * 0.9 + 0.5) * 0.12;
      group.rotation.z = Math.sin(elapsedTime * 2.1) * 0.05;
    },
  };
}
