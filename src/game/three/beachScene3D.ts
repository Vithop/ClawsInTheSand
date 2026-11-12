import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CatPaws } from './catPaws';
import { DogCharacter } from './dogCharacter';
import { createSandTexture, DynamicSandBoardTexture } from './beachTextures';
import { soundManager } from '../../audio/soundEffects';
import { type SouvenirType } from '../souvenirs';
import { type Player, type WinningLine } from '../ticTacToe';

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

  // 3D Actors & Systems
  public catPaws: CatPaws;
  public dog: DogCharacter;
  public boardTexture: DynamicSandBoardTexture;
  public boardPlane: THREE.Mesh;
  public cellBoxes: THREE.Mesh[] = [];

  // 3D Particles
  private particles: SandParticle3D[] = [];
  private particleIndex = 0;

  // Rolling Ocean Waves 3D
  public rollingWaveMeshes: {
    waveGroup: THREE.Group;
    foamMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    baseZ: number;
    baseY: number;
    amplitude: number;
    speed: number;
    phase: number;
  }[] = [];

  // Ocean Tide 3D
  public waveMesh: THREE.Mesh;
  public waveActive = false;
  public waveY = -5; // Z position of wave in beach space
  public wavePhase: 'idle' | 'surging' | 'retreating' | 'done' = 'idle';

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
  }
  private onCellSelectCallback?: (cellIndex: number) => void;
  private onSouvenirSelectCallback?: (type: SouvenirType) => void;
  private cleanupEvents?: () => void;

  // Render loop & hardware detection
  public isSoftwareGl: boolean;
  private animFrameId: number | null = null;
  private isDestroyed = false;
  private clock = new THREE.Clock();

  constructor(container: HTMLElement) {
    this.container = container;

    // Detect software WebGL as per Three.js skill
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

    // 1. Scene & Environment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7dd3fc); // Tropical clear sky
    this.scene.fog = new THREE.Fog(0x7dd3fc, 12, 38);

    // 2. Camera: Cat's First-Person Perspective looking down at sand board & across to dog!
    const aspect = container.clientWidth / (container.clientHeight || 1);
    this.camera = new THREE.PerspectiveCamera(54, aspect, 0.1, 50);
    // Positioned at cat's eye level: paws visible in foreground, board in center, Buster dog across
    this.camera.position.set(0, 1.15, 1.45);
    this.camera.lookAt(0, 0.35, -0.75);

    // 3. Renderer with PBR setup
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

    // Studio Environment Reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // 4. Lighting Rig
    this.setupLighting();

    // 5. Environment (Sand Ground, Palm Trees, Ocean Backdrop)
    this.setupEnvironment();

    // 6. Sand Board System
    this.boardTexture = new DynamicSandBoardTexture();
    const { boardPlane, cellBoxes } = this.createBoardMesh();
    this.boardPlane = boardPlane;
    this.cellBoxes = cellBoxes;
    this.scene.add(boardPlane);

    // 7. First-Person Cat Paws & Opponent Dog
    this.catPaws = new CatPaws();
    this.scene.add(this.catPaws.group);

    this.dog = new DogCharacter();
    this.scene.add(this.dog.group);

    // 8. Ocean Wave Mesh
    this.waveMesh = this.createOceanWaveMesh();
    this.scene.add(this.waveMesh);

    // 9. Souvenir Group
    this.souvenirGroup = new THREE.Group();
    this.scene.add(this.souvenirGroup);

    // 10. Particle Pool
    this.setupParticles();

    // Initial board draw
    this.boardTexture.drawGrid(1.0);

    // Event Listeners
    this.bindEvents();
    this.startLoop();
  }

  private setupLighting() {
    // Warm Sun Directional Light
    const sunLight = new THREE.DirectionalLight(0xfff7ed, 1.8);
    sunLight.position.set(3, 7, 4);
    sunLight.castShadow = !this.isSoftwareGl;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 16;
    sunLight.shadow.camera.left = -3;
    sunLight.shadow.camera.right = 3;
    sunLight.shadow.camera.top = 3;
    sunLight.shadow.camera.bottom = -3;
    sunLight.shadow.bias = -0.0005;
    this.scene.add(sunLight);

    // Cool Sky / Warm Sand Fill
    const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0xfde047, 0.85);
    this.scene.add(hemiLight);
  }

  private setupEnvironment() {
    const { colorMap, bumpMap } = createSandTexture(512);

    // Beach sand ground plane - large for full-screen immersion
    const groundGeo = new THREE.PlaneGeometry(60, 60, 2, 2);
    const groundMat = new THREE.MeshStandardMaterial({
      map: colorMap,
      bumpMap: bumpMap,
      bumpScale: 0.03,
      roughness: 0.88,
      metalness: 0.02,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    ground.receiveShadow = !this.isSoftwareGl;
    this.scene.add(ground);

    // Vibrant Ocean Water Plane (starts right behind Buster at z = -2.6, extending out to horizon)
    const oceanGeo = new THREE.PlaneGeometry(90, 45);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7, // Vibrant tropical turquoise sea
      roughness: 0.18,
      metalness: 0.35,
    });
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, 0.015, -25); // Covers z = -2.5 to z = -47.5
    this.scene.add(ocean);

    // Ocean Shoreline Gentle Foam Wash at the water's edge right behind Buster
    const shoreFoamGeo = new THREE.PlaneGeometry(90, 0.85);
    const shoreFoamMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.7,
      transparent: true,
      opacity: 0.9,
    });
    const shoreFoam = new THREE.Mesh(shoreFoamGeo, shoreFoamMat);
    shoreFoam.rotation.x = -Math.PI / 2;
    shoreFoam.position.set(0, 0.02, -2.6);
    this.scene.add(shoreFoam);

    // 3 Animated Rolling Ocean Waves with Swell Ridges and White Foam Crests
    const waveConfigs = [
      { z: -3.3, y: 0.06, height: 0.18, width: 60, speed: 1.8, phase: 0 },
      { z: -5.4, y: 0.09, height: 0.26, width: 70, speed: 1.5, phase: 1.8 },
      { z: -8.2, y: 0.12, height: 0.34, width: 80, speed: 1.2, phase: 3.5 },
    ];

    this.rollingWaveMeshes = [];

    waveConfigs.forEach((cfg) => {
      const waveGroup = new THREE.Group();
      waveGroup.position.set(0, cfg.y, cfg.z);

      // Swell body: Rounded cylindrical ridge with turquoise gradient
      const swellGeo = new THREE.CylinderGeometry(cfg.height, cfg.height * 1.4, cfg.width, 16, 1, false, 0, Math.PI);
      const swellMat = new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        roughness: 0.22,
        metalness: 0.28,
      });
      const swellMesh = new THREE.Mesh(swellGeo, swellMat);
      swellMesh.rotation.z = Math.PI / 2; // Lie horizontally across the beach
      swellMesh.rotation.x = Math.PI * 0.45; // Curved surface facing player cat
      waveGroup.add(swellMesh);

      // White seafoam crest along the top edge of the swell
      const foamGeo = new THREE.CylinderGeometry(cfg.height * 0.35, cfg.height * 0.45, cfg.width, 10);
      const foamMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.6,
        transparent: true,
        opacity: 0.92,
      });
      const foamMesh = new THREE.Mesh(foamGeo, foamMat);
      foamMesh.rotation.z = Math.PI / 2;
      foamMesh.position.set(0, cfg.height * 0.85, 0.08);
      waveGroup.add(foamMesh);

      this.scene.add(waveGroup);

      this.rollingWaveMeshes.push({
        waveGroup,
        foamMesh,
        baseZ: cfg.z,
        baseY: cfg.y,
        amplitude: cfg.height * 0.6,
        speed: cfg.speed,
        phase: cfg.phase,
      });
    });

    // Decorative Palm Trees across the beach flanks
    this.addPalmTree(-3.8, -4.2);
    this.addPalmTree(-6.5, -5.5);
    this.addPalmTree(3.8, -4.5);
    this.addPalmTree(6.5, -5.8);
  }

  private addPalmTree(x: number, z: number) {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);

    // Curved Trunk
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 4.5, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.set(0, 2.2, 0);
    trunk.rotation.z = x > 0 ? -0.15 : 0.15;
    tree.add(trunk);

    // Palm Fronds
    const frondMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
    for (let i = 0; i < 7; i++) {
      const frondGeo = new THREE.ConeGeometry(0.45, 2.2, 4);
      frondGeo.scale(1.2, 1, 0.2);
      const frond = new THREE.Mesh(frondGeo, frondMat);
      const angle = (i / 7) * Math.PI * 2;
      frond.position.set(Math.cos(angle) * 0.8, 4.4, Math.sin(angle) * 0.8);
      frond.rotation.set(Math.sin(angle) * 0.8, angle, Math.cos(angle) * 0.8);
      tree.add(frond);
    }

    this.scene.add(tree);
  }

  private createBoardMesh(): { boardPlane: THREE.Mesh; cellBoxes: THREE.Mesh[] } {
    const size = 1.85;
    const geo = new THREE.PlaneGeometry(size, size);
    const mat = new THREE.MeshStandardMaterial({
      map: this.boardTexture.texture,
      transparent: true,
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const boardPlane = new THREE.Mesh(geo, mat);
    boardPlane.rotation.x = -Math.PI / 2;
    boardPlane.position.set(0, 0.02, -0.2); // Tilted flat on sand in front of cat
    boardPlane.receiveShadow = !this.isSoftwareGl;

    // 9 Invisible Raycast Hitboxes for the cells, matching DynamicSandBoardTexture 100%
    const cellBoxes: THREE.Mesh[] = [];
    const step = ((this.boardTexture.size - DynamicSandBoardTexture.PADDING * 2) / 3 / this.boardTexture.size) * size;
    const hitGeo = new THREE.BoxGeometry(step * 0.96, 0.1, step * 0.96);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    for (let i = 0; i < 9; i++) {
      const { x, y } = this.boardTexture.getCellCenter(i);
      const worldX = boardPlane.position.x + (x / this.boardTexture.size - 0.5) * size;
      const worldZ = boardPlane.position.z + (y / this.boardTexture.size - 0.5) * size;

      const box = new THREE.Mesh(hitGeo, hitMat);
      box.position.set(worldX, 0.05, worldZ);
      box.userData = { cellIndex: i };
      this.scene.add(box);
      cellBoxes.push(box);
    }

    return { boardPlane, cellBoxes };
  }

  /**
   * Returns world 3D position of a given cell index (0 to 8)
   */
  public getCellWorldPos(index: number): THREE.Vector3 {
    if (this.cellBoxes[index]) {
      return this.cellBoxes[index].position.clone();
    }
    const size = 1.85;
    const { x, y } = this.boardTexture.getCellCenter(index);
    const worldX = (x / this.boardTexture.size - 0.5) * size;
    const worldZ = -0.2 + (y / this.boardTexture.size - 0.5) * size;
    return new THREE.Vector3(worldX, 0.03, worldZ);
  }

  private createOceanWaveMesh(): THREE.Mesh {
    const waveGeo = new THREE.PlaneGeometry(12, 4, 32, 8);
    const waveMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      roughness: 0.1,
      metalness: 0.2,
    });
    const wave = new THREE.Mesh(waveGeo, waveMat);
    wave.rotation.x = -Math.PI / 2;
    wave.position.set(0, 0.06, -7);
    wave.visible = false;
    return wave;
  }

  private setupParticles() {
    const geo = new THREE.SphereGeometry(0.018, 6, 6);
    const colors = [0xdfb872, 0xc99f57, 0xfde68a, 0xffedd5];

    for (let i = 0; i < 50; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: colors[i % colors.length],
        roughness: 0.9,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);

      this.particles.push({
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.6,
        active: false,
      });
    }
  }

  public emitSandParticles(pos: THREE.Vector3, dir: THREE.Vector3, count = 8) {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleIndex];
      this.particleIndex = (this.particleIndex + 1) % this.particles.length;

      p.active = true;
      p.life = 0;
      p.maxLife = 0.35 + Math.random() * 0.3;
      p.mesh.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 0.08, 0, (Math.random() - 0.5) * 0.08));
      p.mesh.visible = true;

      const speed = 1.2 + Math.random() * 1.8;
      p.vx = (dir.x + (Math.random() - 0.5) * 0.8) * speed;
      p.vy = (dir.y + Math.random() * 0.8) * speed;
      p.vz = (dir.z + (Math.random() - 0.5) * 0.8) * speed;
    }
  }

  /**
   * Triggers the player cat lifting its paw and drawing the X in the sand!
   */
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

  /**
   * Triggers Buster the dog lifting his paw and gouging the sand!
   */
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

  /**
   * Ocean tide surges forward across the sand, washes away the board, and recedes
   */
  public triggerTideWash(onComplete: () => void) {
    this.waveActive = true;
    this.wavePhase = 'surging';
    this.waveY = -6;
    this.waveMesh.position.z = -6;
    this.waveMesh.visible = true;
    soundManager.playTideWave();

    const checkComplete = () => {
      this.waveActive = false;
      this.waveMesh.visible = false;
      this.boardTexture.clear();
      this.boardTexture.drawGrid(1.0);
      onComplete();
    };

    // Stored for tick loop
    (this as unknown as { onTideDone: () => void }).onTideDone = checkComplete;
  }

  /**
   * Spawns the 3D souvenir left behind on the wet sand
   */
  public revealSouvenir(type: SouvenirType) {
    this.currentSouvenirType = type;
    this.souvenirActive = true;
    this.souvenirGroup.clear();
    this.souvenirGroup.position.set(0, 0.15, -0.2); // Center of board in 3D!

    if (type === 'fish') {
      // 3D Fresh Fish
      const fishBody = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.6 })
      );
      fishBody.scale.set(1.4, 0.65, 0.45);
      this.souvenirGroup.add(fishBody);

      // Tail Fin
      const tail = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.3, 4),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3 })
      );
      tail.position.set(-0.35, 0, 0);
      tail.rotation.z = Math.PI / 2;
      this.souvenirGroup.add(tail);

      // Cute eye
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.035, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x111827 })
      );
      eye.position.set(0.2, 0.05, 0.12);
      this.souvenirGroup.add(eye);
    } else if (type === 'kitten') {
      // 3D Kitten curled in an ivory seashell!
      const shell = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 16, 16),
        new THREE.MeshStandardMaterial({ color: 0xffedd5, roughness: 0.4, metalness: 0.2 })
      );
      shell.scale.set(1.2, 0.5, 1.2);
      this.souvenirGroup.add(shell);

      // Kitten head
      const kittenHead = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 12, 12),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.85 })
      );
      kittenHead.position.set(0, 0.12, 0);
      this.souvenirGroup.add(kittenHead);

      // Kitten ears
      [-0.08, 0.08].forEach((kx) => {
        const kEar = new THREE.Mesh(
          new THREE.ConeGeometry(0.04, 0.08, 4),
          new THREE.MeshStandardMaterial({ color: 0xd97706 })
        );
        kEar.position.set(kx, 0.22, 0);
        this.souvenirGroup.add(kEar);
      });
    } else {
      // 3D Savory Dog Bone
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 0.4, 8),
        new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.5 })
      );
      shaft.rotation.z = Math.PI / 2;
      this.souvenirGroup.add(shaft);

      // 4 Knobs on ends
      [-0.2, 0.2].forEach((bx) => {
        [-0.05, 0.05].forEach((by) => {
          const knob = new THREE.Mesh(
            new THREE.SphereGeometry(0.065, 8, 8),
            new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.5 })
          );
          knob.position.set(bx, by, 0);
          this.souvenirGroup.add(knob);
        });
      });
    }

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
      // 1. First priority: intersect the visual boardPlane directly and query UV
      const boardHits = this.raycaster.intersectObject(this.boardPlane);
      if (boardHits.length > 0 && boardHits[0].uv) {
        const uvCell = this.boardTexture.getCellFromUV(boardHits[0].uv.x, boardHits[0].uv.y);
        if (uvCell !== null) return uvCell;
      }
      // 2. Fallback: check 3D hitboxes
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
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.mouse, this.camera);
      this.hoveredCell = getCellAtPointer();

      if (this.hoveredCell !== null && this.isInteractive) {
        dom.style.cursor = 'pointer';
      } else {
        dom.style.cursor = 'default';
      }

      // Fluidly track the player cat's paw/hand towards mouse position across the sand
      if (this.isInteractive && this.catPaws) {
        const hit = this.raycaster.ray.intersectPlane(sandPlane, sandHitPoint);
        if (hit) {
          this.catPaws.setMouseTrackPoint(sandHitPoint, this.hoveredCell !== null);
        } else {
          this.catPaws.setMouseTrackPoint(null, false);
        }
      } else if (this.catPaws) {
        this.catPaws.setMouseTrackPoint(null, false);
      }
    };

    const handlePointerLeave = () => {
      this.hoveredCell = null;
      if (this.catPaws) {
        this.catPaws.setMouseTrackPoint(null, false);
      }
    };

    const handlePointerDown = (e: MouseEvent) => {
      const rect = dom.getBoundingClientRect();
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.mouse, this.camera);

      // Check if souvenir clicked
      if (this.souvenirActive && this.currentSouvenirType) {
        const souvenirHits = this.raycaster.intersectObjects(this.souvenirGroup.children, true);
        if (souvenirHits.length > 0) {
          if (this.onSouvenirSelectCallback) {
            this.onSouvenirSelectCallback(this.currentSouvenirType);
          }
          return;
        }
      }

      // Check if board cell clicked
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

  public resize(w: number, h: number) {
    const aspect = w / (h || 1);
    this.camera.aspect = aspect;
    if (aspect < 1.0) {
      // In portrait/narrow screens, increase vertical FOV slightly so paws and board remain visible
      this.camera.fov = 54 + (1.0 - aspect) * 16;
    } else {
      this.camera.fov = 54;
    }
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private startLoop() {
    const tick = () => {
      if (this.isDestroyed) return;
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const totalTime = this.clock.getElapsedTime();

      // Update 3D Actors
      this.catPaws.update(dt, totalTime);
      this.dog.update(dt, totalTime);

      // Update 3D Particles
      for (const p of this.particles) {
        if (!p.active) continue;
        p.life += dt;
        p.vy -= 4.2 * dt; // Gravity
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;

        if (p.mesh.position.y < 0.015) {
          p.mesh.position.y = 0.015;
          p.vx *= 0.5;
          p.vz *= 0.5;
        }

        if (p.life >= p.maxLife) {
          p.active = false;
          p.mesh.visible = false;
        }
      }

      // Update Rolling Ocean Waves behind Buster
      for (const w of this.rollingWaveMeshes) {
        const cycle = totalTime * w.speed + w.phase;
        // Bob vertically
        w.waveGroup.position.y = w.baseY + Math.sin(cycle) * w.amplitude;
        // Surge forward/back slightly in beach depth
        w.waveGroup.position.z = w.baseZ + Math.cos(cycle) * (w.amplitude * 0.9);
        // Tilt swell face with the crest surge
        w.waveGroup.rotation.x = Math.sin(cycle) * 0.12;
        // Pulse foam crest brightness/opacity
        w.foamMesh.material.opacity = 0.82 + Math.sin(cycle * 1.5) * 0.15;
      }

      // Update Ocean Tide Wave
      if (this.waveActive) {
        if (this.wavePhase === 'surging') {
          this.waveY += dt * 3.8;
          this.waveMesh.position.z = this.waveY;

          // Wash over board texture as wave rolls across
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
            const cb = (this as unknown as { onTideDone?: () => void }).onTideDone;
            if (cb) cb();
          }
        }
      }

      // Bobbing Souvenir animation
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
