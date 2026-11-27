import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';
import { type TaboonMaterials } from './taboonMeshBuilder';

export interface BuiltTaboonFpBody {
  bodyGroup: THREE.Group;
  tailPivot: THREE.Group;
}

/**
 * Remaps a geometry's UVs onto the pure creamy ventral fur strip (u ≈ 0.012)
 * of Taboon's spotted tabby torso texture so cream chest ruff, underbelly, and
 * tucked hind paws batch into the single torso draw call with matching fur bump.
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
 * Builds Taboon's look-down first-person body awareness meshes (cream chest ruff,
 * spotted golden flanks, tucked cream hind paws, and an articulated ringed tabby tail)
 * in at most 2 batched draw calls (1 static body mesh + 1 swaying tail mesh).
 *
 * Local coordinate space:
 * - Ground / sand contact at y = 0
 * - Forward facing along -Z, rump toward +Z
 */
export function buildTaboonFpBody(mats: TaboonMaterials): BuiltTaboonFpBody {
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'TaboonFpBodyGroup';

  const bodyBatch = new GeometryBatchCollector();

  // 1. Sculpted feline torso aligned facing -Z with dorsal spine on +Y
  const torsoProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.001, -0.2),
    new THREE.Vector2(0.068, -0.185),
    new THREE.Vector2(0.106, -0.135),
    new THREE.Vector2(0.118, -0.075), // Pelvis / hips
    new THREE.Vector2(0.106, 0.0), // Slender feline waist
    new THREE.Vector2(0.118, 0.075), // Ribcage
    new THREE.Vector2(0.122, 0.14), // Chest / shoulders
    new THREE.Vector2(0.088, 0.185),
    new THREE.Vector2(0.001, 0.2),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 20);
  torsoGeo.rotateX(Math.PI / 2);
  torsoGeo.rotateY(Math.PI);
  torsoGeo.scale(0.86, 0.78, 1.0);
  bodyBatch.add(torsoGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
    position: [0, 0.105, 0.05],
  });

  // 2. Rounded muscular spotted flanks / haunches framing the lower sides
  for (const side of [-1, 1] as const) {
    const haunchGeo = new THREE.SphereGeometry(0.072, 12, 10);
    haunchGeo.scale(0.76, 0.92, 1.2);
    bodyBatch.add(haunchGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
      position: [side * 0.082, 0.082, 0.105],
      rotation: [0.08, side * 0.12, -side * 0.12],
    });
  }

  // 3. Fluffy cream chest ruff directly beneath Taboon's chin/collar
  const chestRuffGeo = remapUvsToCreamBand(new THREE.SphereGeometry(0.086, 14, 12));
  chestRuffGeo.scale(0.86, 0.72, 0.68);
  bodyBatch.add(chestRuffGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
    position: [0, 0.108, -0.105],
  });

  // 4. Soft cream underbelly tuft connecting chest ruff toward hind paws
  const bellyGeo = remapUvsToCreamBand(new THREE.SphereGeometry(0.08, 12, 10));
  bellyGeo.scale(0.74, 0.36, 1.55);
  bodyBatch.add(bellyGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
    position: [0, 0.044, 0.02],
  });

  // 5. Tucked cream hind paws resting cleanly on y = 0 sand
  for (const side of [-1, 1] as const) {
    const pawDomeGeo = remapUvsToCreamBand(new THREE.SphereGeometry(0.036, 10, 8));
    pawDomeGeo.scale(0.95, 0.52, 1.32);
    bodyBatch.add(pawDomeGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
      position: [side * 0.082, 0.018, -0.015],
      rotation: [0, side * 0.16, 0],
    });

    // Three subtle front toe tips on each hind paw for readable feline silhouette
    for (const toeOffset of [-0.014, 0, 0.014]) {
      const toeGeo = remapUvsToCreamBand(new THREE.SphereGeometry(0.011, 8, 6));
      toeGeo.scale(0.85, 0.72, 1.2);
      bodyBatch.add(toeGeo, mats.torsoMat, 'TaboonFpBodyBatched', {
        position: [side * 0.082 + toeOffset, 0.012, -0.058 - (toeOffset === 0 ? 0.006 : 0)],
      });
    }
  }

  bodyBatch.flushInto(bodyGroup);

  // 6. Articulated ringed tabby tail sweeping out around the right flank (1 draw call)
  const tailPivot = new THREE.Group();
  tailPivot.name = 'TaboonFpTailPivot';
  tailPivot.position.set(0, 0.095, 0.195);
  bodyGroup.add(tailPivot);

  const tailBatch = new GeometryBatchCollector();
  const tailSeg1 = new THREE.CylinderGeometry(0.025, 0.032, 0.13, 10);
  tailSeg1.rotateZ(-Math.PI / 2.2);
  tailBatch.add(tailSeg1, mats.tailMat, 'TaboonFpTailBatched', {
    position: [0.055, -0.025, 0.01],
    rotation: [0, 0.28, -0.18],
  });

  const tailSeg2 = new THREE.CylinderGeometry(0.021, 0.026, 0.145, 10);
  tailSeg2.rotateX(Math.PI / 2);
  tailBatch.add(tailSeg2, mats.tailMat, 'TaboonFpTailBatched', {
    position: [0.145, -0.042, -0.048],
    rotation: [0.06, -0.42, 0],
  });

  const tailSeg3 = new THREE.CylinderGeometry(0.017, 0.021, 0.125, 10);
  tailSeg3.rotateX(Math.PI / 2);
  tailBatch.add(tailSeg3, mats.tailMat, 'TaboonFpTailBatched', {
    position: [0.195, -0.036, -0.155],
    rotation: [-0.14, -0.15, 0],
  });

  const tailTipCap = new THREE.SphereGeometry(0.018, 10, 8);
  tailBatch.add(tailTipCap, mats.tailMat, 'TaboonFpTailBatched', {
    position: [0.206, -0.026, -0.214],
  });

  tailBatch.flushInto(tailPivot);

  return { bodyGroup, tailPivot };
}
