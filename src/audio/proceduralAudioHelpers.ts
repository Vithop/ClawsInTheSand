/**
 * Procedural audio synthesis helpers for noise generation, chimes, animal vocals,
 * tide waves, eating bites, and first-person feline jump/landing cues.
 */

/**
 * Generates an AudioBuffer of filtered pink noise for sand scraping and ocean wave synthesis.
 */
export function createNoiseBuffer(ctx: AudioContext, duration: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const bufferSize = Math.max(1, Math.floor(sampleRate * duration));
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

/**
 * Incoming & receding ocean tide wave sound with sizzling foam overlay.
 */
export function playTideWaveSynth(ctx: AudioContext, masterOutput: AudioNode): void {
  const duration = 3.2;
  const noiseBuffer = createNoiseBuffer(ctx, duration);
  const now = ctx.currentTime;
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(220, now);
  filter.frequency.exponentialRampToValueAtTime(1400, now + 1.4);
  filter.frequency.exponentialRampToValueAtTime(450, now + duration);

  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(0.001, now);
  gainNode.gain.linearRampToValueAtTime(0.4, now + 1.2);
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

  const foamFilter = ctx.createBiquadFilter();
  foamFilter.type = 'highpass';
  foamFilter.frequency.setValueAtTime(2500, now);

  const foamGain = ctx.createGain();
  foamGain.gain.setValueAtTime(0.001, now);
  foamGain.gain.linearRampToValueAtTime(0.08, now + 1.5);
  foamGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  noise.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(masterOutput);

  noise.connect(foamFilter);
  foamFilter.connect(foamGain);
  foamGain.connect(masterOutput);

  noise.start(now);
  noise.stop(now + duration);
}

/**
 * Procedural eating/nibbling/crunching bite sound effect for Cat or Dog.
 */
export function playEatBiteSynth(
  ctx: AudioContext,
  masterOutput: AudioNode,
  species: 'cat' | 'dog',
  biteIndex: number
): void {
  const now = ctx.currentTime;
  const pitchJitter = 1 + (biteIndex % 3) * 0.08;
  const noiseDuration = species === 'cat' ? 0.065 : 0.08;
  const noiseBuffer = createNoiseBuffer(ctx, noiseDuration);

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = species === 'cat' ? 'bandpass' : 'highpass';
  filter.frequency.setValueAtTime((species === 'cat' ? 1250 : 2100) * pitchJitter, now);
  if (species === 'cat') {
    filter.Q.setValueAtTime(2.2, now);
  }

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.001, now);
  noiseGain.gain.linearRampToValueAtTime(species === 'cat' ? 0.2 : 0.34, now + 0.01);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + noiseDuration);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(masterOutput);
  noise.start(now);
  noise.stop(now + noiseDuration);

  const osc = ctx.createOscillator();
  const oscGain = ctx.createGain();
  if (species === 'cat') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(380 * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(560 * pitchJitter, now + 0.065);
    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.linearRampToValueAtTime(0.14, now + 0.012);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(oscGain);
    oscGain.connect(masterOutput);
    osc.start(now);
    osc.stop(now + 0.08);
  } else {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(175 * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(82, now + 0.055);
    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.linearRampToValueAtTime(0.24, now + 0.008);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(oscGain);
    oscGain.connect(masterOutput);
    osc.start(now);
    osc.stop(now + 0.065);
  }
}

/**
 * Breezy feline hop whoosh or springy charged-pounce leap cue.
 */
export function playCatJumpSynth(
  ctx: AudioContext,
  masterOutput: AudioNode,
  isPounce: boolean
): void {
  const now = ctx.currentTime;
  const dur = isPounce ? 0.19 : 0.13;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = isPounce ? 'triangle' : 'sine';
  osc.frequency.setValueAtTime(isPounce ? 185 : 220, now);
  osc.frequency.exponentialRampToValueAtTime(isPounce ? 560 : 440, now + dur);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(isPounce ? 0.16 : 0.1, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

  osc.connect(gain);
  gain.connect(masterOutput);
  osc.start(now);
  osc.stop(now + dur + 0.01);

  const noiseDur = isPounce ? 0.12 : 0.065;
  const noise = ctx.createBufferSource();
  noise.buffer = createNoiseBuffer(ctx, noiseDur);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(isPounce ? 1150 : 1400, now);
  filter.frequency.exponentialRampToValueAtTime(isPounce ? 2300 : 1900, now + noiseDur);
  filter.Q.setValueAtTime(1.6, now);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.001, now);
  noiseGain.gain.linearRampToValueAtTime(isPounce ? 0.18 : 0.08, now + 0.015);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + noiseDur);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(masterOutput);
  noise.start(now);
  noise.stop(now + noiseDur);
}

/**
 * Cushioned sandy landing thump + soft granular sand puff scaled by impact strength.
 */
export function playSandLandSynth(
  ctx: AudioContext,
  masterOutput: AudioNode,
  impactStrength: number
): void {
  const now = ctx.currentTime;
  const s = Math.max(0.2, Math.min(1, impactStrength));

  const osc = ctx.createOscillator();
  const oscGain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(118, now);
  osc.frequency.exponentialRampToValueAtTime(44, now + 0.095);
  oscGain.gain.setValueAtTime(0.001, now);
  oscGain.gain.linearRampToValueAtTime(0.08 + 0.12 * s, now + 0.01);
  oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
  osc.connect(oscGain);
  oscGain.connect(masterOutput);
  osc.start(now);
  osc.stop(now + 0.11);

  const noiseDur = 0.12;
  const noise = ctx.createBufferSource();
  noise.buffer = createNoiseBuffer(ctx, noiseDur);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(980, now);
  filter.frequency.exponentialRampToValueAtTime(560, now + noiseDur);
  filter.Q.setValueAtTime(1.4, now);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.001, now);
  noiseGain.gain.linearRampToValueAtTime(0.09 + 0.14 * s, now + 0.018);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + noiseDur);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(masterOutput);
  noise.start(now);
  noise.stop(now + noiseDur);
}

/**
 * Cat meow vocoder synthesis.
 */
export function playCatMeowSynth(ctx: AudioContext, masterOutput: AudioNode): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(820, now + 0.15);
  osc.frequency.exponentialRampToValueAtTime(560, now + 0.4);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.24, now + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

  osc.connect(gain);
  gain.connect(masterOutput);
  osc.start(now);
  osc.stop(now + 0.45);
}

/**
 * Warm feline purr LFO synth used when petting Taboon.
 */
export function playCatPurrSynth(ctx: AudioContext, masterOutput: AudioNode): void {
  const now = ctx.currentTime;
  const purrOsc = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const masterGain = ctx.createGain();

  purrOsc.type = 'triangle';
  purrOsc.frequency.setValueAtTime(115, now);

  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(24, now);
  lfoGain.gain.setValueAtTime(0.07, now);

  masterGain.gain.setValueAtTime(0.001, now);
  masterGain.gain.linearRampToValueAtTime(0.16, now + 0.08);
  masterGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

  lfo.connect(lfoGain);
  lfoGain.connect(masterGain.gain);
  purrOsc.connect(masterGain);
  masterGain.connect(masterOutput);

  purrOsc.start(now);
  lfo.start(now);
  purrOsc.stop(now + 0.56);
  lfo.stop(now + 0.56);
}

/**
 * Playful tiny shell/pincer double clack when clicking the beach crab.
 */
export function playCrabSnapSynth(ctx: AudioContext, masterOutput: AudioNode): void {
  const now = ctx.currentTime;
  for (const offset of [0, 0.09]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now + offset);
    osc.frequency.exponentialRampToValueAtTime(420, now + offset + 0.045);

    gain.gain.setValueAtTime(0.15, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.055);

    osc.connect(gain);
    gain.connect(masterOutput);
    osc.start(now + offset);
    osc.stop(now + offset + 0.06);
  }
}

/**
 * Bouncy hollow rubber thump when clicking the 3D beach ball.
 */
export function playBallBounceSynth(ctx: AudioContext, masterOutput: AudioNode): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(190, now);
  osc.frequency.exponentialRampToValueAtTime(340, now + 0.08);
  osc.frequency.exponentialRampToValueAtTime(150, now + 0.22);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.22, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

  osc.connect(gain);
  gain.connect(masterOutput);
  osc.start(now);
  osc.stop(now + 0.25);
}

/**
 * Dog happy bark synthesis.
 */
export function playDogBarkSynth(
  ctx: AudioContext,
  masterOutput: AudioNode,
  timeOffset?: number
): void {
  const now = timeOffset || ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(260, now);
  osc.frequency.exponentialRampToValueAtTime(130, now + 0.14);

  gain.gain.setValueAtTime(0.3, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(450, now);
  filter.Q.setValueAtTime(2.0, now);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(masterOutput);

  osc.start(now);
  osc.stop(now + 0.16);
}

export function playConchNoteSynth(
  ctx: AudioContext,
  masterOutput: AudioNode,
  index: number
): void {
  const freqs = [523.25, 659.25, 783.99, 987.77];
  const freq = freqs[index % freqs.length];
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.14, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
  osc.connect(gain);
  gain.connect(masterOutput);
  osc.start(now);
  osc.stop(now + 0.44);
}

export function playShellTapSynth(ctx: AudioContext, masterOutput: AudioNode): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(320, now);
  osc.frequency.exponentialRampToValueAtTime(160, now + 0.08);
  gain.gain.setValueAtTime(0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  osc.connect(gain);
  gain.connect(masterOutput);
  osc.start(now);
  osc.stop(now + 0.1);
}

export function playRuneChimeSynth(ctx: AudioContext, masterOutput: AudioNode, step: number): void {
  const base = 587.33 * Math.pow(1.122, step);
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(base, now);
  osc.frequency.exponentialRampToValueAtTime(base * 1.5, now + 0.35);
  gain.gain.setValueAtTime(0.15, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
  osc.connect(gain);
  gain.connect(masterOutput);
  osc.start(now);
  osc.stop(now + 0.58);
}

/**
 * Soft sandy paw-pat or coastal surf splash cue during feline walking and wading.
 */
export function playCatStepSynth(
  ctx: AudioContext,
  masterOutput: AudioNode,
  isWading: boolean
): void {
  const now = ctx.currentTime;
  const dur = isWading ? 0.11 : 0.055;
  const noise = ctx.createBufferSource();
  noise.buffer = createNoiseBuffer(ctx, dur);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(isWading ? 1650 : 980, now);
  filter.frequency.exponentialRampToValueAtTime(isWading ? 2400 : 620, now + dur);
  filter.Q.setValueAtTime(isWading ? 1.3 : 1.9, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(isWading ? 0.075 : 0.045, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(masterOutput);
  noise.start(now);
  noise.stop(now + dur);
}

export function playCoronationFanfareSynth(ctx: AudioContext, masterOutput: AudioNode): void {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => {
    const now = ctx.currentTime + i * 0.14;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc.connect(gain);
    gain.connect(masterOutput);
    osc.start(now);
    osc.stop(now + 0.68);
  });
}
