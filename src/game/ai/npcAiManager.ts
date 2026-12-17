import type { NpcId } from '../worldProgress';
import {
  buildNpcSystemPrompt,
  getNpcFallbackReply,
  type NpcDialogueContext,
} from './npcFallbackBrain';
import { NPC_PERSONAS } from './npcPersonas';

export type AiWorkerStatus = 'idle' | 'warming' | 'ready' | 'fallback';

interface PendingRequest {
  resolve: (text: string | null) => void;
  timerId: number;
}

const GENERATION_TIMEOUT_MS = 4500;

/**
 * Manages the lazy-loaded Tiny-AI Web Worker after Free-Roam discovery,
 * guaranteeing instant deterministic fallback offline or on timeout with 0 console errors.
 */
export class NpcAiManager {
  private worker: Worker | null = null;
  private status: AiWorkerStatus = 'idle';
  private nextRequestId = 1;
  private readonly pending = new Map<number, PendingRequest>();
  private readonly statusListeners = new Set<(status: AiWorkerStatus) => void>();

  getStatus(): AiWorkerStatus {
    return this.status;
  }

  subscribeStatus(listener: (status: AiWorkerStatus) => void): () => void {
    this.statusListeners.add(listener);
    listener(this.status);
    return () => this.statusListeners.delete(listener);
  }

  private setStatus(next: AiWorkerStatus): void {
    if (this.status === next) return;
    this.status = next;
    for (const listener of this.statusListeners) {
      listener(next);
    }
  }

  /**
   * Lazily spawns and warms the Tiny-AI Web Worker (only after Free-Roam discovery).
   */
  warmup(): void {
    if (this.worker || this.status === 'fallback') return;
    if (typeof Worker === 'undefined') {
      this.setStatus('fallback');
      return;
    }

    try {
      this.setStatus('warming');
      const w = new Worker(new URL('./npcAiWorker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (
        event: MessageEvent<{
          type: string;
          status?: AiWorkerStatus;
          requestId?: number;
          text?: string | null;
        }>,
      ) => {
        const data = event.data;
        if (data.type === 'status' && data.status) {
          this.setStatus(data.status);
        } else if (data.type === 'reply' && typeof data.requestId === 'number') {
          const req = this.pending.get(data.requestId);
          if (req) {
            window.clearTimeout(req.timerId);
            this.pending.delete(data.requestId);
            req.resolve(data.text ?? null);
          }
        }
      };
      w.onerror = (e) => {
        e.preventDefault?.();
        this.setStatus('fallback');
        this.flushPendingWithNull();
      };
      this.worker = w;
      w.postMessage({ type: 'warmup' });
    } catch {
      this.setStatus('fallback');
    }
  }

  private flushPendingWithNull(): void {
    for (const [id, req] of this.pending.entries()) {
      window.clearTimeout(req.timerId);
      req.resolve(null);
      this.pending.delete(id);
    }
  }

  async askNpc(
    npcId: NpcId,
    userMessage: string,
    ctx: NpcDialogueContext,
  ): Promise<{ reply: string; source: 'ai' | 'fallback'; status: AiWorkerStatus }> {
    const fallbackReply = getNpcFallbackReply(npcId, userMessage, ctx);
    if (this.status !== 'ready' || !this.worker) {
      return { reply: fallbackReply, source: 'fallback', status: this.status };
    }

    const persona = NPC_PERSONAS[npcId];
    const systemPrompt = buildNpcSystemPrompt(persona, ctx);
    const requestId = this.nextRequestId++;

    const aiText = await new Promise<string | null>((resolve) => {
      const timerId = window.setTimeout(() => {
        this.pending.delete(requestId);
        resolve(null);
      }, GENERATION_TIMEOUT_MS);

      this.pending.set(requestId, { resolve, timerId });
      try {
        this.worker?.postMessage({
          type: 'generate',
          requestId,
          systemPrompt,
          userMessage,
        });
      } catch {
        window.clearTimeout(timerId);
        this.pending.delete(requestId);
        resolve(null);
      }
    });

    if (aiText && aiText.length > 0) {
      return { reply: aiText, source: 'ai', status: this.status };
    }
    return { reply: fallbackReply, source: 'fallback', status: this.status };
  }

  dispose(): void {
    this.flushPendingWithNull();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.statusListeners.clear();
  }
}

export const npcAiManager = new NpcAiManager();
