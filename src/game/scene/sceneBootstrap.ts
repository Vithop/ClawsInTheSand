import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const SOFTWARE_GL_REGEX = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i;

export interface SceneBootstrapResult {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  hemiLight: THREE.HemisphereLight;
  sunLight: THREE.DirectionalLight;
  envRenderTarget: THREE.WebGLRenderTarget | null;
  isSoftwareGl: boolean;
  detachContextListeners: () => void;
}

export function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const rendererStr = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '');
      if (SOFTWARE_GL_REGEX.test(rendererStr)) return true;
    }
    const baseRenderer = String(gl.getParameter(gl.RENDERER) ?? '');
    return SOFTWARE_GL_REGEX.test(baseRenderer);
  } catch {
    return false;
  }
}

export function bootstrapThreeScene(
  container: HTMLElement,
  callbacks: {
    onContextLost: () => void;
    onContextRestored: () => void;
  },
): SceneBootstrapResult {
  const width = Math.max(1, container.clientWidth || window.innerWidth || 800);
  const height = Math.max(1, container.clientHeight || window.innerHeight || 600);

  // Probe software WebGL once cleanly via a renderer creation pass
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  });

  const isSoftwareGl = detectSoftwareGl(renderer.getContext());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const canvas = renderer.domElement;
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.touchAction = 'none';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#7dd3fc');
  scene.fog = new THREE.Fog('#7dd3fc', 22, 62);

  // RoomEnvironment PMREM IBL (blur 0.04) — dispose temporary generator & room scene cleanly
  let envRenderTarget: THREE.WebGLRenderTarget | null = null;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRenderTarget.texture;
    scene.environmentIntensity = 1.0;
    roomEnv.dispose();
    pmrem.dispose();
  } catch {
    // Graceful fallback when PMREM is unavailable
  }

  const camera = new THREE.PerspectiveCamera(54, width / height, 0.1, 160);
  camera.position.set(0, 1.006, 1.196);
  camera.lookAt(0, 0.24, -0.54);
  scene.add(camera);

  const hemiLight = new THREE.HemisphereLight('#bae6fd', '#fde047', 0.85);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#fff7ed', 1.8);
  sunLight.position.set(3, 7, 4);
  if (!isSoftwareGl) {
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 28;
    const d = 6.5;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
  }
  scene.add(sunLight);

  const handleContextLost = (e: Event): void => {
    e.preventDefault();
    callbacks.onContextLost();
  };
  const handleContextRestored = (): void => {
    callbacks.onContextRestored();
  };

  canvas.addEventListener('webglcontextlost', handleContextLost, false);
  canvas.addEventListener('webglcontextrestored', handleContextRestored, false);

  return {
    renderer,
    scene,
    camera,
    hemiLight,
    sunLight,
    envRenderTarget,
    isSoftwareGl,
    detachContextListeners(): void {
      canvas.removeEventListener('webglcontextlost', handleContextLost, false);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored, false);
    },
  };
}
