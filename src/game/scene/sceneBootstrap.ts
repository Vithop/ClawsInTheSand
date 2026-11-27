import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { type TimeOfDay } from '../../threeJSAssets/environment/beachEnvironment';
import { type SouvenirType } from '../souvenirs';
import { type TideWavePhase } from './sandEffectsController';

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
  camera.position.set(0, 1.22, 1.56);
  camera.lookAt(0, 0.32, -0.72);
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
