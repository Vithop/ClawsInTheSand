// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type BeachScene3D } from '../game/scene/beachScene3D';
import { type IslandInteractable } from '../threeJSAssets/environment/islandLandmarks';
import { useCompanionBond } from './useCompanionBond';
import { useIslandAdventure } from './useIslandAdventure';

vi.mock('../audio/soundEffects', () => ({
  soundManager: {
    playCatMeow: vi.fn(),
    playRuneChime: vi.fn(),
    playCoronationFanfare: vi.fn(),
  },
}));

vi.mock('../game/ai/npcAiManager', () => ({
  npcAiManager: { warmup: vi.fn() },
}));

describe('useCompanionBond & useIslandAdventure hooks', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });

  it('tracks petting bond, cooldown throttling, and Best Beach Buddies combo', () => {
    const triggerCharacterPet = vi.fn();
    const sceneRef = { current: { triggerCharacterPet } as unknown as BeachScene3D };
    const spawnEmotes = vi.fn();
    const setBannerNotice = vi.fn();

    const { result } = renderHook(() =>
      useCompanionBond({ sceneRef, spawnEmotes, setBannerNotice })
    );

    act(() => result.current.handlePetCharacter('cat'));
    expect(result.current.bondCount).toBe(1);
    expect(result.current.recentlyPetted).toBe('cat');

    // Immediate repeat on same character is throttled
    act(() => result.current.handlePetCharacter('cat'));
    expect(result.current.bondCount).toBe(1);

    // Alternating pet triggers Best Beach Buddies combo
    act(() => result.current.handlePetCharacter('dog'));
    expect(result.current.bondCount).toBe(2);
    expect(triggerCharacterPet).toHaveBeenCalledWith('cat');
    expect(triggerCharacterPet).toHaveBeenCalledWith('dog');

    act(() => vi.advanceTimersByTime(1700));
    expect(result.current.recentlyPetted).toBeNull();
  });

  it('handles free roam, NPC/kitten/shrine interactions, minigame launches, and coronation', () => {
    const startMinigame = vi.fn();
    const syncWorldProgress = vi.fn();
    const sceneRef = {
      current: { startMinigame, syncWorldProgress } as unknown as BeachScene3D,
    };
    const setCameraMode = vi.fn((updater) =>
      typeof updater === 'function' ? updater('board') : updater
    );
    const setTimeOfDay = vi.fn();
    const setBannerNotice = vi.fn();
    const onLeaveBoard = vi.fn();
    const onStartBoardGame = vi.fn();

    const { result } = renderHook(() =>
      useIslandAdventure({
        sceneRef,
        gameOutcome: 'cat_win',
        setCameraMode,
        setTimeOfDay,
        setBannerNotice,
        onLeaveBoard,
        onStartBoardGame,
      })
    );

    act(() => vi.advanceTimersByTime(10));
    expect(result.current.worldProgress.runesCollected).toContain('sand');

    // Enter free roam & toggle camera mode from board
    act(() => result.current.enterFreeRoam());
    expect(onLeaveBoard).toHaveBeenCalled();
    act(() => result.current.toggleCameraMode());

    // Interact with NPC
    act(() =>
      result.current.setNearestInteractable({
        id: 'npc_pinchy',
        kind: 'npc',
        npcId: 'pinchy',
        label: 'Pinchy',
      } as IslandInteractable)
    );
    act(() => result.current.handleInteractNearest());
    expect(result.current.activeNpcId).toBe('pinchy');

    // Launch sand board game vs island minigame vs sunny volleyball override
    act(() => result.current.handlePlayMinigameFromDialogue('sand'));
    expect(onStartBoardGame).toHaveBeenCalled();
    act(() => result.current.handlePlayMinigameFromDialogue('surf', true));
    expect(setTimeOfDay).toHaveBeenCalledWith('sunny');
    expect(startMinigame).toHaveBeenCalledWith('surf');

    // Rescue kitten
    act(() =>
      result.current.setNearestInteractable({
        id: 'kitten_pier',
        kind: 'kitten',
        label: 'Kitten',
      } as IslandInteractable)
    );
    act(() => result.current.handleInteractNearest());
    expect(result.current.worldProgress.kittensFound).toContain('kitten_pier');

    // Socket partial rune, then win remaining 4 realms and trigger coronation
    act(() =>
      result.current.setNearestInteractable({
        id: 'beach_shrine',
        kind: 'shrine',
        label: 'Shrine',
      } as IslandInteractable)
    );
    act(() => result.current.handleInteractNearest());
    expect(result.current.worldProgress.runesSocketed).toEqual(['sand']);
    act(() => result.current.handleInteractNearest()); // 0 newly socketed branch

    for (const realm of ['castle', 'surf', 'sky', 'deep'] as const) {
      act(() => result.current.handleWinRealm(realm));
    }
    act(() => result.current.handleInteractNearest());
    expect(result.current.worldProgress.isKingOfTheBeach).toBe(true);
    expect(result.current.isCoronationOpen).toBe(true);
    expect(result.current.checkpointLedger.allRealmsVerifiedInSession).toBe(true);
    expect(result.current.checkpointLedger.coronationReachedAtMs).not.toBeNull();
    expect(setTimeOfDay).toHaveBeenCalledWith('starlight');
    act(() => result.current.closeCoronation());
    expect(result.current.isCoronationOpen).toBe(false);
    act(() => result.current.handleInteractNearest()); // Already crowned branch re-opens coronation screen
    expect(result.current.isCoronationOpen).toBe(true);

    // Record NPC memory and reset progress
    act(() => result.current.handleRecordNpcMemory('buster', 'Woof!'));
    expect(result.current.worldProgress.npcMemories.buster).toContain('Woof!');
    const prevNonce = result.current.checkpointLedger.sessionNonce;
    act(() => result.current.resetAdventureProgress());
    expect(result.current.worldProgress.isKingOfTheBeach).toBe(false);
    expect(result.current.isCoronationOpen).toBe(false);
    expect(result.current.checkpointLedger.sessionNonce).not.toBe(prevNonce);
    expect(result.current.checkpointLedger.verifiedRealmCount).toBe(0);
  });
});
