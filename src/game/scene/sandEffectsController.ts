import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { type BeachEnvironmentController } from '../../threeJSAssets/environment/beachEnvironment';
import {
  buildOceanTideWaveMesh,
  createParticlePool3D,
  type SandParticlePool3D,
  updateParticlePool3D,
} from '../../threeJSAssets/souvenirs/souvenirMeshBuilder';
import { type DynamicSandBoardTexture } from '../../threeJSAssets/textures/beachTextures';
import { computeTideWaveZ } from '../interactionGuards';

export type TideWavePhase = 'idle' | 'surging' | 'retreating' | 'done';

const DAY_PARTICLE_COLORS = [0xdfb872, 0xc99f57, 0xfde047, 0xfb7185, 0xffedd5];

/**
 * Owns the tide-wash ocean wave mesh and the instanced 3D sand-splash particle system.
 */
export class SandEffectsController {
  public readonly waveMesh: THREE.Mesh;
  public waveActive = false;
  public waveY = -6;
  public wavePhase: TideWavePhase = 'idle';

  private wavePhaseProgress = 0;
  private onTideDone?: () => void;
  private readonly particlePool: SandParticlePool3D;
  private particleIndex = 0;
  private readonly _emitMatrix = new THREE.Matrix4();
  private readonly _emitPos = new THREE.Vector3();
  private readonly _emitQuat = new THREE.Quaternion();
  private readonly _emitScale = new THREE.Vector3(1, 1, 1);
  private readonly _emitColor = new THREE.Color();
  private readonly _zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

  constructor(scene: THREE.Scene) {
    this.waveMesh = buildOceanTideWaveMesh();
    scene.add(this.waveMesh);
    this.particlePool = createParticlePool3D(scene);
  }

  public reset(env: BeachEnvironmentController): void {
    this.waveActive = false;
    this.wavePhase = 'idle';
    this.wavePhaseProgress = 0;
    this.waveMesh.visible = false;
    this.onTideDone = undefined;
    env.setTideSurge?.(0);

    for (let i = 0; i < this.particlePool.particles.length; i++) {
      const p = this.particlePool.particles[i];
      p.active = false;
      p.scale = 0;
      this.particlePool.mesh.setMatrixAt(i, this._zeroMatrix);
    }
    this.particlePool.mesh.instanceMatrix.needsUpdate = true;
    this.particlePool.mesh.visible = false;
  }

  public emitParticles(
    pos: THREE.Vector3,
    dir: THREE.Vector3,
    count = 8,
    isStarlight = false
  ): void {
    const { particles, mesh } = this.particlePool;
    if (particles.length === 0) return;

    const mat = mesh.material as THREE.MeshStandardMaterial;
    mat.emissive.setHex(isStarlight ? 0x22d3ee : 0x000000);
    mat.emissiveIntensity = isStarlight ? 0.55 : 0;

    for (let i = 0; i < count; i++) {
      const slot = this.particleIndex % particles.length;
      this.particleIndex = (this.particleIndex + 1) % particles.length;
      const p = particles[slot];

      p.active = true;
      p.life = 0;
      p.maxLife = 0.35 + Math.random() * 0.35;
      p.scale = 1;
      p.x = pos.x + (Math.random() - 0.5) * 0.08;
      p.y = pos.y;
      p.z = pos.z + (Math.random() - 0.5) * 0.08;

      const speed = 1.2 + Math.random() * 1.8;
      p.vx = (dir.x + (Math.random() - 0.5) * 0.8) * speed;
      p.vy = (dir.y + Math.random() * 0.8) * speed;
      p.vz = (dir.z + (Math.random() - 0.5) * 0.8) * speed;

      this._emitPos.set(p.x, p.y, p.z);
      this._emitMatrix.compose(this._emitPos, this._emitQuat, this._emitScale);
      mesh.setMatrixAt(slot, this._emitMatrix);

      const hex = isStarlight
        ? i % 2 === 0
          ? 0x22d3ee
          : 0xfbbf24
        : DAY_PARTICLE_COLORS[i % DAY_PARTICLE_COLORS.length];
      this._emitColor.setHex(hex);
      mesh.setColorAt(slot, this._emitColor);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.visible = true;
  }

  public triggerTideWash(
    env: BeachEnvironmentController,
    boardTexture: DynamicSandBoardTexture,
    onComplete: () => void
  ): void {
    this.waveActive = true;
    this.wavePhase = 'surging';
    this.wavePhaseProgress = 0;
    this.waveY = -6;
    this.waveMesh.position.z = -6;
    this.waveMesh.visible = true;
    env.setTideSurge?.(0);
    soundManager.playTideWave();
    this.onTideDone = () => {
      this.waveActive = false;
      this.wavePhase = 'done';
      this.waveMesh.visible = false;
      env.setTideSurge?.(0);
      boardTexture.clear();
      boardTexture.drawGrid(1.0);
      onComplete();
    };
  }

  public update(
    dt: number,
    env: BeachEnvironmentController,
    boardTexture: DynamicSandBoardTexture
  ): void {
    updateParticlePool3D(this.particlePool, dt);

    if (!this.waveActive) return;
    const isSurge = this.wavePhase === 'surging';
    this.wavePhaseProgress = Math.min(1, this.wavePhaseProgress + dt / (isSurge ? 1.85 : 2.2));
    this.waveY = computeTideWaveZ(
      this.wavePhase as 'surging' | 'retreating',
      this.wavePhaseProgress
    );
    this.waveMesh.position.z = this.waveY;
    env.setTideSurge?.(isSurge ? this.wavePhaseProgress : 1 - this.wavePhaseProgress);
    if (isSurge && this.waveY > -1.5) boardTexture.applyWash(dt * 1.8);
    if (this.wavePhaseProgress >= 1) {
      if (isSurge) {
        this.wavePhase = 'retreating';
        this.wavePhaseProgress = 0;
      } else {
        this.wavePhase = 'done';
        const cb = this.onTideDone;
        this.onTideDone = undefined;
        cb?.();
      }
    }
  }
}
