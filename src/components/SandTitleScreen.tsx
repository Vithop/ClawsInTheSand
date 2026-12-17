import type { GameStats, SouvenirCollection } from '../game/souvenirs';
import { SandMenuButton } from './SandMenuShell';

export interface SandTitleScreenProps {
  stats: GameStats;
  souvenirs: SouvenirCollection;
  onPlay: () => void;
  onOpenSettings: () => void;
  onOpenSouvenirs: () => void;
  onOpenControls: () => void;
  onHoverTap: () => void;
}

/**
 * Deadpan, 100% spoiler-free Title Screen etched into the live 3D shoreline alcove.
 * Displays the returning-player Cove Postcard progress badge (#100) ONLY after
 * saved rounds/souvenirs exist, preserving first-launch deadpan surprise.
 */
export function SandTitleScreen({
  stats,
  souvenirs,
  onPlay,
  onOpenSettings,
  onOpenSouvenirs,
  onOpenControls,
  onHoverTap,
}: SandTitleScreenProps) {
  const isReturningPlayer = stats.roundsPlayed > 0 || souvenirs.total > 0;

  return (
    <section aria-label="Main Menu" className="flex w-full flex-col items-center gap-3 py-4">
      <h1 className="font-sand-title sand-carved-title text-4xl font-bold tracking-wide sm:text-6xl">
        CLAWS IN THE SAND
      </h1>
      <p className="font-sand-hand sand-carved-text max-w-md text-lg sm:text-xl">
        Cozy 3D Cat-vs-Dog Beach Tic-Tac-Toe carved straight into sunlit sand.
      </p>

      {/* Returning-player Cove Postcard summary (#100) — hidden on fresh first launch */}
      {isReturningPlayer && (
        <div
          data-testid="returning-player-postcard"
          className="sand-carved-pill font-sand-hand mt-1 inline-flex flex-wrap items-center justify-center gap-3 rounded-full px-4 py-1 text-base"
        >
          <span>🏖️ Welcome back!</span>
          <span>
            🐱 {stats.catWins} · 🐶 {stats.dogWins} · 🤝 {stats.ties}
          </span>
          <span>🐚 {souvenirs.total} Souvenirs</span>
        </div>
      )}

      <nav aria-label="Title actions" className="mt-4 flex flex-col items-center gap-1.5">
        <SandMenuButton
          label="Play"
          testId="sand-menu-play"
          onClick={onPlay}
          onHoverTap={onHoverTap}
        />
        <SandMenuButton
          label="Settings"
          testId="sand-menu-settings"
          onClick={onOpenSettings}
          onHoverTap={onHoverTap}
        />
        <SandMenuButton
          label="Souvenirs"
          testId="sand-menu-souvenirs"
          onClick={onOpenSouvenirs}
          onHoverTap={onHoverTap}
        />
        <SandMenuButton
          label="Controls"
          testId="sand-menu-controls"
          onClick={onOpenControls}
          onHoverTap={onHoverTap}
        />
      </nav>
    </section>
  );
}
