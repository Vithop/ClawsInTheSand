import React, { useCallback, useEffect, useRef, useState } from 'react';
import { type FpPostureState } from '../game/fpMovementPhysics';

export interface MobileExplorationGamepadProps {
  isCrouched: boolean;
  fpPosture?: FpPostureState | null;
  interactionPrompt: string | null;
  onMoveChange: (moveRight: number, moveForward: number) => void;
  onJumpChange: (held: boolean) => void;
  onToggleCrouch: () => void;
  onScratch: () => void;
  onInteract: () => void;
}

const STICK_MAX_RADIUS_PX = 40;
const STICK_DEADZONE = 0.1;

function computeStickVector(
  dx: number,
  dy: number,
  maxRadius: number
): { moveRight: number; moveForward: number; knobX: number; knobY: number } {
  const dist = Math.hypot(dx, dy);
  const clampedDist = Math.min(dist, maxRadius);
  const angle = dist > 0 ? Math.atan2(dy, dx) : 0;
  const knobX = Math.cos(angle) * clampedDist;
  const knobY = Math.sin(angle) * clampedDist;
  const norm = clampedDist / maxRadius;
  if (norm < STICK_DEADZONE) {
    return { moveRight: 0, moveForward: 0, knobX, knobY };
  }
  const scaled = (norm - STICK_DEADZONE) / (1 - STICK_DEADZONE);
  return {
    moveRight: Math.cos(angle) * scaled,
    moveForward: -Math.sin(angle) * scaled,
    knobX,
    knobY,
  };
}

/**
 * Sand-themed mobile/touch virtual gamepad for First-Person Cat exploration mode.
 * Provides a left-hand analog movement thumbstick (with auto-sprint at outer rim)
 * and right-hand tactile paw action buttons (Jump/Pounce, Stalk, Scratch, Interact).
 */
export const MobileExplorationGamepad: React.FC<MobileExplorationGamepadProps> = ({
  isCrouched,
  fpPosture = null,
  interactionPrompt,
  onMoveChange,
  onJumpChange,
  onToggleCrouch,
  onScratch,
  onInteract,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const stickPointerIdRef = useRef<number | null>(null);
  const stickCenterRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const jumpPointerIdRef = useRef<number | null>(null);

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isStickActive, setIsStickActive] = useState(false);
  const [isJumpHeld, setIsJumpHeld] = useState(false);

  const resetStick = useCallback(() => {
    stickPointerIdRef.current = null;
    setIsStickActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onMoveChange(0, 0);
  }, [onMoveChange]);

  const resetJump = useCallback(() => {
    jumpPointerIdRef.current = null;
    setIsJumpHeld(false);
    onJumpChange(false);
  }, [onJumpChange]);

  useEffect(() => {
    return () => {
      onMoveChange(0, 0);
      onJumpChange(false);
    };
  }, [onMoveChange, onJumpChange]);

  const updateStickFromClient = (clientX: number, clientY: number) => {
    const dx = clientX - stickCenterRef.current.x;
    const dy = clientY - stickCenterRef.current.y;
    const { moveRight, moveForward, knobX, knobY } = computeStickVector(
      dx,
      dy,
      STICK_MAX_RADIUS_PX
    );
    setKnobOffset({ x: knobX, y: knobY });
    onMoveChange(moveRight, moveForward);
  };

  const handleStickPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (stickPointerIdRef.current !== null) return;
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    stickPointerIdRef.current = e.pointerId;
    stickCenterRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    setIsStickActive(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== stickPointerIdRef.current) return;
    e.stopPropagation();
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== stickPointerIdRef.current) return;
    e.stopPropagation();
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    resetStick();
  };

  const handleJumpPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (jumpPointerIdRef.current !== null) return;
    jumpPointerIdRef.current = e.pointerId;
    setIsJumpHeld(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    onJumpChange(true);
  };

  const handleJumpPointerEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== jumpPointerIdRef.current) return;
    e.stopPropagation();
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    resetJump();
  };

  const isCharging = fpPosture?.mode === 'charging';

  return (
    <div
      data-testid="mobile-exploration-gamepad"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-25 flex items-end justify-between px-4 pb-4 sm:px-6 sm:pb-6 select-none"
    >
      {/* Left Thumbstick: Analog Move + Outer-Rim Sprint */}
      <div className="pointer-events-auto flex flex-col items-center gap-1.5">
        <div
          ref={padRef}
          role="application"
          aria-label="Movement thumbstick"
          data-testid="mobile-move-stick"
          onPointerDown={handleStickPointerDown}
          onPointerMove={handleStickPointerMove}
          onPointerUp={handleStickPointerEnd}
          onPointerCancel={handleStickPointerEnd}
          className={`relative flex h-28 w-28 items-center justify-center rounded-full border-2 shadow-xl backdrop-blur-xs touch-none transition-colors ${
            isStickActive
              ? 'border-amber-300 bg-amber-950/65'
              : 'border-amber-300/65 bg-amber-950/45'
          }`}
        >
          {/* Directional sand pips */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2 text-[10px] font-bold text-amber-200/70"
          >
            ▲
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 text-[10px] font-bold text-amber-200/70"
          >
            ▼
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-2.5 text-[10px] font-bold text-amber-200/70"
          >
            ◀
          </span>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 text-[10px] font-bold text-amber-200/70"
          >
            ▶
          </span>

          {/* Thumbstick Knob */}
          <div
            data-testid="mobile-move-knob"
            style={{
              transform: `translate3d(${knobOffset.x.toFixed(1)}px, ${knobOffset.y.toFixed(1)}px, 0)`,
            }}
            className={`pointer-events-none flex h-12 w-12 items-center justify-center rounded-full border-2 shadow-md ${
              isStickActive
                ? 'border-amber-100 bg-amber-400/95 text-amber-950'
                : 'border-amber-200/90 bg-amber-200/85 text-amber-950'
            }`}
          >
            <span aria-hidden="true" className="text-base leading-none">
              🐾
            </span>
          </div>
        </div>
        <span className="rounded-full bg-slate-900/65 px-2.5 py-0.5 text-[10px] font-semibold text-amber-100/90">
          Move · Drag screen to look
        </span>
      </div>

      {/* Right Action Cluster: Interact (when near), Stalk, Scratch, Jump/Pounce */}
      <div className="pointer-events-auto flex flex-col items-end gap-2.5">
        {interactionPrompt && (
          <button
            type="button"
            data-testid="mobile-interact-btn"
            aria-label={interactionPrompt}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onInteract();
            }}
            className="flex items-center gap-1.5 rounded-full border-2 border-amber-300 bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2 text-xs font-extrabold text-white shadow-xl active:scale-95 touch-manipulation cursor-pointer"
          >
            <span aria-hidden="true">✨</span>
            <span>Interact</span>
          </button>
        )}

        <div className="grid grid-cols-2 items-end gap-2.5">
          {/* Stalk / Crouch Toggle */}
          <button
            type="button"
            data-testid="mobile-stalk-btn"
            aria-pressed={isCrouched}
            aria-label={isCrouched ? 'Stand up from stalk' : 'Stalk / Crouch'}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onToggleCrouch();
            }}
            className={`flex h-13 w-13 flex-col items-center justify-center rounded-full border-2 text-[11px] font-bold shadow-lg active:scale-95 touch-manipulation cursor-pointer transition-colors ${
              isCrouched
                ? 'border-amber-200 bg-amber-500 text-amber-950'
                : 'border-amber-300/75 bg-amber-950/75 text-amber-100'
            }`}
          >
            <span aria-hidden="true" className="text-base leading-none">
              🐈
            </span>
            <span>Stalk</span>
          </button>

          {/* Scratch */}
          <button
            type="button"
            data-testid="mobile-scratch-btn"
            aria-label="Scratch sand"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onScratch();
            }}
            className="flex h-13 w-13 flex-col items-center justify-center rounded-full border-2 border-amber-300/75 bg-amber-950/75 text-[11px] font-bold text-amber-100 shadow-lg active:scale-95 touch-manipulation cursor-pointer"
          >
            <span aria-hidden="true" className="text-base leading-none">
              🐾
            </span>
            <span>Scratch</span>
          </button>

          {/* Jump / Hold to Pounce */}
          <button
            type="button"
            data-testid="mobile-jump-btn"
            aria-label={isCrouched ? 'Hold to Pounce' : 'Jump'}
            onPointerDown={handleJumpPointerDown}
            onPointerUp={handleJumpPointerEnd}
            onPointerCancel={handleJumpPointerEnd}
            className={`col-span-2 flex h-14 w-full items-center justify-center gap-1.5 rounded-full border-2 px-4 text-xs font-extrabold shadow-xl touch-none cursor-pointer transition-transform ${
              isJumpHeld || isCharging
                ? 'scale-95 border-amber-100 bg-orange-500 text-white'
                : 'border-amber-200/85 bg-amber-500/90 text-amber-950'
            }`}
          >
            <span aria-hidden="true" className="text-base leading-none">
              ⬆️
            </span>
            <span>{isCrouched ? 'Hold Pounce' : 'Jump'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
