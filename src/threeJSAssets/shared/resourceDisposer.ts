import * as THREE from 'three';

function disposeTextureOnce(tex: THREE.Texture | null | undefined, seen: Set<THREE.Texture>) {
  if (!tex || seen.has(tex)) return;
  seen.add(tex);
  tex.dispose();
}

function disposeMaterial(
  mat: THREE.Material,
  seenMats: Set<THREE.Material>,
  seenTextures: Set<THREE.Texture>
) {
  if (seenMats.has(mat)) return;
  seenMats.add(mat);

  const std = mat as THREE.MeshStandardMaterial;
  disposeTextureOnce(std.map, seenTextures);
  disposeTextureOnce(std.bumpMap, seenTextures);
  disposeTextureOnce(std.roughnessMap, seenTextures);
  disposeTextureOnce(std.emissiveMap, seenTextures);
  disposeTextureOnce(std.alphaMap, seenTextures);
  disposeTextureOnce(std.normalMap, seenTextures);
  disposeTextureOnce(std.envMap, seenTextures);
  disposeTextureOnce(std.metalnessMap, seenTextures);
  disposeTextureOnce(std.aoMap, seenTextures);

  if ((mat as THREE.ShaderMaterial).isShaderMaterial) {
    const shaderMat = mat as THREE.ShaderMaterial;
    for (const uniform of Object.values(shaderMat.uniforms)) {
      if (uniform && uniform.value instanceof THREE.Texture) {
        disposeTextureOnce(uniform.value, seenTextures);
      }
    }
  }

  const extra = mat.userData?.extraTextures;
  if (Array.isArray(extra)) {
    for (const tex of extra) {
      if (tex instanceof THREE.Texture) {
        disposeTextureOnce(tex, seenTextures);
      }
    }
  }

  mat.dispose();
}

const disposedObjects = new WeakSet<THREE.Object3D>();

/**
 * Returns true if this Object3D or any ancestor has been disposed via disposeObject3DResources.
 */
export function isObjectDisposed(obj: THREE.Object3D | null | undefined): boolean {
  let cur: THREE.Object3D | null | undefined = obj;
  while (cur) {
    if (disposedObjects.has(cur)) return true;
    cur = cur.parent;
  }
  return false;
}

/**
 * Disposes all geometries, materials, textures, shader texture uniforms,
 * SkinnedMesh skeletons (boneTextures), and InstancedMesh GPU resources
 * under a Three.js Object3D hierarchy with deduplication for shared assets.
 */
export function disposeObject3DResources(root: THREE.Object3D): void {
  const seenGeos = new Set<THREE.BufferGeometry>();
  const seenMats = new Set<THREE.Material>();
  const seenTextures = new Set<THREE.Texture>();
  const seenSkeletons = new Set<THREE.Skeleton>();

  root.traverse((obj) => {
    disposedObjects.add(obj);
    const renderable = obj as THREE.Mesh | THREE.Points;
    if (renderable.geometry && !seenGeos.has(renderable.geometry)) {
      seenGeos.add(renderable.geometry);
      renderable.geometry.dispose();
    }
    if (renderable.material) {
      if (Array.isArray(renderable.material)) {
        renderable.material.forEach((m) => disposeMaterial(m, seenMats, seenTextures));
      } else {
        disposeMaterial(renderable.material, seenMats, seenTextures);
      }
    }
    if (obj instanceof THREE.SkinnedMesh && obj.skeleton && !seenSkeletons.has(obj.skeleton)) {
      seenSkeletons.add(obj.skeleton);
      obj.skeleton.dispose();
    }
    if (obj instanceof THREE.InstancedMesh) {
      obj.dispose();
    }
  });
}

/**
 * Safely disposes Three.js geometries, materials, textures, environment maps,
 * and renderer context on unmount to prevent WebGL memory leaks.
 */
export function disposeThreeScene(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  extraTextures: THREE.Texture[] = []
) {
  disposeObject3DResources(scene);

  if (scene.environment) {
    scene.environment.dispose();
    scene.environment = null;
  }

  for (const tex of extraTextures) {
    tex.dispose();
  }

  renderer.dispose();
  if (renderer.domElement && renderer.domElement.parentNode) {
    renderer.domElement.parentNode.removeChild(renderer.domElement);
  }
}
