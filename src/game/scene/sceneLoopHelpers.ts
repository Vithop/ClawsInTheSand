import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { type DogCharacter } from '../../threeJSAssets/characters/dog/dogCharacter';
import { type TaboonPlayerController } from '../../threeJSAssets/characters/taboon/taboonPlayerController';
import { disposeThreeScene } from '../../threeJSAssets/shared/resourceDisposer';
import { type DynamicSandBoardTexture } from '../../threeJSAssets/textures/beachTextures';
import { canTriggerPetReaction, clampDeltaTime } from '../interactionGuards';
import { type BoardOrbitController } from './boardOrbitController';
import { type FirstPersonCatController } from './firstPersonCatController';
import { type IslandRuntimeController } from './islandRuntimeController';
import { type ClawsTelemetryHandle } from './sceneTelemetry';

export function captureSceneDataUrl(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  isDestroyed: boolean
): string | null {
  if (isDestroyed) return null;
  try {
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  } catch {
    return null;
  }
}

/**
 * Executes a one-time render pass with pooled hidden effect meshes briefly active at
 * micro-scale so GPU BufferGeometry & shader uploads never occur lazily mid-match.
 */
export function withPooledWarmupRender(meshes: THREE.Object3D[], renderFn: () => void): void {
  const saved = meshes.map((obj) => ({
    obj,
    visible: obj.visible,
    scale: obj.scale.clone(),
  }));
  try {
    for (const item of saved) {
      item.obj.visible = true;
      item.obj.scale.setScalar(0.0001);
    }
    renderFn();
  } finally {
    for (const item of saved) {
      item.obj.visible = item.visible;
      item.obj.scale.copy(item.scale);
    }
  }
}

/**
 * Convenience wrapper performing a standalone startup render with pooled hidden effect meshes.
 */
export function warmupPooledSceneEffects(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  meshes: THREE.Object3D[]
): void {
  withPooledWarmupRender(meshes, () => renderer.render(scene, camera));
}

export function performCharacterPetReaction(
  who: 'cat' | 'dog',
  lastPetTimeMs: Record<'cat' | 'dog', number>,
  catPaws: TaboonPlayerController,
  dog: DogCharacter,
  emitSandParticles: (pos: THREE.Vector3, dir: THREE.Vector3, count: number) => void,
  triggerRipple?: (pos: THREE.Vector3, colorHex: number, maxScale?: number) => void
): void {
  const nowMs = Date.now();
  if (!canTriggerPetReaction(lastPetTimeMs[who], nowMs)) return;
  lastPetTimeMs[who] = nowMs;
  if (who === 'cat') {
    catPaws.triggerHappyWave();
    soundManager.playCatPurr();
    const pos = catPaws.getPetParticlePos();
    emitSandParticles(pos, new THREE.Vector3(0, 1, 0), 8);
    triggerRipple?.(pos, 0xfbbf24, 1.5);
  } else {
    dog.triggerPetReaction();
    soundManager.playDogBark();
    const pos = new THREE.Vector3(0, 0.65, -1.12);
    emitSandParticles(pos, new THREE.Vector3(0, 1, 0.3), 10);
    triggerRipple?.(new THREE.Vector3(0, 0.03, -1.12), 0x38bdf8, 1.75);
  }
}

export function runCatClawBoardMove(params: {
  cellIndex: number;
  cellPos: THREE.Vector3;
  orbit: BoardOrbitController;
  catPaws: TaboonPlayerController;
  boardTexture: DynamicSandBoardTexture;
  emitSandParticles: (pos: THREE.Vector3, dir: THREE.Vector3, count: number) => void;
  triggerRipple: (pos: THREE.Vector3, colorHex: number, maxScale?: number) => void;
  onComplete: () => void;
}): void {
  const { cellIndex, cellPos, orbit, catPaws, boardTexture, emitSandParticles, triggerRipple } =
    params;
  // Immediate tactile sand tap cue + ripple on input before paw arrival
  soundManager.playShellTap();
  triggerRipple(cellPos, 0xf97316, 1.85);
  emitSandParticles(
    new THREE.Vector3(cellPos.x, 0.05, cellPos.z),
    new THREE.Vector3(0, 0.9, 0.2),
    5
  );

  let stroke1Landed = false;
  let stroke2Finished = false;
  const onStroke = (stroke: 1 | 2) => (p: number) => {
    if (p > 0.15 && p < 0.25) orbit.addImpulse(0.12);
    if (stroke === 1 && !stroke1Landed && p >= 0.35) {
      stroke1Landed = true;
      triggerRipple(cellPos, 0xfbbf24, 1.75);
    }
    if (stroke === 2 && !stroke2Finished && p >= 0.85) {
      stroke2Finished = true;
      triggerRipple(cellPos, 0xf59e0b, 2.05);
    }
    boardTexture.drawCatClawSlash(cellIndex, stroke, p);
  };

  catPaws.startDrawAnimation(cellIndex, cellPos, {
    onStroke1Progress: onStroke(1),
    onStroke2Progress: onStroke(2),
    onParticleEmit: (pos, dir) => emitSandParticles(pos, dir, 3),
    onComplete: params.onComplete,
  });
}

export function runDogBoardMove(params: {
  cellIndex: number;
  cellPos: THREE.Vector3;
  orbit: BoardOrbitController;
  dog: DogCharacter;
  boardTexture: DynamicSandBoardTexture;
  emitSandParticles: (pos: THREE.Vector3, dir: THREE.Vector3, count: number) => void;
  triggerRipple: (pos: THREE.Vector3, colorHex: number, maxScale?: number) => void;
  onComplete: () => void;
}): void {
  const { cellIndex, cellPos, orbit, dog, boardTexture, emitSandParticles, triggerRipple } = params;
  let stamped = false;
  dog.startDogMoveAnimation(cellPos, {
    onProgress: (p) => {
      if (p > 0.2 && p < 0.35) orbit.addImpulse(0.14);
      if (!stamped && p >= 0.4) {
        stamped = true;
        triggerRipple(cellPos, 0x38bdf8, 1.9);
      }
      boardTexture.drawDogMark(cellIndex, p);
    },
    onParticleEmit: (pos, dir) => emitSandParticles(pos, dir, 4),
    onComplete: params.onComplete,
  });
}

export function runWinningLineCelebration(params: {
  line: [number, number, number];
  winner: 'cat' | 'dog';
  orbit: BoardOrbitController | null;
  catPaws: TaboonPlayerController;
  dog: DogCharacter;
  boardTexture: DynamicSandBoardTexture;
  getCellWorldPos: (idx: number) => THREE.Vector3;
  emitSandParticles: (pos: THREE.Vector3, dir: THREE.Vector3, count: number) => void;
  triggerRipple?: (pos: THREE.Vector3, colorHex: number, maxScale?: number) => void;
  onComplete?: () => void;
}): void {
  params.orbit?.addImpulse(0.28);
  const startPos = params.getCellWorldPos(params.line[0]);
  const endPos = params.getCellWorldPos(params.line[2]);
  const lineTint = params.winner === 'cat' ? 0xfbbf24 : 0x38bdf8;
  params.triggerRipple?.(startPos, lineTint, 2.1);

  const cbs = {
    onProgress: (p: number) => params.boardTexture.drawWinningLineCarve(params.line, p),
    onParticleEmit: (pos: THREE.Vector3, dir: THREE.Vector3) =>
      params.emitSandParticles(pos, dir, 3),
    onComplete: () => {
      params.triggerRipple?.(endPos, lineTint, 2.4);
      params.onComplete?.();
    },
  };
  if (params.winner === 'cat') params.catPaws.startWinLineAnimation(startPos, endPos, cbs);
  else params.dog.startWinLineAnimation(startPos, endPos, cbs);
}

export function raycastMinigamePointer(
  clientX: number,
  clientY: number,
  ctx: {
    domElement: HTMLElement;
    mouse: THREE.Vector2;
    raycaster: THREE.Raycaster;
    camera: THREE.Camera;
    island: IslandRuntimeController;
  },
  action: 'click' | 'move' = 'click'
): void {
  const rect = ctx.domElement.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  ctx.mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  ctx.mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  ctx.raycaster.setFromCamera(ctx.mouse, ctx.camera);
  if (action === 'move') ctx.island.minigames.handlePointerMove(ctx.raycaster);
  else ctx.island.minigames.handlePointerClick(ctx.raycaster);
}

export function destroyBeachScene(params: {
  animFrameId: number | null;
  telemetryHandle?: ClawsTelemetryHandle;
  cleanupOrbitControls?: () => void;
  cleanupEvents?: () => void;
  fpCat: FirstPersonCatController;
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  extraTextures: THREE.Texture[];
}): void {
  if (params.animFrameId) cancelAnimationFrame(params.animFrameId);
  if (typeof window !== 'undefined' && window.__CLAWS_TELEMETRY__ === params.telemetryHandle) {
    delete window.__CLAWS_TELEMETRY__;
  }
  params.cleanupOrbitControls?.();
  params.cleanupEvents?.();
  params.fpCat.dispose();
  disposeThreeScene(params.scene, params.renderer, params.extraTextures);
}

export function startBeachRenderLoop(
  isDestroyed: () => boolean,
  onTick: (dt: number, rawDtMs: number) => void,
  setFrameId: (id: number) => void
): void {
  let lastTimeMs = performance.now();
  const tick = () => {
    if (isDestroyed()) return;
    const now = performance.now();
    const rawDtMs = now - lastTimeMs;
    lastTimeMs = now;
    onTick(clampDeltaTime(rawDtMs / 1000, 0.05), rawDtMs);
    setFrameId(requestAnimationFrame(tick));
  };
  setFrameId(requestAnimationFrame(tick));
}
