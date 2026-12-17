import * as THREE from 'three';
import { soundEffects } from '../../audio/soundEffects';
import {
  getIslandSurfaceHeight,
  ISLAND_STATIC_COLLIDERS,
  resolveCircleCollisions,
} from '../islandCollisionMap';
import {
  BUSTER_BOARD_POS,
  type DogCharacter,
} from '../../threeJSAssets/characters/dog/dogCharacter';
import type { BeachBallHandle } from '../../threeJSAssets/environment/beachProps';
import { BURIED_MOUND_SITES } from '../../threeJSAssets/environment/rpgStationsPools';

export type BusterFpState =
  'board_seat' | 'follow' | 'sit' | 'sniff_mound' | 'fetch_go' | 'fetch_return';

const FOLLOW_MIN_DIST = 1.65;
const FOLLOW_MAX_DIST = 3.15;
const TROT_SPEED = 3.2;
const FETCH_SPEED = 4.6;

/**
 * Buster Follow, Treasure-Sniffing Assist & Beach Ball Fetch AI (#41, #42, #43, #50):
 * - Stands & trots alongside Taboon in 1.6m..3.2m band avoiding static colliders
 * - Sits politely when Taboon stops and tilts head when looked at
 * - Paws sand & double-barks near undug buried treasure mounds
 * - Bounds to fetch kicked beach ball, carries it back, and drops at Taboon's paws
 */
export class BusterFollowController {
  private readonly dog: DogCharacter;
  private readonly beachBall: BeachBallHandle;
  private readonly onFetchComplete: () => void;

  private active = false;
  private state: BusterFpState = 'board_seat';
  private photoPoseActive = false;
  private dugMounds = new Set<string>();
  private sniffedMoundId: string | null = null;
  private sniffTimer = 0;
  private sniffBarkCooldown = 0;
  private fetchCooldown = 0;
  private carryingBall = false;

  private readonly targetPos = new THREE.Vector3();
  private readonly tmpDir = new THREE.Vector3();

  constructor(deps: {
    dog: DogCharacter;
    beachBall: BeachBallHandle;
    onFetchComplete: () => void;
  }) {
    this.dog = deps.dog;
    this.beachBall = deps.beachBall;
    this.onFetchComplete = deps.onFetchComplete;
  }

  setActive(active: boolean): void {
    this.active = active;
    if (!active) {
      this.releaseCarriedBall();
      this.state = 'board_seat';
      this.sniffedMoundId = null;
      this.dog.resetToBoardSeat();
    } else {
      this.state = 'follow';
    }
  }

  setPhotoPoseActive(active: boolean): void {
    this.photoPoseActive = active;
  }

  syncDugMounds(dugIds: readonly string[]): void {
    this.dugMounds = new Set(dugIds);
  }

  triggerBallFetch(): void {
    if (!this.active || this.fetchCooldown > 0) return;
    this.state = 'fetch_go';
    this.carryingBall = false;
    soundEffects.playDogBark(this.dog.root.position);
  }

  private releaseCarriedBall(): void {
    if (!this.carryingBall) return;
    this.carryingBall = false;
  }

  private moveToward(
    destX: number,
    destZ: number,
    speed: number,
    dt: number,
    elapsedTime: number,
  ): number {
    const pos = this.dog.root.position;
    const dx = destX - pos.x;
    const dz = destZ - pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.08) return dist;

    const step = Math.min(dist, speed * dt);
    const nx = pos.x + (dx / dist) * step;
    const nz = pos.z + (dz / dist) * step;
    const resolved = resolveCircleCollisions(
      nx,
      nz,
      0,
      0.42,
      ISLAND_STATIC_COLLIDERS.filter((c) => c.id !== 'buster'),
    );
    pos.x = THREE.MathUtils.clamp(resolved.x, -20.5, 20.5);
    pos.z = THREE.MathUtils.clamp(resolved.z, -4.5, 15.8);
    pos.y = getIslandSurfaceHeight(pos.x, pos.z, elapsedTime);

    // Smooth yaw facing travel direction
    const desiredYaw = Math.atan2(dx, dz);
    let diff = desiredYaw - this.dog.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.dog.root.rotation.y += diff * (1 - Math.exp(-8 * dt));

    // Cheerful trotting vertical bounce
    this.dog.rig.bodyGroup.position.y += Math.abs(Math.sin(elapsedTime * 11)) * 0.045;
    return dist;
  }

  private facePoint(tx: number, tz: number, dt: number): void {
    const dx = tx - this.dog.root.position.x;
    const dz = tz - this.dog.root.position.z;
    const desiredYaw = Math.atan2(dx, dz);
    let diff = desiredYaw - this.dog.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.dog.root.rotation.y += diff * (1 - Math.exp(-6.5 * dt));
  }

  update(dt: number, elapsedTime: number, playerPos: THREE.Vector3, playerYaw: number): void {
    if (!this.active) {
      // Ensure board seat stays clean
      if (this.dog.root.position.distanceToSquared(BUSTER_BOARD_POS) > 0.001) {
        this.dog.resetToBoardSeat();
      }
      return;
    }

    if (this.fetchCooldown > 0) this.fetchCooldown -= dt;
    if (this.sniffBarkCooldown > 0) this.sniffBarkCooldown -= dt;

    // Companion Photo Pose (#50): turn to face lens, perk ears, wag tail happily
    if (this.photoPoseActive) {
      this.facePoint(playerPos.x, playerPos.z, dt);
      this.dog.setThreatState(true);
      this.dog.setHoverTarget(playerPos);
      return;
    }

    const pos = this.dog.root.position;

    // 1. Fetch state machine (#43)
    if (this.state === 'fetch_go') {
      const ballPos = this.beachBall.group.position;
      const dist = this.moveToward(ballPos.x, ballPos.z, FETCH_SPEED, dt, elapsedTime);
      if (dist < 0.65) {
        this.carryingBall = true;
        this.state = 'fetch_return';
        soundEffects.playDogBark(pos);
      }
      return;
    }

    if (this.state === 'fetch_return') {
      const dist = this.moveToward(playerPos.x, playerPos.z, FETCH_SPEED * 0.9, dt, elapsedTime);
      if (this.carryingBall) {
        this.dog.mouthAnchor.getWorldPosition(this.targetPos);
        this.beachBall.group.position.set(
          this.targetPos.x,
          Math.max(0.24, this.targetPos.y),
          this.targetPos.z,
        );
      }
      if (dist < 1.35) {
        this.carryingBall = false;
        this.beachBall.kick(-Math.sin(playerYaw) * 0.4, -Math.cos(playerYaw) * 0.4, 1.1);
        this.state = 'sit';
        this.fetchCooldown = 3.0;
        this.dog.triggerPetReaction();
        soundEffects.playDogBark(pos);
        this.onFetchComplete();
      }
      return;
    }

    // 2. Treasure-Sniffing Assist (#42): alert Taboon when near an undug mound
    if (this.state !== 'sniff_mound') {
      for (const site of BURIED_MOUND_SITES) {
        if (this.dugMounds.has(site.id)) continue;
        const dPlayer = Math.hypot(site.position[0] - playerPos.x, site.position[2] - playerPos.z);
        if (dPlayer < 4.2 && this.sniffBarkCooldown <= 0) {
          this.state = 'sniff_mound';
          this.sniffedMoundId = site.id;
          this.sniffTimer = 2.6;
          this.sniffBarkCooldown = 9.0;
          break;
        }
      }
    }

    if (this.state === 'sniff_mound' && this.sniffedMoundId) {
      const site = BURIED_MOUND_SITES.find((s) => s.id === this.sniffedMoundId);
      if (!site || this.dugMounds.has(site.id)) {
        this.state = 'follow';
        this.sniffedMoundId = null;
      } else {
        const dist = this.moveToward(
          site.position[0],
          site.position[2],
          TROT_SPEED,
          dt,
          elapsedTime,
        );
        if (dist < 0.95) {
          this.sniffTimer -= dt;
          this.dog.setThreatState(true);
          if (
            Math.abs(this.sniffTimer - 2.3) < dt * 1.5 ||
            Math.abs(this.sniffTimer - 1.9) < dt * 1.5
          ) {
            soundEffects.playDogBark(pos);
          }
          if (this.sniffTimer <= 0) {
            this.state = 'follow';
            this.sniffedMoundId = null;
          }
        }
        return;
      }
    }

    // 3. Personal-Space Follow & Sit Band (1.6m..3.2m #41)
    const distToPlayer = Math.hypot(playerPos.x - pos.x, playerPos.z - pos.z);
    if (distToPlayer > FOLLOW_MAX_DIST) {
      this.state = 'follow';
    } else if (distToPlayer <= FOLLOW_MIN_DIST + 0.2) {
      this.state = 'sit';
    }

    if (this.state === 'follow') {
      // Aim for a cozy side-offset spot beside Taboon
      const sideX = playerPos.x + Math.cos(playerYaw) * 1.45;
      const sideZ = playerPos.z - Math.sin(playerYaw) * 1.45;
      this.moveToward(sideX, sideZ, TROT_SPEED, dt, elapsedTime);
      this.dog.setThreatState(false);
    } else {
      this.facePoint(playerPos.x, playerPos.z, dt);
      // Tilt head curiously when Taboon looks toward Buster
      this.tmpDir.set(pos.x - playerPos.x, 0, pos.z - playerPos.z).normalize();
      const lookDot = this.tmpDir.x * -Math.sin(playerYaw) + this.tmpDir.z * -Math.cos(playerYaw);
      this.dog.setHoverTarget(lookDot > 0.7 ? playerPos : null);
      this.dog.setThreatState(false);
    }
  }
}
