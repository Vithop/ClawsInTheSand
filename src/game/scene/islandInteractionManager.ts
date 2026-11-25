import * as THREE from 'three';
import { type IslandInteractable } from '../../threeJSAssets/environment/islandLandmarks';

/**
 * Finds the nearest interactable target within range of the player's cat position.
 */
export function findNearestInteractable(
  playerPos: THREE.Vector3,
  interactables: readonly IslandInteractable[]
): IslandInteractable | null {
  let best: IslandInteractable | null = null;
  let bestDistSq = Infinity;

  for (const item of interactables) {
    const dx = playerPos.x - item.position.x;
    const dz = playerPos.z - item.position.z;
    const distSq = dx * dx + dz * dz;
    if (distSq <= item.radius * item.radius && distSq < bestDistSq) {
      bestDistSq = distSq;
      best = item;
    }
  }
  return best;
}

export interface CameraGlideTarget {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  fov?: number;
}

/**
 * Smoothly interpolates the camera between First-Person Cat POV and in-world 3D mini-game stations.
 */
export class CameraGlideController {
  private active = false;
  private elapsed = 0;
  private duration = 0.55;
  private readonly startPos = new THREE.Vector3();
  private readonly startLookAt = new THREE.Vector3();
  private readonly endPos = new THREE.Vector3();
  private readonly endLookAt = new THREE.Vector3();
  private startFov = 68;
  private endFov = 54;
  private readonly tempPos = new THREE.Vector3();
  private readonly tempLook = new THREE.Vector3();
  private onComplete?: () => void;

  public startGlide(
    camera: THREE.PerspectiveCamera,
    target: CameraGlideTarget,
    durationSec = 0.55,
    onComplete?: () => void
  ): void {
    this.active = true;
    this.elapsed = 0;
    this.duration = Math.max(0.05, durationSec);
    this.startPos.copy(camera.position);

    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    this.startLookAt.copy(camera.position).addScaledVector(forward, 3.0);

    this.endPos.copy(target.position);
    this.endLookAt.copy(target.lookAt);
    this.startFov = camera.fov;
    this.endFov = target.fov ?? 54;
    this.onComplete = onComplete;
  }

  public isGliding(): boolean {
    return this.active;
  }

  public update(camera: THREE.PerspectiveCamera, dt: number): void {
    if (!this.active) return;
    this.elapsed += dt;
    const t = Math.min(1, this.elapsed / this.duration);
    const smooth = t * t * (3 - 2 * t);

    this.tempPos.lerpVectors(this.startPos, this.endPos, smooth);
    this.tempLook.lerpVectors(this.startLookAt, this.endLookAt, smooth);

    camera.position.copy(this.tempPos);
    camera.lookAt(this.tempLook);
    camera.fov = THREE.MathUtils.lerp(this.startFov, this.endFov, smooth);
    camera.updateProjectionMatrix();

    if (t >= 1) {
      this.active = false;
      const cb = this.onComplete;
      this.onComplete = undefined;
      cb?.();
    }
  }
}
