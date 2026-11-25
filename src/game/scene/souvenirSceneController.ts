import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { type DogCharacter } from '../../threeJSAssets/characters/dog/dogCharacter';
import { KittenEscapeController } from '../../threeJSAssets/characters/kitten/kittenEscapeController';
import { type KittenRigController } from '../../threeJSAssets/characters/kitten/kittenSouvenirBuilder';
import { type TaboonPlayerController } from '../../threeJSAssets/characters/taboon/taboonPlayerController';
import { disposeObject3DResources } from '../../threeJSAssets/shared/resourceDisposer';
import { populateSouvenirGroup } from '../../threeJSAssets/souvenirs/souvenirMeshBuilder';
import { computeSouvenirSpawnBounce } from '../interactionGuards';
import { type SouvenirType } from '../souvenirs';

export type ParticleEmitter = (pos: THREE.Vector3, dir: THREE.Vector3, count?: number) => void;

export interface SouvenirSceneActors {
  catPaws: TaboonPlayerController;
  dog: DogCharacter;
}

/**
 * Orchestrates 3D souvenir spawning, idle bounce, mouth attachment / eating choreography,
 * and tie-round kitten shell-hop escape animation inside the beach scene.
 */
export class SouvenirSceneController {
  public readonly group = new THREE.Group();
  public currentType: SouvenirType | null = null;
  public active = false;
  public attachedToMouth = false;
  public isEating = false;

  private readonly scene: THREE.Scene;
  private readonly kittenEscape = new KittenEscapeController();
  private appearTimer = 0;
  private eatCompleteCallback?: () => void;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.position.set(0, 0.15, -0.2);
    this.scene.add(this.group);
  }

  public get kittenEscapeActive(): boolean {
    return this.kittenEscape.active;
  }

  public detachFromMouth(): void {
    if (this.group.parent !== this.scene) {
      this.scene.add(this.group);
    }
    this.group.position.set(0, 0.15, -0.2);
    this.group.rotation.set(0, 0, 0);
    this.group.scale.setScalar(1);
    this.attachedToMouth = false;
  }

  public reset(): void {
    this.isEating = false;
    this.kittenEscape.reset();
    this.eatCompleteCallback = undefined;
    this.detachFromMouth();
  }

  public reveal(type: SouvenirType): void {
    if (this.active && this.currentType === type) return;
    this.detachFromMouth();
    this.isEating = false;
    this.currentType = type;
    this.active = true;
    this.appearTimer = 0;
    populateSouvenirGroup(this.group, type);
    soundManager.playSouvenirAppear();
  }

  public hide(): void {
    this.detachFromMouth();
    this.isEating = false;
    this.kittenEscape.reset();
    this.eatCompleteCallback = undefined;
    this.active = false;
    this.currentType = null;
    delete this.group.userData.kittenRig;
    disposeObject3DResources(this.group);
    this.group.clear();
    this.group.scale.setScalar(1);
  }

  private finishKittenEscape(isDestroyed: () => boolean): void {
    if (isDestroyed()) return;
    const cb = this.eatCompleteCallback;
    this.eatCompleteCallback = undefined;
    this.isEating = false;
    this.kittenEscape.reset();
    this.hide();
    cb?.();
  }

  public triggerEatSequence(
    type: SouvenirType,
    actors: SouvenirSceneActors,
    isDestroyed: () => boolean,
    emitParticles: ParticleEmitter,
    onComplete?: () => void
  ): void {
    if (this.isEating) return;
    if (!this.active) {
      this.reveal(type);
    }
    this.isEating = true;
    this.eatCompleteCallback = onComplete;

    const species: 'cat' | 'dog' = type === 'bone' ? 'dog' : 'cat';
    const actor = species === 'dog' ? actors.dog : actors.catPaws;
    const targetPos = new THREE.Vector3(0, 0.15, -0.2);
    const isKitten = type === 'kitten';

    const eatCallbacks = {
      onPickup: () => {
        if (isDestroyed() || !this.isEating) return;
        if (isKitten) {
          this.kittenEscape.begin(this.group);
          this.attachedToMouth = true;
          return;
        }
        const anchor = actor.getMouthAnchor();
        anchor.add(this.group);
        this.group.position.set(0, 0, 0);
        this.group.rotation.set(0, 0, 0);
        this.group.scale.setScalar(species === 'cat' ? 0.95 : 0.75);
        this.attachedToMouth = true;
      },
      onBite: (biteIndex: number) => {
        if (isDestroyed() || !this.isEating || isKitten) return;
        soundManager.playEatBite(species, biteIndex);
        const mouthPos = new THREE.Vector3();
        actor.getMouthAnchor().getWorldPosition(mouthPos);
        emitParticles(mouthPos, new THREE.Vector3(0, 1, 0), 8);
      },
      onParticleEmit: (pos: THREE.Vector3) => {
        if (isDestroyed() || isKitten) return;
        emitParticles(pos, new THREE.Vector3(0, 1, 0), 6);
      },
      onComplete: () => {
        if (isDestroyed()) return;
        if (isKitten) {
          if (!this.kittenEscape.active) {
            this.finishKittenEscape(isDestroyed);
          }
          return;
        }
        const cb = this.eatCompleteCallback;
        this.eatCompleteCallback = undefined;
        this.isEating = false;
        this.hide();
        soundManager.playEatFinish(species);
        cb?.();
      },
    };

    if (species === 'cat') {
      actors.catPaws.startEatAnimation(eatCallbacks, targetPos, isKitten ? 'kitten' : 'eat');
    } else {
      actors.dog.startEatAnimation(eatCallbacks, targetPos);
    }
  }

  public update(
    dt: number,
    totalTime: number,
    camera: THREE.PerspectiveCamera,
    isDestroyed: () => boolean,
    emitParticles: ParticleEmitter
  ): void {
    if (this.kittenEscape.active) {
      const rig = this.group.userData.kittenRig as KittenRigController | undefined;
      const finished = this.kittenEscape.step(dt, this.group, rig, camera, (pos) => {
        emitParticles(pos, new THREE.Vector3(0, 1, 0), 4);
      });
      if (finished) {
        this.finishKittenEscape(isDestroyed);
      }
      return;
    }

    if (this.active && !this.attachedToMouth) {
      this.appearTimer += dt;
      const bounce = computeSouvenirSpawnBounce(this.appearTimer);
      this.group.position.y = 0.14 + bounce.yOffset + Math.sin(totalTime * 3.5) * 0.04;
      this.group.scale.setScalar(bounce.scale);
      this.group.rotation.y = totalTime * 0.8;
    }
  }
}
