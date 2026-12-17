import type { TimeOfDay } from '../../threeJSAssets/environment/atmospherePresets';
import { getNextQuestGuide, type NpcId, type WorldProgress } from '../worldProgress';
import { NPC_PERSONAS, type NpcPersona } from './npcPersonas';

export interface NpcDialogueContext {
  timeOfDay: TimeOfDay;
  progress: WorldProgress;
  bondRank: number;
  activeBottleQuestTitle: string | null;
}

/**
 * Compact (< 220 token) system prompt injecting live island state & saved NPC memories.
 */
export function buildNpcSystemPrompt(persona: NpcPersona, ctx: NpcDialogueContext): string {
  const hasBeatenMe = ctx.progress.runesCollected.includes(persona.realmId);
  const memories = (ctx.progress.npcMemories[persona.id] ?? []).slice(-2);
  const guide = getNextQuestGuide(ctx.progress);

  return [
    `You are ${persona.name} (${persona.title}) in "Claws in the Sand".`,
    `Personality: ${persona.voicePrompt}`,
    `Reply in 1-2 short cozy sentences as Taboon's beach friend.`,
    `State: sky=${ctx.timeOfDay}, beatenMe=${hasBeatenMe}, runes=${ctx.progress.runesCollected.length}/5, socketed=${ctx.progress.runesSocketed.length}/5, kittens=${ctx.progress.kittensFound.length}/5, king=${ctx.progress.isKingOfTheBeach}, bondRank=${ctx.bondRank}.`,
    ctx.activeBottleQuestTitle ? `ActiveBottleQuest: ${ctx.activeBottleQuestTitle}.` : '',
    `NextGoal: ${guide.label}.`,
    memories.length > 0 ? `RecentMemory: ${memories.join(' | ')}` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * Deterministic 8-tier fallback router ensuring instant, accurate, zero-latency replies
 * offline or while the local Tiny-AI Web Worker is warming up.
 */
export function getNpcFallbackReply(
  npcId: NpcId,
  userMessage: string,
  ctx: NpcDialogueContext,
): string {
  const persona = NPC_PERSONAS[npcId];
  const msg = userMessage.toLowerCase().trim();
  const hasBeatenMe = ctx.progress.runesCollected.includes(persona.realmId);
  const guide = getNextQuestGuide(ctx.progress);

  // Tier 1: Royal status
  if (ctx.progress.isKingOfTheBeach) {
    return `All hail King Taboon! ${persona.name} bows to the Ruler of the 5 Realms—enjoy the starlit beach whenever you wish!`;
  }

  // Tier 2: Strategy tips
  if (/\b(tip|tips|hint|strategy|win|beat|how to|trick)\b/.test(msg)) {
    return persona.strategyTip;
  }

  // Tier 3: Kittens
  if (/\b(kitten|kittens|cat|rescue|lost|missing|baby)\b/.test(msg)) {
    const found = ctx.progress.kittensFound.length;
    return found >= 5
      ? 'All 5 escaped kittens are lounging safely with you now! Listen to them purr!'
      : `You've rescued ${found}/5 kittens so far. Follow [Q] Cat-Sense scent rings near the dunes, castle, pier, surf, and tide pools!`;
  }

  // Tier 4: Shrine / Runes / Quest guide
  if (/\b(shrine|rune|runes|crown|quest|next|where|map)\b/.test(msg)) {
    return `You hold ${ctx.progress.runesCollected.length}/5 Runes (${ctx.progress.runesSocketed.length}/5 socketed at the SE Beach Shrine). Next up: ${guide.label}!`;
  }

  // Tier 6 (prioritized for Sammy & Pip at Starlight): Night Volleyball gate
  if (
    npcId === 'sammy_pip' &&
    ctx.timeOfDay === 'starlight' &&
    /\b(volleyball|play|game|match|day|sun|night|starlight)\b/.test(msg)
  ) {
    return 'Volleyball is a sunny daytime sport! Switch the sky to Sunny or Sunset and we’ll rally for the Azure Surf Rune!';
  }

  // Tier 5: Play / Help
  if (/\b(play|game|challenge|match|start|help)\b/.test(msg)) {
    return `Ready for ${persona.minigameTitle}? Click "Play ${persona.minigameTitle}" below whenever you want to begin!`;
  }

  // Tier 7: Rune-earned congrats
  if (hasBeatenMe) {
    return `You already earned my Realm Rune, Taboon! Want a cozy rematch at ${persona.minigameTitle}, or are you off to socket the Shrine?`;
  }

  // Tier 8: Greeting (+ memory reference if available)
  const mem = ctx.progress.npcMemories[npcId] ?? [];
  if (mem.length > 0 && msg.length === 0) {
    return `Good to see you again, Taboon! Still thinking about "${mem[mem.length - 1]}"—ready for ${persona.minigameTitle}?`;
  }
  return `Ahoy, Taboon! I'm ${persona.name}, ${persona.title}. Ask me for tips or challenge me to ${persona.minigameTitle}!`;
}
