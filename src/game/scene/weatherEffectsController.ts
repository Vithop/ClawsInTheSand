import * as THREE from 'three';
import type { TimeOfDay } from '../../threeJSAssets/environment/atmospherePresets';

const RAIN_STREAK_COUNT = 180;
const WILDLIFE_COUNT = 24;
const SUN_SHOWER_DURATION_SEC = 30.0;

/**
 * Dynamic World Weather & Atmosphere Controller (#82, #83, #85, #90):
 * - Passing Tropical Sun-Shower (180 instanced rain streaks) & pastel vertex-colored Rainbow at (0, 9, -28)
 * - Dynamic Breeze Gusts modulating palms, pennants & lanterns
 * - Starlight Shooting Stars (#85) with [X] wish sparkle burst
 * - Bond-Reactive Wildlife (#90): instanced butterflies (day/sunset) & dusk fireflies (starlight)
 * Strictly 0 draw calls for inactive effects!
 */
export class WeatherEffectsController {
  readonly group = new THREE.Group();

  private readonly rainMesh: THREE.InstancedMesh;
  private readonly rainbowMesh: THREE.Mesh;
  private readonly rainbowMat: THREE.MeshBasicMaterial;
  private readonly shootingStar: THREE.Mesh;
  private readonly wildlifeMesh: THREE.InstancedMesh;
  private readonly wildlifeMat: THREE.MeshBasicMaterial;

  private readonly rainOffsets: Float32Array;
  private readonly dummy = new THREE.Object3D();
  private readonly colorTmp = new THREE.Color();

  private sunShowerRemaining = 0;
  private nextShowerTimer = 75;
  private sunShowerBlend = 0;

  private shootingStarTimer = 0;
  private shootingStarCooldown = 12;
  private readonly shootingStarStart = new THREE.Vector3();
  private readonly shootingStarEnd = new THREE.Vector3();

  private bondLevel: 1 | 2 | 3 = 1;
  private boardModeCulled = true;
  private currentBreeze = 1.0;

  constructor() {
    this.group.name = 'weather_effects_controller';

    // 1. 180 Instanced Tropical Rain Streaks (#82)
    const rainGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.65, 4);
    const rainMat = new THREE.MeshBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, RAIN_STREAK_COUNT);
    this.rainMesh.name = 'tropical_rain_streaks';
    this.rainMesh.visible = false;
    this.rainMesh.frustumCulled = false;
    this.group.add(this.rainMesh);

    this.rainOffsets = new Float32Array(RAIN_STREAK_COUNT * 3);
    for (let i = 0; i < RAIN_STREAK_COUNT; i++) {
      this.rainOffsets[i * 3] = (Math.random() - 0.5) * 24;
      this.rainOffsets[i * 3 + 1] = Math.random() * 11;
      this.rainOffsets[i * 3 + 2] = (Math.random() - 0.5) * 24;
    }

    // 2. Pastel Vertex-Colored Rainbow Arc at (0, 9, -28)
    const rainbowGeo = this.buildRainbowGeometry();
    this.rainbowMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    });
    this.rainbowMesh = new THREE.Mesh(rainbowGeo, this.rainbowMat);
    this.rainbowMesh.name = 'tropical_rainbow_arc';
    this.rainbowMesh.position.set(0, 9, -28);
    this.rainbowMesh.visible = false;
    this.group.add(this.rainbowMesh);

    // 3. Starlight Shooting Star (#85)
    const starGeo = new THREE.ConeGeometry(0.14, 2.8, 5);
    starGeo.rotateZ(Math.PI / 2);
    const starMat = new THREE.MeshBasicMaterial({
      color: '#fef08a',
      transparent: true,
      opacity: 0.92,
      fog: false,
    });
    this.shootingStar = new THREE.Mesh(starGeo, starMat);
    this.shootingStar.name = 'starlight_shooting_star';
    this.shootingStar.visible = false;
    this.group.add(this.shootingStar);

    // 4. Bond-Reactive Wildlife (Butterflies / Fireflies in 1 InstancedMesh #90)
    const wildGeo = new THREE.PlaneGeometry(0.12, 0.08);
    this.wildlifeMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.wildlifeMesh = new THREE.InstancedMesh(wildGeo, this.wildlifeMat, WILDLIFE_COUNT);
    this.wildlifeMesh.name = 'bond_reactive_wildlife';
    this.wildlifeMesh.visible = false;
    this.wildlifeMesh.frustumCulled = false;
    this.group.add(this.wildlifeMesh);
  }

  private buildRainbowGeometry(): THREE.BufferGeometry {
    const segs = 28;
    const bands = 6;
    const palette = ['#fca5a5', '#fdba74', '#fde047', '#86efac', '#7dd3fc', '#c4b5fd'];
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const c = new THREE.Color();

    for (let b = 0; b < bands; b++) {
      const rIn = 11.0 + b * 0.48;
      const rOut = rIn + 0.48;
      c.set(palette[b]);
      const baseVertex = positions.length / 3;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        positions.push(ca * rIn, sa * rIn - 6.5, 0, ca * rOut, sa * rOut - 6.5, 0);
        colors.push(c.r, c.g, c.b, c.r, c.g, c.b);
      }
      for (let i = 0; i < segs; i++) {
        const v = baseVertex + i * 2;
        indices.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return geo;
  }

  setBondLevel(level: 1 | 2 | 3): void {
    this.bondLevel = level;
  }

  setBoardModeCulling(isBoardOrMenu: boolean): void {
    this.boardModeCulled = isBoardOrMenu;
    if (isBoardOrMenu) {
      this.wildlifeMesh.visible = false;
    }
  }

  triggerSunShower(): void {
    this.sunShowerRemaining = SUN_SHOWER_DURATION_SEC;
  }

  hasActiveShootingStar(): boolean {
    return this.shootingStar.visible && this.shootingStarTimer > 0;
  }

  consumeShootingStarWish(): THREE.Vector3 | null {
    if (!this.hasActiveShootingStar()) return null;
    this.shootingStar.visible = false;
    this.shootingStarTimer = 0;
    this.shootingStarCooldown = 14;
    return this.shootingStar.position.clone();
  }

  getBreezeStrength(): number {
    return this.currentBreeze;
  }

  getSunShower01(): number {
    return this.sunShowerBlend;
  }

  update(dt: number, elapsedTime: number, timeOfDay: TimeOfDay, anchorPos: THREE.Vector3): void {
    // 1. Dynamic Breeze Gusts (#83)
    this.currentBreeze =
      0.85 + Math.sin(elapsedTime * 0.42) * 0.35 + Math.max(0, Math.sin(elapsedTime * 0.17)) * 0.55;

    // 2. Passing Tropical Sun-Shower & Rainbow (#82)
    if (timeOfDay !== 'starlight' && !this.boardModeCulled) {
      if (this.sunShowerRemaining > 0) {
        this.sunShowerRemaining = Math.max(0, this.sunShowerRemaining - dt);
      } else {
        this.nextShowerTimer -= dt;
        if (this.nextShowerTimer <= 0) {
          this.sunShowerRemaining = SUN_SHOWER_DURATION_SEC;
          this.nextShowerTimer = 110;
        }
      }
    } else {
      this.sunShowerRemaining = 0;
    }

    const showerTarget = this.sunShowerRemaining > 0 ? 1 : 0;
    this.sunShowerBlend = THREE.MathUtils.lerp(
      this.sunShowerBlend,
      showerTarget,
      1 - Math.exp(-1.8 * dt),
    );

    this.rainMesh.visible = this.sunShowerBlend > 0.05;
    if (this.rainMesh.visible) {
      for (let i = 0; i < RAIN_STREAK_COUNT; i++) {
        let y = this.rainOffsets[i * 3 + 1] - dt * 11.5;
        if (y < 0) y += 11;
        this.rainOffsets[i * 3 + 1] = y;
        this.dummy.position.set(
          anchorPos.x + this.rainOffsets[i * 3],
          y,
          anchorPos.z + this.rainOffsets[i * 3 + 2],
        );
        this.dummy.rotation.set(0, 0, -0.14 * this.currentBreeze);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    }

    this.rainbowMesh.visible = this.sunShowerBlend > 0.04;
    if (this.rainbowMesh.visible) {
      this.rainbowMat.opacity = this.sunShowerBlend * 0.38;
    }

    // 3. Starlight Shooting Stars (#85)
    if (timeOfDay === 'starlight') {
      if (this.shootingStarTimer > 0) {
        this.shootingStarTimer -= dt;
        const p = 1 - Math.max(0, this.shootingStarTimer) / 2.2;
        this.shootingStar.position.lerpVectors(this.shootingStarStart, this.shootingStarEnd, p);
        this.shootingStar.visible = this.shootingStarTimer > 0;
      } else {
        this.shootingStarCooldown -= dt;
        if (this.shootingStarCooldown <= 0) {
          this.shootingStarTimer = 2.2;
          this.shootingStarCooldown = 14 + Math.random() * 10;
          this.shootingStarStart.set(-18 + Math.random() * 12, 18 + Math.random() * 6, -34);
          this.shootingStarEnd.set(
            this.shootingStarStart.x + 22,
            this.shootingStarStart.y - 7,
            -34,
          );
          this.shootingStar.position.copy(this.shootingStarStart);
          this.shootingStar.visible = true;
        }
      }
    } else {
      this.shootingStar.visible = false;
      this.shootingStarTimer = 0;
    }

    // 4. Bond-Reactive Butterflies & Fireflies (#90)
    const activeWildlife = this.boardModeCulled ? 0 : this.bondLevel * 8;
    this.wildlifeMesh.count = activeWildlife;
    this.wildlifeMesh.visible = activeWildlife > 0;
    if (activeWildlife > 0) {
      const isNight = timeOfDay === 'starlight';
      for (let i = 0; i < activeWildlife; i++) {
        const a = elapsedTime * (0.65 + (i % 4) * 0.2) + i * 1.3;
        const r = 4.2 + (i % 6) * 2.4;
        const wx = Math.cos(a) * r;
        const wz = 4.0 + Math.sin(a * 0.85) * r * 0.7;
        const wy = 0.75 + Math.sin(elapsedTime * 3.4 + i) * 0.35;
        this.dummy.position.set(wx, wy, wz);
        this.dummy.rotation.set(0, -a, Math.sin(elapsedTime * 14 + i) * (isNight ? 0.1 : 0.7));
        this.dummy.scale.setScalar(isNight ? 0.55 + Math.sin(elapsedTime * 5 + i) * 0.25 : 1.0);
        this.dummy.updateMatrix();
        this.wildlifeMesh.setMatrixAt(i, this.dummy.matrix);
        this.colorTmp.set(isNight ? '#fde047' : i % 2 === 0 ? '#fb7185' : '#38bdf8');
        this.wildlifeMesh.setColorAt(i, this.colorTmp);
      }
      this.wildlifeMesh.instanceMatrix.needsUpdate = true;
      if (this.wildlifeMesh.instanceColor) this.wildlifeMesh.instanceColor.needsUpdate = true;
    }
  }
}
