import React, { useCallback, useEffect, useRef, useState } from 'react';
import { type RoundState } from '../src/game/roundStateMachine';
import { type BeachScene3D } from '../src/game/scene/beachScene3D';
import { DebugDumpModal } from './debugDump/DebugDumpModal';
import { type PlaytestSettingsSnapshot, type PlaytestUiSnapshot } from './debugDump/debugDump';
import { usePlaytestDebugDump } from './debugDump/usePlaytestDebugDump';
import { ThreeJSEditor } from './threeJSEditor/ThreeJSEditor';
import { ASSET_CATALOG, type AssetId } from './threeJSEditor/assetCatalog';

export interface DevToolsControlsHandle {
  triggerDebugDump: () => void;
  closeDebugDump: () => void;
}

export interface DevToolsHostProps {
  isEditorOpen: boolean;
  onExitEditor: () => void;
  sceneRef: React.MutableRefObject<BeachScene3D | null>;
  roundStateRef: React.MutableRefObject<RoundState>;
  settings: PlaytestSettingsSnapshot;
  ui: PlaytestUiSnapshot;
  setBannerNotice: (msg: string | null) => void;
  controlsRef: React.MutableRefObject<DevToolsControlsHandle | null>;
  onDebugOpenChange: (isOpen: boolean) => void;
  onClearLocalState: () => void;
}

function getInitialEditorAsset(): AssetId {
  if (typeof window === 'undefined') return 'dog';
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('asset') ?? params.get('animal');
  const param = raw === 'cat' ? 'taboon' : raw;
  return ASSET_CATALOG.some((a) => a.id === param) ? (param as AssetId) : 'dog';
}

/**
 * Unified dev-only overlay hosting the Three.js Asset Studio and Playtest Debug Dump tools.
 * Dynamically imported only when `__ENABLE_DEVTOOLS__` is true so production bundles stay clean.
 */
export const DevToolsHost: React.FC<DevToolsHostProps> = ({
  isEditorOpen,
  onExitEditor,
  sceneRef,
  roundStateRef,
  settings,
  ui,
  setBannerNotice,
  controlsRef,
  onDebugOpenChange,
  onClearLocalState,
}) => {
  const editorCaptureRef = useRef<(() => string | null) | null>(null);
  const [initialAsset] = useState<AssetId>(getInitialEditorAsset);

  const registerEditorCapture = useCallback((fn: (() => string | null) | null) => {
    editorCaptureRef.current = fn;
  }, []);

  const {
    isDebugModalOpen,
    isDebugOpenRaw,
    isUploading,
    dump,
    screenshotDataUrl,
    uploadResult,
    triggerDebugDump,
    retakeScreenshot,
    sendWithNote,
    closeDebugDump,
  } = usePlaytestDebugDump({
    sceneRef,
    editorCaptureRef,
    roundStateRef,
    settings,
    ui,
    setBannerNotice,
  });

  useEffect(() => {
    controlsRef.current = { triggerDebugDump, closeDebugDump };
    return () => {
      controlsRef.current = null;
    };
  }, [controlsRef, triggerDebugDump, closeDebugDump]);

  useEffect(() => {
    onDebugOpenChange(isDebugOpenRaw);
  }, [isDebugOpenRaw, onDebugOpenChange]);

  return (
    <>
      {isEditorOpen && (
        <>
          <ThreeJSEditor
            initialAsset={initialAsset}
            onExit={onExitEditor}
            onRegisterCapture={registerEditorCapture}
          />
          <button
            type="button"
            data-testid="editor-debug-dump-btn"
            aria-label="Capture Playtest Debug Dump [Shift+D]"
            title="Capture Debug Dump + Screenshot [Shift+D / F9]"
            onClick={triggerDebugDump}
            className="fixed bottom-3 right-3 z-50 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-900/90 hover:bg-amber-600 text-amber-200 hover:text-stone-950 border border-amber-400/40 text-xs font-bold shadow-lg cursor-pointer"
          >
            <span aria-hidden="true">🐞</span>
            <span>Dump</span>
          </button>
        </>
      )}

      <DebugDumpModal
        key={dump?.dumpId ?? 'empty'}
        isOpen={isDebugModalOpen}
        dump={dump}
        screenshotDataUrl={screenshotDataUrl}
        uploadResult={uploadResult}
        isUploading={isUploading}
        onClose={closeDebugDump}
        onRetakeScreenshot={retakeScreenshot}
        onSendWithNote={sendWithNote}
        onClearLocalState={onClearLocalState}
      />
    </>
  );
};

export default DevToolsHost;
