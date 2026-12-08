import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  emitTraceEvent,
  readRecentTraceEvents,
  readRuntimeStatus,
  transitionLoopStage,
  updateAgentState,
} from '../../scripts/evolution_trace';

describe('evolution_trace runtime status and communication log', () => {
  it('tracks loop stages, active/inactive agents, meta-tooling pivots, and inter-agent messages', () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'claws-trace-test-'));
    try {
      const s1 = transitionLoopStage(tmpRoot, 'DIAGNOSE', {
        runId: 'run_test_1',
        hypothesisId: 'hyp_01',
        summary: 'Observer handed off Eval Pack to Critic',
        fromAgent: 'observer',
        toAgent: 'critic',
      });
      expect(s1.status).toBe('RUNNING');
      expect(s1.currentStage).toBe('DIAGNOSE');

      const s2 = updateAgentState(tmpRoot, 'critic', 'active', 'Selecting highest-leverage pillar');
      expect(s2.agents.find((a) => a.id === 'critic')?.state).toBe('active');
      expect(s2.agents.find((a) => a.id === 'builder')?.state).toBe('inactive');

      emitTraceEvent(tmpRoot, {
        runId: 'run_test_1',
        stage: 'HYPOTHESIZE',
        fromAgent: 'critic',
        toAgent: 'builder',
        kind: 'brief',
        summary: 'Improve Sunset shoreline contrast within 113 draw calls',
      });

      const s3 = transitionLoopStage(tmpRoot, 'META_TOOLING_PIVOT', {
        summary:
          'Token burn high on manual minigame probe; pivoting to build deterministic harness',
        budgetPatch: {
          elapsedMinutes: 42,
          dailyUsagePct: 28,
          metaToolingReason: 'Repeated manual browser probes exceeded threshold',
        },
      });
      expect(s3.budget.metaToolingPivotTriggered).toBe(true);
      expect(readRuntimeStatus(tmpRoot).budget.elapsedMinutes).toBe(42);

      const events = readRecentTraceEvents(tmpRoot, 10);
      expect(events).toHaveLength(3);
      expect(events[1].fromAgent).toBe('critic');
      expect(events[1].toAgent).toBe('builder');
      expect(events[2].kind).toBe('tool_pivot');
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });
});
