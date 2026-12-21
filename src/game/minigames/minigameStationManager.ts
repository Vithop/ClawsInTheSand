import * as THREE from 'three';
import { type IslandLandmarksHandle } from '../../threeJSAssets/environment/islandLandmarks';
import { type RealmId } from '../worldProgress';
import {
  resolveResponsiveCameraTarget,
  type CameraGlideController,
} from '../scene/islandInteractionManager';
import { BeachVolleyball3D } from './beachVolleyball3D';
import { ConchMelody3D } from './conchMelody3D';
import { Connect4Game3D } from './connect4Game3D';
import { type MinigameController, type MinigameHudState } from './minigameTypes';
import { ShellShuffle3D } from './shellShuffle3D';

export class MinigameStationManager {
  private readonly stations: Partial<Record<RealmId, MinigameController>>;
  private activeStation: MinigameController | null = null;
  private onHudChange?: (hud: MinigameHudState | null) => void;
  private onWinRealm?: (realm: RealmId) => void;

  constructor(
    scene: THREE.Scene,
    landmarks: IslandLandmarksHandle,
    getCarriedKittenCount: () => number = () => 0,
    onEmitSand?: (pos: THREE.Vector3, dir: THREE.Vector3, count: number) => void
  ) {
    const notify = () => {
      this.onHudChange?.(this.activeStation ? this.activeStation.getHudState() : null);
    };
    const makeWin = (realm: RealmId) => () => {
      this.onWinRealm?.(realm);
      notify();
    };

    this.stations = {
      castle: new ShellShuffle3D(scene, landmarks.castleStationPos, makeWin('castle'), notify),
      surf: new BeachVolleyball3D(
        scene,
        landmarks.surfStationPos,
        landmarks.sealGroup,
        landmarks.mouseGroup,
        getCarriedKittenCount,
        makeWin('surf'),
        notify,
        onEmitSand
      ),
      sky: new ConchMelody3D(scene, landmarks.skyStationPos, makeWin('sky'), notify),
      deep: new Connect4Game3D(
        scene,
        landmarks.deepStationPos,
        makeWin('deep'),
        notify,
        onEmitSand
      ),
    };
  }

  public setCallbacks(
    onHudChange: (hud: MinigameHudState | null) => void,
    onWinRealm: (realm: RealmId) => void
  ): void {
    this.onHudChange = onHudChange;
    this.onWinRealm = onWinRealm;
  }

  public getActiveRealm(): RealmId | null {
    return this.activeStation?.realmId ?? null;
  }

  public startStation(
    realmId: RealmId,
    camera: THREE.PerspectiveCamera,
    glide: CameraGlideController
  ): boolean {
    const station = this.stations[realmId];
    if (!station) return false;
    this.activeStation?.dispose();
    this.activeStation = station;
    station.start();
    const target = resolveResponsiveCameraTarget(station.getCameraTarget(), camera.aspect);
    glide.startGlide(camera, target, 0.55);
    this.onHudChange?.(station.getHudState());
    return true;
  }

  public syncResponsiveCamera(camera: THREE.PerspectiveCamera, glide: CameraGlideController): void {
    if (!this.activeStation || glide.isGliding()) return;
    const target = resolveResponsiveCameraTarget(
      this.activeStation.getCameraTarget(),
      camera.aspect
    );
    camera.position.copy(target.position);
    camera.lookAt(target.lookAt);
    camera.fov = target.fov ?? 54;
  }

  public exitStation(): void {
    if (!this.activeStation) return;
    this.activeStation.dispose();
    this.activeStation = null;
    this.onHudChange?.(null);
  }

  public handleKeyDown(e: KeyboardEvent): void {
    this.activeStation?.handleKeyDown(e);
  }

  public handleAction(actionId: string): void {
    this.activeStation?.handleAction(actionId);
  }

  public handlePointerClick(raycaster: THREE.Raycaster): void {
    this.activeStation?.handlePointerClick(raycaster);
  }

  public handlePointerMove(raycaster: THREE.Raycaster): void {
    this.activeStation?.handlePointerMove?.(raycaster);
  }

  public update(dt: number, totalTime: number): void {
    this.activeStation?.update(dt, totalTime);
  }
}
