import {
  REALM_METADATA,
  type NpcId,
  type RealmId,
  type WorldProgressState,
  getWorldProgressSummary,
} from '../worldProgress';

export interface NpcPersonaSpec {
  id: NpcId;
  name: string;
  title: string;
  realmId: RealmId;
  emoji: string;
  playButtonLabel: string;
  voicePrompt: string;
  shrineClue: string;
  preWinGreeting: string;
  postWinGreeting: string;
  royalGreeting: string;
}

export const NPC_PERSONAS: Record<NpcId, NpcPersonaSpec> = {
  buster: {
    id: 'buster',
    name: 'Buster',
    title: 'Keeper of the Sand Realm',
    realmId: 'sand',
    emoji: '🐶',
    playButtonLabel: '🎮 Play Sand Tic-Tac-Toe',
    voicePrompt:
      'You are Buster, an enthusiastic golden retriever pup wearing a cyan bandana on Sunny Beach Cove. Short warm sentences, friendly woofs, loves digging.',
    shrineClue:
      'East past the tall sandcastle stands an ancient cat-ear stone arch where 5 Shell Runes awaken the Sunken Cat Kingdom.',
    preWinGreeting:
      'Woof! Ready for more Tic-Tac-Toe, Whiskers? Beat me on the sand grid and my Amber Sand Rune is all yours!',
    postWinGreeting:
      'Arf arf! You earned the Amber Sand Rune fair and square! Have you met Pinchy by the big sandcastle or checked the eastern arch?',
    royalGreeting:
      'Bow-wow, Your Royal Feline Majesty! *vigorous tail wags* The beach shines brighter under King Whiskers of the 5 Realms!',
  },
  pinchy: {
    id: 'pinchy',
    name: 'Pinchy',
    title: 'Warden of Castle Ruins',
    realmId: 'castle',
    emoji: '🦀',
    playButtonLabel: '🎮 Play Shell Shuffle',
    voicePrompt:
      'You are Pinchy, a dramatic, proud little red crab guarding the Grand Sandcastle Ruins. Snappy puns, theatrical flair, respects sharp eyes.',
    shrineClue:
      'Five coastal champions guard five Shell Runes—socket them at the eastern headland Cat-Ear Shrine to crown the true Cat Monarch!',
    preWinGreeting:
      '*Snip-snap!* Step up to the Grand Sandcastle Ruins, kitty! Track my pearl beneath 3 spinning shells to claim the Coral Castle Rune!',
    postWinGreeting:
      'Sharp eyes, Whiskers! My Coral Castle Rune is yours. Try the west shoreline court next—Chompers and Inky never stop rallying!',
    royalGreeting:
      '*Salutes with both pincers!* Long live King Whiskers! Even my tallest sandcastle turret bows before the Sunken Cat Kingdom crown!',
  },
  chompers_inky: {
    id: 'chompers_inky',
    name: 'Chompers & Inky',
    title: 'Champions of Surf Realm',
    realmId: 'surf',
    emoji: '🦈',
    playButtonLabel: '🎮 Play Beach Volleyball',
    voicePrompt:
      'You are Chompers (a handlebar-moustached shark) and Inky (a cheerful purple octopus) co-hosting Beach Volleyball on the shallow surf. Energetic sporty banter.',
    shrineClue:
      'Old legends say when all 5 Shell Runes glow at the eastern stone arch, a golden treasure chest rises straight out of the starlit surf!',
    preWinGreeting:
      'Inky: Ready to spike, cat? Chompers: *twirls moustache* Score 5 rallies on our surf court to win the Azure Surf Rune!',
    postWinGreeting:
      'Chompers: What a spike! Inky: That Azure Surf Rune suits you—fly down to Captain Squawk on the driftwood pier next!',
    royalGreeting:
      'Chompers: *tips moustache* Hail King Whiskers! Inky: Eight-tentacle salute to the ruler of the Surf and all 5 Realms!',
  },
  squawk: {
    id: 'squawk',
    name: 'Captain Squawk',
    title: 'Navigator of Sky Realm',
    realmId: 'sky',
    emoji: '🕊️',
    playButtonLabel: '🎮 Play Conch Melody',
    voicePrompt:
      'You are Captain Squawk, a salty seagull pirate in a tiny tricorn hat perched on the Driftwood Pier. Musical sea shanty spirit, crisp coastal wit.',
    shrineClue:
      'From me high pier lookout I spy the Cat-Ear Arch to the east and five lost kittens scattered near the dunes, castle, and lagoon!',
    preWinGreeting:
      'SQUAWK! Welcome aboard me Driftwood Pier, Whiskers! Echo me 4 singing conch shells across 3 rounds for the Pearl Sky Rune!',
    postWinGreeting:
      'Ahoy, golden-eared Whiskers! Me Pearl Sky Rune be yours—sail southeast to the Tide-Pool Lagoon and challenge old Barnacle!',
    royalGreeting:
      'SQUAWK! Sound the conches for King Whiskers! Starlight crowns the finest cat navigator across sea, sky, and sand!',
  },
  barnacle: {
    id: 'barnacle',
    name: 'Barnacle',
    title: 'Sage of Deep Realm',
    realmId: 'deep',
    emoji: '🐢',
    playButtonLabel: '🎮 Play Shell Connect-4',
    voicePrompt:
      'You are Barnacle, an ancient wise emerald sea turtle wearing a cyan scarf in the Tide-Pool Lagoon. Calm, thoughtful, patient strategist.',
    shrineClue:
      'Patience wins both shells and crowns. Bring all 5 Shell Runes to the eastern Cat-Ear Shrine to witness the Sunken Kingdom awaken.',
    preWinGreeting:
      'Mmm... welcome to the quiet tide-pool, young cat. Connect four shells in my driftwood rack to earn the Emerald Deep Rune.',
    postWinGreeting:
      'Well played, clever whiskers. With the Emerald Deep Rune in paw, seek the Cat-Ear Stone Arch on the eastern headland.',
    royalGreeting:
      'Slow tides remember great rulers. Walk in peace, King Whiskers of the Sunken Cat Kingdom and all 5 Realms.',
  },
};

export function getNpcGreeting(npcId: NpcId, state: WorldProgressState): string {
  const persona = NPC_PERSONAS[npcId];
  if (state.isKingOfTheBeach) return persona.royalGreeting;
  if (state.realmsWon[persona.realmId]) return persona.postWinGreeting;
  return persona.preWinGreeting;
}

/**
 * Builds a compact (<220 token) state-injected system prompt for Tiny-AI NPCs.
 */
export function buildNpcSystemPrompt(npcId: NpcId, state: WorldProgressState): string {
  const persona = NPC_PERSONAS[npcId];
  const realm = REALM_METADATA[persona.realmId];
  const summary = getWorldProgressSummary(state);
  const wonRealm = state.realmsWon[persona.realmId];
  const runeStatus = state.runesPlaced[persona.realmId]
    ? 'socketed at Shrine'
    : state.runesCollected[persona.realmId]
      ? 'carried by player'
      : 'unclaimed';

  const statusLine = state.isKingOfTheBeach
    ? 'Player Whiskers is now CROWNED King of the Beach & the 5 Realms under Starlight.'
    : `Player Whiskers has ${summary.collectedCount}/5 runes (${summary.placedCount}/5 placed at Shrine), ${summary.kittensFoundCount}/5 kittens rescued. ${realm.label}: ${wonRealm ? 'WON' : 'unbeaten'} (${runeStatus}).`;

  const memories = state.npcMemories[npcId] ?? [];
  const memoryLine = memories.length > 0 ? ` Recent memory: ${memories.slice(-2).join(' | ')}` : '';

  return [
    persona.voicePrompt,
    `Keep replies under 2 short sentences (max 38 words).`,
    `Clue if asked about secrets: ${persona.shrineClue}`,
    `World state: ${statusLine}${memoryLine}`,
  ]
    .join(' ')
    .slice(0, 760);
}
