import * as THREE from 'three';

function disposeMaterial(mat: THREE.Material) {
  const std = mat as THREE.MeshStandardMaterial;
  std.map?.dispose();
  std.bumpMap?.dispose();
  std.roughnessMap?.dispose();
  std.emissiveMap?.dispose();
  mat.dispose();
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
  scene.traverse((obj) => {
    const renderable = obj as THREE.Mesh | THREE.Points;
    if (renderable.geometry) {
      renderable.geometry.dispose();
    }
    if (renderable.material) {
      if (Array.isArray(renderable.material)) {
        renderable.material.forEach(disposeMaterial);
      } else {
        disposeMaterial(renderable.material);
      }
    }
  });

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
