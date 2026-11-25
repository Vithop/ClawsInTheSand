import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { type AnimationPreset } from '../../src/threeJSAssets/shared/rigTypes';
import { type AssetCategory, type AssetId } from './assetCatalog';

export interface SceneTreeNode {
  uuid: string;
  name: string;
  type: string;
  visible: boolean;
  depth: number;
  hasChildren: boolean;
  obj: THREE.Object3D;
}

export type GizmoMode = 'none' | 'translate' | 'rotate' | 'scale';
export type StudioTheme = 'dark' | 'sky' | 'ocean';
export type CategoryFilter = 'all' | AssetCategory;
export type CameraViewPreset = 'hero' | 'front' | 'side' | 'top';

export const STUDIO_BG: Record<StudioTheme, number> = {
  dark: 0x181c24,
  sky: 0x7dd3fc,
  ocean: 0x0c4a6e,
};

export const RIG_PRESETS: AnimationPreset[] = ['idle', 'scratch', 'wave', 'eat'];

export function flattenSceneTree(
  root: THREE.Object3D,
  depth = 0,
  out: SceneTreeNode[] = []
): SceneTreeNode[] {
  out.push({
    uuid: root.uuid,
    name: root.name || root.type,
    type: root.type,
    visible: root.visible,
    depth,
    hasChildren: root.children.length > 0,
    obj: root,
  });
  for (const child of root.children) {
    flattenSceneTree(child, depth + 1, out);
  }
  return out;
}

export function getMeshMaterial(
  obj: THREE.Object3D | null
): THREE.MeshStandardMaterial | THREE.MeshBasicMaterial | null {
  if (!obj || !(obj instanceof THREE.Mesh)) return null;
  const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
  if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshBasicMaterial) {
    return mat;
  }
  return null;
}

export function computeMeshStats(target: THREE.Object3D | null | undefined): {
  meshes: number;
  triangles: number;
} {
  let meshes = 0;
  let triangles = 0;
  target?.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      meshes++;
      const geo = o.geometry;
      triangles += geo.index ? geo.index.count / 3 : (geo.attributes.position?.count ?? 0) / 3;
    }
  });
  return { meshes, triangles: Math.round(triangles) };
}

export function exportAssetAsGLB(root: THREE.Object3D, assetId: AssetId): void {
  const exporter = new GLTFExporter();
  exporter.parse(
    root,
    (result) => {
      const blob =
        result instanceof ArrayBuffer
          ? new Blob([result], { type: 'model/gltf-binary' })
          : new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
      const ext = result instanceof ArrayBuffer ? 'glb' : 'gltf';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `claws-${assetId}.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
    },
    (err) => console.error('GLTF export failed:', err),
    { binary: true }
  );
}

export function exportAssetAsThreeJson(root: THREE.Object3D, assetId: AssetId): void {
  const blob = new Blob([JSON.stringify(root.toJSON(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `claws-${assetId}-threejs-scene.json`;
  a.click();
  URL.revokeObjectURL(url);
}
