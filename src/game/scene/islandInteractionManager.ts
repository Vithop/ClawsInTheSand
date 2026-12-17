import * as THREE from 'three';
import {
  LOST_KEEPSAKES,
  PHOTO_QUESTS,
  validatePhotoQuestShot,
  type KeepsakeDefinition,
} from '../rpg/rpgActivities';
import {
  ALL_KITTEN_IDS,
  BEACH_SHRINE_ANCHOR,
  BEACH_SHRINE_INTERACT_RADIUS,
  KITTEN_DEFINITIONS,
  REALM_DEFINITIONS,
  type KittenId,
  type NpcId,
} from '../worldProgress';
import type { TimeOfDay } from '../../threeJSAssets/environment/atmospherePresets';
import { SHORELINE_BOTTLE_SITES } from '../../threeJSAssets/environment/rpgStationsPools';
import type { CarryablePropItem } from './fpPropInteractionController';

export type IslandInteractable =
  | { kind: 'gift_buster'; label: string }
  | { kind: 'npc'; npcId: NpcId; label: string }
  | { kind: 'kitten'; kittenId: KittenId; label: string }
  | { kind: 'shrine'; label: string }
  | { kind: 'camp_nap'; label: string }
  | { kind: 'camp_lantern'; label: string }
  | { kind: 'trophy_rack'; label: string }
  | { kind: 'skill_totem'; label: string }
  | { kind: 'tide_pool_fish'; label: string }
  | { kind: 'keepsake'; keepsakeId: KeepsakeDefinition['id']; label: string }
  | { kind: 'bottle'; bottleId: string; label: string }
  | { kind: 'crab_race'; label: string }
  | { kind: 'constellation'; constellationId: string; label: string }
  | { kind: 'pickup_prop'; prop: CarryablePropItem; label: string };

export interface ConstellationDef {
  id: string;
  name: string;
  azDeg: number;
  elDeg: number;
  dir: THREE.Vector3;
}

function sphericalDir(azDeg: number, elDeg: number): THREE.Vector3 {
  const az = THREE.MathUtils.degToRad(azDeg);
  const el = THREE.MathUtils.degToRad(elDeg);
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
}

export const STARLIGHT_CONSTELLATIONS: readonly ConstellationDef[] = [
  {
    id: 'const_great_tabby',
    name: 'The Great Tabby',
    azDeg: 0,
    elDeg: 38,
    dir: sphericalDir(0, 38),
  },
  {
    id: 'const_golden_pup',
    name: 'The Golden Pup',
    azDeg: -42,
    elDeg: 34,
    dir: sphericalDir(-42, 34),
  },
  {
    id: 'const_volleying_shark',
    name: 'The Volleying Shark',
    azDeg: 46,
    elDeg: 36,
    dir: sphericalDir(46, 36),
  },
];

const NPC_INTERACT_ANCHORS: readonly {
  npcId: NpcId;
  label: string;
  pos: [number, number];
  radius: number;
}[] = [
  { npcId: 'pinchy', label: 'Talk to Pinchy 🦀 (Shell Shuffle)', pos: [5.08, 2.75], radius: 2.3 },
  {
    npcId: 'sammy_pip',
    label: 'Talk to Sammy & Pip 🦭 (Volleyball)',
    pos: [-11.5, 0.95],
    radius: 2.6,
  },
  {
    npcId: 'squawk',
    label: 'Talk to Captain Squawk 🕊️ (Conch Melody)',
    pos: [-13.4, 5.35],
    radius: 2.4,
  },
  { npcId: 'barnacle', label: 'Talk to Barnacle 🐢 (Connect-4)', pos: [15.75, 4.25], radius: 2.5 },
];

export function evaluateIslandPhotoQuests(
  camera: THREE.Camera,
  dogPos: THREE.Vector3,
  timeOfDay: TimeOfDay,
): string[] {
  const anchors: Record<string, THREE.Vector3> = {
    photo_sunset_shark: new THREE.Vector3(-3.8, 0.4, -4.9),
    photo_buster_hop: dogPos.clone().add(new THREE.Vector3(0, 0.45, 0)),
    photo_grand_sandcastle: new THREE.Vector3(12.2, 1.5, 3.6),
    photo_starlight_shrine: new THREE.Vector3(BEACH_SHRINE_ANCHOR[0], 1.5, BEACH_SHRINE_ANCHOR[2]),
  };
  const tmp = new THREE.Vector3();
  const matched: string[] = [];
  for (const q of PHOTO_QUESTS) {
    const worldAnchor = anchors[q.id];
    if (!worldAnchor) continue;
    const dist = camera.position.distanceTo(worldAnchor);
    tmp.copy(worldAnchor).project(camera);
    if (
      validatePhotoQuestShot({
        ndcX: tmp.x,
        ndcY: tmp.y,
        ndcZ: tmp.z,
        distanceMeters: dist,
        predicateMet: !q.requiredSky || q.requiredSky === timeOfDay,
      })
    ) {
      matched.push(q.id);
    }
  }
  return matched;
}

export const IDLE_FP_TELEMETRY = {
  posture: 'standing' as const,
  pounceChargePct: 0,
  isMoving: false,
  sketchMode: false,
  catSenseActive: false,
  carryingLabel: null,
  compassActive: false,
  crabRaceActive: false,
  crabRaceTimeSec: 0,
};

export interface InteractionScanContext {
  playerPos: THREE.Vector3;
  cameraForward: THREE.Vector3;
  busterPos: THREE.Vector3;
  timeOfDay: TimeOfDay;
  foundKittens: readonly KittenId[];
  foundKeepsakes: readonly string[];
  constellationsFound: readonly string[];
  unsocketedRunesCount: number;
  isCarryingProp: boolean;
  nearestCarryable: CarryablePropItem | null;
  lowTideOpen: boolean;
  crabRaceActive: boolean;
}

/**
 * Proximity [E] Interactable Scanner covering NPCs, Escaped Kittens, Beach Shrine,
 * Cozy RPG World Stations, Carryable Props, Tide Pool, and Starlight Constellations (#57).
 */
export class IslandInteractionManager {
  scan(ctx: InteractionScanContext): IslandInteractable | null {
    const px = ctx.playerPos.x;
    const pz = ctx.playerPos.z;

    // 1. Gift to Buster if carrying a prop
    const distBuster = Math.hypot(px - ctx.busterPos.x, pz - ctx.busterPos.z);
    if (distBuster <= 2.15 && ctx.isCarryingProp) {
      return { kind: 'gift_buster', label: 'Gift to Buster 🐶' };
    }

    // 2. Unrescued Escaped Kittens (1.65m radius)
    for (const id of ALL_KITTEN_IDS) {
      if (ctx.foundKittens.includes(id)) continue;
      const def = KITTEN_DEFINITIONS[id];
      const d = Math.hypot(px - def.position[0], pz - def.position[2]);
      if (d <= def.interactRadius) {
        return { kind: 'kitten', kittenId: id, label: `Rescue ${def.label} 🐱` };
      }
    }

    // 3. Cat-Ear Beach Shrine (2.2m radius)
    if (
      Math.hypot(px - BEACH_SHRINE_ANCHOR[0], pz - BEACH_SHRINE_ANCHOR[2]) <=
      BEACH_SHRINE_INTERACT_RADIUS
    ) {
      const label =
        ctx.unsocketedRunesCount > 0
          ? `Socket ${ctx.unsocketedRunesCount} Shell Rune${ctx.unsocketedRunesCount > 1 ? 's' : ''} ✨`
          : 'Inspect Cat-Ear Beach Shrine 🏛️';
      return { kind: 'shrine', label };
    }

    // 4. Lost-and-Found Keepsakes (#59)
    for (const ks of LOST_KEEPSAKES) {
      if (ctx.foundKeepsakes.includes(ks.id)) continue;
      if (Math.hypot(px - ks.position[0], pz - ks.position[2]) <= 1.5) {
        return { kind: 'keepsake', keepsakeId: ks.id, label: `Collect ${ks.name} ✨` };
      }
    }

    // 5. Shoreline Message Bottles (#51)
    for (const b of SHORELINE_BOTTLE_SITES) {
      if (Math.hypot(px - b.position[0], pz - b.position[2]) <= 1.6) {
        return { kind: 'bottle', bottleId: b.id, label: 'Read Message in a Bottle 🍾' };
      }
    }

    // 6. Other 4 Realm Guardians
    for (const npc of NPC_INTERACT_ANCHORS) {
      if (Math.hypot(px - npc.pos[0], pz - npc.pos[1]) <= npc.radius) {
        return { kind: 'npc', npcId: npc.npcId, label: npc.label };
      }
    }

    // 6b. Talk to Buster when not near a station/guardian
    if (distBuster <= 2.15) {
      return { kind: 'npc', npcId: 'buster', label: 'Talk to Buster 🐶 (Sand Board)' };
    }

    // 7. Cozy RPG Stations: Camp Nap (#68), Camp Lanterns (#69), Trophy Rack (#62), Skill Totem (#39)
    if (Math.hypot(px - -3.25, pz - 11.75) <= 1.75) {
      return { kind: 'camp_nap', label: 'Nap on Beach Towel (Advance Sky) 💤' };
    }
    if (Math.hypot(px - -3.2, pz - 12.8) <= 1.6) {
      return { kind: 'camp_lantern', label: 'Toggle Camp Lanterns 🏮' };
    }
    if (Math.hypot(px - 9.2, pz - 4.8) <= 1.95) {
      return { kind: 'trophy_rack', label: 'Inspect Driftwood Trophy Rack 🏆' };
    }
    if (Math.hypot(px - 11.8, pz - 11.2) <= 1.9) {
      return { kind: 'skill_totem', label: 'Swipe Driftwood Skill Totem 🐚' };
    }

    // 8. Tide-Pool Catch & Release (#55) at (16.5, -0.6)
    if (ctx.lowTideOpen && Math.hypot(px - 16.5, pz - -0.6) <= 2.35) {
      return { kind: 'tide_pool_fish', label: 'Catch & Release Reef Minnow 🐠' };
    }

    // 9. 10-Second Crab-Race Start (#60) at (2.5, -1.6)
    if (!ctx.crabRaceActive && Math.hypot(px - 2.5, pz - -1.6) <= 1.8) {
      return { kind: 'crab_race', label: 'Start 10s Beach Crab Race 🦀' };
    }

    // 10. Small Carryable Props (#7)
    if (ctx.nearestCarryable) {
      return {
        kind: 'pickup_prop',
        prop: ctx.nearestCarryable,
        label: `Pick Up ${ctx.nearestCarryable.label}`,
      };
    }

    // 11. Starlight Constellation Spotting (#57) when gazing up at night
    if (ctx.timeOfDay === 'starlight' && ctx.cameraForward.y > 0.34) {
      for (const c of STARLIGHT_CONSTELLATIONS) {
        if (ctx.constellationsFound.includes(c.id)) continue;
        if (ctx.cameraForward.dot(c.dir) >= 0.88) {
          return { kind: 'constellation', constellationId: c.id, label: `Spot ${c.name} ✨` };
        }
      }
    }

    // Subtle proximity check for Board Sand Realm return anchor
    const sandAnchor = REALM_DEFINITIONS.sand.anchor;
    if (Math.hypot(px - sandAnchor[0], pz - sandAnchor[2]) <= 1.1 && !ctx.isCarryingProp) {
      return { kind: 'npc', npcId: 'buster', label: 'Return to Sand Board 🐾' };
    }

    return null;
  }
}
