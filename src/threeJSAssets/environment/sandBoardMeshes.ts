import * as THREE from 'three';

export const BOARD_SIZE_METERS = 1.24;
export const BOARD_CENTER_Z = -0.2;
export const BOARD_Y = 0.02;
export const CELL_SIZE_METERS = 0.36167;
export const PARTICLE_POOL_SIZE = 60;

/**
 * Returns the exact 3D world center of board cell index 0..8 (row-major).
 */
export function getBoardCellWorldPosition(index: number, out = new THREE.Vector3()): THREE.Vector3 {
  const row = Math.floor(index / 3);
  const col = index % 3;
  return out.set(
    (col - 1) * CELL_SIZE_METERS,
    BOARD_Y,
    BOARD_CENTER_Z + (row - 1) * CELL_SIZE_METERS,
  );
}

export interface SandBoardMeshesHandle {
  group: THREE.Group;
  boardPlane: THREE.Mesh;
  cellHitboxes: THREE.Mesh[];
  tideWaveMesh: THREE.Mesh;
  particlePool: THREE.InstancedMesh;
  hintRing: THREE.Mesh;
  peekGhostMesh: THREE.Mesh;
  crabHazardRing: THREE.Mesh;
  winStreakAuraMesh: THREE.Mesh;
  setTideWaveZ(z: number, visible: boolean): void;
  setHintCell(index: number | null, elapsedTime?: number): void;
  setPeekCell(index: number | null): void;
  setCrabHazardCell(index: number | null): void;
  setWinStreakAura(active: boolean, elapsedTime?: number): void;
}

/**
 * Creates the 1.24m x 1.24m carved-sand board plane, 9 zero-draw-call invisible cell hitboxes,
 * sweeping tide wave foam sheet, 60-slot instanced sand/sparkle particle pool,
 * and subtle diegetic rings for hints, Lucky Shell Peek (#73), crab hazard (#74),
 * and win-streak golden tide aura (#78).
 */
export function createSandBoardMeshes(
  boardTexture: THREE.Texture,
  sandBumpTexture: THREE.Texture,
  foamNoiseTexture: THREE.Texture,
): SandBoardMeshesHandle {
  const group = new THREE.Group();
  group.name = 'sand_board_meshes';

  // 1.24m x 1.24m carved sand overlay plane with polygonOffset (-2, -2)
  const boardGeo = new THREE.PlaneGeometry(BOARD_SIZE_METERS, BOARD_SIZE_METERS);
  boardGeo.rotateX(-Math.PI / 2);
  const boardMat = new THREE.MeshStandardMaterial({
    map: boardTexture,
    bumpMap: sandBumpTexture,
    bumpScale: 0.04,
    transparent: true,
    roughness: 0.9,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    depthWrite: false,
  });
  const boardPlane = new THREE.Mesh(boardGeo, boardMat);
  boardPlane.name = 'sand_board_plane';
  boardPlane.position.set(0, BOARD_Y, BOARD_CENTER_Z);
  boardPlane.receiveShadow = true;
  group.add(boardPlane);

  // 9 zero-draw-call invisible cell raycast proxies (material.visible = false)
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitGeo = new THREE.PlaneGeometry(CELL_SIZE_METERS * 0.96, CELL_SIZE_METERS * 0.96);
  hitGeo.rotateX(-Math.PI / 2);
  const cellHitboxes: THREE.Mesh[] = [];
  const tmpPos = new THREE.Vector3();

  for (let i = 0; i < 9; i++) {
    getBoardCellWorldPosition(i, tmpPos);
    const hitbox = new THREE.Mesh(hitGeo, hitMat);
    hitbox.name = `board_cell_hit_${i}`;
    hitbox.position.set(tmpPos.x, BOARD_Y + 0.008, tmpPos.z);
    hitbox.userData.cellIndex = i;
    group.add(hitbox);
    cellHitboxes.push(hitbox);
  }

  // Sweeping Tide Wave Foam Mesh (visible only during tide wash)
  const tideGeo = new THREE.PlaneGeometry(3.4, 2.2, 24, 8);
  tideGeo.rotateX(-Math.PI / 2);
  const tidePos = tideGeo.attributes.position;
  for (let i = 0; i < tidePos.count; i++) {
    const x = tidePos.getX(i);
    const z = tidePos.getZ(i);
    // Gentle curling leading foam lip along front (+Z) edge
    const frontFactor = THREE.MathUtils.clamp((z + 1.1) / 2.2, 0, 1);
    const curlY = Math.sin(frontFactor * Math.PI) * 0.065 + Math.sin(x * 3.1) * 0.015;
    tidePos.setY(i, curlY);
  }
  tideGeo.computeVertexNormals();

  const tideMat = new THREE.MeshStandardMaterial({
    color: '#7dd3fc',
    emissive: '#e0f2fe',
    emissiveIntensity: 0.24,
    alphaMap: foamNoiseTexture,
    transparent: true,
    opacity: 0.86,
    roughness: 0.22,
    depthWrite: false,
  });
  const tideWaveMesh = new THREE.Mesh(tideGeo, tideMat);
  tideWaveMesh.name = 'board_tide_wave';
  tideWaveMesh.position.set(0, 0.055, -6.0);
  tideWaveMesh.visible = false;
  tideWaveMesh.renderOrder = 4;
  group.add(tideWaveMesh);

  // 60-slot InstancedMesh sand grain & golden sparkle particle pool (hidden when idle)
  const partGeo = new THREE.DodecahedronGeometry(0.016, 0);
  const partMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.65,
    metalness: 0.05,
  });
  const particlePool = new THREE.InstancedMesh(partGeo, partMat, PARTICLE_POOL_SIZE);
  particlePool.name = 'sand_particle_pool';
  particlePool.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  particlePool.count = 0;
  particlePool.visible = false;
  particlePool.frustumCulled = false;
  group.add(particlePool);

  // Diegetic Hint highlight ring
  const ringGeo = new THREE.RingGeometry(0.11, 0.145, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const hintRing = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  hintRing.visible = false;
  hintRing.position.y = BOARD_Y + 0.014;
  group.add(hintRing);

  // Lucky Shell Peek translucent ghost ring (#73)
  const peekGhostMesh = new THREE.Mesh(
    ringGeo.clone(),
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    }),
  );
  peekGhostMesh.visible = false;
  peekGhostMesh.position.y = BOARD_Y + 0.015;
  group.add(peekGhostMesh);

  // Rolling Crab Hazard blocked-cell coral indicator (#74)
  const crabHazardRing = new THREE.Mesh(
    ringGeo.clone(),
    new THREE.MeshBasicMaterial({
      color: '#fb7185',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );
  crabHazardRing.visible = false;
  crabHazardRing.position.y = BOARD_Y + 0.016;
  group.add(crabHazardRing);

  // Win-Streak Golden Tide Aura (#78, active when winStreak >= 3)
  const auraGeo = new THREE.RingGeometry(0.66, 0.74, 36);
  auraGeo.rotateX(-Math.PI / 2);
  const auraMat = new THREE.MeshBasicMaterial({
    color: '#fbbf24',
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const winStreakAuraMesh = new THREE.Mesh(auraGeo, auraMat);
  winStreakAuraMesh.position.set(0, BOARD_Y + 0.006, BOARD_CENTER_Z);
  winStreakAuraMesh.visible = false;
  group.add(winStreakAuraMesh);

  return {
    group,
    boardPlane,
    cellHitboxes,
    tideWaveMesh,
    particlePool,
    hintRing,
    peekGhostMesh,
    crabHazardRing,
    winStreakAuraMesh,
    setTideWaveZ(z: number, visible: boolean): void {
      tideWaveMesh.visible = visible;
      tideWaveMesh.position.z = z;
    },
    setHintCell(index: number | null, elapsedTime = 0): void {
      if (index === null) {
        hintRing.visible = false;
        return;
      }
      getBoardCellWorldPosition(index, tmpPos);
      hintRing.position.set(tmpPos.x, BOARD_Y + 0.014, tmpPos.z);
      const pulse = 1 + Math.sin(elapsedTime * 5.2) * 0.08;
      hintRing.scale.set(pulse, 1, pulse);
      hintRing.visible = true;
    },
    setPeekCell(index: number | null): void {
      if (index === null) {
        peekGhostMesh.visible = false;
        return;
      }
      getBoardCellWorldPosition(index, tmpPos);
      peekGhostMesh.position.set(tmpPos.x, BOARD_Y + 0.015, tmpPos.z);
      peekGhostMesh.visible = true;
    },
    setCrabHazardCell(index: number | null): void {
      if (index === null) {
        crabHazardRing.visible = false;
        return;
      }
      getBoardCellWorldPosition(index, tmpPos);
      crabHazardRing.position.set(tmpPos.x, BOARD_Y + 0.016, tmpPos.z);
      crabHazardRing.visible = true;
    },
    setWinStreakAura(active: boolean, elapsedTime = 0): void {
      winStreakAuraMesh.visible = active;
      if (active) {
        auraMat.opacity = 0.32 + Math.sin(elapsedTime * 3.4) * 0.16;
      }
    },
  };
}
