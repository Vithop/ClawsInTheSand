import * as THREE from 'three';
import {
  createClawScratchDecalTexture,
  createDryPawDecalTexture,
} from '../../threeJSAssets/textures/fpCatDecalTextures';

const FOOTPRINT_POOL_SIZE = 64;
const FOOTPRINT_LIFETIME_SEC = 12.0;
const SKETCH_POOL_SIZE = 180;

interface FootprintSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  age: number;
  wet: boolean;
}

/**
 * Manages two strictly separate THREE.InstancedMesh decal pools (<= 2 draw calls total,
 * hidden = 0 draw calls when empty):
 * 1. 64-slot wet/dry feline paw-print footprints (#6/#30) fading smoothly over 12s
 * 2. 180-slot Free Sand Sketching strokes (#67) toggled with [F] until washed away by tide
 */
export class FpSandDecalPool {
  readonly group = new THREE.Group();

  private readonly footprintMesh: THREE.InstancedMesh;
  private readonly footprintSlots: FootprintSlot[];
  private footprintWriteIdx = 0;

  private readonly sketchMesh: THREE.InstancedMesh;
  private sketchCount = 0;
  private sketchWriteIdx = 0;

  private readonly dummy = new THREE.Object3D();
  private readonly colorTmp = new THREE.Color();
  private readonly dryColor = new THREE.Color('#c89c62');
  private readonly wetColor = new THREE.Color('#5c3918');

  constructor() {
    this.group.name = 'fp_sand_decal_pools';

    // 1. 64-slot paw-print footprints pool
    const footGeo = new THREE.PlaneGeometry(0.16, 0.16);
    footGeo.rotateX(-Math.PI / 2);
    const footMat = new THREE.MeshBasicMaterial({
      map: createDryPawDecalTexture(),
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.footprintMesh = new THREE.InstancedMesh(footGeo, footMat, FOOTPRINT_POOL_SIZE);
    this.footprintMesh.name = 'fp_paw_footprints_pool';
    this.footprintMesh.frustumCulled = false;
    this.footprintMesh.visible = false;
    this.group.add(this.footprintMesh);

    this.footprintSlots = Array.from({ length: FOOTPRINT_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: -5,
      z: 0,
      yaw: 0,
      age: FOOTPRINT_LIFETIME_SEC,
      wet: false,
    }));

    // 2. 180-slot Free Sand Sketching pool (strictly separate from footprints)
    const sketchGeo = new THREE.PlaneGeometry(0.26, 0.26);
    sketchGeo.rotateX(-Math.PI / 2);
    const sketchMat = new THREE.MeshBasicMaterial({
      map: createClawScratchDecalTexture(),
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    this.sketchMesh = new THREE.InstancedMesh(sketchGeo, sketchMat, SKETCH_POOL_SIZE);
    this.sketchMesh.name = 'fp_sand_sketch_pool';
    this.sketchMesh.frustumCulled = false;
    this.sketchMesh.count = 0;
    this.sketchMesh.visible = false;
    this.group.add(this.sketchMesh);
  }

  stampFootprint(x: number, y: number, z: number, yaw: number, wet: boolean): void {
    const slot = this.footprintSlots[this.footprintWriteIdx];
    this.footprintWriteIdx = (this.footprintWriteIdx + 1) % FOOTPRINT_POOL_SIZE;
    slot.active = true;
    slot.x = x;
    slot.y = y + 0.012;
    slot.z = z;
    slot.yaw = yaw;
    slot.age = 0;
    slot.wet = wet;
    this.footprintMesh.visible = true;
  }

  stampScratchOrSketch(x: number, y: number, z: number, yaw: number, scale = 1.0): void {
    const idx = this.sketchWriteIdx;
    this.sketchWriteIdx = (this.sketchWriteIdx + 1) % SKETCH_POOL_SIZE;
    if (this.sketchCount < SKETCH_POOL_SIZE) {
      this.sketchCount++;
    }
    this.dummy.position.set(x, y + 0.014, z);
    this.dummy.rotation.set(0, yaw, 0);
    this.dummy.scale.setScalar(scale);
    this.dummy.updateMatrix();
    this.sketchMesh.setMatrixAt(idx, this.dummy.matrix);
    this.sketchMesh.count = this.sketchCount;
    this.sketchMesh.visible = this.sketchCount > 0;
    this.sketchMesh.instanceMatrix.needsUpdate = true;
  }

  clearAllForTide(): void {
    for (const slot of this.footprintSlots) {
      slot.active = false;
      slot.age = FOOTPRINT_LIFETIME_SEC;
    }
    this.footprintMesh.visible = false;
    this.sketchCount = 0;
    this.sketchWriteIdx = 0;
    this.sketchMesh.count = 0;
    this.sketchMesh.visible = false;
  }

  update(dt: number): void {
    if (!this.footprintMesh.visible) return;
    let activeCount = 0;

    for (let i = 0; i < FOOTPRINT_POOL_SIZE; i++) {
      const slot = this.footprintSlots[i];
      if (!slot.active) {
        this.dummy.position.set(0, -10, 0);
        this.dummy.scale.setScalar(0.0001);
        this.dummy.updateMatrix();
        this.footprintMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      slot.age += dt;
      if (slot.age >= FOOTPRINT_LIFETIME_SEC) {
        slot.active = false;
        this.dummy.position.set(0, -10, 0);
        this.dummy.scale.setScalar(0.0001);
        this.dummy.updateMatrix();
        this.footprintMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      activeCount++;
      const fade = 1 - slot.age / FOOTPRINT_LIFETIME_SEC;
      const s = 0.65 + fade * 0.35;
      this.dummy.position.set(slot.x, slot.y, slot.z);
      this.dummy.rotation.set(0, slot.yaw, 0);
      this.dummy.scale.setScalar(s);
      this.dummy.updateMatrix();
      this.footprintMesh.setMatrixAt(i, this.dummy.matrix);

      this.colorTmp.copy(slot.wet ? this.wetColor : this.dryColor);
      this.colorTmp.lerp(this.dryColor, 1 - fade);
      this.footprintMesh.setColorAt(i, this.colorTmp);
    }

    this.footprintMesh.visible = activeCount > 0;
    this.footprintMesh.instanceMatrix.needsUpdate = true;
    if (this.footprintMesh.instanceColor) {
      this.footprintMesh.instanceColor.needsUpdate = true;
    }
  }
}
