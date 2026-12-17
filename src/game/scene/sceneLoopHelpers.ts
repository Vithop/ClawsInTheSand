import * as THREE from 'three';
import { soundEffects } from '../../audio/soundEffects';
import type { Player } from '../ticTacToe';
import type { DogCharacter } from '../../threeJSAssets/characters/dog/dogCharacter';
import type { TaboonPlayerController } from '../../threeJSAssets/characters/taboon/taboonPlayerController';
import { getBoardCellWorldPosition } from '../../threeJSAssets/environment/sandBoardMeshes';
import type { DynamicSandBoardTexture } from '../../threeJSAssets/textures/beachTextures';
import type { BoardOrbitController } from './boardOrbitController';
import type { SandEffectsController } from './sandEffectsController';

export interface ProjectedCellCoord {
  x: number;
  y: number;
  visible: boolean;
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
