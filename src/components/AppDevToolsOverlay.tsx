import React, { lazy, Suspense, type MutableRefObject } from 'react';
import { type BeachScene3D, type CameraMode } from '../game/scene/beachScene3D';
import { type RoundState } from '../game/roundStateMachine';
import { type Difficulty, type Player } from '../game/ticTacToe';
import { type TimeOfDay } from '../threeJSAssets/environment/beachEnvironment';

export interface DevToolsControlBridge {
  triggerDebugDump: () => void;
  closeDebugDump: () => void;
}

const LazyDevToolsHost = __ENABLE_DEVTOOLS__ ? lazy(() => import('@devtools/DevToolsHost')) : null;

export interface AppDevToolsOverlayProps {
  isEditorOpen: boolean;
  onExitEditor: () => void;
  sceneRef: MutableRefObject<BeachScene3D | null>;
  roundStateRef: MutableRefObject<RoundState>;
  settings: {
    difficulty: Difficulty;
    timeOfDay: TimeOfDay;
    isMuted: boolean;
    firstMover: Player;
    reducedMotion: boolean;
    turboMode: boolean;
    twoPlayerMode: boolean;
    cameraMode: CameraMode;
    showKeyHints: boolean;
  };
  ui: {
    inTitleScreen: boolean;
    isAnimalEditorOpen: boolean;
    photoMode: boolean;
    isBagModalOpen: boolean;
    isPauseMenuOpen: boolean;
    isSettingsOpen: boolean;
    isControlsOpen: boolean;
    bannerNotice: string;
    bondCount: number;
    recentlyPetted: 'cat' | 'dog' | null;
  };
  setBannerNotice: (msg: string | null) => void;
  controlsRef: MutableRefObject<DevToolsControlBridge | null>;
  onDebugOpenChange: (open: boolean) => void;
  onClearLocalState: () => void;
}

/**
 * Compile-time gated DevTools host wrapper; tree-shaken to null in production builds.
 */
export const AppDevToolsOverlay: React.FC<AppDevToolsOverlayProps> = (props) => {
  if (!__ENABLE_DEVTOOLS__ || !LazyDevToolsHost) return null;
  return (
    <Suspense fallback={null}>
      <LazyDevToolsHost
        isEditorOpen={props.isEditorOpen}
        onExitEditor={props.onExitEditor}
        sceneRef={props.sceneRef}
        roundStateRef={props.roundStateRef}
        settings={props.settings}
        ui={{
          ...props.ui,
          showInfoBanner: false,
          isImprovementsOpen: false,
        }}
        setBannerNotice={props.setBannerNotice}
        controlsRef={props.controlsRef}
        onDebugOpenChange={props.onDebugOpenChange}
        onClearLocalState={props.onClearLocalState}
      />
    </Suspense>
  );
};
