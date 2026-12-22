import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface BatchPartTransform {
  position?: [number, number, number] | THREE.Vector3;
  rotation?: [number, number, number];
  quaternion?: THREE.Quaternion;
  scale?: [number, number, number] | THREE.Vector3;
  matrix?: THREE.Matrix4;
}

interface MaterialBucket {
  name: string;
  material: THREE.Material;
  geometries: THREE.BufferGeometry[];
}

/**
 * Collects static procedural geometries grouped by material, bakes their local transforms,
 * merges each material bucket into a single BufferGeometry, and disposes temporary inputs
 * to prevent WebGL geometry leaks.
 */
export class GeometryBatchCollector {
  private readonly buckets = new Map<THREE.Material, MaterialBucket>();
  private readonly _mat4 = new THREE.Matrix4();
  private readonly _pos = new THREE.Vector3();
  private readonly _quat = new THREE.Quaternion();
  private readonly _euler = new THREE.Euler();
  private readonly _scale = new THREE.Vector3(1, 1, 1);

  public add(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    name: string,
    transform?: BatchPartTransform,
    disposeSource = true
  ): void {
    const baked = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    if (disposeSource) {
      geometry.dispose();
    }

    if (!baked.getAttribute('normal')) {
      baked.computeVertexNormals();
    }

    if (transform?.matrix) {
      baked.applyMatrix4(transform.matrix);
    } else if (transform) {
      if (transform.position instanceof THREE.Vector3) {
        this._pos.copy(transform.position);
      } else if (transform.position) {
        this._pos.set(transform.position[0], transform.position[1], transform.position[2]);
      } else {
        this._pos.set(0, 0, 0);
      }

      if (transform.quaternion) {
        this._quat.copy(transform.quaternion);
      } else if (transform.rotation) {
        this._euler.set(transform.rotation[0], transform.rotation[1], transform.rotation[2]);
        this._quat.setFromEuler(this._euler);
      } else {
        this._quat.identity();
      }

      if (transform.scale instanceof THREE.Vector3) {
        this._scale.copy(transform.scale);
      } else if (transform.scale) {
        this._scale.set(transform.scale[0], transform.scale[1], transform.scale[2]);
      } else {
        this._scale.set(1, 1, 1);
      }

      this._mat4.compose(this._pos, this._quat, this._scale);
      baked.applyMatrix4(this._mat4);
    }

    let bucket = this.buckets.get(material);
    if (!bucket) {
      bucket = { name, material, geometries: [] };
      this.buckets.set(material, bucket);
    }
    bucket.geometries.push(baked);
  }

  public flushInto(parent: THREE.Object3D): THREE.Mesh[] {
    const meshes: THREE.Mesh[] = [];

    for (const bucket of this.buckets.values()) {
      const keepUv = bucket.geometries.every((g) => Boolean(g.getAttribute('uv')));
      for (const g of bucket.geometries) {
        for (const attr of Object.keys(g.attributes)) {
          if (attr !== 'position' && attr !== 'normal' && (!keepUv || attr !== 'uv')) {
            g.deleteAttribute(attr);
          }
        }
      }

      const merged =
        bucket.geometries.length === 1
          ? bucket.geometries[0]
          : mergeGeometries(bucket.geometries, false);

      if (bucket.geometries.length > 1) {
        for (const g of bucket.geometries) {
          g.dispose();
        }
      }

      if (!merged) continue;

      const mesh = new THREE.Mesh(merged, bucket.material);
      mesh.name = bucket.name;
      parent.add(mesh);
      meshes.push(mesh);
    }

    this.buckets.clear();
    return meshes;
  }
}

/**
 * Computes world transforms once and disables per-frame matrix recomputation for
 * stationary 3D subtrees so Three.js skips `compose()` / `updateMatrixWorld()` on them.
 * Call only after the object and all of its ancestors are at their final world transforms.
 */
export function freezeStaticTransform(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    obj.matrixAutoUpdate = false;
    obj.matrixWorldAutoUpdate = false;
  });
}
