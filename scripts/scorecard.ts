import { execSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as zlib from 'node:zlib';

interface RegressionGates {
  unitTestsPassed: boolean;
  personaExceptions: number;
  coverageStatementsPct: number;
  coverageBranchesPct: number;
  consoleAndPageErrors: number;
  mobileMaxOverflowPx: number;
  a11yCriticalSerious: number;
  webglGeometryLeakDelta: number;
  webglTextureLeakDelta: number;
  hardVsOptimalCatWins: number;
  monotonicDifficultyCurve: boolean;
}

interface ImprovementMetrics {
  testFastDurationMs: number;
  easyVsBeginnerCatWinRate: number;
  mediumVsTacticalCatWinRate: number;
  hardVsBeginnerDogWinRate: number;
  threatTensionRate: number;
  avgPlies: number;
  benchHardMidOpsPerSec: number;
  benchMediumMidOpsPerSec: number;
  benchCheckGameResultOpsPerSec: number;
  inputLatencyP95Ms: number;
  timeToCanvasReadyMs: number;
  webglBoardFrameP95Ms: number;
  webglBoardDrawCalls: number;
  webglBoardTriangles: number;
  webglFpFrameP95Ms: number;
  bundleJsGzipKb: number;
  bundleCssGzipKb: number;
  a11yTotalViolationsAllSeverities: number;
  filesOver500Lines: number;
  maxFileLines: number;
}

interface ScorecardSnapshot {
  meta: {
    timestamp: string;
    gitSha: string;
    label: string;
  };
  regressionGates: RegressionGates;
  improvementMetrics: ImprovementMetrics;
}

function readJson<T>(relPath: string): T {
  const full = path.resolve(process.cwd(), relPath);
  if (!fs.existsSync(full)) {
    throw new Error(`Missing required artifact: ${relPath}`);
  }
  return JSON.parse(fs.readFileSync(full, 'utf8')) as T;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function runCommand(cmd: string): number {
  const start = performance.now();
  execSync(cmd, { stdio: 'inherit' });
  return round2(performance.now() - start);
}

function measureBundleSizes(): { jsGzipKb: number; cssGzipKb: number } {
  const assetsDir = path.resolve(process.cwd(), 'dist', 'assets');
  let jsBytes = 0;
  let cssBytes = 0;
  if (fs.existsSync(assetsDir)) {
    for (const file of fs.readdirSync(assetsDir)) {
      const buf = fs.readFileSync(path.join(assetsDir, file));
      const gz = zlib.gzipSync(buf).length;
      if (file.endsWith('.js')) jsBytes += gz;
      else if (file.endsWith('.css')) cssBytes += gz;
    }
  }
  return { jsGzipKb: round2(jsBytes / 1024), cssGzipKb: round2(cssBytes / 1024) };
}

function scanSourceHealth(): { filesOver500Lines: number; maxFileLines: number } {
  const srcRoot = path.resolve(process.cwd(), 'src');
  let over500 = 0;
  let maxLines = 0;
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx)$/.test(entry.name)) {
        const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/).length;
        if (lines > 500) over500 += 1;
        if (lines > maxLines) maxLines = lines;
      }
    }
  };
  walk(srcRoot);
  return { filesOver500Lines: over500, maxFileLines: maxLines };
}

function extractBenchThroughput(benchJson: Record<string, unknown>, taskName: string): number {
  const results = benchJson.testResults as Array<{
    assertionResults?: Array<{
      benchmarks?: Array<{
        tasks?: Array<{ name: string; throughput?: { mean?: number } }>;
      }>;
    }>;
  }>;
  const tasks = results?.[0]?.assertionResults?.[0]?.benchmarks?.[0]?.tasks ?? [];
  const found = tasks.find((t) => t.name === taskName);
  return round2(found?.throughput?.mean ?? 0);
}

function getGitSha(): string {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

function evaluateGates(
  gates: RegressionGates,
  baseline: ScorecardSnapshot | null
): Array<{ name: string; pass: boolean; detail: string }> {
  const minStmts = Math.max(
    85,
    round2((baseline?.regressionGates.coverageStatementsPct ?? 85) - 1)
  );
  const minBranches = Math.max(
    80,
    round2((baseline?.regressionGates.coverageBranchesPct ?? 80) - 1)
  );

  return [
    { name: 'unitTestsPassed', pass: gates.unitTestsPassed, detail: String(gates.unitTestsPassed) },
    {
      name: 'personaExceptions',
      pass: gates.personaExceptions === 0,
      detail: `${gates.personaExceptions} === 0`,
    },
    {
      name: 'coverageStatementsPct',
      pass: gates.coverageStatementsPct >= minStmts,
      detail: `${gates.coverageStatementsPct}% >= ${minStmts}%`,
    },
    {
      name: 'coverageBranchesPct',
      pass: gates.coverageBranchesPct >= minBranches,
      detail: `${gates.coverageBranchesPct}% >= ${minBranches}%`,
    },
    {
      name: 'consoleAndPageErrors',
      pass: gates.consoleAndPageErrors === 0,
      detail: `${gates.consoleAndPageErrors} === 0`,
    },
    {
      name: 'mobileMaxOverflowPx',
      pass: gates.mobileMaxOverflowPx === 0,
      detail: `${gates.mobileMaxOverflowPx}px === 0`,
    },
    {
      name: 'a11yCriticalSerious',
      pass: gates.a11yCriticalSerious === 0,
      detail: `${gates.a11yCriticalSerious} === 0`,
    },
    {
      name: 'webglGeometryLeakDelta',
      pass: gates.webglGeometryLeakDelta <= 0,
      detail: `${gates.webglGeometryLeakDelta} <= 0`,
    },
    {
      name: 'webglTextureLeakDelta',
      pass: gates.webglTextureLeakDelta <= 0,
      detail: `${gates.webglTextureLeakDelta} <= 0`,
    },
    {
      name: 'hardVsOptimalCatWins',
      pass: gates.hardVsOptimalCatWins === 0,
      detail: `${gates.hardVsOptimalCatWins} === 0`,
    },
    {
      name: 'monotonicDifficultyCurve',
      pass: gates.monotonicDifficultyCurve,
      detail: String(gates.monotonicDifficultyCurve),
    },
  ];
}

interface MetricSpec {
  key: keyof ImprovementMetrics;
  label: string;
  direction: 'lower' | 'higher' | 'neutral';
  unit: string;
  tolerancePct?: number;
}

const METRIC_SPECS: MetricSpec[] = [
  {
    key: 'testFastDurationMs',
    label: 'test:fast loop time',
    direction: 'lower',
    unit: 'ms',
    tolerancePct: 10,
  },
  {
    key: 'easyVsBeginnerCatWinRate',
    label: 'Easy vs Beginner Cat win',
    direction: 'neutral',
    unit: '',
  },
  {
    key: 'mediumVsTacticalCatWinRate',
    label: 'Med vs Tactical Cat win',
    direction: 'neutral',
    unit: '',
  },
  {
    key: 'hardVsBeginnerDogWinRate',
    label: 'Hard vs Beginner Dog win',
    direction: 'higher',
    unit: '',
  },
  { key: 'threatTensionRate', label: 'Match threat tension rate', direction: 'higher', unit: '' },
  { key: 'avgPlies', label: 'Average match length', direction: 'neutral', unit: ' plies' },
  {
    key: 'benchHardMidOpsPerSec',
    label: 'Hard mid-game AI ops/s',
    direction: 'higher',
    unit: '',
    tolerancePct: 8,
  },
  {
    key: 'benchMediumMidOpsPerSec',
    label: 'Medium mid-game AI ops/s',
    direction: 'higher',
    unit: '',
    tolerancePct: 8,
  },
  {
    key: 'benchCheckGameResultOpsPerSec',
    label: 'checkGameResult ops/s',
    direction: 'higher',
    unit: '',
    tolerancePct: 8,
  },
  {
    key: 'inputLatencyP95Ms',
    label: 'Input-to-DOM latency p95',
    direction: 'lower',
    unit: 'ms',
    tolerancePct: 10,
  },
  {
    key: 'timeToCanvasReadyMs',
    label: 'Time to Canvas Ready',
    direction: 'lower',
    unit: 'ms',
    tolerancePct: 10,
  },
  {
    key: 'webglBoardFrameP95Ms',
    label: 'Board 3D frame p95',
    direction: 'lower',
    unit: 'ms',
    tolerancePct: 10,
  },
  { key: 'webglBoardDrawCalls', label: 'Board draw calls', direction: 'lower', unit: '' },
  { key: 'webglBoardTriangles', label: 'Board triangles', direction: 'lower', unit: '' },
  {
    key: 'webglFpFrameP95Ms',
    label: 'Cat POV 3D frame p95',
    direction: 'lower',
    unit: 'ms',
    tolerancePct: 10,
  },
  { key: 'bundleJsGzipKb', label: 'Bundle JS gzipped', direction: 'lower', unit: ' KB' },
  { key: 'bundleCssGzipKb', label: 'Bundle CSS gzipped', direction: 'lower', unit: ' KB' },
  {
    key: 'a11yTotalViolationsAllSeverities',
    label: 'Total axe violations (all)',
    direction: 'lower',
    unit: '',
  },
  { key: 'filesOver500Lines', label: 'Source files > 500 lines', direction: 'lower', unit: '' },
  { key: 'maxFileLines', label: 'Largest source file lines', direction: 'lower', unit: '' },
];

function computeVerdict(spec: MetricSpec, baseVal: number, currVal: number): string {
  const diff = currVal - baseVal;
  if (Math.abs(diff) < 1e-9 || spec.direction === 'neutral') return 'UNCHANGED';
  const pctDiff = baseVal !== 0 ? (Math.abs(diff) / Math.abs(baseVal)) * 100 : 100;
  if (spec.tolerancePct && pctDiff <= spec.tolerancePct) return 'UNCHANGED';
  const isBetter = spec.direction === 'higher' ? diff > 0 : diff < 0;
  return isBetter ? 'IMPROVED' : 'REGRESSED';
}

function main() {
  const args = process.argv.slice(2);
  const skipRun = args.includes('--skip-run');
  const promote = args.includes('--promote');
  const labelIdx = args.indexOf('--label');
  const label = labelIdx >= 0 && args[labelIdx + 1] ? args[labelIdx + 1] : 'working tree';

  let testFastDurationMs = 0;
  let personaExceptions: number;
  const playtestReportPath = path.resolve(process.cwd(), 'scripts', 'playtest_1000_report.json');

  if (!skipRun) {
    testFastDurationMs = runCommand('npm run test:fast');
    runCommand('npm run verify');
    runCommand('npm run bench');
    runCommand('npm run verify:e2e');

    const prevPlaytestRaw = fs.existsSync(playtestReportPath)
      ? fs.readFileSync(playtestReportPath, 'utf8')
      : null;
    try {
      runCommand('npm run playtest:1000');
      const persona = readJson<{ overallStats: { unhandledExceptions: number } }>(
        'scripts/playtest_1000_report.json'
      );
      personaExceptions = persona.overallStats.unhandledExceptions;
    } finally {
      // Restore tracked report file so scorecard runs leave git working tree clean
      if (prevPlaytestRaw !== null) {
        fs.writeFileSync(playtestReportPath, prevPlaytestRaw, 'utf8');
      }
    }
  } else {
    const persona = readJson<{ overallStats: { unhandledExceptions: number } }>(
      'scripts/playtest_1000_report.json'
    );
    personaExceptions = persona.overallStats.unhandledExceptions;
  }

  const cov = readJson<{
    total: { statements: { pct: number }; branches: { pct: number } };
  }>('coverage/coverage-summary.json');
  const bal = readJson<{
    summary: {
      monotonicDifficultyCurve: boolean;
      hardVsOptimalCatWins: number;
      easyVsBeginnerCatWinRate: number;
      mediumVsTacticalCatWinRate: number;
      hardVsBeginnerDogWinRate: number;
      threatTensionRate: number;
      avgPlies: number;
    };
  }>('metrics/.tmp-balance.json');
  const bench = readJson<Record<string, unknown>>('metrics/.tmp-bench.json');
  const gameplay = readJson<{ inputLatencyP95Ms: number; consoleAndPageErrors: number }>(
    'metrics/.tmp-gameplay.json'
  );
  const a11y = readJson<{
    maxCriticalSerious: number;
    totalViolationsAllSeverities: number;
    maxOverflowPx: number;
  }>('metrics/.tmp-a11y.json');
  const webgl = readJson<{
    timeToCanvasReadyMs: number;
    board: { frameTimeMs: { p95: number }; render: { calls: number; triangles: number } };
    firstPersonCat: { frameTimeMs: { p95: number } };
    memoryCheck: { geometryLeakDelta: number; textureLeakDelta: number };
  }>('metrics/.tmp-webgl.json');
  const e2eSummary = readJson<{ stats?: { unexpected?: number; duration?: number } }>(
    'metrics/.tmp-e2e.json'
  );

  const bundle = measureBundleSizes();
  const health = scanSourceHealth();
  const baselinePath = path.resolve(process.cwd(), 'metrics', 'baseline.json');
  const baseline: ScorecardSnapshot | null = fs.existsSync(baselinePath)
    ? JSON.parse(fs.readFileSync(baselinePath, 'utf8'))
    : null;

  if (skipRun && baseline) {
    testFastDurationMs = baseline.improvementMetrics.testFastDurationMs;
  }

  const snapshot: ScorecardSnapshot = {
    meta: { timestamp: new Date().toISOString(), gitSha: getGitSha(), label },
    regressionGates: {
      unitTestsPassed: (e2eSummary.stats?.unexpected ?? 0) === 0,
      personaExceptions,
      coverageStatementsPct: cov.total.statements.pct,
      coverageBranchesPct: cov.total.branches.pct,
      consoleAndPageErrors: gameplay.consoleAndPageErrors,
      mobileMaxOverflowPx: a11y.maxOverflowPx,
      a11yCriticalSerious: a11y.maxCriticalSerious,
      webglGeometryLeakDelta: webgl.memoryCheck.geometryLeakDelta,
      webglTextureLeakDelta: webgl.memoryCheck.textureLeakDelta,
      hardVsOptimalCatWins: bal.summary.hardVsOptimalCatWins,
      monotonicDifficultyCurve: bal.summary.monotonicDifficultyCurve,
    },
    improvementMetrics: {
      testFastDurationMs,
      easyVsBeginnerCatWinRate: bal.summary.easyVsBeginnerCatWinRate,
      mediumVsTacticalCatWinRate: bal.summary.mediumVsTacticalCatWinRate,
      hardVsBeginnerDogWinRate: bal.summary.hardVsBeginnerDogWinRate,
      threatTensionRate: bal.summary.threatTensionRate,
      avgPlies: bal.summary.avgPlies,
      benchHardMidOpsPerSec: extractBenchThroughput(bench, 'getDogMove(midGameBoard, hard)'),
      benchMediumMidOpsPerSec: extractBenchThroughput(bench, 'getDogMove(midGameBoard, medium)'),
      benchCheckGameResultOpsPerSec: extractBenchThroughput(bench, 'checkGameResult(midGameBoard)'),
      inputLatencyP95Ms: gameplay.inputLatencyP95Ms,
      timeToCanvasReadyMs: webgl.timeToCanvasReadyMs,
      webglBoardFrameP95Ms: webgl.board.frameTimeMs.p95,
      webglBoardDrawCalls: webgl.board.render.calls,
      webglBoardTriangles: webgl.board.render.triangles,
      webglFpFrameP95Ms: webgl.firstPersonCat.frameTimeMs.p95,
      bundleJsGzipKb: bundle.jsGzipKb,
      bundleCssGzipKb: bundle.cssGzipKb,
      a11yTotalViolationsAllSeverities: a11y.totalViolationsAllSeverities,
      filesOver500Lines: health.filesOver500Lines,
      maxFileLines: health.maxFileLines,
    },
  };

  fs.mkdirSync(path.resolve(process.cwd(), 'metrics'), { recursive: true });
  fs.writeFileSync(
    path.resolve(process.cwd(), 'metrics', 'latest.json'),
    JSON.stringify(snapshot, null, 2)
  );

  const gateChecks = evaluateGates(snapshot.regressionGates, baseline);
  const allGatesPass = gateChecks.every((g) => g.pass);

  console.log('\n### Hard Zero-Regression Gates\n');
  console.log('| Gate | Status | Value |');
  console.log('| :--- | :--- | :--- |');
  for (const g of gateChecks) {
    console.log(`| ${g.name} | ${g.pass ? 'PASS' : 'FAIL'} | ${g.detail} |`);
  }

  console.log('\n### Measurable Improvement Metrics\n');
  console.log('| Metric | Baseline | Current | Delta | Verdict |');
  console.log('| :--- | ---: | ---: | ---: | :--- |');
  for (const spec of METRIC_SPECS) {
    const currVal = snapshot.improvementMetrics[spec.key];
    const baseVal = baseline ? baseline.improvementMetrics[spec.key] : currVal;
    const delta = round2(currVal - baseVal);
    const deltaStr = delta > 0 ? `+${delta}${spec.unit}` : `${delta}${spec.unit}`;
    const verdict = baseline ? computeVerdict(spec, baseVal, currVal) : 'BASELINE';
    console.log(
      `| ${spec.label} | ${baseVal}${spec.unit} | ${currVal}${spec.unit} | ${deltaStr} | ${verdict} |`
    );
  }

  if (!allGatesPass) {
    console.error('\n❌ Regression gate failed! Refusing to pass/promote.');
    process.exit(1);
  }

  if (promote) {
    fs.writeFileSync(baselinePath, JSON.stringify(snapshot, null, 2));
    fs.appendFileSync(
      path.resolve(process.cwd(), 'metrics', 'history.jsonl'),
      JSON.stringify(snapshot) + '\n'
    );
    console.log(`\n✅ Promoted metrics/baseline.json (${snapshot.meta.gitSha} - ${label})`);
  }
}

main();
