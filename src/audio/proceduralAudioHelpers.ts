/**
 * Procedural audio synthesis helpers for noise generation and harmonic chimes.
 */

/**
 * Generates an AudioBuffer of filtered pink noise for sand scraping and ocean wave synthesis.
 */
export function createNoiseBuffer(ctx: AudioContext, duration: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const bufferSize = sampleRate * duration;
  const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0,
    b1 = 0,
    b2 = 0,
    b3 = 0,
    b4 = 0,
    b5 = 0,
    b6 = 0;

  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    // Pink noise filter approximation
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }
  return buffer;
}

/**
 * Shimmering sparkle chime arpeggio for souvenir appearances and bond milestones.
 */
export function playSparkleChime(
  ctx: AudioContext,
  masterOutput: AudioNode,
  startTime: number
): void {
  const chords = [880, 1108.73, 1318.51, 1760];
  chords.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime + idx * 0.05);

    gain.gain.setValueAtTime(0.12, startTime + idx * 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + idx * 0.05 + 0.4);

    osc.connect(gain);
    gain.connect(masterOutput);
    osc.start(startTime + idx * 0.05);
    osc.stop(startTime + idx * 0.05 + 0.4);
  });
}

const CONCH_FREQUENCIES = [392.0, 440.0, 523.25, 659.25];

/**
 * Warm hollow conch-shell horn tone for Sky Realm melody notes (indices 0..3).
 */
export function playConchHornNote(
  ctx: AudioContext,
  masterOutput: AudioNode,
  noteIndex: number
): void {
  const now = ctx.currentTime;
  const idx = Math.max(0, Math.min(CONCH_FREQUENCIES.length - 1, Math.trunc(noteIndex)));
  const freq = CONCH_FREQUENCIES[idx];

  const mainOsc = ctx.createOscillator();
  const harmOsc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  mainOsc.type = 'triangle';
  mainOsc.frequency.setValueAtTime(freq * 0.985, now);
  mainOsc.frequency.exponentialRampToValueAtTime(freq, now + 0.04);

  harmOsc.type = 'sine';
  harmOsc.frequency.setValueAtTime(freq * 2, now);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1450, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.24, now + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);

  mainOsc.connect(filter);
  harmOsc.connect(filter);
  filter.connect(gain);
  gain.connect(masterOutput);

  mainOsc.start(now);
  harmOsc.start(now);
  mainOsc.stop(now + 0.54);
  harmOsc.stop(now + 0.54);
}

/**
 * Ascending crystalline rune-socketing harmonic chime (sockets 1..5).
 */
export function playRuneSocketChime(
  ctx: AudioContext,
  masterOutput: AudioNode,
  socketNumber: number
): void {
  const now = ctx.currentTime;
  const roots = [523.25, 587.33, 659.25, 783.99, 1046.5];
  const idx = Math.max(0, Math.min(roots.length - 1, Math.trunc(socketNumber) - 1));
  const root = roots[idx];
  [root, root * 1.25, root * 1.5].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + i * 0.07);
    gain.gain.setValueAtTime(0.001, now + i * 0.07);
    gain.gain.linearRampToValueAtTime(0.18, now + i * 0.07 + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.55);
    osc.connect(gain);
    gain.connect(masterOutput);
    osc.start(now + i * 0.07);
    osc.stop(now + i * 0.07 + 0.58);
  });
}

/**
 * Majestic ascending fanfare for the Sunken Cat Kingdom Starlight Coronation.
 */
export function playCoronationArpeggio(ctx: AudioContext, masterOutput: AudioNode): void {
  const now = ctx.currentTime;
  const fanfare = [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51];
  fanfare.forEach((freq, idx) => {
    const t = now + idx * 0.11;
    const dur = idx === fanfare.length - 1 ? 1.1 : 0.48;
    const osc = ctx.createOscillator();
    const shimmer = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    shimmer.type = 'sine';
    shimmer.frequency.setValueAtTime(freq * 1.5, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.16, t + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    shimmer.connect(gain);
    gain.connect(masterOutput);
    osc.start(t);
    shimmer.start(t);
    osc.stop(t + dur + 0.02);
    shimmer.stop(t + dur + 0.02);
  });
}
