import { useEffect, useState } from 'react';
import type { IslandLiveHudSnapshot } from '../game/scene/islandRuntimeController';
import { getNextQuestGuide, type WorldProgress } from '../game/worldProgress';
import { LoungingKittensCorner } from './LoungingKittensCorner';

export interface FpHudOverlayProps {
  snapshot: IslandLiveHudSnapshot;
  worldProgress: WorldProgress;
  showKeyHints: boolean;
  audioCaption: string | null;
  onOpenPause: () => void;
  onOpenCoronation: () => void;
  onReturnBoard: () => void;
  onTriggerInteract: () => void;
  onOpenPhotoMode: () => void;
  onToggleCompass: () => void;
  onToggleSketch: () => void;
  onWishShootingStar: () => void;
}

/**
 * Desktop First-Person Cat Exploration HUD:
 * - Center 3-dot paw reticle (`fp-reticle`) expanding amber on aimed interactables (#18)
 * - Contextual `[E]` interact prompt (`fp-interact-prompt`)
 * - Posture & Pounce charge bar (`fp-posture-pill`)
 * - `🧭 X/5 Runes · nextLabel` quest pill (`fp-quest-pill`) + LoungingKittensCorner
 * - Auto-fades non-essential pills after 4s of continuous roaming (#14)
 * - Opt-in Audio Captions pill (#98)
 */
export function FpHudOverlay({
  snapshot,
  worldProgress,
  showKeyHints,
  audioCaption,
  onOpenPause,
  onOpenCoronation,
  onReturnBoard,
  onTriggerInteract,
  onOpenPhotoMode,
  onToggleCompass,
  onToggleSketch,
  onWishShootingStar,
}: FpHudOverlayProps) {
  const [roamFaded, setRoamFaded] = useState(false);

  const isPureRoaming =
    snapshot.fp.isMoving &&
    !snapshot.interactable &&
    snapshot.fp.pounceChargePct === 0 &&
    !snapshot.fp.sketchMode &&
    !snapshot.fp.catSenseActive &&
    !snapshot.fp.crabRaceActive;

  useEffect(() => {
    const id = window.setTimeout(() => setRoamFaded(isPureRoaming), isPureRoaming ? 4000 : 0);
    return () => window.clearTimeout(id);
  }, [isPureRoaming]);

  const guide = getNextQuestGuide(worldProgress);
  const hasInteractable = snapshot.interactable !== null;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
      {/* Subtle Cat-Sense golden-cyan viewport edge shimmer (#1, zero backdrop-filter!) */}
      {snapshot.fp.catSenseActive && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 transition-opacity duration-200"
          style={{
            boxShadow:
              'inset 0 0 84px rgba(56, 189, 248, 0.36), inset 0 0 36px rgba(251, 191, 36, 0.28)',
          }}
        />
      )}

      {/* Top Row: Seashell ESC + Quest Pill + Lounging Kittens */}
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          data-testid="seashell-esc-btn"
          onClick={onOpenPause}
          aria-label="ESC — Open Pause Menu"
          className="sand-carved-pill font-sand-title pointer-events-auto inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 py-1 text-sm font-bold hover:scale-[1.03]"
        >
          <span aria-hidden="true">🐚</span>
          <span>{showKeyHints ? 'ESC' : 'Menu'}</span>
        </button>

        <div
          className={`flex flex-col items-end gap-1.5 transition-opacity duration-500 ${
            roamFaded ? 'opacity-30' : 'opacity-100'
          }`}
        >
          <div
            data-testid="fp-quest-pill"
            className="sand-carved-pill font-sand-hand flex max-w-xs items-center gap-1.5 truncate rounded-full px-3.5 py-1 text-sm font-semibold sm:max-w-md"
          >
            <span aria-hidden="true">🧭</span>
            <span>
              {worldProgress.runesCollected.length}/5 Runes · {guide.label}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {worldProgress.isKingOfTheBeach && (
              <button
                type="button"
                data-testid="open-coronation-btn"
                onClick={onOpenCoronation}
                className="sand-carved-pill font-sand-title pointer-events-auto rounded-full px-3 py-0.5 text-xs font-bold hover:scale-105"
              >
                👑 King of the Beach
              </button>
            )}
            <LoungingKittensCorner kittensFound={worldProgress.kittensFound} />
          </div>
        </div>
      </div>

      {/* Center 3-Dot Paw Reticle (#18) + Contextual [E] Prompt */}
      <div className="pointer-events-none fixed inset-0 flex flex-col items-center justify-center gap-3">
        <div
          data-testid="fp-reticle"
          aria-hidden="true"
          className={`relative flex items-center justify-center transition-transform duration-150 ${
            hasInteractable ? 'scale-125' : 'scale-100'
          }`}
        >
          <span
            className={`absolute -top-2.5 -left-2 h-1.5 w-1.5 rounded-full shadow-sm ${
              hasInteractable ? 'bg-amber-400' : 'bg-amber-50/90'
            }`}
          />
          <span
            className={`absolute -top-3.5 h-1.5 w-1.5 rounded-full shadow-sm ${
              hasInteractable ? 'bg-amber-400' : 'bg-amber-50/90'
            }`}
          />
          <span
            className={`absolute -top-2.5 -right-2 h-1.5 w-1.5 rounded-full shadow-sm ${
              hasInteractable ? 'bg-amber-400' : 'bg-amber-50/90'
            }`}
          />
          <span
            className={`h-2.5 w-2.5 rounded-full border border-amber-950/60 shadow-sm ${
              hasInteractable ? 'bg-amber-400' : 'bg-amber-100/85'
            }`}
          />
        </div>

        {snapshot.interactable && (
          <button
            type="button"
            data-testid="fp-interact-prompt"
            onClick={onTriggerInteract}
            className="sand-carved-pill font-sand-hand pointer-events-auto mt-4 rounded-full px-4 py-1.5 text-sm font-bold shadow-md hover:scale-[1.03]"
          >
            {showKeyHints ? '[E] ' : ''}
            {snapshot.interactable.label}
          </button>
        )}

        {snapshot.hasActiveShootingStar && (
          <button
            type="button"
            onClick={onWishShootingStar}
            className="sand-carved-pill font-sand-hand pointer-events-auto rounded-full px-4 py-1 text-sm font-bold"
          >
            🌠 Make a Wish! {showKeyHints ? '[X]' : ''}
          </button>
        )}
      </div>

      {/* Bottom Row: Audio Captions + Posture/Pounce Bar + Compact Quick Actions */}
      <div className="flex flex-col items-center gap-2">
        {audioCaption && (
          <div
            role="status"
            aria-live="polite"
            data-testid="audio-caption-pill"
            className="sand-carved-pill font-sand-hand rounded-full px-3.5 py-1 text-sm"
          >
            🔊 {audioCaption}
          </div>
        )}

        {snapshot.fp.crabRaceActive && (
          <div className="sand-carved-pill font-sand-title rounded-full px-4 py-1 text-sm font-bold">
            🦀 Crab Race! Sprint west: {snapshot.fp.crabRaceTimeSec.toFixed(1)}s
          </div>
        )}

        <div
          className={`pointer-events-auto flex flex-wrap items-center justify-center gap-2 transition-opacity duration-500 ${
            roamFaded ? 'opacity-35' : 'opacity-100'
          }`}
        >
          <div
            data-testid="fp-posture-pill"
            className="sand-carved-pill font-sand-hand flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold"
          >
            <span>
              {snapshot.fp.posture === 'crouching'
                ? '🐾 Stalking'
                : snapshot.fp.posture === 'airborne'
                  ? '🐾 Pouncing'
                  : snapshot.fp.posture === 'wading'
                    ? '🌊 Wading'
                    : '🐾 Exploring'}
            </span>
            {snapshot.fp.pounceChargePct > 0 && (
              <span className="inline-flex h-2 w-16 overflow-hidden rounded-full bg-amber-950/25">
                <span
                  className="h-full bg-amber-500 transition-all duration-75"
                  style={{ width: `${snapshot.fp.pounceChargePct}%` }}
                />
              </span>
            )}
            {snapshot.fp.carryingLabel && (
              <span className="text-xs font-bold">
                · Carrying {snapshot.fp.carryingLabel} {showKeyHints ? '[G] Drop' : ''}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleSketch}
            className={`sand-carved-pill font-sand-hand min-h-9 rounded-full px-3 py-1 text-xs font-bold ${
              snapshot.fp.sketchMode ? 'ring-2 ring-amber-600' : ''
            }`}
          >
            ✏️ Sketch{showKeyHints ? ' [F]' : ''}
          </button>

          <button
            type="button"
            onClick={onToggleCompass}
            className={`sand-carved-pill font-sand-hand min-h-9 rounded-full px-3 py-1 text-xs font-bold ${
              snapshot.fp.compassActive ? 'ring-2 ring-cyan-600' : ''
            }`}
          >
            🐚 Compass{showKeyHints ? ' [N]' : ''}
          </button>

          <button
            type="button"
            onClick={onOpenPhotoMode}
            className="sand-carved-pill font-sand-hand min-h-9 rounded-full px-3 py-1 text-xs font-bold"
          >
            📷 Photo{showKeyHints ? ' [K]' : ''}
          </button>

          <button
            type="button"
            onClick={onReturnBoard}
            className="sand-carved-pill font-sand-hand min-h-9 rounded-full px-3.5 py-1 text-xs font-bold"
          >
            🏖️ Sand Board{showKeyHints ? ' [V]' : ''}
          </button>
        </div>
      </div>
    </div>
  );
}
