import { describe, expect, it } from 'vitest';
import { collectRune, createInitialWorldProgress, recordNpcMemory } from '../worldProgress';
import { generateFallbackNpcReply } from './npcFallbackBrain';
import { buildNpcSystemPrompt } from './npcPersonas';

describe('NPC AI personas & fallback brain', () => {
  it('injects live world state and memories into compact persona prompts', () => {
    const progress = recordNpcMemory(createInitialWorldProgress(), 'pinchy', 'Found the pearl');
    const prompt = buildNpcSystemPrompt('pinchy', progress, 'sunny');
    expect(prompt).toContain('Castle Realm');
    expect(prompt).toContain('Runes collected=0/5');
    expect(prompt).toContain('Found the pearl');
    expect(prompt.length).toBeLessThan(900);
  });

  it('switches to royal coronation banter when isKingOfTheBeach is true', () => {
    const progress = { ...createInitialWorldProgress(), isKingOfTheBeach: true };
    const reply = generateFallbackNpcReply('squawk', 'hello', progress, 'starlight');
    expect(reply).toContain('King Whiskers');
  });

  it('handles kitten, shrine, play, starlight, post-rune, and default intents', () => {
    const base = createInitialWorldProgress();
    expect(generateFallbackNpcReply('buster', 'where are the kittens?', base, 'sunny')).toContain(
      '5 escaped kittens'
    );
    expect(generateFallbackNpcReply('pinchy', 'tell me about the shrine', base, 'sunny')).toContain(
      '0/5 Shell Runes'
    );
    expect(generateFallbackNpcReply('pinchy', 'can we play a game?', base, 'sunny')).toContain(
      '3D Shell Shuffle'
    );
    expect(generateFallbackNpcReply('chompers', 'hey there', base, 'starlight')).toContain(
      'No night volleyball'
    );
    expect(generateFallbackNpcReply('barnacle', 'hey there', base, 'starlight')).toContain(
      'bioluminescent tide'
    );
    expect(generateFallbackNpcReply('barnacle', 'nice shells', base, 'sunny')).toContain(
      'Emerald Deep Rune'
    );

    const withCastle = collectRune(base, 'castle');
    expect(generateFallbackNpcReply('pinchy', 'let us play again', withCastle, 'sunny')).toContain(
      'already claimed'
    );
    expect(generateFallbackNpcReply('pinchy', 'hello', withCastle, 'sunny')).toContain(
      '4 more runes left'
    );
    expect(generateFallbackNpcReply('pinchy', 'hello', withCastle, 'starlight')).toContain(
      'Thank you for a great'
    );
  });

  it('provides tailored mini-game strategy tips and dynamic quest guidance', () => {
    const base = collectRune(createInitialWorldProgress(), 'sand');
    expect(generateFallbackNpcReply('squawk', 'give me a strategy tip', base, 'sunny')).toContain(
      'Replay [R]'
    );
    expect(generateFallbackNpcReply('chompers', 'any trick to win?', base, 'sunny')).toContain(
      'Power Spike'
    );
    expect(generateFallbackNpcReply('pinchy', 'where should I go next?', base, 'sunny')).toContain(
      'Pinchy'
    );
  });
});
