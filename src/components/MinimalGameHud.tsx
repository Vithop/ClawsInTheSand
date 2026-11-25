import React from 'react';
import { Lightbulb, Share2, X } from 'lucide-react';
import { type GameOutcome } from '../game/roundStateMachine';
import { type Player } from '../game/ticTacToe';
import { type InteractTarget } from '../game/three/islandInteractionManager';
import { type CameraMode } from '../game/three/beachScene3D';
import {
  FEEDBACK_URL,
  REALM_IDS,
  REALM_METADATA,
  type WorldProgressState,
} from '../game/worldProgress';

interface MinimalGameHudProps {
  cameraMode: CameraMode;
  photoMode: boolean;
  bannerNotice: string | null;
  currentTurn: Player;
  gameOutcome: GameOutcome;
  isDogThinking: boolean;
  isInteractive: boolean;
  twoPlayerMode: boolean;
  catWins: number;
  dogWins: number;
  ties: number;
  worldProgress: WorldProgressState;
  interactTarget: InteractTarget | null;
  isMinigameActive: boolean;
  showCoronationBanner: boolean;
  onDismissCoronationBanner: () => void;
  onOpenPauseMenu: () => void;
  onRequestHint: () => void;
  onShareResult: () => void;
  onTriggerInteract: () => void;
  onExploreFromNudge: () => void;
  onDismissNudge: () => void;
  onExitPhotoMode: () => void;
}

export const MinimalGameHud: React.FC<MinimalGameHudProps> = ({
  cameraMode,
  photoMode,
  bannerNotice,
  currentTurn,
  gameOutcome,
  isDogThinking,
  isInteractive,
  twoPlayerMode,
  catWins,
  dogWins,
  ties,
  worldProgress,
  interactTarget,
  isMinigameActive,
  showCoronationBanner,
  onDismissCoronationBanner,
  onOpenPauseMenu,
  onRequestHint,
  onShareResult,
  onTriggerInteract,
  onExploreFromNudge,
  onDismissNudge,
  onExitPhotoMode,
}) => {
  if (photoMode) {
    return (
      <div className="fixed bottom-5 right-5 z-50 pointer-events-auto">
        <button
          type="button"
          data-testid="exit-photo-mode-btn"
          onClick={onExitPhotoMode}
          className="px-4 py-2 rounded-full bg-amber-950/90 hover:bg-amber-900 text-amber-100 border border-amber-300/50 text-xs font-bold shadow-xl cursor-pointer touch-manipulation"
        >
          📷 Exit Photo Mode
        </button>
      </div>
    );
  }

  const showDiscoveryNudge =
    cameraMode === 'board' &&
    worldProgress.roundsCompleted >= 1 &&
    !worldProgress.hasDiscoveredExploration &&
    !worldProgress.hasSeenDiscoveryNudge &&
    gameOutcome === 'playing';

  const statusLabel =
    gameOutcome === 'cat_win'
      ? '🐾 Whiskers Wins!'
      : gameOutcome === 'dog_win'
        ? '🐶 Buster Wins!'
        : gameOutcome === 'tie'
          ? '🤝 Tie Match!'
          : isDogThinking
            ? '🐶 Buster is thinking...'
            : currentTurn === 'cat'
              ? twoPlayerMode
                ? "🐾 Cat's Turn"
                : '🐾 Your Turn'
              : "🐶 Buster's Turn";

  const carriedRunes = REALM_IDS.filter(
    (id) => worldProgress.runesCollected[id] && !worldProgress.runesPlaced[id]
  );

  return (
    <>
      {/* Top-Left: Single Sculpted Seashell ESC Button + Royal Crown Badge */}
      <div className="fixed top-3 left-3 z-30 pointer-events-auto flex items-center gap-2">
        <button
          type="button"
          data-testid="pause-menu-btn"
          aria-label="Open Sand Pause Menu [Esc]"
          title="Sand Menu [Esc]"
          onClick={onOpenPauseMenu}
          className="group relative w-12 h-12 rounded-full bg-gradient-to-b from-amber-100 via-amber-200 to-orange-300 hover:from-amber-50 hover:to-orange-200 border-2 border-amber-900/45 shadow-lg flex flex-col items-center justify-center text-amber-950 cursor-pointer touch-manipulation transition-transform active:scale-95 focus-visible:ring-4 focus-visible:ring-amber-500 focus-visible:outline-none"
        >
          <svg aria-hidden="true" viewBox="0 0 36 30" className="w-6 h-4 -mb-0.5">
            <path
              d="M4,22 Q18,2 32,22 L24,27 L12,27 Z"
              fill="#fef3c7"
              stroke="#78350f"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <line x1="18" y1="26" x2="11" y2="11" stroke="#b45309" strokeWidth="1.3" />
            <line x1="18" y1="26" x2="18" y2="8" stroke="#b45309" strokeWidth="1.3" />
            <line x1="18" y1="26" x2="25" y2="11" stroke="#b45309" strokeWidth="1.3" />
          </svg>
          <span className="text-[10px] font-black tracking-wider leading-none text-amber-950">
            ESC
          </span>
        </button>

        {worldProgress.isKingOfTheBeach && (
          <div
            data-testid="king-crown-badge"
            className="px-3 py-1 rounded-full bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-300 border-2 border-amber-700/60 text-amber-950 text-xs font-black shadow-md flex items-center gap-1"
          >
            <span aria-hidden="true">👑</span>
            <span className="hidden sm:inline">King of the 5 Realms</span>
          </div>
        )}
      </div>

      {/* Board Mode: Compact Sunlit-Sand Score & Turn Pill */}
      {cameraMode === 'board' && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-3 left-18 right-3 sm:left-1/2 sm:-translate-x-1/2 sm:right-auto z-20 pointer-events-none flex flex-col items-center gap-1.5"
        >
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-100/95 border-2 border-amber-800/35 text-amber-950 shadow-lg text-xs sm:text-sm font-bold max-w-full">
            <span className="font-black whitespace-nowrap">{statusLabel}</span>
            <span className="text-amber-800/50" aria-hidden="true">
              |
            </span>
            <span className="whitespace-nowrap font-bold text-amber-950">
              🐱 {catWins} · 🐶 {dogWins} · 🤝 {ties}
            </span>

            {isInteractive && !twoPlayerMode && (
              <button
                type="button"
                data-testid="hint-btn"
                aria-label="Show move hint"
                title="Hint"
                onClick={onRequestHint}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-300/80 hover:bg-amber-400 text-amber-950 text-xs font-black cursor-pointer touch-manipulation focus-visible:ring-2 focus-visible:ring-amber-800 focus-visible:outline-none"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Hint</span>
              </button>
            )}

            {gameOutcome !== 'playing' && (
              <button
                type="button"
                data-testid="share-result-btn"
                onClick={onShareResult}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-800 hover:bg-amber-900 text-amber-50 text-xs font-bold cursor-pointer touch-manipulation focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
              >
                <Share2 className="w-3 h-3" />
                <span>Share</span>
              </button>
            )}
          </div>

          {bannerNotice && (
            <div className="px-3 py-0.5 rounded-full bg-amber-950/75 text-amber-100 text-xs font-semibold shadow-sm text-center max-w-md truncate">
              {bannerNotice}
            </div>
          )}

          {showDiscoveryNudge && (
            <div
              data-testid="discovery-nudge-banner"
              className="pointer-events-auto mt-1 flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-amber-50/95 border-2 border-amber-500 text-amber-950 shadow-xl text-xs font-bold animate-fade-in"
            >
              <span>🌊 Something glints down the shore...</span>
              <button
                type="button"
                data-testid="nudge-explore-btn"
                onClick={onExploreFromNudge}
                className="px-2.5 py-1 rounded-full bg-amber-500 hover:bg-amber-400 text-amber-950 font-black cursor-pointer"
              >
                🐾 Stand Up &amp; Explore
              </button>
              <button
                type="button"
                aria-label="Dismiss beach nudge"
                onClick={onDismissNudge}
                className="p-0.5 text-amber-800 hover:text-amber-950 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* First-Person Cat POV Minimal HUD */}
      {cameraMode === 'firstPersonCat' && !isMinigameActive && (
        <>
          {/* Center Tiny Reticle Dot */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20"
          >
            <div className="w-2 h-2 rounded-full bg-amber-100/90 ring-2 ring-amber-950/55 shadow-sm" />
          </div>

          {/* Contextual [E] Interact Prompt at Bottom-Center */}
          {interactTarget && (
            <div className="fixed bottom-14 sm:bottom-8 left-1/2 -translate-x-1/2 z-30 pointer-events-auto animate-fade-in">
              <button
                type="button"
                data-testid="interact-prompt-btn"
                onClick={onTriggerInteract}
                className="px-5 py-2 rounded-full bg-amber-100/95 hover:bg-amber-50 text-amber-950 border-2 border-amber-800/60 shadow-xl text-sm font-black tracking-wide cursor-pointer touch-manipulation focus-visible:ring-4 focus-visible:ring-amber-400 focus-visible:outline-none"
              >
                {interactTarget.label}
              </button>
            </div>
          )}

          {/* Subtle Carried Glowing Rune Chips Bottom-Right */}
          {carriedRunes.length > 0 && (
            <div
              data-testid="carried-runes-hud"
              className="fixed bottom-4 right-4 z-20 pointer-events-none flex items-center gap-1.5"
            >
              {carriedRunes.map((rId) => {
                const meta = REALM_METADATA[rId];
                return (
                  <span
                    key={rId}
                    title={`${meta.runeName} (Bring to Eastern Cat-Ear Shrine)`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-stone-950/80 border border-amber-300/60 text-amber-100 text-xs font-bold shadow-md"
                  >
                    <span>{meta.emoji}</span>
                    <span className="hidden sm:inline">{meta.label.replace(' Realm', '')}</span>
                  </span>
                );
              })}
            </div>
          )}

          {/* Subtle toast banner during POV when needed */}
          {bannerNotice && !showCoronationBanner && (
            <div className="fixed top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-4 py-1 rounded-full bg-stone-950/75 text-amber-100 border border-amber-300/35 text-xs font-bold shadow-md max-w-[90vw] truncate">
              {bannerNotice}
            </div>
          )}
        </>
      )}

      {/* King of the Beach & the 5 Realms Coronation Banner */}
      {showCoronationBanner && worldProgress.isKingOfTheBeach && (
        <div
          data-testid="coronation-banner"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-40 pointer-events-auto w-[92vw] max-w-lg rounded-3xl bg-gradient-to-b from-amber-100 via-amber-50 to-orange-100 border-3 border-amber-500 shadow-2xl p-5 text-center text-amber-950 animate-scale-up"
        >
          <div className="text-3xl mb-1" aria-hidden="true">
            👑✨🐱
          </div>
          <h2 className="sand-carved-title text-xl sm:text-2xl font-black">
            King of the Beach &amp; the 5 Realms
          </h2>
          <p className="text-xs sm:text-sm font-bold text-amber-900 mt-1 mb-4">
            All 5 Shell Runes awakened the Sunken Cat Kingdom! The pirate hoard &amp; golden crown
            are yours under the starlit cove.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              data-testid="rule-the-beach-btn"
              onClick={onDismissCoronationBanner}
              className="px-4 py-2 rounded-full bg-amber-500 hover:bg-amber-400 text-amber-950 font-black text-xs sm:text-sm border border-amber-800/40 shadow cursor-pointer"
            >
              🐾 Rule the Beach
            </button>
            <a
              href={FEEDBACK_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="coronation-feedback-link"
              className="px-4 py-2 rounded-full bg-amber-900 hover:bg-amber-950 text-amber-50 font-bold text-xs sm:text-sm shadow cursor-pointer"
            >
              💬 Leave Feedback
            </a>
          </div>
        </div>
      )}

      {/* Mobile-Only Bottom Pill */}
      <div className="sm:hidden fixed bottom-2 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
        <div className="px-3 py-1 rounded-full bg-amber-950/80 text-amber-100 text-[11px] font-bold whitespace-nowrap shadow">
          {worldProgress.hasDiscoveredExploration
            ? 'Desktop best for full island & AI'
            : 'Best experienced on Desktop'}
        </div>
      </div>
    </>
  );
};
