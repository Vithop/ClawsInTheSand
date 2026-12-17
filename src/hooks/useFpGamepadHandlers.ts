import { useMemo } from 'react';
import type React from 'react';
import { type BeachScene3D } from '../game/scene/beachScene3D';

export interface FpGamepadHandlers {
  onMoveChange: (moveRight: number, moveForward: number) => void;
  onJumpChange: (held: boolean) => void;
  onToggleCrouch: () => void;
  onScratch: () => void;
}

export function useFpGamepadHandlers(
  sceneRef: React.MutableRefObject<BeachScene3D | null>
): FpGamepadHandlers {
  return useMemo(
    () => ({
      onMoveChange: (moveRight: number, moveForward: number) => {
        sceneRef.current?.getFirstPersonController().setVirtualMove(moveRight, moveForward);
      },
      onJumpChange: (held: boolean) => {
        sceneRef.current?.getFirstPersonController().setVirtualJump(held);
      },
      onToggleCrouch: () => {
        sceneRef.current?.getFirstPersonController().toggleCrouch();
      },
      onScratch: () => {
        sceneRef.current?.getFirstPersonController().triggerScratch();
      },
    }),
    [sceneRef]
  );
}
