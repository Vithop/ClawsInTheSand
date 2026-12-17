import * as THREE from 'three';
import { GeometryBatchCollector } from '../shared/geometryBatcher';
import { buildSpiralShellMesh, buildStarfishMesh } from './beachProps';
import { createTaboonLimbFurTexture } from '../textures/taboonFurTexture';

export const MENU_STAGE_ANCHOR = new THREE.Vector3(6.2, 0.0, -1.08);
export const MENU_CAMERA_POS = new THREE.Vector3(6.2, 2.68, 0.44);
export const MENU_CAMERA_LOOK_AT = new THREE.Vector3(6.2, 0.0, -1.08);

export interface SandMenuStageHandle {
  group: THREE.Group;
  setVisible(visible: boolean): void;
  setPointerParallax(nx: number, ny: number): void;
  triggerHoverPawTap(): void;
  getCameraTarget(aspect: number, outPos: THREE.Vector3, outLookAt: THREE.Vector3): { fov: number };
  update(dt: number, elapsedTime: number): void;
}

function buildRestingMenuPaw(limbTex: THREE.CanvasTexture, side: -1 | 1): THREE.Group {
  const paw = new THREE.Group();
  const collector = new GeometryBatchCollector();
  const furMat = new THREE.MeshStandardMaterial({
    map: limbTex,
    roughness: 0.78,
    metalness: 0.02,
  });
  const mittenMat = new THREE.MeshStandardMaterial({
    color: '#faecd7',
    roughness: 0.72,
  });

  // Warm spotted forearm tapering toward camera edge
  collector.add(new THREE.CylinderGeometry(0.056, 0.072, 0.28, 12), furMat, {
    position: [0, 0.042, 0.16],
    rotation: [Math.PI / 2, 0, 0],
    castShadow: true,
    receiveShadow: true,
  });
  // Fluffy rounded cream mitten
  collector.add(new THREE.SphereGeometry(0.068, 12, 10), mittenMat, {
    position: [0, 0.04, 0.0],
    scale: [1.14, 0.72, 1.18],
    castShadow: true,
    receiveShadow: true,
  });
  // 4 sculpted rounded toe cushions
  const toeX = [-0.044, -0.015, 0.015, 0.044];
  for (let i = 0; i < toeX.length; i++) {
    const forward = i === 1 || i === 2 ? -0.058 : -0.046;
    collector.add(new THREE.SphereGeometry(0.025, 8, 8), mittenMat, {
      position: [toeX[i], 0.032, forward],
      scale: [0.95, 0.82, 1.25],
      castShadow: true,
    });
  }

  collector.build(paw, { namePrefix: `menu_paw_${side < 0 ? 'L' : 'R'}` });
  paw.scale.setScalar(2.65);
  return paw;
}

/**
 * Live 3D sunlit shoreline alcove at (6.2, 0, -1.08) for the Diegetic Sand Menu:
 * starfish, spiral shells, weathered driftwood stick, Whiskers' resting 3D paws (scale 2.65),
 * pointer parallax, and hover paw-tap sand puffs. Hidden outside 'menu' mode.
 */
export function createSandMenuStage3D(): SandMenuStageHandle {
  const group = new THREE.Group();
  group.name = 'sand_menu_stage_3d';
  group.position.copy(MENU_STAGE_ANCHOR);

  // Left-side starfish & pastel shells matching diegetic concept art framing
  const starfish = buildStarfishMesh('#ea580c', 1.35);
  starfish.position.set(-1.18, 0.028, 0.34);
  starfish.rotation.y = 0.45;
  group.add(starfish);

  const shell1 = buildSpiralShellMesh('#fed7aa', 1.15);
  shell1.position.set(-1.32, 0.036, 0.1);
  shell1.rotation.y = 1.1;
  group.add(shell1);

  const shell2 = buildSpiralShellMesh('#fecdd3', 1.05);
  shell2.position.set(-1.26, 0.032, 0.56);
  shell2.rotation.y = -0.6;
  group.add(shell2);

  const shell3 = buildSpiralShellMesh('#e7e5e4', 1.05);
  shell3.position.set(1.22, 0.034, 0.24);
  shell3.rotation.y = 2.2;
  group.add(shell3);

  // Weathered driftwood stick resting on lower-right sand
  const stickMat = new THREE.MeshStandardMaterial({ color: '#8f643c', roughness: 0.9 });
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.044, 0.62, 8), stickMat);
  stick.position.set(1.12, 0.036, 0.54);
  stick.rotation.set(Math.PI / 2, 0.68, 0.05);
  stick.castShadow = true;
  stick.receiveShadow = true;
  group.add(stick);

  // Whiskers' resting 3D paws framing lower-left and lower-right edges
  const limbTex = createTaboonLimbFurTexture();
  const leftPaw = buildRestingMenuPaw(limbTex, -1);
  leftPaw.position.set(-0.62, 0.01, 0.86);
  leftPaw.rotation.y = -0.14;
  group.add(leftPaw);

  const rightPaw = buildRestingMenuPaw(limbTex, 1);
  rightPaw.position.set(0.62, 0.01, 0.86);
  rightPaw.rotation.y = 0.14;
  group.add(rightPaw);

  // Hover paw-tap sand puff ring (8 lightweight instanced grains, hidden unless tapping)
  const puffCount = 8;
  const puffMesh = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.018, 0),
    new THREE.MeshStandardMaterial({ color: '#f3d69b', roughness: 0.88 }),
    puffCount,
  );
  puffMesh.visible = false;
  group.add(puffMesh);

  let targetPx = 0;
  let targetPy = 0;
  let curPx = 0;
  let curPy = 0;
  let tapPhase = 0;
  let tapSide: -1 | 1 = 1;
  const dummy = new THREE.Object3D();

  return {
    group,
    setVisible(visible: boolean): void {
      group.visible = visible;
    },
    setPointerParallax(nx: number, ny: number): void {
      targetPx = THREE.MathUtils.clamp(nx, -1, 1);
      targetPy = THREE.MathUtils.clamp(ny, -1, 1);
    },
    triggerHoverPawTap(): void {
      tapPhase = 1.0;
      tapSide = tapSide === 1 ? -1 : 1;
    },
    getCameraTarget(
      aspect: number,
      outPos: THREE.Vector3,
      outLookAt: THREE.Vector3,
    ): { fov: number } {
      outPos.set(
        MENU_CAMERA_POS.x + curPx * 0.12,
        MENU_CAMERA_POS.y - curPy * 0.06,
        MENU_CAMERA_POS.z + curPy * 0.05,
      );
      outLookAt.set(
        MENU_CAMERA_LOOK_AT.x + curPx * 0.06,
        MENU_CAMERA_LOOK_AT.y,
        MENU_CAMERA_LOOK_AT.z,
      );
      const fov = aspect < 1 ? 54 + (1 - aspect) * 18 : 48;
      return { fov };
    },
    update(dt: number, elapsedTime: number): void {
      const alpha = 1 - Math.exp(-6 * dt);
      curPx = THREE.MathUtils.lerp(curPx, targetPx, alpha);
      curPy = THREE.MathUtils.lerp(curPy, targetPy, alpha);

      // Gentle breathing bob on resting paws
      const breathe = Math.sin(elapsedTime * 1.9) * 0.008;
      let leftTapY = 0;
      let rightTapY = 0;

      if (tapPhase > 0) {
        tapPhase = Math.max(0, tapPhase - dt * 3.6);
        const hop = Math.sin(tapPhase * Math.PI) * 0.075;
        if (tapSide < 0) leftTapY = hop;
        else rightTapY = hop;

        puffMesh.visible = true;
        const originX = tapSide < 0 ? -0.62 : 0.62;
        const spread = (1 - tapPhase) * 0.24;
        for (let i = 0; i < puffCount; i++) {
          const a = (i / puffCount) * Math.PI * 2;
          dummy.position.set(
            originX + Math.cos(a) * spread,
            0.03 + Math.sin(tapPhase * Math.PI) * 0.09,
            0.72 + Math.sin(a) * spread * 0.7,
          );
          const s = Math.max(0.01, tapPhase * 1.2);
          dummy.scale.setScalar(s);
          dummy.updateMatrix();
          puffMesh.setMatrixAt(i, dummy.matrix);
        }
        puffMesh.instanceMatrix.needsUpdate = true;
      } else {
        puffMesh.visible = false;
      }

      leftPaw.position.y = 0.01 + breathe + leftTapY;
      rightPaw.position.y = 0.01 - breathe * 0.5 + rightTapY;
    },
  };
}
