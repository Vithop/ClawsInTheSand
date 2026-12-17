import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface BatchedMeshOptions {
  castShadow?: boolean;
  receiveShadow?: boolean;
  namePrefix?: string;
}

interface BatchBucket {
  material: THREE.Material;
  geometries: THREE.BufferGeometry[];
  castShadow: boolean;
  receiveShadow: boolean;
}

const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _mat = new THREE.Matrix4();

/**
 * Collects static procedural geometries grouped by shared THREE.Material,
 * bakes transforms, harmonizes vertex attributes (position, normal, optional uv),
 * merges them into 1 draw call per material, and disposes all temporary geometries
 * to guarantee 0 WebGL geometry leaks.
 */
export class GeometryBatchCollector {
  private readonly buckets = new Map<THREE.Material, BatchBucket>();

  add(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    options?: {
      position?: [number, number, number] | THREE.Vector3;
      rotation?: [number, number, number] | THREE.Euler;
      scale?: [number, number, number] | THREE.Vector3 | number;
      matrix?: THREE.Matrix4;
      castShadow?: boolean;
      receiveShadow?: boolean;
      disposeSource?: boolean;
    },
  ): this {
    const disposeSource = options?.disposeSource ?? true;
    const nonIndexed = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    if (disposeSource) {
      geometry.dispose();
    }

    if (options?.matrix) {
      nonIndexed.applyMatrix4(options.matrix);
    } else if (options?.position || options?.rotation || options?.scale !== undefined) {
      if (options.position instanceof THREE.Vector3) {
        _pos.copy(options.position);
      } else if (options.position) {
        _pos.set(options.position[0], options.position[1], options.position[2]);
      } else {
        _pos.set(0, 0, 0);
      }

      if (options.rotation instanceof THREE.Euler) {
        _quat.setFromEuler(options.rotation);
      } else if (options.rotation) {
        _quat.setFromEuler(
          new THREE.Euler(options.rotation[0], options.rotation[1], options.rotation[2]),
        );
      } else {
        _quat.identity();
      }

      if (typeof options.scale === 'number') {
        _scale.set(options.scale, options.scale, options.scale);
      } else if (options.scale instanceof THREE.Vector3) {
        _scale.copy(options.scale);
      } else if (options.scale) {
        _scale.set(options.scale[0], options.scale[1], options.scale[2]);
      } else {
        _scale.set(1, 1, 1);
      }

      _mat.compose(_pos, _quat, _scale);
      nonIndexed.applyMatrix4(_mat);
    }

    if (!nonIndexed.getAttribute('normal')) {
      nonIndexed.computeVertexNormals();
    }

    let bucket = this.buckets.get(material);
    if (!bucket) {
      bucket = {
        material,
        geometries: [],
        castShadow: options?.castShadow ?? true,
        receiveShadow: options?.receiveShadow ?? true,
      };
      this.buckets.set(material, bucket);
    } else {
      if (options?.castShadow !== undefined) {
        bucket.castShadow = bucket.castShadow || options.castShadow;
      }
      if (options?.receiveShadow !== undefined) {
        bucket.receiveShadow = bucket.receiveShadow || options.receiveShadow;
      }
    }

    bucket.geometries.push(nonIndexed);
    return this;
  }

  addMesh(mesh: THREE.Mesh, disposeSource = true): this {
    mesh.updateMatrixWorld(true);
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (!mat || !mesh.geometry) return this;
    return this.add(mesh.geometry, mat, {
      matrix: mesh.matrixWorld,
      castShadow: mesh.castShadow,
      receiveShadow: mesh.receiveShadow,
      disposeSource,
    });
  }

  /**
   * Builds merged meshes into target group (or a new Group) and disposes all intermediate buffers.
   */
  build(targetGroup?: THREE.Group, options?: BatchedMeshOptions): THREE.Group {
    const group = targetGroup ?? new THREE.Group();
    const prefix = options?.namePrefix ?? 'batched';
    let idx = 0;

    for (const bucket of this.buckets.values()) {
      if (bucket.geometries.length === 0) continue;

      const harmonized = harmonizeAttributes(bucket.geometries);
      const merged = harmonized.length === 1 ? harmonized[0] : mergeGeometries(harmonized, false);

      if (harmonized.length > 1) {
        for (const g of harmonized) {
          g.dispose();
        }
      }

      if (merged) {
        const mesh = new THREE.Mesh(merged, bucket.material);
        mesh.name = `${prefix}_${idx++}`;
        mesh.castShadow = options?.castShadow ?? bucket.castShadow;
        mesh.receiveShadow = options?.receiveShadow ?? bucket.receiveShadow;
        group.add(mesh);
      }
    }

    this.buckets.clear();
    return group;
  }

  /**
   * Disposes any unbuilt temporary geometries if aborted.
   */
  clear(): void {
    for (const bucket of this.buckets.values()) {
      for (const g of bucket.geometries) {
        g.dispose();
      }
    }
    this.buckets.clear();
  }
}

function harmonizeAttributes(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry[] {
  let hasUv = false;
  let hasColor = false;
  for (const g of geometries) {
    if (g.getAttribute('uv')) hasUv = true;
    if (g.getAttribute('color')) hasColor = true;
  }

  for (const g of geometries) {
    const pos = g.getAttribute('position');
    if (!pos) continue;
    const count = pos.count;

    if (!g.getAttribute('normal')) {
      g.computeVertexNormals();
    }

    if (hasUv && !g.getAttribute('uv')) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }

    if (hasColor && !g.getAttribute('color')) {
      const colors = new Float32Array(count * 3);
      colors.fill(1);
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    }

    // Strip any extra non-standard attributes so mergeGeometries never rejects mismatched keys
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv' && key !== 'color') {
        g.deleteAttribute(key);
      }
    }
  }

  return geometries;
}
