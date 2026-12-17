import { useEffect, useRef } from 'react';
import { isEditableEventTarget } from '../game/interactionGuards';
import {
  resolveKeyboardAction,
  type KeyboardContext,
  type ResolvedKeyboardAction,
} from '../game/keyboardActions';

/**
 * Single ref-stable global window keydown listener guarded by `isEditableEventTarget(e.target)`.
 */
export function useBeachGameControls(
  context: KeyboardContext,
  onAction: (action: ResolvedKeyboardAction) => void,
): void {
  const ctxRef = useRef(context);
  const handlerRef = useRef(onAction);

  useEffect(() => {
    ctxRef.current = context;
    handlerRef.current = onAction;
  }, [context, onAction]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableEventTarget(e.target)) return;

      const action = resolveKeyboardAction(e, ctxRef.current);
      if (action.type === 'NONE') return;

      if (e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
      }
      handlerRef.current(action);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
