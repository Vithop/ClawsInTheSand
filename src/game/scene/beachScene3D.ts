import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { DogCharacter } from '../../threeJSAssets/characters/dog/dogCharacter';
import { TaboonPlayerController } from '../../threeJSAssets/characters/taboon/taboonPlayerController';
import {
  createBeachEnvironment,
  type BeachEnvironmentController,
  type TimeOfDay,
} from '../../threeJSAssets/environment/beachEnvironment';
import {
  buildSandBoardMeshes,
  type SandParticle3D,
} from '../../threeJSAssets/environment/sandBoardMeshes';
import { disposeThreeScene } from '../../threeJSAssets/shared/resourceDisposer';
import {
  DynamicSandBoardTexture,
  createSandTexture,
} from '../../threeJSAssets/textures/beachTextures';
import { canTriggerPetReaction, clampDeltaTime } from '../interactionGuards';
import { type SouvenirType } from '../souvenirs';
import { type BoardState, type WinningLine } from '../ticTacToe';
import { BoardOrbitController } from './boardOrbitController';
import { FirstPersonCatController } from './firstPersonCatController';
import { createCellHoverIndicator, type CellHoverIndicator } from './hoverIndicator';
import { type IslandInteractable } from '../../threeJSAssets/environment/islandLandmarks';
import { IslandRuntimeController } from './islandRuntimeController';
import { type MinigameHudState } from '../minigames/minigameTypes';
import { type RealmId, type WorldProgressState } from '../worldProgress';
import { SandEffectsController, type TideWavePhase } from './sandEffectsController';
import {
  createBeachSceneCore,
  detectSoftwareGl,
  type BeachSceneDebugState,
  type CameraMode,
} from './sceneBootstrap';
import { bindBeachScenePointerEvents } from './scenePointerEvents';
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

  private readonly _projVec = new THREE.Vector3();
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
  private cleanupEvents?: () => void;
  private cleanupOrbitControls?: () => void;
  private animFrameId: number | null = null;
  private isDestroyed = false;
  private lastTimeMs = performance.now();
  private totalElapsedTime = 0;
  private currentTimeOfDay: TimeOfDay = 'sunny';
  private cameraMode: CameraMode = 'board';
  private fpCat: FirstPersonCatController;
  public readonly island: IslandRuntimeController;
  private readonly fpPosTmp = new THREE.Vector3();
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

    const { colorMap, bumpMap } = createSandTexture(512);
    colorMap.dispose();
    const boardMat = this.boardPlane.material as THREE.MeshStandardMaterial;
    boardMat.bumpMap = bumpMap;
    boardMat.bumpScale = 0.04;
    boardMat.roughness = 0.88;
    boardMat.metalness = 0.02;
    boardMat.needsUpdate = true;
    this.scene.add(boardPlane);

    this.hoverIndicator = createCellHoverIndicator(this.scene);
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

    this.fpCat = new FirstPersonCatController({
      scene: this.scene,
      camera: this.camera,
      domElement: this.renderer.domElement,
      colliders: [
        { id: 'dog', getPosition: (out) => out.copy(this.dog.group.position), radius: 0.48 },
        {
          id: 'beachBall',
          getPosition: (out) => out.copy(this.env.props.beachBall.position),
          radius: 0.32,
        },
        { id: 'sandcastle', getPosition: (out) => out.set(1.48, 0, -1.42), radius: 0.5 },
        { id: 'crab', getPosition: (out) => out.copy(this.env.crabGroup.position), radius: 0.28 },
        ...this.island.getObstacleColliders(),
      ],
      onScratchEmit: (pos, dir) => this.emitSandParticles(pos, dir, 6),
    });

    this.cleanupEvents = bindBeachScenePointerEvents({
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
      isInteractive: () => this.isInteractive && this.cameraMode === 'board',
      getCameraMode: () => this.cameraMode,
      isEmptyCell: (cell) => Boolean(this.emptyCells[cell]),
      getActiveSouvenir: () =>
        this.souvenirs.active && !this.souvenirs.isEating ? this.souvenirs.currentType : null,
      onHoverCellChange: (cell) => {
        this.hoveredCell = cell;
      },
      onCellSelect: (cell) => this.onCellSelectCallback?.(cell),
      onSouvenirSelect: (type) => this.onSouvenirSelectCallback?.(type),
      onCharacterPet: (who) => {
        if (this.onCharacterPetCallback) this.onCharacterPetCallback(who);
        else this.triggerCharacterPet(who);
      },
      emitPropParticles: (pos) => this.emitSandParticles(pos, new THREE.Vector3(0, 1, 0), 6),
    });

    this.telemetry = new SceneTelemetryTracker(this.isSoftwareGl);
    if (typeof window !== 'undefined') {
      const handle: ClawsTelemetryHandle = {
        getSnapshot: () => this.getTelemetrySnapshot(),
        resetSamples: () => this.telemetry.resetSamples(),
      };
      this.telemetryHandle = handle;
      window.__CLAWS_TELEMETRY__ = handle;
    }

    this.startLoop();
  }

  public getTelemetrySnapshot(): SceneTelemetrySnapshot {
    return this.telemetry.getSnapshot();
  }

  public getCameraMode(): CameraMode {
    return this.cameraMode;
  }

  public captureCanvasDataUrl(): string | null {
    if (this.isDestroyed) return null;
    try {
      this.renderer.render(this.scene, this.camera);
      return this.renderer.domElement.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  public getDebugState(): BeachSceneDebugState {
    const round3 = (n: number) => Math.round(n * 1000) / 1000;
    return {
      isDestroyed: this.isDestroyed,
      isSoftwareGl: this.isSoftwareGl,
      cameraMode: this.cameraMode,
      timeOfDay: this.currentTimeOfDay,
      isInteractive: this._isInteractive,
      hoveredCell: this.hoveredCell,
      waveActive: this.sandEffects.waveActive,
      wavePhase: this.sandEffects.wavePhase,
      waveY: round3(this.sandEffects.waveY),
      currentSouvenirType: this.souvenirs.currentType,
      souvenirActive: this.souvenirs.active,
      souvenirAttachedToMouth: this.souvenirs.attachedToMouth,
      isEatingSouvenir: this.souvenirs.isEating,
      kittenEscapeActive: this.souvenirs.kittenEscapeActive,
      totalElapsedTime: round3(this.totalElapsedTime),
      cameraPosition: [
        round3(this.camera.position.x),
        round3(this.camera.position.y),
        round3(this.camera.position.z),
      ],
      cameraFov: round3(this.camera.fov),
      souvenirPosition: [
        round3(this.souvenirs.group.position.x),
        round3(this.souvenirs.group.position.y),
        round3(this.souvenirs.group.position.z),
      ],
      souvenirVisible: this.souvenirs.group.visible,
      rendererSize: {
        width: this.renderer.domElement.width,
        height: this.renderer.domElement.height,
      },
    };
  }

  public setCameraMode(mode: CameraMode) {
    if (this.cameraMode === mode) return;
    this.cameraMode = mode;
    const aspect = this.viewportWidth / (this.viewportHeight || 1);
    if (mode === 'menu') {
      this.orbit.stopDrag();
      this.fpCat.deactivate();
      this.hoveredCell = null;
      this.catPaws.setMouseTrackPoint(null, false);
      this.dog.setCursorLookTarget(null);
      this.catPaws.group.visible = false;
      this.island.sandMenu.setActive(true, this.camera, aspect);
    } else if (mode === 'firstPersonCat') {
      this.island.sandMenu.setActive(false, this.camera, aspect);
      this.orbit.stopDrag();
      this.hoveredCell = null;
      this.catPaws.setMouseTrackPoint(null, false);
      this.dog.setCursorLookTarget(null);
      this.catPaws.group.visible = false;
      this.fpCat.activate();
    } else {
      this.island.sandMenu.setActive(false, this.camera, aspect);
      this.fpCat.deactivate();
      this.catPaws.group.visible = true;
      this.orbit.resetToNeutral();
      this.camera.position.set(0, 1.22, 1.56);
      this.camera.lookAt(0, 0.32, -0.72);
      this.resize(this.container.clientWidth, this.container.clientHeight);
    }
  }

  public setTimeOfDay(mode: TimeOfDay) {
    this.currentTimeOfDay = mode;
    this.env.setTimeOfDay(mode);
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
    const nowMs = Date.now();
    if (!canTriggerPetReaction(this.lastPetTimeMs[who], nowMs)) return;
    this.lastPetTimeMs[who] = nowMs;
    if (who === 'cat') {
      this.catPaws.triggerHappyWave();
      soundManager.playCatPurr();
      this.emitSandParticles(this.catPaws.getPetParticlePos(), new THREE.Vector3(0, 1, 0), 8);
    } else {
      this.dog.triggerPetReaction();
      soundManager.playDogBark();
      this.emitSandParticles(new THREE.Vector3(0, 0.65, -1.45), new THREE.Vector3(0, 1, 0.3), 10);
    }
  }

  public triggerWinningCelebration(line: WinningLine) {
    this.orbit.addImpulse(0.28);
    this.boardTexture.drawWinningLineCarve(line);
    for (const cellIdx of line) {
      this.emitSandParticles(this.getCellWorldPos(cellIdx), new THREE.Vector3(0, 1.25, 0), 12);
    }
  }

  private writeCellWorldPos(index: number, out: THREE.Vector3): THREE.Vector3 {
    const safeIdx = Math.max(0, Math.min(8, Math.trunc(index)));
    if (this.cellBoxes[safeIdx]) return out.copy(this.cellBoxes[safeIdx].position);
    const size = 1.85;
    const { x, y } = this.boardTexture.getCellCenter(safeIdx);
    return out.set(
      (x / this.boardTexture.size - 0.5) * size,
      0.03,
      -0.2 + (y / this.boardTexture.size - 0.5) * size
    );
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
    const w = this.viewportWidth;
    const h = this.viewportHeight;
    if (w <= 0 || h <= 0) return false;
    const v = this.writeCellWorldPos(index, this._projVec);
    v.y = 0.03;
    v.project(this.camera);
    out.x = (v.x * 0.5 + 0.5) * w;
    out.y = (-v.y * 0.5 + 0.5) * h;
    return v.z < 1;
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
  public onNearestInteractableChange(cb: (target: IslandInteractable | null) => void) {
    this.island.onNearestInteractableChange(cb);
  }
  public setFirstPersonInputPaused(paused: boolean) {
    this.fpCat.setInputPaused(paused);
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
    if (this.cameraMode === 'firstPersonCat') {
      this.fpCat.setViewmodelVisible(true);
    }
  }
  public handleMinigameKeyDown(e: KeyboardEvent) {
    this.island.minigames.handleKeyDown(e);
  }
  public handleMinigameAction(actionId: string) {
    this.island.minigames.handleAction(actionId);
  }
  public handleMinigameClick(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.mouse, this.camera);
    this.island.minigames.handlePointerClick(this.raycaster);
  }
  public syncWorldProgress(progress: WorldProgressState) {
    this.island.syncWorldProgress(progress);
  }

  public resize(w: number, h: number) {
    this.viewportWidth = w;
    this.viewportHeight = h;
    const aspect = w / (h || 1);
    this.camera.aspect = aspect;
    if (this.cameraMode === 'board') {
      if (aspect < 1.0) {
        const minHFovRad = THREE.MathUtils.degToRad(60);
        const vFovRad = 2 * Math.atan(Math.tan(minHFovRad / 2) / Math.max(aspect, 0.35));
        this.camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(vFovRad), 54, 96);
      } else {
        this.camera.fov = 54;
      }
    }
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private startLoop() {
    const tick = () => {
      if (this.isDestroyed) return;
      const now = performance.now();
      const rawDtMs = now - this.lastTimeMs;
      const dt = clampDeltaTime(rawDtMs / 1000, 0.05);
      this.lastTimeMs = now;
      this.totalElapsedTime += dt;
      const totalTime = this.totalElapsedTime;

      if (this.cameraMode === 'board' && !this.island.cameraGlide.isGliding()) {
        this.orbit.updateCamera(this.camera, dt, totalTime, this.mouse, this.isInteractive);
      }

      this.fpCat.update(dt, totalTime);
      this.island.update(
        this.camera,
        dt,
        totalTime,
        this.cameraMode === 'firstPersonCat',
        this.fpCat.getPosition(this.fpPosTmp),
        this.viewportWidth / (this.viewportHeight || 1)
      );
      this.catPaws.update(dt, totalTime);
      this.dog.update(dt, totalTime);
      this.env.update(totalTime, dt);
      this.sandEffects.update(dt, this.env, this.boardTexture);

      const hoverTarget =
        this.cameraMode === 'board' && this.isInteractive && this.hoveredCell !== null
          ? this.getCellWorldPos(this.hoveredCell)
          : null;
      this.hoverIndicator.stepSmooth(hoverTarget, dt, totalTime);

      this.souvenirs.update(
        dt,
        totalTime,
        this.camera,
        () => this.isDestroyed,
        (pos, dir, count) => {
          this.emitSandParticles(pos, dir, count);
        }
      );

      this.renderer.render(this.scene, this.camera);
      this.telemetry.recordFrame(rawDtMs, this.renderer, this.cameraMode);
      this.animFrameId = requestAnimationFrame(tick);
    };

    this.animFrameId = requestAnimationFrame(tick);
  }

  public destroy() {
    this.isDestroyed = true;
    if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
    if (typeof window !== 'undefined' && window.__CLAWS_TELEMETRY__ === this.telemetryHandle) {
      delete window.__CLAWS_TELEMETRY__;
    }
    this.cleanupOrbitControls?.();
    this.cleanupEvents?.();
    this.fpCat.dispose();
    disposeThreeScene(this.scene, this.renderer, [this.boardTexture.texture]);
  }
}
