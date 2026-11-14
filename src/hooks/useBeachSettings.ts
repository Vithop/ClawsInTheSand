import { useState, useEffect, useCallback } from 'react';
import { type Difficulty } from '../game/ticTacToe';
import { type TimeOfDay } from '../game/three/beachEnvironment';
import { soundManager } from '../audio/soundEffects';

export interface BeachSettings {
  difficulty: Difficulty;
  timeOfDay: TimeOfDay;
  isMuted: boolean;
  showKeyHints: boolean;
}

export const SETTINGS_STORAGE_KEY = 'beach_tictactoe_settings_v1';

export const DEFAULT_BEACH_SETTINGS: BeachSettings = {
  difficulty: 'medium',
  timeOfDay: 'sunny',
  isMuted: false,
  showKeyHints: true,
};

export function loadBeachSettings(): BeachSettings {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const difficulty: Difficulty =
          parsed.difficulty === 'easy' || parsed.difficulty === 'medium' || parsed.difficulty === 'hard'
            ? parsed.difficulty
            : DEFAULT_BEACH_SETTINGS.difficulty;
        const timeOfDay: TimeOfDay =
          parsed.timeOfDay === 'sunny' || parsed.timeOfDay === 'sunset' || parsed.timeOfDay === 'starlight'
            ? parsed.timeOfDay
            : DEFAULT_BEACH_SETTINGS.timeOfDay;
        const isMuted =
          typeof parsed.isMuted === 'boolean' ? parsed.isMuted : DEFAULT_BEACH_SETTINGS.isMuted;
        const showKeyHints =
          typeof parsed.showKeyHints === 'boolean'
            ? parsed.showKeyHints
            : DEFAULT_BEACH_SETTINGS.showKeyHints;

        return { difficulty, timeOfDay, isMuted, showKeyHints };
      }
    }
  } catch {
    // Fallback on storage errors
  }
  return { ...DEFAULT_BEACH_SETTINGS };
}

export function saveBeachSettings(settings: BeachSettings): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    }
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Manages game settings with automatic persistence to localStorage.
 */
export function useBeachSettings() {
  const [settings, setSettings] = useState<BeachSettings>(() => {
    const loaded = loadBeachSettings();
    if (typeof window !== 'undefined') {
      if (loaded.isMuted !== soundManager.getMuted()) {
        soundManager.toggleMute();
      }
    }
    return loaded;
  });

  const setDifficulty = useCallback(
    (diffOrUpdater: Difficulty | ((prev: Difficulty) => Difficulty)) => {
      setSettings((prev) => {
        const next =
          typeof diffOrUpdater === 'function' ? diffOrUpdater(prev.difficulty) : diffOrUpdater;
        const updated: BeachSettings = {
          ...prev,
          difficulty: next,
          showKeyHints: next === 'easy' ? true : prev.showKeyHints,
        };
        saveBeachSettings(updated);
        return updated;
      });
    },
    []
  );

  const setTimeOfDay = useCallback(
    (timeOrUpdater: TimeOfDay | ((prev: TimeOfDay) => TimeOfDay)) => {
      setSettings((prev) => {
        const next =
          typeof timeOrUpdater === 'function' ? timeOrUpdater(prev.timeOfDay) : timeOrUpdater;
        const updated: BeachSettings = { ...prev, timeOfDay: next };
        saveBeachSettings(updated);
        return updated;
      });
    },
    []
  );

  const toggleMute = useCallback(() => {
    const nextMuted = soundManager.toggleMute();
    setSettings((prev) => {
      const updated: BeachSettings = { ...prev, isMuted: nextMuted };
      saveBeachSettings(updated);
      return updated;
    });
    return nextMuted;
  }, []);

  const toggleKeyHints = useCallback(() => {
    let nextValue = false;
    setSettings((prev) => {
      nextValue = !prev.showKeyHints;
      const updated: BeachSettings = { ...prev, showKeyHints: nextValue };
      saveBeachSettings(updated);
      return updated;
    });
    return nextValue;
  }, []);

  const setShowKeyHints = useCallback(
    (valOrUpdater: boolean | ((prev: boolean) => boolean)) => {
      setSettings((prev) => {
        const next =
          typeof valOrUpdater === 'function' ? valOrUpdater(prev.showKeyHints) : valOrUpdater;
        const updated: BeachSettings = { ...prev, showKeyHints: next };
        saveBeachSettings(updated);
        return updated;
      });
    },
    []
  );

  const [isFullscreen, setIsFullscreen] = useState(false);
  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  return {
    difficulty: settings.difficulty,
    setDifficulty,
    timeOfDay: settings.timeOfDay,
    setTimeOfDay,
    isMuted: settings.isMuted,
    toggleMute,
    showKeyHints: settings.showKeyHints,
    setShowKeyHints,
    toggleKeyHints,
    isFullscreen,
    toggleFullscreen,
  };
}
