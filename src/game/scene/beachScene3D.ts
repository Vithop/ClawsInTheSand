import * as THREE from 'three';
import { soundEffects } from '../../audio/soundEffects';
import { clampDeltaTime } from '../interactionGuards';
import type { ResolvedSouvenir } from '../souvenirs';
import type { BoardState, Player } from '../ticTacToe';
import {
  createRoamingBeachCrab,
  type BeachCrabHandle,
} from '../../threeJSAssets/characters/crab/crabMeshBuilder';
import { DogCharacter } from '../../threeJSAssets/characters/dog/dogCharacter';
import type { BusterBandanaStyle } from '../../threeJSAssets/characters/dog/dogMeshBuilder';
import {
  createSoaringSeagullFlock,
  type SeagullFlockHandle,
} from '../../threeJSAssets/characters/seagull/seagullMeshBuilder';
import type { TaboonWearable } from '../../threeJSAssets/characters/taboon/taboonMeshBuilder';
import { TaboonPlayerController } from '../../threeJSAssets/characters/taboon/taboonPlayerController';
import type { TimeOfDay } from '../../threeJSAssets/environment/atmospherePresets';
import {
  createBeachEnvironment,
  type BeachEnvironmentHandle,
} from '../../threeJSAssets/environment/beachEnvironment';
import type { BoardBorderStyle } from '../../threeJSAssets/environment/beachProps';
import {
  createSandBoardMeshes,
  getBoardCellWorldPosition,
  type SandBoardMeshesHandle,
} from '../../threeJSAssets/environment/sandBoardMeshes';
import {
  createSandMenuStage3D,
  type SandMenuStageHandle,
} from '../../threeJSAssets/environment/sandMenuStage';
import { disposeThreeScene } from '../../threeJSAssets/shared/resourceDisposer';
import {
  DynamicSandBoardTexture,
  type BoardBiomeId,
  type SandMarkStyle,
} from '../../threeJSAssets/textures/beachTextures';
import { BoardOrbitController } from './boardOrbitController';
import { HoverIndicator } from './hoverIndicator';
import { SandEffectsController } from './sandEffectsController';
import { bootstrapThreeScene, type SceneBootstrapResult } from './sceneBootstrap';
import {
  dampPerspectiveCamera,
  projectBoardCellsToViewport,
  runMoveAnimation,
  runWinLineAndTideWash,
  type ProjectedCellCoord,
} from './sceneLoopHelpers';
import { ScenePointerEvents } from './scenePointerEvents';
import { SceneTelemetryTracker } from './sceneTelemetry';
import { SouvenirSceneController } from './souvenirSceneController';

export type { ProjectedCellCoord };

export interface BeachScene3DCallbacks {
  onCellClick(index: number): void;
  onSouvenirClick(): void;
  onPetCompanion(who: 'cat' | 'dog'): void;
  onCrabClick(): void;
  onBeachBallClick(): void;
  onContextLost(): void;
  onContextRestored(): void;
  onProjectedCells?: (coords: readonly ProjectedCellCoord[]) => void;
}

export class BeachScene3D {
  private readonly container: HTMLElement;
  private readonly callbacks: BeachScene3DCallbacks;
  private readonly boot: SceneBootstrapResult;
  private readonly telemetry: SceneTelemetryTracker;
  private readonly environment: BeachEnvironmentHandle;
  private readonly boardTexture: DynamicSandBoardTexture;
  private readonly boardMeshes: SandBoardMeshesHandle;
  private readonly menuStage: SandMenuStageHandle;
  private readonly taboon: TaboonPlayerController;
  private readonly dog: DogCharacter;
  private readonly crab: BeachCrabHandle;
  private readonly gulls: SeagullFlockHandle;
  private readonly orbit: BoardOrbitController;
  private readonly hoverIndicator: HoverIndicator;
  private readonly effects: SandEffectsController;
  private readonly souvenirCtrl: SouvenirSceneController;
  private readonly pointerEvents: ScenePointerEvents;
  private readonly resizeObserver: ResizeObserver | null = null;

  private mode: 'menu' | 'board' = 'menu';
  private boardState: BoardState = Array(9).fill(null);
  private canPlayerClickBoard = false;
  private hintCell: number | null = null;
  private winStreakActive = false;
  private paused = false;
  private contextLost = false;
  private disposed = false;

  private rafId: number | null = null;
  private lastFrameTimeMs = 0;
  private elapsedTime = 0;
  private cachedWidth = 800;
  private cachedHeight = 600;

  private readonly camTargetPos = new THREE.Vector3();
  private readonly camTargetLookAt = new THREE.Vector3();
  private readonly camCurLookAt = new THREE.Vector3(6.2, 0.0, -1.08);
  private readonly camForward = new THREE.Vector3();
  private readonly projectedCells: ProjectedCellCoord[] = Array.from({ length: 9 }, () => ({
    x: 0,
    y: 0,
    visible: false,
  }));

  constructor(container: HTMLElement, callbacks: BeachScene3DCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.boot = bootstrapThreeScene(container, {
      onContextLost: () => {
        this.contextLost = true;
        this.stopLoop();
        callbacks.onContextLost();
      },
      onContextRestored: () => {
        this.contextLost = false;
        callbacks.onContextRestored();
        this.startLoop();
      },
    });

    this.cachedWidth = Math.max(1, container.clientWidth || window.innerWidth || 800);
    this.cachedHeight = Math.max(1, container.clientHeight || window.innerHeight || 600);

    this.telemetry = new SceneTelemetryTracker(this.boot.renderer, this.boot.isSoftwareGl);
    this.environment = createBeachEnvironment(
      this.boot.scene,
      { hemiLight: this.boot.hemiLight, sunLight: this.boot.sunLight },
      this.boot.isSoftwareGl,
    );
    this.boot.scene.add(this.environment.group);

    this.boardTexture = new DynamicSandBoardTexture();
    this.boardMeshes = createSandBoardMeshes(
      this.boardTexture.texture,
      this.environment.sandBumpTexture,
      this.environment.foamNoiseTexture,
    );
    this.boot.scene.add(this.boardMeshes.group);

    this.menuStage = createSandMenuStage3D();
    this.boot.scene.add(this.menuStage.group);

    this.taboon = new TaboonPlayerController();
    this.boot.scene.add(this.taboon.group);

    this.dog = new DogCharacter();
    this.boot.scene.add(this.dog.root);

    this.crab = createRoamingBeachCrab([1.85, 0.02, -1.55]);
    this.boot.scene.add(this.crab.group);

    this.gulls = createSoaringSeagullFlock();
    this.boot.scene.add(this.gulls.group);

    this.orbit = new BoardOrbitController();
    this.hoverIndicator = new HoverIndicator();
    this.boot.scene.add(this.hoverIndicator.mesh);

    this.effects = new SandEffectsController(this.boardMeshes, this.boardTexture);
    this.souvenirCtrl = new SouvenirSceneController();
    this.boot.scene.add(this.souvenirCtrl.group);

    this.pointerEvents = new ScenePointerEvents(
      this.boot.renderer.domElement,
      this.boot.camera,
      this.orbit,
      {
        getSouvenirHitMesh: () => this.souvenirCtrl.getActiveHitMesh(),
        boardPlane: this.boardMeshes.boardPlane,
        cellHitboxes: this.boardMeshes.cellHitboxes,
        busterHitMesh: this.dog.hitMesh,
        taboonHitMeshes: this.taboon.hitMeshes,
        crabHitMesh: this.crab.hitMesh,
        beachBallHitMesh: this.environment.beachBall.hitMesh,
        boardTexture: this.boardTexture,
      },
      {
        isBoardInteractive: () => this.mode === 'board' && !this.paused,
        isMenuMode: () => this.mode === 'menu',
        onHoverCell: (cell, worldPoint) => {
          const validEmpty =
            cell !== null && this.canPlayerClickBoard && this.boardState[cell] === null;
          this.hoverIndicator.setCell(validEmpty ? cell : null);
          this.taboon.setHoverCell(validEmpty ? cell : null);
          this.dog.setHoverTarget(worldPoint);
        },
        onMenuPointerMove: (nx, ny) => this.menuStage.setPointerParallax(nx, ny),
        onClickSouvenir: () => this.callbacks.onSouvenirClick(),
        onClickCell: (idx) => this.callbacks.onCellClick(idx),
        onClickBuster: () => {
          this.dog.triggerPetReaction();
          this.callbacks.onPetCompanion('dog');
        },
        onClickTaboonPaw: () => {
          this.taboon.triggerPetReaction();
          this.callbacks.onPetCompanion('cat');
        },
        onClickCrab: () => {
          this.crab.triggerSnapHop();
          soundEffects.playCrabSnap(this.crab.group.position);
          this.callbacks.onCrabClick();
        },
        onClickBeachBall: () => {
          this.environment.beachBall.kick();
          soundEffects.playBeachBallBounce(this.environment.beachBall.group.position);
          this.callbacks.onBeachBallClick();
        },
      },
    );

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(container);
    }
    window.addEventListener('resize', this.handleResize);

    this.setMode('menu', true);
    this.startLoop();
  }

  private readonly handleResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth || 800);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight || 600);
    this.cachedWidth = w;
    this.cachedHeight = h;
    this.boot.camera.aspect = w / h;
    this.boot.camera.updateProjectionMatrix();
    this.boot.renderer.setSize(w, h, false);
    this.pointerEvents.updateCachedRect();
  };

  setMode(mode: 'menu' | 'board', immediate = false): void {
    this.mode = mode;
    this.telemetry.setCameraMode(mode);
    const isMenu = mode === 'menu';
    this.menuStage.setVisible(isMenu);
    this.taboon.setVisible(!isMenu);
    this.hoverIndicator.setCell(null);
    this.environment.setBoardModeCulling(true);

    if (immediate) {
      const aspect = this.cachedWidth / Math.max(1, this.cachedHeight);
      const res = isMenu
        ? this.menuStage.getCameraTarget(aspect, this.camTargetPos, this.camTargetLookAt)
        : this.orbit.update(0.016, aspect, this.camTargetPos, this.camTargetLookAt);
      this.boot.camera.position.copy(this.camTargetPos);
      this.camCurLookAt.copy(this.camTargetLookAt);
      this.boot.camera.fov = res.fov;
      this.boot.camera.lookAt(this.camCurLookAt);
      this.boot.camera.updateProjectionMatrix();
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    soundEffects.setPaused(paused);
  }

  triggerMenuHoverTap(): void {
    if (this.mode === 'menu') {
      this.menuStage.triggerHoverPawTap();
    }
  }

  setTimeOfDay(tod: TimeOfDay, immediate = false): void {
    this.environment.setTimeOfDay(tod, immediate);
    soundEffects.setMusicMood(tod);
  }

  setReducedMotion(reduced: boolean): void {
    this.orbit.setReducedMotion(reduced);
  }

  setCosmetics(opts: {
    boardBiome: BoardBiomeId;
    boardBorder: BoardBorderStyle;
    sandMarkStyle: SandMarkStyle;
    busterBandana: BusterBandanaStyle;
    taboonWearable: TaboonWearable;
  }): void {
    this.boardTexture.setBiome(opts.boardBiome);
    this.boardTexture.setMarkStyle(opts.sandMarkStyle);
    this.environment.setBoardBorderStyle(opts.boardBorder);
    this.dog.setBandanaStyle(opts.busterBandana);
    this.taboon.setWearable(opts.taboonWearable);
  }

  syncBoardMeta(opts: {
    board: BoardState;
    canPlayerClick: boolean;
    hasThreat: boolean;
    hintCell: number | null;
    peekCell: number | null;
    crabHazardCell: number | null;
    catWins: number;
    dogWins: number;
    winStreak: number;
  }): void {
    this.boardState = opts.board;
    this.canPlayerClickBoard = opts.canPlayerClick;
    this.hintCell = opts.hintCell;
    this.winStreakActive = opts.winStreak >= 3;
    this.dog.setThreatState(opts.hasThreat);
    soundEffects.setBoardThreatMusic(opts.hasThreat);
    this.boardMeshes.setPeekCell(opts.peekCell);
    this.boardMeshes.setCrabHazardCell(opts.crabHazardCell);
    this.boardTexture.setScoreTallies(opts.catWins, opts.dogWins);
    if (!opts.canPlayerClick) {
      this.hoverIndicator.setCell(null);
      this.taboon.setHoverCell(null);
    }
  }

  resetBoardForNewRound(): void {
    this.effects.cancelTideWash();
    this.souvenirCtrl.clear();
    this.taboon.reset();
    this.dog.resetToBoardSeat();
    this.boardTexture.resetBoard(true);
    this.boardMeshes.setHintCell(null);
    this.boardMeshes.setPeekCell(null);
    this.boardMeshes.setCrabHazardCell(null);
    soundEffects.playDrawBoard();
  }

  evictTideCell(index: number): void {
    this.boardTexture.eraseCell(index);
    const pos = getBoardCellWorldPosition(index);
    this.effects.spawnSandBurst(pos, 10, false);
  }

  private getAnimDeps() {
    return {
      taboon: this.taboon,
      dog: this.dog,
      boardTexture: this.boardTexture,
      effects: this.effects,
      orbit: this.orbit,
      isDisposed: () => this.disposed,
    };
  }

  animateMove(player: Player, index: number, onComplete: () => void): void {
    runMoveAnimation(this.getAnimDeps(), player, index, onComplete);
  }

  playWinLineAndTideWash(
    winner: Player | null,
    winningLine: readonly [number, number, number] | null,
    delayMs: number,
    onTideComplete: () => void,
  ): void {
    runWinLineAndTideWash(this.getAnimDeps(), winner, winningLine, delayMs, onTideComplete);
  }

  spawnSouvenir(souvenir: ResolvedSouvenir): void {
    this.souvenirCtrl.spawn(souvenir, this.effects);
  }

  consumeSouvenir(onCollected: () => void): void {
    this.souvenirCtrl.consume(this.taboon, this.dog, this.effects, onCollected);
  }

  triggerBuddyCelebration(): void {
    this.taboon.triggerPetReaction();
    this.dog.triggerPetReaction();
    this.effects.spawnSandBurst(new THREE.Vector3(0, 0.25, -0.65), 18, true);
  }

  private startLoop(): void {
    if (this.rafId !== null || this.disposed || this.contextLost) return;
    this.lastFrameTimeMs = performance.now();
    this.rafId = window.requestAnimationFrame(this.tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private readonly tick = (nowMs: number): void => {
    if (this.disposed || this.contextLost) return;
    this.rafId = window.requestAnimationFrame(this.tick);

    const rawFrameMs = nowMs - this.lastFrameTimeMs;
    this.lastFrameTimeMs = nowMs;
    this.telemetry.recordFrame(rawFrameMs);

    const dt = clampDeltaTime(rawFrameMs / 1000, 0.05);
    this.elapsedTime += dt;

    const aspect = this.cachedWidth / Math.max(1, this.cachedHeight);
    const camRes =
      this.mode === 'menu'
        ? this.menuStage.getCameraTarget(aspect, this.camTargetPos, this.camTargetLookAt)
        : this.orbit.update(dt, aspect, this.camTargetPos, this.camTargetLookAt);

    dampPerspectiveCamera(
      this.boot.camera,
      this.camCurLookAt,
      this.camTargetPos,
      this.camTargetLookAt,
      camRes.fov,
      dt,
    );

    // Sync 3D spatial audio listener (#91) & wave crest audio modulation (#84)
    this.boot.camera.getWorldDirection(this.camForward);
    soundEffects.syncSpatialListener(
      this.boot.camera.position,
      this.camForward,
      this.boot.camera.up,
    );
    soundEffects.syncSurfWithWave(0.5 + 0.5 * Math.sin(this.elapsedTime * 1.15));

    this.effects.update(dt);
    this.environment.update(dt, this.elapsedTime, this.effects.currentTideSurge);
    this.gulls.update(this.elapsedTime);
    this.crab.update(dt, this.elapsedTime);

    if (this.mode === 'menu') {
      this.menuStage.update(dt, this.elapsedTime);
    } else {
      this.taboon.update(dt, this.elapsedTime);
      this.dog.update(dt, this.elapsedTime);
      this.hoverIndicator.update(this.elapsedTime);
      this.souvenirCtrl.update(dt, this.elapsedTime, this.boot.camera);
      this.boardMeshes.setHintCell(this.hintCell, this.elapsedTime);
      this.boardMeshes.setWinStreakAura(this.winStreakActive, this.elapsedTime);
      if (this.callbacks.onProjectedCells) {
        projectBoardCellsToViewport(
          this.boot.camera,
          this.cachedWidth,
          this.cachedHeight,
          this.projectedCells,
        );
        this.callbacks.onProjectedCells(this.projectedCells);
      }
    }

    this.boot.renderer.render(this.boot.scene, this.boot.camera);
  };

  /**
   * Unconditional, idempotent teardown guaranteeing 0 WebGL geometry/texture leaks.
   */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopLoop();

    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();
    this.pointerEvents.dispose();
    this.boot.detachContextListeners();
    this.souvenirCtrl.clear();
    this.boardTexture.dispose();
    this.telemetry.dispose();

    disposeThreeScene(this.boot.scene, this.boot.renderer, this.boot.envRenderTarget);

    if (this.boot.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.boot.renderer.domElement);
    }
  }
}
