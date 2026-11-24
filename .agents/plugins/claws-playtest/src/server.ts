import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { RESOURCE_MIME_TYPE, RESOURCE_URI_META_KEY } from '@modelcontextprotocol/ext-apps/server';
import { z } from 'zod';
import {
  findWorkspaceRoot,
  getDumpsDir,
  listArchivedDumps,
  readLatestPlaytestDump,
  writeCompanionState,
} from './dumpStore.js';

const UI_RESOURCE_URI = 'ui://claws-playtest/companion.html';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const workspaceRoot = findWorkspaceRoot(scriptDir);
const dumpsDir = getDumpsDir(workspaceRoot);

function resolveHtmlPath(): string {
  const overridePath = process.env.CLAWS_PLAYTEST_HTML;
  if (overridePath) return path.resolve(overridePath);
  return path.join(scriptDir, 'companion.html');
}

function createServer(): McpServer {
  const server = new McpServer({
    name: 'claws-playtest-debug',
    version: '1.0.0',
  });

  server.registerResource(
    'Claws Playtest Companion UI',
    UI_RESOURCE_URI,
    {
      description: 'Side-pane playtest dump dashboard and chat forwarder for Claws in the Sand',
      mimeType: RESOURCE_MIME_TYPE,
      _meta: {
        ui: {
          prefersBorder: false,
        },
      },
    },
    async () => {
      const htmlPath = resolveHtmlPath();
      const html = await fs.readFile(htmlPath, 'utf8');
      return {
        contents: [
          {
            uri: UI_RESOURCE_URI,
            mimeType: RESOURCE_MIME_TYPE,
            text: html,
            _meta: {
              ui: {
                prefersBorder: false,
              },
            },
          },
        ],
      };
    }
  );

  // Entrypoint tool for Antigravity side pane (aux_pane), inline view, and global view.
  server.registerTool(
    'open_playtest_companion',
    {
      title: 'Playtest Companion',
      description:
        'Opens the Claws in the Sand playtest dump companion pane to inspect live dumps, screenshots, and send bug reports to chat.',
      inputSchema: {
        reason: z.string().optional(),
      },
      _meta: {
        ui: {
          resourceUri: UI_RESOURCE_URI,
        },
        [RESOURCE_URI_META_KEY]: UI_RESOURCE_URI,
        'com.google.antigravity/ui': {
          entrypoints: [
            { type: 'aux_pane', title: 'Playtest Companion' },
            { type: 'global', title: 'Playtest Companion' },
          ],
        },
      },
    },
    async () => {
      const snapshot = await readLatestPlaytestDump(workspaceRoot, {
        includeScreenshotDataUrl: false,
        archiveLimit: 5,
      });

      return {
        content: [
          {
            type: 'text',
            text: snapshot.summaryText,
          },
        ],
        structuredContent: {
          hasDump: snapshot.hasDump,
          captureSequence: snapshot.captureSequence,
          sendSequence: snapshot.sendSequence,
          latestJsonAbsPath: snapshot.latestJsonAbsPath,
          latestPngAbsPath: snapshot.latestPngAbsPath,
        },
      };
    }
  );

  // App-only state polling tool (hidden from the model; includes PNG data URL under 4 MiB).
  server.registerTool(
    'claws_app_get_state',
    {
      title: 'Get Playtest Companion State',
      description: 'Reads the latest playtest dump, screenshot preview, and forwarded sequence.',
      inputSchema: {
        archiveLimit: z.number().int().min(1).max(20).optional(),
      },
      _meta: {
        ui: {
          resourceUri: UI_RESOURCE_URI,
          visibility: ['app'],
        },
        [RESOURCE_URI_META_KEY]: UI_RESOURCE_URI,
      },
    },
    async (args) => {
      const snapshot = await readLatestPlaytestDump(workspaceRoot, {
        includeScreenshotDataUrl: true,
        archiveLimit: args.archiveLimit ?? 8,
      });

      return {
        content: [{ type: 'text', text: snapshot.summaryText }],
        structuredContent: { ...snapshot },
      };
    }
  );

  // App-only cursor persistence tool so reloads do not re-send already forwarded dumps.
  server.registerTool(
    'claws_app_mark_forwarded',
    {
      title: 'Record Forwarded Dump',
      description: 'Stores the last sendSequence forwarded to chat across pane reloads.',
      inputSchema: {
        lastForwardedSendSeq: z.number().int().min(0),
        lastForwardedDumpId: z.string().nullable(),
      },
      _meta: {
        ui: {
          resourceUri: UI_RESOURCE_URI,
          visibility: ['app'],
        },
        [RESOURCE_URI_META_KEY]: UI_RESOURCE_URI,
      },
    },
    async (args) => {
      const nextState = await writeCompanionState(dumpsDir, {
        lastForwardedSendSeq: args.lastForwardedSendSeq,
        lastForwardedDumpId: args.lastForwardedDumpId,
      });
      return {
        content: [
          { type: 'text', text: `Recorded forwarded sequence #${nextState.lastForwardedSendSeq}` },
        ],
        structuredContent: { ...nextState },
      };
    }
  );

  // Model-callable tools for CLI / agent inspection outside or alongside the UI pane.
  server.registerTool(
    'get_latest_playtest_dump',
    {
      title: 'Get Latest Playtest Dump',
      description:
        'Reads playtest-dumps/latest.json (board state, settings, telemetry, localStorage, console errors) and optionally attaches the latest PNG screenshot.',
      inputSchema: {
        includeScreenshot: z.boolean().optional(),
      },
    },
    async (args) => {
      const includePng = args.includeScreenshot === true;
      const snapshot = await readLatestPlaytestDump(workspaceRoot, {
        includeScreenshotBase64: includePng,
      });

      const content: Array<
        { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string }
      > = [
        {
          type: 'text',
          text: snapshot.hasDump
            ? `${snapshot.summaryText}\n\n${JSON.stringify(snapshot.dump, null, 2)}`
            : snapshot.summaryText,
        },
      ];

      if (includePng && snapshot.screenshotBase64) {
        content.push({
          type: 'image',
          data: snapshot.screenshotBase64,
          mimeType: 'image/png',
        });
      }

      return { content };
    }
  );

  server.registerTool(
    'list_playtest_dumps',
    {
      title: 'List Playtest Dumps',
      description: 'Lists recent saved playtest dumps under playtest-dumps/.',
      inputSchema: {
        limit: z.number().int().min(1).max(30).optional(),
      },
    },
    async (args) => {
      const archives = await listArchivedDumps(dumpsDir, args.limit ?? 12);
      return {
        content: [
          {
            type: 'text',
            text:
              archives.length > 0
                ? JSON.stringify(archives, null, 2)
                : 'No archived playtest dumps found in playtest-dumps/.',
          },
        ],
      };
    }
  );

  return server;
}

async function main(): Promise<void> {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('[claws-playtest] MCP server failed to start:', err);
  process.exit(1);
});
