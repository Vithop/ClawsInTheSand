import * as fs from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';
import {
  recordHumanFeedback,
  type QualityPillar,
  type RewardSignal,
  type StateDigest,
} from './evolution_feedback';
import {
  createIdleRuntimeStatus,
  emitTraceEvent,
  readRecentTraceEvents,
  readRuntimeStatus,
  transitionLoopStage,
  updateAgentState,
  writeRuntimeStatus,
} from './evolution_trace';
import { renderEvolutionDashboardHtml } from './evolution_dashboard_ui';

export function readDashboardPayload(rootDir: string) {
  const digestPath = path.join(rootDir, 'evolution', 'state_digest.json');
  const digest: StateDigest = fs.existsSync(digestPath)
    ? (JSON.parse(fs.readFileSync(digestPath, 'utf8')) as StateDigest)
    : ({
        version: 1,
        updatedAt: new Date().toISOString(),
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
      } as StateDigest);

  return {
    runtime: readRuntimeStatus(rootDir),
    digest,
    trace: readRecentTraceEvents(rootDir, 60),
  };
}

function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += String(chunk);
      if (raw.length > 64 * 1024) reject(new Error('Body too large'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function runSimulatedCycle(rootDir: string, broadcast: () => void): void {
  const runId = `sim_${Date.now()}`;
  const steps: Array<() => void> = [
    () => {
      writeRuntimeStatus(rootDir, createIdleRuntimeStatus());
      transitionLoopStage(rootDir, 'OBSERVE', {
        runId,
        hypothesisId: 'hyp_demo_01',
        summary: 'Observer capturing deterministic Eval Pack & scorecard telemetry (0 tokens)',
        fromAgent: 'orchestrator',
        toAgent: 'observer',
        budgetPatch: { elapsedMinutes: 4, dailyUsagePct: 2, metaToolingPivotTriggered: false },
      });
      updateAgentState(rootDir, 'observer', 'active', 'Capturing 3-sky screenshots & scorecard');
    },
    () => {
      updateAgentState(rootDir, 'observer', 'done', 'Eval Pack ready (0-token capture)');
      transitionLoopStage(rootDir, 'DIAGNOSE', {
        runId,
        summary: 'Observer handed compact state_digest + Eval Pack to Critic Director',
        fromAgent: 'observer',
        toAgent: 'critic',
        budgetPatch: { elapsedMinutes: 11, dailyUsagePct: 5 },
      });
      updateAgentState(rootDir, 'critic', 'active', 'Ranking pillar gaps using RL bandit weights');
    },
    () => {
      updateAgentState(rootDir, 'critic', 'done', 'Selected Sunset silhouette contrast gap');
      transitionLoopStage(rootDir, 'IMPLEMENT', {
        runId,
        summary: 'Critic dispatched Experiment Card hyp_demo_01 to Builder',
        fromAgent: 'critic',
        toAgent: 'builder',
        budgetPatch: { elapsedMinutes: 26, dailyUsagePct: 11 },
      });
      updateAgentState(rootDir, 'builder', 'active', 'Tuning rim lighting shader within 113 draws');
    },
    () => {
      updateAgentState(rootDir, 'builder', 'done', 'Committed scoped shader update');
      transitionLoopStage(rootDir, 'VERIFY_TIER_A', {
        runId,
        summary: 'Builder handed candidate to Deterministic Verifier (verify + e2e + scorecard)',
        fromAgent: 'builder',
        toAgent: 'verifier',
        budgetPatch: { elapsedMinutes: 35, dailyUsagePct: 11 },
      });
      updateAgentState(rootDir, 'verifier', 'active', 'Running 0-token verify & WebGL leak gates');
    },
    () => {
      updateAgentState(rootDir, 'verifier', 'done', 'All hard gates passed (0 leaks, 104 draws)');
      transitionLoopStage(rootDir, 'EVALUATE_TIER_B', {
        runId,
        summary: 'Verifier forwarded swapped A/B contact sheets to Blind Multimodal Judge',
        fromAgent: 'verifier',
        toAgent: 'judge',
        budgetPatch: { elapsedMinutes: 44, dailyUsagePct: 14 },
      });
      updateAgentState(
        rootDir,
        'judge',
        'active',
        'Grading swapped (A,B) and (B,A) contact sheets'
      );
    },
    () => {
      updateAgentState(rootDir, 'judge', 'done', 'Unanimous candidate win (+0.6 visual_craft)');
      emitTraceEvent(rootDir, {
        runId,
        stage: 'RATCHET',
        fromAgent: 'judge',
        toAgent: 'critic',
        kind: 'verdict',
        summary: 'Approved hyp_demo_01 — promoted baseline via scorecard:promote',
      });
      transitionLoopStage(rootDir, 'RATCHET', {
        runId,
        budgetPatch: { elapsedMinutes: 51, dailyUsagePct: 15 },
      });
    },
  ];

  steps.forEach((step, idx) => {
    setTimeout(() => {
      step();
      broadcast();
    }, idx * 900);
  });
}

export function createDashboardServer(rootDir: string) {
  const clients = new Set<http.ServerResponse>();

  const broadcast = () => {
    const payload = `data: ${JSON.stringify(readDashboardPayload(rootDir))}\n\n`;
    for (const res of clients) {
      res.write(payload);
    }
  };

  const evoDir = path.join(rootDir, 'evolution');
  fs.mkdirSync(evoDir, { recursive: true });
  let watcher: fs.FSWatcher | null = null;
  let debounceTimer: NodeJS.Timeout | null = null;
  try {
    watcher = fs.watch(evoDir, () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(broadcast, 80);
    });
  } catch {
    watcher = null;
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');

    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderEvolutionDashboardHtml());
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/state') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(readDashboardPayload(rootDir)));
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      res.write(`data: ${JSON.stringify(readDashboardPayload(rootDir))}\n\n`);
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/feedback') {
      try {
        const body = await readJsonBody(req);
        const reward = Number(body.reward) as RewardSignal;
        const pillar = String(body.pillar || '') as QualityPillar;
        const reason = String(body.reason || '').trim();
        const saved = recordHumanFeedback(rootDir, { reward, pillar, reason });
        emitTraceEvent(rootDir, {
          runId: readRuntimeStatus(rootDir).runId,
          stage: readRuntimeStatus(rootDir).currentStage,
          fromAgent: 'human',
          toAgent: 'critic',
          kind: 'rl_feedback',
          summary: `Human RL (${reward > 0 ? '+1' : reward}) on ${pillar}: ${reason}`,
        });
        broadcast();
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, entry: saved }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({ ok: false, error: err instanceof Error ? err.message : 'Bad request' })
        );
      }
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/simulate') {
      runSimulatedCycle(rootDir, broadcast);
      res.writeHead(202, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/reset') {
      writeRuntimeStatus(rootDir, createIdleRuntimeStatus());
      fs.writeFileSync(path.join(rootDir, 'evolution', 'trace.jsonl'), '', 'utf8');
      broadcast();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: 'Not found' }));
  });

  server.on('close', () => {
    watcher?.close();
    if (debounceTimer) clearTimeout(debounceTimer);
    for (const c of clients) c.end();
    clients.clear();
  });

  return server;
}

if (import.meta.url.endsWith(process.argv[1]) || process.argv[1]?.includes('evolution_dashboard')) {
  const port = Number(process.env.PORT || 3100);
  const server = createDashboardServer(process.cwd());
  server.listen(port, '127.0.0.1', () => {
    console.log(`Evolution Loop Monitor running at http://localhost:${port}`);
  });
}
