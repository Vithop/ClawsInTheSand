import type * as THREE from 'three';
import type { CameraMode } from './sceneBootstrap';

export interface FrameTimeStats {
  p50: number;
  p95: number;
  p99: number;
  avg: number;
  max: number;
}

export interface SceneTelemetrySnapshot {
  frameCount: number;
  sampleCount: number;
  isSoftwareGl: boolean;
  cameraMode: CameraMode;
  playerPos: [number, number] | null;
  frameTimeMs: FrameTimeStats;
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

export interface ClawsTelemetryHandle {
  getSnapshot: () => SceneTelemetrySnapshot;
  resetSamples: () => void;
}

declare global {
  interface Window {
    __CLAWS_TELEMETRY__?: ClawsTelemetryHandle;
  }
}

const BUFFER_CAPACITY = 120;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function percentile(sorted: Float64Array, length: number, q: number): number {
  if (length <= 0) return 0;
  const idx = Math.min(length - 1, Math.max(0, Math.ceil(q * length) - 1));
  return sorted[idx];
}

/**
 * Allocation-free 120-frame ring buffer tracking Three.js frame times, draw calls, and GPU memory.
 */
export class SceneTelemetryTracker {
  private readonly samples = new Float64Array(BUFFER_CAPACITY);
  private readonly scratch = new Float64Array(BUFFER_CAPACITY);
  private readonly isSoftwareGl: boolean;
  private writeIndex = 0;
  private sampleCount = 0;
  private frameCount = 0;
  private lastCameraMode: CameraMode = 'board';
  private lastPlayerX: number | null = null;
  private lastPlayerZ: number | null = null;
  private lastRender = { calls: 0, triangles: 0, lines: 0, points: 0 };
  private lastMemory = { geometries: 0, textures: 0 };

  constructor(isSoftwareGl: boolean) {
    this.isSoftwareGl = isSoftwareGl;
  }

  public recordFrame(
    rawDtMs: number,
    renderer: THREE.WebGLRenderer,
    cameraMode: CameraMode,
    playerPos?: THREE.Vector3 | null
  ): void {
    const safeMs = Number.isFinite(rawDtMs) && rawDtMs > 0 ? rawDtMs : 0;
    this.samples[this.writeIndex] = safeMs;
    this.writeIndex = (this.writeIndex + 1) % BUFFER_CAPACITY;
    if (this.sampleCount < BUFFER_CAPACITY) {
      this.sampleCount += 1;
    }
    this.frameCount += 1;
    this.lastCameraMode = cameraMode;
    if (cameraMode === 'firstPersonCat' && playerPos) {
      this.lastPlayerX = round2(playerPos.x);
      this.lastPlayerZ = round2(playerPos.z);
    } else {
      this.lastPlayerX = null;
      this.lastPlayerZ = null;
    }

    const info = renderer.info;
    this.lastRender.calls = info.render.calls;
    this.lastRender.triangles = info.render.triangles;
    this.lastRender.lines = info.render.lines;
    this.lastRender.points = info.render.points;
    this.lastMemory.geometries = info.memory.geometries;
    this.lastMemory.textures = info.memory.textures;
  }

  public resetSamples(): void {
    this.writeIndex = 0;
    this.sampleCount = 0;
  }

  public getSnapshot(): SceneTelemetrySnapshot {
    const count = this.sampleCount;
    let sum = 0;
    let max = 0;
    for (let i = 0; i < count; i++) {
      const val = this.samples[i];
      this.scratch[i] = val;
      sum += val;
      if (val > max) max = val;
    }
    const view = this.scratch.subarray(0, count);
    view.sort();

    const avg = count > 0 ? sum / count : 0;
    return {
      frameCount: this.frameCount,
      sampleCount: count,
      isSoftwareGl: this.isSoftwareGl,
      cameraMode: this.lastCameraMode,
      playerPos:
        this.lastPlayerX !== null && this.lastPlayerZ !== null
          ? [this.lastPlayerX, this.lastPlayerZ]
          : null,
      frameTimeMs: {
        p50: round2(percentile(view, count, 0.5)),
        p95: round2(percentile(view, count, 0.95)),
        p99: round2(percentile(view, count, 0.99)),
        avg: round2(avg),
        max: round2(max),
      },
      fps: avg > 0 ? round2(1000 / avg) : 0,
      render: { ...this.lastRender },
      memory: { ...this.lastMemory },
    };
  }
}
