import type { RoundState } from '../game/roundStateMachine';

export interface BoardHudStripProps {
  roundState: RoundState;
  showKeyHints: boolean;
  onHint: () => void;
  onNewRound: () => void;
  onCollectSouvenir: () => void;
}

function getStatusLabel(state: RoundState): string {
  if (state.phase === 'tide_washing') return '🌊 Tide washing board…';
  if (state.phase === 'souvenir_waiting') return '🐚 Tap souvenir to collect!';
  if (state.phase === 'souvenir_eating') return '✨ Collecting souvenir…';
  if (state.phase === 'round_complete') {
    if (state.gameStatus === 'cat_win') return '🐱 Taboon wins!';
    if (state.gameStatus === 'dog_win') return '🐶 Buster wins!';
    return '🤝 Friendly tie!';
  }
  if (state.isDogThinking) return '🐶 Buster is thinking…';
  if (state.config.twoPlayerMode) {
    return state.currentTurn === 'cat' ? "🐱 Cat's turn" : "🐶 Dog's turn";
  }
  return state.currentTurn === 'cat' ? '🐾 Your turn' : "🐶 Buster's turn";
}

/**
 * Top-center compact score & turn strip for Board mode (`data-testid="board-score-strip"`).
 */
export function BoardHudStrip({
  roundState,
  showKeyHints,
  onHint,
  onNewRound,
  onCollectSouvenir,
}: BoardHudStripProps) {
  const canHint =
    !roundState.config.twoPlayerMode &&
    roundState.phase === 'playing' &&
    roundState.currentTurn === 'cat' &&
    !roundState.isMoveLocked &&
    !roundState.isDogThinking &&
    !roundState.isAnimatingMove;

  const showCollect =
    roundState.phase === 'souvenir_waiting' || roundState.phase === 'tide_washing';

  return (
    <div
      data-testid="board-score-strip"
      className="sand-carved-pill pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-full px-3.5 py-1.5 text-sm sm:gap-3 sm:px-4 sm:text-base"
    >
      <span className="font-sand-title font-bold">
        🐱 {roundState.scoreStats.catWins} · 🐶 {roundState.scoreStats.dogWins} · 🤝{' '}
        {roundState.scoreStats.ties}
      </span>

      <span className="font-sand-hand opacity-90">{getStatusLabel(roundState)}</span>

      {canHint && (
        <button
          type="button"
          data-testid="hud-hint-btn"
          onClick={onHint}
          className="font-sand-hand rounded-full border border-amber-900/35 bg-amber-100/80 px-2.5 py-0.5 text-xs font-semibold text-amber-950 hover:bg-amber-200 sm:text-sm"
        >
          💡 Hint{showKeyHints ? ' [H]' : ''}
        </button>
      )}

      {showCollect && (
        <button
          type="button"
          data-testid="souvenir-collect-btn"
          onClick={onCollectSouvenir}
          className="font-sand-hand rounded-full border border-amber-900/45 bg-amber-500 px-3 py-0.5 text-xs font-bold text-white hover:bg-amber-600 sm:text-sm"
        >
          {roundState.phase === 'tide_washing'
            ? '🐚 Queue Collect'
            : `🐚 Collect${showKeyHints ? ' [Space]' : ''}`}
        </button>
      )}

      {roundState.phase === 'round_complete' && (
        <button
          type="button"
          data-testid="hud-new-round-btn"
          onClick={onNewRound}
          className="font-sand-hand rounded-full border border-amber-900/45 bg-amber-800 px-3 py-0.5 text-xs font-bold text-amber-50 hover:bg-amber-900 sm:text-sm"
        >
          Next Round{showKeyHints ? ' [R]' : ''}
        </button>
      )}
    </div>
  );
}
