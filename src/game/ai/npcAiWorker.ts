import { env, pipeline, type TextGenerationPipeline } from '@huggingface/transformers';

const MODEL_ID = 'HuggingFaceTB/SmolLM2-135M-Instruct';

type WorkerRequest =
  | { type: 'warmup' }
  | {
      type: 'generate';
      requestId: number;
      systemPrompt: string;
      history: Array<{ role: 'user' | 'assistant'; content: string }>;
      userMessage: string;
    };

type WorkerResponse =
  | {
      type: 'status';
      status: 'loading' | 'ready' | 'fallback';
      backend: 'webgpu' | 'wasm' | 'fallback';
      progress?: number;
      detail?: string;
    }
  | {
      type: 'result';
      requestId: number;
      text: string;
      backend: 'webgpu' | 'wasm';
    }
  | {
      type: 'error';
      requestId: number;
      error: string;
    };

let generatorPromise: Promise<TextGenerationPipeline | null> | null = null;
let activeBackend: 'webgpu' | 'wasm' | 'fallback' = 'fallback';

function postWorkerMessage(msg: WorkerResponse): void {
  self.postMessage(msg);
}

async function detectWebGpuAvailable(): Promise<boolean> {
  try {
    const nav = self.navigator as Navigator & {
      gpu?: { requestAdapter?: () => Promise<unknown | null> };
    };
    if (!nav?.gpu?.requestAdapter) return false;
    const adapter = await nav.gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

async function ensureGenerator(): Promise<TextGenerationPipeline | null> {
  if (generatorPromise) return generatorPromise;

  generatorPromise = (async () => {
    env.allowLocalModels = false;
    env.useBrowserCache = true;
    if (env.backends.onnx?.wasm) {
      env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? 4 : 1;
    }

    const hasWebGpu = await detectWebGpuAvailable();
    const preferredOrder: Array<'webgpu' | 'wasm'> = hasWebGpu ? ['webgpu', 'wasm'] : ['wasm'];

    postWorkerMessage({
      type: 'status',
      status: 'loading',
      backend: preferredOrder[0],
      progress: 0,
      detail: `Loading SmolLM2-135M (${preferredOrder[0].toUpperCase()})...`,
    });

    for (const device of preferredOrder) {
      try {
        const pipe = await pipeline('text-generation', MODEL_ID, {
          dtype: 'q4',
          device,
          progress_callback: (info) => {
            if (info && typeof info === 'object' && 'progress' in info) {
              const pct = Math.round(Number((info as { progress?: number }).progress ?? 0));
              postWorkerMessage({
                type: 'status',
                status: 'loading',
                backend: device,
                progress: Number.isFinite(pct) ? pct : 0,
              });
            }
          },
        });
        activeBackend = device;
        postWorkerMessage({
          type: 'status',
          status: 'ready',
          backend: device,
          progress: 100,
          detail: `Tiny-AI Ready (${device.toUpperCase()})`,
        });
        return pipe;
      } catch (err) {
        if (device === preferredOrder[preferredOrder.length - 1]) {
          activeBackend = 'fallback';
          postWorkerMessage({
            type: 'status',
            status: 'fallback',
            backend: 'fallback',
            detail: err instanceof Error ? err.message : 'Model unavailable; using island brain',
          });
        }
      }
    }
    return null;
  })();

  return generatorPromise;
}

self.addEventListener('message', async (event: MessageEvent<WorkerRequest>) => {
  const data = event.data;
  if (!data) return;

  if (data.type === 'warmup') {
    await ensureGenerator();
    return;
  }

  if (data.type === 'generate') {
    try {
      const pipe = await ensureGenerator();
      if (!pipe || activeBackend === 'fallback') {
        postWorkerMessage({
          type: 'error',
          requestId: data.requestId,
          error: 'Model not loaded',
        });
        return;
      }

      const recentHistory = data.history.slice(-4);
      const messages = [
        { role: 'system' as const, content: data.systemPrompt },
        ...recentHistory,
        { role: 'user' as const, content: data.userMessage },
      ];

      const output = await pipe(messages, {
        max_new_tokens: 72,
        do_sample: true,
        temperature: 0.72,
        top_p: 0.9,
        repetition_penalty: 1.15,
      });

      let replyText = '';
      if (Array.isArray(output) && output.length > 0) {
        const first = output[0] as { generated_text?: unknown };
        if (Array.isArray(first.generated_text)) {
          const lastMsg = first.generated_text[first.generated_text.length - 1] as {
            content?: string;
          };
          replyText = String(lastMsg?.content ?? '').trim();
        } else if (typeof first.generated_text === 'string') {
          replyText = first.generated_text.trim();
        }
      }

      if (!replyText) {
        postWorkerMessage({
          type: 'error',
          requestId: data.requestId,
          error: 'Empty generation',
        });
        return;
      }

      postWorkerMessage({
        type: 'result',
        requestId: data.requestId,
        text: replyText.slice(0, 280),
        backend: activeBackend,
      });
    } catch (err) {
      postWorkerMessage({
        type: 'error',
        requestId: data.requestId,
        error: err instanceof Error ? err.message : 'Generation error',
      });
    }
  }
});
