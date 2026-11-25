import React, { useEffect, useRef, useState } from 'react';
import {
  getBoardThreatState,
  type BoardState,
  type Player,
  type WinningLine,
} from '../game/ticTacToe';
import { BeachScene3D, type CameraMode } from '../game/three/beachScene3D';
import { type TimeOfDay } from '../game/three/beachEnvironment';
import { type InteractTarget } from '../game/three/islandInteractionManager';
import { type ActiveMinigameId, type MinigameHudState } from '../game/minigames/minigameTypes';
import { type WorldProgressState } from '../game/worldProgress';
import { type SouvenirType } from '../game/souvenirs';
import { AnimationInspector } from './AnimationInspector';

interface BeachBoard3DProps {
  board: BoardState;
  turn: Player;
  isInteractive: boolean;
  isMatchOver?: boolean;
  showKeyHints?: boolean;
  winningLine: WinningLine | null;
  hintCell?: number | null;
  souvenir: SouvenirType | null;
  souvenirCollected: boolean;
  timeOfDay?: TimeOfDay;
  cameraMode?: CameraMode;
  showExploreToggle?: boolean;
  worldProgress?: WorldProgressState;
  isInputPaused?: boolean;
  onToggleCameraMode?: () => void;
  onCellClick: (index: number) => void;
  onCollectSouvenir: (type: SouvenirType) => void;
  onNextRound: () => void;
  onPetCharacter?: (who: 'cat' | 'dog') => void;
  onInteractTargetChange?: (target: InteractTarget | null) => void;
  onInteractTrigger?: (target: InteractTarget) => void;
  onMinigameWin?: (id: ActiveMinigameId) => void;
  onMinigameHudUpdate?: (hud: MinigameHudState | null) => void;
  sceneRef: React.MutableRefObject<BeachScene3D | null>;
}

export const BeachBoard3D: React.FC<BeachBoard3DProps> = ({
  board,
  isInteractive,
  isMatchOver = false,
  showKeyHints = false,
  winningLine,
  hintCell = null,
  souvenir,
  souvenirCollected: _souvenirCollected,
  timeOfDay = 'sunny',
  cameraMode = 'board',
  showExploreToggle = true,
  worldProgress,
  isInputPaused = false,
  onToggleCameraMode,
  onCellClick,
  onCollectSouvenir,
  onNextRound,
  onPetCharacter,
  onInteractTargetChange,
  onInteractTrigger,
  onMinigameWin,
  onMinigameHudUpdate,
  sceneRef,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const badgeRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [sceneInstance, setSceneInstance] = useState<BeachScene3D | null>(null);
  const [webglLost, setWebglLost] = useState(false);
  const [showAnimInspector, setShowAnimInspector] = useState(false);
  const onCellClickRef = useRef(onCellClick);
  const onCollectSouvenirRef = useRef(onCollectSouvenir);
  const onPetCharacterRef = useRef(onPetCharacter);
  const onInteractTargetChangeRef = useRef(onInteractTargetChange);
  const onInteractTriggerRef = useRef(onInteractTrigger);
  const onMinigameWinRef = useRef(onMinigameWin);
  const onMinigameHudUpdateRef = useRef(onMinigameHudUpdate);

  useEffect(() => {
    onCellClickRef.current = onCellClick;
    onCollectSouvenirRef.current = onCollectSouvenir;
    onPetCharacterRef.current = onPetCharacter;
    onInteractTargetChangeRef.current = onInteractTargetChange;
    onInteractTriggerRef.current = onInteractTrigger;
    onMinigameWinRef.current = onMinigameWin;
    onMinigameHudUpdateRef.current = onMinigameHudUpdate;
  }, [
    onCellClick,
    onCollectSouvenir,
    onPetCharacter,
    onInteractTargetChange,
    onInteractTrigger,
    onMinigameWin,
    onMinigameHudUpdate,
  ]);

  useEffect(() => {
    if (!mountRef.current) return;
    const container = mountRef.current;

    const scene3D = new BeachScene3D(container);
    sceneRef.current = scene3D;
    setSceneInstance(scene3D);

    scene3D.onCellSelect((cellIndex) => {
      onCellClickRef.current(cellIndex);
    });

    scene3D.onSouvenirSelect((type) => {
      onCollectSouvenirRef.current(type);
    });

    scene3D.onCharacterPet((who) => {
      onPetCharacterRef.current?.(who);
    });

    scene3D.onInteractTargetChange((target) => {
      onInteractTargetChangeRef.current?.(target);
    });

    scene3D.onInteractTrigger((target) => {
      onInteractTriggerRef.current?.(target);
    });

    scene3D.onMinigameWin((id) => {
      onMinigameWinRef.current?.(id);
    });

    scene3D.onMinigameHudUpdate((hud) => {
      onMinigameHudUpdateRef.current?.(hud);
    });

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          scene3D.resize(width, height);
        }
      }
    });
    ro.observe(container);

    const canvas = container.querySelector('canvas');
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const handleContextRestored = () => {
      setWebglLost(false);
    };
    canvas?.addEventListener('webglcontextlost', handleContextLost);
    canvas?.addEventListener('webglcontextrestored', handleContextRestored);

    return () => {
      canvas?.removeEventListener('webglcontextlost', handleContextLost);
      canvas?.removeEventListener('webglcontextrestored', handleContextRestored);
      ro.disconnect();
      setSceneInstance(null);
      scene3D.destroy();
      sceneRef.current = null;
    };
  }, [sceneRef]);

  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.isInteractive = isInteractive;
    }
  }, [isInteractive, sceneRef]);

  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.setCameraMode(cameraMode, true);
    }
  }, [cameraMode, sceneRef]);

  useEffect(() => {
    if (sceneRef.current && worldProgress) {
      sceneRef.current.syncWorldProgress(worldProgress);
    }
  }, [worldProgress, sceneRef, sceneInstance]);

  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.setInputPaused(isInputPaused);
    }
  }, [isInputPaused, sceneRef]);

  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.setBoardState(board);
      const { hasThreat } = getBoardThreatState(board);
      sceneRef.current.dog.setBoardThreat(hasThreat);
    }
  }, [board, sceneRef]);

  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.setTimeOfDay(timeOfDay);
    }
  }, [timeOfDay, sceneRef]);

  useEffect(() => {
    let raf = 0;
    const pt = { x: 0, y: 0 };
    const tick = () => {
      const scene = sceneRef.current;
      if (scene && cameraMode === 'board') {
        for (let i = 0; i < 9; i++) {
          const el = badgeRefs.current[i];
          if (!el) continue;
          if (scene.getCellScreenPosition(i, pt)) {
            el.style.transform = `translate(${pt.x - el.offsetWidth / 2}px, ${pt.y - el.offsetHeight / 2}px)`;
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [cameraMode, sceneRef]);

  return (
    <div className="fixed inset-0 w-full h-full overflow-hidden select-none bg-sky-300 z-0">
      <div ref={mountRef} className="w-full h-full cursor-pointer" />

      {/* Accessible Button Overlay for keyboard / screen-reader accessibility */}
      {cameraMode === 'board' && (
        <div
          className="absolute inset-0 pointer-events-none z-10"
          aria-label="3D Sand Tic-Tac-Toe Board"
        >
          {board.map((cellValue, idx) => {
            const row = Math.floor(idx / 3) + 1;
            const col = (idx % 3) + 1;
            const isWinningCell = winningLine ? winningLine.includes(idx) : false;
            const isHintCell = hintCell === idx && cellValue === null && isInteractive;
            const showBadge =
              (showKeyHints && isInteractive && cellValue === null && !souvenir) ||
              isWinningCell ||
              isHintCell;
            const label = cellValue
              ? `Cell ${idx + 1}, Row ${row}, Column ${col}: ${cellValue === 'cat' ? 'Cat scratch' : 'Dog paw'}`
              : `Cell ${idx + 1}, Row ${row}, Column ${col}: Empty`;

            const handleCellKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
              let nextIdx: number | null = null;
              if (e.key === 'ArrowRight') nextIdx = (idx + 1) % 9;
              else if (e.key === 'ArrowLeft') nextIdx = (idx + 8) % 9;
              else if (e.key === 'ArrowDown') nextIdx = (idx + 3) % 9;
              else if (e.key === 'ArrowUp') nextIdx = (idx + 6) % 9;
              if (nextIdx !== null) {
                e.preventDefault();
                badgeRefs.current[nextIdx]?.focus();
              }
            };

            return (
              <button
                key={idx}
                ref={(el) => {
                  badgeRefs.current[idx] = el;
                }}
                type="button"
                data-testid={`cell-${idx}`}
                tabIndex={isInteractive && cellValue === null ? 0 : -1}
                aria-label={label}
                disabled={!isInteractive || cellValue !== null}
                onClick={() => isInteractive && cellValue === null && onCellClick(idx)}
                onKeyDown={handleCellKeyDown}
                style={{ position: 'absolute', left: 0, top: 0, willChange: 'transform' }}
                className={`pointer-events-none focus:pointer-events-auto rounded-full transition-opacity cursor-pointer flex items-center justify-center font-black text-amber-950 touch-manipulation focus-visible:ring-4 focus-visible:ring-amber-400 focus-visible:outline-none ${
                  isWinningCell
                    ? 'opacity-100 ring-4 ring-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.95)] bg-amber-300/40'
                    : isHintCell
                      ? 'opacity-100 ring-4 ring-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.9)] animate-pulse'
                      : showBadge
                        ? 'opacity-100'
                        : 'opacity-0 focus:opacity-100'
                }`}
              >
                <span
                  className={`text-sm sm:text-base font-black border px-3 py-1 rounded-full shadow-md ${
                    isWinningCell
                      ? 'bg-amber-400 text-amber-950 border-amber-100'
                      : isHintCell
                        ? 'bg-cyan-400 text-slate-950 border-cyan-100'
                        : 'bg-white/95 text-amber-950 border-amber-300'
                  }`}
                >
                  {isWinningCell ? '★' : idx + 1}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {webglLost && (
        <div
          role="alert"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-6"
        >
          <div className="max-w-sm w-full bg-amber-50 border-2 border-amber-400 rounded-2xl p-6 text-center shadow-2xl">
            <h2 className="text-lg font-extrabold text-amber-950 mb-2">3D Graphics Paused</h2>
            <p className="text-sm text-amber-900 mb-4">
              Your browser paused the 3D beach view (WebGL context lost). Reload to restore the
              beach!
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm shadow-md cursor-pointer touch-manipulation"
            >
              Reload Beach
            </button>
          </div>
        </div>
      )}

      {/* First-Person Cat / Board POV Toggle (only shown after discovery or while roaming) */}
      {onToggleCameraMode && showExploreToggle && !isInputPaused && (
        <div className="fixed bottom-12 sm:bottom-5 left-4 z-30 pointer-events-auto">
          <button
            type="button"
            data-testid="toggle-fp-cat"
            onClick={onToggleCameraMode}
            className={`px-3.5 py-2 rounded-full text-xs font-bold shadow-lg border transition-all cursor-pointer flex items-center gap-1.5 ${
              cameraMode === 'firstPersonCat'
                ? 'bg-amber-400 text-amber-950 border-amber-700/50 hover:bg-amber-300'
                : 'bg-amber-100/95 text-amber-950 border-amber-800/40 hover:bg-amber-50'
            }`}
          >
            <span>
              {cameraMode === 'firstPersonCat' ? '📋 Board View [V]' : '🐾 Stand Up & Explore [V]'}
            </span>
          </button>
        </div>
      )}

      {/* Non-blocking Bottom-Center New Round Pill */}
      {isMatchOver && cameraMode === 'board' && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-20 pointer-events-auto animate-fade-in">
          <button
            type="button"
            data-testid="new-round-btn"
            data-start="true"
            onClick={onNextRound}
            className="px-5 py-2.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 active:scale-95 text-white font-bold text-sm shadow-xl border border-amber-200/60 transition-all cursor-pointer flex items-center gap-2 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
          >
            <span>🐾 Carve New Board</span>
          </button>
        </div>
      )}

      {/* Dev-only Animation Inspector Toggle & Panel */}
      {import.meta.env.DEV && (
        <>
          <div className="fixed bottom-20 right-4 z-30 pointer-events-auto">
            <button
              type="button"
              data-testid="toggle-anim-inspector"
              onClick={() => setShowAnimInspector((v) => !v)}
              className="px-3.5 py-2 rounded-full bg-slate-900/85 hover:bg-slate-800 border border-cyan-400/40 text-cyan-200 text-xs font-bold shadow-lg backdrop-blur-md transition cursor-pointer"
            >
              {showAnimInspector ? 'Close Rig Tool' : 'Rig Inspector'}
            </button>
          </div>
          {showAnimInspector && sceneInstance && (
            <AnimationInspector
              catPaws={sceneInstance.catPaws}
              dog={sceneInstance.dog}
              defaultOpen={true}
            />
          )}
        </>
      )}
    </div>
  );
};
