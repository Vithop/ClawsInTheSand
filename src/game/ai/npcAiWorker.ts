/// <reference lib="webworker" />
import { env, pipeline } from '@huggingface/transformers';

type TextGenPipeline = (
  messages: Array<{ role: 'system' | 'user'; content: string }>,
  options: {
    max_new_tokens: number;
    temperature: number;
    do_sample: boolean;
    repetition_penalty: number;
  }
) => Promise<Array<{ generated_text: Array<{ role: string; content: string }> | string }>>;

let generatorPromise: Promise<TextGenPipeline> | null = null;

async function ensureGenerator(): Promise<TextGenPipeline> {
  if (generatorPromise) return generatorPromise;

  generatorPromise = (async () => {
    env.allowLocalModels = false;
    if (env.backends?.onnx?.wasm) {
      env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? 4 : 1;
    }
    const hasWebGpu = typeof navigator !== 'undefined' && 'gpu' in navigator;
    const pipe = await pipeline('text-generation', 'HuggingFaceTB/SmolLM2-135M-Instruct', {
      dtype: 'q4',
      device: hasWebGpu ? 'webgpu' : 'wasm',
    });
    return pipe as unknown as TextGenPipeline;
  })();

  return generatorPromise;
}

self.onmessage = async (event: MessageEvent) => {
  const data = event.data as
    | { type: 'warmup' }
    | { type: 'generate'; id: number; systemPrompt: string; userMessage: string };

  if (data.type === 'warmup') {
    try {
      await ensureGenerator();
      self.postMessage({ type: 'status', status: 'ready' });
    } catch {
      self.postMessage({ type: 'status', status: 'fallback' });
    }
    return;
  }

  if (data.type === 'generate') {
    try {
      const gen = await ensureGenerator();
      const out = await gen(
        [
          { role: 'system', content: data.systemPrompt },
          { role: 'user', content: data.userMessage },
        ],
        {
          max_new_tokens: 55,
          temperature: 0.7,
          do_sample: true,
          repetition_penalty: 1.15,
        }
      );
      const generated = out?.[0]?.generated_text;
      let text = '';
      if (Array.isArray(generated)) {
        const last = generated[generated.length - 1];
        text = typeof last?.content === 'string' ? last.content.trim() : '';
      } else if (typeof generated === 'string') {
        text = generated.trim();
      }
      self.postMessage({ type: 'reply', id: data.id, text });
    } catch {
      self.postMessage({ type: 'reply', id: data.id, text: '' });
    }
  }
};
