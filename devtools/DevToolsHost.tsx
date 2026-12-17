import { useEffect, useState } from 'react';
import { isEditableEventTarget } from '../src/game/interactionGuards';
import type { RigControllerHandle } from '../src/threeJSAssets/shared/rigTypes';
import { installDevConsoleRingBuffer } from './debugDump/debugDump';
import { DebugDumpModal } from './debugDump/DebugDumpModal';
import { AnimationInspector } from './rigInspector/AnimationInspector';
import { ThreeJSEditor } from './threeJSEditor/ThreeJSEditor';

export type DevToolPanel = 'none' | 'editor' | 'inspector' | 'dump';

export interface DevToolsHostProps {
  requestedPanel?: DevToolPanel;
  onPanelChange?: (panel: DevToolPanel) => void;
  captureCanvasPng: () => string | null;
  getDogRig?: () => RigControllerHandle | null;
}

export function DevToolsHost({
  requestedPanel,
  onPanelChange,
  captureCanvasPng,
  getDogRig,
}: DevToolsHostProps) {
  const [internalPanel, setInternalPanel] = useState<DevToolPanel>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('editor') === '1') return 'editor';
    }
    return 'none';
  });

  const activePanel = requestedPanel ?? internalPanel;

  useEffect(() => {
    installDevConsoleRingBuffer();
  }, []);

  const updatePanel = (next: DevToolPanel) => {
    setInternalPanel(next);
    onPanelChange?.(next);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableEventTarget(e.target)) return;
      const key = e.key;
      if (key === 'F9') {
        e.preventDefault();
        updatePanel(activePanel === 'editor' ? 'none' : 'editor');
      } else if (key === 'F10') {
        e.preventDefault();
        updatePanel(activePanel === 'inspector' ? 'none' : 'inspector');
      } else if (key === 'F8' || (e.shiftKey && key.toLowerCase() === 'd')) {
        e.preventDefault();
        updatePanel(activePanel === 'dump' ? 'none' : 'dump');
      } else if (key === 'Escape' && activePanel !== 'none') {
        e.preventDefault();
        updatePanel('none');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (activePanel === 'editor') {
    return <ThreeJSEditor onClose={() => updatePanel('none')} />;
  }
  if (activePanel === 'inspector') {
    return <AnimationInspector liveDogRig={getDogRig?.()} onClose={() => updatePanel('none')} />;
  }
  if (activePanel === 'dump') {
    return (
      <DebugDumpModal captureCanvasPng={captureCanvasPng} onClose={() => updatePanel('none')} />
    );
  }
  return null;
}
