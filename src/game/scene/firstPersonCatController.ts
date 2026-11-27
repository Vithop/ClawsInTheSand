import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { disposeObject3DResources } from '../../threeJSAssets/shared/resourceDisposer';
import { clampDeltaTime } from '../interactionGuards';
import { isEditableEventTarget } from '../keyboardActions';
import {
  buildTaboonFrontLimbSegment,
  buildTaboonPawMesh,
} from '../../threeJSAssets/characters/taboon/taboonLimbBuilder';
import { createTaboonMaterials } from '../../threeJSAssets/characters/taboon/taboonMeshBuilder';
import {
  createFpPawPrintTexture,
  createFpScratchTexture,
} from '../../threeJSAssets/textures/fpCatDecalTextures';
import { getIslandSurfaceHeight } from '../../threeJSAssets/environment/islandLandmarks';

export interface ObstacleCollider {
  id: string;
  getPosition: (out: THREE.Vector3) => void;
  radius: number;
}

export interface FirstPersonCatOptions {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  domElement: HTMLElement;
  colliders: ObstacleCollider[];
  onScratchEmit?: (worldPos: THREE.Vector3, dir: THREE.Vector3) => void;
}

interface SandDecalSlot {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  age: number;
  active: boolean;
}

const DECAL_POOL_SIZE = 64;
const DECAL_LIFETIME_SEC = 12.0;
const CAT_EYE_HEIGHT = 0.34;
const CAT_RADIUS = 0.24;
const WALK_SPEED = 3.6;
const SPRINT_SPEED = 5.4;
const PAW_STEP_DIST = 0.42;
const ISLAND_MIN_X = -21.5;
const ISLAND_MAX_X = 21.5;
const ISLAND_MIN_Z = -6.4;
const ISLAND_MAX_Z = 16.5;
const SHALLOW_WATER_Z = -2.35;

export class FirstPersonCatController {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly domElement: HTMLElement;
  private readonly colliders: ObstacleCollider[];
  private readonly onScratchEmit?: (worldPos: THREE.Vector3, dir: THREE.Vector3) => void;

  private active = false;
  private inputPaused = false;
  private savedFov = 54;
  private readonly position = new THREE.Vector3(0, CAT_EYE_HEIGHT, 1.56);
  private currentGroundY = 0;
  private yaw = 0;
  private pitch = -0.06;

  private readonly keys = new Set<string>();
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private dragMoved = false;

  // Viewmodel front paws attached to camera
  private readonly fpPawsGroup = new THREE.Group();
  private readonly leftFpArm: THREE.Group;
  private readonly rightFpArm: THREE.Group;
  private readonly leftFpPaw: THREE.Group;
  private readonly rightFpPaw: THREE.Group;
  private readonly rightFpClaws: THREE.Group[] = [];

  private walkCycle = 0;
  private stepAccumDist = 0;
  private stepLeftNext = true;
  private scratchTimer = 0;
  private readonly scratchDuration = 0.32;

  // Pooled 64-decal ring buffer
  private readonly decalPool: SandDecalSlot[] = [];
  private decalHead = 0;
  private readonly pawPrintTex: THREE.CanvasTexture;
  private readonly scratchTex: THREE.CanvasTexture;
  private readonly decalGeo: THREE.PlaneGeometry;

  private readonly _colliderPos = new THREE.Vector3();
  private readonly _forward = new THREE.Vector3();
  private readonly _right = new THREE.Vector3();
  private readonly _moveDir = new THREE.Vector3();
  private readonly _euler = new THREE.Euler(0, 0, 0, 'YXZ');

  private readonly onKeyDown = (e: KeyboardEvent) => {
    if (!this.active || this.inputPaused || isEditableEventTarget(e.target)) return;
    const code = e.code;
    if (e.shiftKey && code === 'KeyD') return;
    if (
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight'
    ) {
      this.keys.add(code);
    } else if (code === 'Space') {
      e.preventDefault();
      this.triggerScratch();
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private readonly onPointerDown = (e: PointerEvent) => {
    if (!this.active || this.inputPaused || e.button !== 0) return;
    this.isDraggingLook = true;
    this.dragMoved = false;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (document.pointerLockElement !== this.domElement) {
      try {
        Promise.resolve(this.domElement.requestPointerLock?.()).catch(() => {
          // Fallback click-drag continues to work in headless/iframe environments
        });
      } catch {
        // Fallback click-drag continues to work in headless/iframe environments
      }
    }
  };

  private readonly onPointerMove = (e: PointerEvent) => {
    if (!this.active || this.inputPaused) return;
    const sensitivity = 0.0024;
    if (document.pointerLockElement === this.domElement) {
      this.yaw -= e.movementX * sensitivity;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sensitivity, -0.55, 0.75);
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      if (Math.abs(dx) + Math.abs(dy) > 2) {
        this.dragMoved = true;
      }
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.yaw -= dx * sensitivity * 1.4;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sensitivity * 1.4, -0.55, 0.75);
    }
  };

  private readonly onPointerUp = (e: PointerEvent) => {
    if (!this.active || e.button !== 0) return;
    const wasClick = this.isDraggingLook && !this.dragMoved;
    this.isDraggingLook = false;
    if (wasClick) {
      this.triggerScratch();
    }
  };

  constructor(options: FirstPersonCatOptions) {
    this.scene = options.scene;
    this.camera = options.camera;
    this.domElement = options.domElement;
    this.colliders = options.colliders;
    this.onScratchEmit = options.onScratchEmit;

    // Build FP viewmodel paws attached to camera
    this.fpPawsGroup.visible = false;
    this.camera.add(this.fpPawsGroup);

    const taboonMats = createTaboonMaterials();
    const leftBuilt = buildTaboonPawMesh('FpLeft', taboonMats, false);
    this.leftFpPaw = leftBuilt.paw;
    this.leftFpPaw.scale.setScalar(0.95);
    this.leftFpPaw.position.set(-0.14, -0.16, -0.28);
    this.leftFpPaw.rotation.set(-0.18, Math.PI - 0.08, 0.08);
    this.leftFpArm = buildTaboonFrontLimbSegment('FpLeftArm', 0.24, 0.036, 0.032, taboonMats);
    this.leftFpArm.position.set(-0.16, -0.24, -0.16);
    this.leftFpArm.rotation.set(-1.25, 0, -0.1);
    this.fpPawsGroup.add(this.leftFpArm, this.leftFpPaw);

    const rightBuilt = buildTaboonPawMesh('FpRight', taboonMats, true);
    this.rightFpPaw = rightBuilt.paw;
    this.rightFpClaws = rightBuilt.claws;
    this.rightFpPaw.scale.setScalar(0.95);
    this.rightFpPaw.position.set(0.14, -0.16, -0.28);
    this.rightFpPaw.rotation.set(-0.18, Math.PI + 0.08, -0.08);
    this.rightFpArm = buildTaboonFrontLimbSegment('FpRightArm', 0.24, 0.036, 0.032, taboonMats);
    this.rightFpArm.position.set(0.16, -0.24, -0.16);
    this.rightFpArm.rotation.set(-1.25, 0, 0.1);
    this.fpPawsGroup.add(this.rightFpArm, this.rightFpPaw);

    // Build decal textures & 64-slot ring buffer
    this.pawPrintTex = createFpPawPrintTexture();
    this.scratchTex = createFpScratchTexture();
    this.decalGeo = new THREE.PlaneGeometry(0.18, 0.22);
    this.decalGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < DECAL_POOL_SIZE; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.pawPrintTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const mesh = new THREE.Mesh(this.decalGeo, mat);
      mesh.visible = false;
      mesh.position.set(0, 0.006, 0);
      this.scene.add(mesh);
      this.decalPool.push({ mesh, material: mat, age: 0, active: false });
    }

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  private stampDecal(worldX: number, worldZ: number, angleY: number, isScratch: boolean) {
    const surfaceY = getIslandSurfaceHeight(worldX, worldZ);
    // Skip dry-sand paw decals on elevated wooden docks or wading in ocean water
    if (worldZ < SHALLOW_WATER_Z || surfaceY > 0.04) return;
    const slot = this.decalPool[this.decalHead % DECAL_POOL_SIZE];
    this.decalHead = (this.decalHead + 1) % DECAL_POOL_SIZE;

    slot.active = true;
    slot.age = 0;
    slot.material.map = isScratch ? this.scratchTex : this.pawPrintTex;
    slot.material.opacity = isScratch ? 0.72 : 0.55;
    slot.material.needsUpdate = true;
    slot.mesh.position.set(worldX, surfaceY + 0.006, worldZ);
    slot.mesh.rotation.y = angleY;
    slot.mesh.scale.setScalar(isScratch ? 1.5 : 1.0);
    slot.mesh.visible = true;
  }

  public triggerScratch(): void {
    if (!this.active || this.scratchTimer > 0) return;
    this.scratchTimer = this.scratchDuration;
    soundManager.playPawScrape(true);

    const dir = new THREE.Vector3(-Math.sin(this.yaw), 0.35, -Math.cos(this.yaw)).normalize();
    const targetX = THREE.MathUtils.clamp(
      this.position.x - Math.sin(this.yaw) * 0.52,
      ISLAND_MIN_X,
      ISLAND_MAX_X
    );
    const targetZ = THREE.MathUtils.clamp(
      this.position.z - Math.cos(this.yaw) * 0.52,
      ISLAND_MIN_Z,
      ISLAND_MAX_Z
    );
    this.stampDecal(targetX, targetZ, this.yaw, true);
    const surfaceY = getIslandSurfaceHeight(targetX, targetZ);
    this.onScratchEmit?.(new THREE.Vector3(targetX, surfaceY + 0.04, targetZ), dir);
  }

  public activate(): void {
    if (this.active) return;
    this.active = true;
    this.savedFov = this.camera.fov;
    this.camera.fov = 68;
    this.camera.updateProjectionMatrix();

    this.currentGroundY = 0;
    this.position.set(0, CAT_EYE_HEIGHT, 1.56);
    this.yaw = 0;
    this.pitch = -0.06;
    this.walkCycle = 0;
    this.stepAccumDist = 0;
    this.scratchTimer = 0;
    this.keys.clear();
    this.isDraggingLook = false;

    this.fpPawsGroup.visible = true;
    this.syncCamera();
  }

  public deactivate(): void {
    if (!this.active || this.inputPaused) return;
    this.active = false;
    this.keys.clear();
    this.isDraggingLook = false;
    this.fpPawsGroup.visible = false;

    if (document.pointerLockElement === this.domElement) {
      document.exitPointerLock?.();
    }

    this.camera.fov = this.savedFov;
    this.camera.updateProjectionMatrix();
  }

  public isActive(): boolean {
    return this.active;
  }

  public setInputPaused(paused: boolean): void {
    this.inputPaused = paused;
    if (paused) {
      this.keys.clear();
      this.isDraggingLook = false;
      if (document.pointerLockElement === this.domElement) {
        document.exitPointerLock?.();
      }
    }
  }

  public setViewmodelVisible(visible: boolean): void {
    this.fpPawsGroup.visible = this.active && visible;
  }

  public getPosition(out = new THREE.Vector3()): THREE.Vector3 {
    return out.copy(this.position);
  }

  public getYawPitch(): { yaw: number; pitch: number } {
    return { yaw: this.yaw, pitch: this.pitch };
  }

  public update(dt: number, totalTime: number): void {
    const clampedDt = clampDeltaTime(dt, 0.05);

    // Always fade active decals even when not moving
    for (const slot of this.decalPool) {
      if (!slot.active) continue;
      slot.age += clampedDt;
      if (slot.age >= DECAL_LIFETIME_SEC) {
        slot.active = false;
        slot.mesh.visible = false;
      } else {
        const lifeRatio = 1 - slot.age / DECAL_LIFETIME_SEC;
        slot.material.opacity = lifeRatio * 0.6;
      }
    }

    if (!this.active || this.inputPaused) return;

    // 1. Horizontal locomotion from WASD / Arrow keys
    let moveForward = 0;
    let moveRight = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;

    this._forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    this._moveDir.set(0, 0, 0);
    if (moveForward !== 0) this._moveDir.addScaledVector(this._forward, moveForward);
    if (moveRight !== 0) this._moveDir.addScaledVector(this._right, moveRight);

    const isMoving = this._moveDir.lengthSq() > 0.001;
    if (isMoving) {
      this._moveDir.normalize();
      const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const isWading = this.position.z < SHALLOW_WATER_Z;
      const speed = (sprinting ? SPRINT_SPEED : WALK_SPEED) * (isWading ? 0.78 : 1.0);
      const stepX = this._moveDir.x * speed * clampedDt;
      const stepZ = this._moveDir.z * speed * clampedDt;

      this.position.x += stepX;
      this.position.z += stepZ;

      // Resolve circle-vs-circle obstacle colliders
      for (const col of this.colliders) {
        col.getPosition(this._colliderPos);
        const dx = this.position.x - this._colliderPos.x;
        const dz = this.position.z - this._colliderPos.z;
        const minDist = CAT_RADIUS + col.radius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = (minDist - dist) / dist;
          this.position.x += dx * push;
          this.position.z += dz * push;
        }
      }

      // Clamp to walkable 45m x 35m coastal island bounds
      this.position.x = THREE.MathUtils.clamp(this.position.x, ISLAND_MIN_X, ISLAND_MAX_X);
      this.position.z = THREE.MathUtils.clamp(this.position.z, ISLAND_MIN_Z, ISLAND_MAX_Z);

      const horizDist = Math.hypot(stepX, stepZ);
      this.walkCycle += clampedDt * (sprinting ? 14 : 10);
      this.stepAccumDist += horizDist;

      if (this.stepAccumDist >= PAW_STEP_DIST) {
        this.stepAccumDist = 0;
        const lateral = (this.stepLeftNext ? -1 : 1) * 0.09;
        this.stepLeftNext = !this.stepLeftNext;
        const px = this.position.x + Math.cos(this.yaw) * lateral;
        const pz = this.position.z - Math.sin(this.yaw) * lateral;
        if (pz < SHALLOW_WATER_Z) {
          this.onScratchEmit?.(new THREE.Vector3(px, 0.08, pz), new THREE.Vector3(0, 0.85, 0));
        } else {
          this.stampDecal(px, pz, this.yaw, false);
        }
      }
    }

    // 2. Smooth deck/ramp/water elevation + eye-level walk bob
    const targetGroundY = getIslandSurfaceHeight(this.position.x, this.position.z);
    const groundLerp = 1 - Math.exp(-14 * clampedDt);
    this.currentGroundY = THREE.MathUtils.lerp(this.currentGroundY, targetGroundY, groundLerp);
    const waterWaveBob =
      this.position.z < SHALLOW_WATER_Z
        ? Math.sin(totalTime * 2.4 + this.position.x * 0.4) * 0.025
        : 0;
    const walkBob = isMoving
      ? Math.sin(this.walkCycle * 2) * 0.018
      : Math.sin(totalTime * 2.2) * 0.004;
    this.position.y = this.currentGroundY + CAT_EYE_HEIGHT + walkBob + waterWaveBob;
    this.syncCamera();

    // 3. Animate FP viewmodel paws
    const idleBreath = Math.sin(totalTime * 2.4) * 0.005;
    const leftSwing = isMoving ? Math.sin(this.walkCycle) * 0.035 : 0;
    const rightSwing = isMoving ? -Math.sin(this.walkCycle) * 0.035 : 0;

    this.leftFpPaw.position.set(
      -0.14,
      -0.16 + idleBreath + Math.max(0, leftSwing) * 0.5,
      -0.28 - leftSwing
    );
    this.leftFpArm.position.set(-0.16, -0.24 + idleBreath, -0.16 - leftSwing * 0.6);

    if (this.scratchTimer > 0) {
      this.scratchTimer = Math.max(0, this.scratchTimer - clampedDt);
      const p = 1 - this.scratchTimer / this.scratchDuration;
      const thrust = Math.sin(p * Math.PI);
      this.rightFpPaw.position.set(
        0.12 - thrust * 0.05,
        -0.14 - thrust * 0.04,
        -0.28 - thrust * 0.18
      );
      this.rightFpPaw.rotation.set(-0.18 + thrust * 0.45, Math.PI + 0.08, -0.08 - thrust * 0.25);
      const clawScale = 0.2 + thrust * 0.8;
      for (const c of this.rightFpClaws) {
        c.scale.setScalar(clawScale);
      }
    } else {
      this.rightFpPaw.position.set(
        0.14,
        -0.16 + idleBreath + Math.max(0, rightSwing) * 0.5,
        -0.28 - rightSwing
      );
      this.rightFpPaw.rotation.set(-0.18, Math.PI + 0.08, -0.08);
      for (const c of this.rightFpClaws) {
        c.scale.setScalar(0.2);
      }
    }
    this.rightFpArm.position.set(0.16, -0.24 + idleBreath, -0.16 - rightSwing * 0.6);
  }

  private syncCamera() {
    this.camera.position.copy(this.position);
    this._euler.set(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(this._euler);
  }

  public dispose(): void {
    this.deactivate();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);

    this.camera.remove(this.fpPawsGroup);
    disposeObject3DResources(this.fpPawsGroup);

    for (const slot of this.decalPool) {
      this.scene.remove(slot.mesh);
      slot.material.dispose();
    }
    this.decalGeo.dispose();
    this.pawPrintTex.dispose();
    this.scratchTex.dispose();
  }
}
