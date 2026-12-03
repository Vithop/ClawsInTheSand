import * as THREE from 'three';
import { disposeObject3DResources } from '../shared/resourceDisposer';

export interface ContactShadowPlacement {
  x: number;
  z: number;
  radiusX: number;
  radiusZ?: number;
  y?: number;
}

/**
 * Generates a lightweight stylized coastal sky/ocean/sand PMREM environment map
 * to replace generic indoor RoomEnvironment reflections on PBR characters and props.
 */
export function createCoastalEnvironmentTexture(renderer: THREE.WebGLRenderer): THREE.Texture {
  const envScene = new THREE.Scene();

  // Warm sunlit sky dome with zenith cerulean, golden horizon, ocean north bounce, and sand floor
  const skyGeo = new THREE.SphereGeometry(20, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        float y = vDir.y;
        vec3 zenith = vec3(0.24, 0.72, 0.98);
        vec3 midSky = vec3(0.68, 0.89, 1.0);
        vec3 horizon = vec3(1.0, 0.95, 0.84);
        vec3 oceanBounce = vec3(0.08, 0.56, 0.76);
        vec3 sandBounce = vec3(0.86, 0.72, 0.48);

        vec3 col;
        if (y >= 0.0) {
          float hBlend = pow(1.0 - clamp(y, 0.0, 1.0), 2.4);
          col = mix(zenith, midSky, clamp(1.0 - y * 1.4, 0.0, 1.0));
          col = mix(col, horizon, hBlend * 0.85);
        } else {
          float oceanMask = smoothstep(-0.15, 0.35, -vDir.z);
          vec3 ground = mix(sandBounce, oceanBounce, oceanMask * 0.65);
          col = mix(horizon * 0.92, ground, clamp(-y * 2.2, 0.0, 1.0));
        }

        // Warm coastal sun key lobe + soft opposing sky bounce for crisp eye/shell speculars
        vec3 sunDir = normalize(vec3(0.35, 0.74, 0.52));
        float sunSpec = pow(max(dot(vDir, sunDir), 0.0), 54.0);
        float sunGlow = pow(max(dot(vDir, sunDir), 0.0), 6.0);
        col = col * 0.62 + vec3(1.55, 1.42, 1.15) * sunSpec + vec3(0.18, 0.15, 0.10) * sunGlow;

        vec3 rimDir = normalize(vec3(-0.55, 0.38, -0.68));
        float rimGlow = pow(max(dot(vDir, rimDir), 0.0), 10.0);
        col += vec3(0.16, 0.32, 0.44) * rimGlow;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const dome = new THREE.Mesh(skyGeo, skyMat);
  envScene.add(dome);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(envScene, 0.035).texture;

  disposeObject3DResources(envScene);
  pmremGenerator.dispose();
  return envTex;
}

function createSoftContactShadowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    grad.addColorStop(0.0, 'rgba(72, 46, 20, 0.42)');
    grad.addColorStop(0.48, 'rgba(84, 54, 24, 0.24)');
    grad.addColorStop(0.82, 'rgba(92, 60, 28, 0.06)');
    grad.addColorStop(1.0, 'rgba(92, 60, 28, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a single-draw-call InstancedMesh of soft warm-sand contact shadows
 * so coastal props feel grounded even in software WebGL without PCF shadows.
 */
export function createStaticContactShadows(
  placements: readonly ContactShadowPlacement[]
): THREE.InstancedMesh {
  const geo = new THREE.PlaneGeometry(2, 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: createSoftContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.9,
  });

  const inst = new THREE.InstancedMesh(geo, mat, placements.length);
  inst.name = 'StaticContactShadows';
  inst.renderOrder = 1;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    dummy.position.set(p.x, p.y ?? 0.005, p.z);
    dummy.scale.set(p.radiusX, 1, p.radiusZ ?? p.radiusX);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  return inst;
}
