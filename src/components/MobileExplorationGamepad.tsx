import { useRef, useState } from 'react';
import type { IslandLiveHudSnapshot } from '../game/scene/islandRuntimeController';
import type { WorldProgress } from '../game/worldProgress';
import type { FpGamepadHandlers } from '../hooks/useFpGamepadHandlers';

export interface MobileExplorationGamepadProps {
  snapshot: IslandLiveHudSnapshot;
  worldProgress: WorldProgress;
  handlers: FpGamepadHandlers;
  onOpenPause: () => void;
  onOpenJournal: () => void;
  onOpenPhotoMode: () => void;
  onToggleCompass: () => void;
  onCycleSky: () => void;
  onActivateLowTide: () => void;
  onReturnBoard: () => void;
}

const STICK_RADIUS_PX = 40;
const AUTO_SPRINT_THRESHOLD = 0.88;

/**
 * Mobile FP Exploration Gamepad (Section 3.7 zero-overlap 390x844 / 375x667 layout):
 * - Top bar (<= 44px): Left 🐚 Menu, Right 🧭 X/5 + collapsible ••• drawer
 * - Bottom-left (110x110px): multi-touch pointer-captured Thumbstick (40px radius, >=0.88 auto-sprint)
 * - Bottom-right (132x132px arc): 4 buttons — 🐾 Boop, ⬆️ Jump/Pounce, 🤏 Crouch, ✋/✨ Interact or Cat-Sense
 */
export function MobileExplorationGamepad({
  snapshot,
  worldProgress,
  handlers,
  onOpenPause,
  onOpenJournal,
  onOpenPhotoMode,
  onToggleCompass,
  onCycleSky,
  onActivateLowTide,
  onReturnBoard,
}: MobileExplorationGamepadProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const stickPointerIdRef = useRef<number | null>(null);
  const stickOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const hasInteractable = snapshot.interactable !== null;

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerIdRef.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    stickPointerIdRef.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    stickOriginRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateStick(e.clientX, e.clientY);
  };

  const updateStick = (clientX: number, clientY: number) => {
    const dx = clientX - stickOriginRef.current.x;
    const dy = clientY - stickOriginRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(STICK_RADIUS_PX, dist);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;
    const normX = ox / STICK_RADIUS_PX;
    const normForward = -oy / STICK_RADIUS_PX;
    const mag = Math.hypot(normX, normForward);

    setKnobOffset({ x: ox, y: oy });
    handlers.onMoveStick(normX, normForward, mag >= AUTO_SPRINT_THRESHOLD);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== stickPointerIdRef.current) return;
    updateStick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== stickPointerIdRef.current) return;
    stickPointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    handlers.onMoveStick(0, 0, false);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2.5">
      {/* Top Bar (strictly <= 44px height) */}
      <div className="flex h-11 items-center justify-between gap-2">
        <button
          type="button"
          data-testid="seashell-esc-btn"
          onClick={onOpenPause}
          aria-label="ESC — Open Pause Menu"
          className="sand-carved-pill font-sand-title pointer-events-auto flex h-10 items-center gap-1 rounded-full px-3 text-sm font-bold"
        >
          <span aria-hidden="true">🐚</span>
          <span>Menu</span>
        </button>

        <div className="pointer-events-auto relative flex items-center gap-1.5">
          <span
            data-testid="fp-quest-pill"
            className="sand-carved-pill font-sand-hand flex h-10 items-center rounded-full px-3 text-xs font-bold"
          >
            🧭 {worldProgress.runesCollected.length}/5
          </span>

          <button
            type="button"
            aria-label="More exploration actions"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen((v) => !v)}
            className="sand-carved-pill font-sand-title flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold"
          >
            •••
          </button>

          {drawerOpen && (
            <div className="sand-carved-pill absolute top-12 right-0 flex w-44 flex-col gap-1 rounded-2xl p-2 shadow-lg">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onOpenJournal();
                }}
                className="font-sand-hand rounded-xl px-3 py-1.5 text-left text-sm font-semibold hover:bg-amber-900/10"
              >
                📖 Field Guide
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onOpenPhotoMode();
                }}
                className="font-sand-hand rounded-xl px-3 py-1.5 text-left text-sm font-semibold hover:bg-amber-900/10"
              >
                📷 Photo Mode
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onToggleCompass();
                }}
                className="font-sand-hand rounded-xl px-3 py-1.5 text-left text-sm font-semibold hover:bg-amber-900/10"
              >
                🐚 Compass
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onCycleSky();
                }}
                className="font-sand-hand rounded-xl px-3 py-1.5 text-left text-sm font-semibold hover:bg-amber-900/10"
              >
                🌤️ Cycle Sky
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onActivateLowTide();
                }}
                className="font-sand-hand rounded-xl px-3 py-1.5 text-left text-sm font-semibold hover:bg-amber-900/10"
              >
                🌊 Low-Tide Charm
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onReturnBoard();
                }}
                className="font-sand-hand rounded-xl px-3 py-1.5 text-left text-sm font-bold hover:bg-amber-900/10"
              >
                🏖️ Sand Board
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Center Compact Contextual Prompt */}
      <div className="flex flex-col items-center justify-center gap-2">
        <div
          data-testid="fp-reticle"
          aria-hidden="true"
          className="h-2.5 w-2.5 rounded-full border border-amber-950/60 bg-amber-100/90"
        />
        {snapshot.interactable && (
          <div
            data-testid="fp-interact-prompt"
            className="sand-carved-pill font-sand-hand rounded-full px-3 py-1 text-xs font-bold"
          >
            {snapshot.interactable.label}
          </div>
        )}
      </div>

      {/* Bottom Controls: Left 110x110 Thumbstick + Right 132x132 4-Button Arc */}
      <div className="flex items-end justify-between pb-1">
        <div
          data-testid="mobile-joystick"
          role="application"
          aria-label="Movement thumbstick"
          onPointerDown={handleStickDown}
          onPointerMove={handleStickMove}
          onPointerUp={handleStickUp}
          onPointerCancel={handleStickUp}
          className="pointer-events-auto relative flex h-[110px] w-[110px] touch-none items-center justify-center rounded-full border-2 border-amber-900/35 bg-amber-100/45 shadow-inner"
        >
          <div
            className="h-11 w-11 rounded-full border-2 border-amber-950/50 bg-amber-200/90 shadow-md"
            style={{ transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)` }}
          />
        </div>

        <div className="pointer-events-auto relative h-[136px] w-[136px] touch-none">
          {/* 🐾 Boop / Scratch */}
          <button
            type="button"
            data-testid="mobile-action-boop"
            aria-label="Paw Boop or Scratch"
            onPointerDown={(e) => {
              e.preventDefault();
              handlers.onBoopPress();
            }}
            className="sand-carved-pill absolute top-[46px] right-0 flex h-11 w-11 items-center justify-center rounded-full text-lg shadow-md active:scale-95"
          >
            🐾
          </button>

          {/* ⬆️ Jump / Charge Pounce */}
          <button
            type="button"
            data-testid="mobile-action-jump"
            aria-label="Jump or Pounce"
            onPointerDown={(e) => {
              e.preventDefault();
              handlers.onJumpChange(true);
            }}
            onPointerUp={() => handlers.onJumpChange(false)}
            onPointerCancel={() => handlers.onJumpChange(false)}
            className="sand-carved-pill absolute top-0 left-[46px] flex h-11 w-11 items-center justify-center rounded-full text-lg shadow-md active:scale-95"
          >
            ⬆️
          </button>

          {/* 🤏 Crouch / Stalk */}
          <button
            type="button"
            data-testid="mobile-action-crouch"
            aria-label="Toggle Crouch"
            onPointerDown={(e) => {
              e.preventDefault();
              handlers.onCrouchToggle();
            }}
            className={`sand-carved-pill absolute bottom-0 left-[46px] flex h-11 w-11 items-center justify-center rounded-full text-lg shadow-md active:scale-95 ${
              snapshot.fp.posture === 'crouching' ? 'ring-2 ring-amber-700' : ''
            }`}
          >
            🤏
          </button>

          {/* ✋ Interact / ✨ Cat-Sense */}
          <button
            type="button"
            data-testid="mobile-action-interact"
            aria-label={hasInteractable ? 'Interact' : 'Hold Cat-Sense'}
            onPointerDown={(e) => {
              e.preventDefault();
              handlers.onInteractOrSenseChange(true, hasInteractable);
            }}
            onPointerUp={() => handlers.onInteractOrSenseChange(false, hasInteractable)}
            onPointerCancel={() => handlers.onInteractOrSenseChange(false, hasInteractable)}
            className={`sand-carved-pill absolute top-[46px] left-0 flex h-11 w-11 items-center justify-center rounded-full text-lg shadow-md active:scale-95 ${
              hasInteractable ? 'ring-2 ring-amber-500' : ''
            }`}
          >
            {hasInteractable ? '✋' : '✨'}
          </button>
        </div>
      </div>
    </div>
  );
}
