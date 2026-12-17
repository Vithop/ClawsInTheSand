import { useCallback, useEffect, useState } from 'react';
import { soundEffects } from '../audio/soundEffects';
import type { Difficulty, Player, RivalId } from '../game/ticTacToe';
import type { BusterBandanaStyle } from '../threeJSAssets/characters/dog/dogMeshBuilder';
import type { TaboonWearable } from '../threeJSAssets/characters/taboon/taboonMeshBuilder';
import { nextTimeOfDay, type TimeOfDay } from '../threeJSAssets/environment/atmospherePresets';
import type { BoardBorderStyle } from '../threeJSAssets/environment/beachProps';
import type { BoardBiomeId, SandMarkStyle } from '../threeJSAssets/textures/beachTextures';

export const SETTINGS_STORAGE_KEY = 'beach_tictactoe_settings_v1';

export type VisualPaletteId = 'classic' | 'vintage' | 'pastel' | 'midnight';

export interface BeachSettings {
  version: 1;
  difficulty: Difficulty;
  timeOfDay: TimeOfDay;
  isMuted: boolean;
  sfxVolume: number;
  musicVolume: number;
  showKeyHints: boolean;
  firstMover: Player;
  reducedMotion: boolean;
  turboMode: boolean;
  twoPlayerMode: boolean;
  headBobIntensity: number;
  horizonLock: boolean;
  fpFov: number;
  lookSensitivity: number;
  audioCaptions: boolean;
  visualPalette: VisualPaletteId;
  liveCoveClock: boolean;
  rpgDuelEnabled: boolean;
  selectedRival: RivalId;
  tideRulesEnabled: boolean;
  crabHazardEnabled: boolean;
  boardBiome: BoardBiomeId;
  boardBorder: BoardBorderStyle;
  sandMarkStyle: SandMarkStyle;
  busterBandana: BusterBandanaStyle;
  taboonWearable: TaboonWearable;
}

function detectPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function createDefaultBeachSettings(): BeachSettings {
  return {
    version: 1,
    difficulty: 'medium',
    timeOfDay: 'sunny',
    isMuted: false,
    sfxVolume: 0.8,
    musicVolume: 0.45,
    showKeyHints: true,
    firstMover: 'cat',
    reducedMotion: detectPrefersReducedMotion(),
    turboMode: false,
    twoPlayerMode: false,
    headBobIntensity: 35,
    horizonLock: true,
    fpFov: 68,
    lookSensitivity: 1.0,
    audioCaptions: false,
    visualPalette: 'classic',
    liveCoveClock: false,
    rpgDuelEnabled: false,
    selectedRival: 'buster',
    tideRulesEnabled: false,
    crabHazardEnabled: false,
    boardBiome: 'sand',
    boardBorder: 'none',
    sandMarkStyle: 'classic',
    busterBandana: 'cyan',
    taboonWearable: 'none',
  };
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
}

function pickOne<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

export function loadBeachSettings(): BeachSettings {
  const defaults = createDefaultBeachSettings();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return defaults;
    const p = JSON.parse(raw) as Record<string, unknown>;
    if (!p || typeof p !== 'object') return defaults;

    return {
      version: 1,
      difficulty: pickOne(p.difficulty, ['easy', 'medium', 'hard'], defaults.difficulty),
      timeOfDay: pickOne(p.timeOfDay, ['sunny', 'sunset', 'starlight'], defaults.timeOfDay),
      isMuted: typeof p.isMuted === 'boolean' ? p.isMuted : defaults.isMuted,
      sfxVolume: clampNum(p.sfxVolume, 0, 1, defaults.sfxVolume),
      musicVolume: clampNum(p.musicVolume, 0, 1, defaults.musicVolume),
      showKeyHints: typeof p.showKeyHints === 'boolean' ? p.showKeyHints : defaults.showKeyHints,
      firstMover: pickOne(p.firstMover, ['cat', 'dog'], defaults.firstMover),
      reducedMotion:
        typeof p.reducedMotion === 'boolean' ? p.reducedMotion : defaults.reducedMotion,
      turboMode: typeof p.turboMode === 'boolean' ? p.turboMode : defaults.turboMode,
      twoPlayerMode:
        typeof p.twoPlayerMode === 'boolean' ? p.twoPlayerMode : defaults.twoPlayerMode,
      headBobIntensity: clampNum(p.headBobIntensity, 0, 100, defaults.headBobIntensity),
      horizonLock: typeof p.horizonLock === 'boolean' ? p.horizonLock : defaults.horizonLock,
      fpFov: clampNum(p.fpFov, 58, 76, defaults.fpFov),
      lookSensitivity: clampNum(p.lookSensitivity, 0.4, 2.2, defaults.lookSensitivity),
      audioCaptions:
        typeof p.audioCaptions === 'boolean' ? p.audioCaptions : defaults.audioCaptions,
      visualPalette: pickOne(
        p.visualPalette,
        ['classic', 'vintage', 'pastel', 'midnight'],
        defaults.visualPalette,
      ),
      liveCoveClock:
        typeof p.liveCoveClock === 'boolean' ? p.liveCoveClock : defaults.liveCoveClock,
      rpgDuelEnabled:
        typeof p.rpgDuelEnabled === 'boolean' ? p.rpgDuelEnabled : defaults.rpgDuelEnabled,
      selectedRival: pickOne(
        p.selectedRival,
        ['buster', 'pinchy', 'octo', 'shark'],
        defaults.selectedRival,
      ),
      tideRulesEnabled:
        typeof p.tideRulesEnabled === 'boolean' ? p.tideRulesEnabled : defaults.tideRulesEnabled,
      crabHazardEnabled:
        typeof p.crabHazardEnabled === 'boolean' ? p.crabHazardEnabled : defaults.crabHazardEnabled,
      boardBiome: pickOne(
        p.boardBiome,
        ['sand', 'coral', 'pier', 'starlight'],
        defaults.boardBiome,
      ),
      boardBorder: pickOne(
        p.boardBorder,
        ['none', 'rope', 'shells', 'pebbles', 'driftwood'],
        defaults.boardBorder,
      ),
      sandMarkStyle: pickOne(
        p.sandMarkStyle,
        ['classic', 'starfish', 'starlight', 'swirl'],
        defaults.sandMarkStyle,
      ),
      busterBandana: pickOne(
        p.busterBandana,
        ['cyan', 'coral', 'nebula', 'stripes', 'gold'],
        defaults.busterBandana,
      ),
      taboonWearable: pickOne(
        p.taboonWearable,
        ['none', 'bell', 'crown', 'scarf'],
        defaults.taboonWearable,
      ),
    };
  } catch {
    return defaults;
  }
}

export function useBeachSettings() {
  const [settings, setSettings] = useState<BeachSettings>(loadBeachSettings);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const updateSettings = useCallback((patch: Partial<BeachSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  const cycleSky = useCallback(() => {
    setSettings((prev) => {
      const next = { ...prev, timeOfDay: nextTimeOfDay(prev.timeOfDay) };
      try {
        window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const toggleMute = useCallback(() => {
    updateSettings({ isMuted: !settings.isMuted });
  }, [settings.isMuted, updateSettings]);

  const toggleFullscreen = useCallback(() => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {
        // Fullscreen may be blocked by browser policy
      });
    } else {
      document.exitFullscreen?.().catch(() => {
        // Ignore exit error
      });
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.sky = settings.timeOfDay;
    soundEffects.setMuted(settings.isMuted);
    soundEffects.setSfxVolume(settings.sfxVolume);
    soundEffects.setMusicVolume(settings.musicVolume);
    soundEffects.setMusicMood(settings.timeOfDay);
  }, [settings.timeOfDay, settings.isMuted, settings.sfxVolume, settings.musicVolume]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  return {
    settings,
    updateSettings,
    cycleSky,
    toggleMute,
    isFullscreen,
    toggleFullscreen,
  };
}
