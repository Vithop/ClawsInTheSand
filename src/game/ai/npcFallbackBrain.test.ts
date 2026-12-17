import { describe, expect, it } from 'vitest';
import { createDefaultWorldProgress } from '../worldProgress';
import { buildNpcSystemPrompt, getNpcFallbackReply } from './npcFallbackBrain';
import { NPC_PERSONAS } from './npcPersonas';

describe('npcFallbackBrain', () => {
  it('routes all 8 tiers deterministically without network', () => {
    const baseProgress = createDefaultWorldProgress();
    const ctx = {
      timeOfDay: 'sunny' as const,
      progress: baseProgress,
      bondRank: 1,
      activeBottleQuestTitle: null,
    };

    // Greeting
    expect(getNpcFallbackReply('pinchy', '', ctx)).toContain('Pinchy');
    // Strategy tip
    expect(getNpcFallbackReply('barnacle', 'Any strategy tips?', ctx)).toContain('center column');
    // Kittens
    expect(getNpcFallbackReply('buster', 'Where are the kittens?', ctx)).toContain('0/5');
    // Shrine / Runes
    expect(getNpcFallbackReply('squawk', 'Tell me about the Shrine', ctx)).toContain('0/5 Runes');
    // Starlight volleyball night gate
    expect(
      getNpcFallbackReply('sammy_pip', 'Let us play volleyball!', {
        ...ctx,
        timeOfDay: 'starlight',
      }),
    ).toContain('sunny daytime');

    // Rune earned congrats
    expect(
      getNpcFallbackReply('pinchy', 'hello', {
        ...ctx,
        progress: { ...baseProgress, runesCollected: ['castle'] },
      }),
    ).toContain('already earned');

    // Royal status (Tier 1)
    expect(
      getNpcFallbackReply('buster', 'tips?', {
        ...ctx,
        progress: { ...baseProgress, isKingOfTheBeach: true },
      }),
    ).toContain('King Taboon');
  });

  it('builds compact system prompt injecting live state and memories', () => {
    const progress = createDefaultWorldProgress();
    progress.npcMemories.buster = ['Liked my fish gift'];
    const prompt = buildNpcSystemPrompt(NPC_PERSONAS.buster, {
      timeOfDay: 'sunset',
      progress,
      bondRank: 2,
      activeBottleQuestTitle: 'Dig 2 Mounds',
    });
    expect(prompt).toContain('sky=sunset');
    expect(prompt).toContain('Liked my fish gift');
    expect(prompt).toContain('Dig 2 Mounds');
  });
});
