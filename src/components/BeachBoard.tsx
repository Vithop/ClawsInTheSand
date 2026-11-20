import React, { useEffect, useRef, useState } from 'react';
import { type BoardState, type Player, type WinningLine } from '../game/ticTacToe';
import { SandCanvasEngine } from '../game/sandCanvas';
import { type SouvenirType } from '../game/souvenirs';
import { Sparkles, Heart } from 'lucide-react';

interface BeachBoardProps {
  board: BoardState;
  turn: Player;
  isInteractive: boolean;
  winningLine: WinningLine | null;
  souvenir: SouvenirType | null;
  souvenirCollected: boolean;
  onCellClick: (index: number) => void;
  onCollectSouvenir: (type: SouvenirType) => void;
  onNextRound: () => void;
  engineRef: React.MutableRefObject<SandCanvasEngine | null>;
}

export const BeachBoard: React.FC<BeachBoardProps> = ({
  board,
  isInteractive,
  winningLine,
  souvenir,
  souvenirCollected,
  onCellClick,
  onCollectSouvenir,
  onNextRound,
  engineRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hoveredCell, setHoveredCell] = useState<number | null>(null);

  // Initialize and mount Sand Canvas Engine
  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return;

    const canvas = canvasRef.current;
    const container = containerRef.current;
    const rect = container.getBoundingClientRect();
    const size = Math.min(rect.width, rect.height || 540);

    const engine = new SandCanvasEngine(canvas);
    engine.resize(size, size);
    engine.startLoop();
    engineRef.current = engine;

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          const s = Math.min(width, height, 580);
          engine.resize(s, s);
        }
      }
    });

    ro.observe(container);

    return () => {
      ro.disconnect();
      engine.stopLoop();
      engineRef.current = null;
    };
  }, [engineRef]);

  // Sync board state changes with canvas engine
  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.setBoardState(board, winningLine);
    }
  }, [board, winningLine, engineRef]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isInteractive || !canvasRef.current || !engineRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const cell = engineRef.current.getCellAtPoint(x, y);
    if (cell !== null && board[cell] === null) {
      onCellClick(cell);
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isInteractive || !canvasRef.current || !engineRef.current) {
      setHoveredCell(null);
      return;
    }
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const cell = engineRef.current.getCellAtPoint(x, y);
    if (cell !== null && board[cell] === null) {
      setHoveredCell(cell);
    } else {
      setHoveredCell(null);
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full max-w-[560px] aspect-square mx-auto flex items-center justify-center p-2 select-none"
    >
      {/* Decorative Sandy Beach Board Frame */}
      <div className="absolute inset-2 rounded-3xl bg-amber-900/10 shadow-2xl pointer-events-none ring-8 ring-amber-200/50 -z-10" />

      {/* Sand Canvas Surface */}
      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        onMouseMove={handleCanvasMouseMove}
        onMouseLeave={() => setHoveredCell(null)}
        className={`w-full h-full rounded-2xl shadow-inner transition-cursor duration-200 ${
          isInteractive && hoveredCell !== null
            ? 'cursor-pointer'
            : isInteractive
              ? 'cursor-crosshair'
              : 'cursor-default'
        }`}
        style={{ touchAction: 'none' }}
      />

      {/* Accessible Button Overlay for keyboard / screen-reader accessibility */}
      <div
        className="absolute inset-0 grid grid-cols-3 grid-rows-3 p-6 pointer-events-none"
        aria-label="Sand Tic-Tac-Toe Board"
      >
        {board.map((cellValue, idx) => {
          const row = Math.floor(idx / 3) + 1;
          const col = (idx % 3) + 1;
          const label = cellValue
            ? `Row ${row}, Column ${col}: ${cellValue === 'cat' ? 'Cat scratch' : 'Dog paw'}`
            : `Row ${row}, Column ${col}: Empty, scratch here`;

          return (
            <button
              key={idx}
              type="button"
              tabIndex={isInteractive && cellValue === null ? 0 : -1}
              aria-label={label}
              disabled={!isInteractive || cellValue !== null}
              onClick={() => isInteractive && cellValue === null && onCellClick(idx)}
              className="w-full h-full pointer-events-auto opacity-0 focus:opacity-100 focus:bg-amber-300/30 focus:ring-2 focus:ring-amber-500 rounded-xl transition-all"
            />
          );
        })}
      </div>

      {/* Souvenir Presentation Overlay (Washed up by the tide) */}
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
                {/* Sparkle badge */}
                <div className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-amber-400 text-white flex items-center justify-center shadow-lg animate-spin">
                  <Sparkles className="w-5 h-5 text-amber-950" />
                </div>

                {/* Souvenir Icon / Illustration */}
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
                      <Heart className="absolute -top-2 -right-1 w-5 h-5 text-rose-500 fill-rose-500 animate-pulse" />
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

                {/* Call to action label */}
                <div className="text-center">
                  <span className="block font-black text-amber-950 text-lg tracking-wide">
                    {souvenir === 'fish' && 'Snack on Fish!'}
                    {souvenir === 'kitten' && 'Rescue Kitten!'}
                    {souvenir === 'bone' && 'Give Buster Bone!'}
                  </span>
                  <span className="text-xs text-amber-900 font-medium">
                    {souvenir === 'fish' && 'The tide washed up a fresh catch for you'}
                    {souvenir === 'kitten' && 'A tie left a cozy kitten in a seashell souvenir'}
                    {souvenir === 'bone' && 'Tide left a tasty bone for your dog buddy'}
                  </span>
                </div>

                <div className="mt-3 px-4 py-1.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white font-bold text-xs rounded-full shadow-md group-hover:shadow-lg flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Click to Collect</span>
                </div>
              </button>
            </div>
          ) : (
            /* Collected state - Option to Start Next Round */
            <div className="flex flex-col items-center bg-white/95 p-6 rounded-3xl border-2 border-amber-300 shadow-2xl text-center max-w-xs animate-scale-up pointer-events-auto">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-3">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-black text-amber-950 mb-1">Added to Collection!</h3>
              <p className="text-xs text-amber-900 mb-4 font-semibold">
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
