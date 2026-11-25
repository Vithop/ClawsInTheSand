import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { type BeachEnvironmentController } from '../../threeJSAssets/environment/beachEnvironment';
import {
  buildOceanTideWaveMesh,
  createParticlePool3D,
  type SandParticle3D,
  updateParticlePool3D,
} from '../../threeJSAssets/souvenirs/souvenirMeshBuilder';
import { type DynamicSandBoardTexture } from '../../threeJSAssets/textures/beachTextures';
import { computeTideWaveZ } from '../interactionGuards';

export type TideWavePhase = 'idle' | 'surging' | 'retreating' | 'done';

/**
 * Owns the tide-wash ocean wave mesh and the pooled 3D sand-splash particle system.
 */
export class SandEffectsController {
  public readonly waveMesh: THREE.Mesh;
  public waveActive = false;
  public waveY = -6;
  public wavePhase: TideWavePhase = 'idle';

  private wavePhaseProgress = 0;
  private onTideDone?: () => void;
  private readonly particles: SandParticle3D[];
  private particleIndex = 0;

  constructor(scene: THREE.Scene) {
    this.waveMesh = buildOceanTideWaveMesh();
    scene.add(this.waveMesh);
    this.particles = createParticlePool3D(scene);
  }

  public reset(env: BeachEnvironmentController): void {
    this.waveActive = false;
    this.wavePhase = 'idle';
    this.wavePhaseProgress = 0;
    this.waveMesh.visible = false;
    this.onTideDone = undefined;
    env.setTideSurge?.(0);
    for (const p of this.particles) {
      p.active = false;
      p.mesh.visible = false;
    }
  }

  public emitParticles(
    pos: THREE.Vector3,
    dir: THREE.Vector3,
    count = 8,
    isStarlight = false
  ): void {
    if (this.particles.length === 0) return;
    const colors = [0xdfb872, 0xc99f57, 0xfde047, 0xfb7185, 0xffedd5];

    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleIndex % this.particles.length];
      this.particleIndex = (this.particleIndex + 1) % this.particles.length;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.35 + Math.random() * 0.35;
      p.mesh.scale.setScalar(1);
      p.mesh.position
        .copy(pos)
        .add(new THREE.Vector3((Math.random() - 0.5) * 0.08, 0, (Math.random() - 0.5) * 0.08));
      p.mesh.visible = true;

      const mat = p.mesh.material as THREE.MeshStandardMaterial;
      if (isStarlight) {
        const glow = i % 2 === 0 ? 0x22d3ee : 0xfbbf24;
        mat.color.setHex(glow);
        mat.emissive.setHex(glow);
        mat.emissiveIntensity = 0.95;
      } else {
        const c = colors[i % colors.length];
        const spk = i % 5 === 2 || i % 5 === 3;
        mat.color.setHex(c);
        mat.emissive.setHex(spk ? c : 0);
        mat.emissiveIntensity = spk ? 0.45 : 0;
      }

      const speed = 1.2 + Math.random() * 1.8;
      p.vx = (dir.x + (Math.random() - 0.5) * 0.8) * speed;
      p.vy = (dir.y + Math.random() * 0.8) * speed;
      p.vz = (dir.z + (Math.random() - 0.5) * 0.8) * speed;
    }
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
    updateParticlePool3D(this.particles, dt);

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
