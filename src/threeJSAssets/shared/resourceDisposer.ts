import * as THREE from 'three';

function disposeMaterial(mat: THREE.Material) {
  const std = mat as THREE.MeshStandardMaterial;
  std.map?.dispose();
  std.bumpMap?.dispose();
  std.roughnessMap?.dispose();
  std.emissiveMap?.dispose();
  std.alphaMap?.dispose();
  std.normalMap?.dispose();
  std.envMap?.dispose();
  std.metalnessMap?.dispose();
  std.aoMap?.dispose();

  if ((mat as THREE.ShaderMaterial).isShaderMaterial) {
    const shaderMat = mat as THREE.ShaderMaterial;
    for (const uniform of Object.values(shaderMat.uniforms)) {
      if (uniform && uniform.value instanceof THREE.Texture) {
        uniform.value.dispose();
      }
    }
  }

  const extra = mat.userData?.extraTextures;
  if (Array.isArray(extra)) {
    for (const tex of extra) {
      if (tex instanceof THREE.Texture) {
        tex.dispose();
      }
    }
  }

  mat.dispose();
}

/**
 * Disposes all geometries, materials, textures, shader texture uniforms,
 * and InstancedMesh GPU resources under a Three.js Object3D hierarchy.
 */
export function disposeObject3DResources(root: THREE.Object3D): void {
  root.traverse((obj) => {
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
