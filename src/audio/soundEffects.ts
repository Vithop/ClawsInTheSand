/**
 * Procedural Web Audio API sound generator for beach tic-tac-toe.
 * Zero external audio assets required; synthesized in real-time.
 */

import {
  createNoiseBuffer,
  playBallBounceSynth,
  playCatMeowSynth,
  playCatPurrSynth,
  playCrabSnapSynth,
  playDogBarkSynth,
  playSparkleChime,
} from './proceduralAudioHelpers';

class SoundManager {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;
  private masterGainNode: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private isAmbientPlaying: boolean = false;
  private lastVocalTime: Record<'cat' | 'purr' | 'dog' | 'crab', number> = {
    cat: 0,
    purr: 0,
    dog: 0,
    crab: 0,
  };

  private canPlayVocal(kind: 'cat' | 'purr' | 'dog' | 'crab', minGapMs = 180): boolean {
    const nowMs = Date.now();
    if (nowMs - this.lastVocalTime[kind] < minGapMs) return false;
    this.lastVocalTime[kind] = nowMs;
    return true;
  }

  private initContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.masterGainNode) {
      this.masterGainNode = this.ctx.createGain();
      this.masterGainNode.gain.setValueAtTime(this.isMuted ? 0 : 1.0, this.ctx.currentTime);
      this.masterGainNode.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private getMasterOutput(): AudioNode {
    this.initContext();
    return this.masterGainNode ?? this.ctx!.destination;
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    const ctx = this.initContext();
    if (this.masterGainNode && ctx) {
      this.masterGainNode.gain.setValueAtTime(this.isMuted ? 0 : 1.0, ctx.currentTime);
    }
    if (this.ambientGain && ctx) {
      this.ambientGain.gain.setValueAtTime(this.isMuted ? 0 : 0.06, ctx.currentTime);
    }
    return this.isMuted;
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public playButtonClick(): void {
    const ctx = this.initContext();
    if (!ctx || this.isMuted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.getMasterOutput());
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playConchNote(index: number): void {
    const ctx = this.initContext();
    if (!ctx || this.isMuted) return;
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
    gain.connect(this.getMasterOutput());
    osc.start(now);
    osc.stop(now + 0.44);
  }

  public playShellTap(): void {
    const ctx = this.initContext();
    if (!ctx || this.isMuted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.08);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.getMasterOutput());
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playRuneChime(step = 0): void {
    const ctx = this.initContext();
    if (!ctx || this.isMuted) return;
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
    gain.connect(this.getMasterOutput());
    osc.start(now);
    osc.stop(now + 0.58);
  }

  public playCoronationFanfare(): void {
    const ctx = this.initContext();
    if (!ctx || this.isMuted) return;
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
      gain.connect(this.getMasterOutput());
      osc.start(now);
      osc.stop(now + 0.68);
    });
  }

  /**
   * Generates a buffer of white/pink noise for sand scraping and wave effects
   */
  private createNoiseBuffer(duration: number): AudioBuffer | null {
    const ctx = this.initContext();
    if (!ctx) return null;
    return createNoiseBuffer(ctx, duration);
  }

  /**
   * Sound effect of paws scraping through coarse beach sand
   */
  public playPawScrape(isCat: boolean = true) {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;

    const duration = isCat ? 0.28 : 0.38;
    const noiseBuffer = this.createNoiseBuffer(duration);
    if (!noiseBuffer) return;

    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    // Dual bandpass filters to capture both grainy scratch and sand body resonance
    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(isCat ? 1800 : 950, now);
    bandpass.Q.setValueAtTime(1.8, now);
    bandpass.frequency.exponentialRampToValueAtTime(isCat ? 2600 : 1300, now + duration * 0.6);
    bandpass.frequency.exponentialRampToValueAtTime(isCat ? 1200 : 700, now + duration);

    // Friction grit modulation via gain tremolo
    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0.01, now);
    gainNode.gain.linearRampToValueAtTime(isCat ? 0.35 : 0.45, now + 0.04);
    // Micro-fluctuations mimicking sand particles scraping
    gainNode.gain.setValueAtTime(isCat ? 0.3 : 0.4, now + duration * 0.3);
    gainNode.gain.setValueAtTime(isCat ? 0.25 : 0.35, now + duration * 0.6);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

    // Light low-end thump for paw impact
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = isCat ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isCat ? 160 : 110, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.12);
    oscGain.gain.setValueAtTime(isCat ? 0.12 : 0.25, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(oscGain);
    oscGain.connect(this.getMasterOutput());
    noise.connect(bandpass);
    bandpass.connect(gainNode);
    gainNode.connect(this.getMasterOutput());

    noise.start(now);
    noise.stop(now + duration);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  /**
   * Sound of drawing the 3x3 board grid in the sand
   */
  public playDrawBoard() {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;

    for (let i = 0; i < 4; i++) {
      setTimeout(() => {
        this.playPawScrape(true);
      }, i * 110);
    }
  }

  /**
   * Incoming & receding ocean tide wave sound
   */
  public playTideWave() {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;

    const duration = 3.2;
    const noiseBuffer = this.createNoiseBuffer(duration);
    if (!noiseBuffer) return;

    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    // Filter to simulate ocean water surging forward and receding
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 1.4); // Surge peak
    filter.frequency.exponentialRampToValueAtTime(450, now + duration); // Recede

    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0.001, now);
    gainNode.gain.linearRampToValueAtTime(0.4, now + 1.2);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

    // Sizzling foam overlay
    const foamFilter = ctx.createBiquadFilter();
    foamFilter.type = 'highpass';
    foamFilter.frequency.setValueAtTime(2500, now);

    const foamGain = ctx.createGain();
    foamGain.gain.setValueAtTime(0.001, now);
    foamGain.gain.linearRampToValueAtTime(0.08, now + 1.5);
    foamGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.getMasterOutput());

    noise.connect(foamFilter);
    foamFilter.connect(foamGain);
    foamGain.connect(this.getMasterOutput());

    noise.start(now);
    noise.stop(now + duration);
  }

  /**
   * Gentle magical sparkle when a souvenir is washed ashore by the tide
   */
  public playSouvenirAppear() {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6 arpeggio

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);

      gain.gain.setValueAtTime(0.001, now + idx * 0.08);
      gain.gain.linearRampToValueAtTime(0.18, now + idx * 0.08 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.45);

      osc.connect(gain);
      gain.connect(this.getMasterOutput());

      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.45);
    });
  }

  /**
   * Sound effect when collecting the souvenir (Fish, Kitten, or Bone)
   */
  public playCollectItem(type: 'fish' | 'kitten' | 'bone') {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    if (type === 'fish') {
      // Satisfying fish snack sound: playful bite + joyful cat purr chirp
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.15);
      osc.frequency.exponentialRampToValueAtTime(1320, now + 0.3);

      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

      osc.connect(gain);
      gain.connect(this.getMasterOutput());
      osc.start(now);
      osc.stop(now + 0.35);

      // Sparkle chime
      this.playSparkleChime(now + 0.1);
    } else if (type === 'kitten') {
      // Kitten rescue: gentle affectionate kitten "mew" + heartwarming glockenspiel
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(650, now);
      osc.frequency.linearRampToValueAtTime(980, now + 0.14);
      osc.frequency.linearRampToValueAtTime(780, now + 0.32);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      osc.connect(gain);
      gain.connect(this.getMasterOutput());
      osc.start(now);
      osc.stop(now + 0.38);

      this.playSparkleChime(now + 0.08);
    } else {
      // Bone gifted to dog: happy pup double "woof-woof" + crisp crunch
      this.playDogBark(now);
      setTimeout(() => {
        this.playDogBark(now + 0.18);
      }, 160);
      this.playSparkleChime(now + 0.2);
    }
  }

  private playSparkleChime(startTime: number) {
    if (!this.ctx) return;
    playSparkleChime(this.ctx, this.getMasterOutput(), startTime);
  }

  /**
   * Procedural eating/nibbling/crunching bite sound effect for Cat or Dog
   */
  public playEatBite(species: 'cat' | 'dog', biteIndex: number) {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const pitchJitter = 1 + (biteIndex % 3) * 0.08;
    const noiseDuration = species === 'cat' ? 0.065 : 0.08;
    const noiseBuffer = this.createNoiseBuffer(noiseDuration);

    if (noiseBuffer) {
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
      noiseGain.connect(this.getMasterOutput());
      noise.start(now);
      noise.stop(now + noiseDuration);
    }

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
      oscGain.connect(this.getMasterOutput());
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
      oscGain.connect(this.getMasterOutput());
      osc.start(now);
      osc.stop(now + 0.065);
    }
  }

  /**
   * Happy completion sound after finishing the in-world eating animation
   */
  public playEatFinish(species: 'cat' | 'dog') {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    if (species === 'cat') {
      this.playCatPurr();
      this.playSparkleChime(now + 0.08);
    } else {
      this.playDogBark(now);
      this.playDogBark(now + 0.18);
      this.playSparkleChime(now + 0.2);
    }
  }

  /**
   * Cat meow vocoder simulation
   */
  public playCatMeow() {
    if (this.isMuted || !this.canPlayVocal('cat')) return;
    const ctx = this.initContext();
    if (!ctx) return;
    playCatMeowSynth(ctx, this.getMasterOutput());
  }

  /**
   * Warm feline purr + soft chirp when petting Taboon
   */
  public playCatPurr() {
    if (this.isMuted || !this.canPlayVocal('purr', 220)) return;
    const ctx = this.initContext();
    if (!ctx) return;
    playCatPurrSynth(ctx, this.getMasterOutput());
    this.playCatMeow();
  }

  /**
   * Playful tiny shell/pincer double clack when clicking the beach crab
   */
  public playCrabSnap() {
    if (this.isMuted || !this.canPlayVocal('crab', 160)) return;
    const ctx = this.initContext();
    if (!ctx) return;
    playCrabSnapSynth(ctx, this.getMasterOutput());
  }

  /**
   * Bouncy hollow rubber thump when clicking the 3D beach ball
   */
  public playBallBounce() {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;
    playBallBounceSynth(ctx, this.getMasterOutput());
  }

  /**
   * Dog happy bark synthesis
   */
  public playDogBark(timeOffset?: number) {
    if (this.isMuted) return;
    if (timeOffset === undefined && !this.canPlayVocal('dog')) return;
    const ctx = this.initContext();
    if (!ctx) return;
    playDogBarkSynth(ctx, this.getMasterOutput(), timeOffset);
  }

  /**
   * Start soft ambient beach waves
   */
  public startBeachAmbiance() {
    if (this.isAmbientPlaying) return;
    const ctx = this.initContext();
    if (!ctx) return;

    try {
      const buffer = this.createNoiseBuffer(5.0);
      if (!buffer) return;

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(350, ctx.currentTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(this.isMuted ? 0 : 0.06, ctx.currentTime);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.getMasterOutput());

      source.start();
      this.ambientSource = source;
      this.ambientGain = gain;
      this.isAmbientPlaying = true;
    } catch {
      // Handled gracefully if browser policy blocks autoplay before interaction
    }
  }
}

export const soundManager = new SoundManager();
