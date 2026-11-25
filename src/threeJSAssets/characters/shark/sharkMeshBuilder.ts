import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';

function buildClassicDorsalShape(width: number, height: number, sweep: number): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.5, 0);
  shape.quadraticCurveTo(-width * 0.1, height * 0.65, sweep, height);
  shape.quadraticCurveTo(width * 0.12, height * 0.45, width * 0.5, 0);
  shape.closePath();
  return shape;
}

/**
 * Builds a flat, thick ribbon tube with elliptical cross-section oriented vertically
 * along world +Y so handlebar curves stay flat and never corkscrew-twist.
 */
function createFlatMoustacheGeometry(curve: THREE.Curve<THREE.Vector3>): THREE.BufferGeometry {
  const tubularSegments = 24;
  const radialSegments = 12;
  const worldUp = new THREE.Vector3(0, 1, 0);
  const positions: number[] = [];
  const indices: number[] = [];

  const P = new THREE.Vector3();
  const T = new THREE.Vector3();
  const outFace = new THREE.Vector3();
  const upBlade = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    curve.getPointAt(u, P);
    curve.getTangentAt(u, T).normalize();

    outFace.crossVectors(T, worldUp);
    if (outFace.lengthSq() < 1e-4) outFace.set(-1, 0, 0);
    outFace.normalize();
    upBlade.crossVectors(outFace, T).normalize();

    // Thick flat blade silhouette: broad vertically in the belly, tapering to curled handlebar tip
    const fullness = Math.sin(Math.min(1, u * 1.15) * Math.PI);
    const tipFade = Math.max(0.14, 1 - Math.pow(u, 2.2));
    const halfHeight = (0.026 + fullness * 0.022) * tipFade;
    const halfDepth = (0.012 + fullness * 0.005) * Math.max(0.25, tipFade);

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const c = Math.cos(v);
      const s = Math.sin(v);
      const x = P.x + outFace.x * (halfDepth * c) + upBlade.x * (halfHeight * s);
      const y = P.y + outFace.y * (halfDepth * c) + upBlade.y * (halfHeight * s);
      const z = P.z + outFace.z * (halfDepth * c) + upBlade.z * (halfHeight * s);
      positions.push(x, y, z);
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * (radialSegments + 1) + j;
      const b = (i + 1) * (radialSegments + 1) + j;
      const c = (i + 1) * (radialSegments + 1) + (j + 1);
      const d = i * (radialSegments + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

export function buildSharkMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Shark';
  const batch = new GeometryBatchCollector();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.36 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 });
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const gillMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  const moustacheMat = new THREE.MeshStandardMaterial({ color: 0x3b2112, roughness: 0.75 });

  // Streamlined body + white countershaded belly
  const bodyGeo = new THREE.SphereGeometry(0.34, 20, 16);
  bodyGeo.scale(1.7, 0.78, 0.85);
  batch.add(bodyGeo, skinMat, 'SharkBodyAndFins', { position: [0, 0.24, 0] });

  const bellyGeo = new THREE.SphereGeometry(0.31, 18, 14);
  bellyGeo.scale(1.65, 0.52, 0.78);
  batch.add(bellyGeo, bellyMat, 'WhiteBelly', { position: [-0.02, 0.13, 0] });

  // Skinnier, swept-back classic tapered dorsal fins
  const mainFinGeo = new THREE.ExtrudeGeometry(buildClassicDorsalShape(0.24, 0.36, 0.14), {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  mainFinGeo.translate(0, 0, -0.011);
  batch.add(mainFinGeo, skinMat, 'SharkBodyAndFins', { position: [0.02, 0.45, 0] });

  const rearFinGeo = new THREE.ExtrudeGeometry(buildClassicDorsalShape(0.11, 0.14, 0.07), {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  rearFinGeo.translate(0, 0, -0.007);
  batch.add(rearFinGeo, skinMat, 'SharkBodyAndFins', { position: [0.36, 0.35, 0] });

  // Pectoral & Pelvic fins
  const pectoralGeo = new THREE.ConeGeometry(0.085, 0.36, 5);
  const pelvicGeo = new THREE.ConeGeometry(0.048, 0.17, 5);
  for (const side of [-1, 1]) {
    batch.add(
      pectoralGeo,
      skinMat,
      'SharkBodyAndFins',
      {
        position: [-0.08, 0.14, side * 0.28],
        rotation: [side * 1.15, 0, -0.35],
        scale: [0.55, 1.0, 1.0],
      },
      false
    );
    batch.add(
      pelvicGeo,
      skinMat,
      'SharkBodyAndFins',
      {
        position: [0.22, 0.11, side * 0.18],
        rotation: [side * 1.1, 0, -0.4],
        scale: [0.6, 1.0, 1.0],
      },
      false
    );
  }
  pectoralGeo.dispose();
  pelvicGeo.dispose();

  // Anal & Forked caudal tail fins
  batch.add(new THREE.ConeGeometry(0.045, 0.14, 5), skinMat, 'SharkBodyAndFins', {
    position: [0.38, 0.1, 0],
    rotation: [0, 0, Math.PI - 0.35],
    scale: [0.55, 1.0, 1.0],
  });
  batch.add(new THREE.ConeGeometry(0.085, 0.38, 5), skinMat, 'SharkBodyAndFins', {
    position: [0.62, 0.36, 0],
    rotation: [0, 0, -0.55],
    scale: [1.0, 1.0, 0.45],
  });
  batch.add(new THREE.ConeGeometry(0.07, 0.27, 5), skinMat, 'SharkBodyAndFins', {
    position: [0.6, 0.16, 0],
    rotation: [0, 0, Math.PI + 0.55],
    scale: [1.0, 1.0, 0.45],
  });

  // Friendly cartoony smile + two cute little fangs hugging the snout surface
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.365, 0.184, -0.205),
    new THREE.Vector3(-0.492, 0.15, -0.138),
    new THREE.Vector3(-0.548, 0.14, 0),
    new THREE.Vector3(-0.492, 0.15, 0.138),
    new THREE.Vector3(-0.365, 0.184, 0.205),
  ]);
  batch.add(new THREE.TubeGeometry(smileCurve, 22, 0.011, 8, false), mouthMat, 'CartoonySmile');

  const fangGeo = new THREE.ConeGeometry(0.015, 0.036, 10);
  const stacheTipGeo = new THREE.SphereGeometry(0.008, 8, 6);
  const gillGeo = new THREE.CapsuleGeometry(0.0065, 0.088, 4, 6);
  const eyeGeo = new THREE.SphereGeometry(0.036, 10, 10);
  const glintGeo = new THREE.SphereGeometry(0.011, 6, 6);

  for (const side of [-1, 1]) {
    batch.add(
      fangGeo,
      toothMat,
      'CuteFangs',
      {
        position: [-0.502, 0.132, side * 0.118],
        rotation: [side * -0.18, 0, Math.PI - 0.14],
      },
      false
    );

    const stacheCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.588, 0.204, side * 0.002),
      new THREE.Vector3(-0.582, 0.194, side * 0.088),
      new THREE.Vector3(-0.542, 0.172, side * 0.178),
      new THREE.Vector3(-0.494, 0.184, side * 0.258),
      new THREE.Vector3(-0.468, 0.226, side * 0.295),
      new THREE.Vector3(-0.48, 0.264, side * 0.268),
    ]);
    batch.add(createFlatMoustacheGeometry(stacheCurve), moustacheMat, 'WildWestMoustache');
    batch.add(
      stacheTipGeo,
      moustacheMat,
      'WildWestMoustache',
      { position: [-0.48, 0.264, side * 0.268] },
      false
    );

    for (let g = 0; g < 5; g++) {
      const gx = -0.24 + g * 0.034;
      const normX = gx / 0.578;
      const bodyZ = Math.sqrt(Math.max(0.1, 1 - normX * normX)) * 0.289;
      batch.add(
        gillGeo,
        gillMat,
        'GillSlits',
        {
          position: [gx, 0.235, side * (bodyZ + 0.002)],
          rotation: [0, side * -0.2, 0.18],
        },
        false
      );
    }

    batch.add(eyeGeo, pupilMat, 'Eyes', { position: [-0.38, 0.295, side * 0.185] }, false);
    batch.add(
      glintGeo,
      whiteMat,
      'EyeCatchlights',
      { position: [-0.398, 0.306, side * 0.214] },
      false
    );
  }

  fangGeo.dispose();
  stacheTipGeo.dispose();
  gillGeo.dispose();
  eyeGeo.dispose();
  glintGeo.dispose();

  batch.flushInto(group);
  return group;
}
