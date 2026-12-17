import * as THREE from 'three';
import { LOST_KEEPSAKES } from '../rpg/rpgActivities';
import { getCatSenseRadius } from '../rpg/rpgSandboxStore';
import { ALL_KITTEN_IDS, KITTEN_DEFINITIONS, type KittenId } from '../worldProgress';
import {
  BURIED_MOUND_SITES,
  SHORELINE_BOTTLE_SITES,
} from '../../threeJSAssets/environment/rpgStationsPools';

const MAX_SCENT_RINGS = 24;

interface ScentTarget {
  x: number;
  y: number;
  z: number;
  color: string;
}

/**
 * Hold [Q] Cat-Sense Focus Controller (#1/#35):
 * - Smoothly narrows FOV by -6 deg while held
 * - Pulses instanced golden-cyan scent rings (1 draw call, 0 when inactive) toward
 *   undug buried mounds, unrescued kittens, shoreline bottles, and lost keepsakes
 *   within Beachcomber's Nose radius (14m / 24m / 40m).
 */
export class CatSenseController {
  readonly group = new THREE.Group();

  private readonly ringMesh: THREE.InstancedMesh;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly dummy = new THREE.Object3D();
  private readonly colorTmp = new THREE.Color();
  private readonly targets: ScentTarget[] = [];

  private blend01 = 0;
  private noseXp = 0;
  private dugMounds = new Set<string>();
  private foundKittens = new Set<KittenId>();
  private foundKeepsakes = new Set<string>();

  constructor() {
    this.group.name = 'cat_sense_scent_rings';

    const geo = new THREE.TorusGeometry(0.45, 0.032, 6, 20);
    geo.rotateX(Math.PI / 2);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.ringMesh = new THREE.InstancedMesh(geo, this.ringMat, MAX_SCENT_RINGS);
    this.ringMesh.name = 'cat_sense_rings_instanced';
    this.ringMesh.visible = false;
    this.ringMesh.frustumCulled = false;
    this.group.add(this.ringMesh);
  }

  syncState(opts: {
    noseXp: number;
    dugMounds: readonly string[];
    foundKittens: readonly KittenId[];
    foundKeepsakes: readonly string[];
  }): void {
    this.noseXp = opts.noseXp;
    this.dugMounds = new Set(opts.dugMounds);
    this.foundKittens = new Set(opts.foundKittens);
    this.foundKeepsakes = new Set(opts.foundKeepsakes);
  }

  getFovOffset(): number {
    return -6.0 * this.blend01;
  }

  getIntensity01(): number {
    return this.blend01;
  }

  update(dt: number, elapsedTime: number, active: boolean, playerPos: THREE.Vector3): void {
    const goal = active ? 1 : 0;
    this.blend01 = THREE.MathUtils.lerp(this.blend01, goal, 1 - Math.exp(-9 * dt));

    if (this.blend01 < 0.02) {
      this.ringMesh.visible = false;
      this.ringMesh.count = 0;
      return;
    }

    const radius = getCatSenseRadius(this.noseXp);
    const radiusSq = radius * radius;
    this.targets.length = 0;

    // 1. Undug Buried Mounds (warm amber-gold)
    for (const site of BURIED_MOUND_SITES) {
      if (this.dugMounds.has(site.id)) continue;
      if (this.inRange(playerPos, site.position, radiusSq)) {
        this.targets.push({ x: site.position[0], y: 0.12, z: site.position[2], color: '#fbbf24' });
      }
    }
    // 2. Unrescued Kittens (bright cyan-pink)
    for (const id of ALL_KITTEN_IDS) {
      if (this.foundKittens.has(id)) continue;
      const p = KITTEN_DEFINITIONS[id].position;
      if (this.inRange(playerPos, p, radiusSq)) {
        this.targets.push({ x: p[0], y: 0.25, z: p[2], color: '#f472b6' });
      }
    }
    // 3. Lost Keepsakes (radiant gold)
    for (const ks of LOST_KEEPSAKES) {
      if (this.foundKeepsakes.has(ks.id)) continue;
      if (this.inRange(playerPos, ks.position, radiusSq)) {
        this.targets.push({
          x: ks.position[0],
          y: ks.position[1] + 0.16,
          z: ks.position[2],
          color: '#fde047',
        });
      }
    }
    // 4. Shoreline Bottles (turquoise)
    for (const b of SHORELINE_BOTTLE_SITES) {
      if (this.inRange(playerPos, b.position, radiusSq)) {
        this.targets.push({ x: b.position[0], y: 0.14, z: b.position[2], color: '#22d3ee' });
      }
    }

    const count = Math.min(MAX_SCENT_RINGS, this.targets.length);
    this.ringMesh.count = count;
    this.ringMesh.visible = count > 0;
    this.ringMat.opacity = this.blend01 * 0.78;

    for (let i = 0; i < count; i++) {
      const t = this.targets[i];
      const pulse = (elapsedTime * 1.25 + i * 0.27) % 1;
      const scale = 0.5 + pulse * 1.45;
      this.dummy.position.set(t.x, t.y + pulse * 0.7, t.z);
      this.dummy.rotation.set(0, elapsedTime * 1.2 + i, 0);
      this.dummy.scale.setScalar(scale);
      this.dummy.updateMatrix();
      this.ringMesh.setMatrixAt(i, this.dummy.matrix);
      this.colorTmp.set(t.color);
      this.ringMesh.setColorAt(i, this.colorTmp);
    }

    if (count > 0) {
      this.ringMesh.instanceMatrix.needsUpdate = true;
      if (this.ringMesh.instanceColor) this.ringMesh.instanceColor.needsUpdate = true;
    }
  }

  private inRange(
    playerPos: THREE.Vector3,
    anchor: readonly [number, number, number],
    rSq: number,
  ): boolean {
    const dx = anchor[0] - playerPos.x;
    const dz = anchor[2] - playerPos.z;
    return dx * dx + dz * dz <= rSq;
  }
}
