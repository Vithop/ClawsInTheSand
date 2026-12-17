import * as THREE from 'three';
import { computeFpTailWag } from '../../../game/fpScratchKinematics';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';
import {
  createTaboonFurBumpTexture,
  createTaboonTailFurTexture,
  createTaboonTorsoFurTexture,
} from '../../textures/taboonFurTexture';

export interface TaboonFpBodyGroup {
  group: THREE.Group;
  tailBase: THREE.Group;
  tailTip: THREE.Group;
  update(opts: {
    feetX: number;
    feetY: number;
    feetZ: number;
    yaw: number;
    pitch: number;
    crouching: boolean;
    pounceCharging: boolean;
    elapsedTime: number;
  }): void;
}

const LOOK_DOWN_PITCH_THRESHOLD = -0.45;

function remapUvSubRegion(
  geo: THREE.BufferGeometry,
  uMin: number,
  uMax: number,
  vMin: number,
  vMax: number,
): THREE.BufferGeometry {
  const uv = geo.getAttribute('uv');
  if (!uv) return geo;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, uMin + u * (uMax - uMin), vMin + v * (vMax - vMin));
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Builds Taboon's First-Person Look-Down Body (#2) in strictly <= 3 draw calls:
 * - Draw call 1: UV-remapped batched chest ruff + spotted caramel flanks + tucked hind paws
 * - Draw call 2: Ringed tail base segment
 * - Draw call 3: Ringed tail tip segment (phase-lagged)
 * Automatically hides (0 draw calls) whenever camera pitch >= -0.45 rad.
 */
export function buildTaboonFpBody(): TaboonFpBodyGroup {
  const group = new THREE.Group();
  group.name = 'taboon_fp_lookdown_body';
  group.visible = false;

  const torsoTex = createTaboonTorsoFurTexture();
  const tailTex = createTaboonTailFurTexture();
  const bumpTex = createTaboonFurBumpTexture();

  const bodyMat = new THREE.MeshStandardMaterial({
    map: torsoTex,
    bumpMap: bumpTex,
    bumpScale: 0.012,
    roughness: 0.82,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    map: tailTex,
    bumpMap: bumpTex,
    bumpScale: 0.012,
    roughness: 0.82,
  });

  // 1 draw call for chest ruff + spotted flanks + tucked hind paws via UV sub-region remapping
  const col = new GeometryBatchCollector();

  // Main spotted caramel torso (aligned facing -Z forward)
  const torsoProfile = [
    new THREE.Vector2(0.004, -0.22),
    new THREE.Vector2(0.085, -0.19),
    new THREE.Vector2(0.118, -0.1),
    new THREE.Vector2(0.106, 0.0),
    new THREE.Vector2(0.116, 0.1),
    new THREE.Vector2(0.088, 0.18),
    new THREE.Vector2(0.004, 0.22),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 16);
  torsoGeo.rotateX(Math.PI / 2);
  col.add(torsoGeo, bodyMat, { position: [0, 0.18, 0.08] });

  // Fluffy cream chest ruff remapped to belly cream UV strip (u in [0.42, 0.58])
  const ruffGeo = remapUvSubRegion(new THREE.SphereGeometry(0.095, 10, 8), 0.42, 0.58, 0.3, 0.7);
  col.add(ruffGeo, bodyMat, { position: [0, 0.21, -0.09], scale: [1.05, 0.9, 0.85] });

  // Tucked haunches + cream hind paws remapped cleanly into the same single draw call
  for (const side of [-1, 1]) {
    const flankGeo = remapUvSubRegion(new THREE.SphereGeometry(0.082, 8, 7), 0.12, 0.32, 0.2, 0.8);
    col.add(flankGeo, bodyMat, {
      position: [side * 0.095, 0.13, 0.18],
      scale: [0.88, 1.08, 1.18],
    });
    const pawGeo = remapUvSubRegion(new THREE.SphereGeometry(0.048, 8, 6), 0.44, 0.56, 0.4, 0.6);
    col.add(pawGeo, bodyMat, {
      position: [side * 0.086, 0.04, 0.14],
      scale: [0.95, 0.65, 1.35],
    });
  }

  col.build(group, { namePrefix: 'fp_body_core' });

  // 2-Joint phase-lagged ringed tail (draw calls 2 & 3)
  const tailBase = new THREE.Group();
  tailBase.name = 'fp_tail_base';
  tailBase.position.set(0, 0.19, 0.27);
  const baseGeo = new THREE.CylinderGeometry(0.026, 0.036, 0.22, 8);
  baseGeo.rotateX(Math.PI / 2);
  baseGeo.translate(0, 0, 0.11);
  const baseMesh = new THREE.Mesh(baseGeo, tailMat);
  baseMesh.castShadow = true;
  tailBase.add(baseMesh);
  group.add(tailBase);

  const tailTip = new THREE.Group();
  tailTip.name = 'fp_tail_tip';
  tailTip.position.set(0, 0, 0.21);
  const tipGeo = new THREE.CylinderGeometry(0.018, 0.026, 0.2, 8);
  tipGeo.rotateX(Math.PI / 2);
  tipGeo.translate(0, 0, 0.1);
  const tipMesh = new THREE.Mesh(tipGeo, tailMat);
  tipMesh.castShadow = true;
  tailTip.add(tipMesh);
  tailBase.add(tailTip);

  return {
    group,
    tailBase,
    tailTip,
    update({ feetX, feetY, feetZ, yaw, pitch, crouching, pounceCharging, elapsedTime }): void {
      const shouldShow = pitch < LOOK_DOWN_PITCH_THRESHOLD;
      group.visible = shouldShow;
      if (!shouldShow) return;

      // Grounded cleanly at feetY + 0.022 slightly aft of camera origin
      const backOffset = 0.09;
      group.position.set(
        feetX + Math.sin(yaw) * backOffset,
        feetY + 0.022,
        feetZ + Math.cos(yaw) * backOffset,
      );
      group.rotation.set(0, yaw, 0);
      group.scale.set(1, crouching ? 0.78 : 1.0, 1);

      const posture = pounceCharging ? 'pounce_coil' : crouching ? 'stalk' : 'calm';
      const wag = computeFpTailWag(elapsedTime, posture);
      tailBase.rotation.set(wag.basePitch, wag.baseYaw, 0);
      tailTip.rotation.set(0.18, wag.tipYaw, 0);
    },
  };
}
