// @vitest-environment happy-dom
import React, { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { BoardState, Player, WinningLine } from './ticTacToe';
import type { SouvenirType } from './souvenirs';

vi.mock('../audio/soundEffects', () => ({
  soundManager: {
    getMuted: () => false,
    toggleMute: () => false,
    startBeachAmbiance: vi.fn(),
    playCatMeow: vi.fn(),
    playDogBark: vi.fn(),
    playCollectItem: vi.fn(),
  },
}));

vi.mock('../components/BeachBoard3D', () => {
  interface MockBoardProps {
    board: BoardState;
    isInteractive: boolean;
    isMatchOver?: boolean;
    souvenir: SouvenirType | null;
    souvenirCollected: boolean;
    onCellClick: (index: number) => void;
    onCollectSouvenir: (type: SouvenirType) => void;
    onNextRound: () => void;
    onToggleCameraMode?: () => void;
    sceneRef: React.MutableRefObject<Record<string, unknown> | null>;
  }

  const MockBeachBoard3D: React.FC<MockBoardProps> = ({
    board,
    isInteractive,
    isMatchOver,
    souvenir,
    souvenirCollected,
    onCellClick,
    onCollectSouvenir,
    onNextRound,
    onToggleCameraMode,
    sceneRef,
  }) => {
    useEffect(() => {
      sceneRef.current = {
        resetAnimations: vi.fn(),
        setBoardState: vi.fn(),
        dog: { setBoardThreat: vi.fn(), triggerPetReaction: vi.fn() },
        catPaws: { triggerHappyWave: vi.fn() },
        boardTexture: { clear: vi.fn(), drawGrid: vi.fn() },
        revealSouvenir: vi.fn(),
        hideSouvenir: vi.fn(),
        triggerCharacterPet: vi.fn(),
        triggerWinningCelebration: vi.fn((_line: WinningLine) => {}),
        triggerCatClawMove: (_idx: number, cb: () => void) => cb(),
        triggerDogMove: (_idx: number, cb: () => void) => cb(),
        triggerTideWash: (cb: () => void) => cb(),
        triggerSouvenirEatSequence: (_t: SouvenirType, cb: () => void) => cb(),
      };
      return () => {
        sceneRef.current = null;
      };
    }, [sceneRef]);

    return (
      <div>
        {board.map((val: Player | null, idx: number) => (
          <button
            key={idx}
            type="button"
            data-testid={`cell-${idx}`}
            disabled={!isInteractive || val !== null}
            aria-label={`Cell ${idx}: ${val ?? 'Empty'}`}
            onClick={() => isInteractive && val === null && onCellClick(idx)}
          >
            {val ?? idx + 1}
          </button>
        ))}
        {souvenir && !souvenirCollected && (
          <button
            type="button"
            data-testid="collect-souvenir"
            onClick={() => onCollectSouvenir(souvenir)}
          >
            Collect {souvenir}
          </button>
        )}
        {onToggleCameraMode && (
          <button type="button" data-testid="toggle-fp-cat" onClick={onToggleCameraMode}>
            Toggle POV
          </button>
        )}
        {isMatchOver && (
          <button type="button" data-testid="new-round-btn" onClick={onNextRound}>
            New Round
          </button>
        )}
      </div>
    );
  };

  return { BeachBoard3D: MockBeachBoard3D };
});

import App from '../App';

describe('App React integration (happy-dom + fake timers)', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
    vi.useFakeTimers();
    document.documentElement.requestFullscreen = vi.fn().mockResolvedValue(undefined);
    document.exitFullscreen = vi.fn().mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  it('plays a 1P round through tide wash and souvenir collection, then resets score', () => {
    render(<App />);
    expect(document.body.dataset.state).toBe('title');

    // Start 1P match on Easy via TitleScreen
    fireEvent.click(screen.getByText('Puppy (Easy)'));
    fireEvent.click(screen.getByText('Step onto the Beach'));
    expect(document.body.dataset.state).toBe('playing');

    // Play until game over (cat or dog wins or tie)
    for (let turn = 0; turn < 9 && document.body.dataset.state === 'playing'; turn++) {
      const openBtn = Array.from({ length: 9 }, (_, i) => screen.queryByTestId(`cell-${i}`)).find(
        (el): el is HTMLButtonElement => el instanceof HTMLButtonElement && !el.disabled
      );
      if (!openBtn) break;
      fireEvent.click(openBtn);
      act(() => {
        vi.advanceTimersByTime(500);
      });
    }

    expect(document.body.dataset.state).toBe('gameover');

    // Advance tide + auto souvenir eat timers
    act(() => {
      vi.advanceTimersByTime(2200);
    });

    expect(screen.getByTestId('corner-hud-counter').textContent).toContain('1');
    expect(
      JSON.parse(localStorage.getItem('beach_tictactoe_game_stats_v1') || '{}').roundsPlayed
    ).toBe(1);

    // Open info panel and reset score
    fireEvent.click(screen.getByLabelText('Game rules and souvenir info'));
    fireEvent.click(screen.getByTestId('reset-score-btn'));
    expect(
      JSON.parse(localStorage.getItem('beach_tictactoe_game_stats_v1') || '{}').roundsPlayed
    ).toBe(0);
  });

  it('supports 2-Player Pass & Play alternation, modal Escape, and Home cancellation of pending AI', () => {
    render(<App />);
    fireEvent.click(screen.getByTestId('title-mode-2p'));
    fireEvent.click(screen.getByText('Step onto the Beach'));

    // Cat wins 0,1,2 against Dog 3,4 in 2P mode
    for (const cell of [0, 3, 1, 4, 2]) {
      fireEvent.click(screen.getByTestId(`cell-${cell}`));
    }
    expect(document.body.dataset.state).toBe('gameover');
    const saved = JSON.parse(localStorage.getItem('beach_tictactoe_game_stats_v1') || '{}');
    expect(saved.catWins).toBe(1);

    // Open Treasure Bag with [B], close with [Escape]
    fireEvent.keyDown(window, { key: 'b' });
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();

    // Switch back to 1P, trigger Cat move -> Dog thinking timer -> click Home before timer fires
    fireEvent.click(screen.getByLabelText('Game rules and souvenir info'));
    fireEvent.click(screen.getByTestId('two-player-toggle'));
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.click(screen.getByTestId('new-round-btn'));
    fireEvent.click(screen.getByTestId('cell-0'));

    // Return home before AI 450ms timer completes; advancing time must NOT throw or play Dog move
    fireEvent.click(screen.getByTestId('home-btn'));
    expect(document.body.dataset.state).toBe('title');
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(document.body.dataset.state).toBe('title');
  });

  it('exercises keyboard shortcuts, companion bond combos, hint, share, and settings toggles', () => {
    window.history.replaceState({}, '', '/?autostart=1');
    render(<App />);
    expect(document.body.dataset.state).toBe('playing');

    // Keyboard shortcuts: mute, time-of-day, hints, fullscreen, Cat POV toggle, pet
    fireEvent.keyDown(window, { key: 'm' });
    fireEvent.keyDown(window, { key: 't' });
    fireEvent.keyDown(window, { key: 'h' });
    fireEvent.keyDown(window, { key: 'f' });
    fireEvent.keyDown(window, { key: 'v' });
    fireEvent.keyDown(window, { key: 'v' });

    // Companion petting via [P] and alternating Buster click across cooldown
    fireEvent.keyDown(window, { key: 'p' });
    act(() => vi.advanceTimersByTime(400));
    fireEvent.click(screen.getByRole('button', { name: /Buster.*Click to pet/i }));
    act(() => vi.advanceTimersByTime(400));
    fireEvent.keyDown(window, { key: 'p' });
    act(() => vi.advanceTimersByTime(1700));

    // Hint + Share + Settings toggles inside Info panel
    fireEvent.click(screen.getByTestId('hint-btn'));
    fireEvent.change(screen.getByLabelText('Select AI Difficulty'), { target: { value: 'hard' } });
    fireEvent.click(screen.getByLabelText('Game rules and souvenir info'));
    fireEvent.click(screen.getByTestId('first-mover-toggle'));
    fireEvent.click(screen.getByTestId('reduced-motion-toggle'));
    fireEvent.click(screen.getByTestId('turbo-mode-toggle'));
    fireEvent.click(screen.getByTestId('two-player-toggle'));
    fireEvent.keyDown(window, { key: 'Escape' });

    // Restart with [R] (now Dog goes first in 2P mode) and play a Dog win: 3,0,4,1,5
    fireEvent.keyDown(window, { key: 'r' });
    for (const k of ['4', '1', '5', '2', '6']) {
      fireEvent.keyDown(window, { key: k });
    }
    expect(document.body.dataset.state).toBe('gameover');
    fireEvent.click(screen.getByTestId('share-result-btn'));

    // Pre-buffer souvenir eat with Space during turbo tide, then advance past 250ms restart debounce
    fireEvent.keyDown(window, { key: ' ' });
    act(() => vi.advanceTimersByTime(300));
    expect(screen.getByTestId('corner-hud-counter').textContent).toContain('1');

    // Space after souvenir collected starts next round
    fireEvent.keyDown(window, { key: ' ' });
    expect(document.body.dataset.state).toBe('playing');
  });
});
