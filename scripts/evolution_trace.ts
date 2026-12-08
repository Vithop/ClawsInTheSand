import * as fs from 'node:fs';
import * as path from 'node:path';

export type LoopStage =
  | 'IDLE'
  | 'OBSERVE'
  | 'DIAGNOSE'
  | 'HYPOTHESIZE'
  | 'IMPLEMENT'
  | 'VERIFY_TIER_A'
  | 'EVALUATE_TIER_B'
  | 'RATCHET'
  | 'META_TOOLING_PIVOT'
  | 'PAUSED_HANDOFF';

export type AgentId = 'observer' | 'critic' | 'builder' | 'verifier' | 'explorer' | 'judge';
export type AgentLiveState = 'inactive' | 'active' | 'done' | 'error';

export type TraceMessageKind =
  'stage_change' | 'brief' | 'handoff' | 'verdict' | 'tool_pivot' | 'rl_feedback' | 'error';

export interface AgentStatus {
  id: AgentId;
  role: string;
  model: 'none' | 'flash' | 'pro';
  state: AgentLiveState;
  currentTask: string | null;
  updatedAt?: string;
}

export interface RuntimeBudgetSnapshot {
  elapsedMinutes: number;
  softWindowMinutes: number;
  hardCutoffMinutes: number;
  dailyUsagePct: number;
  metaToolingPivotTriggered: boolean;
  metaToolingReason?: string | null;
}

export interface RuntimeStatus {
  runId: string | null;
  status: 'IDLE' | 'RUNNING' | 'PAUSED_HANDOFF' | 'COMPLETED';
  currentStage: LoopStage;
  activeHypothesisId: string | null;
  startedAt: string | null;
  updatedAt: string;
  budget: RuntimeBudgetSnapshot;
  agents: AgentStatus[];
}

export interface TraceEvent {
  id: string;
  timestamp: string;
  runId: string | null;
  stage: LoopStage;
  fromAgent: AgentId | 'orchestrator' | 'human';
  toAgent: AgentId | 'orchestrator' | 'all';
  kind: TraceMessageKind;
  summary: string;
  artifactRef?: string;
}

const DEFAULT_AGENTS: AgentStatus[] = [
  {
    id: 'observer',
    role: 'Observer / Eval Pack',
    model: 'none',
    state: 'inactive',
    currentTask: null,
  },
  { id: 'critic', role: 'Critic Director', model: 'pro', state: 'inactive', currentTask: null },
  { id: 'builder', role: 'Builder', model: 'pro', state: 'inactive', currentTask: null },
  {
    id: 'verifier',
    role: 'Deterministic Verifier',
    model: 'none',
    state: 'inactive',
    currentTask: null,
  },
  {
    id: 'explorer',
    role: 'Full-Playthrough Explorer',
    model: 'flash',
    state: 'inactive',
    currentTask: null,
  },
  {
    id: 'judge',
    role: 'Blind Multimodal Judge',
    model: 'flash',
    state: 'inactive',
    currentTask: null,
  },
];

export function createIdleRuntimeStatus(): RuntimeStatus {
  return {
    runId: null,
    status: 'IDLE',
    currentStage: 'IDLE',
    activeHypothesisId: null,
    startedAt: null,
    updatedAt: new Date().toISOString(),
    budget: {
      elapsedMinutes: 0,
      softWindowMinutes: 60,
      hardCutoffMinutes: 120,
      dailyUsagePct: 0,
      metaToolingPivotTriggered: false,
      metaToolingReason: null,
    },
    agents: DEFAULT_AGENTS.map((a) => ({ ...a })),
  };
}

export function readRuntimeStatus(rootDir: string): RuntimeStatus {
  const statusPath = path.join(rootDir, 'evolution', 'runtime_status.json');
  if (!fs.existsSync(statusPath)) {
    return createIdleRuntimeStatus();
  }
  return JSON.parse(fs.readFileSync(statusPath, 'utf8')) as RuntimeStatus;
}

export function writeRuntimeStatus(rootDir: string, status: RuntimeStatus): RuntimeStatus {
  const evoDir = path.join(rootDir, 'evolution');
  fs.mkdirSync(evoDir, { recursive: true });
  const next: RuntimeStatus = { ...status, updatedAt: new Date().toISOString() };
  fs.writeFileSync(
    path.join(evoDir, 'runtime_status.json'),
    `${JSON.stringify(next, null, 2)}\n`,
    'utf8'
  );
  return next;
}

export function readRecentTraceEvents(rootDir: string, limit = 60): TraceEvent[] {
  const tracePath = path.join(rootDir, 'evolution', 'trace.jsonl');
  if (!fs.existsSync(tracePath)) return [];
  const raw = fs.readFileSync(tracePath, 'utf8').trim();
  if (!raw) return [];
  const lines = raw.split(/\r?\n/).filter(Boolean);
  return lines.slice(-limit).map((line) => JSON.parse(line) as TraceEvent);
}

export function emitTraceEvent(
  rootDir: string,
  event: Omit<TraceEvent, 'id' | 'timestamp'>
): TraceEvent {
  const evoDir = path.join(rootDir, 'evolution');
  fs.mkdirSync(evoDir, { recursive: true });
  const full: TraceEvent = {
    id: `evt_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
    ...event,
  };
  fs.appendFileSync(path.join(evoDir, 'trace.jsonl'), `${JSON.stringify(full)}\n`, 'utf8');
  return full;
}

export function updateAgentState(
  rootDir: string,
  agentId: AgentId,
  state: AgentLiveState,
  currentTask: string | null
): RuntimeStatus {
  const current = readRuntimeStatus(rootDir);
  const now = new Date().toISOString();
  const agents = current.agents.map((agent) =>
    agent.id === agentId ? { ...agent, state, currentTask, updatedAt: now } : agent
  );
  return writeRuntimeStatus(rootDir, { ...current, agents });
}

export function transitionLoopStage(
  rootDir: string,
  stage: LoopStage,
  options?: {
    runId?: string | null;
    hypothesisId?: string | null;
    summary?: string;
    fromAgent?: AgentId | 'orchestrator';
    toAgent?: AgentId | 'orchestrator' | 'all';
    budgetPatch?: Partial<RuntimeBudgetSnapshot>;
  }
): RuntimeStatus {
  const current = readRuntimeStatus(rootDir);
  const nextRunId = options?.runId !== undefined ? options.runId : current.runId;
  const nextStatus: RuntimeStatus['status'] =
    stage === 'IDLE' ? 'IDLE' : stage === 'PAUSED_HANDOFF' ? 'PAUSED_HANDOFF' : 'RUNNING';

  const updated = writeRuntimeStatus(rootDir, {
    ...current,
    runId: nextRunId,
    status: nextStatus,
    currentStage: stage,
    activeHypothesisId:
      options?.hypothesisId !== undefined ? options.hypothesisId : current.activeHypothesisId,
    startedAt: current.startedAt ?? (stage !== 'IDLE' ? new Date().toISOString() : null),
    budget: {
      ...current.budget,
      ...(options?.budgetPatch ?? {}),
      metaToolingPivotTriggered:
        stage === 'META_TOOLING_PIVOT'
          ? true
          : (options?.budgetPatch?.metaToolingPivotTriggered ??
            current.budget.metaToolingPivotTriggered),
    },
  });

  if (options?.summary) {
    emitTraceEvent(rootDir, {
      runId: nextRunId,
      stage,
      fromAgent: options.fromAgent ?? 'orchestrator',
      toAgent: options.toAgent ?? 'all',
      kind: stage === 'META_TOOLING_PIVOT' ? 'tool_pivot' : 'stage_change',
      summary: options.summary,
    });
  }

  return updated;
}
