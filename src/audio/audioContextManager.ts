/**
 * Shared Web Audio API context & master gain bus manager.
 * Lazily unlocks on first user gesture and safely no-ops in non-WebAudio environments.
 */
export class AudioContextManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;

  private isMuted = false;
  private isPaused = false;
  private sfxVolume = 0.8;
  private musicVolume = 0.45;

  getContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      const sfx = ctx.createGain();
      const music = ctx.createGain();
      const ambient = ctx.createGain();

      sfx.connect(master);
      music.connect(master);
      ambient.connect(master);
      master.connect(ctx.destination);

      this.ctx = ctx;
      this.masterGain = master;
      this.sfxGain = sfx;
      this.musicGain = music;
      this.ambientGain = ambient;
      this.syncGains();
      return ctx;
    } catch {
      return null;
    }
  }

  unlock(): AudioContext | null {
    const ctx = this.getContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {
        // Autoplay policy will unlock on next pointer/key gesture
      });
    }
    return ctx;
  }

  getSfxBus(): GainNode | null {
    this.getContext();
    return this.sfxGain;
  }

  getMusicBus(): GainNode | null {
    this.getContext();
    return this.musicGain;
  }

  getAmbientBus(): GainNode | null {
    this.getContext();
    return this.ambientGain;
  }

  getMasterBus(): GainNode | null {
    this.getContext();
    return this.masterGain;
  }

  setMuted(muted: boolean): void {
    this.isMuted = muted;
    this.syncGains();
  }

  getMuted(): boolean {
    return this.isMuted;
  }

  /**
   * Diegetic pause audio dip (#97): softens master gain cleanly while pause menu is open.
   */
  setPaused(paused: boolean): void {
    this.isPaused = paused;
    this.syncGains();
  }

  setSfxVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.8));
    this.syncGains();
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, Number.isFinite(volume) ? volume : 0.45));
    this.syncGains();
  }

  getMusicVolume(): number {
    return this.musicVolume;
  }

  private syncGains(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain || !this.ambientGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const pauseFactor = this.isPaused ? 0.34 : 1.0;
    const targetMaster = this.isMuted ? 0 : pauseFactor;
    this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.musicVolume, now, 0.05);
    this.ambientGain.gain.setTargetAtTime(this.sfxVolume * 0.9, now, 0.06);
  }
}

export const audioContextManager = new AudioContextManager();
