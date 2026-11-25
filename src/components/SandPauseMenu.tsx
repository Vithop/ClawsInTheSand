import React, { useState } from 'react';
import { type SouvenirStats } from '../game/souvenirs';
import { type Difficulty, type Player } from '../game/ticTacToe';
import { type TimeOfDay } from '../game/three/beachEnvironment';
import {
  FEEDBACK_URL,
  HIDDEN_KITTEN_LOCATIONS,
  KITTEN_IDS,
  REALM_IDS,
  REALM_METADATA,
  getWorldProgressSummary,
  type WorldProgressState,
} from '../game/worldProgress';
import { SandCarvedButton, SandMenuShell } from './SandMenuShell';
import { useModalFocusTrap } from './useModalFocusTrap';

type PauseTab = 'main' | 'settings' | 'souvenirs' | 'controls';

interface SandPauseMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onNewBoard: () => void;
  onEnterPhotoMode: () => void;
  onReturnTitle: () => void;
  difficulty: Difficulty;
  onSetDifficulty: (d: Difficulty) => void;
  timeOfDay: TimeOfDay;
  onCycleTimeOfDay: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  firstMover: Player;
  onToggleFirstMover: () => void;
  twoPlayerMode: boolean;
  onToggleTwoPlayerMode: () => void;
  showKeyHints: boolean;
  onToggleKeyHints: () => void;
  reducedMotion: boolean;
  onToggleReducedMotion: () => void;
  turboMode: boolean;
  onToggleTurboMode: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onResetScore: () => void;
  onResetAdventure: () => void;
  souvenirStats: SouvenirStats;
  worldProgress: WorldProgressState;
}

const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];
const DIFF_NAMES: Record<Difficulty, string> = {
  easy: 'Puppy',
  medium: 'Clever',
  hard: 'Master',
};
const TIME_NAMES: Record<TimeOfDay, string> = {
  sunny: 'Sunny',
  sunset: 'Sunset',
  starlight: 'Starlight',
};

export const SandPauseMenu: React.FC<SandPauseMenuProps> = ({
  isOpen,
  onClose,
  onNewBoard,
  onEnterPhotoMode,
  onReturnTitle,
  difficulty,
  onSetDifficulty,
  timeOfDay,
  onCycleTimeOfDay,
  isMuted,
  onToggleMute,
  firstMover,
  onToggleFirstMover,
  twoPlayerMode,
  onToggleTwoPlayerMode,
  showKeyHints,
  onToggleKeyHints,
  reducedMotion,
  onToggleReducedMotion,
  turboMode,
  onToggleTurboMode,
  isFullscreen,
  onToggleFullscreen,
  onResetScore,
  onResetAdventure,
  souvenirStats,
  worldProgress,
}) => {
  // All hooks unconditionally at the top (Rules of Hooks!)
  const [tab, setTab] = useState<PauseTab>('main');
  const [activeMainItem, setActiveMainItem] = useState<string>('resume');
  const [activeSettingsItem, setActiveSettingsItem] = useState<string>('atmosphere');
  const [isWashing, setIsWashing] = useState(false);
  const [confirmAdventureReset, setConfirmAdventureReset] = useState(false);

  const switchTab = (next: PauseTab) => {
    setConfirmAdventureReset(false);
    if (reducedMotion) {
      setTab(next);
      return;
    }
    setIsWashing(true);
    window.setTimeout(() => setTab(next), 230);
    window.setTimeout(() => setIsWashing(false), 640);
  };

  const modalRef = useModalFocusTrap(isOpen, () => {
    if (tab !== 'main') {
      switchTab('main');
    } else {
      onClose();
    }
  });

  if (!isOpen) return null;

  const summary = getWorldProgressSummary(worldProgress);
  const discovered = worldProgress.hasDiscoveredExploration;

  const cycleDifficulty = () => {
    onSetDifficulty(DIFFICULTIES[(DIFFICULTIES.indexOf(difficulty) + 1) % DIFFICULTIES.length]);
  };

  const headerSubtitle =
    tab === 'main'
      ? 'Beach Pause Menu'
      : tab === 'settings'
        ? 'Sand & Tide Settings'
        : tab === 'souvenirs'
          ? 'Beach Souvenirs'
          : 'Beach Controls';

  return (
    <div
      ref={modalRef}
      role="dialog"
      aria-modal="true"
      aria-label="Sand Pause Menu"
      tabIndex={-1}
      data-testid="sand-pause-menu"
      className="fixed inset-0 z-50 overflow-y-auto focus:outline-none"
    >
      <SandMenuShell
        title="CLAWS IN THE SAND"
        subtitle={headerSubtitle}
        reducedMotion={reducedMotion}
        isWashing={isWashing}
      >
        {tab === 'main' && (
          <nav aria-label="Pause options" className="flex flex-col items-center gap-1.5 sm:gap-2">
            <SandCarvedButton
              testId="pause-resume-btn"
              label="Resume"
              active={activeMainItem === 'resume'}
              onActivate={() => setActiveMainItem('resume')}
              onClick={onClose}
            />
            <SandCarvedButton
              testId="pause-new-board-btn"
              label="New Board"
              active={activeMainItem === 'new_board'}
              onActivate={() => setActiveMainItem('new_board')}
              onClick={() => {
                onNewBoard();
                onClose();
              }}
              size="md"
            />
            <SandCarvedButton
              testId="pause-settings-btn"
              label="Settings"
              active={activeMainItem === 'settings'}
              onActivate={() => setActiveMainItem('settings')}
              onClick={() => switchTab('settings')}
              size="md"
            />
            <SandCarvedButton
              testId="pause-souvenirs-btn"
              label="Souvenirs"
              sublabel={`${souvenirStats.total}`}
              active={activeMainItem === 'souvenirs'}
              onActivate={() => setActiveMainItem('souvenirs')}
              onClick={() => switchTab('souvenirs')}
              size="md"
            />
            <SandCarvedButton
              testId="pause-controls-btn"
              label="Controls"
              active={activeMainItem === 'controls'}
              onActivate={() => setActiveMainItem('controls')}
              onClick={() => switchTab('controls')}
              size="md"
            />
            <SandCarvedButton
              testId="pause-photo-btn"
              label="Photo Mode"
              active={activeMainItem === 'photo'}
              onActivate={() => setActiveMainItem('photo')}
              onClick={() => {
                onEnterPhotoMode();
                onClose();
              }}
              size="md"
            />
            <SandCarvedButton
              testId="pause-feedback-btn"
              label="Leave Feedback"
              active={activeMainItem === 'feedback'}
              onActivate={() => setActiveMainItem('feedback')}
              onClick={() => {
                window.open(FEEDBACK_URL, '_blank', 'noopener,noreferrer');
              }}
              size="sm"
            />
            <SandCarvedButton
              testId="pause-title-btn"
              label="Title Screen"
              active={activeMainItem === 'title'}
              onActivate={() => setActiveMainItem('title')}
              onClick={() => {
                onClose();
                onReturnTitle();
              }}
              size="sm"
            />
          </nav>
        )}

        {tab === 'settings' && (
          <div className="w-full max-w-lg flex flex-col items-center gap-1.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 w-full">
              <SandCarvedButton
                testId="setting-atmosphere-btn"
                label={`Sky: ${TIME_NAMES[timeOfDay]}`}
                active={activeSettingsItem === 'atmosphere'}
                onActivate={() => setActiveSettingsItem('atmosphere')}
                onClick={onCycleTimeOfDay}
                size="sm"
              />
              <SandCarvedButton
                testId="setting-sound-btn"
                label={`Sound: ${isMuted ? 'Off' : 'On'}`}
                active={activeSettingsItem === 'sound'}
                onActivate={() => setActiveSettingsItem('sound')}
                onClick={onToggleMute}
                size="sm"
              />
              <SandCarvedButton
                testId="setting-difficulty-btn"
                label={`Buster AI: ${DIFF_NAMES[difficulty]}`}
                active={activeSettingsItem === 'difficulty'}
                onActivate={() => setActiveSettingsItem('difficulty')}
                onClick={cycleDifficulty}
                size="sm"
              />
              <SandCarvedButton
                testId="setting-first-mover-btn"
                label={`First: ${firstMover === 'cat' ? 'Cat' : 'Buster'}`}
                active={activeSettingsItem === 'first'}
                onActivate={() => setActiveSettingsItem('first')}
                onClick={onToggleFirstMover}
                size="sm"
              />
              <SandCarvedButton
                testId="setting-2p-btn"
                label={`2P Local: ${twoPlayerMode ? 'On' : 'Off'}`}
                active={activeSettingsItem === '2p'}
                onActivate={() => setActiveSettingsItem('2p')}
                onClick={onToggleTwoPlayerMode}
                size="sm"
              />
              <SandCarvedButton
                testId="setting-hints-btn"
                label={`Grid Numbers: ${showKeyHints ? 'On' : 'Off'}`}
                active={activeSettingsItem === 'hints'}
                onActivate={() => setActiveSettingsItem('hints')}
                onClick={onToggleKeyHints}
                size="sm"
              />
              <SandCarvedButton
                testId="setting-reduced-motion-btn"
                label={`Reduced Motion: ${reducedMotion ? 'On' : 'Off'}`}
                active={activeSettingsItem === 'motion'}
                onActivate={() => setActiveSettingsItem('motion')}
                onClick={onToggleReducedMotion}
                size="sm"
              />
              <SandCarvedButton
                testId="setting-turbo-btn"
                label={`Turbo Pace: ${turboMode ? 'On' : 'Off'}`}
                active={activeSettingsItem === 'turbo'}
                onActivate={() => setActiveSettingsItem('turbo')}
                onClick={onToggleTurboMode}
                size="sm"
              />
              <SandCarvedButton
                testId="setting-fullscreen-btn"
                label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                active={activeSettingsItem === 'fullscreen'}
                onActivate={() => setActiveSettingsItem('fullscreen')}
                onClick={onToggleFullscreen}
                size="sm"
              />
              <SandCarvedButton
                testId="reset-score-btn"
                label="Reset Score"
                active={activeSettingsItem === 'resetScore'}
                onActivate={() => setActiveSettingsItem('resetScore')}
                onClick={onResetScore}
                size="sm"
              />
            </div>

            {discovered && (
              <div className="mt-2">
                <SandCarvedButton
                  testId="reset-adventure-btn"
                  label={
                    confirmAdventureReset
                      ? 'Confirm Reset Adventure?'
                      : 'Reset Adventure Progress'
                  }
                  active={activeSettingsItem === 'resetAdv'}
                  onActivate={() => setActiveSettingsItem('resetAdv')}
                  onClick={() => {
                    if (!confirmAdventureReset) {
                      setConfirmAdventureReset(true);
                    } else {
                      setConfirmAdventureReset(false);
                      onResetAdventure();
                    }
                  }}
                  size="sm"
                />
              </div>
            )}

            <div className="mt-3">
              <SandCarvedButton
                testId="settings-back-btn"
                label="← Back"
                active={activeSettingsItem === 'back'}
                onActivate={() => setActiveSettingsItem('back')}
                onClick={() => switchTab('main')}
                size="md"
              />
            </div>
          </div>
        )}

        {tab === 'souvenirs' && (
          <div className="w-full max-w-lg flex flex-col items-center gap-3">
            <div className="grid grid-cols-3 gap-2.5 w-full">
              <div className="rounded-2xl bg-amber-950/10 border border-amber-900/25 p-3 text-center">
                <div className="text-2xl">🐟</div>
                <div className="sand-carved-item text-sm font-bold">Fish</div>
                <div className="sand-carved-title text-2xl font-black">{souvenirStats.fish}</div>
              </div>
              <div className="rounded-2xl bg-amber-950/10 border border-amber-900/25 p-3 text-center">
                <div className="text-2xl">🐱</div>
                <div className="sand-carved-item text-sm font-bold">Kittens</div>
                <div className="sand-carved-title text-2xl font-black">{souvenirStats.kittens}</div>
              </div>
              <div className="rounded-2xl bg-amber-950/10 border border-amber-900/25 p-3 text-center">
                <div className="text-2xl">🦴</div>
                <div className="sand-carved-item text-sm font-bold">Bones</div>
                <div className="sand-carved-title text-2xl font-black">{souvenirStats.bones}</div>
              </div>
            </div>

            {discovered && (
              <div className="w-full rounded-2xl bg-amber-950/10 border border-amber-900/25 p-3.5 text-left space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="sand-carved-item font-bold text-base">
                    5 Realm Shell Runes ({summary.collectedCount}/5)
                  </span>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-950/15 text-amber-950">
                    Shrine: {summary.placedCount}/5
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-center">
                  {REALM_IDS.map((id) => {
                    const meta = REALM_METADATA[id];
                    const placed = worldProgress.runesPlaced[id];
                    const carried = worldProgress.runesCollected[id] && !placed;
                    return (
                      <div
                        key={id}
                        className={`rounded-xl p-1.5 border text-xs ${
                          placed || carried
                            ? 'bg-amber-100/80 border-amber-800/40 text-amber-950 font-bold'
                            : 'bg-amber-950/5 border-amber-900/15 text-amber-900/65'
                        }`}
                      >
                        <div className="text-base">{meta.emoji}</div>
                        <div className="truncate">{meta.label.replace(' Realm', '')}</div>
                        <div className="text-[11px]">
                          {placed ? 'Shrine' : carried ? 'Carried' : 'Locked'}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs font-bold text-amber-950">
                  <span>
                    Escaped Kittens Found: {summary.kittensFoundCount}/5 (
                    {KITTEN_IDS.filter((k) => worldProgress.kittensFound[k])
                      .map((k) => HIDDEN_KITTEN_LOCATIONS[k].name)
                      .join(', ') || 'None yet'}
                    )
                  </span>
                  {worldProgress.isKingOfTheBeach && (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-amber-950 border border-amber-700/40">
                      👑 King of the 5 Realms
                    </span>
                  )}
                </div>
              </div>
            )}

            <SandCarvedButton
              testId="souvenirs-back-btn"
              label="← Back"
              active={true}
              onClick={() => switchTab('main')}
              size="md"
            />
          </div>
        )}

        {tab === 'controls' && (
          <div className="w-full max-w-md flex flex-col items-center gap-3">
            <div className="w-full rounded-2xl bg-amber-950/10 border border-amber-900/25 p-4 text-left space-y-1.5 text-sm font-bold text-amber-950">
              <div>• Click Sand Square or [1–9]: Carve claw mark</div>
              <div>• Drag Board: Gently tilt camera view</div>
              <div>• [Space] / [Enter]: Collect tide souvenir &amp; new board</div>
              <div>• [H]: Toggle grid numbers · [T]: Sky atmosphere</div>
              <div>• [M]: Mute sound · [Esc]: Open / Close Sand Menu</div>
              {discovered && (
                <>
                  <hr className="border-amber-900/25 my-2" />
                  <div className="text-xs uppercase tracking-wider text-amber-900">
                    Island Exploration Controls
                  </div>
                  <div>• [W A S D] / Arrows: Walk across the cove ([Shift] Sprint)</div>
                  <div>• Mouse / Drag: Look around in Cat POV</div>
                  <div>• [E]: Talk to Islanders, Pet Kittens &amp; Activate Shrine</div>
                  <div>• [V]: Stand Up to Roam / Return to Board</div>
                </>
              )}
            </div>

            <SandCarvedButton
              testId="controls-back-btn"
              label="← Back"
              active={true}
              onClick={() => switchTab('main')}
              size="md"
            />
          </div>
        )}
      </SandMenuShell>
    </div>
  );
};
