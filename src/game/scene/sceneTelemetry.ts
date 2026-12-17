import type * as THREE from 'three';

export type TelemetryCameraMode = 'menu' | 'board' | 'fp' | 'minigame';

export interface SceneTelemetrySnapshot {
  frameCount: number;
  sampleCount: number;
  isSoftwareGl: boolean;
  cameraMode: TelemetryCameraMode;
  playerPos: [number, number] | null;
  frameTimeMs: {
    p50: number;
    p95: number;
    p99: number;
    avg: number;
    max: number;
  };
  fps: number;
  render: {
    calls: number;
    triangles: number;
    lines: number;
    points: number;
  };
  memory: {
    geometries: number;
    textures: number;
  };
}

export interface ClawsTelemetryApi {
  getSnapshot(): SceneTelemetrySnapshot;
  resetSamples(): void;
}

declare global {
  interface Window {
    __CLAWS_TELEMETRY__?: ClawsTelemetryApi;
  }
}

const RING_SIZE = 120;

/**
 * Lightweight, allocation-free 120-frame Float64Array ring buffer telemetry tracker
 * always active in production builds for Playwright WebGL draw-call and leak benchmarks.
 */
export class SceneTelemetryTracker {
  private readonly samples = new Float64Array(RING_SIZE);
  private readonly sortedScratch = new Float64Array(RING_SIZE);
  private writeIndex = 0;
  private sampleCount = 0;
  private frameCount = 0;
  private cameraMode: TelemetryCameraMode = 'menu';
  private playerX: number | null = null;
  private playerZ: number | null = null;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;

  constructor(renderer: THREE.WebGLRenderer, isSoftwareGl: boolean) {
    this.renderer = renderer;
    this.isSoftwareGl = isSoftwareGl;
    this.publish();
  }

  setCameraMode(mode: TelemetryCameraMode): void {
    this.cameraMode = mode;
  }

  setPlayerPos(x: number | null, z: number | null): void {
    this.playerX = x;
    this.playerZ = z;
  }

  recordFrame(frameTimeMs: number): void {
    this.frameCount++;
    if (!Number.isFinite(frameTimeMs) || frameTimeMs < 0) return;
    this.samples[this.writeIndex] = frameTimeMs;
    this.writeIndex = (this.writeIndex + 1) % RING_SIZE;
    if (this.sampleCount < RING_SIZE) {
      this.sampleCount++;
    }
  }

  resetSamples(): void {
    this.writeIndex = 0;
    this.sampleCount = 0;
    this.samples.fill(0);
  }

  getSnapshot(): SceneTelemetrySnapshot {
    const n = this.sampleCount;
    let sum = 0;
    let max = 0;
    for (let i = 0; i < n; i++) {
      const val = this.samples[i];
      this.sortedScratch[i] = val;
      sum += val;
      if (val > max) max = val;
    }

    const slice = this.sortedScratch.subarray(0, n);
    slice.sort();

    const percentile = (q: number): number => {
      if (n === 0) return 0;
      const idx = Math.min(n - 1, Math.max(0, Math.floor(q * (n - 1))));
      return Number(slice[idx].toFixed(2));
    };

    const avg = n > 0 ? sum / n : 0;
    const fps = avg > 0.01 ? Math.min(240, 1000 / avg) : 0;
    const info = this.renderer.info;

    return {
      frameCount: this.frameCount,
      sampleCount: n,
      isSoftwareGl: this.isSoftwareGl,
      cameraMode: this.cameraMode,
      playerPos:
        this.playerX !== null && this.playerZ !== null
          ? [Number(this.playerX.toFixed(2)), Number(this.playerZ.toFixed(2))]
          : null,
      frameTimeMs: {
        p50: percentile(0.5),
        p95: percentile(0.95),
        p99: percentile(0.99),
        avg: Number(avg.toFixed(2)),
        max: Number(max.toFixed(2)),
      },
      fps: Number(fps.toFixed(1)),
      render: {
        calls: info.render.calls,
        triangles: info.render.triangles,
        lines: info.render.lines,
        points: info.render.points,
      },
      memory: {
        geometries: info.memory.geometries,
        textures: info.memory.textures,
      },
    };
  }

  private publish(): void {
    if (typeof window === 'undefined') return;
    window.__CLAWS_TELEMETRY__ = {
      getSnapshot: () => this.getSnapshot(),
      resetSamples: () => this.resetSamples(),
    };
  }

  dispose(): void {
    if (typeof window !== 'undefined' && window.__CLAWS_TELEMETRY__) {
      delete window.__CLAWS_TELEMETRY__;
    }
  }
}
