/**
 * Procedural Web Audio API sound generator for beach tic-tac-toe.
 * Zero external audio assets required; synthesized in real-time.
 */

import {
  createNoiseBuffer,
  playBallBounceSynth,
  playCatJumpSynth,
  playCatMeowSynth,
  playCatPurrSynth,
  playCatStepSynth,
  playConchNoteSynth,
  playCoronationFanfareSynth,
  playCrabSnapSynth,
  playDogBarkSynth,
  playEatBiteSynth,
  playRuneChimeSynth,
  playSandLandSynth,
  playShellTapSynth,
  playSparkleChime,
  playTideWaveSynth,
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
    playConchNoteSynth(ctx, this.getMasterOutput(), index);
  }

  public playShellTap(): void {
    const ctx = this.initContext();
    if (!ctx || this.isMuted) return;
    playShellTapSynth(ctx, this.getMasterOutput());
  }

  public playRuneChime(step = 0): void {
    const ctx = this.initContext();
    if (!ctx || this.isMuted) return;
    playRuneChimeSynth(ctx, this.getMasterOutput(), step);
  }

  public playCoronationFanfare(): void {
    const ctx = this.initContext();
    if (!ctx || this.isMuted) return;
    playCoronationFanfareSynth(ctx, this.getMasterOutput());
  }

  public playCatJump(isPounce = false): void {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;
    playCatJumpSynth(ctx, this.getMasterOutput(), isPounce);
  }

  public playSandLand(impactStrength = 0.6): void {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;
    playSandLandSynth(ctx, this.getMasterOutput(), impactStrength);
  }

  public playCatStep(isWading = false): void {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;
    playCatStepSynth(ctx, this.getMasterOutput(), isWading);
  }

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

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(isCat ? 1800 : 950, now);
    bandpass.Q.setValueAtTime(1.8, now);
    bandpass.frequency.exponentialRampToValueAtTime(isCat ? 2600 : 1300, now + duration * 0.6);
    bandpass.frequency.exponentialRampToValueAtTime(isCat ? 1200 : 700, now + duration);

    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0.01, now);
    gainNode.gain.linearRampToValueAtTime(isCat ? 0.35 : 0.45, now + 0.04);
    gainNode.gain.setValueAtTime(isCat ? 0.3 : 0.4, now + duration * 0.3);
    gainNode.gain.setValueAtTime(isCat ? 0.25 : 0.35, now + duration * 0.6);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration);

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
    playTideWaveSynth(ctx, this.getMasterOutput());
  }

  /**
   * Gentle magical sparkle when a souvenir is washed ashore by the tide
   */
  public playSouvenirAppear() {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];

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

      this.playSparkleChime(now + 0.1);
    } else if (type === 'kitten') {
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

  public playEatBite(species: 'cat' | 'dog', biteIndex: number) {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;
    playEatBiteSynth(ctx, this.getMasterOutput(), species, biteIndex);
  }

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

  public playCatMeow() {
    if (this.isMuted || !this.canPlayVocal('cat')) return;
    const ctx = this.initContext();
    if (!ctx) return;
    playCatMeowSynth(ctx, this.getMasterOutput());
  }

  public playCatPurr() {
    if (this.isMuted || !this.canPlayVocal('purr', 220)) return;
    const ctx = this.initContext();
    if (!ctx) return;
    playCatPurrSynth(ctx, this.getMasterOutput());
    this.playCatMeow();
  }

  public playCrabSnap() {
    if (this.isMuted || !this.canPlayVocal('crab', 160)) return;
    const ctx = this.initContext();
    if (!ctx) return;
    playCrabSnapSynth(ctx, this.getMasterOutput());
  }

  public playBallBounce() {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;
    playBallBounceSynth(ctx, this.getMasterOutput());
  }

  public playDogBark(timeOffset?: number) {
    if (this.isMuted) return;
    if (timeOffset === undefined && !this.canPlayVocal('dog')) return;
    const ctx = this.initContext();
    if (!ctx) return;
    playDogBarkSynth(ctx, this.getMasterOutput(), timeOffset);
  }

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
