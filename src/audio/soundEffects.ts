/**
 * Procedural Web Audio API sound generator for beach tic-tac-toe.
 * Zero external audio assets required; synthesized in real-time.
 */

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
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

  /**
   * Generates a buffer of white/pink noise for sand scraping and wave effects
   */
  private createNoiseBuffer(duration: number): AudioBuffer | null {
    const ctx = this.initContext();
    if (!ctx) return null;
    const sampleRate = ctx.sampleRate;
    const bufferSize = sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Pink noise filter approximation
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buffer;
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
    const ctx = this.ctx;
    if (!ctx) return;
    const chords = [880, 1108.73, 1318.51, 1760];
    chords.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime + idx * 0.05);

      gain.gain.setValueAtTime(0.12, startTime + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + idx * 0.05 + 0.4);

      osc.connect(gain);
      gain.connect(this.getMasterOutput());
      osc.start(startTime + idx * 0.05);
      osc.stop(startTime + idx * 0.05 + 0.4);
    });
  }

  /**
   * Cat meow vocoder simulation
   */
  public playCatMeow() {
    if (this.isMuted || !this.canPlayVocal('cat')) return;
    const ctx = this.initContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    // Frequency glide mimicking a friendly meow
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(820, now + 0.15);
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.4);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    osc.connect(gain);
    gain.connect(this.getMasterOutput());
    osc.start(now);
    osc.stop(now + 0.45);
  }

  /**
   * Warm feline purr + soft chirp when petting Whiskers or Whiskers' 3D paws
   */
  public playCatPurr() {
    if (this.isMuted || !this.canPlayVocal('purr', 220)) return;
    const ctx = this.initContext();
    if (!ctx) return;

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
    masterGain.connect(this.getMasterOutput());

    purrOsc.start(now);
    lfo.start(now);
    purrOsc.stop(now + 0.56);
    lfo.stop(now + 0.56);

    this.playCatMeow();
  }

  /**
   * Playful tiny shell/pincer double clack when clicking the beach crab
   */
  public playCrabSnap() {
    if (this.isMuted || !this.canPlayVocal('crab', 160)) return;
    const ctx = this.initContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [0, 0.09].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, now + offset);
      osc.frequency.exponentialRampToValueAtTime(420, now + offset + 0.045);

      gain.gain.setValueAtTime(0.15, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.055);

      osc.connect(gain);
      gain.connect(this.getMasterOutput());
      osc.start(now + offset);
      osc.stop(now + offset + 0.06);
    });
  }

  /**
   * Bouncy hollow rubber thump when clicking the 3D beach ball
   */
  public playBallBounce() {
    if (this.isMuted) return;
    const ctx = this.initContext();
    if (!ctx) return;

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
    gain.connect(this.getMasterOutput());
    osc.start(now);
    osc.stop(now + 0.25);
  }

  /**
   * Dog happy bark synthesis
   */
  public playDogBark(timeOffset?: number) {
    if (this.isMuted) return;
    if (timeOffset === undefined && !this.canPlayVocal('dog')) return;
    const ctx = this.initContext();
    if (!ctx) return;

    const now = timeOffset || ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(130, now + 0.14);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    // Subtle nasal bark rasp
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(450, now);
    filter.Q.setValueAtTime(2.0, now);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.getMasterOutput());

    osc.start(now);
    osc.stop(now + 0.16);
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
