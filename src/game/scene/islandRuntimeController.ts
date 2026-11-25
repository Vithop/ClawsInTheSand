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

/**
 * Composes the expanded 45m x 35m island landmarks, proximity interactables,
 * and smooth camera glides for in-world mini-games and Shrine interactions.
 */
export class IslandRuntimeController {
  public readonly landmarks: IslandLandmarksHandle;
  public readonly cameraGlide = new CameraGlideController();
  private nearestInteractable: IslandInteractable | null = null;
  private onNearestChange?: (target: IslandInteractable | null) => void;

  constructor(scene: THREE.Scene) {
    this.landmarks = buildIslandLandmarks(scene);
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
    playerPos: THREE.Vector3
  ): void {
    this.landmarks.update(totalTime);
    this.cameraGlide.update(camera, dt);

    if (isFirstPerson && !this.cameraGlide.isGliding()) {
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
