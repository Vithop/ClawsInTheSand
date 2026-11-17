import * as THREE from 'three';

/**
 * Builds a smoothly tapered tube along a 3D curve (used for curved octopus tentacles
 * and Wild West handlebar moustache curls).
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
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, roughness: 0.45 });
  const suckerMat = new THREE.MeshStandardMaterial({ color: 0xf5d0fe, roughness: 0.4 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 });
  const smileMat = new THREE.MeshStandardMaterial({ color: 0x3b0764, roughness: 0.45 });
  const blushMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.6 });

  const headGeo = new THREE.SphereGeometry(0.32, 20, 16);
  headGeo.scale(1.0, 0.96, 1.0);
  const head = new THREE.Mesh(headGeo, bodyMat);
  head.name = 'Head';
  head.position.y = 0.31;
  group.add(head);

  // Expressive eyes with catchlights + rosy cheeks
  for (const side of [-1, 1]) {
    const label = side < 0 ? 'Left' : 'Right';
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 12), eyeWhiteMat);
    eye.name = `Eye_${label}`;
    eye.position.set(side * 0.135, 0.34, 0.258);
    group.add(eye);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 10), pupilMat);
    pupil.name = `Pupil_${label}`;
    pupil.position.set(side * 0.135, 0.34, 0.304);
    group.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), eyeWhiteMat);
    glint.name = `Catchlight_${label}`;
    glint.position.set(side * 0.125, 0.354, 0.33);
    group.add(glint);

    const blushGeo = new THREE.SphereGeometry(0.034, 10, 8);
    blushGeo.scale(1.25, 0.65, 0.4);
    const blush = new THREE.Mesh(blushGeo, blushMat);
    blush.name = `Blush_${label}`;
    blush.position.set(side * 0.19, 0.26, 0.245);
    blush.rotation.y = side * 0.45;
    group.add(blush);
  }

  // Cartoony smile arc
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.085, 0.25, 0.285),
    new THREE.Vector3(-0.04, 0.215, 0.312),
    new THREE.Vector3(0, 0.205, 0.318),
    new THREE.Vector3(0.04, 0.215, 0.312),
    new THREE.Vector3(0.085, 0.25, 0.285),
  ]);
  const smileMesh = new THREE.Mesh(
    new THREE.TubeGeometry(smileCurve, 16, 0.012, 8, false),
    smileMat
  );
  smileMesh.name = 'CartoonySmile';
  group.add(smileMesh);

  // 8 static curved, tapered tentacles with underside suction cups
  const suckerGeo = new THREE.CylinderGeometry(1, 0.85, 1, 8);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const swirl = (i % 2 === 0 ? 1 : -1) * 0.06;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cos * 0.18, 0.16, sin * 0.18),
      new THREE.Vector3(cos * 0.3, 0.06, sin * 0.3),
      new THREE.Vector3(cos * 0.43 - sin * swirl, 0.035, sin * 0.43 + cos * swirl),
      new THREE.Vector3(cos * 0.52 - sin * swirl * 1.4, 0.105, sin * 0.52 + cos * swirl * 1.4),
      new THREE.Vector3(cos * 0.49 - sin * swirl * 1.5, 0.185, sin * 0.49 + cos * swirl * 1.5),
    ]);

    const tentacleGeo = createTaperedTubeGeometry(curve, 18, 10, 0.058, 0.013);
    const tentacle = new THREE.Mesh(tentacleGeo, bodyMat);
    tentacle.name = `Tentacle_${i + 1}`;
    group.add(tentacle);

    const tipCap = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), bodyMat);
    tipCap.name = `TentacleTip_${i + 1}`;
    tipCap.position.copy(curve.getPoint(1));
    group.add(tipCap);

    // Suction cups along the underside & curled tip
    for (let s = 0; s < 6; s++) {
      const t = 0.22 + s * 0.13;
      const pt = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t);
      const rTube = THREE.MathUtils.lerp(0.058, 0.013, Math.pow(t, 0.85));
      const cupR = Math.max(0.008, rTube * 0.46);
      const cup = new THREE.Mesh(suckerGeo, suckerMat);
      cup.name = `Sucker_${i + 1}_${s + 1}`;
      cup.scale.set(cupR, 0.012, cupR);

      // Offset slightly downward/inward toward the curled underside
      const inward = new THREE.Vector3(-cos, -0.7, -sin).normalize();
      cup.position.copy(pt).addScaledVector(inward, rTube * 0.82);
      cup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), inward.cross(tangent).cross(tangent).negate().normalize());
      group.add(cup);
    }
  }

  return group;
}

function buildClassicDorsalShape(width: number, height: number, sweep: number): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.5, 0);
  shape.quadraticCurveTo(-width * 0.1, height * 0.65, sweep, height);
  shape.quadraticCurveTo(width * 0.12, height * 0.45, width * 0.5, 0);
  shape.closePath();
  return shape;
}

export function buildSharkMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Shark';
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.36 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.6 });
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const gillMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  const moustacheMat = new THREE.MeshStandardMaterial({ color: 0x3b2112, roughness: 0.75 });

  // Streamlined body + white countershaded belly
  const bodyGeo = new THREE.SphereGeometry(0.34, 20, 16);
  bodyGeo.scale(1.7, 0.78, 0.85);
  const body = new THREE.Mesh(bodyGeo, skinMat);
  body.name = 'Body';
  body.position.y = 0.24;
  group.add(body);

  const bellyGeo = new THREE.SphereGeometry(0.31, 18, 14);
  bellyGeo.scale(1.65, 0.52, 0.78);
  const belly = new THREE.Mesh(bellyGeo, bellyMat);
  belly.name = 'WhiteBelly';
  belly.position.set(-0.02, 0.13, 0);
  group.add(belly);

  // Skinnier, swept-back classic tapered dorsal fin
  const mainFinGeo = new THREE.ExtrudeGeometry(buildClassicDorsalShape(0.24, 0.36, 0.14), {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  mainFinGeo.translate(0, 0, -0.011);
  const dorsal1 = new THREE.Mesh(mainFinGeo, skinMat);
  dorsal1.name = 'DorsalFin_Main';
  dorsal1.position.set(0.02, 0.45, 0);
  group.add(dorsal1);

  const rearFinGeo = new THREE.ExtrudeGeometry(buildClassicDorsalShape(0.11, 0.14, 0.07), {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  rearFinGeo.translate(0, 0, -0.007);
  const dorsal2 = new THREE.Mesh(rearFinGeo, skinMat);
  dorsal2.name = 'DorsalFin_Rear';
  dorsal2.position.set(0.36, 0.35, 0);
  group.add(dorsal2);

  // Pectoral & Pelvic fins
  for (const side of [-1, 1]) {
    const label = side < 0 ? 'Left' : 'Right';
    const pectoral = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.36, 5), skinMat);
    pectoral.name = `PectoralFin_${label}`;
    pectoral.scale.set(0.55, 1.0, 1.0);
    pectoral.position.set(-0.08, 0.14, side * 0.28);
    pectoral.rotation.x = side * 1.15;
    pectoral.rotation.z = -0.35;
    group.add(pectoral);

    const pelvic = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.17, 5), skinMat);
    pelvic.name = `PelvicFin_${label}`;
    pelvic.scale.set(0.6, 1.0, 1.0);
    pelvic.position.set(0.22, 0.11, side * 0.18);
    pelvic.rotation.x = side * 1.1;
    pelvic.rotation.z = -0.4;
    group.add(pelvic);
  }

  // Anal fin
  const anal = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 5), skinMat);
  anal.name = 'AnalFin';
  anal.scale.set(0.55, 1.0, 1.0);
  anal.position.set(0.38, 0.1, 0);
  anal.rotation.z = Math.PI - 0.35;
  group.add(anal);

  // Forked caudal tail fin
  const tailUpper = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.38, 5), skinMat);
  tailUpper.name = 'CaudalFin_Upper';
  tailUpper.scale.set(1.0, 1.0, 0.45);
  tailUpper.position.set(0.62, 0.36, 0);
  tailUpper.rotation.z = -0.55;
  group.add(tailUpper);

  const tailLower = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.27, 5), skinMat);
  tailLower.name = 'CaudalFin_Lower';
  tailLower.scale.set(1.0, 1.0, 0.45);
  tailLower.position.set(0.6, 0.16, 0);
  tailLower.rotation.z = Math.PI + 0.55;
  group.add(tailLower);

  // Wide curved shark mouth visible along the sides + full U-shaped tooth row
  const mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.185, 0.078, 18, 1, false, Math.PI * 0.52, Math.PI * 0.96), mouthMat);
  mouth.name = 'Mouth';
  mouth.scale.set(1.52, 1.0, 1.06);
  mouth.position.set(-0.33, 0.165, 0);
  group.add(mouth);

  const toothCount = 13;
  for (let i = 0; i < toothCount; i++) {
    const t = i / (toothCount - 1) - 0.5;
    const angle = t * Math.PI * 0.96;
    const tx = -0.33 - Math.cos(angle) * 0.245;
    const tz = Math.sin(angle) * 0.205;
    const outRotY = -angle;

    const upperTooth = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.044, 4), toothMat);
    upperTooth.name = `UpperTooth_${i + 1}`;
    upperTooth.position.set(tx, 0.192, tz);
    upperTooth.rotation.set(0, outRotY, Math.PI - 0.18);
    group.add(upperTooth);

    const lowerTooth = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.038, 4), toothMat);
    lowerTooth.name = `LowerTooth_${i + 1}`;
    lowerTooth.position.set(tx + 0.005, 0.138, tz * 0.98);
    lowerTooth.rotation.set(0, outRotY, 0.18);
    group.add(lowerTooth);
  }

  // Wild West style handlebar moustache
  for (const side of [-1, 1]) {
    const label = side < 0 ? 'Left' : 'Right';
    const stacheCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.545, 0.205, side * 0.004),
      new THREE.Vector3(-0.535, 0.195, side * 0.075),
      new THREE.Vector3(-0.49, 0.165, side * 0.155),
      new THREE.Vector3(-0.445, 0.175, side * 0.215),
      new THREE.Vector3(-0.425, 0.215, side * 0.235),
      new THREE.Vector3(-0.435, 0.242, side * 0.205),
    ]);
    const stacheGeo = createTaperedTubeGeometry(stacheCurve, 18, 8, 0.026, 0.006);
    const stache = new THREE.Mesh(stacheGeo, moustacheMat);
    stache.name = `WildWestMoustache_${label}`;
    group.add(stache);
  }

  // 5 curved gill slits per side + glossy eyes
  for (const side of [-1, 1]) {
    const label = side < 0 ? 'Left' : 'Right';
    for (let g = 0; g < 5; g++) {
      const gx = -0.24 + g * 0.034;
      const normX = gx / 0.578;
      const bodyZ = Math.sqrt(Math.max(0.1, 1 - normX * normX)) * 0.289;
      const gill = new THREE.Mesh(new THREE.CapsuleGeometry(0.0065, 0.088, 4, 6), gillMat);
      gill.name = `Gill_${label}_${g + 1}`;
      gill.position.set(gx, 0.235, side * (bodyZ + 0.002));
      gill.rotation.set(0, side * -0.2, 0.18);
      group.add(gill);
    }

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), pupilMat);
    eye.name = `Eye_${label}`;
    eye.position.set(-0.38, 0.295, side * 0.185);
    group.add(eye);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), whiteMat);
    glint.name = `EyeCatchlight_${label}`;
    glint.position.set(-0.398, 0.306, side * 0.214);
    group.add(glint);
  }

  return group;
}

export function buildVolleyballNetMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'VolleyballNet';
  const postMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 });
  const tapeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });

  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.12, 10), postMat);
    post.name = side < 0 ? 'NetPost_Left' : 'NetPost_Right';
    post.position.set(0, 0.56, side * 0.68);
    group.add(post);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), postMat);
    cap.name = side < 0 ? 'NetPostCap_Left' : 'NetPostCap_Right';
    cap.position.set(0, 1.12, side * 0.68);
    group.add(cap);
  }

  // Top canvas tape & bottom tension cord
  const topTape = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.038, 1.36), tapeMat);
  topTape.name = 'NetTopTape';
  topTape.position.set(0, 1.06, 0);
  group.add(topTape);

  const bottomTape = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.02, 1.36), tapeMat);
  bottomTape.name = 'NetBottomTape';
  bottomTape.position.set(0, 0.62, 0);
  group.add(bottomTape);

  // Real volleyball net grid cords (horizontal + vertical)
  const hCordGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 1.34, 6);
  hCordGeo.rotateX(Math.PI / 2);
  const hRows = 6;
  for (let r = 1; r < hRows; r++) {
    const y = THREE.MathUtils.lerp(0.62, 1.06, r / hRows);
    const cord = new THREE.Mesh(hCordGeo, cordMat);
    cord.name = `NetGridH_${r}`;
    cord.position.set(0, y, 0);
    group.add(cord);
  }

  const vCordGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.44, 6);
  const vCols = 16;
  for (let c = 1; c < vCols; c++) {
    const z = THREE.MathUtils.lerp(-0.66, 0.66, c / vCols);
    const cord = new THREE.Mesh(vCordGeo, cordMat);
    cord.name = `NetGridV_${c}`;
    cord.position.set(0, 0.84, z);
    group.add(cord);
  }

  return group;
}

export function buildVolleyballMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Volleyball';
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.35 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 });

  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), ballMat);
  sphere.name = 'BallSphere';
  group.add(sphere);

  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.015, 6, 18), stripeMat);
  stripe.name = 'BallStripe';
  group.add(stripe);

  return group;
}
