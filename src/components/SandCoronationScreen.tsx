import { Crown, ExternalLink, ShieldAlert, ShieldCheck, Sparkles } from 'lucide-react';
import { useRef } from 'react';
import { ALL_REALM_IDS, REALM_DEFINITIONS, type WorldProgress } from '../game/worldProgress';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';

interface SandCoronationScreenProps {
  worldProgress: WorldProgress;
  isVerifiedCompleteRun: boolean;
  onContinueAftermath: () => void;
}

export function SandCoronationScreen({
  worldProgress,
  isVerifiedCompleteRun,
  onContinueAftermath,
}: SandCoronationScreenProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocusTrap(dialogRef, true);

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Royal Coronation"
      data-testid="coronation-victory-screen"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
    >
      <div className="w-full max-w-xl rounded-3xl border-2 border-amber-300/60 bg-gradient-to-b from-[#1e293b] to-[#0f172a] p-6 text-amber-50 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <div className="mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-amber-400/20 text-amber-300 ring-2 ring-amber-300/50">
            <Crown className="h-8 w-8" />
          </div>

          <h2 className="font-sand-title text-2xl text-amber-200 sm:text-3xl">
            King of the Beach &amp; the 5 Realms!
          </h2>
          <p className="mt-1 font-sand-hand text-sm text-sky-200">
            All 5 Shell Runes shine under Starlight as the Sunken Cat Kingdom rises from the surf.
          </p>

          <div
            data-testid="coronation-verified-badge"
            className={`mt-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-sand-hand text-xs font-bold ${
              isVerifiedCompleteRun
                ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                : 'border-amber-400/50 bg-amber-500/20 text-amber-200'
            }`}
          >
            {isVerifiedCompleteRun ? (
              <>
                <ShieldCheck className="h-4 w-4" />
                <span>✓ Verified Royal Run</span>
              </>
            ) : (
              <>
                <ShieldAlert className="h-4 w-4" />
                <span>⚠ Restored Save</span>
              </>
            )}
          </div>
        </div>

        {/* Per-Realm Rune Badges */}
        <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {ALL_REALM_IDS.map((id) => {
            const realm = REALM_DEFINITIONS[id];
            const socketed = worldProgress.runesSocketed.includes(id);
            return (
              <div
                key={id}
                className="flex items-center justify-between rounded-xl border border-sky-200/15 bg-slate-800/70 px-3 py-2"
              >
                <div>
                  <div className="font-sand-title text-sm text-amber-100">{realm.runeName}</div>
                  <div className="font-sand-hand text-xs text-sky-200/80">
                    {realm.name} · {realm.npcName}
                  </div>
                </div>
                <span
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold"
                  style={{
                    backgroundColor: socketed ? realm.hex : '#334155',
                    color: '#0f172a',
                  }}
                >
                  {socketed ? '✓' : '·'}
                </span>
              </div>
            );
          })}
          <div className="flex items-center justify-between rounded-xl border border-sky-200/15 bg-slate-800/70 px-3 py-2">
            <div>
              <div className="font-sand-title text-sm text-amber-100">Escaped Kittens</div>
              <div className="font-sand-hand text-xs text-sky-200/80">Cove Companions</div>
            </div>
            <span className="font-sand-hand text-sm font-bold text-amber-300">
              {worldProgress.kittensFound.length} / 5
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <a
            href="https://itch.io"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300/30 bg-slate-800 px-4 py-2 font-sand-hand text-sm font-semibold text-sky-200 hover:bg-slate-700"
          >
            <ExternalLink className="h-4 w-4" />
            Leave Feedback
          </a>

          <button
            type="button"
            onClick={onContinueAftermath}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-300/60 bg-amber-400 px-5 py-2.5 font-sand-title text-base font-bold text-slate-950 shadow-lg hover:bg-amber-300"
          >
            <Sparkles className="h-4 w-4" />
            Explore Starlit Aftermath
          </button>
        </div>
      </div>
    </div>
  );
}
