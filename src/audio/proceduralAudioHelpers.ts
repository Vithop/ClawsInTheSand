/**
 * Procedural Web Audio synthesis helpers including Paul Kellet's 7-pole pink-noise generator.
 */

const pinkNoiseCache = new WeakMap<AudioContext, Map<number, AudioBuffer>>();

/**
 * Generates (and caches per AudioContext + duration) a smooth pink-noise AudioBuffer
 * using Paul Kellet's 7-pole IIR pink-noise filter.
 */
export function getPinkNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  let byDuration = pinkNoiseCache.get(ctx);
  if (!byDuration) {
    byDuration = new Map<number, AudioBuffer>();
    pinkNoiseCache.set(ctx, byDuration);
  }
  const key = Math.round(durationSec * 100);
  const existing = byDuration.get(key);
  if (existing) return existing;

  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const output = buffer.getChannelData(0);

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
    output[i] = Math.max(-1, Math.min(1, pink));
  }

  // Smooth loop crossfade on tail 2% so looped surf never clicks
  const fadeSamples = Math.min(Math.floor(length * 0.04), 2048);
  for (let i = 0; i < fadeSamples; i++) {
    const t = i / fadeSamples;
    output[length - fadeSamples + i] = output[length - fadeSamples + i] * (1 - t) + output[i] * t;
  }

  byDuration.set(key, buffer);
  return buffer;
}

export function scheduleTone(
  ctx: AudioContext,
  dest: AudioNode,
  opts: {
    type: OscillatorType;
    startFreq: number;
    endFreq?: number;
    midFreq?: number;
    duration: number;
    gain: number;
    delay?: number;
    attack?: number;
  },
): void {
  const now = ctx.currentTime + (opts.delay ?? 0);
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = opts.type;
  osc.frequency.setValueAtTime(opts.startFreq, now);
  if (opts.midFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, opts.midFreq),
      now + opts.duration * 0.45,
    );
  }
  if (opts.endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), now + opts.duration);
  }

  const attack = opts.attack ?? Math.min(0.012, opts.duration * 0.2);
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(opts.gain, now + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  osc.connect(env);
  env.connect(dest);
  osc.start(now);
  osc.stop(now + opts.duration + 0.02);
}

export function scheduleFilteredNoise(
  ctx: AudioContext,
  dest: AudioNode,
  opts: {
    duration: number;
    filterType: BiquadFilterType;
    startFreq: number;
    midFreq?: number;
    endFreq?: number;
    q?: number;
    gain: number;
    delay?: number;
  },
): void {
  const now = ctx.currentTime + (opts.delay ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = getPinkNoiseBuffer(ctx, Math.max(0.4, opts.duration + 0.1));

  const filter = ctx.createBiquadFilter();
  filter.type = opts.filterType;
  filter.Q.value = opts.q ?? 1.2;
  filter.frequency.setValueAtTime(opts.startFreq, now);
  if (opts.midFreq !== undefined) {
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(40, opts.midFreq),
      now + opts.duration * 0.45,
    );
  }
  if (opts.endFreq !== undefined) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endFreq), now + opts.duration);
  }

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(opts.gain, now + Math.min(0.03, opts.duration * 0.18));
  env.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  src.connect(filter);
  filter.connect(env);
  env.connect(dest);
  src.start(now);
  src.stop(now + opts.duration + 0.03);
}

export function scheduleArpeggio(
  ctx: AudioContext,
  dest: AudioNode,
  notesHz: readonly number[],
  opts: {
    type?: OscillatorType;
    stepSec: number;
    noteDuration: number;
    gain: number;
  },
): void {
  for (let i = 0; i < notesHz.length; i++) {
    scheduleTone(ctx, dest, {
      type: opts.type ?? 'triangle',
      startFreq: notesHz[i],
      duration: opts.noteDuration,
      gain: opts.gain,
      delay: i * opts.stepSec,
    });
  }
}
