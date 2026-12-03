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

export function performCharacterPetReaction(
  who: 'cat' | 'dog',
  lastPetTimeMs: Record<'cat' | 'dog', number>,
  catPaws: TaboonPlayerController,
  dog: DogCharacter,
  emitSandParticles: (pos: THREE.Vector3, dir: THREE.Vector3, count: number) => void
): void {
  const nowMs = Date.now();
  if (!canTriggerPetReaction(lastPetTimeMs[who], nowMs)) return;
  lastPetTimeMs[who] = nowMs;
  if (who === 'cat') {
    catPaws.triggerHappyWave();
    soundManager.playCatPurr();
    emitSandParticles(catPaws.getPetParticlePos(), new THREE.Vector3(0, 1, 0), 8);
  } else {
    dog.triggerPetReaction();
    soundManager.playDogBark();
    emitSandParticles(new THREE.Vector3(0, 0.65, -1.12), new THREE.Vector3(0, 1, 0.3), 10);
  }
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
  onComplete?: () => void;
}): void {
  params.orbit?.addImpulse(0.28);
  const startPos = params.getCellWorldPos(params.line[0]);
  const endPos = params.getCellWorldPos(params.line[2]);
  const cbs = {
    onProgress: (p: number) => params.boardTexture.drawWinningLineCarve(params.line, p),
    onParticleEmit: (pos: THREE.Vector3, dir: THREE.Vector3) =>
      params.emitSandParticles(pos, dir, 3),
    onComplete: params.onComplete,
  };
  if (params.winner === 'cat') params.catPaws.startWinLineAnimation(startPos, endPos, cbs);
  else params.dog.startWinLineAnimation(startPos, endPos, cbs);
}

export function raycastMinigameClick(
  clientX: number,
  clientY: number,
  domElement: HTMLElement,
  mouse: THREE.Vector2,
  raycaster: THREE.Raycaster,
  camera: THREE.Camera,
  island: IslandRuntimeController
): void {
  const rect = domElement.getBoundingClientRect();
  mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(mouse, camera);
  island.minigames.handlePointerClick(raycaster);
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
