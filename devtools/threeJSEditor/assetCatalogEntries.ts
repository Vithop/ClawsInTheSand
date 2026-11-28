import { type AnimationPreset } from '../../src/threeJSAssets/shared/rigTypes';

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
