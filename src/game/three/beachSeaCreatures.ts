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

  // 8 static curved, tapered tentacles with rounded-edge two-tone suction cups
  const suckerRimMat = new THREE.MeshStandardMaterial({ color: 0xfbcfe8, roughness: 0.35 });
  const suckerCupMat = new THREE.MeshStandardMaterial({ color: 0xd946ef, roughness: 0.45 });
  const rimGeo = new THREE.TorusGeometry(0.76, 0.25, 10, 18);
  rimGeo.rotateX(Math.PI / 2);
  const cupDimpleGeo = new THREE.SphereGeometry(0.66, 10, 8);
  cupDimpleGeo.scale(1, 0.38, 1);
  cupDimpleGeo.translate(0, -0.04, 0);
  const upVec = new THREE.Vector3(0, 1, 0);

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

    const tentacleGeo = createTaperedTubeGeometry(curve, 20, 12, 0.058, 0.013);
    const tentacle = new THREE.Mesh(tentacleGeo, bodyMat);
    tentacle.name = `Tentacle_${i + 1}`;
    group.add(tentacle);

    const tipCap = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), bodyMat);
    tipCap.name = `TentacleTip_${i + 1}`;
    tipCap.position.copy(curve.getPoint(1));
    group.add(tipCap);

    // Paired visible suction cups along the flanks and curled upper tips
    for (let s = 0; s < 5; s++) {
      const t = 0.24 + s * 0.16;
      const pt = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t).normalize();
      const sideDir = new THREE.Vector3().crossVectors(tangent, upVec).normalize();
      const rTube = THREE.MathUtils.lerp(0.058, 0.013, Math.pow(t, 0.85));
      const cupR = Math.max(0.011, rTube * 0.52);

      // On lower segment sit along visible lower-side flanks; on curled tip face outward/sideways
      const flankPairs = s >= 3 ? [-0.75, 0.75] : [-1, 1];
      flankPairs.forEach((flankSign, pairIdx) => {
        const normalDir = new THREE.Vector3()
          .addScaledVector(sideDir, flankSign * 0.85)
          .addScaledVector(upVec, s >= 3 ? 0.35 : -0.35)
          .normalize();
        const pos = pt.clone().addScaledVector(normalDir, rTube * 0.92);

        const sucker = new THREE.Group();
        sucker.name = `Sucker_${i + 1}_${s + 1}_${pairIdx + 1}`;
        sucker.position.copy(pos);
        sucker.quaternion.setFromUnitVectors(upVec, normalDir);

        const rim = new THREE.Mesh(rimGeo, suckerRimMat);
        rim.scale.set(cupR, cupR * 0.85, cupR);
        sucker.add(rim);

        const dimple = new THREE.Mesh(cupDimpleGeo, suckerCupMat);
        dimple.scale.set(cupR, cupR * 0.85, cupR);
        sucker.add(dimple);

        group.add(sucker);
      });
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

  // Friendly cartoony smile + two cute little fangs hugging the snout surface
  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.365, 0.184, -0.205),
    new THREE.Vector3(-0.492, 0.15, -0.138),
    new THREE.Vector3(-0.548, 0.14, 0),
    new THREE.Vector3(-0.492, 0.15, 0.138),
    new THREE.Vector3(-0.365, 0.184, 0.205),
  ]);
  const mouth = new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 22, 0.011, 8, false), mouthMat);
  mouth.name = 'CartoonySmile';
  group.add(mouth);

  for (const side of [-1, 1]) {
    const label = side < 0 ? 'Left' : 'Right';
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.036, 10), toothMat);
    fang.name = `CuteFang_${label}`;
    fang.position.set(-0.502, 0.132, side * 0.118);
    fang.rotation.set(side * -0.18, 0, Math.PI - 0.14);
    group.add(fang);
  }

  // Thick, flat Wild West handlebar moustache standing proudly off the snout & cheeks
  for (const side of [-1, 1]) {
    const label = side < 0 ? 'Left' : 'Right';
    const stacheCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.588, 0.204, side * 0.002),
      new THREE.Vector3(-0.582, 0.194, side * 0.088),
      new THREE.Vector3(-0.542, 0.172, side * 0.178),
      new THREE.Vector3(-0.494, 0.184, side * 0.258),
      new THREE.Vector3(-0.468, 0.226, side * 0.295),
      new THREE.Vector3(-0.48, 0.264, side * 0.268),
    ]);
    const stacheGeo = createFlatMoustacheGeometry(stacheCurve);
    const stache = new THREE.Mesh(stacheGeo, moustacheMat);
    stache.name = `WildWestMoustache_${label}`;
    group.add(stache);

    const tipCap = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), moustacheMat);
    tipCap.name = `WildWestMoustacheTip_${label}`;
    tipCap.position.set(-0.48, 0.264, side * 0.268);
    group.add(tipCap);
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
