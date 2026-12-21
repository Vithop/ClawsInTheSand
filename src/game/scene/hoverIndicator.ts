import * as THREE from 'three';
import { GeometryBatchCollector } from '../../threeJSAssets/shared/geometryBatcher';

export interface CellHoverIndicator {
  group: THREE.Group;
  update: (worldPos: THREE.Vector3 | null, totalTime: number) => void;
  stepSmooth: (targetPos: THREE.Vector3 | null, dt: number, totalTime: number) => void;
  triggerSnapPop: () => void;
}

/**
 * Creates a sunlit 3D golden sand-glow outline with crisp corner claw-brackets,
 * polygonOffset z-fighting protection, smooth cell-to-cell gliding, and spring snap-in.
 */
export function createCellHoverIndicator(scene: THREE.Scene, cellSize = 0.52): CellHoverIndicator {
  const group = new THREE.Group();
  group.visible = false;

  const fillGeo = new THREE.PlaneGeometry(cellSize * 0.88, cellSize * 0.88);
  const fillMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const fill = new THREE.Mesh(fillGeo, fillMat);
  fill.rotation.x = -Math.PI / 2;
  group.add(fill);

  const ringGeo = new THREE.RingGeometry(cellSize * 0.4, cellSize * 0.46, 4);
  ringGeo.rotateZ(Math.PI / 4);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.7,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.002;
  group.add(ring);

  // Batch 4 crisp corner L-brackets into 1 static Mesh so hover adds minimal draw cost
  const bracketMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  const bracketBatch = new GeometryBatchCollector();
  const half = cellSize * 0.41;
  const armLen = cellSize * 0.14;
  const armThick = cellSize * 0.036;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      bracketBatch.add(new THREE.PlaneGeometry(armLen, armThick), bracketMat, 'HoverCorners', {
        position: [sx * (half - armLen * 0.5), 0.004, sz * half],
        rotation: [-Math.PI / 2, 0, 0],
      });
      bracketBatch.add(new THREE.PlaneGeometry(armThick, armLen), bracketMat, 'HoverCorners', {
        position: [sx * half, 0.004, sz * (half - armLen * 0.5)],
        rotation: [-Math.PI / 2, 0, 0],
      });
    }
  }
  const bracketsGroup = new THREE.Group();
  bracketBatch.flushInto(bracketsGroup);
  group.add(bracketsGroup);

  group.traverse((child) => {
    if (child instanceof THREE.Mesh && child.material) {
      child.material.polygonOffset = true;
      child.material.polygonOffsetFactor = -3;
      child.material.polygonOffsetUnits = -3;
      child.material.depthTest = false;
      child.renderOrder = 50;
    }
  });

  group.position.y = 0.025;
  scene.add(group);

  const currentPos = new THREE.Vector3(0, 0.035, 0);
  const lastTargetPos = new THREE.Vector3();
  let opacityFactor = 0;
  let hasTarget = false;
  let snapPopTimer = 0;

  const triggerSnapPop = () => {
    snapPopTimer = 0.18;
  };

  const update = (worldPos: THREE.Vector3 | null, totalTime: number) => {
    if (!worldPos) {
      group.visible = false;
      return;
    }
    group.visible = true;
    group.position.set(worldPos.x, 0.025, worldPos.z);
    const popScale = snapPopTimer > 0 ? 1 + Math.sin((snapPopTimer / 0.18) * Math.PI) * 0.14 : 1;
    const pulse = (1 + Math.sin(totalTime * 6) * 0.035) * popScale;
    group.scale.set(pulse, 1, pulse);
    const cornerBreathe = 1 + Math.sin(totalTime * 7.5) * 0.055;
    bracketsGroup.scale.set(cornerBreathe, 1, cornerBreathe);
    fillMat.opacity = 0.14 + Math.sin(totalTime * 6) * 0.05;
    ringMat.opacity = 0.62 + Math.sin(totalTime * 6) * 0.18;
    bracketMat.opacity = 0.72 + Math.sin(totalTime * 7.5) * 0.16;
  };

  const stepSmooth = (targetPos: THREE.Vector3 | null, dt: number, totalTime: number) => {
    if (snapPopTimer > 0) {
      snapPopTimer = Math.max(0, snapPopTimer - dt);
    }

    if (targetPos) {
      if (!hasTarget) {
        currentPos.copy(targetPos);
        lastTargetPos.copy(targetPos);
        hasTarget = true;
        triggerSnapPop();
      } else {
        if (lastTargetPos.distanceToSquared(targetPos) > 0.01) {
          lastTargetPos.copy(targetPos);
          triggerSnapPop();
        }
        currentPos.lerp(targetPos, 1 - Math.exp(-18 * dt));
      }
      opacityFactor = THREE.MathUtils.lerp(opacityFactor, 1, 1 - Math.exp(-14 * dt));
    } else {
      opacityFactor = THREE.MathUtils.lerp(opacityFactor, 0, 1 - Math.exp(-14 * dt));
      if (opacityFactor < 0.01) hasTarget = false;
    }

    if (opacityFactor > 0.01) {
      update(currentPos, totalTime);
      group.position.y = 0.035;
      group.visible = true;
      fillMat.opacity *= opacityFactor;
      ringMat.opacity *= opacityFactor;
      bracketMat.opacity *= opacityFactor;
    } else {
      group.visible = false;
    }
  };

  return { group, update, stepSmooth, triggerSnapPop };
}
