import React from 'react';
import { type PlaythroughCheckpointLedger } from '../game/coronationCheckpoints';
import { type MinigameHudState } from '../game/minigames/minigameTypes';
import { type CameraMode } from '../game/scene/beachScene3D';
import { type SouvenirStats } from '../game/souvenirs';
import { type Difficulty, type Player } from '../game/ticTacToe';
import { type NpcId, type RealmId, type WorldProgressState } from '../game/worldProgress';
import { type TimeOfDay } from '../threeJSAssets/environment/beachEnvironment';
import { MinigameStationHud } from './MinigameStationHud';
import { NpcDialogueModal } from './NpcDialogueModal';
import { SandControlsScreen } from './SandControlsScreen';
import { SandCoronationScreen } from './SandCoronationScreen';
import { SandPauseMenu } from './SandPauseMenu';
import { SandSettingsMenu } from './SandSettingsMenu';
import { SandSouvenirsScreen } from './SandSouvenirsScreen';
import { SandTitleScreen } from './SandTitleScreen';

export interface SandMenuOverlaysSettings {
  timeOfDay: TimeOfDay;
  isMuted: boolean;
  difficulty: Difficulty;
  firstMover: Player;
  twoPlayerMode: boolean;
  showKeyHints: boolean;
  reducedMotion: boolean;
  turboMode: boolean;
  isFullscreen: boolean;
}

export interface SandMenuOverlaysUi {
  inTitleScreen: boolean;
  hasSavedProgress: boolean;
  isPauseMenuOpen: boolean;
  isSettingsOpen: boolean;
  isControlsOpen: boolean;
  isBagModalOpen: boolean;
  photoMode: boolean;
  cameraMode: CameraMode;
  canExplore: boolean;
  activeMinigameHud: MinigameHudState | null;
  activeNpcId: NpcId | null;
  isCoronationOpen: boolean;
}

export interface SandMenuOverlaysHandlers {
  onStartGame: () => void;
  onResumePause: () => void;
  onToggleExploreFromPause: () => void;
  onOpenSettings: () => void;
  onCloseSettings: () => void;
  onOpenSouvenirs: () => void;
  onCloseSouvenirs: () => void;
  onOpenControls: () => void;
  onCloseControls: () => void;
  onTogglePhotoMode: () => void;
  onExitPhotoMode: () => void;
  onReturnTitle: () => void;
  onSetTimeOfDay: (mode: TimeOfDay) => void;
  onToggleMute: () => void;
  onSetDifficulty: (d: Difficulty) => void;
  onToggleFirstMover: () => void;
  onToggleTwoPlayerMode: () => void;
  onToggleKeyHints: () => void;
  onToggleReducedMotion: () => void;
  onToggleTurboMode: () => void;
  onToggleFullscreen: () => void;
  onResetAdventure: () => void;
  onPointerMoveNormalized: (nx: number, ny: number) => void;
  onMenuPawTap: () => void;
  onMinigameAction: (actionId: string) => void;
  onExitMinigame: () => void;
  onRecordNpcMemory: (npc: NpcId, summary: string) => void;
  onPlayMinigameFromDialogue: (realmId: RealmId, forceSunny?: boolean) => void;
  onCloseNpc: () => void;
  onCloseCoronation: () => void;
  onOpenAnimalEditor?: () => void;
  onOpenDebugDump?: () => void;
  onClearLocalState?: () => void;
}

export interface SandMenuOverlaysProps {
  settings: SandMenuOverlaysSettings;
  ui: SandMenuOverlaysUi;
  souvenirStats: SouvenirStats;
  worldProgress: WorldProgressState;
  checkpointLedger: PlaythroughCheckpointLedger;
  handlers: SandMenuOverlaysHandlers;
}

/**
 * Composes in-game modal overlays (minigame HUD, NPC dialogue, photo mode badge,
 * Pause, Settings, Souvenirs, and Controls screens) to keep App.tsx concise.
 */
export const SandMenuOverlays: React.FC<SandMenuOverlaysProps> = ({
  settings,
  ui,
  souvenirStats,
  worldProgress,
  checkpointLedger,
  handlers,
}) => {
  return (
    <>
      {ui.inTitleScreen && !ui.isControlsOpen && (
        <SandTitleScreen
          onStart={handlers.onStartGame}
          hasSavedProgress={ui.hasSavedProgress}
          difficulty={settings.difficulty}
          onSetDifficulty={handlers.onSetDifficulty}
          timeOfDay={settings.timeOfDay}
          isMuted={settings.isMuted}
          onToggleMute={handlers.onToggleMute}
          twoPlayerMode={settings.twoPlayerMode}
          onToggleTwoPlayerMode={handlers.onToggleTwoPlayerMode}
          reducedMotion={settings.reducedMotion}
          onPointerMoveNormalized={handlers.onPointerMoveNormalized}
          onMenuPawTap={handlers.onMenuPawTap}
          onOpenControls={handlers.onOpenControls}
          onOpenAnimalEditor={handlers.onOpenAnimalEditor}
          onOpenDebugDump={handlers.onOpenDebugDump}
          onClearLocalState={handlers.onClearLocalState}
        />
      )}

      {!ui.inTitleScreen && ui.activeMinigameHud && (
        <MinigameStationHud
          hud={ui.activeMinigameHud}
          onAction={handlers.onMinigameAction}
          onExit={handlers.onExitMinigame}
        />
      )}

      {!ui.inTitleScreen && ui.activeNpcId && (
        <NpcDialogueModal
          npcId={ui.activeNpcId}
          worldProgress={worldProgress}
          timeOfDay={settings.timeOfDay}
          onSendMemory={handlers.onRecordNpcMemory}
          onPlayMinigame={handlers.onPlayMinigameFromDialogue}
          onClose={handlers.onCloseNpc}
        />
      )}

      {!ui.inTitleScreen && ui.isCoronationOpen && (
        <SandCoronationScreen
          worldProgress={worldProgress}
          checkpointLedger={checkpointLedger}
          timeOfDay={settings.timeOfDay}
          reducedMotion={settings.reducedMotion}
          onContinueExploring={handlers.onCloseCoronation}
          onNewAdventure={handlers.onResetAdventure}
          onPointerMoveNormalized={handlers.onPointerMoveNormalized}
          onMenuPawTap={handlers.onMenuPawTap}
        />
      )}

      {!ui.inTitleScreen && ui.photoMode && (
        <div className="fixed bottom-5 right-5 z-50 pointer-events-auto">
          <button
            type="button"
            data-testid="exit-photo-mode-btn"
            onClick={handlers.onExitPhotoMode}
            className="px-4 py-2 rounded-full bg-stone-900/80 hover:bg-stone-800 text-amber-200 border border-amber-400/40 text-xs font-bold shadow-xl cursor-pointer"
          >
            📷 Exit Photo Mode
          </button>
        </div>
      )}

      {!ui.inTitleScreen &&
        ui.isPauseMenuOpen &&
        !ui.isSettingsOpen &&
        !ui.isControlsOpen &&
        !ui.isBagModalOpen && (
          <SandPauseMenu
            onResume={handlers.onResumePause}
            canExplore={ui.canExplore}
            cameraMode={ui.cameraMode}
            onToggleExplore={handlers.onToggleExploreFromPause}
            onOpenSettings={handlers.onOpenSettings}
            onOpenSouvenirs={handlers.onOpenSouvenirs}
            onOpenControls={handlers.onOpenControls}
            onTogglePhotoMode={handlers.onTogglePhotoMode}
            photoMode={ui.photoMode}
            onReturnTitle={handlers.onReturnTitle}
            timeOfDay={settings.timeOfDay}
            reducedMotion={settings.reducedMotion}
            onPointerMoveNormalized={handlers.onPointerMoveNormalized}
            onMenuPawTap={handlers.onMenuPawTap}
            onOpenAnimalEditor={handlers.onOpenAnimalEditor}
            onOpenDebugDump={handlers.onOpenDebugDump}
            onClearLocalState={handlers.onClearLocalState}
          />
        )}

      {!ui.inTitleScreen && ui.isSettingsOpen && (
        <SandSettingsMenu
          timeOfDay={settings.timeOfDay}
          onSetTimeOfDay={handlers.onSetTimeOfDay}
          isMuted={settings.isMuted}
          onToggleMute={handlers.onToggleMute}
          difficulty={settings.difficulty}
          onSetDifficulty={handlers.onSetDifficulty}
          firstMover={settings.firstMover}
          onToggleFirstMover={handlers.onToggleFirstMover}
          twoPlayerMode={settings.twoPlayerMode}
          onToggleTwoPlayerMode={handlers.onToggleTwoPlayerMode}
          showKeyHints={settings.showKeyHints}
          onToggleKeyHints={handlers.onToggleKeyHints}
          reducedMotion={settings.reducedMotion}
          onToggleReducedMotion={handlers.onToggleReducedMotion}
          turboMode={settings.turboMode}
          onToggleTurboMode={handlers.onToggleTurboMode}
          isFullscreen={settings.isFullscreen}
          onToggleFullscreen={handlers.onToggleFullscreen}
          onResetAdventure={handlers.onResetAdventure}
          onBack={handlers.onCloseSettings}
          onPointerMoveNormalized={handlers.onPointerMoveNormalized}
          onMenuPawTap={handlers.onMenuPawTap}
        />
      )}

      {!ui.inTitleScreen && ui.isBagModalOpen && (
        <SandSouvenirsScreen
          stats={souvenirStats}
          worldProgress={worldProgress}
          timeOfDay={settings.timeOfDay}
          reducedMotion={settings.reducedMotion}
          onBack={handlers.onCloseSouvenirs}
          onPointerMoveNormalized={handlers.onPointerMoveNormalized}
          onMenuPawTap={handlers.onMenuPawTap}
          onOpenAnimalEditor={handlers.onOpenAnimalEditor}
          onOpenDebugDump={handlers.onOpenDebugDump}
          onClearLocalState={handlers.onClearLocalState}
        />
      )}

      {ui.isControlsOpen && (
        <SandControlsScreen
          onBack={handlers.onCloseControls}
          timeOfDay={settings.timeOfDay}
          reducedMotion={settings.reducedMotion}
          showFreeRoamControls={!ui.inTitleScreen && worldProgress.discoveredFreeRoam}
          onPointerMoveNormalized={handlers.onPointerMoveNormalized}
          onMenuPawTap={handlers.onMenuPawTap}
          onOpenAnimalEditor={handlers.onOpenAnimalEditor}
          onOpenDebugDump={handlers.onOpenDebugDump}
          onClearLocalState={handlers.onClearLocalState}
        />
      )}
    </>
  );
};
