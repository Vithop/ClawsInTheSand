import { type TimeOfDay } from '../../threeJSAssets/environment/beachEnvironment';
import {
  ALL_KITTENS,
  ALL_REALMS,
  getIslandQuestGuide,
  REALM_METADATA,
  type NpcId,
  type WorldProgressState,
} from '../worldProgress';
import { NPC_PROFILES } from './npcPersonas';

const NPC_STRATEGY_TIPS: Record<NpcId, string> = {
  buster:
    'Sand Tic-Tac-Toe tip: grab the center sand square [5] early, or use Hint whenever my tail wags toward a fork!',
  pinchy:
    'Shell Shuffle tip: keep your whiskers locked on the hopping shell arc—don’t blink on round 3 when swaps speed up!',
  chompers:
    'Volleyball Pong tip: angle returns with the edge of Taboon’s paws, press [Space] for a Power Spike, and keep inside the white ropes!',
  squawk:
    'Conch Melody tip: count the 4 shell pitches like 1–2–3–4! Ye have 2 Hearts and one free Replay [R] each round if a wave distracts ye.',
  barnacle:
    'Connect-4 tip: claim middle column [4] early and watch my double-row traps along the bamboo diagonals.',
};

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
  const guide = getIslandQuestGuide(progress);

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

  if (msg.includes('tip') || msg.includes('strategy') || msg.includes('trick')) {
    return NPC_STRATEGY_TIPS[npcId];
  }

  if (msg.includes('kitten') || msg.includes('scout') || msg.includes('cat')) {
    const remaining = ALL_KITTENS.length - progress.kittensFound.length;
    return remaining > 0
      ? `I spotted ${remaining} escaped kittens still hiding near the dunes, palm roots, tide pools, and pier—scoop them up and carry them piggyback!`
      : `All ${ALL_KITTENS.length} island kittens are safe and purring with you! Sammy & Pip love cheering alongside rescued kittens!`;
  }

  if (
    msg.includes('shrine') ||
    msg.includes('rune') ||
    msg.includes('pirate') ||
    msg.includes('king') ||
    msg.includes('quest') ||
    msg.includes('where') ||
    msg.includes('next')
  ) {
    const nextNudge = guide.nextRealm ? ` Next trial: ${guide.nextLabel}.` : '';
    return `You have ${progress.runesCollected.length}/${ALL_REALMS.length} Shell Runes (${progress.runesSocketed.length} socketed). Bring all 5 to the South-East Beach Shrine to raise the Sunken Pirate Hoard!${nextNudge}`;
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
    const extraHint = guide.nextRealm ? ` Try heading to ${guide.nextLabel}!` : '';
    return `${profile.name} tips their hat—you already earned the ${realm.runeName}! Only ${ALL_REALMS.length - progress.runesCollected.length} more runes left for the Shrine.${extraHint}`;
  }

  return `${profile.greeting} Win ${realm.minigameTitle} to claim the ${realm.runeName}!`;
}
