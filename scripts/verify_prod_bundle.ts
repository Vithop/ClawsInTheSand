import fs from 'node:fs';
import path from 'node:path';

const FORBIDDEN_CHUNK_NAMES = [
  'DevToolsHost',
  'ThreeJSEditor',
  'AnimationInspector',
  'DebugDump',
] as const;

const FORBIDDEN_SYMBOLS = [
  'ThreeJSEditor',
  'DebugDumpModal',
  'AnimationInspector',
  'DevToolsHost',
  'TransformControls',
  'GLTFExporter',
  'Clear Local State',
] as const;

function main(): void {
  const distDir = path.resolve(process.cwd(), 'dist');
  const assetsDir = path.join(distDir, 'assets');
  const indexHtmlPath = path.join(distDir, 'index.html');

  if (!fs.existsSync(assetsDir) || !fs.existsSync(indexHtmlPath)) {
    console.error('dist/assets or dist/index.html missing. Run `npm run build` first.');
    process.exit(1);
  }

  const indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
  if (/(?:src|href)=["']\/assets\//.test(indexHtml)) {
    console.error('dist/index.html contains non-relative /assets/ paths (expected ./assets/).');
    process.exit(1);
  }

  const files = fs.readdirSync(assetsDir);
  const violations: string[] = [];
  let jsFilesChecked = 0;
  let totalJsBytes = 0;

  for (const file of files) {
    for (const badChunk of FORBIDDEN_CHUNK_NAMES) {
      if (file.toLowerCase().includes(badChunk.toLowerCase())) {
        violations.push(`Forbidden devtools chunk emitted: dist/assets/${file}`);
      }
    }

    if (file.endsWith('.js')) {
      jsFilesChecked++;
      const fullPath = path.join(assetsDir, file);
      const content = fs.readFileSync(fullPath, 'utf8');
      totalJsBytes += Buffer.byteLength(content, 'utf8');

      for (const sym of FORBIDDEN_SYMBOLS) {
        if (content.includes(sym)) {
          violations.push(`Forbidden symbol "${sym}" found in dist/assets/${file}`);
        }
      }
    }
  }

  if (violations.length > 0) {
    console.error('Production bundle audit FAILED:');
    for (const v of violations) {
      console.error(`  - ${v}`);
    }
    process.exit(1);
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        jsFilesChecked,
        totalJsKb: Number((totalJsBytes / 1024).toFixed(1)),
        relativeAssetPaths: true,
      },
      null,
      2,
    ),
  );
}

main();
