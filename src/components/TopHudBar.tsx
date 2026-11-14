import React from 'react';
import { type Difficulty } from '../game/ticTacToe';
import { type TimeOfDay } from '../game/three/beachEnvironment';
import { LATEST_VERSION_LABEL } from '../game/versionHistory';
import {
  Volume2,
  VolumeX,
  RotateCcw,
  Info,
  ChevronDown,
  Maximize,
  Minimize,
  History,
  Sun,
  Sunset,
  Moon,
  Sparkles,
  Hash,
} from 'lucide-react';

interface TopHudBarProps {
  bannerNotice: string | null;
  difficulty: Difficulty;
  onSetDifficulty: (diff: Difficulty) => void;
  timeOfDay: TimeOfDay;
  onCycleTimeOfDay: () => void;
  onRestartRound: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  showKeyHints: boolean;
  onToggleKeyHints: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenImprovements: () => void;
  showInfoBanner: boolean;
  onToggleInfo: () => void;
  souvenirTotal: number;
  roundsPlayed: number;
  ties: number;
  onOpenBag: () => void;
}

export const TopHudBar: React.FC<TopHudBarProps> = ({
  bannerNotice,
  difficulty,
  onSetDifficulty,
  timeOfDay,
  onCycleTimeOfDay,
  onRestartRound,
  isMuted,
  onToggleMute,
  showKeyHints,
  onToggleKeyHints,
  isFullscreen,
  onToggleFullscreen,
  onOpenImprovements,
  showInfoBanner,
  onToggleInfo,
  souvenirTotal,
  roundsPlayed,
  ties,
  onOpenBag,
}) => {
  const timeLabels: Record<TimeOfDay, string> = {
    sunny: 'Sunny',
    sunset: 'Sunset',
    starlight: 'Starlight',
  };

  return (
    <>
      <header className="fixed top-3 inset-x-3 sm:inset-x-6 z-30 pointer-events-none flex items-center justify-between gap-2">
      {/* Logo / Beach Title */}
      <div className="pointer-events-auto flex items-center gap-2 px-3.5 py-1.5 rounded-2xl bg-stone-900/75 border border-white/20 text-white shadow-xl">
        <span className="text-xl">🏖️</span>
        <div>
          <h1 className="text-xs sm:text-sm font-black tracking-wide leading-tight">
            Claws in the Sand
          </h1>
          <p className="text-xs text-amber-300 font-semibold leading-none">
            3D Beach Tic-Tac-Toe
          </p>
        </div>
      </div>

      {/* Dynamic Status Banner Notice (Centered in sky on md+ screens; ARIA live for screen readers) */}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-auto sr-only md:not-sr-only md:flex items-center gap-2 px-4 py-1.5 bg-stone-900/80 rounded-full border border-amber-400/30 text-amber-200 shadow-xl"
      >
        <span className="text-xs">🌊</span>
        <span className="text-xs font-bold tracking-wide">
          {bannerNotice || 'Carve 3 in a row in the sand!'}
        </span>
      </div>

      {/* Quick HUD Controls */}
      <div className="pointer-events-auto flex items-center gap-1.5 p-1.5 rounded-2xl bg-stone-900/75 border border-white/20 text-white shadow-xl">
        {/* Time of Day Atmosphere Switcher */}
        <button
          type="button"
          aria-label={`Switch beach atmosphere (current: ${timeLabels[timeOfDay]}) [T]`}
          title={`Switch Atmosphere: ${timeLabels[timeOfDay]} [T]`}
          onClick={onCycleTimeOfDay}
          className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-stone-800/85 hover:bg-stone-700 text-amber-200 text-xs font-bold transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
        >
          {timeOfDay === 'sunny' && <Sun className="w-3.5 h-3.5 text-amber-300" />}
          {timeOfDay === 'sunset' && <Sunset className="w-3.5 h-3.5 text-orange-400" />}
          {timeOfDay === 'starlight' && <Moon className="w-3.5 h-3.5 text-sky-300" />}
          <span className="hidden lg:inline text-xs">{timeLabels[timeOfDay]}</span>
        </button>

        {/* Difficulty Selector in Header (auto-blurs so [1-9] keys never trap focus) */}
        <div className="relative hidden sm:flex items-center whitespace-nowrap bg-stone-800/85 rounded-xl px-2.5 py-1 text-xs">
          <span className="text-amber-200 mr-1.5 text-xs font-bold">Buster:</span>
          <select
            aria-label="Select AI Difficulty"
            value={difficulty}
            onChange={(e) => {
              onSetDifficulty(e.target.value as Difficulty);
              e.currentTarget.blur();
            }}
            className="bg-transparent text-white font-bold text-xs focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none cursor-pointer"
          >
            <option value="easy" className="text-stone-900">
              Puppy (Easy)
            </option>
            <option value="medium" className="text-stone-900">
              Clever (Med)
            </option>
            <option value="hard" className="text-stone-900">
              Master Dog (Hard)
            </option>
          </select>
          <ChevronDown className="w-3 h-3 text-amber-200 ml-1 pointer-events-none" />
        </div>

        {/* Toggle Key Number Grid Hints */}
        <button
          type="button"
          aria-label={showKeyHints ? 'Hide grid number hints [H]' : 'Show grid number hints [H]'}
          title={showKeyHints ? 'Hide grid numbers [H]' : 'Show grid numbers [H]'}
          onClick={onToggleKeyHints}
          className={`p-1.5 rounded-xl transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none ${
            showKeyHints
              ? 'bg-amber-400 text-stone-950 font-bold'
              : 'bg-stone-800/85 hover:bg-stone-700 text-white'
          }`}
        >
          <Hash className="w-4 h-4" />
        </button>

        {/* Restart Round Button */}
        <button
          type="button"
          aria-label="Restart round [R]"
          title="Restart round [R]"
          onClick={onRestartRound}
          className="p-1.5 rounded-xl bg-stone-800/85 hover:bg-stone-700 text-white transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        {/* Mute Button */}
        <button
          type="button"
          aria-label={isMuted ? 'Unmute audio [M]' : 'Mute audio [M]'}
          title={isMuted ? 'Unmute audio [M]' : 'Mute audio [M]'}
          onClick={onToggleMute}
          className="p-1.5 rounded-xl bg-stone-800/85 hover:bg-stone-700 text-white transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
        >
          {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        {/* Fullscreen Toggle Button (Collapsed on mobile to keep HUD <= 42px) */}
        <button
          type="button"
          aria-label={isFullscreen ? 'Exit Fullscreen [F]' : 'Enter Fullscreen [F]'}
          title={isFullscreen ? 'Exit Fullscreen [F]' : 'Enter Fullscreen [F]'}
          onClick={onToggleFullscreen}
          className="hidden sm:inline-flex p-1.5 rounded-xl bg-stone-800/85 hover:bg-stone-700 text-white transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
        >
          {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
        </button>

        {/* Version Improvements Modal Toggle (Collapsed on mobile to keep HUD <= 42px) */}
        <button
          type="button"
          aria-label="View Versioned Improvements and Reflections Log"
          title="Versioned Improvements & 1,000-Persona Log"
          onClick={onOpenImprovements}
          className="hidden sm:inline-flex p-1.5 rounded-xl bg-amber-800 hover:bg-amber-700 text-white transition-colors cursor-pointer items-center gap-1 px-2 text-xs font-bold focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
        >
          <History className="w-3.5 h-3.5" />
          <span className="hidden lg:inline text-xs">{LATEST_VERSION_LABEL}</span>
        </button>

        {/* Info toggle (Collapsed on mobile to keep HUD <= 42px) */}
        <button
          type="button"
          aria-label="Game rules and souvenir info"
          title="Beach Rules & Shortcuts"
          onClick={onToggleInfo}
          className="hidden sm:inline-flex p-1.5 rounded-xl bg-stone-800/85 hover:bg-stone-700 text-white transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
        >
          <Info className="w-4 h-4" />
        </button>
      </div>
    </header>

      {showInfoBanner && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 w-full max-w-lg px-4 z-40 pointer-events-auto">
          <div className="bg-white/95 rounded-2xl p-4 border-2 border-amber-300 shadow-2xl text-xs text-amber-950 flex items-start justify-between">
            <div>
              <p className="font-bold text-sm mb-1.5">🐾 Beach Rules, Shortcuts & Souvenirs:</p>
              <ul className="space-y-1 text-amber-900 text-xs sm:text-sm font-medium">
                <li>
                  • <b>Win / Tie / Loss</b>: Tide leaves a <b>Fish 🐟</b>, <b>Kitten 🐱</b>, or{' '}
                  <b>Bone 🦴</b>! Click cards in your Bag for Field Guide lore.
                </li>
                <li>
                  • <b>Pet Companions & Props</b>: Click Buster, Whiskers&apos; 3D paws, the beach
                  crab, the beach ball, or avatar cards (press <b>[P]</b> to team-cheer!).
                </li>
                <li>
                  • <b>Shortcuts</b>: <b>[1-9]</b> Scratch · <b>[H]</b> Grid Keys ·{' '}
                  <b>[Space/Enter]</b> Souvenir · <b>[T]</b> Time · <b>[R]</b> Restart ·{' '}
                  <b>[B]</b> Bag · <b>[M]</b> Mute · <b>[Esc]</b> Close
                </li>
              </ul>
            </div>
            <button
              type="button"
              onClick={onToggleInfo}
              className="text-amber-600 hover:text-amber-900 font-bold ml-3 text-sm p-1 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <div
        className="fixed bottom-4 right-4 z-40 pointer-events-auto"
        data-testid="corner-hud-counter"
      >
        <button
          type="button"
          aria-label={`Beach Treasures: ${souvenirTotal} items collected overall. Click to view bag`}
          onClick={onOpenBag}
          className="group relative flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 hover:from-amber-500 hover:to-orange-500 text-amber-950 shadow-2xl border-2 border-white/80 active:scale-95 transition-all duration-200 cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
        >
          <div className="relative text-xl group-hover:scale-110 transition-transform">
            🎒
            {souvenirTotal > 0 && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-cyan-300 rounded-full animate-ping" />
            )}
          </div>
          <div className="text-left">
            <span className="block text-xs font-black uppercase tracking-wider text-amber-950 leading-none">
              Souvenirs
            </span>
            <span className="block text-sm font-black tracking-tight leading-tight text-amber-950 drop-shadow-xs">
              {souvenirTotal} Collected
            </span>
          </div>
          <Sparkles className="w-3.5 h-3.5 text-amber-950 opacity-90 group-hover:opacity-100 group-hover:rotate-12 transition-all" />
        </button>
      </div>

      <div className="fixed bottom-4 left-4 z-40 pointer-events-auto hidden sm:block">
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-900/70 border border-white/20 text-white shadow-xl text-xs font-semibold">
          <span className="text-xs">🐾</span>
          <span>Round {roundsPlayed + 1}</span>
          <span className="text-amber-400">·</span>
          <span>Ties: {ties}</span>
        </div>
      </div>
    </>
  );
};
