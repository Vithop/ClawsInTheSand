import * as THREE from 'three';
import { DogCharacter } from '../../threeJSAssets/characters/dog/dogCharacter';
import { TaboonPlayerController } from '../../threeJSAssets/characters/taboon/taboonPlayerController';
import {
  createBeachEnvironment,
  type BeachEnvironmentController,
  type TimeOfDay,
} from '../../threeJSAssets/environment/beachEnvironment';
import { type IslandInteractable } from '../../threeJSAssets/environment/islandLandmarks';
import {
  SAND_BOARD_CELL_SIZE,
  buildSandBoardMeshes,
  type SandParticle3D,
} from '../../threeJSAssets/environment/sandBoardMeshes';
import { DynamicSandBoardTexture } from '../../threeJSAssets/textures/beachTextures';
import { type FpPostureState } from '../fpMovementPhysics';
import { type MinigameHudState } from '../minigames/minigameTypes';
import { type SouvenirType } from '../souvenirs';
import { type BoardState, type WinningLine } from '../ticTacToe';
import { type RealmId, type WorldProgressState } from '../worldProgress';
import { BoardOrbitController } from './boardOrbitController';
import { type FirstPersonCatController } from './firstPersonCatController';
import { createCellHoverIndicator, type CellHoverIndicator } from './hoverIndicator';
import { IslandRuntimeController } from './islandRuntimeController';
import { SandEffectsController, type TideWavePhase } from './sandEffectsController';
import {
  applySandBoardBumpTexture,
  buildBeachSceneDebugState,
  computeCellWorldPos,
  computeResponsiveBoardFov,
  createBeachFirstPersonCat,
  createBeachSceneCore,
  detectSoftwareGl,
  projectWorldPointToScreen,
  registerScenePointerHandlers,
  registerTelemetryHandle,
  stepBeachSceneFrame,
  transitionCameraMode,
  type BeachSceneDebugState,
  type CameraMode,
} from './sceneBootstrap';
import {
  captureSceneDataUrl,
  destroyBeachScene,
  performCharacterPetReaction,
  raycastMinigameClick,
  runWinningLineCelebration,
  startBeachRenderLoop,
} from './sceneLoopHelpers';
import {
  SceneTelemetryTracker,
  type ClawsTelemetryHandle,
  type SceneTelemetrySnapshot,
} from './sceneTelemetry';
import { SouvenirSceneController } from './souvenirSceneController';

export type { BeachSceneDebugState, CameraMode, SandParticle3D };

export class BeachScene3D {
  public container: HTMLElement;
  public renderer: THREE.WebGLRenderer;
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public env: BeachEnvironmentController;
  public catPaws: TaboonPlayerController;
  public dog: DogCharacter;
  public boardTexture: DynamicSandBoardTexture;
  public boardPlane: THREE.Mesh;
  public cellBoxes: THREE.Mesh[] = [];
  public raycaster = new THREE.Raycaster();
  public mouse = new THREE.Vector2();
  public hoveredCell: number | null = null;
  public isSoftwareGl: boolean;
  public readonly island: IslandRuntimeController;

  private readonly _projVec = new THREE.Vector3();
  private readonly fpPosTmp = new THREE.Vector3();
  private viewportWidth = 0;
  private viewportHeight = 0;

  private readonly orbit = new BoardOrbitController();
  private readonly souvenirs: SouvenirSceneController;
  private readonly sandEffects: SandEffectsController;
  private readonly hoverIndicator: CellHoverIndicator;
  private emptyCells: boolean[] = Array(9).fill(true);
  private _isInteractive = false;
  private lastPetTimeMs: Record<'cat' | 'dog', number> = { cat: 0, dog: 0 };
  private onCellSelectCallback?: (cellIndex: number) => void;
  private onSouvenirSelectCallback?: (type: SouvenirType) => void;
  private onCharacterPetCallback?: (who: 'cat' | 'dog') => void;
  private onFpPostureChangeCallback?: (posture: FpPostureState | null) => void;
  private cleanupEvents?: () => void;
  private cleanupOrbitControls?: () => void;
  private animFrameId: number | null = null;
  private isDestroyed = false;
  private totalElapsedTime = 0;
  private currentTimeOfDay: TimeOfDay = 'sunny';
  private cameraMode: CameraMode = 'board';
  private fpCat: FirstPersonCatController;
  private telemetry: SceneTelemetryTracker;
  private telemetryHandle?: ClawsTelemetryHandle;

  public get waveMesh(): THREE.Mesh {
    return this.sandEffects.waveMesh;
  }
  public get waveActive(): boolean {
    return this.sandEffects.waveActive;
  }
  public get waveY(): number {
    return this.sandEffects.waveY;
  }
  public get wavePhase(): TideWavePhase {
    return this.sandEffects.wavePhase;
  }
  public get souvenirGroup(): THREE.Group {
    return this.souvenirs.group;
  }
  public get currentSouvenirType(): SouvenirType | null {
    return this.souvenirs.currentType;
  }
  public get souvenirActive(): boolean {
    return this.souvenirs.active;
  }
  public get isInteractive(): boolean {
    return this._isInteractive;
  }
  public set isInteractive(val: boolean) {
    this._isInteractive = val;
    if (!val) {
      this.hoveredCell = null;
      this.catPaws?.setMouseTrackPoint(null, false);
      this.dog?.setCursorLookTarget(null);
    }
  }

  constructor(container: HTMLElement) {
    this.container = container;
    this.viewportWidth = container.clientWidth;
    this.viewportHeight = container.clientHeight;
    this.isSoftwareGl = detectSoftwareGl();

    const core = createBeachSceneCore(container, this.isSoftwareGl);
    this.scene = core.scene;
    this.camera = core.camera;
    this.renderer = core.renderer;
    this.resize(this.viewportWidth, this.viewportHeight);

    this.env = createBeachEnvironment(this.scene, this.isSoftwareGl);
    this.boardTexture = new DynamicSandBoardTexture();
    const { boardPlane, cellBoxes } = buildSandBoardMeshes(
      this.scene,
      this.boardTexture,
      this.isSoftwareGl
    );
    this.boardPlane = boardPlane;
    this.cellBoxes = cellBoxes;
    applySandBoardBumpTexture(this.boardPlane);
    this.scene.add(boardPlane);

    this.hoverIndicator = createCellHoverIndicator(this.scene, SAND_BOARD_CELL_SIZE);
    this.cleanupOrbitControls = this.orbit.bind(
      this.renderer.domElement,
      () => this.cameraMode === 'board'
    );

    this.catPaws = new TaboonPlayerController();
    this.scene.add(this.catPaws.group);
    this.dog = new DogCharacter();
    this.scene.add(this.dog.group);
    this.souvenirs = new SouvenirSceneController(this.scene);
    this.sandEffects = new SandEffectsController(this.scene);
    this.island = new IslandRuntimeController(
      this.scene,
      this.camera,
      this.env,
      this.isSoftwareGl,
      (pos, dir, count) => this.emitSandParticles(pos, dir, count)
    );
    this.boardTexture.drawGrid(1.0);

    this.fpCat = createBeachFirstPersonCat({
      scene: this.scene,
      camera: this.camera,
      domElement: this.renderer.domElement,
      dogGroup: this.dog.group,
      env: this.env,
      island: this.island,
      onScratchEmit: (pos, dir) => this.emitSandParticles(pos, dir, 6),
      onPostureChange: (posture) => this.onFpPostureChangeCallback?.(posture),
    });

    this.cleanupEvents = registerScenePointerHandlers({
      dom: this.renderer.domElement,
      camera: this.camera,
      raycaster: this.raycaster,
      mouse: this.mouse,
      boardPlane: this.boardPlane,
      cellBoxes: this.cellBoxes,
      boardTexture: this.boardTexture,
      catPaws: this.catPaws,
      dog: this.dog,
      env: this.env,
      souvenirGroup: this.souvenirs.group,
      isInteractiveBoard: () => this.isInteractive && this.cameraMode === 'board',
      getCameraMode: () => this.cameraMode,
      isEmptyCell: (cell) => Boolean(this.emptyCells[cell]),
      getActiveSouvenir: () =>
        this.souvenirs.active && !this.souvenirs.isEating ? this.souvenirs.currentType : null,
      onHoverCellChange: (cell) => {
        this.hoveredCell = cell;
      },
      onCellSelect: (cell) => this.onCellSelectCallback?.(cell),
      onSouvenirSelect: (type) => this.onSouvenirSelectCallback?.(type),
      onCharacterPet: (who) =>
        this.onCharacterPetCallback
          ? this.onCharacterPetCallback(who)
          : this.triggerCharacterPet(who),
      emitPropParticles: (pos) => this.emitSandParticles(pos, new THREE.Vector3(0, 1, 0), 6),
    });

    this.telemetry = new SceneTelemetryTracker(this.isSoftwareGl);
    this.telemetryHandle = registerTelemetryHandle(this.telemetry, () =>
      this.getTelemetrySnapshot()
    );
    this.startLoop();
  }

  public getTelemetrySnapshot(): SceneTelemetrySnapshot {
    return this.telemetry.getSnapshot();
  }
  public getCameraMode(): CameraMode {
    return this.cameraMode;
  }
  public captureCanvasDataUrl(): string | null {
    return captureSceneDataUrl(this.renderer, this.scene, this.camera, this.isDestroyed);
  }
  public getDebugState(): BeachSceneDebugState {
    return buildBeachSceneDebugState({
      isDestroyed: this.isDestroyed,
      isSoftwareGl: this.isSoftwareGl,
      cameraMode: this.cameraMode,
      timeOfDay: this.currentTimeOfDay,
      isInteractive: this._isInteractive,
      hoveredCell: this.hoveredCell,
      totalElapsedTime: this.totalElapsedTime,
      camera: this.camera,
      renderer: this.renderer,
      sandEffects: this.sandEffects,
      souvenirs: this.souvenirs,
    });
  }

  public setCameraMode(mode: CameraMode) {
    if (this.cameraMode === mode) return;
    const prevMode = this.cameraMode;
    this.cameraMode = mode;
    transitionCameraMode({
      prevMode,
      mode,
      aspect: this.viewportWidth / (this.viewportHeight || 1),
      camera: this.camera,
      orbit: this.orbit,
      fpCat: this.fpCat,
      catPaws: this.catPaws,
      dog: this.dog,
      island: this.island,
      onClearHover: () => {
        this.hoveredCell = null;
      },
      onResizeBoard: () => this.resize(this.container.clientWidth, this.container.clientHeight),
    });
  }

  public setTimeOfDay(mode: TimeOfDay) {
    this.currentTimeOfDay = mode;
    this.env.setTimeOfDay(mode);
  }

  public setReducedMotion(reduced: boolean) {
    this.orbit.setReducedMotion(reduced);
    this.fpCat.setReducedMotion(reduced);
  }

  public setBoardState(board: BoardState) {
    this.emptyCells = board.map((cell) => cell === null);
    if (this.hoveredCell !== null && !this.emptyCells[this.hoveredCell]) {
      this.hoveredCell = null;
    }
  }

  public resetAnimations() {
    this.sandEffects.reset(this.env);
    this.souvenirs.reset();
    this.catPaws.resetToIdle();
    this.dog.resetToIdle();
  }

  public triggerCharacterPet(who: 'cat' | 'dog') {
    performCharacterPetReaction(who, this.lastPetTimeMs, this.catPaws, this.dog, (pos, dir, c) =>
      this.emitSandParticles(pos, dir, c)
    );
  }

  public triggerWinningCelebration(
    line: WinningLine,
    winner: 'cat' | 'dog' = 'cat',
    onComplete?: () => void,
    suppressCameraImpulse = false
  ) {
    runWinningLineCelebration({
      line,
      winner,
      orbit: suppressCameraImpulse ? null : this.orbit,
      catPaws: this.catPaws,
      dog: this.dog,
      boardTexture: this.boardTexture,
      getCellWorldPos: (idx) => this.getCellWorldPos(idx),
      emitSandParticles: (pos, dir, count) => this.emitSandParticles(pos, dir, count),
      onComplete,
    });
  }

  private writeCellWorldPos(index: number, out: THREE.Vector3): THREE.Vector3 {
    return computeCellWorldPos(index, this.cellBoxes, this.boardTexture, out);
  }

  public getCellWorldPos(index: number): THREE.Vector3 {
    return this.writeCellWorldPos(index, new THREE.Vector3());
  }

  public emitSandParticles(pos: THREE.Vector3, dir: THREE.Vector3, count = 8) {
    this.sandEffects.emitParticles(pos, dir, count, this.currentTimeOfDay === 'starlight');
  }

  public triggerCatClawMove(cellIndex: number, onComplete: () => void) {
    const onStroke = (stroke: 1 | 2) => (p: number) => {
      if (p > 0.15 && p < 0.25) this.orbit.addImpulse(0.12);
      this.boardTexture.drawCatClawSlash(cellIndex, stroke, p);
    };
    this.catPaws.startDrawAnimation(cellIndex, this.getCellWorldPos(cellIndex), {
      onStroke1Progress: onStroke(1),
      onStroke2Progress: onStroke(2),
      onParticleEmit: (pos, dir) => this.emitSandParticles(pos, dir, 3),
      onComplete,
    });
  }

  public triggerDogMove(cellIndex: number, onComplete: () => void) {
    this.dog.startDogMoveAnimation(this.getCellWorldPos(cellIndex), {
      onProgress: (p) => {
        if (p > 0.2 && p < 0.35) this.orbit.addImpulse(0.14);
        this.boardTexture.drawDogMark(cellIndex, p);
      },
      onParticleEmit: (pos, dir) => this.emitSandParticles(pos, dir, 4),
      onComplete,
    });
  }

  public triggerTideWash(onComplete: () => void) {
    this.sandEffects.triggerTideWash(this.env, this.boardTexture, onComplete);
  }
  public revealSouvenir(type: SouvenirType) {
    this.souvenirs.reveal(type);
  }
  public hideSouvenir() {
    this.souvenirs.hide();
  }
  public triggerSouvenirEatSequence(type: SouvenirType, onComplete?: () => void) {
    this.souvenirs.triggerEatSequence(
      type,
      { catPaws: this.catPaws, dog: this.dog },
      () => this.isDestroyed,
      (pos, dir, count) => this.emitSandParticles(pos, dir, count),
      onComplete
    );
  }
  public getCellScreenPosition(index: number, out: { x: number; y: number }): boolean {
    const v = this.writeCellWorldPos(index, this._projVec);
    v.y = 0.03;
    return projectWorldPointToScreen(v, this.camera, this.viewportWidth, this.viewportHeight, out);
  }
  public onCellSelect(cb: (cellIndex: number) => void) {
    this.onCellSelectCallback = cb;
  }
  public onSouvenirSelect(cb: (type: SouvenirType) => void) {
    this.onSouvenirSelectCallback = cb;
  }
  public onCharacterPet(cb: (who: 'cat' | 'dog') => void) {
    this.onCharacterPetCallback = cb;
  }
  public onFpPostureChange(cb: (posture: FpPostureState | null) => void) {
    this.onFpPostureChangeCallback = cb;
  }
  public onNearestInteractableChange(cb: (target: IslandInteractable | null) => void) {
    this.island.onNearestInteractableChange(cb);
  }
  public setFirstPersonInputPaused(paused: boolean) {
    this.fpCat.setInputPaused(paused);
  }
  public getFirstPersonController(): FirstPersonCatController {
    return this.fpCat;
  }
  public setMinigameCallbacks(
    onHud: (h: MinigameHudState | null) => void,
    onWin: (r: RealmId) => void
  ) {
    this.island.setMinigameCallbacks(onHud, onWin);
  }
  public startMinigame(realmId: RealmId): boolean {
    this.fpCat.setInputPaused(true);
    this.fpCat.setViewmodelVisible(false);
    return this.island.startMinigame(realmId, this.camera);
  }
  public exitMinigame() {
    this.island.exitMinigame(this.camera, this.fpCat, this.cameraMode === 'firstPersonCat');
    if (this.cameraMode === 'firstPersonCat') this.fpCat.setViewmodelVisible(true);
  }
  public handleMinigameKeyDown(e: KeyboardEvent) {
    this.island.minigames.handleKeyDown(e);
  }
  public handleMinigameAction(actionId: string) {
    this.island.minigames.handleAction(actionId);
  }
  public handleMinigameClick(clientX: number, clientY: number) {
    raycastMinigameClick(
      clientX,
      clientY,
      this.renderer.domElement,
      this.mouse,
      this.raycaster,
      this.camera,
      this.island
    );
  }
  public syncWorldProgress(progress: WorldProgressState) {
    this.island.syncWorldProgress(progress);
  }

  public resize(w: number, h: number) {
    this.viewportWidth = w;
    this.viewportHeight = h;
    const aspect = w / (h || 1);
    this.camera.aspect = aspect;
    if (this.cameraMode === 'board') this.camera.fov = computeResponsiveBoardFov(aspect);
    else this.island.syncResponsiveCamera(this.camera);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private startLoop() {
    startBeachRenderLoop(
      () => this.isDestroyed,
      (dt, rawDtMs) => {
        this.totalElapsedTime += dt;
        stepBeachSceneFrame({
          dt,
          totalTime: this.totalElapsedTime,
          cameraMode: this.cameraMode,
          isInteractive: this.isInteractive,
          hoveredCell: this.hoveredCell,
          viewportWidth: this.viewportWidth,
          viewportHeight: this.viewportHeight,
          camera: this.camera,
          mouse: this.mouse,
          orbit: this.orbit,
          fpCat: this.fpCat,
          fpPosTmp: this.fpPosTmp,
          island: this.island,
          catPaws: this.catPaws,
          dog: this.dog,
          env: this.env,
          sandEffects: this.sandEffects,
          boardTexture: this.boardTexture,
          hoverIndicator: this.hoverIndicator,
          souvenirs: this.souvenirs,
          getCellWorldPos: (idx) => this.getCellWorldPos(idx),
          isDestroyed: () => this.isDestroyed,
          emitSandParticles: (pos, dir, count) => this.emitSandParticles(pos, dir, count),
        });
        this.renderer.render(this.scene, this.camera);
        this.telemetry.recordFrame(rawDtMs, this.renderer, this.cameraMode, this.fpPosTmp);
      },
      (id) => (this.animFrameId = id)
    );
  }

  public destroy() {
    this.isDestroyed = true;
    destroyBeachScene({
      animFrameId: this.animFrameId,
      telemetryHandle: this.telemetryHandle,
      cleanupOrbitControls: this.cleanupOrbitControls,
      cleanupEvents: this.cleanupEvents,
      fpCat: this.fpCat,
      scene: this.scene,
      renderer: this.renderer,
      extraTextures: [this.boardTexture.texture],
    });
  }
}
