import { useCallback } from 'react';
import type { BeachScene3D } from '../game/scene/beachScene3D';

export interface FpGamepadHandlers {
  onMoveStick: (nx: number, ny: number, autoSprint: boolean) => void;
  onBoopPress: () => void;
  onJumpChange: (held: boolean) => void;
  onCrouchToggle: () => void;
  onInteractOrSenseChange: (held: boolean, hasInteractable: boolean) => void;
}

/**
 * Bridges MobileExplorationGamepad pointer-captured thumbstick and action buttons
 * cleanly into FirstPersonCatController inside BeachScene3D.
 */
export function useFpGamepadHandlers(
  sceneRef: React.RefObject<BeachScene3D | null>,
): FpGamepadHandlers {
  const onMoveStick = useCallback(
    (nx: number, ny: number, autoSprint: boolean) => {
      sceneRef.current?.setFpVirtualMove(nx, ny, autoSprint);
    },
    [sceneRef],
  );

  const onBoopPress = useCallback(() => {
    sceneRef.current?.triggerFpPrimaryAction();
  }, [sceneRef]);

  const onJumpChange = useCallback(
    (held: boolean) => {
      sceneRef.current?.setFpVirtualJump(held);
    },
    [sceneRef],
  );

  const onCrouchToggle = useCallback(() => {
    sceneRef.current?.toggleFpCrouch();
  }, [sceneRef]);

  const onInteractOrSenseChange = useCallback(
    (held: boolean, hasInteractable: boolean) => {
      if (hasInteractable && held) {
        sceneRef.current?.triggerFpInteract();
        return;
      }
      sceneRef.current?.setFpVirtualCatSense(held);
    },
    [sceneRef],
  );

  return {
    onMoveStick,
    onBoopPress,
    onJumpChange,
    onCrouchToggle,
    onInteractOrSenseChange,
  };
}
