import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';
import { type TaboonMaterials } from './taboonMeshBuilder';

export interface BuiltTaboonFpBody {
  bodyGroup: THREE.Group;
  tailPivot: THREE.Group;
  tailTipPivot: THREE.Group;
}

/**
 * Remaps a geometry's UVs onto the pure creamy ventral fur strip (u ≈ 0.012)
 * of Taboon's spotted tabby torso texture so cream chest ruff and grounded
 * cream paws batch into the single body draw call with matching fur bump.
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
 * Builds Taboon's cat-proportional look-down first-person body awareness meshes (3 batched draw calls,
 * hidden with 0 draw calls whenever not looking steeply down):
 * - Draw call 1 (`TaboonFpBodyBatched`): fluffy cream chest ruff, spotted shoulders, forelegs, and
 *   grounded cream paws proportioned to Taboon's real 0.50m eye height and 1.24m sand board.
 * - Draw calls 2 & 3 (`TaboonFpTailBaseBatched`, `TaboonFpTailTipBatched`): articulated 2-joint
 *   curved ringed tabby tail resting gently along the right sand for expressive sinuous wagging.
 */
export function buildTaboonFpBody(mats: TaboonMaterials): BuiltTaboonFpBody {
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'TaboonFpBodyGroup';

  const bodyBatch = new GeometryBatchCollector();

  // 1. Fluffy scalloped cream chest ruff framing the bottom-center viewport edge
  const centerRuffGeo = remapUvsToCreamBand(new THREE.SphereGeometry(0.088, 14, 10));
  centerRuffGeo.scale(1.16, 0.58, 0.72);
  bodyBatch.add(centerRuffGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
    position: [0, 0.082, 0.045],
  });

  for (const side of [-1, 1] as const) {
    const sideTuftGeo = remapUvsToCreamBand(new THREE.SphereGeometry(0.062, 12, 10));
    sideTuftGeo.scale(0.95, 0.54, 0.78);
    bodyBatch.add(sideTuftGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
      position: [side * 0.074, 0.072, 0.05],
      rotation: [0, side * 0.25, 0],
    });
  }

  // 2. Spotted golden shoulders & flanks tucked cleanly behind the camera plumb line
  for (const side of [-1, 1] as const) {
    const flankGeo = remapUvsToGoldenFlank(new THREE.SphereGeometry(0.08, 12, 10));
    flankGeo.scale(0.76, 0.62, 1.32);
    bodyBatch.add(flankGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
      position: [side * 0.122, 0.076, 0.104],
      rotation: [0.06, side * 0.14, -side * 0.12],
    });
  }

  const rearBridgeGeo = remapUvsToGoldenFlank(new THREE.SphereGeometry(0.09, 12, 10));
  rearBridgeGeo.scale(1.14, 0.52, 1.05);
  bodyBatch.add(rearBridgeGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
    position: [0, 0.082, 0.165],
  });

  // 3. Cat-sized spotted golden forelegs sloping cleanly into grounded cream paws (lowest y >= 0.0)
  for (const side of [-1, 1] as const) {
    const legGeo = remapUvsToGoldenFlank(new THREE.CylinderGeometry(0.029, 0.036, 0.095, 10));
    legGeo.rotateX(Math.PI / 2 - 0.24);
    bodyBatch.add(legGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
      position: [side * 0.094, 0.046, -0.026],
      rotation: [0, -side * 0.06, 0],
    });

    const cuffGeo = remapUvsToCreamBand(new THREE.SphereGeometry(0.034, 10, 8));
    cuffGeo.scale(0.95, 0.78, 1.12);
    bodyBatch.add(cuffGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
      position: [side * 0.098, 0.032, -0.084],
    });

    const pawDomeGeo = remapUvsToCreamBand(new THREE.SphereGeometry(0.044, 10, 8));
    pawDomeGeo.scale(0.96, 0.62, 1.24);
    bodyBatch.add(pawDomeGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
      position: [side * 0.102, 0.028, -0.118],
      rotation: [0, side * 0.08, 0],
    });

    // Three rounded cream toes resting solidly on the sand surface
    for (const toeOffset of [-0.017, 0, 0.017]) {
      const toeGeo = remapUvsToCreamBand(new THREE.SphereGeometry(0.015, 8, 6));
      toeGeo.scale(0.86, 0.78, 1.24);
      bodyBatch.add(toeGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
        position: [side * 0.102 + toeOffset, 0.016, -0.164 - (toeOffset === 0 ? 0.009 : 0)],
      });
    }
  }

  bodyBatch.flushInto(bodyGroup);

  // 4. Articulated 2-joint wagging ringed tabby tail curving into the right-foreground sand
  const tailPivot = new THREE.Group();
  tailPivot.name = 'TaboonFpTailPivot';
  tailPivot.position.set(0.068, 0.034, 0.085);
  bodyGroup.add(tailPivot);

  const midJoin = new THREE.Vector3(0.145, 0.004, -0.14);
  const baseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.002, 0.0),
    new THREE.Vector3(0.082, 0.001, -0.052),
    midJoin.clone(),
  ]);
  const baseTubeGeo = buildTaperedTailTube(baseCurve, 0.027, 1.15, 0.9, 0.0, 0.52);

  const tailBaseBatch = new GeometryBatchCollector();
  tailBaseBatch.add(baseTubeGeo, mats.tailMat, 'TaboonFpTailBaseBatched');
  tailBaseBatch.flushInto(tailPivot);

  // Distal wagging tail segment + seamless mid-joint & dark-ringed tip cap
  const tailTipPivot = new THREE.Group();
  tailTipPivot.name = 'TaboonFpTailTipPivot';
  tailTipPivot.position.copy(midJoin);
  tailPivot.add(tailTipPivot);

  const tipEnd = new THREE.Vector3(0.022, 0.008, -0.165);
  const tipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.0, 0.0),
    new THREE.Vector3(0.038, 0.004, -0.082),
    tipEnd.clone(),
  ]);
  const tipTubeGeo = buildTaperedTailTube(tipCurve, 0.027, 0.9, 0.68, 0.52, 0.96);

  const jointSphere = new THREE.SphereGeometry(0.0232, 14, 12);
  const jointUv = jointSphere.getAttribute('uv');
  if (jointUv) {
    for (let i = 0; i < jointUv.count; i++) {
      jointUv.setXY(i, jointUv.getX(i), 0.52);
    }
    jointUv.needsUpdate = true;
  }

  const tipCap = new THREE.SphereGeometry(0.019, 10, 8);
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

  return { bodyGroup, tailPivot, tailTipPivot };
}
