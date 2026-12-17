import * as THREE from 'three';

const ORBIT_RADIUS = 1.72;
const NEUTRAL_PITCH = 0.625; // ~35.8 deg
const MIN_PITCH = THREE.MathUtils.degToRad(28);
const MAX_PITCH = THREE.MathUtils.degToRad(58);
const MAX_YAW = THREE.MathUtils.degToRad(18);
const DRAG_THRESHOLD_PX = 8;

const BOARD_ORBIT_CENTER = new THREE.Vector3(0, 0, -0.2);
const BOARD_LOOK_AT = new THREE.Vector3(0, 0.24, -0.54);

/**
 * Bounded drag orbit controller for the 3D Beach Tic-Tac-Toe board:
 * - Neutral pose: ORBIT_RADIUS = 1.72, NEUTRAL_PITCH = 0.625 rad around (0, 0, -0.2)
 *   -> pos (0, 1.006, 1.196) looking at (0, 0.24, -0.54)
 * - Bounded drag: yaw +-18 deg, pitch 28-58 deg, >8px drag threshold
 * - Elastic spring-back (4.5 / 9.0), subtle pointer parallax, and micro-impulse shake
 *   (strictly disabled when reducedMotion is enabled).
 */
export class BoardOrbitController {
  private yaw = 0;
  private pitch = NEUTRAL_PITCH;
  private targetYaw = 0;
  private targetPitch = NEUTRAL_PITCH;

  private pointerNormX = 0;
  private pointerNormY = 0;
  private isDragging = false;
  private exceededDragThreshold = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private lastDragX = 0;
  private lastDragY = 0;

  private shakeIntensity = 0;
  private shakeSeed = 0;
  private reducedMotion = false;

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) {
      this.shakeIntensity = 0;
    }
  }

  onPointerDown(clientX: number, clientY: number): void {
    this.isDragging = true;
    this.exceededDragThreshold = false;
    this.dragStartX = clientX;
    this.dragStartY = clientY;
    this.lastDragX = clientX;
    this.lastDragY = clientY;
  }

  onPointerMove(clientX: number, clientY: number, viewportW: number, viewportH: number): void {
    const safeW = Math.max(1, viewportW);
    const safeH = Math.max(1, viewportH);
    this.pointerNormX = (clientX / safeW) * 2 - 1;
    this.pointerNormY = (clientY / safeH) * 2 - 1;

    if (!this.isDragging) return;

    const totalDx = clientX - this.dragStartX;
    const totalDy = clientY - this.dragStartY;
    if (!this.exceededDragThreshold && Math.hypot(totalDx, totalDy) > DRAG_THRESHOLD_PX) {
      this.exceededDragThreshold = true;
    }

    if (this.exceededDragThreshold) {
      const dx = clientX - this.lastDragX;
      const dy = clientY - this.lastDragY;
      this.targetYaw = THREE.MathUtils.clamp(this.targetYaw - dx * 0.0032, -MAX_YAW, MAX_YAW);
      this.targetPitch = THREE.MathUtils.clamp(
        this.targetPitch + dy * 0.0028,
        MIN_PITCH,
        MAX_PITCH,
      );
    }

    this.lastDragX = clientX;
    this.lastDragY = clientY;
  }

  /**
   * Ends drag interaction. Returns true if pointer moved beyond the 8px drag threshold
   * so caller suppresses accidental board cell clicks.
   */
  onPointerUp(): boolean {
    const wasDrag = this.exceededDragThreshold;
    this.isDragging = false;
    this.exceededDragThreshold = false;
    return wasDrag;
  }

  isDragExceeded(): boolean {
    return this.exceededDragThreshold;
  }

  addShakeImpulse(amount: number): void {
    if (this.reducedMotion) return;
    this.shakeIntensity = Math.min(0.055, this.shakeIntensity + amount);
  }

  reset(): void {
    this.yaw = 0;
    this.pitch = NEUTRAL_PITCH;
    this.targetYaw = 0;
    this.targetPitch = NEUTRAL_PITCH;
    this.isDragging = false;
    this.exceededDragThreshold = false;
    this.shakeIntensity = 0;
  }

  /**
   * Computes responsive board FOV (54 deg desktop; portrait widened up to 96 deg for >= 60 deg hFOV).
   */
  computeBoardFov(aspect: number): number {
    const baseFov = 54;
    if (aspect >= 1.0) return baseFov;
    const minHFovRad = THREE.MathUtils.degToRad(60);
    const neededVFovRad = 2 * Math.atan(Math.tan(minHFovRad / 2) / Math.max(0.35, aspect));
    return Math.min(96, Math.max(baseFov, THREE.MathUtils.radToDeg(neededVFovRad)));
  }

  update(
    dt: number,
    aspect: number,
    outPos: THREE.Vector3,
    outLookAt: THREE.Vector3,
  ): { fov: number } {
    // Spring-back smoothly when not dragging (4.5 spring-back, 9.0 tracking)
    if (!this.isDragging) {
      const springBack = 1 - Math.exp(-4.5 * dt);
      this.targetYaw = THREE.MathUtils.lerp(this.targetYaw, 0, springBack);
      this.targetPitch = THREE.MathUtils.lerp(this.targetPitch, NEUTRAL_PITCH, springBack);
    }

    const trackAlpha = 1 - Math.exp(-9.0 * dt);
    const parallaxYaw = this.reducedMotion ? 0 : -this.pointerNormX * 0.045;
    const parallaxPitch = this.reducedMotion ? 0 : this.pointerNormY * 0.025;

    this.yaw = THREE.MathUtils.lerp(this.yaw, this.targetYaw + parallaxYaw, trackAlpha);
    this.pitch = THREE.MathUtils.lerp(
      this.pitch,
      THREE.MathUtils.clamp(this.targetPitch + parallaxPitch, MIN_PITCH, MAX_PITCH),
      trackAlpha,
    );

    const cosP = Math.cos(this.pitch);
    const sinP = Math.sin(this.pitch);
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);

    outPos.set(
      BOARD_ORBIT_CENTER.x + sinY * cosP * ORBIT_RADIUS,
      BOARD_ORBIT_CENTER.y + sinP * ORBIT_RADIUS,
      BOARD_ORBIT_CENTER.z + cosY * cosP * ORBIT_RADIUS,
    );
    outLookAt.copy(BOARD_LOOK_AT);

    if (this.shakeIntensity > 0.0005 && !this.reducedMotion) {
      this.shakeSeed += dt * 48;
      outPos.x += Math.sin(this.shakeSeed * 1.7) * this.shakeIntensity;
      outPos.y += Math.cos(this.shakeSeed * 2.3) * this.shakeIntensity * 0.8;
      this.shakeIntensity *= Math.exp(-11 * dt);
    } else {
      this.shakeIntensity = 0;
    }

    return { fov: this.computeBoardFov(aspect) };
  }
}
