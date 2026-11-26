import { type TimeOfDay } from '../../threeJSAssets/environment/beachEnvironment';
import { type NpcId, type WorldProgressState } from '../worldProgress';
import { generateFallbackNpcReply } from './npcFallbackBrain';
import { buildNpcSystemPrompt } from './npcPersonas';

export type AiEngineStatus = 'idle' | 'warming' | 'ready' | 'fallback';

interface PendingRequest {
  resolve: (text: string) => void;
  timer: number;
  fallbackText: string;
}

/**
 * Manages the lazy-loaded local SmolLM2 Web Worker with instant fallback guarantees.
 */
class NpcAiManager {
  private worker: Worker | null = null;
  private status: AiEngineStatus = 'idle';
  private nextId = 1;
  private readonly pending = new Map<number, PendingRequest>();
  private readonly listeners = new Set<(status: AiEngineStatus) => void>();

  public getStatus(): AiEngineStatus {
    return this.status;
  }

  public subscribeStatus(cb: (status: AiEngineStatus) => void): () => void {
    this.listeners.add(cb);
    cb(this.status);
    return () => this.listeners.delete(cb);
  }

  private setStatus(next: AiEngineStatus): void {
    if (this.status === next) return;
    this.status = next;
    for (const cb of this.listeners) cb(next);
  }

  /**
   * Lazily starts the Tiny-AI Web Worker only after Free-Roam discovery.
   */
  public warmup(): void {
    if (this.worker || typeof Worker === 'undefined') return;
    try {
      this.setStatus('warming');
      this.worker = new Worker(new URL('./npcAiWorker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (event: MessageEvent) => {
        const msg = event.data as
          { type: 'status'; status: AiEngineStatus } | { type: 'reply'; id: number; text: string };
        if (msg.type === 'status') {
          this.setStatus(msg.status);
        } else if (msg.type === 'reply') {
          const req = this.pending.get(msg.id);
          if (!req) return;
          window.clearTimeout(req.timer);
          this.pending.delete(msg.id);
          req.resolve(msg.text.trim() || req.fallbackText);
        }
      };
      this.worker.onerror = () => {
        this.setStatus('fallback');
      };
      this.worker.postMessage({ type: 'warmup' });
    } catch {
      this.setStatus('fallback');
    }
  }

  public async generateReply(
    npcId: NpcId,
    userMessage: string,
    progress: WorldProgressState,
    timeOfDay: TimeOfDay
  ): Promise<string> {
    const fallbackText = generateFallbackNpcReply(npcId, userMessage, progress, timeOfDay);
    if (!this.worker || this.status !== 'ready') {
      return fallbackText;
    }

    const id = this.nextId++;
    const systemPrompt = buildNpcSystemPrompt(npcId, progress, timeOfDay);

    return new Promise<string>((resolve) => {
      const timer = window.setTimeout(() => {
        this.pending.delete(id);
        resolve(fallbackText);
      }, 4500);

      this.pending.set(id, { resolve, timer, fallbackText });
      this.worker?.postMessage({
        type: 'generate',
        id,
        systemPrompt,
        userMessage,
      });
    });
  }
}

export const npcAiManager = new NpcAiManager();
