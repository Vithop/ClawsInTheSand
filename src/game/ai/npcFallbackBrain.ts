import { type TimeOfDay } from '../../threeJSAssets/environment/beachEnvironment';
import {
  ALL_KITTENS,
  ALL_REALMS,
  REALM_METADATA,
  type NpcId,
  type WorldProgressState,
} from '../worldProgress';
import { NPC_PROFILES } from './npcPersonas';

/**
 * Instant reactive memory & intent fallback engine for all 5 NPCs.
 * Guarantees zero-latency, spoiler-paced dialogue even when WebGPU/LLM is warming up or offline.
 */
export function generateFallbackNpcReply(
  npcId: NpcId,
  userMessage: string,
  progress: WorldProgressState,
  timeOfDay: TimeOfDay
): string {
  const msg = userMessage.toLowerCase();
  const profile = NPC_PROFILES[npcId];
  const realm = REALM_METADATA[profile.realmId];
  const hasRune = progress.runesCollected.includes(profile.realmId);

  if (progress.isKingOfTheBeach) {
    const royalLines: Record<NpcId, string> = {
      buster:
        'All hail King Whiskers! The Sunken Pirate Hoard sparkles in the Starlight—want a royal rematch anytime?',
      pinchy:
        'Long live the King of the Beach and the 5 Realms! My sandcastle bows to your golden crown, Your Majesty!',
      chompers:
        'Whoa, King Whiskers! That bioluminescent surf is gnarly—best waves in all 5 Realms!',
      squawk: 'Squawk! Aye, King Whiskers! The Sunken Cat Kingdom sails again beneath the stars!',
      barnacle:
        'Hoo-hum, the ancient prophecy is fulfilled. Wear the Royal Cat Crown with wisdom, Your Majesty.',
    };
    return royalLines[npcId];
  }

  if (msg.includes('kitten') || msg.includes('scout') || msg.includes('cat')) {
    return `I spotted ${ALL_KITTENS.length - progress.kittensFound.length} escaped kittens still hiding near dunes, palm roots, and the pier—pet them and they hop straight to the North-East Beach Shrine!`;
  }

  if (
    msg.includes('shrine') ||
    msg.includes('rune') ||
    msg.includes('pirate') ||
    msg.includes('king')
  ) {
    return `You have ${progress.runesCollected.length}/${ALL_REALMS.length} Shell Runes (${progress.runesSocketed.length} socketed). Bring all 5 to the North-East Beach Shrine to raise the Sunken Pirate Hoard!`;
  }

  if (msg.includes('play') || msg.includes('game') || msg.includes('win') || msg.includes('help')) {
    if (hasRune) {
      return `You already claimed my ${realm.runeName}! Hit "Play Mini-Game" anytime if you want a friendly rematch.`;
    }
    return `Beat me in ${realm.minigameTitle} and I will gladly hand over the ${realm.runeName}!`;
  }

  if (timeOfDay === 'starlight') {
    if (npcId === 'chompers') {
      return 'No night volleyball out here—too dark to spot the ball safely! Flip to Sunny or Sunset ([T]) and wade right into the water with us!';
    }
    return `The bioluminescent tide glows tonight! ${hasRune ? `Thank you for a great ${realm.minigameTitle} match.` : `Care to try ${realm.minigameTitle} under the stars?`}`;
  }

  if (hasRune) {
    return `${profile.name} tips their hat—you already earned the ${realm.runeName}! Only ${ALL_REALMS.length - progress.runesCollected.length} more runes left for the Shrine.`;
  }

  return `${profile.greeting} Win ${realm.minigameTitle} to claim the ${realm.runeName}!`;
}
