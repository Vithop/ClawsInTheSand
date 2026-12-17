import * as THREE from 'three';
import { soundEffects } from '../../audio/soundEffects';
import { getClawDigSwipesRequired } from '../rpg/rpgSandboxStore';
import type { BeachCrabHandle } from '../../threeJSAssets/characters/crab/crabMeshBuilder';
import type { DogCharacter } from '../../threeJSAssets/characters/dog/dogCharacter';
import type {
  BeachBallHandle,
  CoveSandcastleHandle,
} from '../../threeJSAssets/environment/beachProps';
import { BURIED_MOUND_SITES } from '../../threeJSAssets/environment/rpgStationsPools';
import { buildBoneSouvenirMesh } from '../../threeJSAssets/souvenirs/souvenirMeshBuilder';

export type CarryablePropKind = 'starfish' | 'shell' | 'bone';

export interface CarryablePropItem {
  id: string;
  kind: CarryablePropKind;
  label: string;
  mesh: THREE.Object3D;
  homeParent: THREE.Object3D;
  homePos: THREE.Vector3;
  hopVelY: number;
  isCarried: boolean;
}

export interface CrabRaceStatus {
  active: boolean;
  timeRemainingSec: number;
  won: boolean;
}

export interface FpPropCallbacks {
  onBeachBallBooped: () => void;
  onSandcastleRepaired: () => void;
  onBusterPetted: () => void;
  onBusterGiftedProp: (kind: CarryablePropKind) => void;
  onMoundDug: (moundId: string) => void;
  onCrabBooped: () => void;
  onCrabRaceResult: (won: boolean) => void;
  onSandBurst: (pos: THREE.Vector3, count: number, sparkle: boolean) => void;
}

const BOOP_REACH_METERS = 1.45;
const BOOP_CONE_COS = Math.cos(THREE.MathUtils.degToRad(32));
const CRAB_RACE_START_X = 2.5;
const CRAB_RACE_FINISH_X = -4.5;
const CRAB_RACE_Z = -1.6;
const CRAB_RACE_DURATION_SEC = 10.0;

/**
 * Handles tactile FP Paw-Boop physics (1.45m / 32 deg cone #10), Mouth-Carry pickup/drop/gift (#7/#65),
 * Buried Treasure Mound digging (#25), and 10-second Crab-Race challenge (#60).
 */
export class FpPropInteractionController {
  readonly extraPropsGroup = new THREE.Group();
  private readonly carryables: CarryablePropItem[] = [];
  private readonly moundProgress = new Map<string, number>();
  private dugMoundSet = new Set<string>();
  private carriedItem: CarryablePropItem | null = null;
  private clawXp = 0;

  private crabRaceActive = false;
  private crabRaceTime = 0;
  private crabRaceWon = false;

  private readonly beachBall: BeachBallHandle;
  private readonly sandcastle: CoveSandcastleHandle;
  private readonly dog: DogCharacter;
  private readonly crab: BeachCrabHandle;
  private readonly callbacks: FpPropCallbacks;

  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpFwd = new THREE.Vector3();
  private readonly tmpPos = new THREE.Vector3();

  constructor(deps: {
    beachBall: BeachBallHandle;
    sandcastle: CoveSandcastleHandle;
    starfishProp: THREE.Group;
    shellProp: THREE.Group;
    dog: DogCharacter;
    crab: BeachCrabHandle;
    callbacks: FpPropCallbacks;
  }) {
    this.beachBall = deps.beachBall;
    this.sandcastle = deps.sandcastle;
    this.dog = deps.dog;
    this.crab = deps.crab;
    this.callbacks = deps.callbacks;

    this.extraPropsGroup.name = 'fp_carryable_extras';

    // Register cove starfish & shell plus a carryable beach bone near Buster's stash
    this.registerCarryable('prop_starfish', 'starfish', 'Orange Starfish', deps.starfishProp);
    this.registerCarryable('prop_shell', 'shell', 'Golden Spiral Shell', deps.shellProp);

    const beachBone = buildBoneSouvenirMesh(false);
    beachBone.position.set(-1.35, 0.05, 0.72);
    this.extraPropsGroup.add(beachBone);
    this.registerCarryable('prop_bone', 'bone', 'Beach Bone', beachBone);
  }

  private registerCarryable(
    id: string,
    kind: CarryablePropKind,
    label: string,
    mesh: THREE.Object3D,
  ): void {
    this.carryables.push({
      id,
      kind,
      label,
      mesh,
      homeParent: mesh.parent ?? this.extraPropsGroup,
      homePos: mesh.position.clone(),
      hopVelY: 0,
      isCarried: false,
    });
  }

  syncRpgState(clawXp: number, dugMounds: readonly string[]): void {
    this.clawXp = clawXp;
    this.dugMoundSet = new Set(dugMounds);
  }

  getCarriedItem(): CarryablePropItem | null {
    return this.carriedItem;
  }

  getCrabRaceStatus(): CrabRaceStatus {
    return {
      active: this.crabRaceActive,
      timeRemainingSec: Math.max(0, this.crabRaceTime),
      won: this.crabRaceWon,
    };
  }

  startCrabRace(): void {
    this.crabRaceActive = true;
    this.crabRaceTime = CRAB_RACE_DURATION_SEC;
    this.crabRaceWon = false;
    this.crab.group.position.set(CRAB_RACE_START_X, 0.02, CRAB_RACE_Z);
    soundEffects.playCrabSnap(this.crab.group.position);
  }

  private isInBoopCone(
    playerPos: THREE.Vector3,
    yaw: number,
    targetPos: THREE.Vector3,
    extraRadius = 0,
  ): boolean {
    this.tmpDir.set(targetPos.x - playerPos.x, 0, targetPos.z - playerPos.z);
    const dist = this.tmpDir.length();
    if (dist > BOOP_REACH_METERS + extraRadius) return false;
    if (dist < 0.01) return true;
    this.tmpDir.divideScalar(dist);
    this.tmpFwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    return this.tmpDir.dot(this.tmpFwd) >= BOOP_CONE_COS;
  }

  /**
   * Executes a Paw-Boop check (1.45m / 32 deg cone). Returns true if a world prop/mound was hit,
   * otherwise caller falls back to sand scratch decal.
   */
  tryPawBoop(playerPos: THREE.Vector3, yaw: number): boolean {
    // 1. Striped Beach Ball -> rolls & bounces forward
    if (this.isInBoopCone(playerPos, yaw, this.beachBall.group.position, 0.25)) {
      const fx = -Math.sin(yaw);
      const fz = -Math.cos(yaw);
      this.beachBall.kick(fx * 3.8, fz * 3.8, 2.5);
      soundEffects.playBeachBallBounce(this.beachBall.group.position);
      this.callbacks.onBeachBallBooped();
      return true;
    }

    // 2. Buried Treasure Mounds (#25) -> 3/2/1 swipes based on Claw Mastery
    const swipesNeeded = getClawDigSwipesRequired(this.clawXp);
    for (const site of BURIED_MOUND_SITES) {
      if (this.dugMoundSet.has(site.id)) continue;
      this.tmpPos.set(site.position[0], 0.1, site.position[2]);
      if (this.isInBoopCone(playerPos, yaw, this.tmpPos, 0.35)) {
        const nextCount = (this.moundProgress.get(site.id) ?? 0) + 1;
        this.moundProgress.set(site.id, nextCount);
        soundEffects.playPawSandScrape('cat', this.tmpPos);
        this.callbacks.onSandBurst(this.tmpPos, 14, nextCount >= swipesNeeded);
        if (nextCount >= swipesNeeded) {
          this.dugMoundSet.add(site.id);
          soundEffects.playSparkleChime();
          this.callbacks.onMoundDug(site.id);
        }
        return true;
      }
    }

    // 3. Cove Sandcastle wiggle & repair (#54)
    if (this.isInBoopCone(playerPos, yaw, this.sandcastle.group.position, 0.45)) {
      this.sandcastle.wiggle();
      soundEffects.playPawSandScrape('cat', this.sandcastle.group.position);
      this.callbacks.onSandBurst(this.sandcastle.group.position, 10, true);
      this.callbacks.onSandcastleRepaired();
      return true;
    }

    // 4. Buster friendly paw tap / pet
    if (this.isInBoopCone(playerPos, yaw, this.dog.root.position, 0.35)) {
      this.dog.triggerPetReaction();
      soundEffects.playDogBark(this.dog.root.position);
      this.callbacks.onBusterPetted();
      return true;
    }

    // 5. Beach Crab snap-hop
    if (this.isInBoopCone(playerPos, yaw, this.crab.group.position, 0.25)) {
      this.crab.triggerSnapHop();
      soundEffects.playCrabSnap(this.crab.group.position);
      this.callbacks.onCrabBooped();
      return true;
    }

    // 6. Small carryable shells/starfish/bones hop + chime
    for (const item of this.carryables) {
      if (item.isCarried) continue;
      item.mesh.getWorldPosition(this.tmpPos);
      if (this.isInBoopCone(playerPos, yaw, this.tmpPos, 0.18)) {
        item.hopVelY = 2.1;
        soundEffects.playShellTap(this.tmpPos);
        return true;
      }
    }

    return false;
  }

  /**
   * Finds nearest ground carryable within pickup range (1.35m).
   */
  findNearestCarryable(playerPos: THREE.Vector3): CarryablePropItem | null {
    if (this.carriedItem) return null;
    let best: CarryablePropItem | null = null;
    let bestDistSq = 1.35 * 1.35;
    for (const item of this.carryables) {
      if (item.isCarried) continue;
      item.mesh.getWorldPosition(this.tmpPos);
      const dx = this.tmpPos.x - playerPos.x;
      const dz = this.tmpPos.z - playerPos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        best = item;
      }
    }
    return best;
  }

  pickUpProp(item: CarryablePropItem, mouthSocket: THREE.Group): void {
    if (this.carriedItem || item.isCarried) return;
    item.isCarried = true;
    item.hopVelY = 0;
    this.carriedItem = item;
    mouthSocket.add(item.mesh);
    item.mesh.position.set(0, 0, 0);
    item.mesh.rotation.set(0.1, 0.4, 0);
    item.mesh.scale.setScalar(0.75);
    soundEffects.playShellTap();
  }

  dropCarriedProp(dropWorldPos: THREE.Vector3): CarryablePropItem | null {
    const item = this.carriedItem;
    if (!item) return null;
    this.carriedItem = null;
    item.isCarried = false;
    item.homeParent.add(item.mesh);
    item.mesh.position.set(dropWorldPos.x, Math.max(0.03, dropWorldPos.y + 0.04), dropWorldPos.z);
    item.mesh.rotation.set(0, 0.4, 0);
    item.mesh.scale.setScalar(1);
    item.hopVelY = 0.9;
    soundEffects.playSurfaceFoley('shell', dropWorldPos);
    return item;
  }

  giftCarriedPropToBuster(): CarryablePropKind | null {
    const item = this.carriedItem;
    if (!item) return null;
    const kind = item.kind;
    this.carriedItem = null;
    item.isCarried = false;
    item.homeParent.add(item.mesh);
    item.mesh.position.copy(item.homePos);
    item.mesh.scale.setScalar(1);
    this.dog.triggerPetReaction();
    soundEffects.playDogBark(this.dog.root.position);
    soundEffects.playSparkleChime();
    this.callbacks.onBusterGiftedProp(kind);
    return kind;
  }

  resetOnExit(): void {
    if (this.carriedItem) {
      const item = this.carriedItem;
      this.carriedItem = null;
      item.isCarried = false;
      item.homeParent.add(item.mesh);
      item.mesh.position.copy(item.homePos);
      item.mesh.scale.setScalar(1);
    }
    this.crabRaceActive = false;
  }

  update(dt: number, playerPos: THREE.Vector3): void {
    // Animate booped small props hopping back onto sand
    for (const item of this.carryables) {
      if (item.isCarried) continue;
      if (item.hopVelY !== 0 || item.mesh.position.y > 0.045) {
        item.hopVelY -= 8.8 * dt;
        item.mesh.position.y += item.hopVelY * dt;
        item.mesh.rotation.y += 4.2 * dt;
        if (item.mesh.position.y <= 0.032) {
          item.mesh.position.y = 0.032;
          item.hopVelY = 0;
        }
      }
    }

    // 10-Second Crab-Race sprint challenge (#60): (2.5, 0, -1.6) -> (-4.5, 0, -1.6)
    if (this.crabRaceActive) {
      this.crabRaceTime -= dt;
      const elapsed = CRAB_RACE_DURATION_SEC - this.crabRaceTime;
      const crabProgress = THREE.MathUtils.clamp(elapsed / 8.8, 0, 1);
      this.crab.group.position.x = THREE.MathUtils.lerp(
        CRAB_RACE_START_X,
        CRAB_RACE_FINISH_X,
        crabProgress,
      );
      this.crab.group.position.z = CRAB_RACE_Z;

      const playerFinished =
        playerPos.x <= CRAB_RACE_FINISH_X + 0.5 && Math.abs(playerPos.z - CRAB_RACE_Z) <= 2.4;
      if (playerFinished) {
        this.crabRaceActive = false;
        this.crabRaceWon = true;
        soundEffects.playSparkleChime();
        this.callbacks.onCrabRaceResult(true);
      } else if (this.crabRaceTime <= 0 || crabProgress >= 1) {
        this.crabRaceActive = false;
        this.crabRaceWon = false;
        soundEffects.playCrabSnap(this.crab.group.position);
        this.callbacks.onCrabRaceResult(false);
      }
    }
  }
}
