import { useRef } from 'react';
import type { BeachSettings, VisualPaletteId } from '../hooks/useBeachSettings';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';
import type { Difficulty, Player, RivalId } from '../game/ticTacToe';
import type { BusterBandanaStyle } from '../threeJSAssets/characters/dog/dogMeshBuilder';
import type { TaboonWearable } from '../threeJSAssets/characters/taboon/taboonMeshBuilder';
import type { TimeOfDay } from '../threeJSAssets/environment/atmospherePresets';
import type { BoardBorderStyle } from '../threeJSAssets/environment/beachProps';
import type { BoardBiomeId, SandMarkStyle } from '../threeJSAssets/textures/beachTextures';
import { SandMenuButton } from './SandMenuShell';

export interface SandSettingsMenuProps {
  settings: BeachSettings;
  isFullscreen: boolean;
  onUpdate: (patch: Partial<BeachSettings>) => void;
  onToggleFullscreen: () => void;
  onBack: () => void;
  onHoverTap: () => void;
}

function ChoiceGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ id: T; label: string }>;
  onChange: (next: T) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <span className="font-sand-title text-sm font-bold">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            aria-pressed={value === opt.id}
            className={`font-sand-hand rounded-full border px-3 py-1 text-sm transition-colors ${
              value === opt.id
                ? 'border-amber-900 bg-amber-800 text-amber-50'
                : 'border-amber-900/35 bg-amber-50/60 text-amber-950 hover:bg-amber-100'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="font-sand-hand flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-amber-900/20 bg-amber-50/45 px-3 py-1.5 text-base">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-amber-800"
      />
    </label>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (next: number) => void;
}) {
  return (
    <label className="font-sand-hand flex flex-col gap-0.5 text-sm">
      <span className="flex justify-between">
        <span className="font-sand-title font-bold">{label}</span>
        <span>{display}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-amber-800"
      />
    </label>
  );
}

export function SandSettingsMenu({
  settings,
  isFullscreen,
  onUpdate,
  onToggleFullscreen,
  onBack,
  onHoverTap,
}: SandSettingsMenuProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocusTrap(dialogRef, true);

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      className="sand-carved-pill flex max-h-[85vh] w-full max-w-xl flex-col items-center gap-4 overflow-y-auto rounded-3xl px-5 py-5 text-left"
    >
      <h2 className="font-sand-title sand-carved-title text-3xl font-bold">Settings</h2>

      <div className="flex w-full flex-col gap-3">
        <h3 className="font-sand-title border-b border-amber-900/25 pb-0.5 text-base font-bold">
          Board & Atmosphere
        </h3>
        <ChoiceGroup<Difficulty>
          label="Buster AI Difficulty"
          value={settings.difficulty}
          options={[
            { id: 'easy', label: 'Easy' },
            { id: 'medium', label: 'Medium' },
            { id: 'hard', label: 'Hard' },
          ]}
          onChange={(difficulty) => onUpdate({ difficulty })}
        />
        <ChoiceGroup<Player>
          label="First Mover"
          value={settings.firstMover}
          options={[
            { id: 'cat', label: '🐱 Taboon' },
            { id: 'dog', label: '🐶 Buster' },
          ]}
          onChange={(firstMover) => onUpdate({ firstMover })}
        />
        <ChoiceGroup<TimeOfDay>
          label="Cove Sky"
          value={settings.timeOfDay}
          options={[
            { id: 'sunny', label: '☀️ Sunny' },
            { id: 'sunset', label: '🌅 Sunset' },
            { id: 'starlight', label: '🌙 Starlight' },
          ]}
          onChange={(timeOfDay) => onUpdate({ timeOfDay })}
        />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <ToggleRow
            label="2P Local Pass-and-Play"
            checked={settings.twoPlayerMode}
            onChange={(twoPlayerMode) => onUpdate({ twoPlayerMode })}
          />
          <ToggleRow
            label="Turbo Pace"
            checked={settings.turboMode}
            onChange={(turboMode) => onUpdate({ turboMode })}
          />
          <ToggleRow
            label="Live Cove Clock"
            checked={settings.liveCoveClock}
            onChange={(liveCoveClock) => onUpdate({ liveCoveClock })}
          />
          <ToggleRow
            label="Show Key Hints"
            checked={settings.showKeyHints}
            onChange={(showKeyHints) => onUpdate({ showKeyHints })}
          />
        </div>

        <h3 className="font-sand-title mt-1 border-b border-amber-900/25 pb-0.5 text-base font-bold">
          Beach RPG Duel (Opt-In)
        </h3>
        <ToggleRow
          label="Enable Beach RPG Duel Rules"
          checked={settings.rpgDuelEnabled}
          onChange={(rpgDuelEnabled) => onUpdate({ rpgDuelEnabled })}
        />
        {settings.rpgDuelEnabled && (
          <div className="flex flex-col gap-2 rounded-2xl border border-amber-900/20 bg-amber-50/35 p-3">
            <ChoiceGroup<RivalId>
              label="Cove Rival Challenger"
              value={settings.selectedRival}
              options={[
                { id: 'buster', label: '🐶 Buster' },
                { id: 'pinchy', label: '🦀 Pinchy' },
                { id: 'octo', label: '🐙 Octo' },
                { id: 'shark', label: '🦈 Capt. Shark' },
              ]}
              onChange={(selectedRival) => onUpdate({ selectedRival })}
            />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <ToggleRow
                label="High-Tide 3-Mark Sliding"
                checked={settings.tideRulesEnabled}
                onChange={(tideRulesEnabled) => onUpdate({ tideRulesEnabled })}
              />
              <ToggleRow
                label="Rolling Crab Hazard"
                checked={settings.crabHazardEnabled}
                onChange={(crabHazardEnabled) => onUpdate({ crabHazardEnabled })}
              />
            </div>
          </div>
        )}

        <h3 className="font-sand-title mt-1 border-b border-amber-900/25 pb-0.5 text-base font-bold">
          Audio, Comfort & Accessibility
        </h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <ToggleRow
            label="Mute Audio [M]"
            checked={settings.isMuted}
            onChange={(isMuted) => onUpdate({ isMuted })}
          />
          <ToggleRow
            label="Audio Captions Pill"
            checked={settings.audioCaptions}
            onChange={(audioCaptions) => onUpdate({ audioCaptions })}
          />
          <ToggleRow
            label="Reduced Motion"
            checked={settings.reducedMotion}
            onChange={(reducedMotion) => onUpdate({ reducedMotion })}
          />
          <ToggleRow
            label="Horizon Lock (FP Comfort)"
            checked={settings.horizonLock}
            onChange={(horizonLock) => onUpdate({ horizonLock })}
          />
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <SliderRow
            label="SFX Volume"
            value={settings.sfxVolume}
            min={0}
            max={1}
            step={0.05}
            display={`${Math.round(settings.sfxVolume * 100)}%`}
            onChange={(sfxVolume) => onUpdate({ sfxVolume })}
          />
          <SliderRow
            label="Cove Music Volume"
            value={settings.musicVolume}
            min={0}
            max={1}
            step={0.05}
            display={`${Math.round(settings.musicVolume * 100)}%`}
            onChange={(musicVolume) => onUpdate({ musicVolume })}
          />
          <SliderRow
            label="Head-Bob Intensity"
            value={settings.headBobIntensity}
            min={0}
            max={100}
            step={5}
            display={`${settings.headBobIntensity}%`}
            onChange={(headBobIntensity) => onUpdate({ headBobIntensity })}
          />
          <SliderRow
            label="FP Camera FOV"
            value={settings.fpFov}
            min={58}
            max={76}
            step={1}
            display={`${settings.fpFov}°`}
            onChange={(fpFov) => onUpdate({ fpFov })}
          />
          <SliderRow
            label="Look Sensitivity"
            value={settings.lookSensitivity}
            min={0.4}
            max={2.2}
            step={0.1}
            display={`${settings.lookSensitivity.toFixed(1)}×`}
            onChange={(lookSensitivity) => onUpdate({ lookSensitivity })}
          />
          <div className="flex items-end">
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="font-sand-hand w-full rounded-full border border-amber-900/35 bg-amber-50/70 px-3 py-1.5 text-sm font-semibold text-amber-950 hover:bg-amber-100"
            >
              {isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            </button>
          </div>
        </div>

        <h3 className="font-sand-title mt-1 border-b border-amber-900/25 pb-0.5 text-base font-bold">
          Postcard Palette & Cosmetics
        </h3>
        <ChoiceGroup<VisualPaletteId>
          label="Postcard Palette"
          value={settings.visualPalette}
          options={[
            { id: 'classic', label: 'Classic' },
            { id: 'vintage', label: 'Vintage' },
            { id: 'pastel', label: 'Pastel Dawn' },
            { id: 'midnight', label: 'Midnight' },
          ]}
          onChange={(visualPalette) => onUpdate({ visualPalette })}
        />
        <ChoiceGroup<BoardBiomeId>
          label="Board Sand Biome"
          value={settings.boardBiome}
          options={[
            { id: 'sand', label: 'Golden Sand' },
            { id: 'coral', label: 'Coral Reef' },
            { id: 'pier', label: 'Sunset Pier' },
            { id: 'starlight', label: 'Starlight Pool' },
          ]}
          onChange={(boardBiome) => onUpdate({ boardBiome })}
        />
        <ChoiceGroup<BoardBorderStyle>
          label="Board Border"
          value={settings.boardBorder}
          options={[
            { id: 'none', label: 'None' },
            { id: 'rope', label: 'Rope' },
            { id: 'shells', label: 'Shells' },
            { id: 'pebbles', label: 'Starlight Pebbles' },
            { id: 'driftwood', label: 'Driftwood' },
          ]}
          onChange={(boardBorder) => onUpdate({ boardBorder })}
        />
        <ChoiceGroup<SandMarkStyle>
          label="Claw Mark Style"
          value={settings.sandMarkStyle}
          options={[
            { id: 'classic', label: 'Classic' },
            { id: 'starfish', label: 'Starfish' },
            { id: 'starlight', label: 'Starlight' },
            { id: 'swirl', label: 'Swirl' },
          ]}
          onChange={(sandMarkStyle) => onUpdate({ sandMarkStyle })}
        />
        <ChoiceGroup<BusterBandanaStyle>
          label="Buster's Bandana"
          value={settings.busterBandana}
          options={[
            { id: 'cyan', label: 'Cyan' },
            { id: 'coral', label: 'Coral' },
            { id: 'nebula', label: 'Nebula' },
            { id: 'stripes', label: 'Captain' },
            { id: 'gold', label: 'Gold Anchor' },
          ]}
          onChange={(busterBandana) => onUpdate({ busterBandana })}
        />
        <ChoiceGroup<TaboonWearable>
          label="Taboon Wearable"
          value={settings.taboonWearable}
          options={[
            { id: 'none', label: 'None' },
            { id: 'bell', label: 'Ankle Bell' },
            { id: 'crown', label: 'Flower Crown' },
            { id: 'scarf', label: 'Beach Scarf' },
          ]}
          onChange={(taboonWearable) => onUpdate({ taboonWearable })}
        />
      </div>

      <div className="mt-1">
        <SandMenuButton label="Done" onClick={onBack} onHoverTap={onHoverTap} />
      </div>
    </div>
  );
}
