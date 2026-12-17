import * as THREE from 'three';
import { soundEffects } from '../../audio/soundEffects';
import type { BoardState, Player } from '../ticTacToe';
import type { DogCharacter } from '../../threeJSAssets/characters/dog/dogCharacter';
import type { BusterBandanaStyle } from '../../threeJSAssets/characters/dog/dogMeshBuilder';
import type { TaboonWearable } from '../../threeJSAssets/characters/taboon/taboonMeshBuilder';
import type { TaboonPlayerController } from '../../threeJSAssets/characters/taboon/taboonPlayerController';
import type { BoardBorderStyle } from '../../threeJSAssets/environment/beachProps';
import { getBoardCellWorldPosition } from '../../threeJSAssets/environment/sandBoardMeshes';
import type {
  BoardBiomeId,
  DynamicSandBoardTexture,
  SandMarkStyle,
} from '../../threeJSAssets/textures/beachTextures';
import type { BoardOrbitController } from './boardOrbitController';
import type { IslandLiveHudSnapshot, IslandRuntimeCallbacks } from './islandRuntimeController';
import type { SandEffectsController } from './sandEffectsController';

export interface ProjectedCellCoord {
  x: number;
  y: number;
  visible: boolean;
}

export interface SceneCosmeticsOptions {
  boardBiome: BoardBiomeId;
  boardBorder: BoardBorderStyle;
  sandMarkStyle: SandMarkStyle;
  busterBandana: BusterBandanaStyle;
  taboonWearable: TaboonWearable;
}

export interface BoardMetaSyncOptions {
  board: BoardState;
  canPlayerClick: boolean;
  hasThreat: boolean;
  hintCell: number | null;
  peekCell: number | null;
  crabHazardCell: number | null;
  catWins: number;
  dogWins: number;
  winStreak: number;
}

export interface BeachScene3DCallbacks extends Omit<IslandRuntimeCallbacks, 'onSandBurst'> {
  onCellClick(index: number): void;
  onSouvenirClick(): void;
  onPetCompanion(who: 'cat' | 'dog'): void;
  onCrabClick(): void;
  onBeachBallClick(): void;
  onContextLost(): void;
  onContextRestored(): void;
  onProjectedCells?: (coords: readonly ProjectedCellCoord[]) => void;
  onIslandHudUpdate?: (snapshot: IslandLiveHudSnapshot) => void;
}

export function isIslandHudChanged(
  prev: IslandLiveHudSnapshot | null,
  next: IslandLiveHudSnapshot,
): boolean {
  if (!prev) return true;
  return (
    prev.hasActiveShootingStar !== next.hasActiveShootingStar ||
    prev.interactable?.kind !== next.interactable?.kind ||
    prev.interactable?.label !== next.interactable?.label ||
    prev.fp.posture !== next.fp.posture ||
    prev.fp.pounceChargePct !== next.fp.pounceChargePct ||
    prev.fp.isMoving !== next.fp.isMoving ||
    prev.fp.sketchMode !== next.fp.sketchMode ||
    prev.fp.catSenseActive !== next.fp.catSenseActive ||
    prev.fp.carryingLabel !== next.fp.carryingLabel ||
    prev.fp.compassActive !== next.fp.compassActive ||
    prev.fp.crabRaceActive !== next.fp.crabRaceActive ||
    prev.fp.crabRaceTimeSec !== next.fp.crabRaceTimeSec
  );
}

export function updateSunShadowFrustum(
  sunLight: THREE.DirectionalLight,
  isSoftwareGl: boolean,
  isFp: boolean,
): void {
  if (isSoftwareGl) return;
  const d = isFp ? 18 : 6.5;
  const cam = sunLight.shadow.camera;
  cam.left = -d;
  cam.right = d;
  cam.top = d;
  cam.bottom = -d;
  cam.far = isFp ? 48 : 28;
  cam.updateProjectionMatrix();
}

export function captureRendererPng(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
): string | null {
  renderer.render(scene, camera);
  try {
    return renderer.domElement.toDataURL('image/png');
  } catch {
    return null;
  }
}

import type { BeachCrabHandle } from '../../threeJSAssets/characters/crab/crabMeshBuilder';
import type { BeachEnvironmentHandle } from '../../threeJSAssets/environment/beachEnvironment';
import type { SandBoardMeshesHandle } from '../../threeJSAssets/environment/sandBoardMeshes';
import type { SandMenuStageHandle } from '../../threeJSAssets/environment/sandMenuStage';
import type { HoverIndicator } from './hoverIndicator';
import { ScenePointerEvents } from './scenePointerEvents';
import type { SouvenirSceneController } from './souvenirSceneController';

export function buildBeachPointerEvents(deps: {
  domElement: HTMLElement;
  camera: THREE.Camera;
  orbit: BoardOrbitController;
  souvenirCtrl: SouvenirSceneController;
  boardMeshes: SandBoardMeshesHandle;
  boardTexture: DynamicSandBoardTexture;
  dog: DogCharacter;
  taboon: TaboonPlayerController;
  crab: BeachCrabHandle;
  environment: BeachEnvironmentHandle;
  hoverIndicator: HoverIndicator;
  menuStage: SandMenuStageHandle;
  callbacks: BeachScene3DCallbacks;
  getState: () => {
    mode: 'menu' | 'board' | 'fp';
    paused: boolean;
    canPlayerClickBoard: boolean;
    boardState: BoardState;
  };
}): ScenePointerEvents {
  return new ScenePointerEvents(
    deps.domElement,
    deps.camera,
    deps.orbit,
    {
      getSouvenirHitMesh: () => deps.souvenirCtrl.getActiveHitMesh(),
      boardPlane: deps.boardMeshes.boardPlane,
      cellHitboxes: deps.boardMeshes.cellHitboxes,
      busterHitMesh: deps.dog.hitMesh,
      taboonHitMeshes: deps.taboon.hitMeshes,
      crabHitMesh: deps.crab.hitMesh,
      beachBallHitMesh: deps.environment.beachBall.hitMesh,
      boardTexture: deps.boardTexture,
    },
    {
      isBoardInteractive: () => {
        const s = deps.getState();
        return s.mode === 'board' && !s.paused;
      },
      isMenuMode: () => deps.getState().mode === 'menu',
      onHoverCell: (cell, worldPoint) => {
        const s = deps.getState();
        const valid = cell !== null && s.canPlayerClickBoard && s.boardState[cell] === null;
        deps.hoverIndicator.setCell(valid ? cell : null);
        deps.taboon.setHoverCell(valid ? cell : null);
        deps.dog.setHoverTarget(worldPoint);
      },
      onMenuPointerMove: (nx, ny) => deps.menuStage.setPointerParallax(nx, ny),
      onClickSouvenir: () => deps.callbacks.onSouvenirClick(),
      onClickCell: (idx) => deps.callbacks.onCellClick(idx),
      onClickBuster: () => {
        deps.dog.triggerPetReaction();
        deps.callbacks.onPetCompanion('dog');
      },
      onClickTaboonPaw: () => {
        deps.taboon.triggerPetReaction();
        deps.callbacks.onPetCompanion('cat');
      },
      onClickCrab: () => {
        deps.crab.triggerSnapHop();
        soundEffects.playCrabSnap(deps.crab.group.position);
        deps.callbacks.onCrabClick();
      },
      onClickBeachBall: () => {
        deps.environment.beachBall.kick();
        soundEffects.playBeachBallBounce(deps.environment.beachBall.group.position);
        deps.callbacks.onBeachBallClick();
      },
    },
  );
}

const _projVec = new THREE.Vector3();

/**
 * Projects all 9 board cell world centers into cached viewport pixel coordinates
 * without performing any DOM layout reads inside requestAnimationFrame.
 */
export function projectBoardCellsToViewport(
  camera: THREE.Camera,
  cachedWidth: number,
  cachedHeight: number,
  out: ProjectedCellCoord[],
): void {
  const halfW = cachedWidth * 0.5;
  const halfH = cachedHeight * 0.5;
  for (let i = 0; i < 9; i++) {
    getBoardCellWorldPosition(i, _projVec);
    _projVec.project(camera);
    out[i].x = (_projVec.x + 1) * halfW;
    out[i].y = (-_projVec.y + 1) * halfH;
    out[i].visible = _projVec.z >= -1 && _projVec.z <= 1;
  }
}

/**
 * Smoothly blends camera position, lookAt target, and vertical FOV without allocations.
 */
export function dampPerspectiveCamera(
  camera: THREE.PerspectiveCamera,
  curLookAt: THREE.Vector3,
  targetPos: THREE.Vector3,
  targetLookAt: THREE.Vector3,
  targetFov: number,
  dt: number,
  speed = 7.5,
): void {
  const alpha = 1 - Math.exp(-speed * dt);
  camera.position.lerp(targetPos, alpha);
  curLookAt.lerp(targetLookAt, alpha);
  if (Math.abs(camera.fov - targetFov) > 0.02) {
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, alpha);
    camera.updateProjectionMatrix();
  }
  camera.lookAt(curLookAt);
}

export interface BoardAnimationDeps {
  taboon: TaboonPlayerController;
  dog: DogCharacter;
  boardTexture: DynamicSandBoardTexture;
  effects: SandEffectsController;
  orbit: BoardOrbitController;
  isDisposed: () => boolean;
}

export function runMoveAnimation(
  deps: BoardAnimationDeps,
  player: Player,
  index: number,
  onComplete: () => void,
): void {
  const pos = getBoardCellWorldPosition(index);
  if (player === 'cat') {
    let scrapedHalf = false;
    soundEffects.playPawSandScrape('cat', pos);
    deps.taboon.playScratchX(
      index,
      (p) => {
        deps.boardTexture.drawCatMark(index, p);
        if (p > 0.5 && !scrapedHalf) {
          scrapedHalf = true;
          deps.effects.spawnSandBurst(pos, 8, false);
          soundEffects.playPawSandScrape('cat', pos);
        }
      },
      () => {
        deps.boardTexture.drawCatMark(index, 1);
        deps.effects.spawnSandBurst(pos, 10, false);
        deps.orbit.addShakeImpulse(0.012);
        onComplete();
      },
    );
    return;
  }

  deps.dog.playStampO(
    index,
    () => {
      deps.boardTexture.drawDogMark(index);
      deps.effects.spawnSandBurst(pos, 12, false);
      deps.orbit.addShakeImpulse(0.016);
      soundEffects.playPawSandScrape('dog', pos);
    },
    onComplete,
  );
}

export function runWinLineAndTideWash(
  deps: BoardAnimationDeps,
  winner: Player | null,
  winningLine: readonly [number, number, number] | null,
  delayMs: number,
  onTideComplete: () => void,
): void {
  const startWash = () => {
    if (deps.isDisposed()) return;
    soundEffects.playTideWave();
    deps.effects.startTideWash(() => {
      deps.boardTexture.resetBoard(true);
      onTideComplete();
    });
  };

  if (winner && winningLine) {
    soundEffects.playSparkleChime();
    const onLineDone = () => {
      const midPos = getBoardCellWorldPosition(winningLine[1]);
      deps.effects.spawnSandBurst(midPos, 20, true);
      window.setTimeout(startWash, delayMs);
    };
    if (winner === 'cat') {
      deps.taboon.playWinLine(
        winningLine,
        (p) => deps.boardTexture.drawWinningLine(winningLine, p),
        onLineDone,
      );
    } else {
      deps.dog.playWinLine(
        winningLine,
        (p) => deps.boardTexture.drawWinningLine(winningLine, p),
        onLineDone,
      );
    }
    return;
  }

  window.setTimeout(startWash, delayMs);
}
