import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';
import { type TaboonMaterials } from './taboonMeshBuilder';

export const FP_FRONT_UPPER_LEN = 0.165;
export const FP_FRONT_LOWER_LEN = 0.185;

export interface BuiltTaboonFpBody {
  bodyGroup: THREE.Group;
  torsoGroup: THREE.Group;
  frontLeftUpper: THREE.Group;
  frontLeftElbow: THREE.Group;
  frontLeftPaw: THREE.Group;
  frontRightUpper: THREE.Group;
  frontRightElbow: THREE.Group;
  frontRightPaw: THREE.Group;
  rightClawsGroup: THREE.Group;
  backLeftLeg: THREE.Group;
  backRightLeg: THREE.Group;
  tailPivot: THREE.Group;
  tailTipPivot: THREE.Group;
}

/**
 * Remaps a geometry's UVs onto the pure creamy ventral fur strip (u ≈ 0.012)
 * of Taboon's spotted tabby torso texture so cream chest ruff, underbelly, and
 * cream paws batch cleanly with matching fur bump.
 */
function remapUvsToCreamBand(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const uv = geo.getAttribute('uv');
  if (uv) {
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, 0.012, 0.35 + uv.getY(i) * 0.3);
    }
    uv.needsUpdate = true;
  }
  return geo;
}

/**
 * Remaps limb UVs onto the warm golden spotted flank zone (u ∈ [0.16, 0.40])
 * of `torsoMat`, keeping Taboon's spotted tabby pattern without the dark dorsal spine line.
 */
function remapUvsToGoldenFlank(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const uv = geo.getAttribute('uv');
  if (uv) {
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, 0.16 + uv.getX(i) * 0.24, 0.15 + uv.getY(i) * 0.7);
    }
    uv.needsUpdate = true;
  }
  return geo;
}

/**
 * Builds a tapered ringed tabby tail tube along a smooth curve with UV rings mapped along [vStart, vEnd].
 */
function buildTaperedTailTube(
  curve: THREE.CatmullRomCurve3,
  baseRadius: number,
  startTaper: number,
  endTaper: number,
  vStart: number,
  vEnd: number,
  tubularSegs = 14,
  radialSegs = 10
): THREE.BufferGeometry {
  const tubeGeo = new THREE.TubeGeometry(curve, tubularSegs, baseRadius, radialSegs, false);
  const posAttr = tubeGeo.getAttribute('position');
  const uvAttr = tubeGeo.getAttribute('uv');
  const centerPt = new THREE.Vector3();
  const vertPt = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, centerPt);
    const taper = THREE.MathUtils.lerp(startTaper, endTaper, t);
    const vCoord = THREE.MathUtils.lerp(vStart, vEnd, t);
    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * (radialSegs + 1) + j;
      vertPt.fromBufferAttribute(posAttr, idx);
      vertPt.sub(centerPt).multiplyScalar(taper).add(centerPt);
      posAttr.setXYZ(idx, vertPt.x, vertPt.y, vertPt.z);
      uvAttr.setXY(idx, j / radialSegs, vCoord);
    }
  }
  posAttr.needsUpdate = true;
  uvAttr.needsUpdate = true;
  tubeGeo.computeVertexNormals();
  return tubeGeo;
}

/**
 * Builds a single batched +Y-extruded spotted tabby limb segment (1 draw call)
 * compatible with `solveTwoBoneIK`.
 */
function buildBatchedFrontLimbSegment(
  name: string,
  length: number,
  topRadius: number,
  bottomRadius: number,
  mats: TaboonMaterials
): THREE.Group {
  const group = new THREE.Group();
  group.name = name;
  const batch = new GeometryBatchCollector();

  const segGeo = remapUvsToGoldenFlank(
    new THREE.CylinderGeometry(topRadius, bottomRadius, length, 12)
  );
  segGeo.translate(0, length * 0.5, 0);
  batch.add(segGeo, mats.torsoMat, `${name}Batched`);

  const capGeo = remapUvsToGoldenFlank(new THREE.SphereGeometry(bottomRadius * 1.04, 10, 8));
  batch.add(capGeo, mats.torsoMat, `${name}Batched`);

  batch.flushInto(group);
  return group;
}

/**
 * Builds a single batched cream-socked front paw facing -Z (1 draw call) with
 * optional batched retractable claws (1 draw call on right paw).
 */
function buildBatchedFpFrontPaw(
  name: string,
  mats: TaboonMaterials,
  withClaws: boolean
): { paw: THREE.Group; clawsGroup: THREE.Group | null } {
  const paw = new THREE.Group();
  paw.name = name;
  const batch = new GeometryBatchCollector();

  const cuffGeo = remapUvsToCreamBand(new THREE.CylinderGeometry(0.025, 0.029, 0.032, 10));
  batch.add(cuffGeo, mats.torsoMat, `${name}Batched`, { position: [0, 0.03, 0.004] });

  const domeGeo = remapUvsToCreamBand(new THREE.SphereGeometry(0.036, 12, 10));
  domeGeo.scale(1.04, 0.66, 1.24);
  batch.add(domeGeo, mats.torsoMat, `${name}Batched`, { position: [0, 0.02, -0.012] });

  const toeOffsets = [-0.022, -0.0075, 0.0075, 0.022];
  for (let i = 0; i < toeOffsets.length; i++) {
    const tx = toeOffsets[i];
    const isInner = i === 1 || i === 2;
    const toeGeo = remapUvsToCreamBand(new THREE.SphereGeometry(0.0125, 8, 6));
    toeGeo.scale(0.84, 0.76, 1.25);
    batch.add(toeGeo, mats.torsoMat, `${name}Batched`, {
      position: [tx, 0.013, -0.044 - (isInner ? 0.007 : 0)],
    });
  }
  batch.flushInto(paw);

  if (!withClaws) {
    return { paw, clawsGroup: null };
  }

  const clawsGroup = new THREE.Group();
  clawsGroup.name = `${name}Claws`;
  const clawBatch = new GeometryBatchCollector();
  for (let i = 0; i < toeOffsets.length; i++) {
    const tx = toeOffsets[i];
    const isInner = i === 1 || i === 2;
    const clawGeo = new THREE.ConeGeometry(0.0042, 0.024, 6);
    clawGeo.rotateX(-Math.PI / 2.5);
    clawBatch.add(clawGeo, mats.clawMat, `${name}ClawsBatched`, {
      position: [tx, 0.013, -0.062 - (isInner ? 0.007 : 0)],
    });
  }
  clawBatch.flushInto(clawsGroup);
  clawsGroup.scale.setScalar(0.15);
  paw.add(clawsGroup);

  return { paw, clawsGroup };
}

/**
 * Builds a single batched digitigrade hind leg + cream hind paw (1 draw call)
 * pivoting from the hip joint downward along -Y.
 */
function buildBatchedHindLeg(name: string, mats: TaboonMaterials): THREE.Group {
  const leg = new THREE.Group();
  leg.name = name;
  const batch = new GeometryBatchCollector();

  const thighGeo = remapUvsToGoldenFlank(new THREE.SphereGeometry(0.048, 12, 10));
  thighGeo.scale(0.72, 1.22, 1.05);
  batch.add(thighGeo, mats.torsoMat, `${name}Batched`, {
    position: [0, -0.036, 0.008],
    rotation: [0.22, 0, 0],
  });

  const shinGeo = remapUvsToGoldenFlank(new THREE.CylinderGeometry(0.024, 0.02, 0.115, 10));
  batch.add(shinGeo, mats.torsoMat, `${name}Batched`, {
    position: [0, -0.115, 0.026],
    rotation: [-0.24, 0, 0],
  });

  const metaGeo = remapUvsToGoldenFlank(new THREE.CylinderGeometry(0.019, 0.02, 0.078, 10));
  batch.add(metaGeo, mats.torsoMat, `${name}Batched`, {
    position: [0, -0.175, 0.018],
    rotation: [0.18, 0, 0],
  });

  const pawGeo = remapUvsToCreamBand(new THREE.SphereGeometry(0.032, 10, 8));
  pawGeo.scale(0.92, 0.58, 1.28);
  batch.add(pawGeo, mats.torsoMat, `${name}Batched`, {
    position: [0, -0.205, -0.012],
  });

  batch.flushInto(leg);
  return leg;
}

/**
 * Builds Taboon's (Tibo's) full world-grounded, headless 4-legged first-person body
 * proportioned to authentic 0.38m cat eye height (12 batched draw calls total):
 * - Origin (0, 0, 0) rests on the sand directly below the eye camera; -Z is forward.
 * - Standing front paws plant naturally below the camera frustum; walking/sprinting
 *   2-bone IK strides swing alternating front paws organically into the bottom corners,
 *   while looking down reveals chest ruff, shoulders, stepping paws, flanks, hind legs, and tail.
 */
export function buildTaboonFpBody(mats: TaboonMaterials): BuiltTaboonFpBody {
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'TaboonFpBodyGroup';

  // 1. Torso, fluffy cream chest ruff, shoulders, flanks & underbelly (1 draw call)
  const torsoGroup = new THREE.Group();
  torsoGroup.name = 'TaboonFpTorsoGroup';
  torsoGroup.position.set(0, 0.215, 0.22);
  bodyGroup.add(torsoGroup);

  const torsoBatch = new GeometryBatchCollector();

  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -0.2), // Neck / chest front (-Z after rotation)
    new THREE.Vector2(0.068, -0.175),
    new THREE.Vector2(0.106, -0.115), // Deep shoulders
    new THREE.Vector2(0.102, -0.025), // Ribcage
    new THREE.Vector2(0.092, 0.06), // Slender waist
    new THREE.Vector2(0.106, 0.14), // Pelvis / hips
    new THREE.Vector2(0.088, 0.2),
    new THREE.Vector2(0.048, 0.226),
    new THREE.Vector2(0.001, 0.234), // Rump (+Z)
  ];
  const coreGeo = remapUvsToGoldenFlank(new THREE.LatheGeometry(profile, 22));
  coreGeo.rotateX(Math.PI / 2);
  coreGeo.scale(0.84, 0.86, 1.0);
  torsoBatch.add(coreGeo, mats.torsoMat, 'TaboonFpTorsoBatched');

  // Fluffy scalloped cream chest ruff framing the bottom edge when looking steeply down
  const centerRuffGeo = remapUvsToCreamBand(new THREE.SphereGeometry(0.082, 14, 10));
  centerRuffGeo.scale(1.16, 0.78, 0.72);
  torsoBatch.add(centerRuffGeo, mats.torsoMat, 'TaboonFpTorsoBatched', {
    position: [0, -0.012, -0.185],
  });
  for (const side of [-1, 1] as const) {
    const tuftGeo = remapUvsToCreamBand(new THREE.SphereGeometry(0.058, 12, 8));
    tuftGeo.scale(0.95, 0.72, 0.8);
    torsoBatch.add(tuftGeo, mats.torsoMat, 'TaboonFpTorsoBatched', {
      position: [side * 0.062, -0.02, -0.175],
      rotation: [0, side * 0.24, 0],
    });
    const scapulaGeo = remapUvsToGoldenFlank(new THREE.SphereGeometry(0.058, 10, 8));
    scapulaGeo.scale(0.62, 1.08, 1.08);
    torsoBatch.add(scapulaGeo, mats.torsoMat, 'TaboonFpTorsoBatched', {
      position: [side * 0.078, 0.012, -0.125],
      rotation: [0, 0, -side * 0.14],
    });
  }

  const bellyGeo = remapUvsToCreamBand(new THREE.SphereGeometry(0.082, 12, 10));
  bellyGeo.scale(0.7, 0.42, 1.75);
  torsoBatch.add(bellyGeo, mats.torsoMat, 'TaboonFpTorsoBatched', {
    position: [0, -0.078, 0.005],
  });
  torsoBatch.flushInto(torsoGroup);

  // 2. Articulated 2-bone IK Front Legs + Grounded Cream Paws (7 draw calls total)
  const frontLeftUpper = buildBatchedFrontLimbSegment(
    'FpFrontLeftUpper',
    FP_FRONT_UPPER_LEN,
    0.028,
    0.034,
    mats
  );
  const frontLeftElbow = buildBatchedFrontLimbSegment(
    'FpFrontLeftLower',
    FP_FRONT_LOWER_LEN,
    0.024,
    0.028,
    mats
  );
  frontLeftElbow.position.set(0, FP_FRONT_UPPER_LEN, 0);
  frontLeftUpper.add(frontLeftElbow);
  const leftPawBuilt = buildBatchedFpFrontPaw('FpFrontLeftPaw', mats, false);
  const frontLeftPaw = leftPawBuilt.paw;
  bodyGroup.add(frontLeftUpper, frontLeftPaw);

  const frontRightUpper = buildBatchedFrontLimbSegment(
    'FpFrontRightUpper',
    FP_FRONT_UPPER_LEN,
    0.028,
    0.034,
    mats
  );
  const frontRightElbow = buildBatchedFrontLimbSegment(
    'FpFrontRightLower',
    FP_FRONT_LOWER_LEN,
    0.024,
    0.028,
    mats
  );
  frontRightElbow.position.set(0, FP_FRONT_UPPER_LEN, 0);
  frontRightUpper.add(frontRightElbow);
  const rightPawBuilt = buildBatchedFpFrontPaw('FpFrontRightPaw', mats, true);
  const frontRightPaw = rightPawBuilt.paw;
  const rightClawsGroup = rightPawBuilt.clawsGroup!;
  bodyGroup.add(frontRightUpper, frontRightPaw);

  // 3. Articulated Hind Legs mounted to torso hips (2 draw calls)
  const backLeftLeg = buildBatchedHindLeg('FpBackLeftLeg', mats);
  backLeftLeg.position.set(-0.078, -0.002, 0.145);
  const backRightLeg = buildBatchedHindLeg('FpBackRightLeg', mats);
  backRightLeg.position.set(0.078, -0.002, 0.145);
  torsoGroup.add(backLeftLeg, backRightLeg);

  // 4. Articulated 2-joint wagging ringed tabby tail sweeping around right flank (2 draw calls)
  const tailPivot = new THREE.Group();
  tailPivot.name = 'TaboonFpTailPivot';
  tailPivot.position.set(0.045, -0.155, 0.19);
  torsoGroup.add(tailPivot);

  const midJoin = new THREE.Vector3(0.155, -0.018, -0.14);
  const baseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.0, 0.0),
    new THREE.Vector3(0.11, -0.01, -0.04),
    midJoin.clone(),
  ]);
  const baseTubeGeo = buildTaperedTailTube(baseCurve, 0.023, 1.15, 0.9, 0.0, 0.52);
  const tailBaseBatch = new GeometryBatchCollector();
  tailBaseBatch.add(baseTubeGeo, mats.tailMat, 'TaboonFpTailBaseBatched');
  tailBaseBatch.flushInto(tailPivot);

  const tailTipPivot = new THREE.Group();
  tailTipPivot.name = 'TaboonFpTailTipPivot';
  tailTipPivot.position.copy(midJoin);
  tailPivot.add(tailTipPivot);

  const tipEnd = new THREE.Vector3(0.02, -0.015, -0.17);
  const tipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.0, 0.0),
    new THREE.Vector3(0.042, -0.008, -0.085),
    tipEnd.clone(),
  ]);
  const tipTubeGeo = buildTaperedTailTube(tipCurve, 0.023, 0.9, 0.68, 0.52, 0.96);

  const jointSphere = new THREE.SphereGeometry(0.02, 12, 10);
  const jointUv = jointSphere.getAttribute('uv');
  if (jointUv) {
    for (let i = 0; i < jointUv.count; i++) {
      jointUv.setXY(i, jointUv.getX(i), 0.52);
    }
    jointUv.needsUpdate = true;
  }

  const tipCap = new THREE.SphereGeometry(0.016, 10, 8);
  const tipUv = tipCap.getAttribute('uv');
  if (tipUv) {
    for (let i = 0; i < tipUv.count; i++) {
      tipUv.setXY(i, tipUv.getX(i), 0.88);
    }
    tipUv.needsUpdate = true;
  }

  const tailTipBatch = new GeometryBatchCollector();
  tailTipBatch.add(jointSphere, mats.tailMat, 'TaboonFpTailTipBatched');
  tailTipBatch.add(tipTubeGeo, mats.tailMat, 'TaboonFpTailTipBatched');
  tailTipBatch.add(tipCap, mats.tailMat, 'TaboonFpTailTipBatched', {
    position: [tipEnd.x, tipEnd.y, tipEnd.z],
  });
  tailTipBatch.flushInto(tailTipPivot);

  return {
    bodyGroup,
    torsoGroup,
    frontLeftUpper,
    frontLeftElbow,
    frontLeftPaw,
    frontRightUpper,
    frontRightElbow,
    frontRightPaw,
    rightClawsGroup,
    backLeftLeg,
    backRightLeg,
    tailPivot,
    tailTipPivot,
  };
}
