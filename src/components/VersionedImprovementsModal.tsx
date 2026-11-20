import React, { useState } from 'react';
import {
  LATEST_VERSION_ID,
  VERSION_IMPROVEMENTS,
  type ImprovementCycle,
} from '../game/versionHistory';
import {
  Clapperboard,
  MousePointerClick,
  Palette,
  Code2,
  CheckCircle2,
  X,
  History,
  TrendingUp,
} from 'lucide-react';
import { useModalFocusTrap } from './useModalFocusTrap';

interface VersionedImprovementsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const VersionedImprovementsModal: React.FC<VersionedImprovementsModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [selectedVersion, setSelectedVersion] = useState<string>(LATEST_VERSION_ID);
  const modalRef = useModalFocusTrap(isOpen, onClose);

  if (!isOpen) return null;

  const currentCycle: ImprovementCycle =
    VERSION_IMPROVEMENTS.find((v) => v.version === selectedVersion) || VERSION_IMPROVEMENTS[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="versioned-improvements-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/75 select-none animate-fade-in"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="relative w-full max-w-3xl max-h-[92vh] flex flex-col bg-white rounded-3xl shadow-2xl border-2 border-amber-300 overflow-hidden focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-amber-800 via-orange-800 to-amber-900 text-white flex items-center justify-between shadow-md">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-950/40 flex items-center justify-center shadow-inner">
              <History className="w-5 h-5 text-amber-100" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2
                  id="versioned-improvements-title"
                  className="text-lg font-black tracking-tight leading-tight"
                >
                  Versioned Improvements
                </h2>
                <span className="text-xs font-black uppercase px-2 py-0.5 rounded-full bg-amber-950/60 text-amber-100">
                  1,000-Persona Playtest Log
                </span>
              </div>
              <p className="text-xs text-amber-100 font-medium">
                1,000 persona playthroughs & iterative engineering upgrades
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close Versioned Improvements"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-amber-950/40 hover:bg-amber-950/60 text-white flex items-center justify-center cursor-pointer transition-colors focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-none"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Version Selector Tabs */}
        <div className="flex items-center gap-1.5 p-2.5 bg-amber-50 border-b border-amber-200 overflow-x-auto scrollbar-none">
          {VERSION_IMPROVEMENTS.map((cycle) => {
            const isSelected = cycle.version === selectedVersion;
            return (
              <button
                key={cycle.version}
                type="button"
                onClick={() => setSelectedVersion(cycle.version)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-amber-800 text-white shadow-md'
                    : 'bg-white/80 text-amber-950 hover:bg-white border border-amber-200'
                }`}
              >
                <span>{cycle.version}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-md ${
                    isSelected ? 'bg-amber-950/70 text-amber-100' : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {cycle.difficulty.toUpperCase()}
                </span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body Content */}
        <div
          tabIndex={0}
          role="region"
          aria-label="Version improvements details"
          className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-amber-950 focus-visible:ring-2 focus-visible:ring-amber-500 focus:outline-none"
        >
          {/* Cycle Overview Banner */}
          <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
              <h3 className="text-base font-black text-amber-950 tracking-tight">
                {currentCycle.cycleName}
              </h3>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 bg-amber-200/80 px-2.5 py-1 rounded-lg w-fit">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>{currentCycle.roundsPlayed} Matches Tested</span>
              </span>
            </div>
            <p className="text-xs text-amber-800 leading-relaxed font-medium">
              {currentCycle.summary}
            </p>
          </div>

          {/* Test Performance & Stats Card */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-2xl bg-white border border-amber-200 shadow-xs text-center">
              <span className="block text-[10px] font-black uppercase tracking-wider text-amber-800">
                Cat Wins
              </span>
              <span className="text-xl font-black text-amber-950">
                {currentCycle.stats.catWins}
              </span>
              <span className="block text-[10px] text-amber-800 font-semibold">
                {Math.round((currentCycle.stats.catWins / currentCycle.roundsPlayed) * 100)}% Win
                Rate
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-white border border-sky-200 shadow-xs text-center">
              <span className="block text-[10px] font-black uppercase tracking-wider text-sky-800">
                Buster Wins
              </span>
              <span className="text-xl font-black text-sky-950">{currentCycle.stats.dogWins}</span>
              <span className="block text-[10px] text-sky-800 font-semibold">
                {Math.round((currentCycle.stats.dogWins / currentCycle.roundsPlayed) * 100)}% Dog
                Wins
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-white border border-stone-200 shadow-xs text-center">
              <span className="block text-[10px] font-black uppercase tracking-wider text-stone-700">
                Ties
              </span>
              <span className="text-xl font-black text-stone-900">{currentCycle.stats.ties}</span>
              <span className="block text-[10px] text-stone-700 font-semibold">Tied Sand</span>
            </div>

            <div className="p-3 rounded-2xl bg-white border border-orange-200 shadow-xs text-center">
              <span className="block text-[10px] font-black uppercase tracking-wider text-orange-700">
                Souvenirs Dropped
              </span>
              <div className="flex items-center justify-center gap-1.5 text-xs font-black mt-1">
                <span>🐟 {currentCycle.stats.souvenirsEarned.fish}</span>
                <span>🐱 {currentCycle.stats.souvenirsEarned.kitten}</span>
                <span>🦴 {currentCycle.stats.souvenirsEarned.bone}</span>
              </div>
            </div>
          </div>

          {/* 4 Pillars of Improvements */}
          <div className="space-y-3">
            {/* 1. Animation Fluidity */}
            <div className="p-4 rounded-2xl bg-white border border-amber-200 shadow-xs">
              <div className="flex items-center gap-2 mb-2 text-amber-900">
                <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center">
                  <Clapperboard className="w-4 h-4 text-amber-700" />
                </div>
                <h4 className="text-sm font-black tracking-wide">Animation Fluidity & Physics</h4>
              </div>
              <ul className="space-y-1.5">
                {currentCycle.reflections.animation.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs text-amber-900 leading-snug"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* 2. Controls & Hitboxes */}
            <div className="p-4 rounded-2xl bg-white border border-blue-200 shadow-xs">
              <div className="flex items-center gap-2 mb-2 text-sky-950">
                <div className="w-7 h-7 rounded-lg bg-sky-100 flex items-center justify-center">
                  <MousePointerClick className="w-4 h-4 text-sky-700" />
                </div>
                <h4 className="text-sm font-black tracking-wide">
                  Controls, Raycasting & Hitbox Precision
                </h4>
              </div>
              <ul className="space-y-1.5">
                {currentCycle.reflections.controls.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs text-sky-950 leading-snug"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* 3. UI & Immersion */}
            <div className="p-4 rounded-2xl bg-white border border-rose-200 shadow-xs">
              <div className="flex items-center gap-2 mb-2 text-rose-950">
                <div className="w-7 h-7 rounded-lg bg-rose-100 flex items-center justify-center">
                  <Palette className="w-4 h-4 text-rose-700" />
                </div>
                <h4 className="text-sm font-black tracking-wide">UI, Viewport & Visual Polish</h4>
              </div>
              <ul className="space-y-1.5">
                {currentCycle.reflections.ui.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs text-rose-950 leading-snug"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* 4. Codebase Architecture */}
            <div className="p-4 rounded-2xl bg-white border border-emerald-200 shadow-xs">
              <div className="flex items-center gap-2 mb-2 text-emerald-950">
                <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center">
                  <Code2 className="w-4 h-4 text-emerald-700" />
                </div>
                <h4 className="text-sm font-black tracking-wide">Codebase, Performance & Safety</h4>
              </div>
              <ul className="space-y-1.5">
                {currentCycle.reflections.codebase.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-xs text-emerald-950 leading-snug"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 bg-amber-50 border-t border-amber-200 flex items-center justify-between text-xs">
          <span className="text-[11px] text-amber-800 font-semibold">
            🐾 Tested in Chromium via Playwright automated headless harness
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-amber-800 hover:bg-amber-900 text-white font-bold text-xs shadow-xs cursor-pointer transition-colors"
          >
            Close Reflections
          </button>
        </div>
      </div>
    </div>
  );
};
