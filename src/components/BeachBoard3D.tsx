import { useEffect, useRef, useState } from 'react';
import { BeachScene3D, type ProjectedCellCoord } from '../game/scene/beachScene3D';
import type { BoardState } from '../game/ticTacToe';
import type { BeachSettings, VisualPaletteId } from '../hooks/useBeachSettings';

const PALETTE_CSS_FILTER: Record<VisualPaletteId, string> = {
  classic: 'none',
  vintage: 'sepia(0.22) saturate(1.12)',
  pastel: 'brightness(1.06) saturate(0.88)',
  midnight: 'contrast(1.08) hue-rotate(-8deg)',
};

export interface BeachBoard3DProps {
  sceneRef: React.MutableRefObject<BeachScene3D | null>;
  mode: 'menu' | 'board';
  paused: boolean;
  settings: BeachSettings;
  board: BoardState;
  canInteractBoard: boolean;
  onCellClick: (index: number) => void;
  onSouvenirClick: () => void;
  onPetCompanion: (who: 'cat' | 'dog') => void;
  onCrabClick: () => void;
  onBeachBallClick: () => void;
}

/**
 * Mounts BeachScene3D, applies lightweight CSS visual postcard palettes (NEVER backdrop-filter),
 * projects accessible semantic `<button data-testid="cell-0..8">` buttons via rAF translate3d
 * (skipping writes < 0.5px and zero DOM layout reads), supports Arrow-key grid traversal,
 * and renders a "3D Graphics Paused" recovery alert on webglcontextlost.
 */
export function BeachBoard3D({
  sceneRef,
  mode,
  paused,
  settings,
  board,
  canInteractBoard,
  onCellClick,
  onSouvenirClick,
  onPetCompanion,
  onCrabClick,
  onBeachBallClick,
}: BeachBoard3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cellBtnRefs = useRef<Array<HTMLButtonElement | null>>(Array(9).fill(null));
  const lastCellPosRef = useRef<Array<{ x: number; y: number }>>(
    Array.from({ length: 9 }, () => ({ x: -9999, y: -9999 })),
  );
  const [contextLost, setContextLost] = useState(false);

  const cbRef = useRef({
    onCellClick,
    onSouvenirClick,
    onPetCompanion,
    onCrabClick,
    onBeachBallClick,
  });

  useEffect(() => {
    cbRef.current = {
      onCellClick,
      onSouvenirClick,
      onPetCompanion,
      onCrabClick,
      onBeachBallClick,
    };
  }, [onCellClick, onSouvenirClick, onPetCompanion, onCrabClick, onBeachBallClick]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleProjected = (coords: readonly ProjectedCellCoord[]) => {
      for (let i = 0; i < 9; i++) {
        const btn = cellBtnRefs.current[i];
        if (!btn) continue;
        const c = coords[i];
        const prev = lastCellPosRef.current[i];
        if (!c.visible) {
          if (prev.x !== -9999) {
            btn.style.visibility = 'hidden';
            prev.x = -9999;
          }
          continue;
        }
        // Skip DOM style writes below 0.5px delta
        if (Math.abs(c.x - prev.x) >= 0.5 || Math.abs(c.y - prev.y) >= 0.5) {
          prev.x = c.x;
          prev.y = c.y;
          btn.style.visibility = 'visible';
          btn.style.transform = `translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
        }
      }
    };

    const scene = new BeachScene3D(container, {
      onCellClick: (i) => cbRef.current.onCellClick(i),
      onSouvenirClick: () => cbRef.current.onSouvenirClick(),
      onPetCompanion: (w) => cbRef.current.onPetCompanion(w),
      onCrabClick: () => cbRef.current.onCrabClick(),
      onBeachBallClick: () => cbRef.current.onBeachBallClick(),
      onContextLost: () => setContextLost(true),
      onContextRestored: () => setContextLost(false),
      onProjectedCells: handleProjected,
    });
    sceneRef.current = scene;

    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
  }, [sceneRef]);

  // Sync mode, pause, sky, motion, and cosmetics into BeachScene3D
  useEffect(() => {
    sceneRef.current?.setMode(mode, false);
  }, [mode, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setPaused(paused);
  }, [paused, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setTimeOfDay(settings.timeOfDay, false);
  }, [settings.timeOfDay, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setReducedMotion(settings.reducedMotion);
  }, [settings.reducedMotion, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setCosmetics({
      boardBiome: settings.boardBiome,
      boardBorder: settings.boardBorder,
      sandMarkStyle: settings.sandMarkStyle,
      busterBandana: settings.busterBandana,
      taboonWearable: settings.taboonWearable,
    });
  }, [
    settings.boardBiome,
    settings.boardBorder,
    settings.sandMarkStyle,
    settings.busterBandana,
    settings.taboonWearable,
    sceneRef,
  ]);

  const handleCellKeyDown = (index: number, e: React.KeyboardEvent<HTMLButtonElement>) => {
    const row = Math.floor(index / 3);
    const col = index % 3;
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = row * 3 + ((col + 1) % 3);
    else if (e.key === 'ArrowLeft') nextIdx = row * 3 + ((col + 2) % 3);
    else if (e.key === 'ArrowDown') nextIdx = ((row + 1) % 3) * 3 + col;
    else if (e.key === 'ArrowUp') nextIdx = ((row + 2) % 3) * 3 + col;

    if (nextIdx !== -1) {
      e.preventDefault();
      cellBtnRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div className="fixed inset-0 z-0 overflow-hidden">
      <div
        ref={containerRef}
        className="h-full w-full"
        style={{ filter: PALETTE_CSS_FILTER[settings.visualPalette] }}
      />

      {/* Semantic accessible 3x3 board buttons projected via rAF translate3d */}
      {mode === 'board' && !paused && (
        <div
          role="grid"
          aria-label="Sand Tic-Tac-Toe Board"
          className="pointer-events-none fixed inset-0 z-5"
        >
          {board.map((cellVal, idx) => {
            const row = Math.floor(idx / 3) + 1;
            const col = (idx % 3) + 1;
            const stateText =
              cellVal === 'cat' ? 'Cat Claw X' : cellVal === 'dog' ? 'Dog Paw O' : 'Empty';
            return (
              <button
                key={idx}
                ref={(el) => {
                  cellBtnRefs.current[idx] = el;
                }}
                type="button"
                data-testid={`cell-${idx}`}
                aria-label={`Row ${row}, Column ${col}: ${stateText}`}
                disabled={!canInteractBoard || cellVal !== null}
                onClick={() => onCellClick(idx)}
                onKeyDown={(e) => handleCellKeyDown(idx, e)}
                className="pointer-events-none fixed top-0 left-0 h-14 w-14 rounded-xl bg-transparent opacity-0 focus-visible:pointer-events-auto focus-visible:opacity-100"
                style={{ visibility: 'hidden' }}
              />
            );
          })}
        </div>
      )}

      {/* WebGL Context Lost recovery alert */}
      {contextLost && (
        <div
          role="alert"
          className="fixed inset-0 z-50 flex items-center justify-center bg-amber-950/75 p-4"
        >
          <div className="sand-carved-pill flex max-w-md flex-col items-center gap-3 rounded-3xl p-6 text-center">
            <h2 className="font-sand-title text-2xl font-bold">3D Graphics Paused</h2>
            <p className="font-sand-hand text-base">
              Your browser temporarily paused WebGL graphics. Waiting for recovery or reload to
              return to the beach.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="font-sand-title rounded-full bg-amber-800 px-5 py-2 text-base font-bold text-amber-50 hover:bg-amber-900"
            >
              Reload Cove
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
