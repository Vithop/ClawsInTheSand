import * as THREE from 'three';
import { buildBeachCrabMesh } from '../../src/threeJSAssets/characters/crab/crabMeshBuilder';
import { DogCharacter } from '../../src/threeJSAssets/characters/dog/dogCharacter';
import { buildFishSouvenirMesh } from '../../src/threeJSAssets/characters/fish/fishMeshBuilder';
import { buildKittenSouvenir } from '../../src/threeJSAssets/characters/kitten/kittenSouvenirBuilder';
import { buildPipMouse } from '../../src/threeJSAssets/characters/mouse/mouseMeshBuilder';
import { buildOctopusCharacter } from '../../src/threeJSAssets/characters/octopus/octopusMeshBuilder';
import { buildSeagullMesh } from '../../src/threeJSAssets/characters/seagull/seagullMeshBuilder';
import { buildSammySeal } from '../../src/threeJSAssets/characters/seal/sealMeshBuilder';
import { buildSharkCharacter } from '../../src/threeJSAssets/characters/shark/sharkMeshBuilder';
import { TaboonCharacter } from '../../src/threeJSAssets/characters/taboon/taboonCharacter';
import { buildBarnacleTurtle } from '../../src/threeJSAssets/characters/turtle/turtleCharacter';
import {
  buildCoveSandcastle,
  buildInteractiveBeachBall,
  buildSpiralShellMesh,
  buildStarfishMesh,
} from '../../src/threeJSAssets/environment/beachProps';
import { buildMajesticSandcastle } from '../../src/threeJSAssets/environment/majesticSandcastleBuilder';
import { buildBoneSouvenirMesh } from '../../src/threeJSAssets/souvenirs/souvenirMeshBuilder';
import type { RigControllerHandle } from '../../src/threeJSAssets/shared/rigTypes';

export type AssetCategory = 'character' | 'souvenir' | 'prop';

export interface StudioAssetInstance {
  root: THREE.Object3D;
  rig?: RigControllerHandle;
  update?: (dt: number, elapsedTime: number) => void;
}

export interface StudioAssetEntry {
  id: string;
  label: string;
  category: AssetCategory;
  defaultScale?: number;
  build: () => StudioAssetInstance;
}

export const STUDIO_ASSET_CATALOG: readonly StudioAssetEntry[] = [
  {
    id: 'taboon_quadruped',
    label: 'Taboon (Quadruped Rig)',
    category: 'character',
    build: () => {
      const rig = new TaboonCharacter();
      return {
        root: rig.root,
        rig,
        update: (dt, t) => rig.update(dt, t),
      };
    },
  },
  {
    id: 'buster_dog',
    label: 'Buster (Golden Pup)',
    category: 'character',
    build: () => {
      const rig = new DogCharacter();
      rig.root.position.set(0, 0, 0);
      return {
        root: rig.root,
        rig,
        update: (dt, t) => rig.update(dt, t),
      };
    },
  },
  {
    id: 'pinchy_crab',
    label: 'Pinchy (Beach Crab)',
    category: 'character',
    build: () => {
      const group = buildBeachCrabMesh(1.4);
      return { root: group };
    },
  },
  {
    id: 'barnacle_turtle',
    label: 'Barnacle (Sea Turtle)',
    category: 'character',
    build: () => {
      const turtle = buildBarnacleTurtle(1.0);
      return { root: turtle.group, update: (_dt, t) => turtle.update(t) };
    },
  },
  {
    id: 'octo_octopus',
    label: 'Octo (Octopus)',
    category: 'character',
    build: () => {
      const octo = buildOctopusCharacter(1.0);
      return { root: octo.group, update: (_dt, t) => octo.update(t) };
    },
  },
  {
    id: 'captain_shark',
    label: 'Captain Shark',
    category: 'character',
    build: () => {
      const shark = buildSharkCharacter(1.0);
      return { root: shark.group, update: (_dt, t) => shark.update(t) };
    },
  },
  {
    id: 'sammy_seal',
    label: 'Sammy (Harbor Seal)',
    category: 'character',
    build: () => {
      const seal = buildSammySeal(1.0);
      return { root: seal.group, update: (_dt, t) => seal.update(t) };
    },
  },
  {
    id: 'pip_mouse',
    label: 'Pip (Beach Mouse)',
    category: 'character',
    build: () => {
      const mouse = buildPipMouse(1.8);
      return { root: mouse.group, update: (_dt, t) => mouse.update(t) };
    },
  },
  {
    id: 'coastal_seagull',
    label: 'Coastal Seagull',
    category: 'character',
    build: () => {
      const gull = buildSeagullMesh(1.3);
      return {
        root: gull.group,
        update: (_dt, t) => {
          const flap = Math.sin(t * 5.2) * 0.35;
          gull.leftWing.rotation.z = flap;
          gull.rightWing.rotation.z = -flap;
        },
      };
    },
  },
  {
    id: 'souvenir_fish',
    label: 'Souvenir: Tropical Fish',
    category: 'souvenir',
    build: () => ({ root: buildFishSouvenirMesh(false) }),
  },
  {
    id: 'souvenir_kitten',
    label: 'Souvenir: Kitten in Shell',
    category: 'souvenir',
    build: () => {
      const k = buildKittenSouvenir(false);
      k.setPose('shell');
      return { root: k.group };
    },
  },
  {
    id: 'souvenir_bone',
    label: 'Souvenir: Dog Bone',
    category: 'souvenir',
    build: () => ({ root: buildBoneSouvenirMesh(false) }),
  },
  {
    id: 'prop_beach_ball',
    label: 'Prop: Beach Ball',
    category: 'prop',
    build: () => {
      const ball = buildInteractiveBeachBall([0, 0.32, 0]);
      return { root: ball.group, update: (dt) => ball.update(dt) };
    },
  },
  {
    id: 'prop_cove_sandcastle',
    label: 'Prop: Cove Sandcastle',
    category: 'prop',
    build: () => {
      const castle = buildCoveSandcastle([0, 0, 0]);
      castle.setLevel(2);
      return { root: castle.group, update: (dt, t) => castle.update(dt, t) };
    },
  },
  {
    id: 'prop_majestic_castle',
    label: 'Prop: Majestic Sandcastle',
    category: 'prop',
    defaultScale: 0.45,
    build: () => {
      const castle = buildMajesticSandcastle([0, 0, 0]);
      castle.group.scale.setScalar(0.45);
      return { root: castle.group };
    },
  },
  {
    id: 'prop_starfish_shell',
    label: 'Prop: Starfish & Spiral Shell',
    category: 'prop',
    build: () => {
      const group = new THREE.Group();
      const star = buildStarfishMesh('#f97316', 1.6);
      star.position.set(-0.28, 0.04, 0);
      const shell = buildSpiralShellMesh('#fde68a', 1.6);
      shell.position.set(0.28, 0.08, 0);
      group.add(star, shell);
      return { root: group };
    },
  },
];
