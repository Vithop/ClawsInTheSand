import * as THREE from 'three';
import {
  buildIslandLandmarks,
  type IslandInteractable,
  type IslandLandmarksHandle,
} from '../../threeJSAssets/environment/islandLandmarks';
import {
  CameraGlideController,
  type CameraGlideTarget,
  findNearestInteractable,
} from './islandInteractionManager';
import { type ObstacleCollider } from './firstPersonCatController';
import { DEFAULT_FP_MOVEMENT_CONFIG } from '../fpMovementPhysics';
import { MinigameStationManager } from '../minigames/minigameStationManager';
import { type MinigameHudState } from '../minigames/minigameTypes';
import { type RealmId, type WorldProgressState } from '../worldProgress';
import {
  buildBeachShrineAndKittens,
  type BeachShrineHandle,
} from '../../threeJSAssets/environment/beachShrine';
import { type BeachEnvironmentController } from '../../threeJSAssets/environment/beachEnvironment';
import { SandMenuStage3D } from '../../threeJSAssets/environment/sandMenuStage';

/**
 * Composes the expanded 45m x 35m island landmarks, proximity interactables,
 * in-world 3D mini-game stations, 3D Sand Menu stage, and smooth camera glides.
 */
export class IslandRuntimeController {
  public readonly landmarks: IslandLandmarksHandle;
  public readonly cameraGlide = new CameraGlideController();
  public readonly minigames: MinigameStationManager;
  public readonly sandMenu: SandMenuStage3D;
  private readonly shrine: BeachShrineHandle;
  private nearestInteractable: IslandInteractable | null = null;
  private onNearestChange?: (target: IslandInteractable | null) => void;

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    env: BeachEnvironmentController,
    isSoftwareGl: boolean,
    onEmitSand?: (pos: THREE.Vector3, dir: THREE.Vector3, count: number) => void
  ) {
    this.landmarks = buildIslandLandmarks(scene);
    this.shrine = buildBeachShrineAndKittens(scene, this.landmarks.shrineAnchor, camera);
    this.minigames = new MinigameStationManager(
      scene,
      this.landmarks,
      () => this.shrine.getCarriedKittenCount(),
      onEmitSand
    );
    this.landmarks.interactables.push(...this.shrine.kittenInteractables);
    this.sandMenu = new SandMenuStage3D(scene, camera, env, isSoftwareGl, onEmitSand);
  }

  public syncWorldProgress(progress: WorldProgressState): void {
    this.shrine.syncProgress(progress);
  }

  public setMinigameCallbacks(
    onHudChange: (hud: MinigameHudState | null) => void,
    onWinRealm: (realm: RealmId) => void
  ): void {
    this.minigames.setCallbacks(onHudChange, onWinRealm);
  }

  public startMinigame(realmId: RealmId, camera: THREE.PerspectiveCamera): boolean {
    return this.minigames.startStation(realmId, camera, this.cameraGlide);
  }

  public syncResponsiveCamera(camera: THREE.PerspectiveCamera): void {
    this.minigames.syncResponsiveCamera(camera, this.cameraGlide);
  }

  public exitMinigame(
    camera?: THREE.PerspectiveCamera,
    fpCat?: {
      getPosition: () => THREE.Vector3;
      getYawPitch: () => { yaw: number; pitch: number };
      setInputPaused: (p: boolean) => void;
    },
    isFirstPerson?: boolean
  ): void {
    this.minigames.exitStation();
    if (isFirstPerson && camera && fpCat) {
      const pos = fpCat.getPosition();
      const { yaw, pitch } = fpCat.getYawPitch();
      const lookDir = new THREE.Vector3(
        -Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch),
        -Math.cos(yaw) * Math.cos(pitch)
      );
      this.glideCameraTo(
        camera,
        {
          position: pos,
          lookAt: pos.clone().addScaledVector(lookDir, 3),
          fov: DEFAULT_FP_MOVEMENT_CONFIG.standingFov,
        },
        0.45,
        () => fpCat.setInputPaused(false)
      );
    }
  }

  public getObstacleColliders(): ObstacleCollider[] {
    return this.landmarks.colliders.map((c) => ({
      id: c.id,
      radius: c.radius,
      getPosition: (out: THREE.Vector3) => out.set(c.x, 0, c.z),
    }));
  }

  public onNearestInteractableChange(cb: (target: IslandInteractable | null) => void): void {
    this.onNearestChange = cb;
  }

  public getNearestInteractable(): IslandInteractable | null {
    return this.nearestInteractable;
  }

  public glideCameraTo(
    camera: THREE.PerspectiveCamera,
    target: CameraGlideTarget,
    durationSec = 0.55,
    onComplete?: () => void
  ): void {
    this.cameraGlide.startGlide(camera, target, durationSec, onComplete);
  }

  public update(
    camera: THREE.PerspectiveCamera,
    dt: number,
    totalTime: number,
    isFirstPerson: boolean,
    playerPos: THREE.Vector3,
    aspect = 1.6
  ): void {
    this.landmarks.update(totalTime);
    const showPiggyback =
      isFirstPerson && !this.cameraGlide.isGliding() && this.minigames.getActiveRealm() === null;
    this.shrine.update(dt, totalTime, showPiggyback);
    this.sandMenu.update(camera, dt, totalTime, aspect);
    this.cameraGlide.update(camera, dt);
    this.minigames.update(dt, totalTime);

    if (
      isFirstPerson &&
      !this.cameraGlide.isGliding() &&
      this.minigames.getActiveRealm() === null
    ) {
      const next = findNearestInteractable(playerPos, this.landmarks.interactables);
      if (next?.id !== this.nearestInteractable?.id) {
        this.nearestInteractable = next;
        this.onNearestChange?.(next);
      }
    } else if (this.nearestInteractable !== null) {
      this.nearestInteractable = null;
      this.onNearestChange?.(null);
    }
  }
}
