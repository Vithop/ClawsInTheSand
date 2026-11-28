import * as fs from 'node:fs';
import * as path from 'node:path';

const DIST_ASSETS = path.resolve(process.cwd(), 'dist', 'assets');

const FORBIDDEN_CHUNKS = ['DevToolsHost', 'DebugDump', 'AnimationInspector', 'ThreeJSEditor'];
const FORBIDDEN_SYMBOLS = [
  'ThreeJSEditor',
  'DebugDumpModal',
  'AnimationInspector',
  'DevToolsHost',
  'TransformControls',
  'GLTFExporter',
  'Clear Local State',
  'hud-clear-state-btn',
  'hud-debug-dump-btn',
];

function main(): void {
  if (!fs.existsSync(DIST_ASSETS)) {
    console.error(
      `Missing production bundle directory: ${DIST_ASSETS}. Run "npm run build" first.`
    );
    process.exit(1);
  }

  const files = fs.readdirSync(DIST_ASSETS);
  const violations: string[] = [];

  for (const file of files) {
    for (const chunk of FORBIDDEN_CHUNKS) {
      if (file.toLowerCase().includes(chunk.toLowerCase())) {
        violations.push(`Forbidden devtools chunk emitted in dist/assets: ${file}`);
      }
    }
  }

  const jsFiles = files.filter((f) => f.endsWith('.js'));
  if (jsFiles.length === 0) {
    violations.push('No JS bundles found in dist/assets.');
  }

  for (const jsFile of jsFiles) {
    const content = fs.readFileSync(path.join(DIST_ASSETS, jsFile), 'utf8');
    for (const sym of FORBIDDEN_SYMBOLS) {
      if (content.includes(sym)) {
        violations.push(
          `Forbidden devtools symbol "${sym}" leaked into production bundle ${jsFile}`
        );
      }
    }
  }

  if (violations.length > 0) {
    console.error('Production bundle tree-shake verification FAILED:');
    for (const v of violations) console.error(`  - ${v}`);
    process.exit(1);
  }

  console.log(
    `Production bundle verified clean (${jsFiles.length} JS bundle(s), 0 devtools chunks/symbols leaked).`
  );
}

main();
