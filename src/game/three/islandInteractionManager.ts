import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { createBeachVolleyball3D } from '../minigames/beachVolleyball3D';
import { createConchMelody3D } from '../minigames/conchMelody3D';
import { createConnect4Game3D } from '../minigames/connect4Game3D';
import { type ActiveMinigameId, type MinigameHudState, type MinigameStationController } from '../minigames/minigameTypes';
import { createShellShuffle3D } from '../minigames/shellShuffle3D';
import { type KittenId, type NpcId, type WorldProgressState } from '../worldProgress';
import { type BeachPropsHandle } from './beachProps';
import { type BeachShrineHandle } from './beachShrine';
import { type IslandLandmarksHandle } from './islandLandmarks';

export type InteractTarget =
  | { kind: 'npc'; npcId: NpcId; label: string; dist: number }
  | { kind: 'kitten'; kittenId: KittenId; label: string; dist: number }
  | { kind: 'shrine'; label: string; dist: number };

interface IslandInteractionOptions {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  domElement: HTMLElement;
  props: BeachPropsHandle;
  landmarks: IslandLandmarksHandle;
  shrine: BeachShrineHandle;
  onEmitParticles: (pos: THREE.Vector3, count?: number) => void;
  onMinigameWin: (id: ActiveMinigameId) => void;
}

const NPC_STATIONS: Array<{ id: NpcId; label: string; pos: THREE.Vector3; radius: number }> = [
  { id: 'buster', label: 'Talk to Buster [E]', pos: new THREE.Vector3(0, 0, -1.2), radius: 2.85 },
  { id: 'pinchy', label: 'Talk to Pinchy [E]', pos: new THREE.Vector3(8.8, 0, 0.8), radius: 2.85 },
  {
    id: 'chompers_inky',
    label: 'Talk to Chompers & Inky [E]',
    pos: new THREE.Vector3(-7.8, 0, -1.9),
    radius: 3.1,
  },
  { id: 'squawk', label: 'Talk to Captain Squawk [E]', pos: new THREE.Vector3(-15.0, 0, 0.2), radius: 2.95 },
  { id: 'barnacle', label: 'Talk to Barnacle [E]', pos: new THREE.Vector3(11.6, 0, 8.0), radius: 2.95 },
];

export class IslandInteractionManager {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly domElement: HTMLElement;
  private readonly shrine: BeachShrineHandle;
  private readonly stations: Record<ActiveMinigameId, MinigameStationController>;
  private readonly raycaster = new THREE.Raycaster();
  private readonly mouse = new THREE.Vector2();

  private activeStation: MinigameStationController | null = null;
  private isCoronationGlide = false;
  private coronationGlideTimer = 0;
  private onCoronationComplete?: () => void;
  private currentTarget: InteractTarget | null = null;

  private readonly camCurrentLookAt = new THREE.Vector3();
  private readonly camTargetPos = new THREE.Vector3();
  private readonly camTargetLookAt = new THREE.Vector3();
  private hasCamTarget = false;

  constructor(opts: IslandInteractionOptions) {
    this.camera = opts.camera;
    this.domElement = opts.domElement;
    this.shrine = opts.shrine;

    this.stations = {
      castle: createShellShuffle3D({
        stationGroup: opts.landmarks.castleGroup,
        shellMeshes: opts.landmarks.shuffleShells,
        pearlMesh: opts.landmarks.shufflePearl,
        worldOrigin: new THREE.Vector3(8.8, 0, 0.2),
        onWin: () => opts.onMinigameWin('castle'),
        onEmitParticles: (pos, count) => opts.onEmitParticles(pos, count),
      }),
      surf: createBeachVolleyball3D({
        scene: opts.scene,
        props: opts.props,
        onWin: () => opts.onMinigameWin('surf'),
        onEmitParticles: (pos, count) => opts.onEmitParticles(pos, count),
      }),
      sky: createConchMelody3D({
        conchMeshes: opts.landmarks.conchButtons,
        worldOrigin: new THREE.Vector3(-15.0, 0, -0.8),
        onWin: () => opts.onMinigameWin('sky'),
        onEmitParticles: (pos, count) => opts.onEmitParticles(pos, count),
      }),
      deep: createConnect4Game3D({
        rackGroup: opts.landmarks.connect4Rack,
        columnHitboxes: opts.landmarks.connect4ColumnHitboxes,
        hoverRing: opts.landmarks.connect4HoverRing,
        worldOrigin: new THREE.Vector3(12.85, 0, 7.45),
        onTurtleNod: () => opts.landmarks.turtle.triggerWiseNod(),
        onWin: () => opts.onMinigameWin('deep'),
        onEmitParticles: (pos, count) => opts.onEmitParticles(pos, count),
      }),
    };
  }

  public getActiveMinigameId(): ActiveMinigameId | null {
    return this.activeStation?.id ?? null;
  }

  public getMinigameHudState(): MinigameHudState | null {
    return this.activeStation?.getHudState() ?? null;
  }

  public isControllingCamera(): boolean {
    return Boolean(this.activeStation) || this.isCoronationGlide;
  }

  public startMinigame(id: ActiveMinigameId): void {
    this.stopMinigame();
    const station = this.stations[id];
    this.activeStation = station;
    const tgt = station.getCameraTarget();
    this.camTargetPos.copy(tgt.pos);
    this.camTargetLookAt.copy(tgt.lookAt);
    this.camCurrentLookAt.copy(tgt.lookAt);
    this.hasCamTarget = true;
    station.start();
  }

  public stopMinigame(): void {
    if (this.activeStation) {
      this.activeStation.stop();
      this.activeStation = null;
      this.hasCamTarget = false;
    }
  }

  public retryActiveMinigame(): void {
    if (this.activeStation) {
      this.activeStation.start();
    }
  }

  public startCoronationGlide(onComplete: () => void): void {
    this.stopMinigame();
    this.isCoronationGlide = true;
    this.coronationGlideTimer = 0;
    this.onCoronationComplete = onComplete;
    const pose = this.shrine.getCoronationCameraPose();
    this.camTargetPos.copy(pose.pos);
    this.camTargetLookAt.copy(pose.lookAt);
    this.camCurrentLookAt.copy(pose.lookAt);
    this.hasCamTarget = true;
    this.shrine.triggerCoronationSequence();
  }

  public handleStationPointerMove(e: PointerEvent | MouseEvent): void {
    if (!this.activeStation?.handlePointerMove) return;
    const rect = this.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.mouse, this.camera);
    this.activeStation.handlePointerMove(this.raycaster, this.mouse);
  }

  public handleStationPointerDown(e: MouseEvent): boolean {
    if (!this.activeStation) return false;
    const rect = this.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.mouse, this.camera);
    return this.activeStation.handlePointerDown(this.raycaster);
  }

  public handleStationKeyDown(key: string): boolean {
    if (!this.activeStation) return false;
    return this.activeStation.handleKeyDown(key);
  }

  public computeInteractTarget(
    catPos: THREE.Vector3,
    worldState: WorldProgressState
  ): InteractTarget | null {
    const shrineDist = this.shrine.getDistanceToShrine(catPos);
    const kittenHit = this.shrine.getNearestUnfoundKitten(catPos);

    let bestNpc: { id: NpcId; label: string; dist: number } | null = null;
    for (const station of NPC_STATIONS) {
      const dist = Math.hypot(catPos.x - station.pos.x, catPos.z - station.pos.z);
      if (dist <= station.radius && (!bestNpc || dist < bestNpc.dist)) {
        bestNpc = { id: station.id, label: station.label, dist };
      }
    }

    // Tight 1.85m kitten check ensures kittens never hijack NPC or Shrine prompts
    let candidate: InteractTarget | null = null;
    if (kittenHit && (!bestNpc || kittenHit.dist < bestNpc.dist)) {
      candidate = {
        kind: 'kitten',
        kittenId: kittenHit.id,
        label: `Pet ${kittenHit.name} [E]`,
        dist: kittenHit.dist,
      };
    } else if (shrineDist <= 2.9 && (!bestNpc || shrineDist <= bestNpc.dist)) {
      const carried = Object.keys(worldState.runesCollected).filter(
        (k) =>
          worldState.runesCollected[k as keyof typeof worldState.runesCollected] &&
          !worldState.runesPlaced[k as keyof typeof worldState.runesPlaced]
      ).length;
      const placed = Object.values(worldState.runesPlaced).filter(Boolean).length;
      const label =
        carried > 0
          ? `Place ${carried} Shell Rune${carried > 1 ? 's' : ''} [E]`
          : placed >= 5
            ? 'Admire Sunken Cat Kingdom Shrine [E]'
            : `Inspect Cat-Ear Shrine (${placed}/5 Runes) [E]`;
      candidate = { kind: 'shrine', label, dist: shrineDist };
    } else if (bestNpc) {
      candidate = { kind: 'npc', npcId: bestNpc.id, label: bestNpc.label, dist: bestNpc.dist };
    }

    this.currentTarget = candidate;
    return candidate;
  }

  public getCurrentTarget(): InteractTarget | null {
    return this.currentTarget;
  }

  public playPetKittenFeedback(catPos: THREE.Vector3): void {
    soundManager.playCatMeow();
    this.shrine.update(0, 0);
    void catPos;
  }

  public update(dt: number, totalTime: number): void {
    if (this.hasCamTarget && (this.activeStation || this.isCoronationGlide)) {
      const alpha = 1 - Math.exp(-5.5 * dt);
      this.camera.position.lerp(this.camTargetPos, alpha);
      this.camCurrentLookAt.lerp(this.camTargetLookAt, alpha);
      this.camera.lookAt(this.camCurrentLookAt);
    }

    if (this.isCoronationGlide) {
      this.coronationGlideTimer += dt;
      if (this.coronationGlideTimer >= 3.5) {
        this.isCoronationGlide = false;
        this.hasCamTarget = false;
        const cb = this.onCoronationComplete;
        this.onCoronationComplete = undefined;
        cb?.();
      }
    }

    if (this.activeStation) {
      this.activeStation.update(dt, totalTime);
    }
  }
}
