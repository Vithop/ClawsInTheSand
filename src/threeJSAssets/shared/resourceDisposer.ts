import * as THREE from 'three';

const PBR_TEXTURE_KEYS = [
  'map',
  'bumpMap',
  'roughnessMap',
  'emissiveMap',
  'alphaMap',
  'normalMap',
  'envMap',
  'metalnessMap',
  'aoMap',
  'lightMap',
  'displacementMap',
  'clearcoatMap',
  'clearcoatNormalMap',
  'clearcoatRoughnessMap',
  'specularColorMap',
  'specularIntensityMap',
] as const;

function collectMaterialTextures(material: THREE.Material, textures: Set<THREE.Texture>): void {
  const matRecord = material as unknown as Record<string, unknown>;
  for (const key of PBR_TEXTURE_KEYS) {
    const val = matRecord[key];
    if (val instanceof THREE.Texture) {
      textures.add(val);
    }
  }

  if (material instanceof THREE.ShaderMaterial && material.uniforms) {
    for (const uniform of Object.values(material.uniforms)) {
      if (uniform && uniform.value instanceof THREE.Texture) {
        textures.add(uniform.value);
      } else if (uniform && Array.isArray(uniform.value)) {
        for (const item of uniform.value) {
          if (item instanceof THREE.Texture) {
            textures.add(item);
          }
        }
      }
    }
  }
}

/**
 * Recursively disposes geometries, PBR/Shader textures, materials, InstancedMesh buffers,
 * SkinnedMesh skeletons, and userData.extraTextures under a Three.js Object3D subtree.
 */
export function disposeObject3DResources(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const extraTextures = obj.userData?.extraTextures;
    if (Array.isArray(extraTextures)) {
      for (const tex of extraTextures) {
        if (tex instanceof THREE.Texture) {
          textures.add(tex);
        }
      }
    }

    if (obj instanceof THREE.InstancedMesh) {
      if (obj.geometry) geometries.add(obj.geometry);
      obj.dispose();
    } else if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Points ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.LineSegments ||
      obj instanceof THREE.Sprite
    ) {
      if ('geometry' in obj && obj.geometry instanceof THREE.BufferGeometry) {
        geometries.add(obj.geometry);
      }
    }

    if (obj instanceof THREE.SkinnedMesh && obj.skeleton) {
      obj.skeleton.dispose();
    }

    if ('material' in obj && obj.material) {
      const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of matList) {
        if (mat instanceof THREE.Material) {
          materials.add(mat);
          collectMaterialTextures(mat, textures);
        }
      }
    }
  });

  for (const tex of textures) {
    tex.dispose();
  }
  for (const mat of materials) {
    mat.dispose();
  }
  for (const geom of geometries) {
    geom.dispose();
  }
}

/**
 * Disposes an entire Three.js Scene (including environment/background textures)
 * and optionally a WebGLRenderer & PMREM render target.
 */
export function disposeThreeScene(
  scene: THREE.Scene,
  renderer?: THREE.WebGLRenderer | null,
  envRenderTarget?: THREE.WebGLRenderTarget | null,
): void {
  disposeObject3DResources(scene);

  if (scene.environment instanceof THREE.Texture) {
    scene.environment.dispose();
    scene.environment = null;
  }
  if (scene.background instanceof THREE.Texture) {
    scene.background.dispose();
    scene.background = null;
  }
  if (envRenderTarget) {
    envRenderTarget.dispose();
  }

  scene.clear();

  if (renderer) {
    renderer.renderLists?.dispose();
    renderer.dispose();
  }
}
