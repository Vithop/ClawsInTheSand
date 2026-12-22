import * as THREE from 'three';
import { getIslandSurfaceHeight } from '../../threeJSAssets/environment/islandLandmarks';
import {
  createFpPawPrintTexture,
  createFpScratchTexture,
} from '../../threeJSAssets/textures/fpCatDecalTextures';

interface SandDecalSlot {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  age: number;
  baseOpacity: number;
  active: boolean;
}

const DECAL_POOL_SIZE = 64;
const DECAL_LIFETIME_SEC = 12.0;
const SHALLOW_WATER_Z = -2.35;

/**
 * Pooled 64-slot ring buffer for dry-sand paw prints and scratch decals
 * with smooth opacity fadeout and zero per-frame allocations.
 */
export class FpSandDecalPool {
  private readonly scene: THREE.Scene;
  private readonly pool: SandDecalSlot[] = [];
  private head = 0;
  private readonly pawPrintTex: THREE.CanvasTexture;
  private readonly scratchTex: THREE.CanvasTexture;
  private readonly decalGeo: THREE.PlaneGeometry;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.pawPrintTex = createFpPawPrintTexture();
    this.scratchTex = createFpScratchTexture();
    this.decalGeo = new THREE.PlaneGeometry(0.18, 0.22);
    this.decalGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < DECAL_POOL_SIZE; i++) {
      const material = new THREE.MeshBasicMaterial({
        map: this.pawPrintTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const mesh = new THREE.Mesh(this.decalGeo, material);
      mesh.visible = false;
      mesh.position.set(0, 0.006, 0);
      this.scene.add(mesh);
      this.pool.push({ mesh, material, age: 0, baseOpacity: 0.6, active: false });
    }
  }

  public stamp(worldX: number, worldZ: number, angleY: number, isScratch: boolean): void {
    const surfaceY = getIslandSurfaceHeight(worldX, worldZ);
    // Skip dry-sand paw decals on elevated wooden docks or wading in ocean water
    if (worldZ < SHALLOW_WATER_Z || surfaceY > 0.04) return;

    const slot = this.pool[this.head % DECAL_POOL_SIZE];
    this.head = (this.head + 1) % DECAL_POOL_SIZE;

    slot.active = true;
    slot.age = 0;
    slot.baseOpacity = isScratch ? 0.88 : 0.72;
    slot.material.map = isScratch ? this.scratchTex : this.pawPrintTex;
    slot.material.opacity = slot.baseOpacity;
    slot.material.needsUpdate = true;
    slot.mesh.position.set(worldX, surfaceY + 0.006, worldZ);
    slot.mesh.rotation.y = angleY;
    slot.mesh.scale.setScalar(isScratch ? 1.85 : 1.05);
    slot.mesh.visible = true;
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

  public update(dt: number): void {
    for (const slot of this.pool) {
      if (!slot.active) continue;
      slot.age += dt;
      if (slot.age >= DECAL_LIFETIME_SEC) {
        slot.active = false;
        slot.mesh.visible = false;
      } else {
        const lifeRatio = 1 - slot.age / DECAL_LIFETIME_SEC;
        slot.material.opacity = lifeRatio * slot.baseOpacity;
      }
    }
  }

  public dispose(): void {
    for (const slot of this.pool) {
      this.scene.remove(slot.mesh);
      slot.material.dispose();
    }
    this.pool.length = 0;
    this.decalGeo.dispose();
    this.pawPrintTex.dispose();
    this.scratchTex.dispose();
  }
}
