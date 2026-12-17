/// <reference lib="webworker" />

type WorkerInMessage =
  | { type: 'warmup' }
  | { type: 'generate'; requestId: number; systemPrompt: string; userMessage: string };

type TextGenPipeline = (
  messages: Array<{ role: string; content: string }>,
  options: Record<string, unknown>,
) => Promise<Array<{ generated_text?: Array<{ role?: string; content?: string }> | string }>>;

let generator: TextGenPipeline | null = null;
let initPromise: Promise<TextGenPipeline | null> | null = null;

function postStatus(status: 'warming' | 'ready' | 'fallback'): void {
  try {
    self.postMessage({ type: 'status', status });
  } catch {
    // Ignore worker channel errors silently
  }
}

self.addEventListener('error', (e) => {
  e.preventDefault();
  postStatus('fallback');
});

self.addEventListener('unhandledrejection', (e) => {
  e.preventDefault();
  postStatus('fallback');
});

async function ensureGenerator(): Promise<TextGenPipeline | null> {
  if (generator) return generator;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      postStatus('warming');
      const transformers = await import('@huggingface/transformers');
      const env = transformers.env as {
        allowLocalModels?: boolean;
        backends?: { onnx?: { wasm?: { numThreads?: number } } };
      };
      env.allowLocalModels = false;
      if (env.backends?.onnx?.wasm) {
        env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? 4 : 1;
      }

      const hasWebGpu = typeof navigator !== 'undefined' && 'gpu' in navigator;
      const modelId = 'HuggingFaceTB/SmolLM2-135M-Instruct';

      try {
        const pipe = await transformers.pipeline('text-generation', modelId, {
          dtype: 'q4',
          device: hasWebGpu ? 'webgpu' : 'wasm',
        });
        generator = pipe as unknown as TextGenPipeline;
        postStatus('ready');
        return generator;
      } catch {
        if (hasWebGpu) {
          const wasmPipe = await transformers.pipeline('text-generation', modelId, {
            dtype: 'q4',
            device: 'wasm',
          });
          generator = wasmPipe as unknown as TextGenPipeline;
          postStatus('ready');
          return generator;
        }
        postStatus('fallback');
        return null;
      }
    } catch {
      postStatus('fallback');
      return null;
    }
  })();

  return initPromise;
}

self.onmessage = async (event: MessageEvent<WorkerInMessage>) => {
  const msg = event.data;
  if (msg.type === 'warmup') {
    await ensureGenerator();
    return;
  }

  if (msg.type === 'generate') {
    try {
      const pipe = await ensureGenerator();
      if (!pipe) {
        self.postMessage({ type: 'reply', requestId: msg.requestId, text: null });
        return;
      }

      const out = await pipe(
        [
          { role: 'system', content: msg.systemPrompt },
          { role: 'user', content: msg.userMessage },
        ],
        {
          max_new_tokens: 55,
          temperature: 0.7,
          repetition_penalty: 1.15,
          do_sample: true,
        },
      );

      const first = out?.[0]?.generated_text;
      let text: string | null = null;
      if (Array.isArray(first)) {
        const last = first[first.length - 1];
        if (last && typeof last.content === 'string') {
          text = last.content.trim();
        }
      } else if (typeof first === 'string') {
        text = first.trim();
      }

      self.postMessage({ type: 'reply', requestId: msg.requestId, text: text || null });
    } catch {
      postStatus('fallback');
      self.postMessage({ type: 'reply', requestId: msg.requestId, text: null });
    }
  }
};
