import * as THREE from 'three';
import { soundEffects } from '../../audio/soundEffects';
import { type KeepsakeDefinition } from '../rpg/rpgActivities';
import { getMasteryLevel, type RpgSandboxState } from '../rpg/rpgSandboxStore';
import type { SouvenirCollection } from '../souvenirs';
import {
  getNextQuestGuide,
  getUnsocketedRunes,
  type KittenId,
  type NpcId,
  type WorldProgress,
} from '../worldProgress';
import type { BeachCrabHandle } from '../../threeJSAssets/characters/crab/crabMeshBuilder';
import type { DogCharacter } from '../../threeJSAssets/characters/dog/dogCharacter';
import type { TimeOfDay } from '../../threeJSAssets/environment/atmospherePresets';
import type { BeachEnvironmentHandle } from '../../threeJSAssets/environment/beachEnvironment';
import {
  buildBeachShrine,
  buildEscapedWorldKittens,
  type BeachShrineHandle,
  type WorldKittensHandle,
} from '../../threeJSAssets/environment/beachShrine';
import {
  buildIslandLandmarks,
  type IslandLandmarksHandle,
} from '../../threeJSAssets/environment/islandLandmarks';
import {
  buildMajesticSandcastle,
  type MajesticSandcastleHandle,
} from '../../threeJSAssets/environment/majesticSandcastleBuilder';
import {
  buildRpgStations,
  type RpgStationsHandle,
} from '../../threeJSAssets/environment/rpgStationsBuilder';
import {
  buildShellShufflePavilion,
  type ShellShufflePavilionHandle,
} from '../../threeJSAssets/environment/shellShufflePavilion';
import { MinigameStationManager } from '../minigames/minigameStationManager';
import type { MinigameEnterContext, MinigameId } from '../minigames/minigameTypes';
import { BusterFollowController } from './busterFollowController';
import { CameraGlideController } from './cameraGlideController';
import { CatSenseController } from './catSenseController';
import {
  FirstPersonCatController,
  type FpComfortSettings,
  type FpHudTelemetry,
} from './firstPersonCatController';
import { FpPropInteractionController, type CarryablePropKind } from './fpPropInteractionController';
import {
  evaluateIslandPhotoQuests,
  IDLE_FP_TELEMETRY,
  IslandInteractionManager,
  type IslandInteractable,
} from './islandInteractionManager';
import { WeatherEffectsController } from './weatherEffectsController';

export interface IslandLiveHudSnapshot {
  fp: FpHudTelemetry;
  interactable: { kind: IslandInteractable['kind']; label: string } | null;
  hasActiveShootingStar: boolean;
}

export interface IslandRuntimeCallbacks {
  onToggleFpFromGamepad: () => void;
  onInteractNpc: (npcId: NpcId) => void;
  onRescueKitten: (kittenId: KittenId) => void;
  onInteractShrine: () => void;
  onCollectKeepsake: (keepsakeId: KeepsakeDefinition['id']) => void;
  onPickupBottle: (bottleId: string) => void;
  onMoundDug: (moundId: string) => void;
  onBeachBallBooped: () => void;
  onSandcastleRepaired: () => void;
  onBusterPetted: () => void;
  onBusterGiftedProp: (kind: CarryablePropKind) => void;
  onBusterFetchComplete: () => void;
  onCrabBooped: () => void;
  onCrabRaceResult: (won: boolean) => void;
  onCampNap: () => void;
  onCampLanternToggle: () => void;
  onTrophyRackInspect: () => void;
  onSkillTotemToggle: () => void;
  onCatchReefFish: () => void;
  onSpotConstellation: (constellationId: string) => void;
  onShootingStarWish: () => void;
  onSandBurst: (pos: THREE.Vector3, count: number, sparkle: boolean) => void;
}

/**
 * Composes the entire 45m x 35m 5-Realm Island, Cozy RPG World Stations, First-Person Cat Controller,
 * Buster Follow/Fetch AI, Cat-Sense, Dynamic Weather, CameraGlideController, and Interaction Scanner
 * behind a slim orchestrator so BeachScene3D remains well under 500 LOC.
 */
export class IslandRuntimeController {
  readonly group = new THREE.Group();
  readonly fp: FirstPersonCatController;
  readonly busterAi: BusterFollowController;
  readonly catSense: CatSenseController;
  readonly weather: WeatherEffectsController;
  readonly cameraGlide = new CameraGlideController();
  readonly minigames: MinigameStationManager;
  readonly shrine: BeachShrineHandle;
  readonly worldKittens: WorldKittensHandle;
  readonly rpgStations: RpgStationsHandle;

  private readonly sandcastleGrand: MajesticSandcastleHandle;
  private readonly pavilion: ShellShufflePavilionHandle;
  private readonly landmarks: IslandLandmarksHandle;
  private readonly interactionManager = new IslandInteractionManager();
  private readonly environment: BeachEnvironmentHandle;
  private readonly dog: DogCharacter;
  private readonly crab: BeachCrabHandle;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly callbacks: IslandRuntimeCallbacks;

  private worldProgress: WorldProgress | null = null;
  private rpgState: RpgSandboxState | null = null;
  private lowTideOpen = true;
  private currentInteractable: IslandInteractable | null = null;

  private readonly tmpFwd = new THREE.Vector3();

  constructor(deps: {
    camera: THREE.PerspectiveCamera;
    domElement: HTMLElement;
    environment: BeachEnvironmentHandle;
    dog: DogCharacter;
    crab: BeachCrabHandle;
    callbacks: IslandRuntimeCallbacks;
  }) {
    this.camera = deps.camera;
    this.environment = deps.environment;
    this.dog = deps.dog;
    this.crab = deps.crab;
    this.callbacks = deps.callbacks;

    this.group.name = 'island_runtime_root';

    this.sandcastleGrand = buildMajesticSandcastle([12.2, 0, 3.6]);
    this.pavilion = buildShellShufflePavilion([7.1, 0, 1.8]);
    this.shrine = buildBeachShrine();
    this.worldKittens = buildEscapedWorldKittens();
    this.landmarks = buildIslandLandmarks();
    this.rpgStations = buildRpgStations();

    this.group.add(
      this.sandcastleGrand.group,
      this.pavilion.group,
      this.shrine.group,
      this.worldKittens.group,
      this.landmarks.group,
      this.rpgStations.group,
    );

    const props = new FpPropInteractionController({
      beachBall: deps.environment.beachBall,
      sandcastle: deps.environment.sandcastle,
      starfishProp: deps.environment.starfishProp,
      shellProp: deps.environment.shellProp,
      dog: deps.dog,
      crab: deps.crab,
      callbacks: {
        onBeachBallBooped: () => {
          this.busterAi.triggerBallFetch();
          deps.callbacks.onBeachBallBooped();
        },
        onSandcastleRepaired: deps.callbacks.onSandcastleRepaired,
        onBusterPetted: deps.callbacks.onBusterPetted,
        onBusterGiftedProp: deps.callbacks.onBusterGiftedProp,
        onMoundDug: deps.callbacks.onMoundDug,
        onCrabBooped: deps.callbacks.onCrabBooped,
        onCrabRaceResult: deps.callbacks.onCrabRaceResult,
        onSandBurst: deps.callbacks.onSandBurst,
      },
    });
    this.group.add(props.extraPropsGroup);

    this.fp = new FirstPersonCatController({
      camera: deps.camera,
      domElement: deps.domElement,
      props,
      onSandBurst: deps.callbacks.onSandBurst,
      onToggleFpFromGamepad: deps.callbacks.onToggleFpFromGamepad,
    });
    this.group.add(this.fp.viewmodel.bodyGroup.group, this.fp.decals.group);

    this.busterAi = new BusterFollowController({
      dog: deps.dog,
      beachBall: deps.environment.beachBall,
      onFetchComplete: deps.callbacks.onBusterFetchComplete,
    });

    this.catSense = new CatSenseController();
    this.weather = new WeatherEffectsController();
    this.minigames = new MinigameStationManager({
      camera: deps.camera,
      glide: this.cameraGlide,
    });
    this.minigames.attachDomListeners(deps.domElement);
    this.group.add(this.catSense.group, this.weather.group, this.minigames.group);

    this.setBoardModeCulling(true);
  }

  setBoardModeCulling(isBoardOrMenu: boolean): void {
    const showIsland = !isBoardOrMenu;
    this.sandcastleGrand.group.visible = showIsland;
    this.pavilion.group.visible = showIsland;
    this.shrine.group.visible = showIsland;
    this.worldKittens.group.visible = showIsland;
    this.landmarks.group.visible = showIsland;
    this.rpgStations.setBoardModeCulling(isBoardOrMenu);
    this.weather.setBoardModeCulling(isBoardOrMenu);
    this.minigames.setBoardModeCulling(isBoardOrMenu);
  }

  setComfortSettings(settings: FpComfortSettings): void {
    this.fp.setComfortSettings(settings);
  }

  setPaused(paused: boolean): void {
    this.fp.setPaused(paused);
  }

  setPhotoModeActive(active: boolean): void {
    this.busterAi.setPhotoPoseActive(active);
  }

  setLowTidePoolOpen(open: boolean): void {
    this.lowTideOpen = open;
    this.rpgStations.setLowTidePoolOpen(open);
  }

  syncProgress(
    progress: WorldProgress,
    rpg: RpgSandboxState,
    souvenirs: SouvenirCollection,
    timeOfDay: TimeOfDay,
  ): void {
    this.worldProgress = progress;
    this.rpgState = rpg;

    this.shrine.setSocketedRunes(progress.runesSocketed);
    this.shrine.setCrowned(progress.isKingOfTheBeach);
    this.worldKittens.setFoundKittens(progress.kittensFound);
    this.rpgStations.syncSouvenirs(souvenirs);
    this.rpgStations.syncCampStyle(rpg.campStyle.umbrella, rpg.campStyle.towel);
    this.rpgStations.syncLanterns(rpg.placedLanterns, timeOfDay === 'starlight');
    this.rpgStations.syncTotemPerks(rpg.activeTotemPerks);
    this.rpgStations.collectiblePools.syncDugMounds(rpg.dugMounds);
    this.rpgStations.collectiblePools.syncFoundKeepsakes(rpg.keepsakesFound);
    this.environment.sandcastle.setLevel(rpg.sandcastleLevel);

    this.fp.props.syncRpgState(rpg.xp.claw, rpg.dugMounds);
    this.busterAi.syncDugMounds(rpg.dugMounds);
    this.catSense.syncState({
      noseXp: rpg.xp.nose,
      dugMounds: rpg.dugMounds,
      foundKittens: progress.kittensFound,
      foundKeepsakes: rpg.keepsakesFound,
    });
    this.weather.setBondLevel(getMasteryLevel(rpg.xp.bond));
  }

  enterFpMode(resetToSpawn = true): void {
    this.setBoardModeCulling(false);
    this.fp.activate(resetToSpawn);
    this.busterAi.setActive(true);
  }

  exitFpToBoard(
    boardPos: THREE.Vector3,
    boardLookAt: THREE.Vector3,
    boardFov: number,
    onDone: () => void,
  ): void {
    this.busterAi.setActive(false);
    this.fp.beginMorphToBoard(boardPos, boardLookAt, boardFov, () => {
      this.setBoardModeCulling(true);
      onDone();
    });
  }

  forceDeactivateFp(): void {
    this.minigames.forceExit();
    this.busterAi.setActive(false);
    this.fp.deactivate();
    this.cameraGlide.cancel();
    this.setBoardModeCulling(true);
  }

  spawnSandBurst(pos: THREE.Vector3, count: number, sparkle: boolean): void {
    this.callbacks.onSandBurst(pos, count, sparkle);
  }

  launchMinigame(id: MinigameId, ctx: MinigameEnterContext, aspect: number): boolean {
    if (!this.fp.isActive()) return false;
    this.fp.setPaused(true);
    this.fp.viewmodel.cameraMount.visible = false;
    return this.minigames.launch(id, ctx, aspect);
  }

  exitMinigame(onComplete?: () => void): void {
    this.minigames.exit(() => {
      if (this.fp.isActive()) {
        this.fp.setPaused(false);
        this.fp.viewmodel.cameraMount.visible = true;
      }
      onComplete?.();
    });
  }

  triggerInteract(): boolean {
    const item = this.currentInteractable;
    if (!item || !this.fp.isActive()) return false;

    switch (item.kind) {
      case 'gift_buster':
        this.fp.props.giftCarriedPropToBuster();
        this.fp.viewmodel.setCarryingVisual(false);
        return true;
      case 'npc':
        this.callbacks.onInteractNpc(item.npcId);
        return true;
      case 'kitten':
        this.callbacks.onRescueKitten(item.kittenId);
        return true;
      case 'shrine':
        this.callbacks.onInteractShrine();
        return true;
      case 'keepsake':
        this.callbacks.onCollectKeepsake(item.keepsakeId);
        return true;
      case 'bottle':
        this.callbacks.onPickupBottle(item.bottleId);
        return true;
      case 'camp_nap':
        this.callbacks.onCampNap();
        return true;
      case 'camp_lantern':
        this.callbacks.onCampLanternToggle();
        return true;
      case 'trophy_rack':
        this.callbacks.onTrophyRackInspect();
        return true;
      case 'skill_totem':
        this.callbacks.onSkillTotemToggle();
        return true;
      case 'tide_pool_fish':
        this.callbacks.onCatchReefFish();
        return true;
      case 'crab_race':
        this.fp.props.startCrabRace();
        return true;
      case 'constellation':
        this.callbacks.onSpotConstellation(item.constellationId);
        return true;
      case 'pickup_prop':
        this.fp.props.pickUpProp(item.prop, this.fp.viewmodel.mouthCarrySocket);
        this.fp.viewmodel.setCarryingVisual(true);
        return true;
    }
  }

  wishOnShootingStar(): boolean {
    const pos = this.weather.consumeShootingStarWish();
    if (!pos) return false;
    soundEffects.playSparkleChime();
    const playerPos = this.fp.getPlayerPosition();
    this.callbacks.onSandBurst(
      new THREE.Vector3(playerPos.x, playerPos.y + 1.4, playerPos.z - 2.0),
      22,
      true,
    );
    this.callbacks.onShootingStarWish();
    return true;
  }

  evaluatePhotoQuests(timeOfDay: TimeOfDay): string[] {
    return evaluateIslandPhotoQuests(this.camera, this.dog.root.position, timeOfDay);
  }

  update(dt: number, elapsedTime: number, timeOfDay: TimeOfDay): IslandLiveHudSnapshot {
    const isNight = timeOfDay === 'starlight';
    const playerPos = this.fp.getPlayerPosition();

    this.weather.update(dt, elapsedTime, timeOfDay, playerPos);
    const breeze = this.weather.getBreezeStrength();
    this.environment.setWeatherModifiers(breeze, this.weather.getSunShower01());

    if (this.sandcastleGrand.group.visible) {
      this.sandcastleGrand.update(elapsedTime, breeze);
      this.pavilion.setLanternGlow(isNight ? 1 : timeOfDay === 'sunset' ? 0.55 : 0.1);
      this.pavilion.update(elapsedTime, breeze);
      this.shrine.update(dt, elapsedTime);
      this.worldKittens.update(elapsedTime);
      this.rpgStations.update(elapsedTime);
      this.landmarks.cast.update(elapsedTime);
    }

    const minigameActive = this.minigames.isActive();
    this.cameraGlide.update(this.camera, dt);
    if (minigameActive) {
      this.minigames.update(dt, elapsedTime);
    }

    // Update Cat-Sense before FP update so FOV narrows seamlessly
    this.catSense.update(dt, elapsedTime, !minigameActive && this.fp.isCatSenseHeld(), playerPos);

    const objectiveAnchor = this.worldProgress
      ? getNextQuestGuide(this.worldProgress).targetAnchor
      : null;

    const fpTelemetry = minigameActive
      ? IDLE_FP_TELEMETRY
      : this.fp.update({
          dt,
          elapsedTime,
          beachBallPos: this.environment.beachBall.group.position,
          crabPos: this.crab.group.position,
          objectiveAnchor,
          catSenseFovOffset: this.catSense.getFovOffset(),
        });

    this.busterAi.update(dt, elapsedTime, this.fp.getPlayerPosition(), this.fp.getYaw());

    if (this.fp.isActive() && !minigameActive) {
      this.camera.getWorldDirection(this.tmpFwd);
      this.currentInteractable = this.interactionManager.scan({
        playerPos: this.fp.getPlayerPosition(),
        cameraForward: this.tmpFwd,
        busterPos: this.dog.root.position,
        timeOfDay,
        foundKittens: this.worldProgress?.kittensFound ?? [],
        foundKeepsakes: this.rpgState?.keepsakesFound ?? [],
        constellationsFound: this.rpgState?.constellationsFound ?? [],
        unsocketedRunesCount: this.worldProgress
          ? getUnsocketedRunes(this.worldProgress).length
          : 0,
        isCarryingProp: this.fp.props.getCarriedItem() !== null,
        nearestCarryable: this.fp.props.findNearestCarryable(this.fp.getPlayerPosition()),
        lowTideOpen: this.lowTideOpen,
        crabRaceActive: fpTelemetry.crabRaceActive,
      });
    } else {
      this.currentInteractable = null;
    }

    return {
      fp: fpTelemetry,
      interactable: this.currentInteractable
        ? { kind: this.currentInteractable.kind, label: this.currentInteractable.label }
        : null,
      hasActiveShootingStar: this.weather.hasActiveShootingStar(),
    };
  }

  dispose(): void {
    this.minigames.detachDomListeners();
    this.forceDeactivateFp();
    this.fp.dispose();
  }
}
