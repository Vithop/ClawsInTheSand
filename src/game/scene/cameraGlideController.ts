import * as THREE from 'three';

export interface CameraPoseTarget {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  fov: number;
}

/**
 * Responsive portrait camera dolly & vFOV widening (Section 3.5):
 * For portrait viewports (aspect < 1.12), pulls camera radially back from lookAt by
 * min(1.62, sqrt(1.12 / max(0.35, aspect))) and widens vertical FOV capped at 78 deg.
 */
export function resolveResponsiveCameraTarget(
  basePos: THREE.Vector3,
  baseLookAt: THREE.Vector3,
  baseFov: number,
  aspect: number,
  outPos = new THREE.Vector3(),
  outLookAt = new THREE.Vector3(),
): CameraPoseTarget {
  outLookAt.copy(baseLookAt);
  if (aspect >= 1.12) {
    outPos.copy(basePos);
    return { position: outPos, lookAt: outLookAt, fov: baseFov };
  }

  const dollyFactor = Math.min(1.62, Math.sqrt(1.12 / Math.max(0.35, aspect)));
  outPos.subVectors(basePos, baseLookAt).multiplyScalar(dollyFactor).add(baseLookAt);
  const widenedFov = Math.min(78, baseFov + (1.12 - Math.max(0.35, aspect)) * 18);
  return { position: outPos, lookAt: outLookAt, fov: widenedFov };
}

/**
 * Smoothstep Camera Glide Controller for in-world 3D Mini-Game stations (0.55s entry, 0.45s return).
 */
export class CameraGlideController {
  private active = false;
  private duration = 0.55;
  private elapsed = 0;

  private readonly startPos = new THREE.Vector3();
  private readonly startQuat = new THREE.Quaternion();
  private startFov = 68;

  private readonly targetPos = new THREE.Vector3();
  private readonly targetQuat = new THREE.Quaternion();
  private targetFov = 52;
  private onComplete: (() => void) | null = null;

  private readonly lookMat = new THREE.Matrix4();
  private readonly upVec = new THREE.Vector3(0, 1, 0);

  isGliding(): boolean {
    return this.active;
  }

  glideTo(
    camera: THREE.PerspectiveCamera,
    target: CameraPoseTarget,
    durationSec = 0.55,
    onComplete?: () => void,
  ): void {
    this.startPos.copy(camera.position);
    this.startQuat.copy(camera.quaternion);
    this.startFov = camera.fov;

    this.targetPos.copy(target.position);
    this.lookMat.lookAt(target.position, target.lookAt, this.upVec);
    this.targetQuat.setFromRotationMatrix(this.lookMat);
    this.targetFov = target.fov;

    this.duration = Math.max(0.05, durationSec);
    this.elapsed = 0;
    this.active = true;
    this.onComplete = onComplete ?? null;
  }

  cancel(): void {
    this.active = false;
    this.onComplete = null;
  }

  update(camera: THREE.PerspectiveCamera, dt: number): boolean {
    if (!this.active) return false;
    this.elapsed += dt;
    const t = Math.min(1, this.elapsed / this.duration);
    const smooth = t * t * (3 - 2 * t);

    camera.position.lerpVectors(this.startPos, this.targetPos, smooth);
    camera.quaternion.slerpQuaternions(this.startQuat, this.targetQuat, smooth);
    camera.fov = THREE.MathUtils.lerp(this.startFov, this.targetFov, smooth);
    camera.updateProjectionMatrix();

    if (t >= 1) {
      this.active = false;
      const cb = this.onComplete;
      this.onComplete = null;
      cb?.();
    }
    return true;
  }
}
