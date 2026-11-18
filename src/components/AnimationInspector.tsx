import React, { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import {
  type AnimationPreset,
  type PoseExportJson,
  type RigJointInfo,
} from '../game/three/rigTypes';

export interface RigInspectableCharacter {
  getRigJoints: () => RigJointInfo[];
  setJointOverride: (name: string, euler: THREE.Euler) => void;
  clearJointOverrides: () => void;
  setScrubPhase: (phase: number | null) => void;
  triggerPreset: (preset: AnimationPreset) => void;
  setAnimationSpeed: (speed: number) => void;
  getAnimationSpeed: () => number;
}

export interface AnimationInspectorProps {
  catPaws: RigInspectableCharacter | null;
  dog: RigInspectableCharacter | null;
  devMode?: boolean;
  defaultOpen?: boolean;
}

const PRESETS: AnimationPreset[] = ['idle', 'walk', 'run', 'scratch', 'wave', 'eat'];

export const AnimationInspector: React.FC<AnimationInspectorProps> = ({
  catPaws,
  dog,
  devMode = false,
  defaultOpen = false,
}) => {
  const isEnabled = import.meta.env.DEV || devMode;
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [target, setTarget] = useState<'cat' | 'dog'>('cat');
  const [speed, setSpeed] = useState(1.0);
  const [isPaused, setIsPaused] = useState(false);
  const [scrubValue, setScrubValue] = useState<number>(0);
  const [jointRotations, setJointRotations] = useState<Record<string, [number, number, number]>>({});
  const [showJson, setShowJson] = useState(false);
  const [copied, setCopied] = useState(false);

  const activeChar = target === 'cat' ? catPaws : dog;

  const joints = useMemo<RigJointInfo[]>(() => {
    if (!activeChar) return [];
    return activeChar.getRigJoints();
  }, [activeChar]);

  useEffect(() => {
    if (!activeChar) return;
    setSpeed(activeChar.getAnimationSpeed());
    const initial: Record<string, [number, number, number]> = {};
    for (const j of activeChar.getRigJoints()) {
      initial[j.name] = [
        Number(j.group.rotation.x.toFixed(2)),
        Number(j.group.rotation.y.toFixed(2)),
        Number(j.group.rotation.z.toFixed(2)),
      ];
    }
    setJointRotations(initial);
  }, [activeChar, target]);

  if (!isEnabled) return null;

  const handleSpeedChange = (nextSpeed: number) => {
    setSpeed(nextSpeed);
    activeChar?.setAnimationSpeed(nextSpeed);
  };

  const handleTogglePause = () => {
    if (!activeChar) return;
    const nextPaused = !isPaused;
    setIsPaused(nextPaused);
    activeChar.setScrubPhase(nextPaused ? scrubValue : null);
  };

  const handleScrubChange = (val: number) => {
    setScrubValue(val);
    setIsPaused(true);
    activeChar?.setScrubPhase(val);
  };

  const handlePreset = (preset: AnimationPreset) => {
    if (!activeChar) return;
    setIsPaused(false);
    activeChar.setScrubPhase(null);
    activeChar.triggerPreset(preset);
  };

  const handleJointChange = (
    jointName: string,
    axis: 0 | 1 | 2,
    value: number
  ) => {
    if (!activeChar) return;
    const current = jointRotations[jointName] ?? [0, 0, 0];
    const next: [number, number, number] = [...current];
    next[axis] = value;
    setJointRotations((prev) => ({ ...prev, [jointName]: next }));
    activeChar.setJointOverride(jointName, new THREE.Euler(next[0], next[1], next[2]));
  };

  const handleResetPose = () => {
    if (!activeChar) return;
    setIsPaused(false);
    activeChar.setScrubPhase(null);
    activeChar.clearJointOverrides();
    const resetMap: Record<string, [number, number, number]> = {};
    for (const j of activeChar.getRigJoints()) {
      resetMap[j.name] = [...j.defaultRotation];
    }
    setJointRotations(resetMap);
  };

  const buildPoseJson = (): PoseExportJson => {
    const outJoints: Record<string, [number, number, number]> = {};
    for (const j of joints) {
      const r = jointRotations[j.name] ?? [
        j.group.rotation.x,
        j.group.rotation.y,
        j.group.rotation.z,
      ];
      outJoints[j.name] = [
        Number(r[0].toFixed(3)),
        Number(r[1].toFixed(3)),
        Number(r[2].toFixed(3)),
      ];
    }
    return {
      character: target,
      timestamp: new Date().toISOString(),
      speed: Number(speed.toFixed(2)),
      joints: outJoints,
    };
  };

  const handleCopyJson = async () => {
    const jsonStr = JSON.stringify(buildPoseJson(), null, 2);
    try {
      await navigator.clipboard?.writeText(jsonStr);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setShowJson(true);
    }
  };

  return (
    <div className="fixed right-3 top-16 z-40 pointer-events-auto text-xs text-slate-100 select-none">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          data-testid="animation-inspector-toggle"
          className="px-3 py-1.5 rounded-full bg-slate-900/85 hover:bg-slate-800 border border-amber-400/40 text-amber-200 font-semibold shadow-lg backdrop-blur-md transition"
        >
          {isOpen ? 'Close Rig Tool' : 'Rig Inspector'}
        </button>
      </div>

      {isOpen && (
        <div
          data-testid="animation-inspector-panel"
          className="mt-2 w-80 max-h-[78vh] overflow-y-auto rounded-xl bg-slate-950/90 border border-slate-700/70 p-3 shadow-2xl backdrop-blur-md space-y-3"
        >
          {/* Character Switch */}
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-amber-300 uppercase tracking-wider text-[11px]">
              Animation Inspector
            </span>
            <div className="flex rounded-lg bg-slate-900 p-0.5 border border-slate-700">
              <button
                type="button"
                onClick={() => setTarget('cat')}
                className={`px-2 py-0.5 rounded-md font-medium transition ${
                  target === 'cat'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Cat
              </button>
              <button
                type="button"
                onClick={() => setTarget('dog')}
                className={`px-2 py-0.5 rounded-md font-medium transition ${
                  target === 'dog'
                    ? 'bg-cyan-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Dog
              </button>
            </div>
          </div>

          {/* Playback, Speed & Phase Scrubber */}
          <div className="space-y-2 rounded-lg bg-slate-900/70 p-2 border border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleTogglePause}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 font-medium"
              >
                {isPaused ? 'Resume Live' : 'Pause / Scrub'}
              </button>
              <span className="text-slate-300 font-mono">
                Speed: {speed.toFixed(1)}x
              </span>
            </div>

            <label className="block">
              <span className="text-[11px] text-slate-400">Speed (0.2x – 5.0x)</span>
              <input
                type="range"
                min={0.2}
                max={5.0}
                step={0.1}
                value={speed}
                onChange={(e) => handleSpeedChange(parseFloat(e.target.value))}
                className="w-full accent-amber-400"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Phase Scrub</span>
                <span className="font-mono">{scrubValue.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={scrubValue}
                onChange={(e) => handleScrubChange(parseFloat(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </label>
          </div>

          {/* Presets */}
          <div className="space-y-1">
            <span className="text-[11px] text-slate-400 font-medium">Presets</span>
            <div className="grid grid-cols-4 gap-1.5">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handlePreset(preset)}
                  className="px-2 py-1 rounded bg-slate-800 hover:bg-amber-500/20 border border-slate-700 hover:border-amber-400/50 capitalize font-medium transition"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Joint Euler Sliders */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-400 font-medium">
                Joint Euler Overrides ({joints.length})
              </span>
              <button
                type="button"
                onClick={handleResetPose}
                className="text-[11px] text-rose-300 hover:text-rose-200 underline"
              >
                Reset Pose
              </button>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {joints.map((joint) => {
                const rot = jointRotations[joint.name] ?? joint.defaultRotation;
                return (
                  <div
                    key={joint.name}
                    className="rounded bg-slate-900/80 p-2 border border-slate-800 space-y-1"
                  >
                    <div className="flex justify-between text-[11px] font-medium text-slate-200">
                      <span>{joint.label}</span>
                      <span className="font-mono text-slate-400">
                        [{rot[0].toFixed(2)}, {rot[1].toFixed(2)}, {rot[2].toFixed(2)}]
                      </span>
                    </div>
                    {(['rx', 'ry', 'rz'] as const).map((axisLabel, axisIdx) => {
                      const idx = axisIdx as 0 | 1 | 2;
                      return (
                        <div key={axisLabel} className="flex items-center gap-2">
                          <span className="w-5 font-mono text-[10px] text-slate-400">
                            {axisLabel}
                          </span>
                          <input
                            type="range"
                            min={joint.min[idx]}
                            max={joint.max[idx]}
                            step={0.02}
                            value={rot[idx]}
                            onChange={(e) =>
                              handleJointChange(joint.name, idx, parseFloat(e.target.value))
                            }
                            className="w-full accent-amber-400 h-1.5"
                          />
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pose JSON Export */}
          <div className="space-y-1.5 pt-1 border-t border-slate-800">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyJson}
                className="flex-1 py-1.5 rounded bg-amber-500/90 hover:bg-amber-400 text-slate-950 font-semibold transition"
              >
                {copied ? 'Copied Pose JSON!' : 'Copy Pose JSON'}
              </button>
              <button
                type="button"
                onClick={() => setShowJson((v) => !v)}
                className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
              >
                {showJson ? 'Hide' : 'JSON'}
              </button>
            </div>
            {showJson && (
              <pre className="p-2 rounded bg-slate-950 border border-slate-800 text-[10px] font-mono text-emerald-300 overflow-x-auto max-h-36">
                {JSON.stringify(buildPoseJson(), null, 2)}
              </pre>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
