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
