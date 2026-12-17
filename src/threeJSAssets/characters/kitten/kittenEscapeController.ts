import * as THREE from 'three';
import type { KittenSouvenirHandle } from './kittenSouvenirBuilder';

type EscapeStage = 'idle' | 'uncurl' | 'hop' | 'crouch' | 'gallop' | 'done';

export interface KittenEscapeCallbacks {
  onSandPuff?: (worldPos: THREE.Vector3) => void;
  onComplete?: () => void;
}

/**
 * Choreographs the Tie-Round Kitten's adorable escape from its scallop shell:
 * uncurl (0.14s) -> parabolic hop (0.34s, +0.22m) -> crouch squash (0.14s) ->
 * lateral gallop (2.35 m/s, 4.5Hz sand puffs) until off-screen NDC |x| > 1.06.
 */
export class KittenEscapeController {
  private handle: KittenSouvenirHandle | null = null;
  private stage: EscapeStage = 'idle';
  private stageTime = 0;
  private runDirX: -1 | 1 = 1;
  private puffAccum = 0;
  private callbacks: KittenEscapeCallbacks = {};
  private readonly startPos = new THREE.Vector3();
  private readonly projected = new THREE.Vector3();
  private readonly worldPos = new THREE.Vector3();

  get isActive(): boolean {
    return this.stage !== 'idle' && this.stage !== 'done';
  }

  start(
    handle: KittenSouvenirHandle,
    callbacks: KittenEscapeCallbacks = {},
    directionX: -1 | 1 = 1,
  ): void {
    this.handle = handle;
    this.callbacks = callbacks;
    this.runDirX = directionX;
    this.stage = 'uncurl';
    this.stageTime = 0;
    this.puffAccum = 0;
    this.startPos.copy(handle.kittenGroup.position);
  }

  reset(): void {
    this.handle = null;
    this.stage = 'idle';
    this.stageTime = 0;
    this.puffAccum = 0;
  }

  update(dt: number, camera: THREE.Camera): void {
    if (!this.handle || this.stage === 'idle' || this.stage === 'done') return;

    const kitten = this.handle.kittenGroup;
    this.stageTime += dt;

    if (this.stage === 'uncurl') {
      const p = Math.min(1, this.stageTime / 0.14);
      this.handle.setPose('stand', this.stageTime * 8);
      kitten.position.y = this.startPos.y + p * 0.04;
      kitten.rotation.y = this.runDirX * (Math.PI / 2) * p;
      if (p >= 1) {
        this.stage = 'hop';
        this.stageTime = 0;
      }
      return;
    }

    if (this.stage === 'hop') {
      const p = Math.min(1, this.stageTime / 0.34);
      this.handle.setPose('stand', this.stageTime * 10);
      kitten.position.x = this.startPos.x + this.runDirX * 0.24 * p;
      kitten.position.y = Math.max(0.02, this.startPos.y + Math.sin(p * Math.PI) * 0.22 - p * 0.04);
      kitten.rotation.y = this.runDirX * (Math.PI / 2);
      if (p >= 1) {
        this.stage = 'crouch';
        this.stageTime = 0;
        kitten.getWorldPosition(this.worldPos);
        this.callbacks.onSandPuff?.(this.worldPos);
      }
      return;
    }

    if (this.stage === 'crouch') {
      const p = Math.min(1, this.stageTime / 0.14);
      const squash = Math.sin(p * Math.PI) * 0.26;
      kitten.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
      if (p >= 1) {
        kitten.scale.set(1, 1, 1);
        this.stage = 'gallop';
        this.stageTime = 0;
        this.puffAccum = 0;
      }
      return;
    }

    if (this.stage === 'gallop') {
      kitten.position.x += this.runDirX * 2.35 * dt;
      kitten.position.y = 0.03 + Math.abs(Math.sin(this.stageTime * 15)) * 0.055;
      this.handle.setPose('run', this.stageTime * 16);

      // 4.5 Hz sand puffs behind galloping paws
      this.puffAccum += dt;
      if (this.puffAccum >= 1 / 4.5) {
        this.puffAccum -= 1 / 4.5;
        kitten.getWorldPosition(this.worldPos);
        this.callbacks.onSandPuff?.(this.worldPos);
      }

      // Check off-screen NDC |x| > 1.06 (or safety cap 2.2s)
      kitten.getWorldPosition(this.projected);
      this.projected.project(camera);
      if (Math.abs(this.projected.x) > 1.06 || this.stageTime > 2.2) {
        this.stage = 'done';
        kitten.visible = false;
        const done = this.callbacks.onComplete;
        this.handle = null;
        done?.();
      }
    }
  }
}
