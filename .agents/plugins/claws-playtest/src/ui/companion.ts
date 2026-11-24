import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
  type McpUiHostContext,
} from '@modelcontextprotocol/ext-apps/app-with-deps';
import { z } from 'zod';

interface ArchivedDump {
  dumpId: string;
  capturedAt: string;
  playtesterNote: string;
  activeScreen: string;
  gameOutcome: string;
  currentTurn: string;
  jsonPath: string;
}

interface CompanionStateSnapshot {
  hasDump: boolean;
  workspaceRoot: string;
  dump: Record<string, unknown> | null;
  summaryText: string;
  captureSequence: number;
  sendSequence: number;
  sentForThisDump: boolean;
  sendRequestedAt: string | null;
  screenshotDataUrl: string | null;
  companionState: {
    lastForwardedSendSeq: number;
    lastForwardedDumpId: string | null;
  };
  archives: ArchivedDump[];
  latestJsonAbsPath: string;
  latestPngAbsPath: string | null;
}

type ViewTab = 'summary' | 'storage' | 'json' | 'history';

const POLL_INTERVAL_MS = 1250;
const AuxPaneResultSchema = z.object({ isError: z.boolean().optional() }).passthrough();

const app = new App({ name: 'Claws Playtest Companion', version: '1.0.0' }, {});

let latestState: CompanionStateSnapshot | null = null;
let activeTab: ViewTab = 'summary';
let autoSendOnSave = true;
let autoSendEveryCapture = false;
let baselineInitialized = false;
let seenSendSeq = 0;
let seenCaptureSeq = 0;
let isSending = false;
let isPolling = false;
let statusMessage = 'Connecting to MCP server...';
let pollTimer: number | null = null;

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
}

function applyContext(ctx?: McpUiHostContext): void {
  if (!ctx) return;
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
}

function getCapabilities() {
  const caps = app.getHostCapabilities();
  return {
    canMessage: Boolean(caps?.message),
    canUpdateContext: Boolean(caps?.updateModelContext),
  };
}

function buildChatMessage(snapshot: CompanionStateSnapshot, extraPrompt: string): string {
  const lines = [
    `Please inspect the latest Claws in the Sand playtest dump (${String(snapshot.dump?.dumpId ?? 'latest')}).`,
    snapshot.summaryText,
  ];
  if (extraPrompt.trim()) {
    lines.push(`Additional context: ${extraPrompt.trim()}`);
  }
  lines.push('Read playtest-dumps/latest.json and playtest-dumps/latest.png to investigate.');
  return lines.join('\n\n');
}

function formatTabContent(snapshot: CompanionStateSnapshot | null): string {
  if (!snapshot || !snapshot.hasDump || !snapshot.dump) {
    return (
      snapshot?.summaryText ??
      'Waiting for a dump. Click 🐞 (or Shift+D / F9) in http://localhost:3000.'
    );
  }

  if (activeTab === 'summary') {
    return snapshot.summaryText;
  }
  if (activeTab === 'storage') {
    const storage = snapshot.dump.storage ?? {};
    return JSON.stringify(storage, null, 2);
  }
  if (activeTab === 'history') {
    if (snapshot.archives.length === 0) return 'No archived dumps yet.';
    return snapshot.archives
      .map(
        (item) =>
          `${item.dumpId} | ${item.activeScreen} | ${item.gameOutcome} | ${item.playtesterNote || '(no note)'}`
      )
      .join('\n');
  }
  return JSON.stringify(snapshot.dump, null, 2);
}

function render(): void {
  const { canMessage, canUpdateContext } = getCapabilities();

  const statusBadge = byId<HTMLSpanElement>('status-badge');
  statusBadge.textContent = statusMessage;
  statusBadge.className = latestState?.hasDump ? 'badge badge-ok' : 'badge badge-warn';

  const capBanner = byId<HTMLDivElement>('capability-banner');
  const messageControls = byId<HTMLDivElement>('message-controls');
  if (canMessage) {
    capBanner.classList.add('hidden');
    messageControls.classList.remove('hidden');
  } else {
    capBanner.classList.remove('hidden');
    messageControls.classList.add('hidden');
  }

  const sendBtn = byId<HTMLButtonElement>('send-chat-btn');
  sendBtn.disabled = isSending || !latestState?.hasDump;
  sendBtn.textContent = isSending ? 'Sending...' : 'Send Latest Dump to Chat';

  const contextBtn = byId<HTMLButtonElement>('attach-context-btn');
  contextBtn.classList.toggle('hidden', !canUpdateContext);
  contextBtn.disabled = !latestState?.hasDump;

  const openFileBtn = byId<HTMLButtonElement>('open-json-btn');
  openFileBtn.disabled = !latestState?.hasDump;

  const metaEl = byId<HTMLDivElement>('dump-meta');
  const noteEl = byId<HTMLDivElement>('dump-note');
  const imgEl = byId<HTMLImageElement>('preview-img');
  const emptyPreview = byId<HTMLDivElement>('preview-empty');

  if (latestState?.hasDump && latestState.dump) {
    const dumpId = String(latestState.dump.dumpId ?? 'unknown');
    metaEl.textContent = `${dumpId} · capture #${latestState.captureSequence} · send #${latestState.sendSequence}`;
    const note =
      typeof latestState.dump.playtesterNote === 'string' ? latestState.dump.playtesterNote : '';
    noteEl.textContent = note ? `Note: ${note}` : 'No playtester note attached.';
    if (latestState.screenshotDataUrl) {
      imgEl.src = latestState.screenshotDataUrl;
      imgEl.classList.remove('hidden');
      emptyPreview.classList.add('hidden');
    } else {
      imgEl.removeAttribute('src');
      imgEl.classList.add('hidden');
      emptyPreview.classList.remove('hidden');
    }
  } else {
    metaEl.textContent = 'No dump captured yet';
    noteEl.textContent = 'Click 🐞 or press Shift+D / F9 in http://localhost:3000.';
    imgEl.removeAttribute('src');
    imgEl.classList.add('hidden');
    emptyPreview.classList.remove('hidden');
  }

  document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === activeTab);
  });

  byId<HTMLPreElement>('detail-pre').textContent = formatTabContent(latestState);
}

async function sendSnapshotToConversation(
  snapshot: CompanionStateSnapshot,
  extraPrompt: string,
  origin: 'manual' | 'auto'
): Promise<void> {
  if (isSending || !snapshot.hasDump) return;
  const { canMessage } = getCapabilities();
  if (!canMessage) return;

  isSending = true;
  render();
  try {
    const text = buildChatMessage(snapshot, extraPrompt);
    const result = await app.sendMessage({
      role: 'user',
      content: [{ type: 'text', text }],
    });
    if (result?.isError) {
      statusMessage = 'Host rejected sendMessage';
      return;
    }

    const dumpId = typeof snapshot.dump?.dumpId === 'string' ? snapshot.dump.dumpId : null;
    seenSendSeq = Math.max(seenSendSeq, snapshot.sendSequence);
    seenCaptureSeq = Math.max(seenCaptureSeq, snapshot.captureSequence);

    await app.callServerTool({
      name: 'claws_app_mark_forwarded',
      arguments: {
        lastForwardedSendSeq: seenSendSeq,
        lastForwardedDumpId: dumpId,
      },
    });
    statusMessage =
      origin === 'auto'
        ? `Auto-sent dump #${snapshot.sendSequence || snapshot.captureSequence} to chat`
        : `Sent ${dumpId ?? 'latest dump'} to chat`;
  } catch (err) {
    statusMessage = err instanceof Error ? `Send failed: ${err.message}` : 'Failed to send message';
  } finally {
    isSending = false;
    render();
  }
}

async function refreshState(): Promise<void> {
  if (isPolling) return;
  isPolling = true;
  try {
    const result = await app.callServerTool({
      name: 'claws_app_get_state',
      arguments: { archiveLimit: 10 },
    });
    if (result.isError || !result.structuredContent) {
      statusMessage = 'Unable to read playtest-dumps/';
      render();
      return;
    }

    const snapshot = result.structuredContent as unknown as CompanionStateSnapshot;
    latestState = snapshot;

    if (!baselineInitialized) {
      baselineInitialized = true;
      seenSendSeq = Math.max(
        snapshot.companionState?.lastForwardedSendSeq ?? 0,
        snapshot.sendSequence
      );
      seenCaptureSeq = snapshot.captureSequence;
      statusMessage = snapshot.hasDump ? 'Ready (latest dump loaded)' : 'Watching playtest-dumps/';
      render();
      return;
    }

    const { canMessage } = getCapabilities();
    const hasNewExplicitSend =
      autoSendOnSave && snapshot.sendSequence > seenSendSeq && snapshot.hasDump;
    const hasNewCapture =
      autoSendEveryCapture && snapshot.captureSequence > seenCaptureSeq && snapshot.hasDump;

    seenCaptureSeq = Math.max(seenCaptureSeq, snapshot.captureSequence);

    if (canMessage && (hasNewExplicitSend || hasNewCapture)) {
      const extraInput = byId<HTMLTextAreaElement>('extra-note-input');
      await sendSnapshotToConversation(snapshot, extraInput.value, 'auto');
    } else {
      if (
        snapshot.hasDump &&
        !statusMessage.startsWith('Auto-sent') &&
        !statusMessage.startsWith('Sent')
      ) {
        statusMessage = 'Dump synced';
      }
      render();
    }
  } catch (err) {
    statusMessage = err instanceof Error ? err.message : 'Poll failed';
    render();
  } finally {
    isPolling = false;
  }
}

function scheduleNextPoll(): void {
  if (pollTimer !== null) window.clearTimeout(pollTimer);
  pollTimer = window.setTimeout(() => {
    void refreshState().finally(scheduleNextPoll);
  }, POLL_INTERVAL_MS);
}

function wireEvents(): void {
  byId<HTMLInputElement>('auto-send-save').addEventListener('change', (e) => {
    autoSendOnSave = (e.target as HTMLInputElement).checked;
  });

  byId<HTMLInputElement>('auto-send-capture').addEventListener('change', (e) => {
    autoSendEveryCapture = (e.target as HTMLInputElement).checked;
  });

  byId<HTMLButtonElement>('refresh-btn').addEventListener('click', () => {
    void refreshState();
  });

  byId<HTMLButtonElement>('send-chat-btn').addEventListener('click', () => {
    if (!latestState?.hasDump) return;
    const extraInput = byId<HTMLTextAreaElement>('extra-note-input');
    void sendSnapshotToConversation(latestState, extraInput.value, 'manual');
  });

  byId<HTMLButtonElement>('attach-context-btn').addEventListener('click', () => {
    if (!latestState?.hasDump) return;
    const extraInput = byId<HTMLTextAreaElement>('extra-note-input');
    const text = buildChatMessage(latestState, extraInput.value);
    void app
      .updateModelContext({
        content: [{ type: 'text', text }],
      })
      .then(() => {
        statusMessage = 'Attached dump to next message context';
        render();
      })
      .catch((err) => {
        statusMessage = err instanceof Error ? err.message : 'Context update failed';
        render();
      });
  });

  byId<HTMLButtonElement>('open-json-btn').addEventListener('click', () => {
    if (!latestState?.latestJsonAbsPath) return;
    const normalized = latestState.latestJsonAbsPath.replace(/\\/g, '/').replace(/^\/+/, '');
    void app
      .request(
        {
          method: 'com.google.antigravity/toggle-aux-pane',
          params: { tabType: 'fileView', uri: `file:///${normalized}` },
        },
        AuxPaneResultSchema
      )
      .catch(() => {
        statusMessage = 'File preview unavailable on this host view';
        render();
      });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = (btn.dataset.tab as ViewTab) || 'summary';
      render();
    });
  });
}

async function boot(): Promise<void> {
  wireEvents();

  app.ontoolinput = () => {
    statusMessage = 'Loading companion...';
    render();
  };

  app.ontoolresult = () => {
    void refreshState();
  };

  app.onhostcontextchanged = (ctx) => {
    applyContext(ctx);
  };

  await app.connect();
  applyContext(app.getHostContext());
  render();
  await refreshState();
  scheduleNextPoll();
}

void boot();
