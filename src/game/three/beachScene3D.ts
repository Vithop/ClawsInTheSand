import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CatPaws } from './catPaws';
import { DogCharacter } from './dogCharacter';
import { DynamicSandBoardTexture } from './beachTextures';
import {
  createBeachEnvironment,
  type BeachEnvironmentController,
  type TimeOfDay,
} from './beachEnvironment';
import {
  buildOceanTideWaveMesh,
  buildSandBoardMeshes,
  createParticlePool3D,
  populateSouvenirGroup,
  updateParticlePool3D,
} from './souvenirMeshBuilder';
import { createCellHoverIndicator, type CellHoverIndicator } from './hoverIndicator';
import { disposeThreeScene } from './sceneResourceDisposer';
import { bindBeachScenePointerEvents } from './scenePointerEvents';
import { soundManager } from '../../audio/soundEffects';
import { type SouvenirType } from '../souvenirs';
import { type BoardState, type WinningLine } from '../ticTacToe';
import {
  canTriggerPetReaction,
  clampDeltaTime,
  computeSouvenirSpawnBounce,
  computeTideWaveZ,
} from '../interactionGuards';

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
  public catPaws: CatPaws;
  public dog: DogCharacter;
  public boardTexture: DynamicSandBoardTexture;
  public boardPlane: THREE.Mesh;
  public cellBoxes: THREE.Mesh[] = [];
  private hoverIndicator: CellHoverIndicator;
  private emptyCells: boolean[] = Array(9).fill(true);

  private particles: SandParticle3D[] = [];
  private particleIndex = 0;

  public waveMesh: THREE.Mesh;
  public waveActive = false;
  public waveY = -6;
  public wavePhase: 'idle' | 'surging' | 'retreating' | 'done' = 'idle';
  private wavePhaseProgress = 0;
  private onTideDone?: () => void;

  public souvenirGroup: THREE.Group;
  public currentSouvenirType: SouvenirType | null = null;
  public souvenirActive = false;
  private souvenirAppearTimer = 0;

  public raycaster = new THREE.Raycaster();
  public mouse = new THREE.Vector2();
  public hoveredCell: number | null = null;
  private _isInteractive = false;
  private lastPetTimeMs: Record<'cat' | 'dog', number> = { cat: 0, dog: 0 };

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

  private onCellSelectCallback?: (cellIndex: number) => void;
  private onSouvenirSelectCallback?: (type: SouvenirType) => void;
  private onCharacterPetCallback?: (who: 'cat' | 'dog') => void;
  private cleanupEvents?: () => void;

  public isSoftwareGl: boolean;
  private animFrameId: number | null = null;
  private isDestroyed = false;
  private clock = new THREE.Clock();
  private cameraImpulseTimer = 0;

  constructor(container: HTMLElement) {
    this.container = container;

    this.isSoftwareGl = (() => {
      if (typeof window === 'undefined') return true;
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.scene = new THREE.Scene();

    const aspect = container.clientWidth / (container.clientHeight || 1);
    this.camera = new THREE.PerspectiveCamera(54, aspect, 0.1, 50);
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
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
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
    this.scene.add(boardPlane);
    this.hoverIndicator = createCellHoverIndicator(this.scene);

    this.catPaws = new CatPaws();
    this.scene.add(this.catPaws.group);

    this.dog = new DogCharacter();
    this.scene.add(this.dog.group);

    this.waveMesh = buildOceanTideWaveMesh();
    this.scene.add(this.waveMesh);

    this.souvenirGroup = new THREE.Group();
    this.scene.add(this.souvenirGroup);

    this.particles = createParticlePool3D(this.scene);
    this.boardTexture.drawGrid(1.0);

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
      isInteractive: () => this.isInteractive,
      isEmptyCell: (cell) => Boolean(this.emptyCells[cell]),
      getActiveSouvenir: () => (this.souvenirActive ? this.currentSouvenirType : null),
      onHoverCellChange: (cell) => {
        this.hoveredCell = cell;
      },
      onCellSelect: (cell) => this.onCellSelectCallback?.(cell),
      onSouvenirSelect: (type) => this.onSouvenirSelectCallback?.(type),
      onCharacterPet: (who) => {
        if (this.onCharacterPetCallback) {
          this.onCharacterPetCallback(who);
        } else {
          this.triggerCharacterPet(who);
        }
      },
      emitPropParticles: (pos) => this.emitSandParticles(pos, new THREE.Vector3(0, 1, 0), 6),
    });

    this.startLoop();
  }

  public setTimeOfDay(mode: TimeOfDay) {
    this.env.setTimeOfDay(mode);
  }

  public setBoardState(board: BoardState) {
    this.emptyCells = board.map((cell) => cell === null);
    if (this.hoveredCell !== null && !this.emptyCells[this.hoveredCell]) {
      this.hoveredCell = null;
    }
  }

  public resetAnimations() {
    this.waveActive = false;
    this.wavePhase = 'idle';
    this.wavePhaseProgress = 0;
    this.waveMesh.visible = false;
    this.onTideDone = undefined;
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
      this.emitSandParticles(new THREE.Vector3(0.32, 0.22, 0.48), new THREE.Vector3(0, 1, 0), 8);
    } else {
      this.dog.triggerPetReaction();
      soundManager.playDogBark();
      this.emitSandParticles(new THREE.Vector3(0, 0.65, -1.45), new THREE.Vector3(0, 1, 0.3), 10);
    }
  }

  public triggerWinningCelebration(line: WinningLine) {
    this.cameraImpulseTimer = 0.28;
    this.boardTexture.drawWinningLineCarve(line);
    for (const cellIdx of line) {
      const pos = this.getCellWorldPos(cellIdx);
      this.emitSandParticles(pos, new THREE.Vector3(0, 1.25, 0), 12);
    }
  }

  public getCellWorldPos(index: number): THREE.Vector3 {
    const safeIdx = Math.max(0, Math.min(8, Math.trunc(index)));
    if (this.cellBoxes[safeIdx]) {
      return this.cellBoxes[safeIdx].position.clone();
    }
    const size = 1.85;
    const { x, y } = this.boardTexture.getCellCenter(safeIdx);
    const worldX = (x / this.boardTexture.size - 0.5) * size;
    const worldZ = -0.2 + (y / this.boardTexture.size - 0.5) * size;
    return new THREE.Vector3(worldX, 0.03, worldZ);
  }

  public emitSandParticles(pos: THREE.Vector3, dir: THREE.Vector3, count = 8) {
    if (this.particles.length === 0) return;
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

      const speed = 1.2 + Math.random() * 1.8;
      p.vx = (dir.x + (Math.random() - 0.5) * 0.8) * speed;
      p.vy = (dir.y + Math.random() * 0.8) * speed;
      p.vz = (dir.z + (Math.random() - 0.5) * 0.8) * speed;
    }
  }

  public triggerCatClawMove(cellIndex: number, onComplete: () => void) {
    const worldPos = this.getCellWorldPos(cellIndex);
    this.catPaws.startDrawAnimation(cellIndex, worldPos, {
      onStroke1Progress: (p) => {
        if (p > 0.15 && p < 0.25) this.cameraImpulseTimer = Math.max(this.cameraImpulseTimer, 0.12);
        this.boardTexture.drawCatClawSlash(cellIndex, 1, p);
      },
      onStroke2Progress: (p) => {
        if (p > 0.15 && p < 0.25) this.cameraImpulseTimer = Math.max(this.cameraImpulseTimer, 0.12);
        this.boardTexture.drawCatClawSlash(cellIndex, 2, p);
      },
      onParticleEmit: (pos, dir) => this.emitSandParticles(pos, dir, 3),
      onComplete,
    });
  }

  public triggerDogMove(cellIndex: number, onComplete: () => void) {
    const worldPos = this.getCellWorldPos(cellIndex);
    this.dog.startDogMoveAnimation(worldPos, {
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
    soundManager.playTideWave();

    this.onTideDone = () => {
      this.waveActive = false;
      this.wavePhase = 'done';
      this.waveMesh.visible = false;
      this.boardTexture.clear();
      this.boardTexture.drawGrid(1.0);
      onComplete();
    };
  }

  public revealSouvenir(type: SouvenirType) {
    if (this.souvenirActive && this.currentSouvenirType === type) return;
    this.currentSouvenirType = type;
    this.souvenirActive = true;
    this.souvenirAppearTimer = 0;
    populateSouvenirGroup(this.souvenirGroup, type);
    soundManager.playSouvenirAppear();
  }

  public hideSouvenir() {
    this.souvenirActive = false;
    this.currentSouvenirType = null;
    this.souvenirGroup.clear();
    this.souvenirGroup.scale.setScalar(1);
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
    this.camera.fov = aspect < 1.0 ? 54 + (1.0 - aspect) * 16 : 54;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private startLoop() {
    const tick = () => {
      if (this.isDestroyed) return;
      const dt = clampDeltaTime(this.clock.getDelta(), 0.05);
      const totalTime = this.clock.getElapsedTime();

      if (this.cameraImpulseTimer > 0) {
        this.cameraImpulseTimer = Math.max(0, this.cameraImpulseTimer - dt);
      }
      const impulseAmp = this.cameraImpulseTimer > 0 ? this.cameraImpulseTimer * 0.09 : 0;
      const impulseX = impulseAmp > 0 ? Math.sin(totalTime * 62) * impulseAmp : 0;
      const impulseY = impulseAmp > 0 ? Math.cos(totalTime * 54) * impulseAmp : 0;

      const parallaxX =
        (this.isInteractive ? this.mouse.x * 0.055 : 0) +
        Math.sin(totalTime * 0.45) * 0.012 +
        impulseX;
      const parallaxY =
        1.22 +
        (this.isInteractive ? this.mouse.y * 0.025 : 0) +
        Math.sin(totalTime * 0.65) * 0.008 +
        impulseY;
      const camAlpha = 1 - Math.exp(-4.5 * dt);
      this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, parallaxX, camAlpha);
      this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, parallaxY, camAlpha);
      this.camera.lookAt(0, 0.32, -0.72);

      this.catPaws.update(dt, totalTime);
      this.dog.update(dt, totalTime);
      this.env.update(totalTime, dt);
      updateParticlePool3D(this.particles, dt);

      const hoverPos =
        this.isInteractive && this.hoveredCell !== null
          ? this.getCellWorldPos(this.hoveredCell)
          : null;
      this.hoverIndicator.update(hoverPos, totalTime);

      if (this.waveActive) {
        if (this.wavePhase === 'surging') {
          this.wavePhaseProgress = Math.min(1, this.wavePhaseProgress + dt / 1.85);
          this.waveY = computeTideWaveZ('surging', this.wavePhaseProgress);
          this.waveMesh.position.z = this.waveY;
          if (this.waveY > -1.5) {
            this.boardTexture.applyWash(dt * 1.8);
          }
          if (this.wavePhaseProgress >= 1) {
            this.wavePhase = 'retreating';
            this.wavePhaseProgress = 0;
          }
        } else if (this.wavePhase === 'retreating') {
          this.wavePhaseProgress = Math.min(1, this.wavePhaseProgress + dt / 2.2);
          this.waveY = computeTideWaveZ('retreating', this.wavePhaseProgress);
          this.waveMesh.position.z = this.waveY;
          if (this.wavePhaseProgress >= 1) {
            this.wavePhase = 'done';
            const cb = this.onTideDone;
            this.onTideDone = undefined;
            cb?.();
          }
        }
      }

      if (this.souvenirActive) {
        this.souvenirAppearTimer += dt;
        const bounce = computeSouvenirSpawnBounce(this.souvenirAppearTimer);
        this.souvenirGroup.position.y = 0.14 + bounce.yOffset + Math.sin(totalTime * 3.5) * 0.04;
        this.souvenirGroup.scale.setScalar(bounce.scale);
        this.souvenirGroup.rotation.y = totalTime * 0.8;
      }

      this.renderer.render(this.scene, this.camera);
      this.animFrameId = requestAnimationFrame(tick);
    };

    this.animFrameId = requestAnimationFrame(tick);
  }

  public destroy() {
    this.isDestroyed = true;
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
    }
    this.cleanupEvents?.();
    disposeThreeScene(this.scene, this.renderer, [this.boardTexture.texture]);
  }
}
