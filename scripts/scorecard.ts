import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

interface StageResult {
  name: string;
  ok: boolean;
  durationMs: number;
}

function runStage(name: string, command: string): StageResult {
  const start = Date.now();
  try {
    execSync(command, { stdio: 'inherit' });
    return { name, ok: true, durationMs: Date.now() - start };
  } catch {
    return { name, ok: false, durationMs: Date.now() - start };
  }
}

function main(): void {
  const promote = process.argv.includes('--promote');
  const stages: StageResult[] = [];

  const plan: Array<[string, string]> = [
    ['verify', 'npm run verify'],
    ['build', 'npm run build'],
    ['verify:prod-bundle', 'npm run verify:prod-bundle'],
    ['test:e2e', 'npx playwright test --project=chromium'],
  ];

  for (const [name, cmd] of plan) {
    const res = runStage(name, cmd);
    stages.push(res);
    if (!res.ok) {
      console.log(JSON.stringify({ ok: false, stages }, null, 2));
      process.exit(1);
    }
  }

  const summary = {
    ok: true,
    generatedAtIso: new Date().toISOString(),
    stages,
  };

  if (promote) {
    const outPath = path.resolve(process.cwd(), 'scripts', 'scorecard-baseline.json');
    fs.writeFileSync(outPath, JSON.stringify(summary, null, 2) + '\n', 'utf8');
  }

  console.log(JSON.stringify(summary, null, 2));
}

main();
