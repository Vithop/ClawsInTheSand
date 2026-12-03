import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const MODELS_DIR = path.resolve(process.cwd(), 'public', 'models');
const DIST_DIR = path.resolve(process.cwd(), 'dist');
const MAX_TOTAL_MB = 8.0;

function walkFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

function main(): void {
  const violations: string[] = [];

  // 1. Ensure no .blend files exist in public/ or dist/
  for (const checkDir of [path.resolve(process.cwd(), 'public'), DIST_DIR]) {
    for (const file of walkFiles(checkDir)) {
      if (file.endsWith('.blend') || file.endsWith('.blend1')) {
        violations.push(`Source Blender file leaked into web bundle: ${file}`);
      }
    }
  }

  // 2. Verify GLB magic headers and total payload budget
  const glbFiles = walkFiles(MODELS_DIR).filter((f) => f.endsWith('.glb'));
  let totalBytes = 0;

  for (const glb of glbFiles) {
    const buf = fs.readFileSync(glb);
    totalBytes += buf.byteLength;
    if (buf.byteLength < 12 || buf.readUInt32LE(0) !== 0x46546c67) {
      violations.push(`Invalid GLB header: ${glb}`);
    }
  }

  const totalMb = totalBytes / (1024 * 1024);
  if (totalMb > MAX_TOTAL_MB) {
    violations.push(`Total GLB payload ${totalMb.toFixed(2)} MB exceeds ${MAX_TOTAL_MB} MB budget`);
  }

  if (violations.length > 0) {
    console.error('GLB asset verification FAILED:');
    for (const v of violations) console.error(`  - ${v}`);
    process.exit(1);
  }

  console.log(
    `GLB assets verified clean (${glbFiles.length} model(s), ${totalMb.toFixed(2)} MB total, 0 .blend leaks).`
  );
}

main();
