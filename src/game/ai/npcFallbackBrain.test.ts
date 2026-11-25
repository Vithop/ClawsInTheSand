import { describe, expect, it } from 'vitest';
import { createInitialWorldProgress } from '../worldProgress';
import { generateFallbackNpcReply } from './npcFallbackBrain';
import { buildNpcSystemPrompt } from './npcPersonas';

describe('NPC AI personas & fallback brain', () => {
  it('injects live world state into compact persona prompts', () => {
    const progress = createInitialWorldProgress();
    const prompt = buildNpcSystemPrompt('pinchy', progress, 'sunny');
    expect(prompt).toContain('Castle Realm');
    expect(prompt).toContain('Runes collected=0/5');
    expect(prompt.length).toBeLessThan(900);
  });

  it('switches to royal coronation banter when isKingOfTheBeach is true', () => {
    const progress = { ...createInitialWorldProgress(), isKingOfTheBeach: true };
    const reply = generateFallbackNpcReply('squawk', 'hello', progress, 'starlight');
    expect(reply).toContain('King Whiskers');
  });
});
