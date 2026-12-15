// @vitest-environment happy-dom
import React from 'react';
import { render, screen } from '@testing-library/react';
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { MinimalGameHud } from '../../components/MinimalGameHud';
import { MinigameStationHud } from '../../components/MinigameStationHud';
import { useBeachGameControls } from '../../hooks/useBeachGameControls';
import { createInitialWorldProgress } from '../worldProgress';
import { BeachVolleyball3D } from './beachVolleyball3D';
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
    volley.update(0.05, 0.05);

    const visibleRings: THREE.Mesh[] = [];
    scene.traverse((obj) => {
      if (
        obj instanceof THREE.Mesh &&
        obj.geometry.type === 'RingGeometry' &&
        obj.visible &&
        obj.position.y > 0.03
      ) {
        visibleRings.push(obj);
      }
    });
    expect(visibleRings.length).toBe(1);
    expect(visibleRings[0].scale.x).toBeGreaterThan(1.0);
    volley.dispose();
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
});
