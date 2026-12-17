import { useEffect, useMemo, useState } from 'react';
import { DogCharacter } from '../../src/threeJSAssets/characters/dog/dogCharacter';
import { TaboonCharacter } from '../../src/threeJSAssets/characters/taboon/taboonCharacter';
import { disposeObject3DResources } from '../../src/threeJSAssets/shared/resourceDisposer';
import type { AnimationPreset, RigControllerHandle } from '../../src/threeJSAssets/shared/rigTypes';

interface AnimationInspectorProps {
  liveDogRig?: RigControllerHandle | null;
  onClose: () => void;
}

const PRESETS: readonly AnimationPreset[] = ['idle', 'walk', 'run', 'scratch', 'wave', 'eat'];

type RigSourceId = 'live_buster' | 'taboon_quadruped' | 'buster_standalone';

export function AnimationInspector({ liveDogRig, onClose }: AnimationInspectorProps) {
  const [sourceId, setSourceId] = useState<RigSourceId>(
    liveDogRig ? 'live_buster' : 'taboon_quadruped',
  );
  const [preset, setPreset] = useState<AnimationPreset>('idle');
  const [manualOverride, setManualOverride] = useState(true);
  const [poseJson, setPoseJson] = useState<string>('');
  const [tick, setTick] = useState(0);

  const standaloneRig = useMemo<RigControllerHandle | null>(() => {
    if (sourceId === 'live_buster' && liveDogRig) return null;
    if (sourceId === 'buster_standalone') return new DogCharacter();
    return new TaboonCharacter();
  }, [sourceId, liveDogRig]);

  useEffect(() => {
    return () => {
      if (standaloneRig) {
        disposeObject3DResources(standaloneRig.root);
      }
    };
  }, [standaloneRig]);

  const activeRig = sourceId === 'live_buster' && liveDogRig ? liveDogRig : standaloneRig;

  useEffect(() => {
    if (!activeRig) return;
    activeRig.setManualOverride(manualOverride);
    activeRig.setPreset(preset);
  }, [activeRig, manualOverride, preset]);

  const joints = activeRig ? activeRig.getJoints() : [];

  const handleJointAxis = (jointIndex: number, axis: 0 | 1 | 2, valueRad: number) => {
    if (!activeRig) return;
    const joint = joints[jointIndex];
    if (!joint) return;
    if (!manualOverride) {
      setManualOverride(true);
      activeRig.setManualOverride(true);
    }
    if (axis === 0) joint.object.rotation.x = valueRad;
    if (axis === 1) joint.object.rotation.y = valueRad;
    if (axis === 2) joint.object.rotation.z = valueRad;
    setTick((n) => n + 1);
  };

  const handleExportPose = () => {
    if (!activeRig) return;
    const json = JSON.stringify(activeRig.exportPoseJson(), null, 2);
    setPoseJson(json);
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(json).catch(() => {});
    }
  };

  return (
    <div
      data-testid="animation-inspector-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Animation Rig Inspector"
      className="fixed top-4 right-4 z-50 flex max-h-[88vh] w-96 flex-col gap-3 overflow-y-auto rounded-xl border border-slate-700 bg-slate-900/95 p-4 text-xs text-slate-100 shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-slate-700 pb-2">
        <h2 className="text-sm font-bold text-amber-300">Rig Animation Inspector [F10]</h2>
        <button
          type="button"
          data-testid="inspector-close-btn"
          onClick={onClose}
          className="rounded bg-slate-700 px-2 py-1 font-semibold hover:bg-slate-600"
        >
          Close
        </button>
      </div>

      <div className="flex items-center gap-2">
        <select
          data-testid="inspector-rig-select"
          value={sourceId}
          onChange={(e) => setSourceId(e.target.value as RigSourceId)}
          className="flex-1 rounded border border-slate-600 bg-slate-800 px-2 py-1"
        >
          {liveDogRig && <option value="live_buster">Live Scene: Buster</option>}
          <option value="taboon_quadruped">Taboon (14-Joint Quadruped)</option>
          <option value="buster_standalone">Buster (Standalone Rig)</option>
        </select>

        <label className="flex items-center gap-1 whitespace-nowrap">
          <input
            type="checkbox"
            checked={manualOverride}
            onChange={(e) => setManualOverride(e.target.checked)}
          />
          Manual
        </label>
      </div>

      <div className="flex flex-wrap gap-1">
        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            data-testid={`inspector-preset-${p}`}
            onClick={() => {
              setPreset(p);
              if (activeRig && !manualOverride) {
                activeRig.setPreset(p);
              } else if (activeRig) {
                activeRig.setManualOverride(false);
                activeRig.setPreset(p);
                activeRig.update(0.016, 0.5);
                activeRig.setManualOverride(true);
                setTick((n) => n + 1);
              }
            }}
            className={`rounded px-2 py-1 font-semibold capitalize ${
              preset === p ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-200'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            activeRig?.resetPose();
            setTick((n) => n + 1);
          }}
          className="flex-1 rounded bg-slate-700 px-2 py-1.5 font-semibold hover:bg-slate-600"
        >
          Reset Pose
        </button>
        <button
          type="button"
          data-testid="inspector-export-pose-btn"
          onClick={handleExportPose}
          className="flex-1 rounded bg-sky-600 px-2 py-1.5 font-semibold text-white hover:bg-sky-500"
        >
          Export Pose JSON
        </button>
      </div>

      <div className="flex max-h-64 flex-col gap-2 overflow-y-auto pr-1" data-tick={tick}>
        {joints.map((joint, idx) => {
          const rx = joint.object.rotation.x;
          const ry = joint.object.rotation.y;
          const rz = joint.object.rotation.z;
          return (
            <div key={joint.id} className="rounded border border-slate-700 bg-slate-800/70 p-2">
              <div className="mb-1 font-semibold text-sky-300">{joint.label}</div>
              {(['rx', 'ry', 'rz'] as const).map((axisLabel, axisIdx) => {
                const val = axisIdx === 0 ? rx : axisIdx === 1 ? ry : rz;
                return (
                  <label key={axisLabel} className="flex items-center gap-2">
                    <span className="w-6 text-slate-400">{axisLabel}</span>
                    <input
                      type="range"
                      min={-Math.PI}
                      max={Math.PI}
                      step={0.02}
                      value={val}
                      onChange={(e) =>
                        handleJointAxis(idx, axisIdx as 0 | 1 | 2, Number(e.target.value))
                      }
                      className="flex-1"
                    />
                    <span className="w-10 text-right tabular-nums">{val.toFixed(2)}</span>
                  </label>
                );
              })}
            </div>
          );
        })}
      </div>

      {poseJson && (
        <textarea
          readOnly
          data-testid="inspector-pose-json"
          value={poseJson}
          rows={5}
          className="w-full rounded border border-slate-700 bg-slate-950 p-2 font-mono text-[11px] text-emerald-300"
        />
      )}
    </div>
  );
}
