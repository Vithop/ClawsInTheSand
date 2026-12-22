import React, { useEffect, useState } from 'react';
import { type Player } from '../game/ticTacToe';
import { type GameOutcome } from '../game/roundStateMachine';
import { type CameraMode } from '../game/scene/beachScene3D';
import { type FpPostureState } from '../game/fpMovementPhysics';
import { useFpPosture } from '../game/fpPostureStore';
import { FEEDBACK_URL, getIslandQuestGuide, type WorldProgressState } from '../game/worldProgress';
import { type FpGamepadHandlers } from '../hooks/useFpGamepadHandlers';
import { DevClearStateButton } from './DevClearStateButton';
import { LoungingKittensCorner } from './LoungingKittensCorner';
import { MobileExplorationGamepad } from './MobileExplorationGamepad';

function useIsTouchOrMobile(): boolean {
  const [isTouchOrMobile, setIsTouchOrMobile] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      window.matchMedia('(max-width: 767px)').matches
    );
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const coarseMq = window.matchMedia('(pointer: coarse)');
    const narrowMq = window.matchMedia('(max-width: 767px)');
    const update = () => setIsTouchOrMobile(coarseMq.matches || narrowMq.matches);
    update();
    coarseMq.addEventListener?.('change', update);
    narrowMq.addEventListener?.('change', update);
    return () => {
      coarseMq.removeEventListener?.('change', update);
      narrowMq.removeEventListener?.('change', update);
    };
  }, []);

  return isTouchOrMobile;
}

interface MinimalGameHudProps {
  cameraMode: CameraMode;
  turn: Player;
  gameOutcome: GameOutcome;
  isAiThinking: boolean;
  twoPlayerMode: boolean;
  catScore: number;
  dogScore: number;
  ties: number;
  photoMode: boolean;
  reducedMotion?: boolean;
  worldProgress: WorldProgressState;
  interactionPrompt: string | null;
  fpPosture?: FpPostureState | null;
  bannerNotice: string | null;
  activeMinigameId: string | null;
  hasModalOpen?: boolean;
  onOpenPauseMenu: () => void;
  onToggleCameraMode: () => void;
  onNextRound: () => void;
  onRequestHint: () => void;
  fpGamepad?: FpGamepadHandlers;
  onFpInteract?: () => void;
  onOpenCoronation?: () => void;
  onOpenAnimalEditor?: () => void;
  onOpenDebugDump?: () => void;
  onClearLocalState?: () => void;
}

const DEFAULT_FP_GAMEPAD: FpGamepadHandlers = {
  onMoveChange: () => {},
  onJumpChange: () => {},
  onToggleCrouch: () => {},
  onScratch: () => {},
};
const NOOP = () => {};

const FpPosturePill: React.FC<{ override?: FpPostureState | null }> = React.memo(({ override }) => {
  const fpPosture = useFpPosture(override);
  if (!fpPosture || (fpPosture.mode !== 'charging' && !fpPosture.isCrouched)) return null;
  return (
    <div
      data-testid="fp-posture-pill"
      className="flex items-center gap-2.5 rounded-full bg-amber-950/94 text-amber-100 border border-amber-400/65 px-3.5 py-1 text-xs font-bold shadow-lg"
    >
      {fpPosture.mode === 'charging' ? (
        <>
          <span>
            {fpPosture.pounceChargePct >= 100
              ? '🐾 Ready! Release [Space] to Pounce'
              : '🐾 Coiling Pounce'}
          </span>
          <div
            className="h-2 w-20 overflow-hidden rounded-full bg-amber-900/90 border border-amber-400/40"
            role="progressbar"
            aria-label="Pounce charge"
            aria-valuenow={fpPosture.pounceChargePct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-300 to-orange-400 transition-[width] duration-75"
              style={{ width: `${fpPosture.pounceChargePct}%` }}
            />
          </div>
        </>
      ) : (
        <span>🐾 Stalking [C] · Hold [Space] to Pounce</span>
      )}
    </div>
  );
});

const SubscribedMobileGamepad: React.FC<{
  override?: FpPostureState | null;
  interactionPrompt: string | null;
  fpGamepad: FpGamepadHandlers;
  onInteract: () => void;
}> = React.memo(({ override, interactionPrompt, fpGamepad, onInteract }) => {
  const fpPosture = useFpPosture(override);
  return (
    <MobileExplorationGamepad
      isCrouched={fpPosture?.isCrouched ?? false}
      fpPosture={fpPosture}
      interactionPrompt={interactionPrompt}
      onMoveChange={fpGamepad.onMoveChange}
      onJumpChange={fpGamepad.onJumpChange}
      onToggleCrouch={fpGamepad.onToggleCrouch}
      onScratch={fpGamepad.onScratch}
      onInteract={onInteract}
    />
  );
});

/**
 * Unobstructed minimal HUD:
 * - Single sculpted seashell ESC Menu badge in the top-left corner.
 * - Lightweight sand-themed Tic-Tac-Toe turn/score strip when at the board.
 * - Organic post-Round-1 "Stand Up & Explore [V]" prompt.
 * - Contextual [E] interaction prompt in First-Person Cat POV.
 */
export const MinimalGameHud: React.FC<MinimalGameHudProps> = ({
  cameraMode,
  turn,
  gameOutcome,
  isAiThinking,
  twoPlayerMode,
  catScore,
  dogScore,
  ties,
  photoMode,
  reducedMotion = false,
  worldProgress,
  interactionPrompt,
  fpPosture,
  bannerNotice,
  activeMinigameId,
  hasModalOpen = false,
  onOpenPauseMenu,
  onToggleCameraMode,
  onNextRound,
  onRequestHint,
  fpGamepad = DEFAULT_FP_GAMEPAD,
  onFpInteract = NOOP,
  onOpenCoronation,
  onOpenAnimalEditor,
  onOpenDebugDump,
  onClearLocalState,
}) => {
  const isTouchOrMobile = useIsTouchOrMobile();
  if (cameraMode === 'menu') return null;
  const showBoardStrip = !photoMode && cameraMode === 'board' && !activeMinigameId;
  const showExploreUnlock =
    !photoMode &&
    !activeMinigameId &&
    cameraMode === 'board' &&
    (worldProgress.round1Completed || worldProgress.discoveredFreeRoam);
  const showMobileGamepad =
    isTouchOrMobile &&
    !photoMode &&
    !activeMinigameId &&
    !hasModalOpen &&
    cameraMode === 'firstPersonCat';
  const showQuestPill =
    !photoMode &&
    !activeMinigameId &&
    cameraMode === 'firstPersonCat' &&
    !worldProgress.isKingOfTheBeach;
  const questGuide = showQuestPill ? getIslandQuestGuide(worldProgress) : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Row: Sculpted Seashell ESC Badge + Minimal Board Strip */}
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          data-testid="seashell-esc-btn"
          aria-label="ESC Open Pause Menu"
          onClick={onOpenPauseMenu}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-amber-100/90 hover:bg-amber-50 border border-amber-400/70 px-3 py-1.5 shadow-md text-amber-950 font-sand-hand text-sm font-bold cursor-pointer transition-transform active:scale-95"
        >
          <span aria-hidden="true">🐚</span>
          <span>ESC</span>
        </button>

        {showBoardStrip && (
          <div
            data-testid="board-score-strip"
            className="pointer-events-auto flex items-center gap-2 sm:gap-3 rounded-full bg-amber-50/95 border border-amber-300/80 px-3.5 py-1 shadow-sm text-xs sm:text-sm font-bold text-amber-950"
          >
            <span>
              {gameOutcome !== 'playing'
                ? gameOutcome === 'cat_win'
                  ? '🐱 Cat Wins!'
                  : gameOutcome === 'dog_win'
                    ? '🐶 Buster Wins!'
                    : '🤝 Draw!'
                : isAiThinking
                  ? '🐶 Buster thinking...'
                  : turn === 'cat'
                    ? '🐱 Your Turn'
                    : twoPlayerMode
                      ? '🐶 Dog Turn'
                      : '🐶 Buster Turn'}
            </span>
            <span className="text-amber-800/70">|</span>
            <span data-testid="corner-hud-counter" title="Match score">
              🐱 {catScore} · 🐶 {dogScore} · 🤝 {ties}
            </span>
            {gameOutcome === 'playing' && !isAiThinking && turn === 'cat' && (
              <button
                type="button"
                data-testid="hint-btn"
                onClick={onRequestHint}
                className="ml-1 rounded-full bg-amber-200/80 hover:bg-amber-300 px-2 py-0.5 text-xs cursor-pointer"
              >
                Hint
              </button>
            )}
            {gameOutcome !== 'playing' && (
              <button
                type="button"
                data-testid="hud-next-round-btn"
                onClick={onNextRound}
                className="ml-1 rounded-full bg-amber-600 hover:bg-amber-700 text-white px-2.5 py-0.5 text-xs cursor-pointer"
              >
                Next Round
              </button>
            )}
          </div>
        )}

        {/* Top-Right Cluster: Royal Crown, Exploration Quest Guide & Lounging Kittens Corner */}
        {!photoMode &&
          (worldProgress.isKingOfTheBeach ||
            (cameraMode === 'firstPersonCat' && !activeMinigameId)) && (
            <div className="flex flex-col items-end gap-1.5">
              {worldProgress.isKingOfTheBeach && (
                <div
                  data-testid="royal-crown-badge"
                  className="rounded-full bg-amber-900/85 text-amber-200 border border-amber-400/70 px-3 py-1 text-xs font-bold shadow-md flex items-center gap-1.5"
                >
                  <button
                    type="button"
                    data-testid="open-coronation-btn"
                    onClick={onOpenCoronation}
                    className="pointer-events-auto inline-flex items-center gap-1.5 hover:text-amber-50 cursor-pointer"
                  >
                    <span>👑</span>
                    <span>King of the Beach</span>
                  </button>
                  <a
                    href={FEEDBACK_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pointer-events-auto underline text-amber-100 ml-1"
                  >
                    Feedback
                  </a>
                </div>
              )}
              {questGuide && (
                <div
                  data-testid="fp-quest-pill"
                  className="rounded-full bg-amber-50/90 border border-amber-400/75 px-3 py-1 text-[11px] sm:text-xs font-bold text-amber-950 shadow-md max-w-[238px] sm:max-w-xs truncate"
                >
                  🧭 {questGuide.runesCollected}/{questGuide.runesTotal} Runes ·{' '}
                  {questGuide.nextLabel}
                </div>
              )}
              {cameraMode === 'firstPersonCat' &&
                !activeMinigameId &&
                worldProgress.kittensFound.length > 0 && (
                  <LoungingKittensCorner
                    count={worldProgress.kittensFound.length}
                    reducedMotion={reducedMotion}
                  />
                )}
            </div>
          )}
      </div>

      {/* Center / Top Toast Notice (hidden during active minigame so it never overlaps MinigameStationHud) */}
      {!photoMode && !activeMinigameId && bannerNotice && (
        <div className="mx-auto mt-2 max-w-md rounded-full bg-amber-950/85 text-amber-100 px-4 py-1.5 text-xs sm:text-sm font-medium shadow-lg text-center">
          {bannerNotice}
        </div>
      )}

      {/* Bottom Row: Stalk/Pounce Pill, Contextual [E] Prompt, FP Controls Hint, Non-overlapping Action Pills, Mobile Notice */}
      <div className="mt-auto flex flex-col items-center gap-2">
        {!photoMode && cameraMode === 'firstPersonCat' && !activeMinigameId && (
          <FpPosturePill override={fpPosture} />
        )}

        {!photoMode &&
          cameraMode === 'firstPersonCat' &&
          interactionPrompt &&
          !showMobileGamepad && (
            <div
              data-testid="fp-interact-prompt"
              className="rounded-full bg-amber-950/88 text-amber-50 border border-amber-400/60 px-4 py-1.5 text-sm font-bold shadow-lg"
            >
              {interactionPrompt}
            </div>
          )}

        {!photoMode &&
          cameraMode === 'firstPersonCat' &&
          !activeMinigameId &&
          !showMobileGamepad && (
            <div className="px-4 py-1 rounded-full bg-slate-900/92 text-amber-200 border border-amber-400/40 text-xs font-semibold shadow-lg text-center">
              WASD Move • Space Jump • C Stalk • Click Scratch • E Interact
            </div>
          )}

        {((!photoMode &&
          !activeMinigameId &&
          gameOutcome !== 'playing' &&
          cameraMode === 'board') ||
          showExploreUnlock) && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5">
            {!photoMode &&
              !activeMinigameId &&
              gameOutcome !== 'playing' &&
              cameraMode === 'board' && (
                <button
                  type="button"
                  data-testid="new-round-btn"
                  data-start="true"
                  onClick={onNextRound}
                  className="px-5 py-2 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 active:scale-95 text-white font-bold text-xs sm:text-sm shadow-xl border border-amber-200/60 transition-all cursor-pointer flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
                >
                  <span>🐾 Carve New Board</span>
                </button>
              )}

            {showExploreUnlock && (
              <button
                type="button"
                data-testid="stand-explore-btn"
                onClick={onToggleCameraMode}
                className="rounded-full bg-amber-100/92 hover:bg-white border border-amber-400/80 px-4 py-2 text-xs sm:text-sm font-bold text-amber-950 shadow-md cursor-pointer transition-transform active:scale-95"
              >
                {cameraMode === 'board' ? '🐾 Stand Up & Explore [V]' : '🏖️ Return to Board [V]'}
              </button>
            )}
          </div>
        )}

        {/* Mobile Desktop Recommendation Banner (board only, hidden during exploration/photo/mini-games) */}
        {!photoMode && !activeMinigameId && cameraMode === 'board' && (
          <div className="md:hidden rounded-full bg-amber-950/75 text-amber-100 px-3 py-1 text-[11px] text-center">
            Desktop recommended for full beach exploration
          </div>
        )}
      </div>

      {showMobileGamepad && (
        <SubscribedMobileGamepad
          override={fpPosture}
          interactionPrompt={interactionPrompt}
          fpGamepad={fpGamepad}
          onInteract={onFpInteract}
        />
      )}

      {/* Dev-only 3D Asset Studio, Clear State & Debug Dump dock (desktop only; accessible via Pause Menu on mobile) */}
      {__ENABLE_DEVTOOLS__ &&
        !photoMode &&
        (onOpenAnimalEditor || onOpenDebugDump || onClearLocalState) && (
          <div className="pointer-events-auto fixed bottom-4 right-4 z-30 hidden md:flex items-center gap-2">
            {onClearLocalState && (
              <DevClearStateButton
                onClearLocalState={onClearLocalState}
                testId="hud-clear-state-btn"
              />
            )}
            {onOpenAnimalEditor && (
              <button
                type="button"
                data-testid="hud-animal-editor-btn"
                onClick={onOpenAnimalEditor}
                className="flex items-center gap-1 rounded-full bg-slate-900/92 hover:bg-slate-800 text-amber-300 border border-amber-400/40 px-3 py-1.5 text-xs font-bold shadow-lg cursor-pointer"
              >
                <span aria-hidden="true">🛠️</span>
                <span>3D Asset Studio</span>
              </button>
            )}
            {onOpenDebugDump && (
              <button
                type="button"
                data-testid="hud-debug-dump-btn"
                aria-label="Capture Playtest Debug Dump [Shift+D]"
                title="Capture Debug Dump + Screenshot [Shift+D / F9]"
                onClick={onOpenDebugDump}
                className="flex items-center gap-1 rounded-full bg-amber-50/95 hover:bg-white text-amber-950 border border-amber-400/70 px-3 py-1.5 text-xs font-bold shadow-lg cursor-pointer"
              >
                <span aria-hidden="true">🐞</span>
                <span>Dump</span>
              </button>
            )}
          </div>
        )}
    </div>
  );
};
