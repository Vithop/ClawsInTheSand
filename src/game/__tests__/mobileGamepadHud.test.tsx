// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MobileExplorationGamepad } from '../../components/MobileExplorationGamepad';

describe('MobileExplorationGamepad UI', () => {
  afterEach(() => {
    cleanup();
  });

  it('triggers move, jump hold/release, stalk, scratch, and conditional interact callbacks', () => {
    const onMoveChange = vi.fn();
    const onJumpChange = vi.fn();
    const onToggleCrouch = vi.fn();
    const onScratch = vi.fn();
    const onInteract = vi.fn();

    const { rerender } = render(
      <MobileExplorationGamepad
        isCrouched={false}
        fpPosture={{ mode: 'standing', pounceChargePct: 0, isCrouched: false }}
        interactionPrompt={null}
        onMoveChange={onMoveChange}
        onJumpChange={onJumpChange}
        onToggleCrouch={onToggleCrouch}
        onScratch={onScratch}
        onInteract={onInteract}
      />
    );

    expect(screen.queryByTestId('mobile-interact-btn')).toBeNull();

    // Stalk & Scratch buttons
    fireEvent.click(screen.getByTestId('mobile-stalk-btn'));
    expect(onToggleCrouch).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('mobile-scratch-btn'));
    expect(onScratch).toHaveBeenCalledTimes(1);

    // Jump press & release
    const jumpBtn = screen.getByTestId('mobile-jump-btn');
    fireEvent.pointerDown(jumpBtn, { pointerId: 1, clientX: 10, clientY: 10 });
    expect(onJumpChange).toHaveBeenCalledWith(true);
    fireEvent.pointerUp(jumpBtn, { pointerId: 1, clientX: 10, clientY: 10 });
    expect(onJumpChange).toHaveBeenCalledWith(false);

    // Thumbstick drag
    const stick = screen.getByTestId('mobile-move-stick');
    vi.spyOn(stick, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 100,
      height: 100,
      right: 100,
      bottom: 100,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    fireEvent.pointerDown(stick, { pointerId: 2, clientX: 50, clientY: 10 });
    expect(onMoveChange).toHaveBeenCalled();
    const lastMove = onMoveChange.mock.calls[onMoveChange.mock.calls.length - 1];
    expect(lastMove[1]).toBeGreaterThan(0.8); // pushed up -> forward
    fireEvent.pointerUp(stick, { pointerId: 2, clientX: 50, clientY: 10 });
    expect(onMoveChange).toHaveBeenLastCalledWith(0, 0);

    // Interact button appears when near an interactable
    rerender(
      <MobileExplorationGamepad
        isCrouched={true}
        fpPosture={{ mode: 'stalking', pounceChargePct: 0, isCrouched: true }}
        interactionPrompt="[E] Talk to Barnaby"
        onMoveChange={onMoveChange}
        onJumpChange={onJumpChange}
        onToggleCrouch={onToggleCrouch}
        onScratch={onScratch}
        onInteract={onInteract}
      />
    );
    expect(screen.getByText('Hold Pounce')).toBeTruthy();
    fireEvent.click(screen.getByTestId('mobile-interact-btn'));
    expect(onInteract).toHaveBeenCalledTimes(1);
  });
});
