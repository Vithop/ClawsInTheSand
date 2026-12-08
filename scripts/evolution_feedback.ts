import * as fs from 'node:fs';
import * as path from 'node:path';

export type QualityPillar =
  'visual_craft' | 'tactile_juice' | 'diegetic_clarity' | 'gameplay_depth';

export type RewardSignal = -1 | 0 | 1;

export interface HumanFeedbackEntry {
  id: string;
  timestamp: string;
  reward: RewardSignal;
  pillar: QualityPillar;
  reason: string;
  hypothesisId?: string;
  dumpId?: string;
  antiPatternRule?: string;
}

interface PillarDigest {
  weight: number;
  banditScore: number;
  humanPositive: number;
  humanNegative: number;
}

export interface StateDigest {
  version: number;
  updatedAt: string;
  acceptedCount: number;
  rejectedCount: number;
  consecutiveRejections: number;
  mergesSinceDeepPlaythrough: number;
  lastDeepPlaythroughSha: string | null;
  pillars: Record<QualityPillar, PillarDigest>;
  recentOutcomes: Array<{
    hypothesisId: string;
    pillar: QualityPillar;
    accepted: boolean;
    summary: string;
  }>;
  activeAntiPatterns: string[];
  recentHumanFeedback: HumanFeedbackEntry[];
}

interface JudgeAnchor {
  feedbackId: string;
  timestamp: string;
  pillar: QualityPillar;
  hypothesisId?: string;
  dumpId?: string;
  reason: string;
}

interface JudgeAnchorsStore {
  description: string;
  maxAnchorsPerSide: number;
  promotedWins: JudgeAnchor[];
  rejectedMistakes: JudgeAnchor[];
}

const VALID_PILLARS: readonly QualityPillar[] = [
  'visual_craft',
  'tactile_juice',
  'diegetic_clarity',
  'gameplay_depth',
];

function isValidPillar(value: string): value is QualityPillar {
  return (VALID_PILLARS as readonly string[]).includes(value);
}

function readJsonFile<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
}

function writeJsonFile(filePath: string, data: unknown): void {
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/**
 * Records a human reinforcement signal (+1, 0, or -1) into evolution/feedback.jsonl,
 * updates rolling bandit weights and anti-pattern rules in evolution/state_digest.json,
 * and promotes strong +1 / -1 signals into evolution/judge_anchors.json.
 */
export function recordHumanFeedback(
  rootDir: string,
  input: Omit<HumanFeedbackEntry, 'id' | 'timestamp'>
): HumanFeedbackEntry {
  const evoDir = path.join(rootDir, 'evolution');
  const feedbackPath = path.join(evoDir, 'feedback.jsonl');
  const digestPath = path.join(evoDir, 'state_digest.json');
  const anchorsPath = path.join(evoDir, 'judge_anchors.json');

  const now = new Date().toISOString();
  const entry: HumanFeedbackEntry = {
    id: `fb_${Date.now()}`,
    timestamp: now,
    ...input,
  };

  fs.appendFileSync(feedbackPath, `${JSON.stringify(entry)}\n`, 'utf8');

  const digest = readJsonFile<StateDigest>(digestPath);
  const pillarState = digest.pillars[entry.pillar];
  const alpha = 0.35;
  pillarState.banditScore = round3((1 - alpha) * pillarState.banditScore + alpha * entry.reward);
  if (entry.reward === 1) pillarState.humanPositive += 1;
  if (entry.reward === -1) pillarState.humanNegative += 1;

  digest.updatedAt = now;
  digest.recentHumanFeedback = [...digest.recentHumanFeedback, entry].slice(-8);

  if (entry.reward === -1) {
    const rule = (entry.antiPatternRule || entry.reason).trim();
    if (rule && !digest.activeAntiPatterns.includes(rule)) {
      digest.activeAntiPatterns = [...digest.activeAntiPatterns, rule].slice(-10);
    }
  }
  writeJsonFile(digestPath, digest);

  if (entry.reward !== 0 && fs.existsSync(anchorsPath)) {
    const anchors = readJsonFile<JudgeAnchorsStore>(anchorsPath);
    const anchor: JudgeAnchor = {
      feedbackId: entry.id,
      timestamp: now,
      pillar: entry.pillar,
      hypothesisId: entry.hypothesisId,
      dumpId: entry.dumpId,
      reason: entry.reason,
    };
    const cap = anchors.maxAnchorsPerSide || 5;
    if (entry.reward === 1) {
      anchors.promotedWins = [...anchors.promotedWins, anchor].slice(-cap);
    } else {
      anchors.rejectedMistakes = [...anchors.rejectedMistakes, anchor].slice(-cap);
    }
    writeJsonFile(anchorsPath, anchors);
  }

  return entry;
}

function getArg(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : undefined;
}

function runCli(): void {
  const args = process.argv.slice(2);
  const rewardRaw = getArg(args, '--reward');
  const pillarRaw = getArg(args, '--pillar');
  const reason = getArg(args, '--reason')?.trim();
  const hypothesisId = getArg(args, '--hypothesis');
  const dumpId = getArg(args, '--dump');
  const antiPatternRule = getArg(args, '--guardrail');

  const rewardNum = rewardRaw ? Number(rewardRaw) : NaN;
  if (rewardNum !== -1 && rewardNum !== 0 && rewardNum !== 1) {
    throw new Error('Missing or invalid --reward (must be -1, 0, or 1).');
  }
  if (!pillarRaw || !isValidPillar(pillarRaw)) {
    throw new Error(`Missing or invalid --pillar (must be one of: ${VALID_PILLARS.join(', ')}).`);
  }
  if (!reason) {
    throw new Error('Missing --reason explaining what to reinforce or course-correct.');
  }

  const saved = recordHumanFeedback(process.cwd(), {
    reward: rewardNum,
    pillar: pillarRaw,
    reason,
    hypothesisId,
    dumpId,
    antiPatternRule,
  });

  console.log(
    `Recorded human RL feedback ${saved.id} (${saved.reward >= 0 ? `+${saved.reward}` : saved.reward}) on ${saved.pillar}: ${saved.reason}`
  );
}

if (import.meta.url.endsWith(process.argv[1]) || process.argv[1]?.includes('evolution_feedback')) {
  runCli();
}
