import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';
import { type TaboonMaterials } from './taboonMeshBuilder';

export interface BuiltTaboonFpBody {
  bodyGroup: THREE.Group;
  tailPivot: THREE.Group;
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
 * Builds Taboon's look-down first-person body awareness meshes in strictly 2 draw calls:
 * - Draw call 1 (`TaboonFpBodyBatched`, `mats.torsoMat`): low fluffy cream chest ruff,
 *   spotted shoulder flanks, spotted lower forelegs, and grounded cream paws on y = 0 sand.
 * - Draw call 2 (`TaboonFpTailBatched`, `mats.tailMat`): low-lying curved ringed tabby tail
 *   resting flat along the sand to the right (smooth overlapping joints, zero flat end-caps).
 */
export function buildTaboonFpBody(mats: TaboonMaterials): BuiltTaboonFpBody {
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'TaboonFpBodyGroup';

  const bodyBatch = new GeometryBatchCollector();

  // 1. Fluffy scalloped cream chest ruff framing the bottom-center viewport edge
  const centerRuffGeo = remapUvsToCreamBand(new THREE.SphereGeometry(0.062, 14, 10));
  centerRuffGeo.scale(1.15, 0.56, 0.72);
  bodyBatch.add(centerRuffGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
    position: [0, 0.056, 0.034],
  });

  for (const side of [-1, 1] as const) {
    const sideTuftGeo = remapUvsToCreamBand(new THREE.SphereGeometry(0.044, 12, 10));
    sideTuftGeo.scale(0.95, 0.54, 0.78);
    bodyBatch.add(sideTuftGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
      position: [side * 0.052, 0.05, 0.038],
      rotation: [0, side * 0.25, 0],
    });
  }

  // 2. Low spotted golden shoulders & flanks tucked cleanly behind the camera plumb line
  for (const side of [-1, 1] as const) {
    const flankGeo = remapUvsToGoldenFlank(new THREE.SphereGeometry(0.056, 12, 10));
    flankGeo.scale(0.76, 0.6, 1.32);
    bodyBatch.add(flankGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
      position: [side * 0.086, 0.052, 0.074],
      rotation: [0.06, side * 0.14, -side * 0.12],
    });
  }

  const rearBridgeGeo = remapUvsToGoldenFlank(new THREE.SphereGeometry(0.064, 12, 10));
  rearBridgeGeo.scale(1.12, 0.5, 1.05);
  bodyBatch.add(rearBridgeGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
    position: [0, 0.058, 0.118],
  });

  // 3. Spotted golden forelegs sloping cleanly into grounded cream paws at y = 0 sand
  for (const side of [-1, 1] as const) {
    const legGeo = remapUvsToGoldenFlank(new THREE.CylinderGeometry(0.02, 0.025, 0.064, 10));
    legGeo.rotateX(Math.PI / 2 - 0.24);
    bodyBatch.add(legGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
      position: [side * 0.064, 0.03, -0.02],
      rotation: [0, -side * 0.06, 0],
    });

    const cuffGeo = remapUvsToCreamBand(new THREE.SphereGeometry(0.024, 10, 8));
    cuffGeo.scale(0.95, 0.78, 1.12);
    bodyBatch.add(cuffGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
      position: [side * 0.066, 0.022, -0.06],
    });

    const pawDomeGeo = remapUvsToCreamBand(new THREE.SphereGeometry(0.031, 10, 8));
    pawDomeGeo.scale(0.95, 0.62, 1.26);
    bodyBatch.add(pawDomeGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
      position: [side * 0.068, 0.018, -0.082],
      rotation: [0, side * 0.08, 0],
    });

    // Three delicate rounded cream toes resting flat on the sand
    for (const toeOffset of [-0.012, 0, 0.012]) {
      const toeGeo = remapUvsToCreamBand(new THREE.SphereGeometry(0.0105, 8, 6));
      toeGeo.scale(0.86, 0.78, 1.25);
      bodyBatch.add(toeGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
        position: [side * 0.068 + toeOffset, 0.012, -0.114 - (toeOffset === 0 ? 0.006 : 0)],
      });
    }
  }

  bodyBatch.flushInto(bodyGroup);

  // 4. Low-lying smoothly curved ringed tabby tail resting gently along right sand (1 draw call)
  const tailPivot = new THREE.Group();
  tailPivot.name = 'TaboonFpTailPivot';
  tailPivot.position.set(0.04, 0.022, 0.1);
  bodyGroup.add(tailPivot);

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.002, 0.0),
    new THREE.Vector3(0.068, 0.0, -0.016),
    new THREE.Vector3(0.125, -0.002, -0.058),
    new THREE.Vector3(0.156, -0.001, -0.118),
    new THREE.Vector3(0.148, 0.002, -0.175),
  ]);
  const tubularSegs = 20;
  const radialSegs = 10;
  const tubeGeo = new THREE.TubeGeometry(tailCurve, tubularSegs, 0.02, radialSegs, false);

  // Smoothly taper tail radius from base (1.15x) to tip (0.72x) and align UV rings along length
  const posAttr = tubeGeo.getAttribute('position');
  const uvAttr = tubeGeo.getAttribute('uv');
  const centerPt = new THREE.Vector3();
  const vertPt = new THREE.Vector3();
  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    tailCurve.getPointAt(t, centerPt);
    const taper = THREE.MathUtils.lerp(1.15, 0.72, t);
    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * (radialSegs + 1) + j;
      vertPt.fromBufferAttribute(posAttr, idx);
      vertPt.sub(centerPt).multiplyScalar(taper).add(centerPt);
      posAttr.setXYZ(idx, vertPt.x, vertPt.y, vertPt.z);
      // Map tail length t onto texture V so tabby rings wrap smoothly around circumference
      uvAttr.setXY(idx, j / radialSegs, t);
    }
  }
  posAttr.needsUpdate = true;
  uvAttr.needsUpdate = true;
  tubeGeo.computeVertexNormals();

  const tailBatch = new GeometryBatchCollector();
  tailBatch.add(tubeGeo, mats.tailMat, 'TaboonFpTailBatched');

  // Rounded dark-ringed tip cap blended smoothly onto the end of the tapered tube
  const tipCap = new THREE.SphereGeometry(0.0145, 10, 8);
  const tipUv = tipCap.getAttribute('uv');
  if (tipUv) {
    for (let i = 0; i < tipUv.count; i++) {
      tipUv.setXY(i, tipUv.getX(i), 0.84);
    }
    tipUv.needsUpdate = true;
  }
  tailBatch.add(tipCap, mats.tailMat, 'TaboonFpTailBatched', {
    position: [0.148, 0.002, -0.175],
  });

  tailBatch.flushInto(tailPivot);

  return { bodyGroup, tailPivot };
}
