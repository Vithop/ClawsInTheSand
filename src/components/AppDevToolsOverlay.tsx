import { useEffect, useState, type ComponentType, type RefObject } from 'react';
import type { BeachScene3D } from '../game/scene/beachScene3D';

export type DevToolPanel = 'none' | 'editor' | 'inspector' | 'dump';

interface HostComponentProps {
  requestedPanel?: DevToolPanel;
  onPanelChange?: (panel: DevToolPanel) => void;
  captureCanvasPng: () => string | null;
  getDogRig?: () => ReturnType<BeachScene3D['getDogRig']> | null;
}

interface AppDevToolsOverlayProps {
  sceneRef: RefObject<BeachScene3D | null>;
  requestedPanel: DevToolPanel;
  onPanelChange: (panel: DevToolPanel) => void;
}

/**
 * Compile-time __ENABLE_DEVTOOLS__ bridge.
 * In production builds, `__ENABLE_DEVTOOLS__` evaluates to `false` and Vite tree-shakes
 * the dynamic `@devtools/DevToolsHost` import completely out of `dist/`.
 */
export function AppDevToolsOverlay({
  sceneRef,
  requestedPanel,
  onPanelChange,
}: AppDevToolsOverlayProps) {
  const [HostComponent, setHostComponent] = useState<ComponentType<HostComponentProps> | null>(
    null,
  );

  useEffect(() => {
    if (!__ENABLE_DEVTOOLS__) return;
    let cancelled = false;
    void import('@devtools/DevToolsHost').then((mod) => {
      if (!cancelled) {
        setHostComponent(() => mod.DevToolsHost as ComponentType<HostComponentProps>);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!__ENABLE_DEVTOOLS__ || !HostComponent) {
    return null;
  }

  return (
    <HostComponent
      requestedPanel={requestedPanel}
      onPanelChange={onPanelChange}
      captureCanvasPng={() => sceneRef.current?.captureCanvasPng() ?? null}
      getDogRig={() => sceneRef.current?.getDogRig() ?? null}
    />
  );
}
