import type { BeachSettings } from '../hooks/useBeachSettings';

interface RpgDuelSelectorProps {
  settings: BeachSettings;
  shellCharms: number;
  onUpdateSettings: (patch: Partial<BeachSettings>) => void;
}

const RIVALS: readonly { id: BeachSettings['selectedRival']; label: string; style: string }[] = [
  { id: 'buster', label: '🐶 Buster', style: 'Balanced Minimax' },
  { id: 'pinchy', label: '🦀 Pinchy', style: 'Chaotic Corners' },
  { id: 'octo', label: '🐙 Octo', style: 'Defensive Blocker' },
  { id: 'shark', label: '🦈 Capt. Shark', style: 'Aggressive Traps' },
];

export function RpgDuelSelector({ settings, shellCharms, onUpdateSettings }: RpgDuelSelectorProps) {
  return (
    <div className="space-y-2.5 rounded-2xl border border-amber-950/25 bg-[#fff4d6]/85 p-3 font-sand-hand text-sm text-amber-950">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="font-sand-title text-base">Beach RPG Duel Mode</div>
          <div className="text-xs text-amber-900/80">
            Opt-in Rival Ladder, Tide Rules &amp; Crab Hazard (Charms: {shellCharms})
          </div>
        </div>
        <button
          type="button"
          onClick={() => onUpdateSettings({ rpgDuelEnabled: !settings.rpgDuelEnabled })}
          className={`rounded-full border px-3 py-1 text-xs font-bold ${
            settings.rpgDuelEnabled
              ? 'border-emerald-800/40 bg-emerald-500 text-white'
              : 'border-amber-950/30 bg-amber-50 text-amber-950'
          }`}
        >
          {settings.rpgDuelEnabled ? 'Enabled' : 'Classic'}
        </button>
      </div>

      {settings.rpgDuelEnabled && (
        <div className="space-y-2 border-t border-amber-950/15 pt-2">
          <div className="grid grid-cols-2 gap-1.5">
            {RIVALS.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => onUpdateSettings({ selectedRival: r.id })}
                className={`rounded-xl border px-2.5 py-1.5 text-left text-xs ${
                  settings.selectedRival === r.id
                    ? 'border-amber-900 bg-amber-400/75 font-bold'
                    : 'border-amber-950/20 bg-amber-50/70 hover:bg-amber-100'
                }`}
              >
                <div>{r.label}</div>
                <div className="text-[11px] text-amber-900/75">{r.style}</div>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onUpdateSettings({ tideRulesEnabled: !settings.tideRulesEnabled })}
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                settings.tideRulesEnabled
                  ? 'border-sky-700/40 bg-sky-500 text-white'
                  : 'border-amber-950/25 bg-amber-50 text-amber-950'
              }`}
            >
              🌊 3-Mark Tide Rules: {settings.tideRulesEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ crabHazardEnabled: !settings.crabHazardEnabled })}
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                settings.crabHazardEnabled
                  ? 'border-rose-700/40 bg-rose-500 text-white'
                  : 'border-amber-950/25 bg-amber-50 text-amber-950'
              }`}
            >
              🦀 Crab Hazard: {settings.crabHazardEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
