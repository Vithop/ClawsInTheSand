import * as THREE from 'three';
import { computeTideWaveZ } from '../interactionGuards';
import {
  PARTICLE_POOL_SIZE,
  type SandBoardMeshesHandle,
} from '../../threeJSAssets/environment/sandBoardMeshes';
import type { DynamicSandBoardTexture } from '../../threeJSAssets/textures/beachTextures';

interface ParticleSlot {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  life: number;
  scale: number;
  color: THREE.Color;
}

type TideState =
  | { phase: 'idle' }
  | {
      phase: 'surge' | 'retreat';
      elapsed: number;
      boardErased: boolean;
      onComplete?: () => void;
    };

const SURGE_DURATION = 1.85;
const RETREAT_DURATION = 2.2;

/**
 * Orchestrates the 60-slot InstancedMesh sand/sparkle particle pool (0 draw calls when idle)
 * and the sweeping Tide Wash wave animation synchronized with DynamicSandBoardTexture erasure.
 */
export class SandEffectsController {
  private readonly boardMeshes: SandBoardMeshesHandle;
  private readonly boardTexture: DynamicSandBoardTexture;
  private readonly slots: ParticleSlot[];
  private readonly dummy = new THREE.Object3D();
  private tide: TideState = { phase: 'idle' };
  private tideSurgeAmount = 0;

  constructor(boardMeshes: SandBoardMeshesHandle, boardTexture: DynamicSandBoardTexture) {
    this.boardMeshes = boardMeshes;
    this.boardTexture = boardTexture;
    this.slots = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      age: 0,
      life: 0.5,
      scale: 1,
      color: new THREE.Color('#f3d69b'),
    }));
  }

  get currentTideSurge(): number {
    return this.tideSurgeAmount;
  }

  get isTideWashing(): boolean {
    return this.tide.phase !== 'idle';
  }

  spawnSandBurst(origin: THREE.Vector3, count = 12, isSparkle = false): void {
    let spawned = 0;
    for (let i = 0; i < this.slots.length && spawned < count; i++) {
      const slot = this.slots[i];
      if (slot.active) continue;
      slot.active = true;
      slot.age = 0;
      slot.life = isSparkle ? 0.55 + Math.random() * 0.35 : 0.35 + Math.random() * 0.25;
      slot.scale = isSparkle ? 0.9 + Math.random() * 0.6 : 0.7 + Math.random() * 0.7;
      slot.pos.copy(origin);
      slot.pos.x += (Math.random() - 0.5) * 0.08;
      slot.pos.y += 0.02 + Math.random() * 0.04;
      slot.pos.z += (Math.random() - 0.5) * 0.08;

      const angle = Math.random() * Math.PI * 2;
      const speed = isSparkle ? 0.45 + Math.random() * 0.75 : 0.35 + Math.random() * 0.55;
      slot.vel.set(
        Math.cos(angle) * speed,
        isSparkle ? 1.1 + Math.random() * 0.9 : 0.75 + Math.random() * 0.85,
        Math.sin(angle) * speed,
      );
      slot.color.set(
        isSparkle
          ? Math.random() > 0.5
            ? '#fde047'
            : '#fffbeb'
          : Math.random() > 0.4
            ? '#f3d69b'
            : '#d6a868',
      );
      spawned++;
    }
  }

  startTideWash(onComplete?: () => void): void {
    this.tide = {
      phase: 'surge',
      elapsed: 0,
      boardErased: false,
      onComplete,
    };
    this.boardMeshes.setTideWaveZ(-6.0, true);
  }

  cancelTideWash(): void {
    this.tide = { phase: 'idle' };
    this.tideSurgeAmount = 0;
    this.boardMeshes.setTideWaveZ(-6.0, false);
  }

  clearParticles(): void {
    for (const s of this.slots) {
      s.active = false;
    }
    this.boardMeshes.particlePool.count = 0;
    this.boardMeshes.particlePool.visible = false;
  }

  update(dt: number): void {
    this.updateTide(dt);
    this.updateParticles(dt);
  }

  private updateTide(dt: number): void {
    if (this.tide.phase === 'idle') {
      this.tideSurgeAmount = THREE.MathUtils.lerp(this.tideSurgeAmount, 0, 1 - Math.exp(-4 * dt));
      return;
    }

    this.tide.elapsed += dt;

    if (this.tide.phase === 'surge') {
      const p = Math.min(1, this.tide.elapsed / SURGE_DURATION);
      const z = computeTideWaveZ('surge', p);
      this.boardMeshes.setTideWaveZ(z, true);
      this.tideSurgeAmount = Math.sin(p * Math.PI * 0.5) * 1.6;

      // Board spans z in [-0.82, 0.42]; wave front washes marks progressively
      const washProgress = THREE.MathUtils.clamp((z + 1.0) / 1.85, 0, 1);
      if (washProgress > 0) {
        this.boardTexture.eraseTideWash(washProgress);
      }

      if (p >= 1) {
        this.boardTexture.clearAll();
        this.tide.phase = 'retreat';
        this.tide.elapsed = 0;
        this.tide.boardErased = true;
      }
      return;
    }

    // Retreat phase (2.2s): water recedes back to -6.0 and leaves freshly compacted sand
    const p = Math.min(1, this.tide.elapsed / RETREAT_DURATION);
    const z = computeTideWaveZ('retreat', p);
    this.boardMeshes.setTideWaveZ(z, true);
    this.tideSurgeAmount = (1 - p) * 1.4;

    if (p >= 1) {
      this.boardMeshes.setTideWaveZ(-6.0, false);
      this.tideSurgeAmount = 0;
      const done = this.tide.onComplete;
      this.tide = { phase: 'idle' };
      done?.();
    }
  }

  private updateParticles(dt: number): void {
    const pool = this.boardMeshes.particlePool;
    let activeCount = 0;

    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;

      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        continue;
      }

      s.vel.y -= 5.8 * dt;
      s.pos.addScaledVector(s.vel, dt);
      if (s.pos.y < 0.015) {
        s.pos.y = 0.015;
        s.vel.y *= -0.3;
        s.vel.x *= 0.65;
        s.vel.z *= 0.65;
      }

      const lifeFrac = 1 - s.age / s.life;
      this.dummy.position.copy(s.pos);
      this.dummy.rotation.set(s.age * 7, s.age * 5, 0);
      this.dummy.scale.setScalar(Math.max(0.01, s.scale * lifeFrac));
      this.dummy.updateMatrix();

      pool.setMatrixAt(activeCount, this.dummy.matrix);
      pool.setColorAt(activeCount, s.color);
      activeCount++;
    }

    pool.count = activeCount;
    pool.visible = activeCount > 0;
    if (activeCount > 0) {
      pool.instanceMatrix.needsUpdate = true;
      if (pool.instanceColor) pool.instanceColor.needsUpdate = true;
    }
  }
}
