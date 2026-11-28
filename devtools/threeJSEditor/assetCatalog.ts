import * as THREE from 'three';
import { buildCrabMesh } from '../../src/threeJSAssets/characters/crab/crabMeshBuilder';
import { DogCharacter } from '../../src/threeJSAssets/characters/dog/dogCharacter';
import {
  createKittenStudioAdapter,
  type KittenRigController,
} from '../../src/threeJSAssets/characters/kitten/kittenSouvenirBuilder';
import { buildOctopusMesh } from '../../src/threeJSAssets/characters/octopus/octopusMeshBuilder';
import { buildSeagullMesh } from '../../src/threeJSAssets/characters/seagull/seagullMeshBuilder';
import { buildSharkMesh } from '../../src/threeJSAssets/characters/shark/sharkMeshBuilder';
import { buildTurtleMesh } from '../../src/threeJSAssets/characters/turtle/turtleCharacter';
import { TaboonCharacter } from '../../src/threeJSAssets/characters/taboon/taboonCharacter';
import {
  buildBeachBallMesh,
  buildPalmTreeMesh,
  buildSandcastleMesh,
  buildSpiralConchMesh,
  buildStarfishMesh,
  buildVolleyballNetMesh,
} from '../../src/threeJSAssets/environment/beachProps';
import { populateSouvenirGroup } from '../../src/threeJSAssets/souvenirs/souvenirMeshBuilder';
import { type RigControllerHandle } from '../../src/threeJSAssets/shared/rigTypes';
import {
  ASSET_CATALOG,
  type AnimalId,
  type AnimalMetadata,
  type AssetCategory,
  type AssetId,
  type AssetMetadata,
} from './assetCatalogEntries';

export {
  ASSET_CATALOG,
  type AnimalId,
  type AnimalMetadata,
  type AssetCategory,
  type AssetId,
  type AssetMetadata,
  type RigControllerHandle,
};

export const ANIMAL_CATALOG = ASSET_CATALOG;

export interface LoadedAssetInstance {
  root: THREE.Group;
  update: (dt: number, totalTime: number) => void;
  rig?: RigControllerHandle;
  dispose?: () => void;
}

export type LoadedAnimalInstance = LoadedAssetInstance;

function assignFriendlyNames(root: THREE.Object3D) {
  let meshIdx = 0;
  root.traverse((obj) => {
    if (!obj.name) {
      obj.name = `${obj.type}_${++meshIdx}`;
    }
  });
}

/**
 * Instantiates any game character, souvenir, or beach prop centered near the origin
 * for inspection, animation testing, and design editing in the Three.js Asset Studio.
 */
export function createEditorAsset(id: AssetId): LoadedAssetInstance {
  const root = new THREE.Group();
  root.name = `AssetRoot_${id}`;

  if (id === 'dog') {
    const dog = new DogCharacter();
    dog.group.name = 'BusterDog';
    const dogCenter = new THREE.Group();
    dogCenter.name = 'DogStudioCenter';
    // DOG_REST_POS is (0, 0, -1.68), so offsetting parent by +1.68 keeps Buster centered even across resetToIdle/presets
    dogCenter.position.set(0, 0, 1.68);
    assignFriendlyNames(dog.group);
    dogCenter.add(dog.group);
    root.add(dogCenter);
    return {
      root,
      update: (dt, totalTime) => {
        dog.update(dt, totalTime);
      },
      rig: {
        getRigJoints: () => dog.getRigJoints(),
        setJointOverride: (name, euler) => dog.setJointOverride(name, euler),
        clearJointOverrides: () => dog.clearJointOverrides(),
        setScrubPhase: (phase) => dog.setScrubPhase(phase),
        triggerPreset: (preset) => dog.triggerPreset(preset),
        setAnimationSpeed: (speed) => dog.setAnimationSpeed(speed),
        getAnimationSpeed: () => dog.getAnimationSpeed(),
        triggerPet: () => dog.triggerPetReaction(),
      },
    };
  }

  if (id === 'taboon') {
    const taboon = new TaboonCharacter();
    assignFriendlyNames(taboon.group);
    root.add(taboon.group);
    return {
      root,
      update: (dt, totalTime) => {
        taboon.update(dt, totalTime);
      },
      rig: {
        getRigJoints: () => taboon.getRigJoints(),
        setJointOverride: (name, euler) => taboon.setJointOverride(name, euler),
        clearJointOverrides: () => taboon.clearJointOverrides(),
        setScrubPhase: (phase) => taboon.setScrubPhase(phase),
        triggerPreset: (preset) => taboon.triggerPreset(preset),
        setAnimationSpeed: (speed) => taboon.setAnimationSpeed(speed),
        getAnimationSpeed: () => taboon.getAnimationSpeed(),
        triggerPet: () => taboon.triggerPetReaction(),
      },
    };
  }

  if (id === 'shark') {
    const shark = buildSharkMesh();
    shark.position.set(0, 0.12, 0);
    root.add(shark);
    return {
      root,
      update: (_dt, totalTime) => {
        shark.position.y = 0.12 + Math.sin(totalTime * 2.2) * 0.04;
        shark.rotation.y = Math.sin(totalTime * 1.8) * 0.08;
        shark.rotation.z = Math.cos(totalTime * 2.4) * 0.04;
      },
    };
  }

  if (id === 'octopus') {
    const octopus = buildOctopusMesh();
    octopus.position.set(0, 0.08, 0);
    root.add(octopus);
    return {
      root,
      update: (_dt, totalTime) => {
        octopus.position.y = 0.08 + Math.sin(totalTime * 2.4) * 0.03;
        octopus.rotation.z = Math.sin(totalTime * 2.0) * 0.05;
      },
    };
  }

  if (id === 'crab') {
    const crab = buildCrabMesh();
    crab.position.set(0, 0.06, 0);
    root.add(crab);
    return {
      root,
      update: (_dt, totalTime) => {
        crab.position.x = Math.sin(totalTime * 1.6) * 0.12;
        crab.rotation.z = Math.sin(totalTime * 9) * 0.1;
      },
    };
  }

  if (id === 'seagull') {
    const gull = buildSeagullMesh();
    gull.position.set(0, 0.25, 0);
    root.add(gull);
    return {
      root,
      update: (_dt, totalTime) => {
        const flap = Math.sin(totalTime * 6.5) * 0.4;
        gull.position.y = 0.25 + Math.sin(totalTime * 2.2) * 0.05;
        gull.children.forEach((wing, i) => {
          const side = i === 0 ? -1 : 1;
          wing.rotation.z = side * flap;
        });
      },
    };
  }

  if (id === 'turtle') {
    const turtle = buildTurtleMesh();
    root.add(turtle);
    return {
      root,
      update: (_dt, totalTime) => {
        turtle.position.y = Math.sin(totalTime * 1.6) * 0.02;
        turtle.rotation.y = Math.sin(totalTime * 0.6) * 0.14;
      },
    };
  }

  if (id === 'volleyball') {
    const octopus = buildOctopusMesh();
    octopus.position.set(-2.0, 0.05, 0);
    root.add(octopus);

    const shark = buildSharkMesh();
    shark.position.set(2.0, 0.05, 0);
    root.add(shark);

    const net = buildVolleyballNetMesh();
    net.position.set(0, 0, 0);
    root.add(net);

    const ball = buildBeachBallMesh();
    ball.scale.setScalar(0.9);
    ball.position.set(0, 1.2, 0);
    root.add(ball);

    return {
      root,
      update: (_dt, totalTime) => {
        const rallyT = totalTime * 1.8;
        ball.position.set(Math.sin(rallyT) * 1.9, 0.75 + Math.abs(Math.cos(rallyT)) * 1.15, 0);
        ball.rotation.z -= 0.06;
        ball.rotation.x += 0.04;

        octopus.position.y = 0.05 + Math.max(0, -Math.sin(rallyT)) * 0.25;
        octopus.rotation.z = Math.sin(totalTime * 3.0) * 0.08;

        shark.position.y = 0.05 + Math.max(0, Math.sin(rallyT)) * 0.28;
        shark.rotation.z = Math.cos(totalTime * 2.6) * 0.07;
        shark.rotation.y = Math.sin(totalTime * 2.2) * 0.08;
      },
    };
  }

  if (id === 'beachBall') {
    const ball = buildBeachBallMesh();
    ball.position.set(0, 0.24, 0);
    root.add(ball);
    return {
      root,
      update: (_dt, totalTime) => {
        ball.position.y = 0.24 + Math.abs(Math.sin(totalTime * 2.2)) * 0.14;
        ball.rotation.z = Math.sin(totalTime * 1.4) * 0.25;
        ball.rotation.x = Math.cos(totalTime * 1.1) * 0.15;
      },
    };
  }

  if (id === 'sandcastle') {
    const { castle, flagMesh, updateMoatFill } = buildSandcastleMesh();
    root.add(castle);
    return {
      root,
      update: (_dt, totalTime) => {
        flagMesh.rotation.y = Math.sin(totalTime * 4.5) * 0.28;
        updateMoatFill(0.55 + 0.45 * Math.sin(totalTime * 1.1), totalTime);
      },
    };
  }

  if (id === 'palmTree') {
    const tree = buildPalmTreeMesh(1);
    root.add(tree);
    return {
      root,
      update: (_dt, totalTime) => {
        tree.rotation.z = Math.sin(totalTime * 1.2) * 0.03;
      },
    };
  }

  if (id === 'starfish') {
    const star = buildStarfishMesh();
    star.position.set(0, 0.03, 0);
    root.add(star);
    return {
      root,
      update: (_dt, totalTime) => {
        star.rotation.y = totalTime * 0.4;
      },
    };
  }

  if (id === 'conch') {
    const conch = buildSpiralConchMesh();
    conch.position.set(0, 0.04, 0);
    root.add(conch);
    return {
      root,
      update: (_dt, totalTime) => {
        conch.rotation.y = totalTime * 0.45;
      },
    };
  }

  // Souvenirs: kitten, fish, bone
  const souvenirGroup = new THREE.Group();
  souvenirGroup.name =
    id === 'kitten' ? 'KittenInShell' : id === 'fish' ? 'FishSouvenir' : 'BoneSouvenir';
  populateSouvenirGroup(souvenirGroup, id);
  souvenirGroup.position.set(0, 0.05, 0);
  assignFriendlyNames(souvenirGroup);
  root.add(souvenirGroup);

  if (id === 'kitten' && souvenirGroup.userData.kittenRig) {
    const adapter = createKittenStudioAdapter(
      souvenirGroup.userData.kittenRig as KittenRigController
    );
    return {
      root,
      update: adapter.update,
      rig: adapter.rig,
    };
  }

  return {
    root,
    update: (_dt, totalTime) => {
      souvenirGroup.position.y = 0.05 + Math.sin(totalTime * 2.5) * 0.025;
    },
  };
}

export const createEditorAnimal = createEditorAsset;
