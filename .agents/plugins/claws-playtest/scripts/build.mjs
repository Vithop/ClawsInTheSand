import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const pluginRoot = path.resolve(scriptDir, '..');
const repoRoot = path.resolve(pluginRoot, '../../..');
const require = createRequire(import.meta.url);

// Reuse the workspace's installed esbuild to avoid duplicate native binaries.
const esbuild = require(path.join(repoRoot, 'node_modules/esbuild'));

async function buildUiHtml(distDir) {
  const css = await fs.readFile(path.join(pluginRoot, 'src/ui/styles.css'), 'utf8');
  const uiBundle = await esbuild.build({
    entryPoints: [path.join(pluginRoot, 'src/ui/companion.ts')],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    minify: true,
    nodePaths: [path.join(pluginRoot, 'node_modules')],
  });

  const jsCode = uiBundle.outputFiles[0]?.text ?? '';
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Claws Playtest Companion</title>
    <style>${css}</style>
  </head>
  <body>
    <div class="stack">
      <div class="card stack">
        <div class="row">
          <div>
            <h1 class="header-title">🐞 Claws Playtest Companion</h1>
            <div id="dump-meta" class="muted mono">Initializing...</div>
          </div>
          <span id="status-badge" class="badge badge-warn">Connecting...</span>
        </div>

        <div id="capability-banner" class="badge badge-warn hidden">
          Read-only view (open in a conversation side pane to enable chat messaging).
        </div>

        <img id="preview-img" class="preview-img hidden" alt="Latest playtest dump screenshot" />
        <div id="preview-empty" class="card muted">
          No screenshot captured yet. Click 🐞 (or press Shift+D / F9) in the game tab.
        </div>

        <div id="dump-note" class="muted">No playtester note attached.</div>

        <div id="message-controls" class="stack">
          <label class="toggle">
            <input id="auto-send-save" type="checkbox" checked />
            <span>Auto-send when clicking "Save &amp; Send" in game</span>
          </label>
          <label class="toggle">
            <input id="auto-send-capture" type="checkbox" />
            <span>Also auto-send every initial 🐞 capture</span>
          </label>
          <textarea
            id="extra-note-input"
            class="textarea"
            placeholder="Optional note or instruction to include when sending to chat..."
          ></textarea>
          <div class="row">
            <button id="send-chat-btn" type="button" class="btn btn-primary">
              Send Latest Dump to Chat
            </button>
            <button id="attach-context-btn" type="button" class="btn">
              Attach Context
            </button>
          </div>
        </div>

        <div class="row">
          <button id="refresh-btn" type="button" class="btn">Refresh Now</button>
          <button id="open-json-btn" type="button" class="btn">Open latest.json</button>
        </div>
      </div>

      <div class="card stack">
        <div class="tabs">
          <button type="button" class="tab-btn active" data-tab="summary">Summary</button>
          <button type="button" class="tab-btn" data-tab="storage">localStorage</button>
          <button type="button" class="tab-btn" data-tab="history">Archives</button>
          <button type="button" class="tab-btn" data-tab="json">Raw JSON</button>
        </div>
        <pre id="detail-pre" class="code-box mono">Loading...</pre>
      </div>
    </div>
    <script>${jsCode.replace(/<\/script>/gi, '<\\/script>')}</script>
  </body>
</html>
`;

  await fs.writeFile(path.join(distDir, 'companion.html'), html, 'utf8');
}

async function buildMcpServer(distDir) {
  await esbuild.build({
    entryPoints: [path.join(pluginRoot, 'src/server.ts')],
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'esm',
    outfile: path.join(distDir, 'server.mjs'),
    nodePaths: [path.join(pluginRoot, 'node_modules')],
    banner: {
      js: `import { createRequire as __clawsCreateRequire } from 'node:module';
const require = __clawsCreateRequire(import.meta.url);`,
    },
  });
}

async function run() {
  const distDir = path.join(pluginRoot, 'dist');
  await fs.mkdir(distDir, { recursive: true });
  await Promise.all([buildUiHtml(distDir), buildMcpServer(distDir)]);
  console.log('[claws-playtest] Built dist/companion.html and dist/server.mjs');
}

run().catch((err) => {
  console.error('[claws-playtest] Build failed:', err);
  process.exit(1);
});
