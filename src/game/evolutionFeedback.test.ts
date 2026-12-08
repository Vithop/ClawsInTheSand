import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { recordHumanFeedback, type StateDigest } from '../../scripts/evolution_feedback';

function setupTempEvolutionDir(): string {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'claws-evo-test-'));
  const evoDir = path.join(tmpRoot, 'evolution');
  fs.mkdirSync(evoDir, { recursive: true });
  fs.writeFileSync(path.join(evoDir, 'feedback.jsonl'), '', 'utf8');
  fs.writeFileSync(
    path.join(evoDir, 'state_digest.json'),
    JSON.stringify({
      version: 1,
      updatedAt: '2026-12-08T00:00:00.000Z',
      acceptedCount: 0,
      rejectedCount: 0,
      consecutiveRejections: 0,
      mergesSinceDeepPlaythrough: 0,
      lastDeepPlaythroughSha: null,
      pillars: {
        visual_craft: { weight: 0.3, banditScore: 0, humanPositive: 0, humanNegative: 0 },
        tactile_juice: { weight: 0.25, banditScore: 0, humanPositive: 0, humanNegative: 0 },
        diegetic_clarity: { weight: 0.25, banditScore: 0, humanPositive: 0, humanNegative: 0 },
        gameplay_depth: { weight: 0.2, banditScore: 0, humanPositive: 0, humanNegative: 0 },
      },
      recentOutcomes: [],
      activeAntiPatterns: [],
      recentHumanFeedback: [],
    }),
    'utf8'
  );
  fs.writeFileSync(
    path.join(evoDir, 'judge_anchors.json'),
    JSON.stringify({
      description: 'test',
      maxAnchorsPerSide: 3,
      promotedWins: [],
      rejectedMistakes: [],
    }),
    'utf8'
  );
  return tmpRoot;
}

describe('evolution_feedback RL store', () => {
  it('updates bandit score, anti-patterns, and judge anchors on -1 and +1 rewards', () => {
    const tmpRoot = setupTempEvolutionDir();
    try {
      recordHumanFeedback(tmpRoot, {
        reward: -1,
        pillar: 'visual_craft',
        reason: 'Neon button glow clashes with carved sand palette',
        antiPatternRule: 'Avoid neon HUD accents that clash with warm carved sand',
      });

      recordHumanFeedback(tmpRoot, {
        reward: 1,
        pillar: 'tactile_juice',
        reason: 'Warm sand puff timing feels crisp and cozy',
        hypothesisId: 'hyp_001',
      });

      const digest = JSON.parse(
        fs.readFileSync(path.join(tmpRoot, 'evolution', 'state_digest.json'), 'utf8')
      ) as StateDigest;
      expect(digest.pillars.visual_craft.banditScore).toBe(-0.35);
      expect(digest.pillars.visual_craft.humanNegative).toBe(1);
      expect(digest.activeAntiPatterns).toContain(
        'Avoid neon HUD accents that clash with warm carved sand'
      );
      expect(digest.pillars.tactile_juice.banditScore).toBe(0.35);
      expect(digest.pillars.tactile_juice.humanPositive).toBe(1);

      const anchors = JSON.parse(
        fs.readFileSync(path.join(tmpRoot, 'evolution', 'judge_anchors.json'), 'utf8')
      ) as { promotedWins: unknown[]; rejectedMistakes: unknown[] };
      expect(anchors.promotedWins).toHaveLength(1);
      expect(anchors.rejectedMistakes).toHaveLength(1);

      const lines = fs
        .readFileSync(path.join(tmpRoot, 'evolution', 'feedback.jsonl'), 'utf8')
        .trim()
        .split('\n');
      expect(lines).toHaveLength(2);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
