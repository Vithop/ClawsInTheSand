import { type NpcId, type WorldProgressState } from '../worldProgress';
import { generateFallbackNpcReply } from './npcFallbackBrain';
import { buildNpcSystemPrompt } from './npcPersonas';

export type NpcAiStatus = 'idle' | 'loading' | 'ready' | 'fallback';

export interface NpcAiSnapshot {
  status: NpcAiStatus;
  backend: 'webgpu' | 'wasm' | 'fallback';
  progress: number;
  detail: string;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

const GENERATE_TIMEOUT_MS = 6500;

function isSmallMobileTouchDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const minDim = Math.min(window.innerWidth || 999, window.innerHeight || 999);
  return navigator.maxTouchPoints > 0 && minDim < 640;
}

class NpcAiManager {
  private worker: Worker | null = null;
  private listeners = new Set<(snap: NpcAiSnapshot) => void>();
  private nextRequestId = 1;
  private pending = new Map<
    number,
    { resolve: (text: string | null) => void; timer: ReturnType<typeof setTimeout> }
  >();

  private snapshot: NpcAiSnapshot = {
    status: 'idle',
    backend: 'fallback',
    progress: 0,
    detail: 'Instant Island Brain',
  };

  public getSnapshot = (): NpcAiSnapshot => {
    return this.snapshot;
  };

  public subscribe = (listener: (snap: NpcAiSnapshot) => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private setSnapshot(next: Partial<NpcAiSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...next };
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }

  private ensureWorker(): Worker | null {
    if (typeof window === 'undefined' || typeof Worker === 'undefined') return null;
    if (isSmallMobileTouchDevice()) {
      this.setSnapshot({
        status: 'fallback',
        backend: 'fallback',
        progress: 100,
        detail: 'Instant Brain (Mobile)',
      });
      return null;
    }
    if (this.worker) return this.worker;

    try {
      const worker = new Worker(new URL('./npcAiWorker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (event: MessageEvent) => {
        const data = event.data;
        if (!data) return;
        if (data.type === 'status') {
          this.setSnapshot({
            status: data.status,
            backend: data.backend,
            progress: typeof data.progress === 'number' ? data.progress : this.snapshot.progress,
            detail: data.detail ?? this.snapshot.detail,
          });
        } else if (data.type === 'result') {
          const entry = this.pending.get(data.requestId);
          if (entry) {
            clearTimeout(entry.timer);
            this.pending.delete(data.requestId);
            entry.resolve(typeof data.text === 'string' ? data.text : null);
          }
        } else if (data.type === 'error') {
          const entry = this.pending.get(data.requestId);
          if (entry) {
            clearTimeout(entry.timer);
            this.pending.delete(data.requestId);
            entry.resolve(null);
          }
        }
      };
      worker.onerror = () => {
        this.setSnapshot({
          status: 'fallback',
          backend: 'fallback',
          detail: 'Instant Island Brain',
        });
        for (const [, entry] of this.pending) {
          clearTimeout(entry.timer);
          entry.resolve(null);
        }
        this.pending.clear();
      };
      this.worker = worker;
      return worker;
    } catch {
      this.setSnapshot({
        status: 'fallback',
        backend: 'fallback',
        detail: 'Instant Island Brain',
      });
      return null;
    }
  }

  /**
   * Lazily warms up SmolLM2-135M ONLY after Free-Roam discovery (never on Tic-Tac-Toe title/Round 1,
   * and skipping small mobile touch devices to protect RAM/battery).
   */
  public warmUpAfterDiscovery(hasDiscoveredExploration: boolean): void {
    if (!hasDiscoveredExploration) return;
    if (this.snapshot.status === 'loading' || this.snapshot.status === 'ready') return;
    const worker = this.ensureWorker();
    if (!worker) return;
    this.setSnapshot({ status: 'loading', detail: 'Waking Island AI...' });
    worker.postMessage({ type: 'warmup' });
  }

  public async generateReply(
    npcId: NpcId,
    userMessage: string,
    history: ChatTurn[],
    worldState: WorldProgressState
  ): Promise<{ text: string; source: 'tiny-ai' | 'fallback' }> {
    const fallback = generateFallbackNpcReply(npcId, userMessage, worldState);

    if (this.snapshot.status !== 'ready' || !this.worker) {
      // Trigger lazy warmup if discovered while still responding instantly via fallback brain
      if (worldState.hasDiscoveredExploration && this.snapshot.status === 'idle') {
        this.warmUpAfterDiscovery(true);
      }
      return { text: fallback, source: 'fallback' };
    }

    const systemPrompt = buildNpcSystemPrompt(npcId, worldState);
    const requestId = this.nextRequestId++;

    const workerReply = await new Promise<string | null>((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId);
        resolve(null);
      }, GENERATE_TIMEOUT_MS);

      this.pending.set(requestId, { resolve, timer });
      try {
        this.worker?.postMessage({
          type: 'generate',
          requestId,
          systemPrompt,
          history: history.slice(-4),
          userMessage,
        });
      } catch {
        clearTimeout(timer);
        this.pending.delete(requestId);
        resolve(null);
      }
    });

    if (workerReply && workerReply.trim().length > 2) {
      return { text: workerReply.trim(), source: 'tiny-ai' };
    }
    return { text: fallback, source: 'fallback' };
  }
}

export const npcAiManager = new NpcAiManager();
