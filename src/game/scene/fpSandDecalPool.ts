import * as THREE from 'three';
import { getIslandSurfaceHeight } from '../../threeJSAssets/environment/islandLandmarks';
import { freezeStaticTransform } from '../../threeJSAssets/shared/geometryBatcher';
import {
  createFpPawPrintTexture,
  createFpScratchTexture,
} from '../../threeJSAssets/textures/fpCatDecalTextures';

interface InstancedDecalChannel {
  mesh: THREE.InstancedMesh;
  material: THREE.MeshBasicMaterial;
  alphas: Float32Array;
  alphaAttr: THREE.InstancedBufferAttribute;
  ages: Float32Array;
  baseOpacities: Float32Array;
  active: Uint8Array;
  head: number;
  activeCount: number;
}

const PAW_POOL_SIZE = 48;
const SCRATCH_POOL_SIZE = 24;
const DECAL_LIFETIME_SEC = 12.0;
const SHALLOW_WATER_Z = -2.35;

const _zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3();
const _tmpMat = new THREE.Matrix4();
const _yAxis = new THREE.Vector3(0, 1, 0);

function createDecalMaterial(texture: THREE.CanvasTexture): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  material.customProgramCacheKey = () => 'fp-sand-decal-instanced-alpha-v1';
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aAlpha;\nvarying float vDecalAlpha;'
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vDecalAlpha = aAlpha;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vDecalAlpha;')
      .replace(
        '#include <opaque_fragment>',
        'diffuseColor.a *= vDecalAlpha;\n#include <opaque_fragment>'
      );
  };
  return material;
}

function createInstancedChannel(
  scene: THREE.Scene,
  name: string,
  baseGeo: THREE.PlaneGeometry,
  texture: THREE.CanvasTexture,
  capacity: number
): InstancedDecalChannel {
  const geo = baseGeo.clone();
  const alphas = new Float32Array(capacity);
  const alphaAttr = new THREE.InstancedBufferAttribute(alphas, 1);
  alphaAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aAlpha', alphaAttr);

  const material = createDecalMaterial(texture);
  const mesh = new THREE.InstancedMesh(geo, material, capacity);
  mesh.name = name;
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < capacity; i++) {
    mesh.setMatrixAt(i, _zeroMatrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  scene.add(mesh);
  freezeStaticTransform(mesh);

  return {
    mesh,
    material,
    alphas,
    alphaAttr,
    ages: new Float32Array(capacity),
    baseOpacities: new Float32Array(capacity),
    active: new Uint8Array(capacity),
    head: 0,
    activeCount: 0,
  };
}

/**
 * Pooled instanced ring buffers for dry-sand paw prints (48 slots) and scratch marks (24 slots)
 * rendered in at most 2 draw calls total (0 when idle) with smooth per-instance alpha fadeout.
 */
export class FpSandDecalPool {
  private readonly scene: THREE.Scene;
  private readonly pawPrintTex: THREE.CanvasTexture;
  private readonly scratchTex: THREE.CanvasTexture;
  private readonly pawChannel: InstancedDecalChannel;
  private readonly scratchChannel: InstancedDecalChannel;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.pawPrintTex = createFpPawPrintTexture();
    this.scratchTex = createFpScratchTexture();

    const baseGeo = new THREE.PlaneGeometry(0.18, 0.22);
    baseGeo.rotateX(-Math.PI / 2);

    this.pawChannel = createInstancedChannel(
      scene,
      'FpPawDecalsInstanced',
      baseGeo,
      this.pawPrintTex,
      PAW_POOL_SIZE
    );
    this.scratchChannel = createInstancedChannel(
      scene,
      'FpScratchDecalsInstanced',
      baseGeo,
      this.scratchTex,
      SCRATCH_POOL_SIZE
    );
    baseGeo.dispose();
  }

  public stamp(worldX: number, worldZ: number, angleY: number, isScratch: boolean): void {
    const surfaceY = getIslandSurfaceHeight(worldX, worldZ);
    // Skip dry-sand paw decals on elevated wooden docks or wading in ocean water
    if (worldZ < SHALLOW_WATER_Z || surfaceY > 0.04) return;

    const ch = isScratch ? this.scratchChannel : this.pawChannel;
    const capacity = ch.active.length;
    const idx = ch.head;
    ch.head = (ch.head + 1) % capacity;

    if (!ch.active[idx]) {
      ch.active[idx] = 1;
      ch.activeCount++;
    }
    ch.ages[idx] = 0;
    const baseOpacity = isScratch ? 0.88 : 0.72;
    ch.baseOpacities[idx] = baseOpacity;
    ch.alphas[idx] = baseOpacity;

    _tmpPos.set(worldX, surfaceY + 0.006, worldZ);
    _tmpQuat.setFromAxisAngle(_yAxis, angleY);
    _tmpScale.setScalar(isScratch ? 1.85 : 1.05);
    _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
    ch.mesh.setMatrixAt(idx, _tmpMat);
    ch.mesh.instanceMatrix.needsUpdate = true;
    ch.alphaAttr.needsUpdate = true;
    ch.mesh.visible = true;
  }

  public stampLandingScuffs(
    worldX: number,
    worldZ: number,
    yaw: number,
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
  ): void {
    const fwdX = -Math.sin(yaw) * 0.14;
    const fwdZ = -Math.cos(yaw) * 0.14;
    for (const side of [-1, 1] as const) {
      const lateral = side * 0.11;
      const px = THREE.MathUtils.clamp(
        worldX + Math.cos(yaw) * lateral + fwdX,
        bounds.minX,
        bounds.maxX
      );
      const pz = THREE.MathUtils.clamp(
        worldZ - Math.sin(yaw) * lateral + fwdZ,
        bounds.minZ,
        bounds.maxZ
      );
      this.stamp(px, pz, yaw, false);
    }
  }

  private updateChannel(ch: InstancedDecalChannel, dt: number): void {
    if (ch.activeCount === 0) return;
    let matrixDirty = false;
    const capacity = ch.active.length;

    for (let i = 0; i < capacity; i++) {
      if (!ch.active[i]) continue;
      const nextAge = ch.ages[i] + dt;
      ch.ages[i] = nextAge;
      if (nextAge >= DECAL_LIFETIME_SEC) {
        ch.active[i] = 0;
        ch.activeCount--;
        ch.alphas[i] = 0;
        ch.mesh.setMatrixAt(i, _zeroMatrix);
        matrixDirty = true;
      } else {
        ch.alphas[i] = (1 - nextAge / DECAL_LIFETIME_SEC) * ch.baseOpacities[i];
      }
    }

    if (matrixDirty) {
      ch.mesh.instanceMatrix.needsUpdate = true;
    }
    ch.alphaAttr.needsUpdate = true;
    ch.mesh.visible = ch.activeCount > 0;
  }

  public update(dt: number): void {
    this.updateChannel(this.pawChannel, dt);
    this.updateChannel(this.scratchChannel, dt);
  }

  public dispose(): void {
    for (const ch of [this.pawChannel, this.scratchChannel]) {
      this.scene.remove(ch.mesh);
      ch.mesh.geometry.dispose();
      ch.material.dispose();
      ch.mesh.dispose();
    }
    this.pawPrintTex.dispose();
    this.scratchTex.dispose();
  }
}
