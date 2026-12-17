import * as THREE from 'three';
import { soundEffects } from '../../audio/soundEffects';
import { computeSouvenirSpawnBounce } from '../interactionGuards';
import type { ResolvedSouvenir } from '../souvenirs';
import type { DogCharacter } from '../../threeJSAssets/characters/dog/dogCharacter';
import { KittenEscapeController } from '../../threeJSAssets/characters/kitten/kittenEscapeController';
import type { TaboonPlayerController } from '../../threeJSAssets/characters/taboon/taboonPlayerController';
import { disposeObject3DResources } from '../../threeJSAssets/shared/resourceDisposer';
import {
  buildSouvenirAsset,
  type BuiltSouvenirAsset,
} from '../../threeJSAssets/souvenirs/souvenirMeshBuilder';
import type { SandEffectsController } from './sandEffectsController';

const SOUVENIR_SPAWN_POS = new THREE.Vector3(0, 0.15, -0.2);

/**
 * Manages the active round souvenir mesh on the board:
 * - Spawns fish / kitten+shell / bone (with rare variants #80) at (0, 0.15, -0.2)
 * - Elastic spawn bounce via computeSouvenirSpawnBounce(t)
 * - Triggers Taboon fish eating, Buster bone chomping, or Kitten Escape choreography
 * - Strictly disposes GPU geometries/textures/materials on clear for guaranteed 0 leaks
 */
export class SouvenirSceneController {
  readonly group = new THREE.Group();
  private readonly kittenEscape = new KittenEscapeController();
  private activeAsset: BuiltSouvenirAsset | null = null;
  private spawnElapsed = 0;
  private isSpawning = false;
  private isConsuming = false;

  constructor() {
    this.group.name = 'souvenir_scene_container';
  }

  getActiveHitMesh(): THREE.Mesh | null {
    if (!this.activeAsset || this.isConsuming) return null;
    return this.activeAsset.hitMesh;
  }

  hasActiveSouvenir(): boolean {
    return this.activeAsset !== null;
  }

  spawn(souvenir: ResolvedSouvenir, effects: SandEffectsController): void {
    this.clear();
    const asset = buildSouvenirAsset(souvenir.type, souvenir.rarity);
    asset.group.position.copy(SOUVENIR_SPAWN_POS);
    this.group.add(asset.group);
    this.activeAsset = asset;
    this.spawnElapsed = 0;
    this.isSpawning = true;
    this.isConsuming = false;

    soundEffects.playSouvenirAppear();
    effects.spawnSandBurst(SOUVENIR_SPAWN_POS, 16, souvenir.rarity === 'rare');
  }

  consume(
    taboon: TaboonPlayerController,
    dog: DogCharacter,
    effects: SandEffectsController,
    onCollected: () => void,
  ): void {
    if (!this.activeAsset || this.isConsuming) return;
    this.isConsuming = true;
    const asset = this.activeAsset;
    const targetWorld = asset.group.position.clone();

    if (asset.type === 'fish') {
      soundEffects.playCollectItem('fish');
      taboon.playEatFish(
        targetWorld,
        () => {
          soundEffects.playEatBite(false);
          effects.spawnSandBurst(targetWorld, 8, true);
          asset.group.scale.multiplyScalar(0.76);
        },
        () => {
          soundEffects.playEatBite(true);
          this.clear();
          onCollected();
        },
      );
      return;
    }

    if (asset.type === 'bone') {
      soundEffects.playCollectItem('bone');
      dog.playEatBone(
        targetWorld,
        () => {
          soundEffects.playEatBite(false);
          effects.spawnSandBurst(targetWorld, 8, false);
          asset.group.scale.multiplyScalar(0.75);
        },
        () => {
          soundEffects.playEatBite(true);
          this.clear();
          onCollected();
        },
      );
      return;
    }

    // Tie round: Taboon gently nudges kitten -> Kitten hops out of scallop shell & gallops off-screen!
    soundEffects.playCollectItem('kitten');
    const kittenHandle = asset.kittenHandle;
    taboon.playNudgeKitten(
      targetWorld,
      () => {
        if (!kittenHandle) {
          this.clear();
          onCollected();
          return;
        }
        const dir: -1 | 1 = Math.random() > 0.5 ? 1 : -1;
        this.kittenEscape.start(
          kittenHandle,
          {
            onSandPuff: (pos) => effects.spawnSandBurst(pos, 5, false),
            onComplete: () => {
              this.clear();
              onCollected();
            },
          },
          dir,
        );
      },
      undefined,
    );
  }

  clear(): void {
    this.kittenEscape.reset();
    if (this.activeAsset) {
      this.group.remove(this.activeAsset.group);
      disposeObject3DResources(this.activeAsset.group);
      this.activeAsset = null;
    }
    this.isSpawning = false;
    this.isConsuming = false;
  }

  update(dt: number, elapsedTime: number, camera: THREE.Camera): void {
    if (!this.activeAsset) return;

    if (this.isSpawning) {
      this.spawnElapsed += dt;
      const t = Math.min(1, this.spawnElapsed / 0.72);
      const bounce = computeSouvenirSpawnBounce(t);
      this.activeAsset.group.position.set(
        SOUVENIR_SPAWN_POS.x,
        0.04 + bounce.yOffset,
        SOUVENIR_SPAWN_POS.z,
      );
      this.activeAsset.group.scale.setScalar(bounce.scale);
      if (t >= 1) {
        this.isSpawning = false;
        this.activeAsset.group.position.set(SOUVENIR_SPAWN_POS.x, 0.04, SOUVENIR_SPAWN_POS.z);
        this.activeAsset.group.scale.setScalar(1);
      }
    } else if (!this.isConsuming) {
      // Gentle idle shimmer / bob while waiting to be collected
      this.activeAsset.group.position.y = 0.04 + Math.sin(elapsedTime * 2.8) * 0.015;
      if (this.activeAsset.type !== 'kitten') {
        this.activeAsset.group.rotation.y += dt * 0.45;
      } else if (this.activeAsset.kittenHandle) {
        this.activeAsset.kittenHandle.setPose('shell', elapsedTime);
      }
    }

    if (this.kittenEscape.isActive) {
      this.kittenEscape.update(dt, camera);
    }
  }
}
