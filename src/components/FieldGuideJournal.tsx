import { BookOpen, Compass, Hammer, Sparkles, X } from 'lucide-react';
import { useRef, useState } from 'react';
import {
  BOTTLE_QUESTS,
  canCraftRecipe,
  COVE_RIDDLES,
  COVE_STICKERS,
  CRAFTING_RECIPES,
  LOST_KEEPSAKES,
  PHOTO_QUESTS,
  type CraftingRecipe,
} from '../game/rpg/rpgActivities';
import type { RpgSandboxState } from '../game/rpg/rpgSandboxStore';
import type { SouvenirCollection } from '../game/souvenirs';
import { ALL_REALM_IDS, REALM_DEFINITIONS, type WorldProgress } from '../game/worldProgress';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';

type JournalTab = 'lore' | 'quests' | 'mysteries' | 'craft';

interface FieldGuideJournalProps {
  worldProgress: WorldProgress;
  rpgState: RpgSandboxState;
  souvenirs: SouvenirCollection;
  onCraftItem: (recipeId: CraftingRecipe['id']) => void;
  onClose: () => void;
}

export function FieldGuideJournal({
  worldProgress,
  rpgState,
  souvenirs,
  onCraftItem,
  onClose,
}: FieldGuideJournalProps) {
  const [tab, setTab] = useState<JournalTab>('lore');
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocusTrap(dialogRef, true);

  const activeBottle = rpgState.activeBottleQuest
    ? BOTTLE_QUESTS.find((b) => b.id === rpgState.activeBottleQuest?.id)
    : null;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Coastal Field Guide Journal"
      data-testid="field-guide-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-amber-950/50 p-3 sm:p-6"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border-2 border-amber-950/45 bg-[#f7deb0] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-amber-950/20 bg-[#eed096] px-5 py-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-amber-900" />
            <h2 className="font-sand-title text-xl text-amber-950">Coastal Field Guide</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Field Guide"
            className="rounded-full p-1 text-amber-950 hover:bg-amber-950/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-amber-950/15 bg-[#f2d69f] px-4 py-2">
          {(
            [
              ['lore', 'Runes & Souvenirs', Sparkles],
              ['quests', 'Bottle & Photo Quests', Compass],
              ['mysteries', 'Keepsakes & Riddles', BookOpen],
              ['craft', 'Stickers & Crafting', Hammer],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-sand-hand text-xs font-bold transition-colors ${
                tab === id
                  ? 'bg-amber-900 text-amber-50'
                  : 'bg-amber-50/80 text-amber-950 hover:bg-amber-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4 font-sand-hand text-sm text-amber-950">
          {tab === 'lore' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ALL_REALM_IDS.map((id) => {
                  const r = REALM_DEFINITIONS[id];
                  const has = worldProgress.runesCollected.includes(id);
                  return (
                    <div
                      key={id}
                      className="rounded-xl border border-amber-950/20 bg-[#fff7e2] p-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-sand-title text-base">{r.runeName}</span>
                        <span className="text-xs font-bold">{has ? '✓ Claimed' : 'Unclaimed'}</span>
                      </div>
                      <p className="text-xs text-amber-900/80">
                        {r.name} · {r.npcName} ({r.minigameName})
                      </p>
                    </div>
                  );
                })}
              </div>
              <div className="rounded-xl border border-amber-950/20 bg-[#fff7e2] p-3">
                <div className="font-sand-title text-base">Souvenir Lore</div>
                <p className="mt-1 text-xs">
                  🐟 Fish: {souvenirs.fish} (Rare Koi: {souvenirs.rareFish}) · 🐱 Kittens:{' '}
                  {souvenirs.kittens} (Calico: {souvenirs.rareKittens}) · 🦴 Bones:{' '}
                  {souvenirs.bones} (Driftwood: {souvenirs.rareBones})
                </p>
              </div>
            </div>
          )}

          {tab === 'quests' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-amber-950/20 bg-[#fff7e2] p-3">
                <div className="font-sand-title text-base">Active Message-in-a-Bottle</div>
                {activeBottle && rpgState.activeBottleQuest ? (
                  <p className="mt-1 text-xs">
                    {activeBottle.title} — {activeBottle.description} (
                    {rpgState.activeBottleQuest.progress}/{rpgState.activeBottleQuest.target})
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-amber-900/75">
                    Walk the wet shoreline to find a washed-up bottle! (Completed:{' '}
                    {rpgState.completedBottleQuests.length}/{BOTTLE_QUESTS.length})
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="font-sand-title text-base">Eastshade Photo Quests [K]</div>
                {PHOTO_QUESTS.map((q) => {
                  const done = rpgState.completedPhotoQuests.includes(q.id);
                  return (
                    <div
                      key={q.id}
                      className="flex items-center justify-between rounded-xl border border-amber-950/15 bg-[#fff7e2] px-3 py-2 text-xs"
                    >
                      <span>
                        <strong>{q.title}:</strong> {q.hint}
                      </span>
                      <span className="font-bold">{done ? '✓' : '○'}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'mysteries' && (
            <div className="space-y-3">
              <div>
                <div className="font-sand-title text-base">
                  Lost-and-Found Keepsakes ({rpgState.keepsakesFound.length}/{LOST_KEEPSAKES.length}
                  )
                </div>
                <div className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {LOST_KEEPSAKES.map((k) => {
                    const found = rpgState.keepsakesFound.includes(k.id);
                    return (
                      <div
                        key={k.id}
                        className="rounded-xl border border-amber-950/15 bg-[#fff7e2] p-2.5 text-xs"
                      >
                        <div className="font-bold">
                          {found ? '✓ ' : '○ '}
                          {k.name}
                        </div>
                        <div className="text-amber-900/80">{k.lore}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="font-sand-title text-base">
                  3 Cove Riddles ({rpgState.riddlesSolved.length}/{COVE_RIDDLES.length})
                </div>
                <div className="mt-1.5 space-y-1.5">
                  {COVE_RIDDLES.map((r) => {
                    const solved = rpgState.riddlesSolved.includes(r.id);
                    return (
                      <div
                        key={r.id}
                        className="flex items-center justify-between rounded-xl border border-amber-950/15 bg-[#fff7e2] px-3 py-2 text-xs"
                      >
                        <span>{r.clue}</span>
                        <span className="font-bold">{solved ? '✓' : '○'}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'craft' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-amber-950/20 bg-[#fff7e2] p-3 text-xs">
                <strong>Materials:</strong> 🐚 Shells: {rpgState.materials.shells} · 🪵 Driftwood:{' '}
                {rpgState.materials.driftwood} · 💎 Sea Glass: {rpgState.materials.seaGlass}
              </div>

              <div className="space-y-1.5">
                <div className="font-sand-title text-base">Shell &amp; Driftwood Crafting</div>
                {CRAFTING_RECIPES.map((rec) => {
                  const crafted = rpgState.craftedItems.includes(rec.id);
                  const canAfford = canCraftRecipe(rpgState, rec.id);
                  return (
                    <div
                      key={rec.id}
                      className="flex items-center justify-between rounded-xl border border-amber-950/15 bg-[#fff7e2] px-3 py-2 text-xs"
                    >
                      <div>
                        <div className="font-bold">{rec.name}</div>
                        <div className="text-amber-900/80">
                          Cost: {rec.cost.shells ?? 0} shells, {rec.cost.driftwood ?? 0} driftwood,{' '}
                          {rec.cost.seaGlass ?? 0} sea glass
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={crafted || !canAfford}
                        onClick={() => onCraftItem(rec.id)}
                        className="rounded-lg border border-amber-950/30 bg-amber-400 px-3 py-1 font-bold text-amber-950 disabled:opacity-45"
                      >
                        {crafted ? 'Crafted ✓' : 'Craft'}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div>
                <div className="font-sand-title text-base">
                  Sticker Album ({rpgState.stickersUnlocked.length}/{COVE_STICKERS.length})
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {COVE_STICKERS.map((st) => {
                    const has = rpgState.stickersUnlocked.includes(st.id);
                    return (
                      <span
                        key={st.id}
                        className={`rounded-full border px-2.5 py-0.5 text-xs ${
                          has
                            ? 'border-amber-700/40 bg-amber-200 font-bold'
                            : 'border-amber-950/15 bg-amber-50/50 opacity-55'
                        }`}
                      >
                        ⭐ {st.label}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
