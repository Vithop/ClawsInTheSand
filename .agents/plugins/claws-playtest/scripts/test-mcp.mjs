import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const pluginRoot = path.resolve(scriptDir, '..');
const serverPath = path.join(pluginRoot, 'dist/server.mjs');

const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

async function main() {
  const tempWorkspace = await fs.mkdtemp(path.join(os.tmpdir(), 'claws-companion-test-'));
  try {
    await fs.writeFile(path.join(tempWorkspace, 'vite.config.ts'), 'export default {};\n');
    await fs.writeFile(path.join(tempWorkspace, 'package.json'), '{"name":"test"}\n');
    const dumpsDir = path.join(tempWorkspace, 'playtest-dumps');
    await fs.mkdir(dumpsDir, { recursive: true });

    const sampleDump = {
      dumpId: '2026-11-24T23-00-00_test',
      capturedAt: '2026-11-24T23:00:00.000Z',
      playtesterNote: 'Smoke test note',
      captureSequence: 3,
      sendSequence: 2,
      sentForThisDump: true,
      sendRequestedAt: '2026-11-24T23:00:01.000Z',
      view: { activeScreen: 'gameplay' },
      settings: { cameraMode: 'board' },
      gameplay: {
        gameOutcome: 'playing',
        currentTurn: 'cat',
        boardAscii: 'Row 1: [CAT] [ 2 ] [ 3 ]',
      },
      storage: { localStorage: { keyCount: 1, keys: ['beach_tictactoe_settings_v1'] } },
      console: { errorCount: 0, warnCount: 0 },
      savedFiles: {
        json: 'playtest-dumps/2026-11-24T23-00-00_test-dump.json',
        png: 'playtest-dumps/2026-11-24T23-00-00_test-dump.png',
      },
    };
    const jsonText = `${JSON.stringify(sampleDump, null, 2)}\n`;
    await fs.writeFile(path.join(dumpsDir, 'latest.json'), jsonText);
    await fs.writeFile(path.join(dumpsDir, '2026-11-24T23-00-00_test-dump.json'), jsonText);
    await fs.writeFile(path.join(dumpsDir, 'latest.png'), Buffer.from(SAMPLE_PNG_BASE64, 'base64'));

    const transport = new StdioClientTransport({
      command: 'node',
      args: [serverPath, `--workspace-dir=${tempWorkspace}`],
      cwd: pluginRoot,
    });
    const client = new Client({ name: 'companion-smoke-test', version: '1.0.0' });
    await client.connect(transport);

    try {
      const toolsResult = await client.listTools();
      const toolNames = toolsResult.tools.map((t) => t.name);
      assert(toolNames.includes('open_playtest_companion'));
      assert(toolNames.includes('claws_app_get_state'));
      assert(toolNames.includes('claws_app_mark_forwarded'));
      assert(toolNames.includes('get_latest_playtest_dump'));
      assert(toolNames.includes('list_playtest_dumps'));

      const openTool = toolsResult.tools.find((t) => t.name === 'open_playtest_companion');
      assert.equal(openTool?._meta?.ui?.resourceUri, 'ui://claws-playtest/companion.html');
      assert(Array.isArray(openTool?._meta?.['com.google.antigravity/ui']?.entrypoints));

      const resourcesResult = await client.listResources();
      assert(resourcesResult.resources.some((r) => r.uri === 'ui://claws-playtest/companion.html'));

      const htmlRes = await client.readResource({ uri: 'ui://claws-playtest/companion.html' });
      const htmlItem = htmlRes.contents[0];
      assert.equal(htmlItem.mimeType, 'text/html;profile=mcp-app');
      assert('text' in htmlItem && htmlItem.text.includes('Claws Playtest Companion'));

      const launchRes = await client.callTool({ name: 'open_playtest_companion', arguments: {} });
      assert.equal(launchRes.structuredContent?.hasDump, true);
      assert.equal(launchRes.structuredContent?.sendSequence, 2);

      const appStateRes = await client.callTool({ name: 'claws_app_get_state', arguments: {} });
      assert(
        typeof appStateRes.structuredContent?.screenshotDataUrl === 'string' &&
          appStateRes.structuredContent.screenshotDataUrl.startsWith('data:image/png;base64,')
      );

      await client.callTool({
        name: 'claws_app_mark_forwarded',
        arguments: { lastForwardedSendSeq: 2, lastForwardedDumpId: '2026-11-24T23-00-00_test' },
      });

      const appStateAfter = await client.callTool({ name: 'claws_app_get_state', arguments: {} });
      assert.equal(appStateAfter.structuredContent?.companionState?.lastForwardedSendSeq, 2);

      const dumpToolRes = await client.callTool({
        name: 'get_latest_playtest_dump',
        arguments: { includeScreenshot: true },
      });
      assert(dumpToolRes.content.some((c) => c.type === 'image'));

      const listToolRes = await client.callTool({ name: 'list_playtest_dumps', arguments: {} });
      assert(listToolRes.content[0]?.type === 'text');
      assert(listToolRes.content[0].text.includes('Smoke test note'));
    } finally {
      await transport.close();
    }

    console.log('[claws-playtest] All MCP server & UI bundle checks passed!');
  } finally {
    await fs.rm(tempWorkspace, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
