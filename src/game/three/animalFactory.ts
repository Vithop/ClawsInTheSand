import * as THREE from 'three';
import { DogCharacter } from './dogCharacter';
import { CatPaws } from './catPaws';
import { TaboonCharacter } from './taboonCharacter';
import { buildCrabMesh, buildSeagullMesh } from './beachEnvironment';
import {
  buildBeachBallMesh,
  buildOctopusMesh,
  buildPalmTreeMesh,
  buildSandcastleMesh,
  buildSharkMesh,
  buildSpiralConchMesh,
  buildStarfishMesh,
  buildVolleyballMesh,
  buildVolleyballNetMesh,
} from './beachProps';
import { populateSouvenirGroup } from './souvenirMeshBuilder';
import {
  createKittenStudioAdapter,
  type KittenRigController,
} from './kittenSouvenirBuilder';
import { type AnimationPreset, type RigJointInfo } from './rigTypes';

export type AssetCategory = 'characters' | 'souvenirs' | 'props';

export type AnimalId =
  | 'dog'
  | 'cat'
  | 'taboon'
  | 'shark'
  | 'octopus'
  | 'crab'
  | 'seagull'
  | 'kitten'
  | 'fish'
  | 'bone'
  | 'volleyball'
  | 'beachBall'
  | 'sandcastle'
  | 'palmTree'
  | 'starfish'
  | 'conch';

export interface RigControllerHandle {
  getRigJoints: () => RigJointInfo[];
  setJointOverride: (name: string, euler: THREE.Euler) => void;
  clearJointOverrides: () => void;
  setScrubPhase: (phase: number | null) => void;
  triggerPreset: (preset: AnimationPreset) => void;
  setAnimationSpeed: (speed: number) => void;
  getAnimationSpeed: () => number;
  triggerPet?: () => void;
}

export interface AnimalMetadata {
  id: AnimalId;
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

export const ANIMAL_CATALOG: AnimalMetadata[] = [
  {
    id: 'dog',
    category: 'characters',
    label: 'Buster (Dog)',
    emoji: '🐶',
    sourceFile: 'src/game/three/dogCharacter.ts',
    defaultCameraPos: [1.35, 0.95, 1.85],
    defaultTarget: [0, 0.55, 0],
    description: 'Golden-tan beach pup with cyan bandana, floppy ears, articulated jaw & tongue, and 3-segment wagging tail.',
    hasRigPresets: true,
  },
  {
    id: 'cat',
    category: 'characters',
    label: 'Whiskers (Cat)',
    emoji: '🐱',
    sourceFile: 'src/game/three/catPaws.ts & catPawMeshBuilder.ts',
    defaultCameraPos: [1.55, 1.05, 2.05],
    defaultTarget: [0, 0.38, 0.2],
    description: 'Player cat with articulated 2-bone paws, retractable claws, expressive ears, whiskers, and 3-segment tail.',
    hasRigPresets: true,
  },
  {
    id: 'taboon',
    category: 'characters',
    label: 'Taboon (Spotted Tabby)',
    emoji: '🐆',
    sourceFile: 'src/game/three/taboonCharacter.ts & taboonMeshBuilder.ts',
    defaultCameraPos: [1.35, 0.78, 1.65],
    defaultTarget: [0, 0.32, 0.02],
    description: 'Full 4-legged spotted tabby cat with sculpted feline anatomy, articulated knees & hocks, glossy eyes, and 4-segment ringed tail.',
    hasRigPresets: true,
    rigPresets: ['idle', 'walk', 'run', 'scratch', 'wave', 'eat'],
  },
  {
    id: 'shark',
    category: 'characters',
    label: 'Shark',
    emoji: '🦈',
    sourceFile: 'src/game/three/beachSeaCreatures.ts',
    defaultCameraPos: [1.45, 0.85, 1.65],
    defaultTarget: [0, 0.28, 0],
    description: 'Water volleyball player with Wild West handlebar moustache, cartoony smile with two cute fangs, 5 gills, and classic tapered dorsal fin.',
  },
  {
    id: 'octopus',
    category: 'characters',
    label: 'Octopus',
    emoji: '🐙',
    sourceFile: 'src/game/three/beachSeaCreatures.ts',
    defaultCameraPos: [1.25, 0.8, 1.45],
    defaultTarget: [0, 0.25, 0],
    description: 'Purple water volleyball player with cartoony smile and 8 curved tentacle legs with suction cups.',
  },
  {
    id: 'crab',
    category: 'characters',
    label: 'Beach Crab',
    emoji: '🦀',
    sourceFile: 'src/game/three/beachEnvironment.ts',
    defaultCameraPos: [0.55, 0.4, 0.65],
    defaultTarget: [0, 0.05, 0],
    description: 'Scuttling red beach companion beside the sandcastle with snap hop reaction.',
  },
  {
    id: 'seagull',
    category: 'characters',
    label: 'Seagull',
    emoji: '🕊️',
    sourceFile: 'src/game/three/beachEnvironment.ts',
    defaultCameraPos: [0.85, 0.65, 1.05],
    defaultTarget: [0, 0.25, 0],
    description: 'Soaring coastal seagull with animated flapping wings.',
  },
  {
    id: 'kitten',
    category: 'souvenirs',
    label: 'Kitten in Shell',
    emoji: '🐚',
    sourceFile: 'src/game/three/kittenSouvenirBuilder.ts',
    defaultCameraPos: [0.65, 0.45, 0.78],
    defaultTarget: [0, 0.14, 0.08],
    description: 'Four-legged tie-round kitten separated from its shell cradle with stand-up and running animations.',
    hasRigPresets: true,
    rigPresets: ['idle', 'wave', 'run'],
  },
  {
    id: 'fish',
    category: 'souvenirs',
    label: 'Fish Souvenir',
    emoji: '🐟',
    sourceFile: 'src/game/three/souvenirMeshBuilder.ts',
    defaultCameraPos: [0.55, 0.4, 0.65],
    defaultTarget: [0, 0.1, 0],
    description: 'Cat-win souvenir fish with dense metallic iridescent scales, sculpted fins, and tail.',
  },
  {
    id: 'bone',
    category: 'souvenirs',
    label: "Buster's Bone",
    emoji: '🦴',
    sourceFile: 'src/game/three/souvenirMeshBuilder.ts',
    defaultCameraPos: [0.55, 0.4, 0.65],
    defaultTarget: [0, 0.1, 0],
    description: 'Clean sculpted dog-win biscuit bone souvenir.',
  },
  {
    id: 'volleyball',
    category: 'props',
    label: 'Volleyball Match',
    emoji: '🏐',
    sourceFile: 'src/game/three/beachSeaCreatures.ts',
    defaultCameraPos: [3.2, 2.1, 4.6],
    defaultTarget: [0, 0.75, 0],
    description: 'Water volleyball rally scene with Octopus, Shark, gridded Net, and bouncing Volleyball.',
  },
  {
    id: 'beachBall',
    category: 'props',
    label: 'Beach Ball',
    emoji: '🏖️',
    sourceFile: 'src/game/three/beachSceneryMeshes.ts',
    defaultCameraPos: [0.85, 0.55, 0.95],
    defaultTarget: [0, 0.22, 0],
    description: 'Striped playground beach ball with bounce and spin animation.',
  },
  {
    id: 'sandcastle',
    category: 'props',
    label: 'Sandcastle',
    emoji: '🏰',
    sourceFile: 'src/game/three/beachSceneryMeshes.ts',
    defaultCameraPos: [1.15, 0.78, 1.35],
    defaultTarget: [0, 0.2, 0],
    description: 'Turreted sandcastle with arched gatehouse, drawbridge, tide-filled moat, and coral pennant.',
  },
  {
    id: 'palmTree',
    category: 'props',
    label: 'Palm Tree',
    emoji: '🌴',
    sourceFile: 'src/game/three/beachSceneryMeshes.ts',
    defaultCameraPos: [5.8, 4.2, 7.2],
    defaultTarget: [0.25, 2.35, 0],
    description: 'Tropical palm tree with curved segmented trunk, coconuts, and 8 arching feathery fronds.',
  },
  {
    id: 'starfish',
    category: 'props',
    label: 'Starfish',
    emoji: '⭐',
    sourceFile: 'src/game/three/beachSceneryMeshes.ts',
    defaultCameraPos: [0.45, 0.45, 0.45],
    defaultTarget: [0, 0.02, 0],
    description: 'Pink five-armed coastal starfish sand decoration.',
  },
  {
    id: 'conch',
    category: 'props',
    label: 'Spiral Conch',
    emoji: '🐚',
    sourceFile: 'src/game/three/beachSceneryMeshes.ts',
    defaultCameraPos: [0.45, 0.35, 0.45],
    defaultTarget: [0, 0.05, 0],
    description: 'Parametric logarithmic helico-spiral conch seashell with flared lip.',
  },
];

export interface LoadedAnimalInstance {
  root: THREE.Group;
  update: (dt: number, totalTime: number) => void;
  rig?: RigControllerHandle;
  dispose?: () => void;
}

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
 * for inspection, animation testing, and design editing in the Three.js Asset Editor.
 */
export function createEditorAnimal(id: AnimalId): LoadedAnimalInstance {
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

  if (id === 'cat') {
    const cat = new CatPaws();
    cat.group.name = 'WhiskersCat';
    const pivot = new THREE.Group();
    pivot.name = 'CatStudioCenter';
    pivot.rotation.y = Math.PI;
    cat.group.position.set(0, 0, -1.35);
    pivot.add(cat.group);
    assignFriendlyNames(cat.group);
    root.add(pivot);
    return {
      root,
      update: (dt, totalTime) => {
        cat.update(dt, totalTime);
      },
      rig: {
        getRigJoints: () => cat.getRigJoints(),
        setJointOverride: (name, euler) => cat.setJointOverride(name, euler),
        clearJointOverrides: () => cat.clearJointOverrides(),
        setScrubPhase: (phase) => cat.setScrubPhase(phase),
        triggerPreset: (preset) => cat.triggerPreset(preset),
        setAnimationSpeed: (speed) => cat.setAnimationSpeed(speed),
        getAnimationSpeed: () => cat.getAnimationSpeed(),
        triggerPet: () => cat.triggerHappyWave(),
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

    const ball = buildVolleyballMesh();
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
