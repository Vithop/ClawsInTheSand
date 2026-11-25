import * as THREE from 'three';
import { type KittenRigController } from './kittenSouvenirBuilder';

const HOP_END_SEC = 0.48;
const UNCURL_SEC = 0.14;
const LAND_END_SEC = 0.62;
const RUN_SPEED = 2.35;
const UP_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * Orchestrates the tie-round souvenir kitten animation:
 * crouch/uncurl -> parabolic hop off shell -> sand landing -> 4-legged gallop
 * to left or right -> disappears once completely outside the camera field of view.
 */
export class KittenEscapeController {
  public active = false;

  private elapsed = 0;
  private dir: -1 | 1 = 1;
  private startShellY = 0.08;
  private startShellYaw = 0;
  private landed = false;
  private lastPuffBucket = -1;

  private readonly localLand = new THREE.Vector3();
  private readonly localVel = new THREE.Vector3();
  private readonly worldDir = new THREE.Vector3();
  private readonly _worldPos = new THREE.Vector3();
  private readonly _tailWorld = new THREE.Vector3();

  public reset(): void {
    this.active = false;
    this.elapsed = 0;
    this.landed = false;
    this.lastPuffBucket = -1;
  }

  public begin(souvenirGroup: THREE.Group, preferredDir?: -1 | 1): void {
    this.active = true;
    this.elapsed = 0;
    this.landed = false;
    this.lastPuffBucket = -1;
    this.dir = preferredDir ?? (this.dir === 1 ? -1 : 1);

    this.startShellY = souvenirGroup.position.y;
    this.startShellYaw = souvenirGroup.rotation.y;

    this.worldDir.set(this.dir, 0, 0.05).normalize();
    this.localLand.set(this.dir * 0.56, -0.028, 0.06).applyAxisAngle(UP_AXIS, -this.startShellYaw);
    this.localLand.y = -0.028;

    this.localVel
      .copy(this.worldDir)
      .multiplyScalar(RUN_SPEED)
      .applyAxisAngle(UP_AXIS, -this.startShellYaw);
  }

  /**
   * Advances the kitten escape state; returns true once the kitten exits the camera FOV.
   */
  public step(
    dt: number,
    souvenirGroup: THREE.Group,
    rig: KittenRigController | undefined,
    camera: THREE.Camera,
    onSandPuff?: (worldPos: THREE.Vector3) => void
  ): boolean {
    if (!this.active) return false;
    this.elapsed += dt;

    if (!rig) {
      const hop = Math.abs(Math.sin(this.elapsed * 11)) * 0.35;
      souvenirGroup.position.x += dt * this.dir * RUN_SPEED;
      souvenirGroup.position.y = 0.08 + hop;
      this._worldPos.copy(souvenirGroup.position).project(camera);
      return Math.abs(this._worldPos.x) > 1.12 || this.elapsed > 4.0;
    }

    // Gently settle the shell bowl onto the sand surface without snapping rotation
    const settleT = Math.min(1, this.elapsed / 0.2);
    souvenirGroup.position.set(0, THREE.MathUtils.lerp(this.startShellY, 0.06, settleT), -0.2);
    souvenirGroup.rotation.y = this.startShellYaw;

    const targetLocalYaw = Math.atan2(this.localVel.x, this.localVel.z);

    if (this.elapsed < UNCURL_SEC) {
      const p = this.elapsed / UNCURL_SEC;
      rig.setPose('stand', p, true);
      rig.kittenGroup.position.set(0, 0.015, -0.01);
      rig.kittenGroup.rotation.y = targetLocalYaw * (p * 0.6);
      return false;
    }

    if (this.elapsed < HOP_END_SEC) {
      const hopP = (this.elapsed - UNCURL_SEC) / (HOP_END_SEC - UNCURL_SEC);
      const easeHop = hopP * hopP * (3 - 2 * hopP);
      rig.setPose('stand', 1, true);

      const leapLift = Math.sin(hopP * Math.PI);
      rig.frontLeftLeg.rotation.x = -0.45 * leapLift;
      rig.frontRightLeg.rotation.x = -0.35 * leapLift;
      rig.backLeftLeg.rotation.x = 0.52 * leapLift;
      rig.backRightLeg.rotation.x = 0.45 * leapLift;
      rig.torsoGroup.rotation.x = Math.cos(hopP * Math.PI) * 0.24;

      rig.kittenGroup.rotation.y = THREE.MathUtils.lerp(
        targetLocalYaw * 0.6,
        targetLocalYaw,
        easeHop
      );
      rig.kittenGroup.position.set(
        this.localLand.x * easeHop,
        THREE.MathUtils.lerp(0.015, this.localLand.y, hopP) + leapLift * 0.22,
        THREE.MathUtils.lerp(-0.01, this.localLand.z, easeHop)
      );
      return false;
    }

    if (!this.landed) {
      this.landed = true;
      rig.kittenGroup.position.copy(this.localLand);
      rig.kittenGroup.rotation.y = targetLocalYaw;
      souvenirGroup.updateMatrixWorld(true);
      rig.kittenGroup.getWorldPosition(this._worldPos);
      onSandPuff?.(this._worldPos.clone());
    }

    if (this.elapsed < LAND_END_SEC) {
      const landP = (this.elapsed - HOP_END_SEC) / (LAND_END_SEC - HOP_END_SEC);
      rig.setPose('stand', 1, true);
      rig.kittenGroup.position.copy(this.localLand);
      rig.kittenGroup.rotation.y = targetLocalYaw;
      rig.torsoGroup.position.y = -Math.sin(landP * Math.PI) * 0.025;
      return false;
    }

    const runT = this.elapsed - LAND_END_SEC;
    rig.setPose('run', runT, true);
    rig.kittenGroup.rotation.y = targetLocalYaw;
    rig.kittenGroup.position.x += this.localVel.x * dt;
    rig.kittenGroup.position.z += this.localVel.z * dt;

    souvenirGroup.updateMatrixWorld(true);
    rig.kittenGroup.getWorldPosition(this._worldPos);
    const onBoard = Math.abs(this._worldPos.x) <= 0.94;
    rig.kittenGroup.position.y = onBoard ? -0.028 : -0.045;

    const puffBucket = Math.floor(runT * 4.5);
    if (puffBucket > this.lastPuffBucket) {
      this.lastPuffBucket = puffBucket;
      onSandPuff?.(this._worldPos.clone());
    }

    // Check trailing tail side in NDC so the entire kitten clears the viewport before hiding
    this._tailWorld.copy(this._worldPos).addScaledVector(this.worldDir, -0.26);
    this._tailWorld.project(camera);

    const exitedHoriz =
      (this.dir > 0 && this._tailWorld.x > 1.06) || (this.dir < 0 && this._tailWorld.x < -1.06);
    const farWorld = Math.abs(this._worldPos.x) > 3.6;

    return (runT > 0.25 && (exitedHoriz || farWorld)) || this.elapsed > 4.5;
  }
}
