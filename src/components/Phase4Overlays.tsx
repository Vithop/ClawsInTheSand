import type { CraftingRecipe } from '../game/rpg/rpgActivities';
import type { RpgSandboxState } from '../game/rpg/rpgSandboxStore';
import type { SouvenirCollection } from '../game/souvenirs';
import type { NpcId, WorldProgress } from '../game/worldProgress';
import type { usePhase4Session } from '../hooks/usePhase4Session';
import { FieldGuideJournal } from './FieldGuideJournal';
import { MinigameStationHud } from './MinigameStationHud';
import { NpcDialogueModal } from './NpcDialogueModal';
import { SandCoronationScreen } from './SandCoronationScreen';

interface Phase4OverlaysProps {
  menuScreen: string;
  phase4: ReturnType<typeof usePhase4Session>;
  worldProgress: WorldProgress;
  rpgState: RpgSandboxState;
  souvenirs: SouvenirCollection;
  isVerifiedCompleteRun: boolean;
  onRecordNpcMemory: (npcId: NpcId, memory: string) => void;
  onCraftItem: (recipeId: CraftingRecipe['id']) => void;
}

export function Phase4Overlays({
  menuScreen,
  phase4,
  worldProgress,
  rpgState,
  souvenirs,
  isVerifiedCompleteRun,
  onRecordNpcMemory,
  onCraftItem,
}: Phase4OverlaysProps) {
  return (
    <>
      {phase4.minigameHud && menuScreen === 'none' && (
        <MinigameStationHud
          state={phase4.minigameHud}
          onAction={phase4.handleMinigameAction}
          onExit={phase4.exitMinigame}
        />
      )}

      {phase4.activeNpcId && (
        <NpcDialogueModal
          npcId={phase4.activeNpcId}
          aiStatus={phase4.aiStatus}
          dialogueContext={phase4.dialogueContext}
          onAskNpc={phase4.askNpc}
          onRecordMemory={onRecordNpcMemory}
          onPlayMinigame={phase4.launchMinigame}
          onSwitchToSunnyAndPlay={phase4.switchToSunnyAndPlayVolleyball}
          onClose={() => phase4.setActiveNpcId(null)}
        />
      )}

      {phase4.fieldGuideOpen && (
        <FieldGuideJournal
          worldProgress={worldProgress}
          rpgState={rpgState}
          souvenirs={souvenirs}
          onCraftItem={onCraftItem}
          onClose={() => phase4.setFieldGuideOpen(false)}
        />
      )}

      {phase4.coronationOpen && (
        <SandCoronationScreen
          worldProgress={worldProgress}
          isVerifiedCompleteRun={isVerifiedCompleteRun}
          onContinueAftermath={() => phase4.setCoronationOpen(false)}
        />
      )}
    </>
  );
}
