import { audioContextManager } from './audioContextManager';
import { scheduleTone } from './proceduralAudioHelpers';

export type CoveMusicMood = 'sunny' | 'sunset' | 'starlight';

// Warm C-major / A-minor coastal pentatonic frequencies
const SUNNY_KALIMBA_SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
const SUNSET_UKULELE_SCALE = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
const STARLIGHT_PAD_NOTES = [261.63, 329.63, 392.0, 493.88, 587.33];
const THREAT_MARIMBA_NOTES = [329.63, 392.0, 440.0, 523.25];

/**
 * Dynamic Procedural Cove Music Sequencer (#92):
 * Lightweight pentatonic Web Audio sequencer with 3 adaptive layers:
 * - Warm kalimba/ukulele plucks during Sunny/Sunset exploration
 * - Rhythmic marimba pulse when a board 2-in-a-row threat is active
 * - Soft glassy ambient pads under Starlight
 */
export class CoveMusicSequencer {
  private timerId: number | null = null;
  private stepIndex = 0;
  private mood: CoveMusicMood = 'sunny';
  private threatActive = false;
  private isPlaying = false;

  start(): void {
    if (this.isPlaying || typeof window === 'undefined') return;
    this.isPlaying = true;
    this.timerId = window.setInterval(() => this.tick(), 460);
  }

  stop(): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  setMood(mood: CoveMusicMood): void {
    this.mood = mood;
  }

  setThreatActive(active: boolean): void {
    this.threatActive = active;
  }

  private tick(): void {
    if (!this.isPlaying) return;
    if (audioContextManager.getMuted() || audioContextManager.getMusicVolume() <= 0.005) {
      return;
    }
    const ctx = audioContextManager.getContext();
    const bus = audioContextManager.getMusicBus();
    if (!ctx || !bus || ctx.state !== 'running') return;

    const step = this.stepIndex++;

    if (this.mood === 'starlight') {
      // Soft glassy slow ambient pads every 4 steps
      if (step % 4 === 0) {
        const root = STARLIGHT_PAD_NOTES[(step / 4) % STARLIGHT_PAD_NOTES.length];
        scheduleTone(ctx, bus, {
          type: 'sine',
          startFreq: root,
          duration: 2.1,
          gain: 0.085,
          attack: 0.45,
        });
        scheduleTone(ctx, bus, {
          type: 'triangle',
          startFreq: root * 1.5,
          duration: 1.8,
          gain: 0.032,
          attack: 0.5,
        });
      }
      return;
    }

    // Rhythmic marimba pulse layer when a 2-in-a-row board threat is live
    if (this.threatActive && step % 2 === 0) {
      const mFreq = THREAT_MARIMBA_NOTES[(step / 2) % THREAT_MARIMBA_NOTES.length];
      scheduleTone(ctx, bus, {
        type: 'triangle',
        startFreq: mFreq,
        endFreq: mFreq * 0.99,
        duration: 0.16,
        gain: 0.075,
        attack: 0.008,
      });
    }

    // Gentle pentatonic kalimba / ukulele melodic pattern
    const pattern = [0, -1, 2, 4, -1, 3, 2, -1, 1, -1, 3, 5, -1, 4, 2, 0];
    const noteIdx = pattern[step % pattern.length];
    if (noteIdx >= 0) {
      const scale = this.mood === 'sunset' ? SUNSET_UKULELE_SCALE : SUNNY_KALIMBA_SCALE;
      const freq = scale[noteIdx % scale.length];
      scheduleTone(ctx, bus, {
        type: 'triangle',
        startFreq: freq,
        duration: 0.42,
        gain: 0.068,
        attack: 0.008,
      });
      // Soft harmonic sparkle overtone
      scheduleTone(ctx, bus, {
        type: 'sine',
        startFreq: freq * 2,
        duration: 0.24,
        gain: 0.022,
        attack: 0.01,
      });
    }
  }
}

export const coveMusic = new CoveMusicSequencer();
