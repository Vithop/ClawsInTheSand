import type { GameStats, SouvenirCollection } from '../game/souvenirs';
import type { BeachSettings } from '../hooks/useBeachSettings';
import { SandControlsScreen } from './SandControlsScreen';
import { SandMenuShell } from './SandMenuShell';
import { SandPauseMenu } from './SandPauseMenu';
import { SandSettingsMenu } from './SandSettingsMenu';
import { SandSouvenirsScreen } from './SandSouvenirsScreen';
import { SandTitleScreen } from './SandTitleScreen';

export type MenuScreen = 'none' | 'title' | 'pause' | 'settings' | 'controls' | 'souvenirs';

export interface SandMenuOverlaysProps {
  screen: MenuScreen;
  settings: BeachSettings;
  stats: GameStats;
  souvenirs: SouvenirCollection;
  isFullscreen: boolean;
  onPlay: () => void;
  onResume: () => void;
  onReturnTitle: () => void;
  onNavigate: (screen: MenuScreen) => void;
  onBackFromSubmenu: () => void;
  onUpdateSettings: (patch: Partial<BeachSettings>) => void;
  onToggleFullscreen: () => void;
  onHoverTap: () => void;
}

export function SandMenuOverlays({
  screen,
  settings,
  stats,
  souvenirs,
  isFullscreen,
  onPlay,
  onResume,
  onReturnTitle,
  onNavigate,
  onBackFromSubmenu,
  onUpdateSettings,
  onToggleFullscreen,
  onHoverTap,
}: SandMenuOverlaysProps) {
  if (screen === 'none') return null;

  return (
    <SandMenuShell transitionKey={screen} reducedMotion={settings.reducedMotion}>
      {screen === 'title' && (
        <SandTitleScreen
          stats={stats}
          souvenirs={souvenirs}
          onPlay={onPlay}
          onOpenSettings={() => onNavigate('settings')}
          onOpenSouvenirs={() => onNavigate('souvenirs')}
          onOpenControls={() => onNavigate('controls')}
          onHoverTap={onHoverTap}
        />
      )}

      {screen === 'pause' && (
        <SandPauseMenu
          onResume={onResume}
          onOpenSettings={() => onNavigate('settings')}
          onOpenSouvenirs={() => onNavigate('souvenirs')}
          onOpenControls={() => onNavigate('controls')}
          onReturnTitle={onReturnTitle}
          onHoverTap={onHoverTap}
        />
      )}

      {screen === 'settings' && (
        <SandSettingsMenu
          settings={settings}
          isFullscreen={isFullscreen}
          onUpdate={onUpdateSettings}
          onToggleFullscreen={onToggleFullscreen}
          onBack={onBackFromSubmenu}
          onHoverTap={onHoverTap}
        />
      )}

      {screen === 'controls' && (
        <SandControlsScreen onBack={onBackFromSubmenu} onHoverTap={onHoverTap} />
      )}

      {screen === 'souvenirs' && (
        <SandSouvenirsScreen
          souvenirs={souvenirs}
          stats={stats}
          onBack={onBackFromSubmenu}
          onHoverTap={onHoverTap}
        />
      )}
    </SandMenuShell>
  );
}
