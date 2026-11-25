import * as THREE from 'three';

export interface CellHoverIndicator {
  group: THREE.Group;
  update: (worldPos: THREE.Vector3 | null, totalTime: number) => void;
  stepSmooth: (targetPos: THREE.Vector3 | null, dt: number, totalTime: number) => void;
}

/**
 * Creates a sunlit 3D golden sand-glow outline that highlights hovered empty cells
 * with polygonOffset z-fighting protection and smooth position/opacity damping.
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
  let opacityFactor = 0;
  let hasTarget = false;

  const update = (worldPos: THREE.Vector3 | null, totalTime: number) => {
    if (!worldPos) {
      group.visible = false;
      return;
    }
    group.visible = true;
    group.position.set(worldPos.x, 0.025, worldPos.z);
    const pulse = 1 + Math.sin(totalTime * 6) * 0.035;
    group.scale.set(pulse, 1, pulse);
    fillMat.opacity = 0.14 + Math.sin(totalTime * 6) * 0.05;
    ringMat.opacity = 0.62 + Math.sin(totalTime * 6) * 0.18;
  };

  const stepSmooth = (targetPos: THREE.Vector3 | null, dt: number, totalTime: number) => {
    if (targetPos) {
      if (!hasTarget) {
        currentPos.copy(targetPos);
        hasTarget = true;
      } else {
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
    } else {
      group.visible = false;
    }
  };

  return { group, update, stepSmooth };
}
