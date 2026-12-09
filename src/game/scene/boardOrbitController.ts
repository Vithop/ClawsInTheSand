import * as THREE from 'three';
import { SAND_BOARD_CENTER_Z } from '../../threeJSAssets/environment/sandBoardMeshes';

type SyntheticMouseEvent = MouseEvent & { _syntheticClick?: boolean };

const NEUTRAL_PITCH = 0.625; // ~35.8° zoomed-in neutral tilt framing the cat-sized board & Buster
const MIN_PITCH = 0.4886; // 28°
const MAX_PITCH = 1.0123; // 58°
const MAX_YAW = 0.3142; // 18°
const ORBIT_RADIUS = 1.72; // zoomed-in distance framing all 9 cells + Buster cleanly

export const BOARD_CAMERA_NEUTRAL_POS = new THREE.Vector3(
  0,
  0.02 + ORBIT_RADIUS * Math.sin(NEUTRAL_PITCH),
  SAND_BOARD_CENTER_Z + ORBIT_RADIUS * Math.cos(NEUTRAL_PITCH)
);
export const BOARD_CAMERA_NEUTRAL_LOOK_AT = new THREE.Vector3(0, 0.24, -0.54);

/**
 * Manages bounded board-view pointer drag orbiting, neutral spring-back damping,
 * subtle hover parallax, and short move-impact camera impulses.
 */
export class BoardOrbitController {
  private targetYaw = 0;
  private targetPitch = NEUTRAL_PITCH;
  private currentYaw = 0;
  private currentPitch = NEUTRAL_PITCH;
  private isDraggingOrbit = false;
  private cameraImpulseTimer = 0;
  private reducedMotion = false;

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) this.cameraImpulseTimer = 0;
  }

  public stopDrag(): void {
    this.isDraggingOrbit = false;
  }

  public resetToNeutral(): void {
    this.isDraggingOrbit = false;
    this.targetYaw = 0;
    this.targetPitch = NEUTRAL_PITCH;
    this.currentYaw = 0;
    this.currentPitch = NEUTRAL_PITCH;
  }

  public addImpulse(durationSec: number): void {
    if (this.reducedMotion) return;
    this.cameraImpulseTimer = Math.max(this.cameraImpulseTimer, durationSec);
  }

  public bind(domElement: HTMLElement, isBoardMode: () => boolean): () => void {
    let pointerDown = false;
    let lastX = 0;
    let lastY = 0;
    let totalDist = 0;

    const onDown = (e: MouseEvent) => {
      if (!isBoardMode()) return;
      if ((e as SyntheticMouseEvent)._syntheticClick) return;
      pointerDown = true;
      lastX = e.clientX;
      lastY = e.clientY;
      totalDist = 0;
      this.isDraggingOrbit = false;
      e.stopImmediatePropagation();
    };

    const onMove = (e: PointerEvent | MouseEvent) => {
      if (!pointerDown || !isBoardMode()) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      totalDist += Math.hypot(dx, dy);

      if (totalDist > 8) {
        this.isDraggingOrbit = true;
        this.targetYaw = THREE.MathUtils.clamp(this.targetYaw - dx * 0.0035, -MAX_YAW, MAX_YAW);
        this.targetPitch = THREE.MathUtils.clamp(
          this.targetPitch + dy * 0.0035,
          MIN_PITCH,
          MAX_PITCH
        );
      }
    };

    const onUp = (e: PointerEvent | MouseEvent) => {
      if (!pointerDown) return;
      pointerDown = false;
      this.isDraggingOrbit = false;
      if (!isBoardMode()) return;
      // Suppress cell selection / pet triggers when pointer drag exceeds 8px
      if (totalDist <= 8) {
        const syn: SyntheticMouseEvent = new MouseEvent('mousedown', {
          bubbles: true,
          cancelable: true,
          view: window,
          clientX: e.clientX,
          clientY: e.clientY,
          button: e.button,
          buttons: e.buttons,
        });
        syn._syntheticClick = true;
        domElement.dispatchEvent(syn);
      }
    };

    domElement.addEventListener('mousedown', onDown, { capture: true });
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);

    return () => {
      domElement.removeEventListener('mousedown', onDown, { capture: true });
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }

  public updateCamera(
    camera: THREE.PerspectiveCamera,
    dt: number,
    totalTime: number,
    mouse: THREE.Vector2,
    isInteractive: boolean
  ): void {
    if (this.cameraImpulseTimer > 0) {
      this.cameraImpulseTimer = Math.max(0, this.cameraImpulseTimer - dt);
    }
    const impulseAmp = this.cameraImpulseTimer > 0 ? this.cameraImpulseTimer * 0.09 : 0;
    const impulseX = impulseAmp > 0 ? Math.sin(totalTime * 62) * impulseAmp : 0;
    const impulseY = impulseAmp > 0 ? Math.cos(totalTime * 54) * impulseAmp : 0;

    if (!this.isDraggingOrbit) {
      const springAlpha = 1 - Math.exp(-4.5 * dt);
      this.targetYaw = THREE.MathUtils.lerp(this.targetYaw, 0, springAlpha);
      this.targetPitch = THREE.MathUtils.lerp(this.targetPitch, NEUTRAL_PITCH, springAlpha);
    }

    const camLerpAlpha = 1 - Math.exp(-9.0 * dt);
    this.currentYaw = THREE.MathUtils.lerp(this.currentYaw, this.targetYaw, camLerpAlpha);
    this.currentPitch = THREE.MathUtils.lerp(this.currentPitch, this.targetPitch, camLerpAlpha);

    const hDist = ORBIT_RADIUS * Math.cos(this.currentPitch);
    const camX =
      hDist * Math.sin(this.currentYaw) + (isInteractive ? mouse.x * 0.035 : 0) + impulseX;
    const camY =
      0.02 +
      ORBIT_RADIUS * Math.sin(this.currentPitch) +
      (isInteractive ? mouse.y * 0.02 : 0) +
      impulseY;
    const camZ = SAND_BOARD_CENTER_Z + hDist * Math.cos(this.currentYaw);
    camera.position.set(camX, camY, camZ);
    camera.lookAt(BOARD_CAMERA_NEUTRAL_LOOK_AT);
  }
}
