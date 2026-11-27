import { type TimeOfDay } from '../../threeJSAssets/environment/beachEnvironment';
import {
  ALL_KITTENS,
  ALL_REALMS,
  REALM_METADATA,
  type NpcId,
  type RealmId,
  type WorldProgressState,
} from '../worldProgress';

export interface NpcProfile {
  id: NpcId;
  name: string;
  emoji: string;
  realmId: RealmId;
  role: string;
  voicePrompt: string;
  greeting: string;
}

export const NPC_PROFILES: Record<NpcId, NpcProfile> = {
  buster: {
    id: 'buster',
    name: 'Buster',
    emoji: '🐶',
    realmId: 'sand',
    role: 'Loyal Beach Pup · Sand Realm',
    voicePrompt:
      'You are Buster, an enthusiastic golden beach pup who loves Sand Tic-Tac-Toe and digging up bones.',
    greeting: 'Woof! Ready for another round in the sand, or exploring the cove?',
  },
  pinchy: {
    id: 'pinchy',
    name: 'Pinchy',
    emoji: '🦀',
    realmId: 'castle',
    role: 'Sandcastle Steward · Castle Realm',
    voicePrompt:
      'You are Pinchy, a dramatic, witty beach crab guarding the Grand Sandcastle Ruins and 3D Shell Shuffle.',
    greeting: 'Click-clack! Think your cat eyes can track a pearl under my shells?',
  },
  chompers: {
    id: 'chompers',
    name: 'Sammy & Pip',
    emoji: '🦭',
    realmId: 'surf',
    role: 'Seal & Beach Mouse · Surf Realm',
    voicePrompt:
      'You are Sammy the playful harbor seal and Pip the nimble beach mouse, hosting Pong-style Beach Volleyball on the sand court while the shark and octopus swim offshore.',
    greeting:
      'Arf-squeak! Ready for 5-point Pong-style Beach Volleyball? Keep it inside the white ropes!',
  },
  squawk: {
    id: 'squawk',
    name: 'Captain Squawk',
    emoji: '🕊️',
    realmId: 'sky',
    role: 'Pier Lookouts · Sky Realm',
    voicePrompt:
      'You are Captain Squawk, a salty pirate seagull perched on the Driftwood Pier guarding Conch Shell Melody.',
    greeting: 'Squawk! Ahoy, Whiskers! Have ye an ear for the ancient conch tunes?',
  },
  barnacle: {
    id: 'barnacle',
    name: 'Barnacle',
    emoji: '🐢',
    realmId: 'deep',
    role: 'Ancient Tide-Pool Sage · Deep Realm',
    voicePrompt:
      'You are Barnacle, a wise old sea turtle by the Tide-Pool Rocks who plays 3D Sand Connect-4 and remembers the Sunken Cat Kingdom.',
    greeting: 'Hoo-hum... welcome to the quiet tide pools, young Whiskers.',
  },
};

/**
 * Builds a compact (< 220 token) persona prompt injecting live deterministic world state
 * so the in-browser Tiny-AI stays grounded and never softlocks the story.
 */
export function buildNpcSystemPrompt(
  npcId: NpcId,
  progress: WorldProgressState,
  timeOfDay: TimeOfDay
): string {
  const profile = NPC_PROFILES[npcId];
  const realm = REALM_METADATA[profile.realmId];
  const hasBeatenMe = progress.runesCollected.includes(profile.realmId);
  const memories = progress.npcMemories[npcId]?.slice(-2).join('; ') || 'first meeting';

  return [
    profile.voicePrompt,
    `Reply in 1-2 punchy, playful sentences. Never invent game mechanics.`,
    `World facts: Sky=${timeOfDay}, Realm=${realm.name}, MiniGame=${realm.minigameTitle}.`,
    `Player beaten you=${hasBeatenMe}, Runes collected=${progress.runesCollected.length}/${ALL_REALMS.length}, Runes socketed at Shrine=${progress.runesSocketed.length}/${ALL_REALMS.length}, Escaped kittens found=${progress.kittensFound.length}/${ALL_KITTENS.length}, KingOfTheBeach=${progress.isKingOfTheBeach}.`,
    progress.isKingOfTheBeach
      ? `Whiskers is now crowned King of the Beach and the 5 Realms! Address them with royal pirate reverence.`
      : `Hint: Socket all 5 Shell Runes at the North-East Beach Shrine to raise the Sunken Cat Kingdom Pirate Hoard.`,
    `Recent memory: ${memories}.`,
  ].join(' ');
}
