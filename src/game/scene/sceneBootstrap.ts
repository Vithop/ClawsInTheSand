import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DogCharacter } from '../../threeJSAssets/characters/dog/dogCharacter';
import { TaboonPlayerController } from '../../threeJSAssets/characters/taboon/taboonPlayerController';
import {
  createBeachEnvironment,
  type BeachEnvironmentController,
  type TimeOfDay,
} from '../../threeJSAssets/environment/beachEnvironment';
import { COVE_PALM_TREES } from '../../threeJSAssets/environment/beachProps';
import {
  SAND_BOARD_CELL_SIZE,
  SAND_BOARD_CENTER_Z,
  SAND_BOARD_SIZE,
  buildSandBoardMeshes,
} from '../../threeJSAssets/environment/sandBoardMeshes';
import { freezeStaticTransform } from '../../threeJSAssets/shared/geometryBatcher';
import {
  DynamicSandBoardTexture,
  createSandTexture,
} from '../../threeJSAssets/textures/beachTextures';
import { type FpPostureState } from '../fpMovementPhysics';
import { createCellHoverIndicator } from './hoverIndicator';
import { bindBeachScenePointerEvents } from './scenePointerEvents';
import { type SouvenirType } from '../souvenirs';
import {
  BOARD_CAMERA_NEUTRAL_LOOK_AT,
  BOARD_CAMERA_NEUTRAL_POS,
  type BoardOrbitController,
} from './boardOrbitController';
import { FirstPersonCatController, type ObstacleCollider } from './firstPersonCatController';
import { IslandRuntimeController } from './islandRuntimeController';
import { SandEffectsController, type TideWavePhase } from './sandEffectsController';
import {
  type ClawsTelemetryHandle,
  type SceneTelemetrySnapshot,
  type SceneTelemetryTracker,
} from './sceneTelemetry';
import { SouvenirSceneController } from './souvenirSceneController';

export type CameraMode = 'menu' | 'board' | 'firstPersonCat';

export interface BeachSceneDebugState {
  isDestroyed: boolean;
  isSoftwareGl: boolean;
  cameraMode: CameraMode;
  timeOfDay: TimeOfDay;
  isInteractive: boolean;
  hoveredCell: number | null;
  waveActive: boolean;
  wavePhase: TideWavePhase;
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

export function detectSoftwareGl(): boolean {
  if (typeof window === 'undefined') return false;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const gpu = String(
    gl.getParameter(
      gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL || gl.RENDERER
    )
  );
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export function createBeachSceneCore(
  container: HTMLElement,
  isSoftwareGl: boolean
): {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
} {
  const scene = new THREE.Scene();
  const aspect = container.clientWidth / (container.clientHeight || 1);
  const camera = new THREE.PerspectiveCamera(54, aspect, 0.1, 100);
  camera.position.copy(BOARD_CAMERA_NEUTRAL_POS);
  camera.lookAt(BOARD_CAMERA_NEUTRAL_LOOK_AT);
  scene.add(camera);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  container.appendChild(renderer.domElement);

  const roomEnv = new RoomEnvironment();
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;
  roomEnv.dispose();
  pmremGenerator.dispose();

  return { scene, camera, renderer };
}

export function initBeachSceneWorld(
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  isSoftwareGl: boolean,
  onEmitSand: (pos: THREE.Vector3, dir: THREE.Vector3, count: number) => void
) {
  const env = createBeachEnvironment(scene, isSoftwareGl);
  const boardTexture = new DynamicSandBoardTexture();
  const { boardPlane, cellBoxes } = buildSandBoardMeshes(scene, boardTexture, isSoftwareGl);
  applySandBoardBumpTexture(boardPlane, env.sandBumpMap);
  scene.add(boardPlane);
  freezeStaticTransform(boardPlane);
  boardTexture.drawGrid(1.0);

  const hoverIndicator = createCellHoverIndicator(scene, SAND_BOARD_CELL_SIZE);
  const catPaws = new TaboonPlayerController();
  const dog = new DogCharacter();
  scene.add(catPaws.group, dog.group);

  const souvenirs = new SouvenirSceneController(scene);
  const sandEffects = new SandEffectsController(scene);
  const island = new IslandRuntimeController(scene, camera, env, isSoftwareGl, onEmitSand);

  return {
    env,
    boardTexture,
    boardPlane,
    cellBoxes,
    hoverIndicator,
    catPaws,
    dog,
    souvenirs,
    sandEffects,
    island,
  };
}

export function createBeachFirstPersonCat(params: {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  domElement: HTMLElement;
  dogGroup: THREE.Object3D;
  env: BeachEnvironmentController;
  island: IslandRuntimeController;
  onScratchEmit: (pos: THREE.Vector3, dir: THREE.Vector3) => void;
  onPostureChange: (posture: FpPostureState | null) => void;
}): FirstPersonCatController {
  return new FirstPersonCatController({
    scene: params.scene,
    camera: params.camera,
    domElement: params.domElement,
    colliders: buildDefaultFpColliders(
      params.dogGroup,
      params.env,
      params.island.getObstacleColliders()
    ),
    onScratchEmit: params.onScratchEmit,
    onPostureChange: params.onPostureChange,
  });
}

export function registerScenePointerHandlers(params: {
  dom: HTMLElement;
  camera: THREE.PerspectiveCamera;
  raycaster: THREE.Raycaster;
  mouse: THREE.Vector2;
  boardPlane: THREE.Mesh;
  cellBoxes: THREE.Mesh[];
  boardTexture: DynamicSandBoardTexture;
  catPaws: TaboonPlayerController;
  dog: DogCharacter;
  env: BeachEnvironmentController;
  souvenirGroup: THREE.Group;
  isInteractiveBoard: () => boolean;
  getCameraMode: () => CameraMode;
  isEmptyCell: (cell: number) => boolean;
  getActiveSouvenir: () => SouvenirType | null;
  onHoverCellChange: (cell: number | null) => void;
  onCellSelect: (cell: number) => void;
  onSouvenirSelect: (type: SouvenirType) => void;
  onCharacterPet: (who: 'cat' | 'dog') => void;
  emitPropParticles: (pos: THREE.Vector3) => void;
}): () => void {
  return bindBeachScenePointerEvents({
    dom: params.dom,
    camera: params.camera,
    raycaster: params.raycaster,
    mouse: params.mouse,
    boardPlane: params.boardPlane,
    cellBoxes: params.cellBoxes,
    boardTexture: params.boardTexture,
    catPaws: params.catPaws,
    dog: params.dog,
    env: params.env,
    souvenirGroup: params.souvenirGroup,
    isInteractive: params.isInteractiveBoard,
    getCameraMode: params.getCameraMode,
    isEmptyCell: params.isEmptyCell,
    getActiveSouvenir: params.getActiveSouvenir,
    onHoverCellChange: params.onHoverCellChange,
    onCellSelect: params.onCellSelect,
    onSouvenirSelect: params.onSouvenirSelect,
    onCharacterPet: params.onCharacterPet,
    emitPropParticles: params.emitPropParticles,
  });
}

export function applySandBoardBumpTexture(
  boardPlane: THREE.Mesh,
  sharedBumpMap?: THREE.Texture
): void {
  let bumpMap = sharedBumpMap;
  if (!bumpMap) {
    const generated = createSandTexture(512);
    generated.colorMap.dispose();
    bumpMap = generated.bumpMap;
  }
  const boardMat = boardPlane.material as THREE.MeshStandardMaterial;
  boardMat.bumpMap = bumpMap;
  boardMat.bumpScale = 0.04;
  boardMat.roughness = 0.88;
  boardMat.metalness = 0.02;
  boardMat.needsUpdate = true;
}

export function buildDefaultFpColliders(
  dogGroup: THREE.Object3D,
  env: BeachEnvironmentController,
  islandColliders: ObstacleCollider[]
): ObstacleCollider[] {
  return [
    { id: 'dog', getPosition: (out) => out.copy(dogGroup.position), radius: 0.34 },
    {
      id: 'beachBall',
      getPosition: (out) => out.copy(env.props.beachBall.position),
      radius: 0.32,
      clearanceHeight: 0.34,
    },
    { id: 'sandcastle', getPosition: (out) => out.set(1.24, 0, -1.18), radius: 0.48 },
    {
      id: 'crab',
      getPosition: (out) => out.copy(env.crabGroup.position),
      radius: 0.24,
      clearanceHeight: 0.18,
    },
    ...COVE_PALM_TREES.map(([px, pz], idx) => ({
      id: `cove_palm_${idx}`,
      getPosition: (out: THREE.Vector3) => out.set(px, 0, pz),
      radius: 0.44,
    })),
    ...islandColliders,
  ];
}

export function computeResponsiveBoardFov(aspect: number): number {
  if (aspect >= 1.0) return 54;
  const minHFovRad = THREE.MathUtils.degToRad(60);
  const vFovRad = 2 * Math.atan(Math.tan(minHFovRad / 2) / Math.max(aspect, 0.35));
  return THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(vFovRad), 54, 96);
}

export function registerTelemetryHandle(
  telemetry: SceneTelemetryTracker,
  getSnapshot: () => SceneTelemetrySnapshot
): ClawsTelemetryHandle | undefined {
  if (typeof window === 'undefined') return undefined;
  const handle: ClawsTelemetryHandle = {
    getSnapshot,
    resetSamples: () => telemetry.resetSamples(),
  };
  window.__CLAWS_TELEMETRY__ = handle;
  return handle;
}

export function transitionCameraMode(params: {
  prevMode: CameraMode;
  mode: CameraMode;
  aspect: number;
  camera: THREE.PerspectiveCamera;
  orbit: BoardOrbitController;
  fpCat: FirstPersonCatController;
  catPaws: TaboonPlayerController;
  dog: DogCharacter;
  island: IslandRuntimeController;
  onClearHover: () => void;
  onResizeBoard: () => void;
}): void {
  const { prevMode, mode, aspect, camera, orbit, fpCat, catPaws, dog, island } = params;
  if (mode === 'menu') {
    orbit.stopDrag();
    fpCat.deactivate();
    params.onClearHover();
    catPaws.setMouseTrackPoint(null, false);
    dog.setCursorLookTarget(null);
    catPaws.group.visible = false;
    island.sandMenu.setActive(true, camera, aspect);
  } else if (mode === 'firstPersonCat') {
    island.sandMenu.setActive(false, camera, aspect);
    orbit.stopDrag();
    params.onClearHover();
    catPaws.setMouseTrackPoint(null, false);
    dog.setCursorLookTarget(null);
    catPaws.group.visible = false;
    fpCat.activate(prevMode === 'menu');
  } else {
    island.sandMenu.setActive(false, camera, aspect);
    fpCat.deactivate();
    catPaws.group.visible = true;
    orbit.resetToNeutral();
    params.onResizeBoard();
    if (prevMode === 'firstPersonCat') {
      // Smoothly zoom from Taboon's free-roam stance into the cat-sized sand board
      island.glideCameraTo(
        camera,
        {
          position: BOARD_CAMERA_NEUTRAL_POS.clone(),
          lookAt: BOARD_CAMERA_NEUTRAL_LOOK_AT.clone(),
          fov: computeResponsiveBoardFov(aspect),
        },
        0.42
      );
    } else {
      camera.position.copy(BOARD_CAMERA_NEUTRAL_POS);
      camera.lookAt(BOARD_CAMERA_NEUTRAL_LOOK_AT);
    }
  }
}

export function computeCellWorldPos(
  index: number,
  cellBoxes: THREE.Mesh[],
  boardTexture: { size: number; getCellCenter: (idx: number) => { x: number; y: number } },
  out: THREE.Vector3
): THREE.Vector3 {
  const safeIdx = Math.max(0, Math.min(8, Math.trunc(index)));
  if (cellBoxes[safeIdx]) return out.copy(cellBoxes[safeIdx].position);
  const size = SAND_BOARD_SIZE;
  const { x, y } = boardTexture.getCellCenter(safeIdx);
  return out.set(
    (x / boardTexture.size - 0.5) * size,
    0.03,
    SAND_BOARD_CENTER_Z + (y / boardTexture.size - 0.5) * size
  );
}

export function stepBeachSceneFrame(params: {
  dt: number;
  totalTime: number;
  cameraMode: CameraMode;
  isInteractive: boolean;
  hoveredCell: number | null;
  viewportWidth: number;
  viewportHeight: number;
  camera: THREE.PerspectiveCamera;
  mouse: THREE.Vector2;
  orbit: BoardOrbitController;
  fpCat: FirstPersonCatController;
  fpPosTmp: THREE.Vector3;
  island: IslandRuntimeController;
  catPaws: TaboonPlayerController;
  dog: DogCharacter;
  env: BeachEnvironmentController;
  sandEffects: SandEffectsController;
  boardTexture: Parameters<SandEffectsController['update']>[2];
  hoverIndicator: { stepSmooth: (target: THREE.Vector3 | null, dt: number, t: number) => void };
  souvenirs: SouvenirSceneController;
  getCellWorldPos: (idx: number) => THREE.Vector3;
  isDestroyed: () => boolean;
  emitSandParticles: (pos: THREE.Vector3, dir: THREE.Vector3, count?: number) => void;
}): void {
  const { dt, totalTime, cameraMode, camera, orbit, fpCat, island, catPaws, dog, env } = params;
  if (cameraMode === 'board' && !island.cameraGlide.isGliding()) {
    orbit.updateCamera(camera, dt, totalTime, params.mouse, params.isInteractive);
  }

  fpCat.update(dt, totalTime);
  island.update(
    camera,
    dt,
    totalTime,
    cameraMode === 'firstPersonCat',
    fpCat.getPosition(params.fpPosTmp),
    params.viewportWidth / (params.viewportHeight || 1)
  );
  catPaws.update(dt, totalTime);
  dog.update(dt, totalTime);
  env.update(totalTime, dt);
  params.sandEffects.update(dt, env, params.boardTexture);

  const hoverTarget =
    cameraMode === 'board' && params.isInteractive && params.hoveredCell !== null
      ? params.getCellWorldPos(params.hoveredCell)
      : null;
  params.hoverIndicator.stepSmooth(hoverTarget, dt, totalTime);

  params.souvenirs.update(dt, totalTime, camera, params.isDestroyed, params.emitSandParticles);
}

export function projectWorldPointToScreen(
  point: THREE.Vector3,
  camera: THREE.PerspectiveCamera,
  viewportWidth: number,
  viewportHeight: number,
  out: { x: number; y: number }
): boolean {
  if (viewportWidth <= 0 || viewportHeight <= 0) return false;
  point.project(camera);
  out.x = (point.x * 0.5 + 0.5) * viewportWidth;
  out.y = (-point.y * 0.5 + 0.5) * viewportHeight;
  return point.z < 1;
}

export function buildBeachSceneDebugState(params: {
  isDestroyed: boolean;
  isSoftwareGl: boolean;
  cameraMode: CameraMode;
  timeOfDay: TimeOfDay;
  isInteractive: boolean;
  hoveredCell: number | null;
  totalElapsedTime: number;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  sandEffects: SandEffectsController;
  souvenirs: SouvenirSceneController;
}): BeachSceneDebugState {
  const round3 = (n: number) => Math.round(n * 1000) / 1000;
  const { camera, renderer, sandEffects, souvenirs } = params;
  return {
    isDestroyed: params.isDestroyed,
    isSoftwareGl: params.isSoftwareGl,
    cameraMode: params.cameraMode,
    timeOfDay: params.timeOfDay,
    isInteractive: params.isInteractive,
    hoveredCell: params.hoveredCell,
    waveActive: sandEffects.waveActive,
    wavePhase: sandEffects.wavePhase,
    waveY: round3(sandEffects.waveY),
    currentSouvenirType: souvenirs.currentType,
    souvenirActive: souvenirs.active,
    souvenirAttachedToMouth: souvenirs.attachedToMouth,
    isEatingSouvenir: souvenirs.isEating,
    kittenEscapeActive: souvenirs.kittenEscapeActive,
    totalElapsedTime: round3(params.totalElapsedTime),
    cameraPosition: [
      round3(camera.position.x),
      round3(camera.position.y),
      round3(camera.position.z),
    ],
    cameraFov: round3(camera.fov),
    souvenirPosition: [
      round3(souvenirs.group.position.x),
      round3(souvenirs.group.position.y),
      round3(souvenirs.group.position.z),
    ],
    souvenirVisible: souvenirs.group.visible,
    rendererSize: {
      width: renderer.domElement.width,
      height: renderer.domElement.height,
    },
  };
}
