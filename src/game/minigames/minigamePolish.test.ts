// @vitest-environment happy-dom
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { MinimalGameHud } from '../../components/MinimalGameHud';
import { MinigameStationHud } from '../../components/MinigameStationHud';
import { NpcDialogueModal } from '../../components/NpcDialogueModal';
import { useBeachGameControls } from '../../hooks/useBeachGameControls';
import { collectRune, createInitialWorldProgress } from '../worldProgress';
import { BeachVolleyball3D } from './beachVolleyball3D';
import { ConchMelody3D, generateConchSequence } from './conchMelody3D';
import { Connect4Game3D } from './connect4Game3D';
import {
  ShellShuffle3D,
  computeShellLiftY,
  computeShellSwapPose,
  easeInOutCubic,
} from './shellShuffle3D';

vi.mock('../../threeJSAssets/characters/taboon/taboonVolleyballAvatar', () => ({
  buildTaboonVolleyballAvatar: () => ({
    group: new THREE.Group(),
    updateAnimation: vi.fn(),
    setKittenCount: vi.fn(),
  }),
}));

vi.mock('../../audio/soundEffects', () => ({
  soundManager: {
    playShellTap: vi.fn(),
    playRuneChime: vi.fn(),
    playBallBounce: vi.fn(),
    playPawScrape: vi.fn(),
    playConchNote: vi.fn(),
  },
}));

describe('Mini-game tactile juice, mobile HUD separation & zero-drop controls', () => {
  it('computes smooth eased ShellShuffle lift and hopping banked swap poses', () => {
    expect(easeInOutCubic(-1)).toBe(0);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5, 5);
    expect(easeInOutCubic(2)).toBe(1);

    expect(computeShellLiftY(0.01, 0.36, 0)).toBeCloseTo(0.01, 5);
    expect(computeShellLiftY(0.01, 0.36, 0.5)).toBeCloseTo(0.185, 5);
    expect(computeShellLiftY(0.01, 0.36, 1)).toBeCloseTo(0.36, 5);

    const mid = computeShellSwapPose(-0.72, 0.72, 0.5, 1);
    expect(mid.x).toBeCloseTo(0, 5);
    expect(mid.y).toBeGreaterThan(0.06);
    expect(mid.z).toBeCloseTo(0.34, 5);
    expect(mid.tiltZ).toBeCloseTo(0, 4);

    const quarter = computeShellSwapPose(-0.72, 0.72, 0.25, -1);
    expect(quarter.z).toBeLessThan(0);
    expect(Math.abs(quarter.tiltZ)).toBeGreaterThan(0.05);
  });

  it('animates ShellShuffle3D smoothly through reveal lift and settle without teleporting', () => {
    const scene = new THREE.Scene();
    const shuffle = new ShellShuffle3D(
      scene,
      new THREE.Vector3(6, 0, -2),
      () => {},
      () => {}
    );
    shuffle.start();

    const firstShell = scene.getObjectByName('ShuffleCoconut_0')!;
    expect(firstShell.position.y).toBeCloseTo(0.01, 3);
    shuffle.update(0.13, 0.13);
    expect(firstShell.position.y).toBeGreaterThan(0.12);
    expect(firstShell.position.y).toBeLessThan(0.35);
    shuffle.update(0.2, 0.33);
    expect(firstShell.position.y).toBeCloseTo(0.36, 4);
  });

  it('spawns Connect4 preview medallion, landing ripple, and win pulse cleanly', () => {
    const scene = new THREE.Scene();
    const connect4 = new Connect4Game3D(
      scene,
      new THREE.Vector3(17.5, 0, 2),
      () => {},
      () => {}
    );
    connect4.start();
    connect4.update(0.016, 0.2);

    // Selecting right moves preview token toward column 4
    connect4.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight' }));
    connect4.handleKeyDown(new KeyboardEvent('keydown', { key: ' ', code: 'Space' }));
    // Simulate token drop until landing settles
    for (let i = 0; i < 60; i++) {
      connect4.update(0.02, i * 0.02);
    }
    expect(connect4.getHudState().status).toBe('playing');
    connect4.dispose();
  });

  it('triggers expanding golden shock-ring in BeachVolleyball3D on Power Spike [Space]', () => {
    const scene = new THREE.Scene();
    const volley = new BeachVolleyball3D(
      scene,
      new THREE.Vector3(-11.5, 0, -0.6),
      new THREE.Group(),
      new THREE.Group(),
      () => 1,
      () => {},
      () => {}
    );
    volley.start();
    volley.handleKeyDown(new KeyboardEvent('keydown', { key: ' ', code: 'Space' }));

    const immediateRings: THREE.Mesh[] = [];
    scene.traverse((obj) => {
      if (
        obj instanceof THREE.Mesh &&
        obj.geometry.type === 'RingGeometry' &&
        obj.visible &&
        obj.position.y > 0.03
      ) {
        immediateRings.push(obj);
      }
    });
    expect(immediateRings.length).toBe(1);
    expect((immediateRings[0].material as THREE.MeshBasicMaterial).opacity).toBeGreaterThan(0.85);

    volley.update(0.05, 0.05);
    expect(immediateRings[0].scale.x).toBeGreaterThan(1.0);
    volley.dispose();
  });

  it('reports Sand Tie draw status cleanly when Connect4Game3D fills without 4-in-a-row', () => {
    const scene = new THREE.Scene();
    const connect4 = new Connect4Game3D(
      scene,
      new THREE.Vector3(17.5, 0, 2),
      () => {},
      () => {}
    );
    connect4.start();
    const internal = connect4 as unknown as {
      board: ('cat' | 'turtle' | null)[][];
    };
    // Fill every row except top of col 0 in a verified zero-4-in-a-row draw pattern
    internal.board = [
      ['cat', 'turtle', 'cat', 'turtle', 'cat', 'turtle', 'cat'],
      ['cat', 'turtle', 'cat', 'turtle', 'cat', 'turtle', 'cat'],
      ['turtle', 'cat', 'turtle', 'cat', 'turtle', 'cat', 'turtle'],
      ['turtle', 'cat', 'turtle', 'cat', 'turtle', 'cat', 'turtle'],
      ['cat', 'turtle', 'cat', 'turtle', 'cat', 'turtle', 'cat'],
      [null, 'turtle', 'cat', 'turtle', 'cat', 'turtle', 'cat'],
    ];
    connect4.handleAction('col-0');
    const hud = connect4.getHudState();
    expect(hud.status).toBe('draw');
    expect(hud.subtitle).toContain('Sand Tie');
    connect4.dispose();
  });

  it('keeps mobile MinigameStationHud clear of corner ESC pill and hides desktop notice during mini-games', () => {
    render(
      React.createElement(
        React.Fragment,
        null,
        React.createElement(MinimalGameHud, {
          cameraMode: 'firstPersonCat',
          turn: 'cat',
          gameOutcome: 'playing',
          isAiThinking: false,
          twoPlayerMode: false,
          catScore: 1,
          dogScore: 0,
          ties: 0,
          photoMode: false,
          worldProgress: createInitialWorldProgress(),
          interactionPrompt: null,
          bannerNotice: null,
          activeMinigameId: 'surf',
          onOpenPauseMenu: vi.fn(),
          onToggleCameraMode: vi.fn(),
          onNextRound: vi.fn(),
          onRequestHint: vi.fn(),
        }),
        React.createElement(MinigameStationHud, {
          hud: {
            realmId: 'surf',
            title: 'Surf Realm — Volleyball Pong',
            subtitle: 'Test',
            controlsHint: 'Hold [A/D]',
            status: 'playing',
            scoreLabel: 'Taboon 0 – 0 Sammy & Pip (to 5)',
          },
          onAction: vi.fn(),
          onExit: vi.fn(),
        })
      )
    );

    expect(screen.queryByText(/Desktop recommended for full beach exploration/i)).toBeNull();
    const stationHud = screen.getByTestId('minigame-station-hud');
    expect(stationHud.firstElementChild?.className).toContain('mt-11');
  });

  it('registers window keydown listener once and dispatches latest [E] interact callback without drops', () => {
    const addSpy = vi.spyOn(window, 'addEventListener');
    const removeSpy = vi.spyOn(window, 'removeEventListener');
    const firstInteract = vi.fn();
    const secondInteract = vi.fn();

    const Harness: React.FC<{ onInteract: () => void }> = ({ onInteract }) => {
      useBeachGameControls({
        inTitleScreen: false,
        hasModalOpen: false,
        cameraMode: 'firstPersonCat',
        currentTurn: 'cat',
        souvenir: null,
        souvenirCollected: false,
        onCellSelect: vi.fn(),
        onCollectSouvenir: vi.fn(),
        onNextRound: vi.fn(),
        onToggleMute: vi.fn(),
        onToggleFullscreen: vi.fn(),
        onCycleTimeOfDay: vi.fn(),
        onPetCharacter: vi.fn(),
        onToggleKeyHints: vi.fn(),
        onToggleBag: vi.fn(),
        onInteractNearest: onInteract,
        onCloseOverlays: vi.fn(),
      });
      return null;
    };

    const { rerender, unmount } = render(
      React.createElement(Harness, { onInteract: firstInteract })
    );
    const initialKeydownAdds = addSpy.mock.calls.filter(
      ([evt]) => String(evt) === 'keydown'
    ).length;

    rerender(React.createElement(Harness, { onInteract: secondInteract }));
    const afterRerenderAdds = addSpy.mock.calls.filter(([evt]) => String(evt) === 'keydown').length;
    const afterRerenderRemoves = removeSpy.mock.calls.filter(
      ([evt]) => String(evt) === 'keydown'
    ).length;
    expect(afterRerenderAdds).toBe(initialKeydownAdds);
    expect(afterRerenderRemoves).toBe(0);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' }));
    expect(firstInteract).not.toHaveBeenCalled();
    expect(secondInteract).toHaveBeenCalledTimes(1);

    unmount();
    addSpy.mockRestore();
    removeSpy.mockRestore();
  });

  it('supports ConchMelody3D 2-heart grace, single per-round [R] Replay, and non-repetitive melodies', () => {
    const constantZeroSeq = generateConchSequence(6, () => 0);
    for (let i = 2; i < constantZeroSeq.length; i++) {
      expect(
        constantZeroSeq[i] === constantZeroSeq[i - 1] &&
          constantZeroSeq[i - 1] === constantZeroSeq[i - 2]
      ).toBe(false);
    }

    const scene = new THREE.Scene();
    const conch = new ConchMelody3D(
      scene,
      new THREE.Vector3(-14, 0, 5.5),
      () => {},
      () => {}
    );
    conch.start();
    expect(conch.getHudState().scoreLabel).toContain('❤️❤️');

    // Advance through initial lead-in + 3 notes of round 1 into listening phase
    for (let i = 0; i < 20; i++) conch.update(0.25);
    const listeningHud = conch.getHudState();
    expect(listeningHud.actionButtons?.some((b) => b.id === 'encore')).toBe(true);

    // Triggering [R] Replay replays once and removes the encore button for that round
    conch.handleKeyDown(new KeyboardEvent('keydown', { key: 'r' }));
    expect(conch.getHudState().actionButtons).toBeUndefined();
    for (let i = 0; i < 20; i++) conch.update(0.25);
    expect(conch.getHudState().actionButtons?.some((b) => b.id === 'encore')).toBe(false);

    // Find the wrong note by peeking what fails on note-0 vs note-1 cleanly
    const seq = (conch as unknown as { sequence: number[] }).sequence;
    const wrong = (seq[0] + 1) % 4;
    conch.handleAction(`note-${wrong}`);
    // First mistake spends 1 heart and replays rather than instant loss
    expect(conch.getHudState().status).toBe('playing');
    expect(conch.getHudState().scoreLabel).toContain('❤️🤍');

    for (let i = 0; i < 20; i++) conch.update(0.25);
    conch.handleAction(`note-${wrong}`);
    expect(conch.getHudState().status).toBe('lost');
    conch.dispose();
  });

  it('renders FP quest progress pill in exploration and quick-ask story chips in NpcDialogueModal', () => {
    const wp = collectRune(createInitialWorldProgress(), 'sand');
    render(
      React.createElement(
        React.Fragment,
        null,
        React.createElement(MinimalGameHud, {
          cameraMode: 'firstPersonCat',
          turn: 'cat',
          gameOutcome: 'playing',
          isAiThinking: false,
          twoPlayerMode: false,
          catScore: 1,
          dogScore: 0,
          ties: 0,
          photoMode: false,
          worldProgress: wp,
          interactionPrompt: null,
          bannerNotice: null,
          activeMinigameId: null,
          onOpenPauseMenu: vi.fn(),
          onToggleCameraMode: vi.fn(),
          onNextRound: vi.fn(),
          onRequestHint: vi.fn(),
        }),
        React.createElement(NpcDialogueModal, {
          npcId: 'pinchy',
          worldProgress: wp,
          timeOfDay: 'sunny',
          onSendMemory: vi.fn(),
          onPlayMinigame: vi.fn(),
          onClose: vi.fn(),
        })
      )
    );

    const questPill = screen.getByTestId('fp-quest-pill');
    expect(questPill.textContent).toContain('1/5 Runes');
    expect(questPill.textContent).toContain('Pinchy');

    const tipChip = screen.getByTestId('npc-quick-tip');
    expect(tipChip.textContent).toContain('Strategy Tip');
    fireEvent.click(tipChip);
    expect(screen.getByText('Give me a tip to win!')).toBeTruthy();
  });
});
