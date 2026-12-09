import React, { useEffect, useState } from 'react';
import { type PlaythroughCheckpointLedger } from '../game/coronationCheckpoints';
import { isEditableEventTarget } from '../game/keyboardActions';
import {
  ALL_KITTENS,
  ALL_REALMS,
  REALM_METADATA,
  type WorldProgressState,
} from '../game/worldProgress';
import { type TimeOfDay } from '../threeJSAssets/environment/beachEnvironment';

interface SandCoronationScreenProps {
  worldProgress: WorldProgressState;
  checkpointLedger: PlaythroughCheckpointLedger;
  timeOfDay: TimeOfDay;
  reducedMotion: boolean;
  onContinueExploring: () => void;
  onNewAdventure: () => void;
  onPointerMoveNormalized?: (nx: number, ny: number) => void;
  onMenuPawTap?: () => void;
}

/**
 * Diegetic Royal Coronation victory screen displayed when all 5 Shell Runes
 * are socketed at the Beach Shrine. Surfaces live anti-cheat checkpoint verification status
 * for Buster and all 4 island mini-games plus rescued kitten count.
 */
export const SandCoronationScreen: React.FC<SandCoronationScreenProps> = ({
  worldProgress,
  checkpointLedger,
  timeOfDay,
  onContinueExploring,
  onNewAdventure,
  onPointerMoveNormalized,
  onMenuPawTap,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    if (!onPointerMoveNormalized) return;
    const onMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      onPointerMoveNormalized(nx, ny);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [onPointerMoveNormalized]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableEventTarget(e.target)) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onContinueExploring();
      } else if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault();
        setSelectedIdx((prev) => (prev === 0 ? 1 : 0));
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onMenuPawTap?.();
        if (selectedIdx === 0) onContinueExploring();
        else onNewAdventure();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedIdx, onContinueExploring, onNewAdventure, onMenuPawTap]);

  const kittensCount = worldProgress.kittensFound.length;
  const badgeText = checkpointLedger.isVerifiedCompleteRun
    ? `✓ Verified Royal Run (${checkpointLedger.verifiedRealmCount}/5 Realms · ${kittensCount}/${ALL_KITTENS.length} Kittens)`
    : checkpointLedger.allRealmsVerifiedInSession
      ? `★ 5/5 Realms Verified in Session (${kittensCount}/${ALL_KITTENS.length} Kittens Rescued)`
      : `⚠ Restored Save — ${checkpointLedger.verifiedRealmCount}/5 Realms Verified This Session`;

  return (
    <div
      data-sky={timeOfDay}
      className="fixed inset-0 z-50 w-full min-h-screen overflow-y-auto overflow-x-hidden bg-stone-950/60 backdrop-blur-sm select-none flex items-center justify-center p-4"
    >
      <div
        data-testid="coronation-victory-screen"
        role="dialog"
        aria-modal="true"
        aria-label="Royal Coronation Victory"
        className="w-full max-w-lg my-auto flex flex-col items-center gap-4 px-5 py-6 rounded-3xl bg-stone-950/90 border border-amber-300/50 shadow-2xl text-amber-50 text-center"
      >
        <div className="flex flex-col items-center gap-1">
          <span className="text-4xl" aria-hidden="true">
            👑
          </span>
          <h1 className="font-sand-hand text-3xl sm:text-4xl font-bold tracking-wide text-amber-200 drop-shadow">
            King of the Beach!
          </h1>
          <p className="text-xs sm:text-sm text-amber-100/90">
            All 5 Shell Runes shine at the Beach Shrine — Whiskers rules the 5 Realms.
          </p>
        </div>

        <div
          data-testid="coronation-verification-badge"
          data-verified-complete={checkpointLedger.isVerifiedCompleteRun ? 'true' : 'false'}
          data-tamper-detected={checkpointLedger.tamperDetected ? 'true' : 'false'}
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${
            checkpointLedger.isVerifiedCompleteRun
              ? 'bg-emerald-900/75 border-emerald-400/70 text-emerald-100'
              : checkpointLedger.allRealmsVerifiedInSession
                ? 'bg-amber-900/75 border-amber-300/70 text-amber-100'
                : 'bg-rose-950/80 border-rose-400/60 text-rose-100'
          }`}
        >
          {badgeText}
        </div>

        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
          {ALL_REALMS.map((realm) => {
            const meta = REALM_METADATA[realm];
            const verified = checkpointLedger.realmWins[realm]?.verifiedInSession === true;
            const collected = worldProgress.runesCollected.includes(realm);
            return (
              <div
                key={realm}
                data-testid={`checkpoint-realm-${realm}`}
                data-verified={verified ? 'true' : 'false'}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-stone-900/90 border border-amber-200/20 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-amber-100 truncate">{meta.minigameTitle}</div>
                  <div className="text-amber-200/75 truncate">vs. {meta.npcName}</div>
                </div>
                <span
                  className={`shrink-0 px-2 py-0.5 rounded-full font-bold text-[11px] ${
                    verified
                      ? 'bg-emerald-500/25 text-emerald-200'
                      : collected
                        ? 'bg-amber-500/25 text-amber-200'
                        : 'bg-stone-700/70 text-stone-300'
                  }`}
                >
                  {verified ? 'Verified' : collected ? 'Saved' : 'Pending'}
                </span>
              </div>
            );
          })}
          <div
            data-testid="coronation-kittens-summary"
            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-stone-900/90 border border-amber-200/20 text-xs"
          >
            <div>
              <div className="font-bold text-amber-100">Escaped Kittens</div>
              <div className="text-amber-200/75">Lounging at the cove</div>
            </div>
            <span className="shrink-0 px-2 py-0.5 rounded-full font-bold text-[11px] bg-sky-500/25 text-sky-200">
              {kittensCount}/{ALL_KITTENS.length}
            </span>
          </div>
        </div>

        <nav
          aria-label="Coronation actions"
          className="w-full flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2"
        >
          <button
            type="button"
            data-testid="coronation-continue-btn"
            data-selected={selectedIdx === 0 ? 'true' : 'false'}
            onMouseEnter={() => setSelectedIdx(0)}
            onFocus={() => setSelectedIdx(0)}
            onClick={() => {
              onMenuPawTap?.();
              onContinueExploring();
            }}
            className={`w-full sm:w-auto px-6 py-2.5 rounded-full font-sand-hand text-lg font-bold transition-colors cursor-pointer bg-amber-300 hover:bg-amber-200 text-stone-950 border-2 shadow-lg ${
              selectedIdx === 0 ? 'border-white ring-2 ring-amber-300/60' : 'border-amber-200'
            }`}
          >
            🐾 Keep Exploring
          </button>
          <button
            type="button"
            data-testid="coronation-new-adventure-btn"
            data-selected={selectedIdx === 1 ? 'true' : 'false'}
            onMouseEnter={() => setSelectedIdx(1)}
            onFocus={() => setSelectedIdx(1)}
            onClick={() => {
              onMenuPawTap?.();
              onNewAdventure();
            }}
            className={`w-full sm:w-auto px-6 py-2.5 rounded-full font-sand-hand text-lg font-bold transition-colors cursor-pointer bg-stone-800 hover:bg-stone-700 text-amber-100 border-2 shadow-md ${
              selectedIdx === 1
                ? 'border-amber-300 ring-2 ring-amber-300/40'
                : 'border-amber-300/40'
            }`}
          >
            New Adventure
          </button>
        </nav>
      </div>
    </div>
  );
};
