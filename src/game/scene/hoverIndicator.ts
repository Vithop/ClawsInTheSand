import * as THREE from 'three';

export interface CellHoverIndicator {
  group: THREE.Group;
  update: (worldPos: THREE.Vector3 | null, totalTime: number) => void;
}

/**
 * Creates a sunlit 3D golden sand-glow outline that highlights hovered empty cells
 * without overwriting carved sand textures.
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

  group.position.y = 0.025;
  scene.add(group);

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

  return { group, update };
}
