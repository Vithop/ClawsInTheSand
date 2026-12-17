import { useEffect, useRef, useState } from 'react';
import { getMasteryLevel, type RpgSandboxState } from '../game/rpg/rpgSandboxStore';
import {
  BeachScene3D,
  type BeachScene3DCallbacks,
  type ProjectedCellCoord,
} from '../game/scene/beachScene3D';
import type { SouvenirCollection } from '../game/souvenirs';
import type { BoardState } from '../game/ticTacToe';
import type { WorldProgress } from '../game/worldProgress';
import type { BeachSettings, VisualPaletteId } from '../hooks/useBeachSettings';

const PALETTE_CSS_FILTER: Record<VisualPaletteId, string> = {
  classic: 'none',
  vintage: 'sepia(0.22) saturate(1.12)',
  pastel: 'brightness(1.06) saturate(0.88)',
  midnight: 'contrast(1.08) hue-rotate(-8deg)',
};

export interface BeachBoard3DProps {
  sceneRef: React.MutableRefObject<BeachScene3D | null>;
  mode: 'menu' | 'board' | 'fp';
  paused: boolean;
  photoMode: boolean;
  lowTideOpen: boolean;
  settings: BeachSettings;
  board: BoardState;
  canInteractBoard: boolean;
  worldProgress: WorldProgress;
  rpgState: RpgSandboxState;
  souvenirs: SouvenirCollection;
  callbacks: Omit<
    BeachScene3DCallbacks,
    'onContextLost' | 'onContextRestored' | 'onProjectedCells'
  >;
}

/**
 * Mounts BeachScene3D, applies lightweight CSS visual postcard palettes (NEVER backdrop-filter),
 * syncs Board & FP Island state, projects accessible semantic `<button data-testid="cell-0..8">`
 * buttons via rAF translate3d (skipping writes < 0.5px), and handles webglcontextlost recovery.
 */
export function BeachBoard3D({
  sceneRef,
  mode,
  paused,
  photoMode,
  lowTideOpen,
  settings,
  board,
  canInteractBoard,
  worldProgress,
  rpgState,
  souvenirs,
  callbacks,
}: BeachBoard3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cellBtnRefs = useRef<Array<HTMLButtonElement | null>>(Array(9).fill(null));
  const lastCellPosRef = useRef<Array<{ x: number; y: number }>>(
    Array.from({ length: 9 }, () => ({ x: -9999, y: -9999 })),
  );
  const [contextLost, setContextLost] = useState(false);

  const cbRef = useRef(callbacks);
  useEffect(() => {
    cbRef.current = callbacks;
  }, [callbacks]);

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
      onToggleFpFromGamepad: () => cbRef.current.onToggleFpFromGamepad(),
      onInteractNpc: (id) => cbRef.current.onInteractNpc(id),
      onRescueKitten: (id) => cbRef.current.onRescueKitten(id),
      onInteractShrine: () => cbRef.current.onInteractShrine(),
      onCollectKeepsake: (id) => cbRef.current.onCollectKeepsake(id),
      onPickupBottle: (id) => cbRef.current.onPickupBottle(id),
      onMoundDug: (id) => cbRef.current.onMoundDug(id),
      onBeachBallBooped: () => cbRef.current.onBeachBallBooped(),
      onSandcastleRepaired: () => cbRef.current.onSandcastleRepaired(),
      onBusterPetted: () => cbRef.current.onBusterPetted(),
      onBusterGiftedProp: (k) => cbRef.current.onBusterGiftedProp(k),
      onBusterFetchComplete: () => cbRef.current.onBusterFetchComplete(),
      onCrabBooped: () => cbRef.current.onCrabBooped(),
      onCrabRaceResult: (w) => cbRef.current.onCrabRaceResult(w),
      onCampNap: () => cbRef.current.onCampNap(),
      onCampLanternToggle: () => cbRef.current.onCampLanternToggle(),
      onTrophyRackInspect: () => cbRef.current.onTrophyRackInspect(),
      onSkillTotemToggle: () => cbRef.current.onSkillTotemToggle(),
      onCatchReefFish: () => cbRef.current.onCatchReefFish(),
      onSpotConstellation: (id) => cbRef.current.onSpotConstellation(id),
      onShootingStarWish: () => cbRef.current.onShootingStarWish(),
      onIslandHudUpdate: (snap) => cbRef.current.onIslandHudUpdate?.(snap),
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

  useEffect(() => {
    sceneRef.current?.setMode(mode, false);
  }, [mode, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setPaused(paused);
  }, [paused, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setPhotoMode(photoMode);
  }, [photoMode, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setLowTidePoolOpen(lowTideOpen);
  }, [lowTideOpen, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setTimeOfDay(settings.timeOfDay, false);
  }, [settings.timeOfDay, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setReducedMotion(settings.reducedMotion);
  }, [settings.reducedMotion, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setFpComfortSettings({
      fpFov: settings.fpFov,
      headBobIntensity: settings.reducedMotion ? 0 : settings.headBobIntensity,
      horizonLock: settings.horizonLock,
      lookSensitivity: settings.lookSensitivity,
      agilityLevel: getMasteryLevel(rpgState.xp.agility),
    });
  }, [
    settings.fpFov,
    settings.headBobIntensity,
    settings.horizonLock,
    settings.lookSensitivity,
    settings.reducedMotion,
    rpgState.xp.agility,
    sceneRef,
  ]);

  useEffect(() => {
    sceneRef.current?.syncIslandProgress(worldProgress, rpgState, souvenirs);
  }, [worldProgress, rpgState, souvenirs, settings.timeOfDay, sceneRef]);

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

      {mode === 'board' && !paused && (
        <div
          role="group"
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
                onClick={() => callbacks.onCellClick(idx)}
                onKeyDown={(e) => handleCellKeyDown(idx, e)}
                className="pointer-events-none fixed top-0 left-0 h-14 w-14 rounded-xl bg-transparent opacity-0 focus-visible:pointer-events-auto focus-visible:opacity-100"
                style={{ visibility: 'hidden' }}
              />
            );
          })}
        </div>
      )}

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
