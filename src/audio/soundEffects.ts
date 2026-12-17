import { audioContextManager } from './audioContextManager';
import { coveMusic, type CoveMusicMood } from './coveMusicSequencer';
import {
  getPinkNoiseBuffer,
  scheduleArpeggio,
  scheduleFilteredNoise,
  scheduleTone,
} from './proceduralAudioHelpers';
import { spatialAudio, type SpatialVec3 } from './spatialAudioController';

export type SurfaceFoleyType = 'dry_sand' | 'wet_swash' | 'driftwood' | 'shell';
export type AudioCaptionListener = (caption: string) => void;

const VOCAL_COOLDOWNS_MS = {
  cat: 180,
  purr: 220,
  dog: 180,
  crab: 160,
} as const;

type VocalChannel = keyof typeof VOCAL_COOLDOWNS_MS;

const CONCH_CMAJ7_NOTES = [523.25, 659.25, 783.99, 987.77] as const;

/**
 * 100% Procedural Web Audio SFX Suite (all 19+ synthesized voices, ambient ocean surf,
 * vocal channel throttles, 3D spatial panning #91, and opt-in audio captions #98).
 */
class SoundEffectsEngine {
  private surfSource: AudioBufferSourceNode | null = null;
  private surfFilter: BiquadFilterNode | null = null;
  private surfGain: GainNode | null = null;
  private captionListener: AudioCaptionListener | null = null;
  private readonly lastVocalMs: Record<VocalChannel, number> = {
    cat: -1000,
    purr: -1000,
    dog: -1000,
    crab: -1000,
  };

  setCaptionListener(listener: AudioCaptionListener | null): void {
    this.captionListener = listener;
  }

  private emitCaption(text: string): void {
    this.captionListener?.(text);
  }

  unlock(): void {
    if (audioContextManager.unlock()) {
      this.startAmbientSurf();
      coveMusic.start();
    }
  }

  setMuted = (muted: boolean): void => audioContextManager.setMuted(muted);
  setPaused = (paused: boolean): void => audioContextManager.setPaused(paused);
  setSfxVolume = (vol: number): void => audioContextManager.setSfxVolume(vol);
  setMusicVolume = (vol: number): void => audioContextManager.setMusicVolume(vol);
  setMusicMood = (mood: CoveMusicMood): void => coveMusic.setMood(mood);
  setBoardThreatMusic = (hasThreat: boolean): void => coveMusic.setThreatActive(hasThreat);
  syncSpatialListener = (pos: SpatialVec3, forward: SpatialVec3, up: SpatialVec3): void =>
    spatialAudio.syncListener(pos, forward, up);

  /**
   * 1. Ambient Ocean Surf (5s looped pink noise -> 350Hz lowpass, gain 0.06, synced to wave crests).
   */
  startAmbientSurf(): void {
    if (this.surfSource) return;
    const ctx = audioContextManager.getContext();
    const bus = audioContextManager.getAmbientBus();
    if (!ctx || !bus) return;

    const src = ctx.createBufferSource();
    src.buffer = getPinkNoiseBuffer(ctx, 5.0);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 350;

    const gain = ctx.createGain();
    gain.gain.value = 0.06;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    src.start();

    this.surfSource = src;
    this.surfFilter = filter;
    this.surfGain = gain;
  }

  /**
   * Modulates ambient surf cutoff & gain slightly with rolling wave crest phase (#84).
   */
  syncSurfWithWave(crest01: number): void {
    if (!this.surfFilter || !this.surfGain) return;
    const ctx = audioContextManager.getContext();
    if (!ctx || ctx.state !== 'running') return;
    const c = Math.max(0, Math.min(1, crest01));
    this.surfFilter.frequency.setTargetAtTime(290 + c * 210, ctx.currentTime, 0.12);
    this.surfGain.gain.setTargetAtTime(0.045 + c * 0.032, ctx.currentTime, 0.12);
  }

  private canTriggerVocal(channel: VocalChannel): boolean {
    const now = performance.now();
    if (now - this.lastVocalMs[channel] < VOCAL_COOLDOWNS_MS[channel]) {
      return false;
    }
    this.lastVocalMs[channel] = now;
    return true;
  }

  private ready(worldPos?: SpatialVec3): { ctx: AudioContext; dest: AudioNode } | null {
    const ctx = audioContextManager.unlock();
    const dest = spatialAudio.resolveDestination(worldPos);
    if (!ctx || !dest) return null;
    return { ctx, dest };
  }

  /** 2. UI Click (sine 420 -> 240Hz, 0.045s). */
  playUiClick(): void {
    const r = this.ready();
    if (!r) return;
    scheduleTone(r.ctx, r.dest, {
      type: 'sine',
      startFreq: 420,
      endFreq: 240,
      duration: 0.045,
      gain: 0.16,
    });
  }

  /** 3. Paw Sand Scrape (bandpass pink noise cat 1800->2600->1200 / dog 950->1300->700 + low thud). */
  playPawSandScrape(player: 'cat' | 'dog', worldPos?: SpatialVec3): void {
    const r = this.ready(worldPos);
    if (!r) return;
    const isCat = player === 'cat';
    scheduleFilteredNoise(r.ctx, r.dest, {
      duration: isCat ? 0.24 : 0.2,
      filterType: 'bandpass',
      startFreq: isCat ? 1800 : 950,
      midFreq: isCat ? 2600 : 1300,
      endFreq: isCat ? 1200 : 700,
      q: 1.8,
      gain: 0.26,
    });
    scheduleTone(r.ctx, r.dest, {
      type: 'sine',
      startFreq: isCat ? 135 : 105,
      endFreq: 52,
      duration: 0.11,
      gain: 0.14,
    });
    this.emitCaption(isCat ? '[Claws rake sand]' : '[Paw stamps sand]');
  }

  /** 4. Draw Board (4 staggered sand scrapes). */
  playDrawBoard(): void {
    const r = this.ready();
    if (!r) return;
    for (let i = 0; i < 4; i++) {
      scheduleFilteredNoise(r.ctx, r.dest, {
        duration: 0.18,
        filterType: 'bandpass',
        startFreq: 1400 + i * 110,
        endFreq: 950,
        gain: 0.18,
        delay: i * 0.11,
      });
    }
    this.emitCaption('[New board carved in sand]');
  }

  /** 5. Tide Wave (3.2s lowpass 220->1400->450Hz + 2500Hz foam highpass). */
  playTideWave(): void {
    const r = this.ready({ x: 0, y: 0.2, z: -2.2 });
    if (!r) return;
    scheduleFilteredNoise(r.ctx, r.dest, {
      duration: 3.2,
      filterType: 'lowpass',
      startFreq: 220,
      midFreq: 1400,
      endFreq: 450,
      q: 0.9,
      gain: 0.34,
    });
    scheduleFilteredNoise(r.ctx, r.dest, {
      duration: 2.6,
      filterType: 'highpass',
      startFreq: 2500,
      endFreq: 1800,
      gain: 0.08,
      delay: 0.25,
    });
    this.emitCaption('[Wave rolling in]');
  }

  /** 6. Souvenir Appear (C-major arpeggio [523.25, 659.25, 783.99, 1046.5]Hz). */
  playSouvenirAppear(): void {
    const r = this.ready({ x: 0, y: 0.2, z: -0.2 });
    if (!r) return;
    scheduleArpeggio(r.ctx, r.dest, [523.25, 659.25, 783.99, 1046.5], {
      type: 'triangle',
      stepSec: 0.075,
      noteDuration: 0.32,
      gain: 0.18,
    });
    this.emitCaption('[Souvenir washes ashore]');
  }

  /** 7. Sparkle Chime (A-major [880, 1108.73, 1318.51, 1760]Hz). */
  playSparkleChime(): void {
    const r = this.ready();
    if (!r) return;
    scheduleArpeggio(r.ctx, r.dest, [880, 1108.73, 1318.51, 1760], {
      type: 'sine',
      stepSec: 0.06,
      noteDuration: 0.28,
      gain: 0.14,
    });
  }

  /** 8. Collect Item (fish chirp / kitten mew / bone double bark). */
  playCollectItem(type: 'fish' | 'kitten' | 'bone'): void {
    if (type === 'fish') {
      this.playSparkleChime();
      this.emitCaption('[Collected fish souvenir]');
    } else if (type === 'kitten') {
      this.playCatMeow();
      this.emitCaption('[Kitten scampers free!]');
    } else {
      this.playDogBark({ x: 0, y: 0.5, z: -1.34 });
      window.setTimeout(() => this.playDogBark({ x: 0, y: 0.5, z: -1.34 }), 210);
      this.emitCaption('[Buster chomps bone]');
    }
  }

  /** 9. Eat Bite & Finish (pitch-jittered crunch + body osc). */
  playEatBite(isFinish = false): void {
    const r = this.ready();
    if (!r) return;
    const jitter = 0.88 + Math.random() * 0.24;
    scheduleFilteredNoise(r.ctx, r.dest, {
      duration: isFinish ? 0.16 : 0.1,
      filterType: 'bandpass',
      startFreq: 1600 * jitter,
      endFreq: 750 * jitter,
      gain: 0.22,
    });
    scheduleTone(r.ctx, r.dest, {
      type: 'triangle',
      startFreq: (isFinish ? 340 : 210) * jitter,
      endFreq: isFinish ? 520 : 120,
      duration: isFinish ? 0.18 : 0.09,
      gain: 0.14,
    });
  }

  /** 10. Cat Meow (sine 520->820->560Hz). */
  playCatMeow(worldPos?: SpatialVec3): void {
    if (!this.canTriggerVocal('cat')) return;
    const r = this.ready(worldPos);
    if (!r) return;
    scheduleTone(r.ctx, r.dest, {
      type: 'sine',
      startFreq: 520,
      midFreq: 820,
      endFreq: 560,
      duration: 0.34,
      gain: 0.18,
    });
    this.emitCaption('[Taboon meows]');
  }

  /** 11. Cat Purr (115Hz triangle AM-modulated by 24Hz LFO + chained meow). */
  playCatPurr(chainMeow = true): void {
    if (!this.canTriggerVocal('purr')) return;
    const r = this.ready();
    if (!r) return;
    const now = r.ctx.currentTime;
    const carrier = r.ctx.createOscillator();
    carrier.type = 'triangle';
    carrier.frequency.setValueAtTime(115, now);

    const lfo = r.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(24, now);
    const lfoGain = r.ctx.createGain();
    lfoGain.gain.value = 0.08;

    const amp = r.ctx.createGain();
    amp.gain.setValueAtTime(0.001, now);
    amp.gain.linearRampToValueAtTime(0.14, now + 0.08);
    amp.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

    lfo.connect(lfoGain);
    lfoGain.connect(amp.gain);
    carrier.connect(amp);
    amp.connect(r.dest);
    carrier.start(now);
    lfo.start(now);
    carrier.stop(now + 0.68);
    lfo.stop(now + 0.68);
    this.emitCaption('[Taboon purrs happily]');

    if (chainMeow) {
      window.setTimeout(() => this.playCatMeow(), 260);
    }
  }

  /** 12. Dog Bark (triangle 260->130Hz through 450Hz bandpass). */
  playDogBark(worldPos?: SpatialVec3): void {
    if (!this.canTriggerVocal('dog')) return;
    const r = this.ready(worldPos);
    if (!r) return;
    const now = r.ctx.currentTime;
    const osc = r.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(130, now + 0.16);

    const filter = r.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 450;
    filter.Q.value = 1.4;

    const env = r.ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.32, now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(filter);
    filter.connect(env);
    env.connect(r.dest);
    osc.start(now);
    osc.stop(now + 0.2);
    this.emitCaption('[Buster barks happily]');
  }

  /** 13. Crab Snap (double clack 920->420Hz). */
  playCrabSnap(worldPos?: SpatialVec3): void {
    if (!this.canTriggerVocal('crab')) return;
    const r = this.ready(worldPos);
    if (!r) return;
    for (const delay of [0, 0.08]) {
      scheduleTone(r.ctx, r.dest, {
        type: 'square',
        startFreq: 920,
        endFreq: 420,
        duration: 0.045,
        gain: 0.11,
        delay,
      });
    }
    this.emitCaption('[Crab snaps claws]');
  }

  /** 14. Beach Ball Bounce (sine 190->340->150Hz). */
  playBeachBallBounce(worldPos?: SpatialVec3): void {
    const r = this.ready(worldPos);
    if (!r) return;
    scheduleTone(r.ctx, r.dest, {
      type: 'sine',
      startFreq: 190,
      midFreq: 340,
      endFreq: 150,
      duration: 0.22,
      gain: 0.2,
    });
    this.emitCaption('[Beach ball bounces]');
  }

  /** 15. Conch Note (Cmaj7 triangle [523.25, 659.25, 783.99, 987.77]Hz). */
  playConchNote(index: number, worldPos?: SpatialVec3): void {
    const r = this.ready(worldPos);
    if (!r) return;
    const freq = CONCH_CMAJ7_NOTES[((index % 4) + 4) % 4];
    scheduleTone(r.ctx, r.dest, {
      type: 'triangle',
      startFreq: freq,
      endFreq: freq * 1.006,
      duration: 0.42,
      gain: 0.22,
    });
  }

  /** 16. Shell Tap (320->160Hz). */
  playShellTap(worldPos?: SpatialVec3): void {
    const r = this.ready(worldPos);
    if (!r) return;
    scheduleTone(r.ctx, r.dest, {
      type: 'triangle',
      startFreq: 320,
      endFreq: 160,
      duration: 0.08,
      gain: 0.18,
    });
  }

  /** 17. Rune Socket Chime (587.33 * 1.122^step fifth sweep). */
  playRuneChime(step: number): void {
    const r = this.ready();
    if (!r) return;
    const base = 587.33 * Math.pow(1.122, Math.max(0, step));
    scheduleTone(r.ctx, r.dest, { type: 'sine', startFreq: base, duration: 0.55, gain: 0.18 });
    scheduleTone(r.ctx, r.dest, {
      type: 'triangle',
      startFreq: base * 1.5,
      duration: 0.6,
      gain: 0.12,
      delay: 0.06,
    });
    this.emitCaption('[Shell Rune chimes]');
  }

  /** 18. Coronation Fanfare. */
  playCoronationFanfare(): void {
    const r = this.ready();
    if (!r) return;
    scheduleArpeggio(r.ctx, r.dest, [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98], {
      type: 'triangle',
      stepSec: 0.11,
      noteDuration: 0.72,
      gain: 0.22,
    });
    this.emitCaption('[Royal Coronation Fanfare!]');
  }

  /** 19. FP Jump/Pounce, Sand Landing & Surface Foley Variety (#93). */
  playFpJump(isPounce = false): void {
    const r = this.ready();
    if (!r) return;
    scheduleTone(r.ctx, r.dest, {
      type: 'sine',
      startFreq: isPounce ? 220 : 180,
      endFreq: isPounce ? 540 : 340,
      duration: isPounce ? 0.18 : 0.12,
      gain: 0.15,
    });
  }

  playSurfaceFoley(surface: SurfaceFoleyType, worldPos?: SpatialVec3): void {
    const r = this.ready(worldPos);
    if (!r) return;
    if (surface === 'wet_swash') {
      scheduleFilteredNoise(r.ctx, r.dest, {
        duration: 0.12,
        filterType: 'bandpass',
        startFreq: 1200,
        endFreq: 2100,
        gain: 0.14,
      });
    } else if (surface === 'driftwood') {
      scheduleTone(r.ctx, r.dest, {
        type: 'triangle',
        startFreq: 240,
        endFreq: 140,
        duration: 0.07,
        gain: 0.16,
      });
    } else if (surface === 'shell') {
      scheduleTone(r.ctx, r.dest, {
        type: 'sine',
        startFreq: 1480,
        endFreq: 980,
        duration: 0.06,
        gain: 0.11,
      });
    } else {
      scheduleFilteredNoise(r.ctx, r.dest, {
        duration: 0.09,
        filterType: 'lowpass',
        startFreq: 900,
        endFreq: 420,
        gain: 0.12,
      });
    }
  }
}

export const soundEffects = new SoundEffectsEngine();
