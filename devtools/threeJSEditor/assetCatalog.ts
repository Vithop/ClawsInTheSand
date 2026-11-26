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
import {
  type AnimationPreset,
  type RigControllerHandle,
} from '../../src/threeJSAssets/shared/rigTypes';

export type { RigControllerHandle };

export type AssetCategory = 'characters' | 'souvenirs' | 'props';

export type AssetId =
  | 'dog'
  | 'taboon'
  | 'shark'
  | 'octopus'
  | 'crab'
  | 'seagull'
  | 'turtle'
  | 'kitten'
  | 'fish'
  | 'bone'
  | 'volleyball'
  | 'beachBall'
  | 'sandcastle'
  | 'palmTree'
  | 'starfish'
  | 'conch';

export type AnimalId = AssetId;

export interface AssetMetadata {
  id: AssetId;
  category: AssetCategory;
  label: string;
  emoji: string;
  sourceFile: string;
  defaultCameraPos: [number, number, number];
  defaultTarget: [number, number, number];
  description: string;
  hasRigPresets?: boolean;
  rigPresets?: AnimationPreset[];
}

export type AnimalMetadata = AssetMetadata;

export const ASSET_CATALOG: AssetMetadata[] = [
  {
    id: 'dog',
    category: 'characters',
    label: 'Buster (Dog)',
    emoji: '🐶',
    sourceFile: 'src/threeJSAssets/characters/dog/dogCharacter.ts',
    defaultCameraPos: [1.35, 0.95, 1.85],
    defaultTarget: [0, 0.55, 0],
    description:
      'Golden-tan beach pup with cyan bandana, floppy ears, articulated jaw & tongue, and 3-segment wagging tail.',
    hasRigPresets: true,
  },
  {
    id: 'taboon',
    category: 'characters',
    label: 'Taboon (Cat)',
    emoji: '🐆',
    sourceFile: 'src/threeJSAssets/characters/taboon/taboonCharacter.ts',
    defaultCameraPos: [1.35, 0.78, 1.65],
    defaultTarget: [0, 0.32, 0.02],
    description:
      'Player spotted tabby cat with sculpted feline anatomy, articulated knees & hocks, glossy eyes, and 4-segment ringed tail.',
    hasRigPresets: true,
    rigPresets: ['idle', 'walk', 'run', 'scratch', 'wave', 'eat'],
  },
  {
    id: 'shark',
    category: 'characters',
    label: 'Shark',
    emoji: '🦈',
    sourceFile: 'src/threeJSAssets/characters/shark/sharkMeshBuilder.ts',
    defaultCameraPos: [1.45, 0.85, 1.65],
    defaultTarget: [0, 0.28, 0],
    description:
      'Water volleyball player with Wild West handlebar moustache, cartoony smile with two cute fangs, 5 gills, and classic tapered dorsal fin.',
  },
  {
    id: 'octopus',
    category: 'characters',
    label: 'Octopus',
    emoji: '🐙',
    sourceFile: 'src/threeJSAssets/characters/octopus/octopusMeshBuilder.ts',
    defaultCameraPos: [1.25, 0.8, 1.45],
    defaultTarget: [0, 0.25, 0],
    description:
      'Purple water volleyball player with cartoony smile and 8 curved tentacle legs with suction cups.',
  },
  {
    id: 'crab',
    category: 'characters',
    label: 'Beach Crab',
    emoji: '🦀',
    sourceFile: 'src/threeJSAssets/characters/crab/crabMeshBuilder.ts',
    defaultCameraPos: [0.55, 0.4, 0.65],
    defaultTarget: [0, 0.05, 0],
    description: 'Scuttling red beach companion beside the sandcastle with snap hop reaction.',
  },
  {
    id: 'seagull',
    category: 'characters',
    label: 'Seagull',
    emoji: '🕊️',
    sourceFile: 'src/threeJSAssets/characters/seagull/seagullMeshBuilder.ts',
    defaultCameraPos: [0.85, 0.65, 1.05],
    defaultTarget: [0, 0.25, 0],
    description: 'Soaring coastal seagull with animated flapping wings.',
  },
  {
    id: 'turtle',
    category: 'characters',
    label: 'Barnacle (Sea Turtle)',
    emoji: '🐢',
    sourceFile: 'src/threeJSAssets/characters/turtle/turtleCharacter.ts',
    defaultCameraPos: [1.35, 0.85, 1.55],
    defaultTarget: [0, 0.25, 0],
    description:
      'Wise Deep Realm sea turtle with domed emerald carapace, scute ridges, and four paddle flippers.',
  },
  {
    id: 'kitten',
    category: 'souvenirs',
    label: 'Kitten in Shell',
    emoji: '🐚',
    sourceFile: 'src/threeJSAssets/characters/kitten/kittenSouvenirBuilder.ts',
    defaultCameraPos: [0.65, 0.45, 0.78],
    defaultTarget: [0, 0.14, 0.08],
    description:
      'Four-legged tie-round kitten separated from its shell cradle with stand-up and running animations.',
    hasRigPresets: true,
    rigPresets: ['idle', 'wave', 'run'],
  },
  {
    id: 'fish',
    category: 'souvenirs',
    label: 'Fish Souvenir',
    emoji: '🐟',
    sourceFile: 'src/threeJSAssets/characters/fish/fishMeshBuilder.ts',
    defaultCameraPos: [0.55, 0.4, 0.65],
    defaultTarget: [0, 0.1, 0],
    description:
      'Cat-win souvenir fish with dense metallic iridescent scales, sculpted fins, and tail.',
  },
  {
    id: 'bone',
    category: 'souvenirs',
    label: "Buster's Bone",
    emoji: '🦴',
    sourceFile: 'src/threeJSAssets/souvenirs/souvenirMeshBuilder.ts',
    defaultCameraPos: [0.55, 0.4, 0.65],
    defaultTarget: [0, 0.1, 0],
    description: 'Clean sculpted dog-win biscuit bone souvenir.',
  },
  {
    id: 'volleyball',
    category: 'props',
    label: 'Volleyball Match',
    emoji: '🏐',
    sourceFile: 'src/threeJSAssets/environment/beachSceneryMeshes.ts',
    defaultCameraPos: [3.2, 2.1, 4.6],
    defaultTarget: [0, 0.75, 0],
    description:
      'Water volleyball rally scene with Octopus, Shark, gridded Net, and bouncing Beach Ball.',
  },
  {
    id: 'beachBall',
    category: 'props',
    label: 'Beach Ball',
    emoji: '🏖️',
    sourceFile: 'src/threeJSAssets/environment/beachSceneryMeshes.ts',
    defaultCameraPos: [0.85, 0.55, 0.95],
    defaultTarget: [0, 0.22, 0],
    description: 'Striped playground beach ball with bounce and spin animation.',
  },
  {
    id: 'sandcastle',
    category: 'props',
    label: 'Sandcastle',
    emoji: '🏰',
    sourceFile: 'src/threeJSAssets/environment/beachSceneryMeshes.ts',
    defaultCameraPos: [1.15, 0.78, 1.35],
    defaultTarget: [0, 0.2, 0],
    description:
      'Turreted sandcastle with arched gatehouse, drawbridge, tide-filled moat, and coral pennant.',
  },
  {
    id: 'palmTree',
    category: 'props',
    label: 'Palm Tree',
    emoji: '🌴',
    sourceFile: 'src/threeJSAssets/environment/palmTreeMeshBuilder.ts',
    defaultCameraPos: [5.8, 4.2, 7.2],
    defaultTarget: [0.25, 2.35, 0],
    description:
      'Tropical palm tree with curved segmented trunk, coconuts, and 8 arching feathery fronds.',
  },
  {
    id: 'starfish',
    category: 'props',
    label: 'Starfish',
    emoji: '⭐',
    sourceFile: 'src/threeJSAssets/environment/beachSceneryMeshes.ts',
    defaultCameraPos: [0.45, 0.45, 0.45],
    defaultTarget: [0, 0.02, 0],
    description: 'Pink five-armed coastal starfish sand decoration.',
  },
  {
    id: 'conch',
    category: 'props',
    label: 'Spiral Conch',
    emoji: '🐚',
    sourceFile: 'src/threeJSAssets/environment/beachSceneryMeshes.ts',
    defaultCameraPos: [0.45, 0.35, 0.45],
    defaultTarget: [0, 0.05, 0],
    description: 'Pastel spiral conch seashell sand decoration.',
  },
];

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
