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
import { soundManager } from '../../audio/soundEffects';
import { type SouvenirType } from '../souvenirs';
import { type WinningLine } from '../ticTacToe';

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

  // Composed 3D Actors & Environment
  public env: BeachEnvironmentController;
  public catPaws: CatPaws;
  public dog: DogCharacter;
  public boardTexture: DynamicSandBoardTexture;
  public boardPlane: THREE.Mesh;
  public cellBoxes: THREE.Mesh[] = [];

  // 3D Particles
  private particles: SandParticle3D[] = [];
  private particleIndex = 0;

  // Ocean Tide 3D
  public waveMesh: THREE.Mesh;
  public waveActive = false;
  public waveY = -5;
  public wavePhase: 'idle' | 'surging' | 'retreating' | 'done' = 'idle';
  private onTideDone?: () => void;

  // 3D Souvenir Object
  public souvenirGroup: THREE.Group;
  public currentSouvenirType: SouvenirType | null = null;
  public souvenirActive = false;

  // Interaction
  public raycaster = new THREE.Raycaster();
  public mouse = new THREE.Vector2();
  public hoveredCell: number | null = null;
  private _isInteractive = false;
  public get isInteractive(): boolean {
    return this._isInteractive;
  }
  public set isInteractive(val: boolean) {
    this._isInteractive = val;
    if (!val && this.catPaws) {
      this.catPaws.setMouseTrackPoint(null, false);
    }
    if (!val && this.dog) {
      this.dog.setCursorLookTarget(null);
    }
  }

  private onCellSelectCallback?: (cellIndex: number) => void;
  private onSouvenirSelectCallback?: (type: SouvenirType) => void;
  private onCharacterPetCallback?: (who: 'cat' | 'dog') => void;
  private cleanupEvents?: () => void;

  // Render loop & hardware detection
  public isSoftwareGl: boolean;
  private animFrameId: number | null = null;
  private isDestroyed = false;
  private clock = new THREE.Clock();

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

    // 1. Scene & Sky
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7dd3fc);
    this.scene.fog = new THREE.Fog(0x7dd3fc, 12, 38);

    // 2. First-Person Cat Camera
    const aspect = container.clientWidth / (container.clientHeight || 1);
    this.camera = new THREE.PerspectiveCamera(54, aspect, 0.1, 50);
    this.camera.position.set(0, 1.15, 1.45);
    this.camera.lookAt(0, 0.35, -0.75);

    // 3. Renderer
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

    // 4. Composed Beach Environment (Lighting, Sand, Ocean, Waves, Palms, Crab, Seagulls)
    this.env = createBeachEnvironment(this.scene, this.isSoftwareGl);

    // 5. Sand Board System
    this.boardTexture = new DynamicSandBoardTexture();
    const { boardPlane, cellBoxes } = buildSandBoardMeshes(
      this.scene,
      this.boardTexture,
      this.isSoftwareGl
    );
    this.boardPlane = boardPlane;
    this.cellBoxes = cellBoxes;
    this.scene.add(boardPlane);

    // 6. First-Person Cat Paws & Opponent Dog
    this.catPaws = new CatPaws();
    this.scene.add(this.catPaws.group);

    this.dog = new DogCharacter();
    this.scene.add(this.dog.group);

    // 7. Ocean Tide Wave & Souvenir Group
    this.waveMesh = buildOceanTideWaveMesh();
    this.scene.add(this.waveMesh);

    this.souvenirGroup = new THREE.Group();
    this.scene.add(this.souvenirGroup);

    // 8. Particle Pool
    this.particles = createParticlePool3D(this.scene);
    this.boardTexture.drawGrid(1.0);

    this.bindEvents();
    this.startLoop();
  }

  public setTimeOfDay(mode: TimeOfDay) {
    this.env.setTimeOfDay(mode);
  }

  /**
   * Resets all active 3D animations and tide waves safely on round restart.
   */
  public resetAnimations() {
    this.waveActive = false;
    this.wavePhase = 'idle';
    this.waveMesh.visible = false;
    this.onTideDone = undefined;
    this.catPaws.resetToIdle();
    this.dog.resetToIdle();
    for (const p of this.particles) {
      p.active = false;
      p.mesh.visible = false;
    }
  }

  /**
   * Triggers an affectionate pet reaction on Whiskers or Buster with celebratory sparkles.
   */
  public triggerCharacterPet(who: 'cat' | 'dog') {
    if (who === 'cat') {
      this.catPaws.triggerHappyWave();
      soundManager.playCatMeow();
      this.emitSandParticles(new THREE.Vector3(0.32, 0.22, 0.48), new THREE.Vector3(0, 1, 0), 8);
    } else {
      this.dog.triggerPetReaction();
      soundManager.playDogBark();
      this.emitSandParticles(new THREE.Vector3(0, 0.65, -1.45), new THREE.Vector3(0, 1, 0.3), 10);
    }
  }

  /**
   * Carves the golden winning trench and bursts celebratory sparkles across the 3 winning squares.
   */
  public triggerWinningCelebration(line: WinningLine) {
    this.boardTexture.drawWinningLineCarve(line);
    for (const cellIdx of line) {
      const pos = this.getCellWorldPos(cellIdx);
      this.emitSandParticles(pos, new THREE.Vector3(0, 1.1, 0), 10);
    }
  }

  public getCellWorldPos(index: number): THREE.Vector3 {
    const safeIdx = Math.max(0, Math.min(8, index));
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
        this.boardTexture.drawCatClawSlash(cellIndex, 1, p);
      },
      onStroke2Progress: (p) => {
        this.boardTexture.drawCatClawSlash(cellIndex, 2, p);
      },
      onParticleEmit: (pos, dir) => {
        this.emitSandParticles(pos, dir, 3);
      },
      onComplete,
    });
  }

  public triggerDogMove(cellIndex: number, onComplete: () => void) {
    const worldPos = this.getCellWorldPos(cellIndex);
    this.dog.startDogMoveAnimation(worldPos, {
      onProgress: (p) => {
        this.boardTexture.drawDogMark(cellIndex, p);
      },
      onParticleEmit: (pos, dir) => {
        this.emitSandParticles(pos, dir, 4);
      },
      onComplete,
    });
  }

  public triggerTideWash(onComplete: () => void) {
    this.waveActive = true;
    this.wavePhase = 'surging';
    this.waveY = -6;
    this.waveMesh.position.z = -6;
    this.waveMesh.visible = true;
    soundManager.playTideWave();

    this.onTideDone = () => {
      this.waveActive = false;
      this.waveMesh.visible = false;
      this.boardTexture.clear();
      this.boardTexture.drawGrid(1.0);
      onComplete();
    };
  }

  public revealSouvenir(type: SouvenirType) {
    this.currentSouvenirType = type;
    this.souvenirActive = true;
    populateSouvenirGroup(this.souvenirGroup, type);
    soundManager.playSouvenirAppear();
  }

  public hideSouvenir() {
    this.souvenirActive = false;
    this.currentSouvenirType = null;
    this.souvenirGroup.clear();
  }

  private bindEvents() {
    const dom = this.renderer.domElement;

    const getCellAtPointer = (): number | null => {
      const boardHits = this.raycaster.intersectObject(this.boardPlane);
      if (boardHits.length > 0 && boardHits[0].uv) {
        const uvCell = this.boardTexture.getCellFromUV(boardHits[0].uv.x, boardHits[0].uv.y);
        if (uvCell !== null) return uvCell;
      }
      const boxHits = this.raycaster.intersectObjects(this.cellBoxes);
      if (boxHits.length > 0) {
        return boxHits[0].object.userData.cellIndex;
      }
      return null;
    };

    const sandPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const sandHitPoint = new THREE.Vector3();

    const handlePointerMove = (e: MouseEvent) => {
      const rect = dom.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.mouse, this.camera);
      this.hoveredCell = getCellAtPointer();

      const dogHits = this.raycaster.intersectObjects(this.dog.group.children, true);
      if ((this.hoveredCell !== null && this.isInteractive) || dogHits.length > 0) {
        dom.style.cursor = 'pointer';
      } else {
        dom.style.cursor = 'default';
      }

      if (this.isInteractive && this.catPaws) {
        const hit = this.raycaster.ray.intersectPlane(sandPlane, sandHitPoint);
        if (hit) {
          this.catPaws.setMouseTrackPoint(sandHitPoint, this.hoveredCell !== null);
          this.dog.setCursorLookTarget(sandHitPoint);
        } else {
          this.catPaws.setMouseTrackPoint(null, false);
          this.dog.setCursorLookTarget(null);
        }
      } else if (this.catPaws) {
        this.catPaws.setMouseTrackPoint(null, false);
        this.dog.setCursorLookTarget(null);
      }
    };

    const handlePointerLeave = () => {
      this.hoveredCell = null;
      this.catPaws?.setMouseTrackPoint(null, false);
      this.dog?.setCursorLookTarget(null);
    };

    const handlePointerDown = (e: MouseEvent) => {
      const rect = dom.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.mouse, this.camera);

      // 1. Check if souvenir clicked
      if (this.souvenirActive && this.currentSouvenirType) {
        const souvenirHits = this.raycaster.intersectObjects(this.souvenirGroup.children, true);
        if (souvenirHits.length > 0) {
          this.onSouvenirSelectCallback?.(this.currentSouvenirType);
          return;
        }
      }

      // 2. Check if Buster the dog was clicked in 3D to pet him!
      const dogHits = this.raycaster.intersectObjects(this.dog.group.children, true);
      if (dogHits.length > 0) {
        this.triggerCharacterPet('dog');
        this.onCharacterPetCallback?.('dog');
        return;
      }

      // 3. Check if board cell clicked
      if (this.isInteractive) {
        const cell = getCellAtPointer();
        if (cell !== null && this.onCellSelectCallback) {
          this.onCellSelectCallback(cell);
        }
      }
    };

    dom.addEventListener('mousemove', handlePointerMove);
    dom.addEventListener('mouseleave', handlePointerLeave);
    dom.addEventListener('mousedown', handlePointerDown);
    dom.addEventListener('pointermove', handlePointerMove);
    dom.addEventListener('pointerleave', handlePointerLeave);

    this.cleanupEvents = () => {
      dom.removeEventListener('mousemove', handlePointerMove);
      dom.removeEventListener('mouseleave', handlePointerLeave);
      dom.removeEventListener('mousedown', handlePointerDown);
      dom.removeEventListener('pointermove', handlePointerMove);
      dom.removeEventListener('pointerleave', handlePointerLeave);
    };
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
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const totalTime = this.clock.getElapsedTime();

      this.catPaws.update(dt, totalTime);
      this.dog.update(dt, totalTime);
      this.env.update(totalTime);
      updateParticlePool3D(this.particles, dt);

      if (this.waveActive) {
        if (this.wavePhase === 'surging') {
          this.waveY += dt * 3.8;
          this.waveMesh.position.z = this.waveY;
          if (this.waveY > -1.5) {
            this.boardTexture.applyWash(dt * 1.8);
          }
          if (this.waveY >= 1.8) {
            this.wavePhase = 'retreating';
          }
        } else if (this.wavePhase === 'retreating') {
          this.waveY -= dt * 2.8;
          this.waveMesh.position.z = this.waveY;
          if (this.waveY <= -6.0) {
            this.wavePhase = 'done';
            const cb = this.onTideDone;
            this.onTideDone = undefined;
            cb?.();
          }
        }
      }

      if (this.souvenirActive) {
        this.souvenirGroup.position.y = 0.14 + Math.sin(totalTime * 3.5) * 0.04;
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
    this.renderer.dispose();
    if (this.renderer.domElement && this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
