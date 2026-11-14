import React, { useEffect, useRef } from 'react';
import {
  getBoardThreatState,
  type BoardState,
  type Player,
  type WinningLine,
} from '../game/ticTacToe';
import { BeachScene3D } from '../game/three/beachScene3D';
import { type TimeOfDay } from '../game/three/beachEnvironment';
import { type SouvenirType } from '../game/souvenirs';
import { Sparkles, Heart } from 'lucide-react';

interface BeachBoard3DProps {
  board: BoardState;
  turn: Player;
  isInteractive: boolean;
  showKeyHints?: boolean;
  winningLine: WinningLine | null;
  souvenir: SouvenirType | null;
  souvenirCollected: boolean;
  timeOfDay?: TimeOfDay;
  onCellClick: (index: number) => void;
  onCollectSouvenir: (type: SouvenirType) => void;
  onNextRound: () => void;
  onPetCharacter?: (who: 'cat' | 'dog') => void;
  sceneRef: React.MutableRefObject<BeachScene3D | null>;
}

export const BeachBoard3D: React.FC<BeachBoard3DProps> = ({
  board,
  isInteractive,
  showKeyHints = false,
  winningLine: _winningLine,
  souvenir,
  souvenirCollected,
  timeOfDay = 'sunny',
  onCellClick,
  onCollectSouvenir,
  onNextRound,
  onPetCharacter,
  sceneRef,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onCellClickRef = useRef(onCellClick);
  onCellClickRef.current = onCellClick;
  const onCollectSouvenirRef = useRef(onCollectSouvenir);
  onCollectSouvenirRef.current = onCollectSouvenir;
  const onPetCharacterRef = useRef(onPetCharacter);
  onPetCharacterRef.current = onPetCharacter;

  useEffect(() => {
    if (!mountRef.current) return;
    const container = mountRef.current;

    const scene3D = new BeachScene3D(container);
    sceneRef.current = scene3D;

    scene3D.onCellSelect((cellIndex) => {
      onCellClickRef.current(cellIndex);
    });

    scene3D.onSouvenirSelect((type) => {
      onCollectSouvenirRef.current(type);
    });

    scene3D.onCharacterPet((who) => {
      onPetCharacterRef.current?.(who);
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

    return () => {
      ro.disconnect();
      scene3D.destroy();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.isInteractive = isInteractive;
    }
  }, [isInteractive, sceneRef]);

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
    if (sceneRef.current) {
      if (souvenir && !souvenirCollected) {
        sceneRef.current.revealSouvenir(souvenir);
      } else {
        sceneRef.current.hideSouvenir();
      }
    }
  }, [souvenir, souvenirCollected, sceneRef]);

  return (
    <div className="fixed inset-0 w-full h-full overflow-hidden select-none bg-sky-300 z-0">
      <div ref={mountRef} className="w-full h-full cursor-pointer" />

      {/* Accessible Button Overlay for keyboard / screen-reader accessibility */}
      <div
        className="absolute left-1/2 bottom-6 sm:bottom-10 md:bottom-14 w-[min(480px,70vmin)] aspect-square grid grid-cols-3 grid-rows-3 p-3 pointer-events-none z-10"
        style={{
          transform: 'translateX(-50%) perspective(800px) rotateX(34deg)',
          transformOrigin: '50% 85%',
        }}
        aria-label="3D Sand Tic-Tac-Toe Board"
      >
        {board.map((cellValue, idx) => {
          const row = Math.floor(idx / 3) + 1;
          const col = (idx % 3) + 1;
          const showBadge = showKeyHints && isInteractive && cellValue === null && !souvenir;
          const label = cellValue
            ? `Row ${row}, Column ${col} (Key ${idx + 1}): ${
                cellValue === 'cat' ? 'Cat scratch' : 'Dog paw'
              }`
            : `Row ${row}, Column ${col} (Key ${idx + 1}): Empty, scratch here`;

          return (
            <button
              key={idx}
              type="button"
              tabIndex={isInteractive && cellValue === null ? 0 : -1}
              aria-label={label}
              disabled={!isInteractive || cellValue !== null}
              onClick={() => isInteractive && cellValue === null && onCellClick(idx)}
              className={`w-full h-full pointer-events-none focus:pointer-events-auto rounded-xl transition-all cursor-pointer flex items-center justify-center font-black text-amber-950 ${
                showBadge
                  ? 'opacity-100'
                  : 'opacity-0 focus:opacity-100 focus:bg-amber-300/30 focus:ring-2 focus:ring-amber-500'
              }`}
            >
              <span className="text-sm sm:text-base font-black bg-white/95 text-amber-950 border border-amber-300 px-3 py-1 rounded-full shadow-md">
                {idx + 1}
              </span>
            </button>
          );
        })}
      </div>

      {/* Souvenir Presentation Overlay (Outer container pointer-events-none so Buster/3D canvas remain clickable) */}
      {souvenir && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-20 animate-fade-in">
          {!souvenirCollected ? (
            <div className="flex flex-col items-center group pointer-events-auto">
              <button
                type="button"
                data-testid="collect-souvenir"
                aria-label={`Collect ${souvenir} souvenir`}
                onClick={() => onCollectSouvenir(souvenir)}
                className="relative flex flex-col items-center p-6 rounded-3xl bg-white/95 border-2 border-amber-300 shadow-2xl hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer group focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
              >
                <div className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-amber-400 text-white flex items-center justify-center shadow-lg animate-spin">
                  <Sparkles className="w-5 h-5 text-amber-950" />
                </div>

                <div className="w-24 h-24 rounded-2xl flex items-center justify-center mb-2">
                  {souvenir === 'fish' && (
                    <div className="relative text-6xl drop-shadow-lg transform -rotate-12 group-hover:rotate-0 transition-transform">
                      🐟
                      <span className="absolute -top-1 -right-2 text-xs bg-cyan-400 text-cyan-950 px-2 py-0.5 rounded-full font-bold shadow-xs">
                        Fresh!
                      </span>
                    </div>
                  )}

                  {souvenir === 'kitten' && (
                    <div className="relative text-6xl drop-shadow-lg transform group-hover:scale-110 transition-transform">
                      🐚
                      <span className="absolute top-1 left-2 text-3xl">🐱</span>
                      <Heart className="absolute -top-2 -right-1 w-5 h-5 text-rose-500 fill-rose-500" />
                    </div>
                  )}

                  {souvenir === 'bone' && (
                    <div className="relative text-6xl drop-shadow-lg transform rotate-45 group-hover:rotate-12 transition-transform">
                      🦴
                      <span className="absolute -bottom-1 -left-2 text-xs bg-amber-500 text-white px-2 py-0.5 rounded-full font-bold shadow-xs">
                        Buster&apos;s!
                      </span>
                    </div>
                  )}
                </div>

                <div className="text-center">
                  <span className="block font-black text-amber-950 text-lg tracking-wide">
                    {souvenir === 'fish' && 'Snack on Fish!'}
                    {souvenir === 'kitten' && 'Rescue Kitten!'}
                    {souvenir === 'bone' && 'Give Buster Bone!'}
                  </span>
                  <span className="text-xs text-amber-900 font-medium">
                    {souvenir === 'fish' && 'The 3D tide washed up a fresh catch for you'}
                    {souvenir === 'kitten' && 'A tie left a cozy kitten in a seashell souvenir'}
                    {souvenir === 'bone' && 'Tide left a tasty bone for your dog buddy Buster'}
                  </span>
                </div>

                <div className="mt-3 px-4 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold text-xs rounded-full shadow-md group-hover:shadow-lg flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Click to Collect</span>
                </div>
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center bg-white/95 p-6 rounded-3xl border-2 border-amber-300 shadow-2xl text-center max-w-xs animate-scale-up pointer-events-auto">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-3">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-black text-amber-950 mb-1">Added to Collection!</h3>
              <p className="text-xs text-amber-800/80 mb-4 font-medium">
                The tide has smoothed the beach clean and ready for another match!
              </p>
              <button
                type="button"
                data-start="true"
                onClick={onNextRound}
                className="w-full py-3 px-5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 active:scale-98 text-white font-bold text-sm rounded-xl shadow-lg hover:shadow-xl transition-all cursor-pointer flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
              >
                <span>🐾 Carve New Board</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
