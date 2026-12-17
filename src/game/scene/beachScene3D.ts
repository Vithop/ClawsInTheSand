import * as THREE from 'three';
import { soundEffects } from '../../audio/soundEffects';
import { clampDeltaTime } from '../interactionGuards';
import type { RpgSandboxState } from '../rpg/rpgSandboxStore';
import type { ResolvedSouvenir, SouvenirCollection } from '../souvenirs';
import type { BoardState, Player } from '../ticTacToe';
import type { WorldProgress } from '../worldProgress';
import {
  createRoamingBeachCrab,
  type BeachCrabHandle,
} from '../../threeJSAssets/characters/crab/crabMeshBuilder';
import { DogCharacter } from '../../threeJSAssets/characters/dog/dogCharacter';
import {
  createSoaringSeagullFlock,
  type SeagullFlockHandle,
} from '../../threeJSAssets/characters/seagull/seagullMeshBuilder';
import { TaboonPlayerController } from '../../threeJSAssets/characters/taboon/taboonPlayerController';
import type { TimeOfDay } from '../../threeJSAssets/environment/atmospherePresets';
import {
  createBeachEnvironment,
  type BeachEnvironmentHandle,
} from '../../threeJSAssets/environment/beachEnvironment';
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
import { DynamicSandBoardTexture } from '../../threeJSAssets/textures/beachTextures';
import { BoardOrbitController } from './boardOrbitController';
import type { FpComfortSettings } from './firstPersonCatController';
import { HoverIndicator } from './hoverIndicator';
import { IslandRuntimeController, type IslandLiveHudSnapshot } from './islandRuntimeController';
import { SandEffectsController } from './sandEffectsController';
import { bootstrapThreeScene, type SceneBootstrapResult } from './sceneBootstrap';
import {
  buildBeachPointerEvents,
  captureRendererPng,
  dampPerspectiveCamera,
  isIslandHudChanged,
  projectBoardCellsToViewport,
  runMoveAnimation,
  runWinLineAndTideWash,
  updateSunShadowFrustum,
  type BeachScene3DCallbacks,
  type BoardMetaSyncOptions,
  type ProjectedCellCoord,
  type SceneCosmeticsOptions,
} from './sceneLoopHelpers';
import type { ScenePointerEvents } from './scenePointerEvents';
import { SceneTelemetryTracker } from './sceneTelemetry';
import { SouvenirSceneController } from './souvenirSceneController';

export type { BeachScene3DCallbacks, ProjectedCellCoord };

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
  private readonly island: IslandRuntimeController;
  private readonly pointerEvents: ScenePointerEvents;
  private readonly resizeObserver: ResizeObserver | null = null;

  private mode: 'menu' | 'board' | 'fp' = 'menu';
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
  private lastHudSnapshot: IslandLiveHudSnapshot | null = null;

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
    this.boardTexture = new DynamicSandBoardTexture();
    this.boardMeshes = createSandBoardMeshes(
      this.boardTexture.texture,
      this.environment.sandBumpTexture,
      this.environment.foamNoiseTexture,
    );
    this.menuStage = createSandMenuStage3D();
    this.taboon = new TaboonPlayerController();
    this.dog = new DogCharacter();
    this.crab = createRoamingBeachCrab([1.85, 0.02, -1.55]);
    this.gulls = createSoaringSeagullFlock();
    this.orbit = new BoardOrbitController();
    this.hoverIndicator = new HoverIndicator();
    this.effects = new SandEffectsController(this.boardMeshes, this.boardTexture);
    this.souvenirCtrl = new SouvenirSceneController();
    this.island = new IslandRuntimeController({
      camera: this.boot.camera,
      domElement: this.boot.renderer.domElement,
      environment: this.environment,
      dog: this.dog,
      crab: this.crab,
      callbacks: {
        ...callbacks,
        onSandBurst: (pos, count, sparkle) => this.effects.spawnSandBurst(pos, count, sparkle),
      },
    });
    this.boot.scene.add(
      this.environment.group,
      this.boardMeshes.group,
      this.menuStage.group,
      this.taboon.group,
      this.dog.root,
      this.crab.group,
      this.gulls.group,
      this.hoverIndicator.mesh,
      this.souvenirCtrl.group,
      this.island.group,
    );

    this.pointerEvents = buildBeachPointerEvents({
      domElement: this.boot.renderer.domElement,
      camera: this.boot.camera,
      orbit: this.orbit,
      souvenirCtrl: this.souvenirCtrl,
      boardMeshes: this.boardMeshes,
      boardTexture: this.boardTexture,
      dog: this.dog,
      taboon: this.taboon,
      crab: this.crab,
      environment: this.environment,
      hoverIndicator: this.hoverIndicator,
      menuStage: this.menuStage,
      callbacks: this.callbacks,
      getState: () => ({
        mode: this.mode,
        paused: this.paused,
        canPlayerClickBoard: this.canPlayerClickBoard,
        boardState: this.boardState,
      }),
    });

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
    this.island.minigames.syncCameraAspect(w / h);
  };

  setMode(mode: 'menu' | 'board' | 'fp', immediate = false): void {
    const prevMode = this.mode;
    this.mode = mode;
    this.telemetry.setCameraMode(mode);

    const isMenu = mode === 'menu';
    const isFp = mode === 'fp';
    this.menuStage.setVisible(isMenu);
    this.taboon.setVisible(mode === 'board');
    this.hoverIndicator.setCell(null);
    updateSunShadowFrustum(this.boot.sunLight, this.boot.isSoftwareGl, isFp);

    if (isFp) {
      this.island.enterFpMode(prevMode !== 'fp');
      return;
    }

    if (prevMode === 'fp' && mode === 'board' && !immediate) {
      const aspect = this.cachedWidth / Math.max(1, this.cachedHeight);
      const res = this.orbit.update(0.016, aspect, this.camTargetPos, this.camTargetLookAt);
      this.island.exitFpToBoard(this.camTargetPos, this.camTargetLookAt, res.fov, () => {
        this.camCurLookAt.copy(this.camTargetLookAt);
      });
      this.telemetry.setPlayerPos(null, null);
      return;
    }

    this.island.forceDeactivateFp();
    this.telemetry.setPlayerPos(null, null);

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
    this.island.setPaused(paused);
    soundEffects.setPaused(paused);
  }

  setPhotoMode = (active: boolean): void => this.island.setPhotoModeActive(active);
  setLowTidePoolOpen = (open: boolean): void => this.island.setLowTidePoolOpen(open);
  setFpComfortSettings = (settings: FpComfortSettings): void =>
    this.island.setComfortSettings(settings);
  setReducedMotion = (reduced: boolean): void => this.orbit.setReducedMotion(reduced);

  syncIslandProgress(p: WorldProgress, rpg: RpgSandboxState, s: SouvenirCollection): void {
    this.island.syncProgress(p, rpg, s, this.environment.getTimeOfDay());
  }

  triggerMenuHoverTap(): void {
    if (this.mode === 'menu') this.menuStage.triggerHoverPawTap();
  }

  setTimeOfDay(tod: TimeOfDay, immediate = false): void {
    this.environment.setTimeOfDay(tod, immediate);
    soundEffects.setMusicMood(tod);
  }

  setCosmetics(opts: SceneCosmeticsOptions): void {
    this.boardTexture.setBiome(opts.boardBiome);
    this.boardTexture.setMarkStyle(opts.sandMarkStyle);
    this.environment.setBoardBorderStyle(opts.boardBorder);
    this.dog.setBandanaStyle(opts.busterBandana);
    this.taboon.setWearable(opts.taboonWearable);
  }

  syncBoardMeta(opts: BoardMetaSyncOptions): void {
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

  getIslandRuntime = (): IslandRuntimeController => this.island;
  getDogRig = (): DogCharacter => this.dog;
  captureCanvasPng = (): string | null =>
    captureRendererPng(this.boot.renderer, this.boot.scene, this.boot.camera);

  // FP Action & Mobile Gamepad Bridge Methods
  triggerFpInteract = (): boolean => this.island.triggerInteract();
  dropFpProp = (): boolean => this.island.fp.dropCarriedProp();
  toggleFpSketchMode = (): boolean => this.island.fp.toggleSketchMode();
  toggleFpCompass = (): boolean => this.island.fp.toggleCompass();
  wishOnShootingStar = (): boolean => this.island.wishOnShootingStar();
  setFpVirtualMove = (x: number, y: number, s: boolean): void =>
    this.island.fp.input.setVirtualMove(x, y, s);
  triggerFpPrimaryAction = (): void => this.island.fp.input.triggerPrimaryAction();
  setFpVirtualJump = (held: boolean): void => this.island.fp.input.setVirtualJump(held);
  toggleFpCrouch = (): void => this.island.fp.input.toggleCrouch();
  setFpVirtualCatSense = (held: boolean): void => this.island.fp.input.setVirtualCatSense(held);

  capturePhotoModeShot(): { matchedQuests: string[]; canvasDataUrl: string | null } {
    return {
      matchedQuests: this.island.evaluatePhotoQuests(this.environment.getTimeOfDay()),
      canvasDataUrl: captureRendererPng(this.boot.renderer, this.boot.scene, this.boot.camera),
    };
  }

  resetBoardForNewRound(): void {
    this.effects.cancelTideWash();
    this.souvenirCtrl.clear();
    this.taboon.reset();
    if (this.mode !== 'fp') this.dog.resetToBoardSeat();
    this.boardTexture.resetBoard(true);
    this.boardMeshes.setHintCell(null);
    this.boardMeshes.setPeekCell(null);
    this.boardMeshes.setCrabHazardCell(null);
    soundEffects.playDrawBoard();
  }

  evictTideCell(index: number): void {
    this.boardTexture.eraseCell(index);
    this.effects.spawnSandBurst(getBoardCellWorldPosition(index), 10, false);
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

  animateMove = (player: Player, index: number, onComplete: () => void): void =>
    runMoveAnimation(this.getAnimDeps(), player, index, onComplete);

  playWinLineAndTideWash(
    winner: Player | null,
    winningLine: readonly [number, number, number] | null,
    delayMs: number,
    onTideComplete: () => void,
  ): void {
    runWinLineAndTideWash(this.getAnimDeps(), winner, winningLine, delayMs, () => {
      this.island.fp.decals.clearAllForTide();
      onTideComplete();
    });
  }

  spawnSouvenir = (souvenir: ResolvedSouvenir): void =>
    this.souvenirCtrl.spawn(souvenir, this.effects);

  consumeSouvenir = (onCollected: () => void): void =>
    this.souvenirCtrl.consume(this.taboon, this.dog, this.effects, onCollected);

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
    if (!this.island.fp.isActive() && !this.island.fp.isMorphing()) {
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
    }

    const hudSnap = this.island.update(dt, this.elapsedTime, this.environment.getTimeOfDay());
    if (this.island.fp.isActive()) {
      const p = this.island.fp.getPlayerPosition();
      this.telemetry.setPlayerPos(p.x, p.z);
    }
    if (this.callbacks.onIslandHudUpdate && isIslandHudChanged(this.lastHudSnapshot, hudSnap)) {
      this.lastHudSnapshot = hudSnap;
      this.callbacks.onIslandHudUpdate(hudSnap);
    }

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
    if (!hudSnap.fp.crabRaceActive) this.crab.update(dt, this.elapsedTime);

    if (this.mode === 'menu') {
      this.menuStage.update(dt, this.elapsedTime);
    } else if (this.mode === 'board') {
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
    } else {
      this.dog.update(dt, this.elapsedTime);
    }

    this.boot.renderer.render(this.boot.scene, this.boot.camera);
  };

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopLoop();

    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();
    this.pointerEvents.dispose();
    this.island.dispose();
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
