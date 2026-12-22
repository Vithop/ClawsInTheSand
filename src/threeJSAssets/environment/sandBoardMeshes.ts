import * as THREE from 'three';
import { freezeStaticTransform } from '../shared/geometryBatcher';
import { DynamicSandBoardTexture } from '../textures/beachTextures';

export interface SandParticle3D {
  x: number;
  y: number;
  z: number;
  scale: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  active: boolean;
}

export interface SandParticlePool3D {
  mesh: THREE.InstancedMesh;
  particles: SandParticle3D[];
  activeCount: number;
}

const _particleMatrix = new THREE.Matrix4();
const _particlePos = new THREE.Vector3();
const _particleQuat = new THREE.Quaternion();
const _particleScale = new THREE.Vector3();
const _zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * Creates a reusable pool of 60 3D sand & sparkle particles rendered in a single
 * InstancedMesh draw call (0 draw calls when idle).
 */
export function createParticlePool3D(scene: THREE.Scene): SandParticlePool3D {
  const count = 60;
  const geo = new THREE.SphereGeometry(0.018, 6, 6);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.65,
    metalness: 0.05,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = 'SandParticlesInstanced';
  mesh.visible = false;
  mesh.frustumCulled = false;

  const initColor = new THREE.Color(0xdfb872);
  const particles: SandParticle3D[] = [];
  for (let i = 0; i < count; i++) {
    mesh.setMatrixAt(i, _zeroMatrix);
    mesh.setColorAt(i, initColor);
    particles.push({
      x: 0,
      y: 0,
      z: 0,
      scale: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.6,
      active: false,
    });
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);
  freezeStaticTransform(mesh);

  return { mesh, particles, activeCount: 0 };
}

export function updateParticlePool3D(pool: SandParticlePool3D, dt: number) {
  if (pool.activeCount <= 0) {
    if (pool.mesh.visible) pool.mesh.visible = false;
    return;
  }

  let activeRemaining = 0;
  let dirty = false;

  for (let i = 0; i < pool.particles.length; i++) {
    const p = pool.particles[i];
    if (!p.active) continue;

    dirty = true;
    p.life += dt;
    if (p.life >= p.maxLife) {
      p.active = false;
      p.scale = 0;
      pool.mesh.setMatrixAt(i, _zeroMatrix);
      continue;
    }

    activeRemaining++;
    p.vy -= 4.2 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;

    const lifeRatio = Math.min(1, p.life / Math.max(p.maxLife, 0.01));
    p.scale = Math.max(0.15, 1 - lifeRatio * 0.75);

    if (p.y < 0.015) {
      p.y = 0.015;
      p.vx *= 0.5;
      p.vz *= 0.5;
    }

    _particlePos.set(p.x, p.y, p.z);
    _particleScale.setScalar(p.scale);
    _particleMatrix.compose(_particlePos, _particleQuat, _particleScale);
    pool.mesh.setMatrixAt(i, _particleMatrix);
  }

  pool.activeCount = activeRemaining;
  if (dirty) {
    pool.mesh.instanceMatrix.needsUpdate = true;
  }
  pool.mesh.visible = activeRemaining > 0;
}

export const SAND_BOARD_SIZE = 1.24;
export const SAND_BOARD_CENTER_Z = -0.2;
export const SAND_BOARD_CELL_SIZE =
  ((512 - DynamicSandBoardTexture.PADDING * 2) / 3 / 512) * SAND_BOARD_SIZE;

/**
 * Creates the 3D sand board plane and 9 invisible raycast hitboxes.
 */
export function buildSandBoardMeshes(
  scene: THREE.Scene,
  boardTexture: DynamicSandBoardTexture,
  isSoftwareGl: boolean
): { boardPlane: THREE.Mesh; cellBoxes: THREE.Mesh[] } {
  const size = SAND_BOARD_SIZE;
  const geo = new THREE.PlaneGeometry(size, size);
  const mat = new THREE.MeshStandardMaterial({
    map: boardTexture.texture,
    transparent: true,
    roughness: 0.95,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const boardPlane = new THREE.Mesh(geo, mat);
  boardPlane.rotation.x = -Math.PI / 2;
  boardPlane.position.set(0, 0.02, SAND_BOARD_CENTER_Z);
  boardPlane.receiveShadow = !isSoftwareGl;

  const cellBoxes: THREE.Mesh[] = [];
  const step =
    ((boardTexture.size - DynamicSandBoardTexture.PADDING * 2) / 3 / boardTexture.size) * size;
  const hitGeo = new THREE.BoxGeometry(step * 0.96, 0.1, step * 0.96);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  for (let i = 0; i < 9; i++) {
    const { x, y } = boardTexture.getCellCenter(i);
    const worldX = boardPlane.position.x + (x / boardTexture.size - 0.5) * size;
    const worldZ = boardPlane.position.z + (y / boardTexture.size - 0.5) * size;

    const box = new THREE.Mesh(hitGeo, hitMat);
    box.position.set(worldX, 0.05, worldZ);
    box.userData = { cellIndex: i };
    scene.add(box);
    freezeStaticTransform(box);
    cellBoxes.push(box);
  }

  return { boardPlane, cellBoxes };
}

/**
 * Creates the surging 3D ocean tide wave mesh.
 */
export function buildOceanTideWaveMesh(): THREE.Mesh {
  const waveGeo = new THREE.PlaneGeometry(12, 4, 32, 8);
  const waveMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    roughness: 0.1,
    metalness: 0.2,
  });
  const wave = new THREE.Mesh(waveGeo, waveMat);
  wave.rotation.x = -Math.PI / 2;
  wave.position.set(0, 0.06, -7);
  wave.visible = false;
  return wave;
}
