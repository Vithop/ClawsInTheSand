import * as THREE from 'three';
import { isEditableEventTarget } from '../interactionGuards';
import {
  CameraGlideController,
  resolveResponsiveCameraTarget,
  type CameraPoseTarget,
} from '../scene/cameraGlideController';
import { BeachVolleyball3D } from './beachVolleyball3D';
import { ConchMelody3D } from './conchMelody3D';
import { Connect4Game3D } from './connect4Game3D';
import type {
  MinigameController,
  MinigameEnterContext,
  MinigameHudState,
  MinigameId,
} from './minigameTypes';
import { ShellShuffle3D } from './shellShuffle3D';

export class MinigameStationManager {
  readonly group = new THREE.Group();
  private readonly stations: Record<MinigameId, MinigameController>;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly glide: CameraGlideController;
  private readonly raycaster = new THREE.Raycaster();

  private activeStation: MinigameController | null = null;
  private returnPose: CameraPoseTarget | null = null;
  private exiting = false;
  private boundDomElement: HTMLElement | null = null;

  constructor(deps: { camera: THREE.PerspectiveCamera; glide: CameraGlideController }) {
    this.camera = deps.camera;
    this.glide = deps.glide;
    this.group.name = 'minigame_stations_root';

    this.stations = {
      shell_shuffle: new ShellShuffle3D(),
      beach_volleyball: new BeachVolleyball3D(),
      conch_melody: new ConchMelody3D(),
      connect4: new Connect4Game3D(),
    };

    for (const st of Object.values(this.stations)) {
      this.group.add(st.group);
    }
    this.setBoardModeCulling(true);
  }

  attachDomListeners(domElement: HTMLElement): void {
    if (this.boundDomElement) return;
    this.boundDomElement = domElement;
    domElement.addEventListener('click', this.onCanvasClick);
    window.addEventListener('keydown', this.onWindowKeyDown);
  }

  detachDomListeners(): void {
    if (this.boundDomElement) {
      this.boundDomElement.removeEventListener('click', this.onCanvasClick);
      this.boundDomElement = null;
    }
    window.removeEventListener('keydown', this.onWindowKeyDown);
  }

  private readonly onCanvasClick = (e: MouseEvent): void => {
    if (!this.isActive() || !this.boundDomElement) return;
    const rect = this.boundDomElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.handlePointerClick(ndcX, ndcY);
  };

  private readonly onWindowKeyDown = (e: KeyboardEvent): void => {
    if (!this.isActive() || isEditableEventTarget(e.target)) return;
    this.handleKeyDown(e);
  };

  isActive(): boolean {
    return this.activeStation !== null || this.exiting;
  }

  getActiveId(): MinigameId | null {
    return this.activeStation?.id ?? null;
  }

  getActiveHudState(): MinigameHudState | null {
    return this.activeStation ? this.activeStation.getHudState() : null;
  }

  setBoardModeCulling(isBoardOrMenu: boolean): void {
    const show = !isBoardOrMenu;
    for (const st of Object.values(this.stations)) {
      st.setVisible(show || st === this.activeStation);
    }
  }

  launch(id: MinigameId, ctx: MinigameEnterContext, aspect: number): boolean {
    if (this.activeStation || this.exiting) return false;
    const station = this.stations[id];
    if (!station) return false;

    const fwd = new THREE.Vector3();
    this.camera.getWorldDirection(fwd);
    this.returnPose = {
      position: this.camera.position.clone(),
      lookAt: this.camera.position.clone().addScaledVector(fwd, 2.5),
      fov: this.camera.fov,
    };

    this.activeStation = station;
    station.enter(ctx);

    const basePose = station.getBaseCameraPose();
    const target = resolveResponsiveCameraTarget(
      basePose.position,
      basePose.lookAt,
      basePose.fov,
      aspect,
    );
    this.glide.glideTo(this.camera, target, 0.55);
    ctx.onHudChanged();
    return true;
  }

  /**
   * Unconditional & idempotent exit back to FP Cat POV (0.45s cubic glide).
   */
  exit(onComplete?: () => void): void {
    const prev = this.activeStation;
    this.activeStation = null;
    if (prev) {
      prev.exit();
    }

    if (this.returnPose) {
      const target = this.returnPose;
      this.returnPose = null;
      this.exiting = true;
      this.glide.glideTo(this.camera, target, 0.45, () => {
        this.exiting = false;
        onComplete?.();
      });
    } else {
      this.exiting = false;
      this.glide.cancel();
      onComplete?.();
    }
  }

  /**
   * Immediate synchronous teardown (used on mode switch or dispose).
   */
  forceExit(): void {
    if (this.activeStation) {
      this.activeStation.exit();
      this.activeStation = null;
    }
    this.returnPose = null;
    this.exiting = false;
    this.glide.cancel();
  }

  syncCameraAspect(aspect: number): void {
    if (!this.activeStation || this.glide.isGliding()) return;
    const base = this.activeStation.getBaseCameraPose();
    const target = resolveResponsiveCameraTarget(base.position, base.lookAt, base.fov, aspect);
    this.camera.position.copy(target.position);
    this.camera.lookAt(target.lookAt);
    if (Math.abs(this.camera.fov - target.fov) > 0.05) {
      this.camera.fov = target.fov;
      this.camera.updateProjectionMatrix();
    }
  }

  update(dt: number, elapsedTime: number): void {
    this.activeStation?.update(dt, elapsedTime);
  }

  handlePointerClick(ndcX: number, ndcY: number): boolean {
    if (!this.activeStation || this.glide.isGliding()) return false;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    return this.activeStation.handlePointerClick(this.raycaster);
  }

  handleKeyDown(e: KeyboardEvent): boolean {
    if (!this.activeStation) return false;
    return this.activeStation.handleKeyDown(e);
  }

  handleHudAction(actionId: string): void {
    this.activeStation?.handleHudAction(actionId);
  }
}
