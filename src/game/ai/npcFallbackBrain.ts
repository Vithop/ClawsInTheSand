import {
  REALM_METADATA,
  type NpcId,
  type WorldProgressState,
  getWorldProgressSummary,
} from '../worldProgress';
import { NPC_PERSONAS } from './npcPersonas';

function pickMemoryEcho(state: WorldProgressState, npcId: NpcId): string | null {
  const mem = state.npcMemories[npcId] ?? [];
  if (mem.length === 0) return null;
  return mem[mem.length - 1];
}

/**
 * Instant deterministic & memory-aware dialogue fallback brain so chat works
 * immediately on first click, on non-WebGPU browsers, or during model download.
 */
export function generateFallbackNpcReply(
  npcId: NpcId,
  userMessage: string,
  state: WorldProgressState
): string {
  const persona = NPC_PERSONAS[npcId];
  const realm = REALM_METADATA[persona.realmId];
  const summary = getWorldProgressSummary(state);
  const text = userMessage.toLowerCase().trim();
  const hasWonThisRealm = state.realmsWon[persona.realmId];
  const lastMemory = pickMemoryEcho(state, npcId);

  if (/\b(king|queen|crown|royal|coronation|majesty)\b/.test(text)) {
    if (state.isKingOfTheBeach) {
      return npcId === 'buster'
        ? '*spins in a happy circle* You really raised the Sunken Cat Kingdom chest, King Whiskers! Ready for a royal rematch anytime!'
        : `${persona.name} bows low: The golden crown from the sunken chest belongs to you, King Whiskers—ruler of all 5 Realms!`;
    }
    return `Place all 5 Shell Runes into the Cat-Ear Shrine east of the castle (${summary.placedCount}/5 placed) to awaken the royal Starlight Coronation!`;
  }

  if (/\b(shrine|arch|rune|secret|sunken|kingdom|chest|clue|where|hint)\b/.test(text)) {
    if (summary.carriedRunes.length > 0) {
      return `You're carrying ${summary.carriedRunes.length} glowing rune(s)! Walk east past the Sandcastle to the Cat-Ear Stone Arch and press [E] to socket them.`;
    }
    return persona.shrineClue;
  }

  if (/\b(kitten|kittens|cat|cats|lost|rescue|pet)\b/.test(text)) {
    if (summary.kittensFoundCount >= summary.totalKittens) {
      return `All 5 tiny kittens are already gathered safely around the eastern Cat-Ear Shrine purring for you!`;
    }
    return `There are 5 stray kittens hiding near the South Dune, Pier, Castle Wall, Lagoon, and Headland (${summary.kittensFoundCount}/5 found). Walk close and press [E] to pet them!`;
  }

  if (/\b(remember|memory|before|last|earlier|know me)\b/.test(text)) {
    if (lastMemory) {
      return `Of course I remember! Just recently: ${lastMemory}. And you've collected ${summary.collectedCount}/5 Shell Runes so far!`;
    }
    return `We're making fresh beach memories right now, Whiskers! Beat me in ${realm.minigameName} so I never forget it.`;
  }

  if (/\b(play|game|challenge|match|rules|how|win|ready)\b/.test(text)) {
    if (hasWonThisRealm) {
      return `You already conquered ${realm.minigameName} and claimed the ${realm.runeName}! Want another friendly round just for fun?`;
    }
    switch (npcId) {
      case 'buster':
        return 'Click or press 1-9 to carve three claw X marks in a row before I block you—win to earn my Amber Sand Rune!';
      case 'pinchy':
        return '*Clack-clack!* Keep your eyes on the shiny pearl across 3 faster shell-shuffle rounds, then press 1, 2, or 3 to guess!';
      case 'chompers_inky':
        return 'Move with A/D or mouse onto the glowing ring and press Space or click to swat! First to 5 points wins the Azure Surf Rune!';
      case 'squawk':
        return 'Listen closely to my 4 singing conches and repeat the notes in order (keys 1-4 or click) across 3 growing melodies!';
      case 'barnacle':
        return 'Drop your amber shells into columns 1-7 to connect 4 in a line before my emerald shells do. Patience wins the Deep Rune!';
    }
  }

  if (/\b(bye|goodbye|later|see ya|cya)\b/.test(text)) {
    return state.isKingOfTheBeach
      ? `Fair winds, King Whiskers! The whole cove celebrates your reign!`
      : `See you on the sand, Whiskers! Seek out the remaining ${5 - summary.collectedCount} Shell Runes when you're ready!`;
  }

  if (/\b(hi|hello|hey|sup|yo|meow|woof|ahoy)\b/.test(text)) {
    if (state.isKingOfTheBeach) {
      return `${persona.emoji} Greetings, King Whiskers! ${summary.kittensFoundCount}/5 kittens are cheering at the Shrine—what shall we do today?`;
    }
    return hasWonThisRealm
      ? `${persona.emoji} Hey champion! You've got ${summary.collectedCount}/5 Shell Runes. Ask about the Shrine or challenge ${realm.minigameName} anytime!`
      : `${persona.emoji} Hey Whiskers! Care to try ${realm.minigameName} for the ${realm.runeName}, or want a clue about the Sunken Cat Kingdom?`;
  }

  // Contextual playful default response reflecting state
  if (state.isKingOfTheBeach) {
    return `${persona.name}: "${userMessage.slice(0, 42)}"—spoken like true royalty! All 5 Realms and ${summary.kittensFoundCount}/5 kittens salute you, King Whiskers.`;
  }
  if (!hasWonThisRealm) {
    return `${persona.name}: Intriguing thought, Whiskers! Win ${realm.minigameName} right here for the ${realm.runeName} (${summary.collectedCount}/5 runes found so far).`;
  }
  return `${persona.name}: With the ${realm.runeName} already won (${summary.placedCount}/5 placed), carry your remaining runes to the eastern Cat-Ear Shrine!`;
}
