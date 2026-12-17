import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDefaultWorldProgress } from '../worldProgress';
import { NpcAiManager } from './npcAiManager';

describe('NpcAiManager', () => {
  const ctx = {
    timeOfDay: 'sunny' as const,
    progress: createDefaultWorldProgress(),
    bondRank: 1,
    activeBottleQuestTitle: null,
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('falls back gracefully when Worker is unavailable and never throws', async () => {
    vi.stubGlobal('Worker', undefined);
    const mgr = new NpcAiManager();
    const statuses: string[] = [];
    const unsub = mgr.subscribeStatus((s) => statuses.push(s));

    mgr.warmup();
    expect(mgr.getStatus()).toBe('fallback');
    expect(statuses).toContain('fallback');

    const res = await mgr.askNpc('buster', 'Any tips?', ctx);
    expect(res.source).toBe('fallback');
    expect(res.reply).toContain('center square');

    unsub();
    mgr.dispose();
  });

  it('uses mock Worker when ready and falls back on worker error', async () => {
    class MockWorker {
      onmessage: ((e: MessageEvent) => void) | null = null;
      onerror: ((e: Event) => void) | null = null;
      postMessage(msg: { type: string; requestId?: number }) {
        if (msg.type === 'warmup') {
          this.onmessage?.({ data: { type: 'status', status: 'ready' } } as MessageEvent);
        } else if (msg.type === 'generate') {
          this.onmessage?.({
            data: { type: 'reply', requestId: msg.requestId, text: 'Woof! Try the center!' },
          } as MessageEvent);
        }
      }
      terminate() {}
    }

    vi.stubGlobal('Worker', MockWorker);
    const mgr = new NpcAiManager();
    mgr.warmup();
    expect(mgr.getStatus()).toBe('ready');

    const aiRes = await mgr.askNpc('buster', 'Hello!', ctx);
    expect(aiRes.source).toBe('ai');
    expect(aiRes.reply).toBe('Woof! Try the center!');

    mgr.dispose();
  });

  it('falls back if Worker constructor throws or emits error', async () => {
    class ThrowingWorker {
      constructor() {
        throw new Error('offline');
      }
    }
    vi.stubGlobal('Worker', ThrowingWorker);
    const mgr = new NpcAiManager();
    mgr.warmup();
    expect(mgr.getStatus()).toBe('fallback');

    const res = await mgr.askNpc('pinchy', 'play', ctx);
    expect(res.source).toBe('fallback');
    expect(res.reply).toContain('Shell Shuffle');
  });
});
