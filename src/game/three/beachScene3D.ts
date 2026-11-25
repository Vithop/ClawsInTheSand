import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { TaboonPlayerController } from './taboonPlayerController';
import { DogCharacter } from './dogCharacter';
import { DynamicSandBoardTexture, createSandTexture } from './beachTextures';
import {
  createBeachEnvironment,
  type BeachEnvironmentController,
  type TimeOfDay,
} from './beachEnvironment';
import {
  buildOceanTideWaveMesh,
  buildSandBoardMeshes,
  createParticlePool3D,
  disposeObject3DResources,
  populateSouvenirGroup,
  updateParticlePool3D,
} from './souvenirMeshBuilder';
import { type KittenRigController } from './kittenSouvenirBuilder';
import { KittenEscapeController } from './kittenEscapeController';
import { createCellHoverIndicator, type CellHoverIndicator } from './hoverIndicator';
import { disposeThreeScene } from './sceneResourceDisposer';
import { bindBeachScenePointerEvents } from './scenePointerEvents';
import { FirstPersonCatController } from './firstPersonCatController';
import { createBeachShrine, type BeachShrineHandle } from './beachShrine';
import { createIslandLandmarks, type IslandLandmarksHandle } from './islandLandmarks';
import { IslandInteractionManager, type InteractTarget } from './islandInteractionManager';
import { type ActiveMinigameId, type MinigameHudState } from '../minigames/minigameTypes';
import { createDefaultWorldProgress, type WorldProgressState } from '../worldProgress';
import {
  SceneTelemetryTracker,
  type ClawsTelemetryHandle,
  type SceneTelemetrySnapshot,
} from './sceneTelemetry';
import { soundManager } from '../../audio/soundEffects';
import { type SouvenirType } from '../souvenirs';
import { type BoardState, type WinningLine } from '../ticTacToe';
import {
  canTriggerPetReaction,
  clampDeltaTime,
  computeSouvenirSpawnBounce,
  computeTideWaveZ,
} from '../interactionGuards';

export type CameraMode = 'board' | 'firstPersonCat';

export interface BeachSceneDebugState {
  isDestroyed: boolean;
  isSoftwareGl: boolean;
  cameraMode: CameraMode;
  timeOfDay: TimeOfDay;
  isInteractive: boolean;
  hoveredCell: number | null;
  waveActive: boolean;
  wavePhase: 'idle' | 'surging' | 'retreating' | 'done';
  waveY: number;
  currentSouvenirType: SouvenirType | null;
  souvenirActive: boolean;
  souvenirAttachedToMouth: boolean;
  isEatingSouvenir: boolean;
  kittenEscapeActive: boolean;
  totalElapsedTime: number;
  cameraPosition: [number, number, number];
  cameraFov: number;
  souvenirPosition: [number, number, number];
  souvenirVisible: boolean;
  rendererSize: { width: number; height: number };
}

export interface SandParticle3D {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  active: boolean;
}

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
  public waveMesh: THREE.Mesh;
  public waveActive = false;
  public waveY = -6;
  public wavePhase: 'idle' | 'surging' | 'retreating' | 'done' = 'idle';
  public souvenirGroup: THREE.Group;
  public currentSouvenirType: SouvenirType | null = null;
  public souvenirActive = false;
  public raycaster = new THREE.Raycaster();
  public mouse = new THREE.Vector2();
  public hoveredCell: number | null = null;
  public isSoftwareGl: boolean;

  private hoverIndicator: CellHoverIndicator;
  private emptyCells: boolean[] = Array(9).fill(true);
  private particles: SandParticle3D[] = [];
  private particleIndex = 0;
  private wavePhaseProgress = 0;
  private onTideDone?: () => void;
  private souvenirAppearTimer = 0;
  private _isInteractive = false;
  private lastPetTimeMs: Record<'cat' | 'dog', number> = { cat: 0, dog: 0 };
  private onCellSelectCallback?: (cellIndex: number) => void;
  private onSouvenirSelectCallback?: (type: SouvenirType) => void;
  private onCharacterPetCallback?: (who: 'cat' | 'dog') => void;
  private cleanupEvents?: () => void;
  private animFrameId: number | null = null;
  private isDestroyed = false;
  private lastTimeMs = performance.now();
  private totalElapsedTime = 0;
  private cameraImpulseTimer = 0;
  private currentTimeOfDay: TimeOfDay = 'sunny';
  private cameraMode: CameraMode = 'board';
  private fpCat: FirstPersonCatController;
  private souvenirAttachedToMouth = false;
  private isEatingSouvenir = false;
  private readonly kittenEscape = new KittenEscapeController();
  private souvenirEatCompleteCallback?: () => void;
  private telemetry: SceneTelemetryTracker;
  private telemetryHandle?: ClawsTelemetryHandle;
  private landmarks: IslandLandmarksHandle;
  private shrine: BeachShrineHandle;
  private islandManager: IslandInteractionManager;
  private worldProgress: WorldProgressState = createDefaultWorldProgress();
  private lastInteractKey = '';
  private lastMinigameHudSig = '';
  private onInteractTargetCallback?: (target: InteractTarget | null) => void;
  private onInteractTriggerCallback?: (target: InteractTarget) => void;
  private onMinigameWinCallback?: (id: ActiveMinigameId) => void;
  private onMinigameHudCallback?: (hud: MinigameHudState | null) => void;
  private cleanupStationEvents?: () => void;

  // Bounded orbit: Yaw ±18° (±0.314 rad), Pitch 28°–58° (0.4886–1.0123 rad) (HIGH-10)
  private static readonly NEUTRAL_PITCH = 0.5984; // ~34.3° neutral tilt atan2(1.20, 1.76)
  private static readonly MIN_PITCH = 0.4886; // 28°
  private static readonly MAX_PITCH = 1.0123; // 58°
  private static readonly MAX_YAW = 0.3142; // 18°
  private static readonly ORBIT_RADIUS = 2.1302; // distance to sand board center (0, 0.02, -0.2)
  private targetYaw = 0;
  private targetPitch = BeachScene3D.NEUTRAL_PITCH;
  private currentYaw = 0;
  private currentPitch = BeachScene3D.NEUTRAL_PITCH;
  private isDraggingOrbit = false;
  private cleanupOrbitControls?: () => void;

  // Hover indicator elevation & smooth interpolation (MED-7)
  private currentHoverPos = new THREE.Vector3(0, 0.035, 0);
  private hoverIndicatorOpacity = 0;
  private hasHoverTarget = false;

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
    this.isSoftwareGl =
      typeof window !== 'undefined' &&
      (() => {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const gpu = String(
          gl.getParameter(
            gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL || gl.RENDERER
          )
        );
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      })();

    this.scene = new THREE.Scene();
    const aspect = container.clientWidth / (container.clientHeight || 1);
    this.camera = new THREE.PerspectiveCamera(54, aspect, 0.1, 100);
    this.camera.position.set(0, 1.22, 1.56);
    this.camera.lookAt(0, 0.32, -0.72);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);

    const roomEnv = new RoomEnvironment();
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    this.env = createBeachEnvironment(this.scene, this.isSoftwareGl);
    this.boardTexture = new DynamicSandBoardTexture();
    const { boardPlane, cellBoxes } = buildSandBoardMeshes(
      this.scene,
      this.boardTexture,
      this.isSoftwareGl
    );
    this.boardPlane = boardPlane;
    this.cellBoxes = cellBoxes;

    // Apply sand bump map relief to boardPlane (MED-8); dispose unused colorMap
    const { colorMap, bumpMap } = createSandTexture(512);
    colorMap.dispose();
    const boardMat = this.boardPlane.material as THREE.MeshStandardMaterial;
    boardMat.bumpMap = bumpMap;
    boardMat.bumpScale = 0.04;
    boardMat.roughness = 0.88;
    boardMat.metalness = 0.02;
    boardMat.needsUpdate = true;
    this.scene.add(boardPlane);

    // Hover indicator with polygonOffset to eradicate z-fighting (MED-7)
    this.hoverIndicator = createCellHoverIndicator(this.scene);
    this.hoverIndicator.group.traverse((c) => {
      if (c instanceof THREE.Mesh && c.material) {
        c.material.polygonOffset = true;
        c.material.polygonOffsetFactor = -3;
        c.material.polygonOffsetUnits = -3;
        c.material.depthTest = false;
        c.renderOrder = 50;
      }
    });

    this.cleanupOrbitControls = this.setupOrbitDragControls();
    this.catPaws = new TaboonPlayerController();
    this.scene.add(this.catPaws.group);
    this.dog = new DogCharacter();
    this.scene.add(this.dog.group);
    this.waveMesh = buildOceanTideWaveMesh();
    this.scene.add(this.waveMesh);
    this.souvenirGroup = new THREE.Group();
    this.scene.add(this.souvenirGroup);
    this.particles = createParticlePool3D(this.scene);
    this.boardTexture.drawGrid(1.0);

    this.landmarks = createIslandLandmarks(this.scene, this.isSoftwareGl);
    this.shrine = createBeachShrine(this.scene, this.isSoftwareGl, (pos, count) =>
      this.emitSandParticles(pos, new THREE.Vector3(0, 1, 0), count ?? 8)
    );
    this.islandManager = new IslandInteractionManager({
      scene: this.scene,
      camera: this.camera,
      domElement: this.renderer.domElement,
      props: this.env.props,
      landmarks: this.landmarks,
      shrine: this.shrine,
      onEmitParticles: (pos, count) =>
        this.emitSandParticles(pos, new THREE.Vector3(0, 1, 0), count ?? 8),
      onMinigameWin: (id) => {
        this.emitMinigameHudIfChanged();
        this.onMinigameWinCallback?.(id);
      },
    });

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
        ...this.landmarks.colliders,
        ...this.shrine.colliders,
      ],
      onScratchEmit: (pos, dir) => this.emitSandParticles(pos, dir, 6),
      onInteract: () => this.triggerCurrentInteract(),
    });

    this.cleanupStationEvents = this.bindStationInputEvents();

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
      souvenirGroup: this.souvenirGroup,
      isInteractive: () => this.isInteractive && this.cameraMode === 'board',
      getCameraMode: () => this.cameraMode,
      isEmptyCell: (cell) => Boolean(this.emptyCells[cell]),
      getActiveSouvenir: () =>
        this.souvenirActive && !this.isEatingSouvenir ? this.currentSouvenirType : null,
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
      waveActive: this.waveActive,
      wavePhase: this.wavePhase,
      waveY: round3(this.waveY),
      currentSouvenirType: this.currentSouvenirType,
      souvenirActive: this.souvenirActive,
      souvenirAttachedToMouth: this.souvenirAttachedToMouth,
      isEatingSouvenir: this.isEatingSouvenir,
      kittenEscapeActive: this.kittenEscape.active,
      totalElapsedTime: round3(this.totalElapsedTime),
      cameraPosition: [
        round3(this.camera.position.x),
        round3(this.camera.position.y),
        round3(this.camera.position.z),
      ],
      cameraFov: round3(this.camera.fov),
      souvenirPosition: [
        round3(this.souvenirGroup.position.x),
        round3(this.souvenirGroup.position.y),
        round3(this.souvenirGroup.position.z),
      ],
      souvenirVisible: this.souvenirGroup.visible,
      rendererSize: {
        width: this.renderer.domElement.width,
        height: this.renderer.domElement.height,
      },
    };
  }

  public setCameraMode(mode: CameraMode, preservePose = false) {
    if (this.cameraMode === mode) return;
    this.cameraMode = mode;
    if (mode === 'firstPersonCat') {
      this.isDraggingOrbit = false;
      this.hoveredCell = null;
      this.catPaws.setMouseTrackPoint(null, false);
      this.dog.setCursorLookTarget(null);
      this.catPaws.group.visible = false;
      this.fpCat.activate(preservePose);
      const tgt = this.islandManager.computeInteractTarget(
        this.fpCat.getPosition(),
        this.worldProgress
      );
      this.emitInteractTargetIfChanged(tgt);
    } else {
      this.islandManager.stopMinigame();
      this.emitMinigameHudIfChanged();
      this.fpCat.deactivate();
      this.emitInteractTargetIfChanged(null);
      this.catPaws.group.visible = true;
      this.isDraggingOrbit = false;
      this.targetYaw = 0;
      this.targetPitch = BeachScene3D.NEUTRAL_PITCH;
      this.currentYaw = 0;
      this.currentPitch = BeachScene3D.NEUTRAL_PITCH;
      this.camera.position.set(0, 1.22, 1.56);
      this.camera.lookAt(0, 0.32, -0.72);
      this.resize(this.container.clientWidth, this.container.clientHeight);
    }
  }

  public syncWorldProgress(state: WorldProgressState): void {
    this.worldProgress = state;
    this.shrine.syncWorldProgress(state);
    if (this.cameraMode === 'firstPersonCat') {
      const tgt = this.islandManager.computeInteractTarget(this.fpCat.getPosition(), state);
      this.emitInteractTargetIfChanged(tgt);
    }
  }

  public setInputPaused(paused: boolean): void {
    this.fpCat.setInputPaused(paused);
  }

  public teleportCatTo(x: number, z: number, yaw?: number): void {
    this.fpCat.setPose(x, z, yaw);
    if (this.cameraMode === 'firstPersonCat') {
      const tgt = this.islandManager.computeInteractTarget(
        this.fpCat.getPosition(),
        this.worldProgress
      );
      this.emitInteractTargetIfChanged(tgt);
    }
  }

  public startMinigame(id: ActiveMinigameId): void {
    if (this.cameraMode !== 'firstPersonCat') {
      this.setCameraMode('firstPersonCat', true);
    }
    this.fpCat.setInputPaused(true);
    this.emitInteractTargetIfChanged(null);
    this.islandManager.startMinigame(id);
    this.emitMinigameHudIfChanged();
  }

  public stopMinigame(): void {
    this.islandManager.stopMinigame();
    this.emitMinigameHudIfChanged();
    if (this.cameraMode === 'firstPersonCat') {
      this.fpCat.setInputPaused(false);
      const tgt = this.islandManager.computeInteractTarget(
        this.fpCat.getPosition(),
        this.worldProgress
      );
      this.emitInteractTargetIfChanged(tgt);
    }
  }

  public retryActiveMinigame(): void {
    this.islandManager.retryActiveMinigame();
    this.emitMinigameHudIfChanged();
  }

  public triggerCoronationSequence(onComplete: () => void): void {
    if (this.cameraMode !== 'firstPersonCat') {
      this.setCameraMode('firstPersonCat', true);
    }
    this.fpCat.setInputPaused(true);
    this.emitInteractTargetIfChanged(null);
    this.setTimeOfDay('starlight');
    this.islandManager.startCoronationGlide(() => {
      this.fpCat.setInputPaused(false);
      onComplete();
    });
  }

  public triggerCurrentInteract(): void {
    if (this.cameraMode !== 'firstPersonCat' || this.islandManager.isControllingCamera()) return;
    const tgt =
      this.islandManager.getCurrentTarget() ??
      this.islandManager.computeInteractTarget(this.fpCat.getPosition(), this.worldProgress);
    if (!tgt) return;
    if (tgt.kind === 'kitten') {
      soundManager.playCatMeow();
      this.emitSandParticles(this.fpCat.getPosition(), new THREE.Vector3(0, 1, 0), 8);
    }
    this.onInteractTriggerCallback?.(tgt);
  }

  public onInteractTargetChange(cb: (target: InteractTarget | null) => void): void {
    this.onInteractTargetCallback = cb;
  }

  public onInteractTrigger(cb: (target: InteractTarget) => void): void {
    this.onInteractTriggerCallback = cb;
  }

  public onMinigameWin(cb: (id: ActiveMinigameId) => void): void {
    this.onMinigameWinCallback = cb;
  }

  public onMinigameHudUpdate(cb: (hud: MinigameHudState | null) => void): void {
    this.onMinigameHudCallback = cb;
  }

  private emitInteractTargetIfChanged(target: InteractTarget | null): void {
    const key = target ? `${target.kind}:${target.label}` : '';
    if (key === this.lastInteractKey) return;
    this.lastInteractKey = key;
    this.onInteractTargetCallback?.(target);
  }

  private emitMinigameHudIfChanged(): void {
    const hud = this.islandManager.getMinigameHudState();
    const sig = hud
      ? `${hud.minigameId}|${hud.phase}|${hud.roundLabel}|${hud.scoreLabel}|${hud.statusText}|${hud.canRetry}|${hud.actionButtons.map((b) => `${b.id}:${Boolean(b.disabled)}:${Boolean(b.active)}`).join(',')}`
      : '';
    if (sig === this.lastMinigameHudSig) return;
    this.lastMinigameHudSig = sig;
    this.onMinigameHudCallback?.(hud);
  }

  private bindStationInputEvents(): () => void {
    const dom = this.renderer.domElement;
    const onPointerMove = (e: PointerEvent) => {
      if (this.islandManager.getActiveMinigameId()) {
        this.islandManager.handleStationPointerMove(e);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (this.islandManager.getActiveMinigameId()) {
        this.islandManager.handleStationPointerDown(e);
        this.emitMinigameHudIfChanged();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!this.islandManager.getActiveMinigameId() || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('input, textarea, select') || target?.isContentEditable) return;
      if (this.islandManager.handleStationKeyDown(e.key)) {
        if (e.key === ' ') e.preventDefault();
        this.emitMinigameHudIfChanged();
      }
    };
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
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

  private detachSouvenirFromMouth() {
    if (this.souvenirGroup.parent !== this.scene) {
      this.scene.add(this.souvenirGroup);
    }
    this.souvenirGroup.position.set(0, 0.15, -0.2);
    this.souvenirGroup.rotation.set(0, 0, 0);
    this.souvenirGroup.scale.setScalar(1);
    this.souvenirAttachedToMouth = false;
  }

  public resetAnimations() {
    this.waveActive = false;
    this.wavePhase = 'idle';
    this.wavePhaseProgress = 0;
    this.waveMesh.visible = false;
    this.onTideDone = undefined;
    this.env.setTideSurge?.(0);
    this.isEatingSouvenir = false;
    this.kittenEscape.reset();
    this.souvenirEatCompleteCallback = undefined;
    this.detachSouvenirFromMouth();
    this.catPaws.resetToIdle();
    this.dog.resetToIdle();
    for (const p of this.particles) {
      p.active = false;
      p.mesh.visible = false;
    }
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
    this.cameraImpulseTimer = 0.28;
    this.boardTexture.drawWinningLineCarve(line);
    for (const cellIdx of line)
      this.emitSandParticles(this.getCellWorldPos(cellIdx), new THREE.Vector3(0, 1.25, 0), 12);
  }

  public getCellWorldPos(index: number): THREE.Vector3 {
    const safeIdx = Math.max(0, Math.min(8, Math.trunc(index)));
    if (this.cellBoxes[safeIdx]) return this.cellBoxes[safeIdx].position.clone();
    const size = 1.85;
    const { x, y } = this.boardTexture.getCellCenter(safeIdx);
    return new THREE.Vector3(
      (x / this.boardTexture.size - 0.5) * size,
      0.03,
      -0.2 + (y / this.boardTexture.size - 0.5) * size
    );
  }

  public emitSandParticles(pos: THREE.Vector3, dir: THREE.Vector3, count = 8) {
    if (this.particles.length === 0) return;
    const isStarlight = this.currentTimeOfDay === 'starlight';
    const colors = [0xdfb872, 0xc99f57, 0xfde047, 0xfb7185, 0xffedd5];
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleIndex % this.particles.length];
      this.particleIndex = (this.particleIndex + 1) % this.particles.length;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.35 + Math.random() * 0.35;
      p.mesh.scale.setScalar(1);
      p.mesh.position
        .copy(pos)
        .add(new THREE.Vector3((Math.random() - 0.5) * 0.08, 0, (Math.random() - 0.5) * 0.08));
      p.mesh.visible = true;

      // Starlight Petting Sand Particle Glow: glowing cyan / amber bioluminescence (LOW-6)
      const mat = p.mesh.material as THREE.MeshStandardMaterial;
      if (isStarlight) {
        const glow = i % 2 === 0 ? 0x22d3ee : 0xfbbf24;
        mat.color.setHex(glow);
        mat.emissive.setHex(glow);
        mat.emissiveIntensity = 0.95;
      } else {
        const c = colors[i % colors.length];
        const spk = i % 5 === 2 || i % 5 === 3;
        mat.color.setHex(c);
        mat.emissive.setHex(spk ? c : 0);
        mat.emissiveIntensity = spk ? 0.45 : 0;
      }

      const speed = 1.2 + Math.random() * 1.8;
      p.vx = (dir.x + (Math.random() - 0.5) * 0.8) * speed;
      p.vy = (dir.y + Math.random() * 0.8) * speed;
      p.vz = (dir.z + (Math.random() - 0.5) * 0.8) * speed;
    }
  }

  public triggerCatClawMove(cellIndex: number, onComplete: () => void) {
    const onStroke = (stroke: 1 | 2) => (p: number) => {
      if (p > 0.15 && p < 0.25) this.cameraImpulseTimer = Math.max(this.cameraImpulseTimer, 0.12);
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
        if (p > 0.2 && p < 0.35) this.cameraImpulseTimer = Math.max(this.cameraImpulseTimer, 0.14);
        this.boardTexture.drawDogMark(cellIndex, p);
      },
      onParticleEmit: (pos, dir) => this.emitSandParticles(pos, dir, 4),
      onComplete,
    });
  }

  public triggerTideWash(onComplete: () => void) {
    this.waveActive = true;
    this.wavePhase = 'surging';
    this.wavePhaseProgress = 0;
    this.waveY = -6;
    this.waveMesh.position.z = -6;
    this.waveMesh.visible = true;
    this.env.setTideSurge?.(0);
    soundManager.playTideWave();
    this.onTideDone = () => {
      this.waveActive = false;
      this.wavePhase = 'done';
      this.waveMesh.visible = false;
      this.env.setTideSurge?.(0);
      this.boardTexture.clear();
      this.boardTexture.drawGrid(1.0);
      onComplete();
    };
  }

  public revealSouvenir(type: SouvenirType) {
    if (this.souvenirActive && this.currentSouvenirType === type) return;
    this.detachSouvenirFromMouth();
    this.isEatingSouvenir = false;
    this.currentSouvenirType = type;
    this.souvenirActive = true;
    this.souvenirAppearTimer = 0;
    populateSouvenirGroup(this.souvenirGroup, type);
    soundManager.playSouvenirAppear();
  }

  public hideSouvenir() {
    this.detachSouvenirFromMouth();
    this.isEatingSouvenir = false;
    this.kittenEscape.reset();
    this.souvenirEatCompleteCallback = undefined;
    this.souvenirActive = false;
    this.currentSouvenirType = null;
    delete this.souvenirGroup.userData.kittenRig;
    disposeObject3DResources(this.souvenirGroup);
    this.souvenirGroup.clear();
    this.souvenirGroup.scale.setScalar(1);
  }

  private finishKittenEscape() {
    if (this.isDestroyed) return;
    const cb = this.souvenirEatCompleteCallback;
    this.souvenirEatCompleteCallback = undefined;
    this.isEatingSouvenir = false;
    this.kittenEscape.reset();
    this.hideSouvenir();
    cb?.();
  }

  public triggerSouvenirEatSequence(type: SouvenirType, onComplete?: () => void) {
    if (this.isEatingSouvenir) return;
    if (!this.souvenirActive) {
      this.revealSouvenir(type);
    }
    this.isEatingSouvenir = true;
    this.souvenirEatCompleteCallback = onComplete;

    const species: 'cat' | 'dog' = type === 'bone' ? 'dog' : 'cat';
    const actor = species === 'dog' ? this.dog : this.catPaws;
    const targetPos = new THREE.Vector3(0, 0.15, -0.2);

    const isKitten = type === 'kitten';
    const eatCallbacks = {
      onPickup: () => {
        if (this.isDestroyed || !this.isEatingSouvenir) return;
        if (isKitten) {
          this.kittenEscape.begin(this.souvenirGroup);
          this.souvenirAttachedToMouth = true;
          return;
        }
        const anchor = actor.getMouthAnchor();
        anchor.add(this.souvenirGroup);
        this.souvenirGroup.position.set(0, 0, 0);
        this.souvenirGroup.rotation.set(0, 0, 0);
        this.souvenirGroup.scale.setScalar(species === 'cat' ? 0.95 : 0.75);
        this.souvenirAttachedToMouth = true;
      },
      onBite: (biteIndex: number) => {
        if (this.isDestroyed || !this.isEatingSouvenir || isKitten) return;
        soundManager.playEatBite(species, biteIndex);
        const mouthPos = new THREE.Vector3();
        actor.getMouthAnchor().getWorldPosition(mouthPos);
        this.emitSandParticles(mouthPos, new THREE.Vector3(0, 1, 0), 8);
      },
      onParticleEmit: (pos: THREE.Vector3) => {
        if (this.isDestroyed || isKitten) return;
        this.emitSandParticles(pos, new THREE.Vector3(0, 1, 0), 6);
      },
      onComplete: () => {
        if (this.isDestroyed) return;
        if (isKitten) {
          // Kitten keeps escaping until it exits the camera FOV; finishKittenEscape completes the round
          if (!this.kittenEscape.active) {
            this.finishKittenEscape();
          }
          return;
        }
        const cb = this.souvenirEatCompleteCallback;
        this.souvenirEatCompleteCallback = undefined;
        this.isEatingSouvenir = false;
        this.hideSouvenir();
        soundManager.playEatFinish(species);
        cb?.();
      },
    };

    if (species === 'cat') {
      this.catPaws.startEatAnimation(eatCallbacks, targetPos, isKitten ? 'kitten' : 'eat');
    } else {
      this.dog.startEatAnimation(eatCallbacks, targetPos);
    }
  }

  /** Projects each board cell center to container-relative pixel coordinates (for aligned DOM badges). */
  public getCellScreenPosition(index: number, out: { x: number; y: number }): boolean {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w <= 0 || h <= 0) return false;
    const v = this.getCellWorldPos(index);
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

  public resize(w: number, h: number) {
    const aspect = w / (h || 1);
    this.camera.aspect = aspect;
    if (this.cameraMode === 'board') {
      this.camera.fov = aspect < 1.0 ? 54 + (1.0 - aspect) * 16 : 54;
    }
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private setupOrbitDragControls(): () => void {
    type SyntheticMouseEvent = MouseEvent & { _syntheticClick?: boolean };
    let pointerDown = false,
      lastX = 0,
      lastY = 0,
      totalDist = 0;
    const dom = this.renderer.domElement;

    const onDown = (e: MouseEvent) => {
      if (this.cameraMode !== 'board') return;
      if ((e as SyntheticMouseEvent)._syntheticClick) return;
      pointerDown = true;
      lastX = e.clientX;
      lastY = e.clientY;
      totalDist = 0;
      this.isDraggingOrbit = false;
      e.stopImmediatePropagation();
    };

    const onMove = (e: PointerEvent | MouseEvent) => {
      if (!pointerDown || this.cameraMode !== 'board') return;
      const dx = e.clientX - lastX,
        dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      totalDist += Math.hypot(dx, dy);

      if (totalDist > 8) {
        this.isDraggingOrbit = true;
        this.targetYaw = THREE.MathUtils.clamp(
          this.targetYaw - dx * 0.0035,
          -BeachScene3D.MAX_YAW,
          BeachScene3D.MAX_YAW
        );
        this.targetPitch = THREE.MathUtils.clamp(
          this.targetPitch + dy * 0.0035,
          BeachScene3D.MIN_PITCH,
          BeachScene3D.MAX_PITCH
        );
      }
    };

    const onUp = (e: PointerEvent | MouseEvent) => {
      if (!pointerDown) return;
      pointerDown = false;
      this.isDraggingOrbit = false;
      if (this.cameraMode !== 'board') return;
      // Suppress cell selection / pet triggers when pointer drag exceeds 8px (HIGH-10)
      if (totalDist <= 8) {
        const syn: SyntheticMouseEvent = new MouseEvent('mousedown', {
          bubbles: true,
          cancelable: true,
          view: window,
          clientX: e.clientX,
          clientY: e.clientY,
          button: e.button,
          buttons: e.buttons,
        });
        syn._syntheticClick = true;
        dom.dispatchEvent(syn);
      }
    };

    dom.addEventListener('mousedown', onDown, { capture: true });
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);

    return () => {
      dom.removeEventListener('mousedown', onDown, { capture: true });
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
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

      if (this.cameraImpulseTimer > 0) {
        this.cameraImpulseTimer = Math.max(0, this.cameraImpulseTimer - dt);
      }
      const impulseAmp = this.cameraImpulseTimer > 0 ? this.cameraImpulseTimer * 0.09 : 0;
      const impulseX = impulseAmp > 0 ? Math.sin(totalTime * 62) * impulseAmp : 0;
      const impulseY = impulseAmp > 0 ? Math.cos(totalTime * 54) * impulseAmp : 0;

      if (this.cameraMode === 'board') {
        // Spring-back damping to neutral view (HIGH-10)
        if (!this.isDraggingOrbit) {
          const springAlpha = 1 - Math.exp(-4.5 * dt);
          this.targetYaw = THREE.MathUtils.lerp(this.targetYaw, 0, springAlpha);
          this.targetPitch = THREE.MathUtils.lerp(
            this.targetPitch,
            BeachScene3D.NEUTRAL_PITCH,
            springAlpha
          );
        }
        const camLerpAlpha = 1 - Math.exp(-9.0 * dt);
        this.currentYaw = THREE.MathUtils.lerp(this.currentYaw, this.targetYaw, camLerpAlpha);
        this.currentPitch = THREE.MathUtils.lerp(this.currentPitch, this.targetPitch, camLerpAlpha);

        const hDist = BeachScene3D.ORBIT_RADIUS * Math.cos(this.currentPitch);
        const camX =
          hDist * Math.sin(this.currentYaw) +
          (this.isInteractive ? this.mouse.x * 0.035 : 0) +
          impulseX;
        const camY =
          0.02 +
          BeachScene3D.ORBIT_RADIUS * Math.sin(this.currentPitch) +
          (this.isInteractive ? this.mouse.y * 0.02 : 0) +
          impulseY;
        const camZ = -0.2 + hDist * Math.cos(this.currentYaw);
        this.camera.position.set(camX, camY, camZ);
        this.camera.lookAt(0, 0.32, -0.72);
      }

      this.fpCat.update(dt, totalTime);
      this.catPaws.update(dt, totalTime);
      this.dog.update(dt, totalTime);
      this.env.update(totalTime, dt);
      this.landmarks.update(dt, totalTime);
      this.shrine.update(dt, totalTime);
      this.islandManager.update(dt, totalTime);
      updateParticlePool3D(this.particles, dt);

      if (this.cameraMode === 'firstPersonCat') {
        if (this.islandManager.getActiveMinigameId()) {
          this.emitMinigameHudIfChanged();
        } else if (!this.islandManager.isControllingCamera()) {
          const tgt = this.islandManager.computeInteractTarget(
            this.fpCat.getPosition(),
            this.worldProgress
          );
          this.emitInteractTargetIfChanged(tgt);
        }
      }

      // Elevated hover indicator (y=0.035) with smooth cell lerping (MED-7)
      const hasHover =
        this.cameraMode === 'board' && this.isInteractive && this.hoveredCell !== null;
      if (hasHover) {
        const targetPos = this.getCellWorldPos(this.hoveredCell!);
        if (!this.hasHoverTarget) {
          this.currentHoverPos.copy(targetPos);
          this.hasHoverTarget = true;
        } else {
          this.currentHoverPos.lerp(targetPos, 1 - Math.exp(-18 * dt));
        }
        this.hoverIndicatorOpacity = THREE.MathUtils.lerp(
          this.hoverIndicatorOpacity,
          1,
          1 - Math.exp(-14 * dt)
        );
      } else {
        this.hoverIndicatorOpacity = THREE.MathUtils.lerp(
          this.hoverIndicatorOpacity,
          0,
          1 - Math.exp(-14 * dt)
        );
        if (this.hoverIndicatorOpacity < 0.01) this.hasHoverTarget = false;
      }

      if (this.hoverIndicatorOpacity > 0.01) {
        this.hoverIndicator.update(this.currentHoverPos, totalTime);
        this.hoverIndicator.group.position.y = 0.035;
        this.hoverIndicator.group.visible = true;
        this.hoverIndicator.group.traverse((c) => {
          if (c instanceof THREE.Mesh && c.material) {
            if (c.userData.baseOpacity === undefined) c.userData.baseOpacity = c.material.opacity;
            c.material.opacity = c.userData.baseOpacity * this.hoverIndicatorOpacity;
          }
        });
      } else {
        this.hoverIndicator.group.visible = false;
      }

      if (this.waveActive) {
        const isSurge = this.wavePhase === 'surging';
        this.wavePhaseProgress = Math.min(1, this.wavePhaseProgress + dt / (isSurge ? 1.85 : 2.2));
        this.waveY = computeTideWaveZ(
          this.wavePhase as 'surging' | 'retreating',
          this.wavePhaseProgress
        );
        this.waveMesh.position.z = this.waveY;
        this.env.setTideSurge?.(isSurge ? this.wavePhaseProgress : 1 - this.wavePhaseProgress);
        if (isSurge && this.waveY > -1.5) this.boardTexture.applyWash(dt * 1.8);
        if (this.wavePhaseProgress >= 1) {
          if (isSurge) {
            this.wavePhase = 'retreating';
            this.wavePhaseProgress = 0;
          } else {
            this.wavePhase = 'done';
            const cb = this.onTideDone;
            this.onTideDone = undefined;
            cb?.();
          }
        }
      }

      if (this.kittenEscape.active) {
        const rig = this.souvenirGroup.userData.kittenRig as KittenRigController | undefined;
        const finished = this.kittenEscape.step(dt, this.souvenirGroup, rig, this.camera, (pos) => {
          this.emitSandParticles(pos, new THREE.Vector3(0, 1, 0), 4);
        });
        if (finished) {
          this.finishKittenEscape();
        }
      } else if (this.souvenirActive && !this.souvenirAttachedToMouth) {
        this.souvenirAppearTimer += dt;
        const bounce = computeSouvenirSpawnBounce(this.souvenirAppearTimer);
        this.souvenirGroup.position.y = 0.14 + bounce.yOffset + Math.sin(totalTime * 3.5) * 0.04;
        this.souvenirGroup.scale.setScalar(bounce.scale);
        this.souvenirGroup.rotation.y = totalTime * 0.8;
      }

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
    this.cleanupStationEvents?.();
    this.islandManager.stopMinigame();
    this.fpCat.dispose();
    disposeThreeScene(this.scene, this.renderer, [this.boardTexture.texture]);
  }
}
