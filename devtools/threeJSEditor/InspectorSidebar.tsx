import React from 'react';
import * as THREE from 'three';
import { Copy, Sparkles } from 'lucide-react';
import { type AnimationPreset, type RigJointInfo } from '../../src/threeJSAssets/shared/rigTypes';
import { type AssetMetadata } from './assetCatalog';
import { getMeshMaterial, RIG_PRESETS } from './editorTypes';

interface InspectorSidebarProps {
  activeMeta: AssetMetadata;
  activePreset: AnimationPreset;
  animSpeed: number;
  scrubPhase: number | null;
  rigJoints: RigJointInfo[];
  selectedUuid: string | null;
  selectedObj: THREE.Object3D | null;
  copiedCode: boolean;
  onTriggerPreset: (preset: AnimationPreset) => void;
  onTriggerPet: () => void;
  onSetAnimSpeed: (speed: number) => void;
  onSetScrubPhase: (phase: number | null) => void;
  onSelectUuid: (uuid: string) => void;
  onCopySnippet: () => void;
  onUpdateTransform: (
    kind: 'position' | 'rotation' | 'scale',
    axis: 0 | 1 | 2,
    val: number
  ) => void;
  onBumpInspector: () => void;
}

export const InspectorSidebar: React.FC<InspectorSidebarProps> = ({
  activeMeta,
  activePreset,
  animSpeed,
  scrubPhase,
  rigJoints,
  selectedUuid,
  selectedObj,
  copiedCode,
  onTriggerPreset,
  onTriggerPet,
  onSetAnimSpeed,
  onSetScrubPhase,
  onSelectUuid,
  onCopySnippet,
  onUpdateTransform,
  onBumpInspector,
}) => {
  const selectedMaterial = getMeshMaterial(selectedObj);

  return (
    <aside className="w-76 bg-slate-900/95 border-l border-slate-800 flex flex-col min-h-0 overflow-y-auto p-3 space-y-4 text-xs">
      {/* Animation Studio Section */}
      <div className="space-y-2.5 bg-slate-950/70 p-2.5 rounded-lg border border-slate-800">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Animation Studio</span>
          </span>
          {scrubPhase !== null && (
            <button
              type="button"
              onClick={() => onSetScrubPhase(null)}
              className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-600/30 text-emerald-300 hover:bg-emerald-600/50 cursor-pointer"
            >
              Resume Live
            </button>
          )}
        </div>

        {activeMeta.hasRigPresets && (
          <div className="space-y-1">
            <div className="text-[10px] font-semibold uppercase text-slate-400">
              Character Presets
            </div>
            <div className="grid grid-cols-4 gap-1">
              {(activeMeta.rigPresets ?? RIG_PRESETS).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  data-testid={`editor-preset-${preset}`}
                  onClick={() => onTriggerPreset(preset)}
                  className={`py-1 rounded text-[11px] font-bold capitalize cursor-pointer ${
                    activePreset === preset && scrubPhase === null
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {preset}
                </button>
              ))}
              <button
                type="button"
                data-testid="editor-preset-pet"
                onClick={onTriggerPet}
                className="py-1 rounded text-[11px] font-bold bg-pink-500/20 text-pink-300 hover:bg-pink-500/35 cursor-pointer"
              >
                Pet
              </button>
            </div>
          </div>
        )}

        <label className="block space-y-1">
          <div className="flex justify-between text-slate-300">
            <span>Speed</span>
            <span className="font-mono text-amber-300">{animSpeed.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={3.0}
            step={0.05}
            value={animSpeed}
            onChange={(e) => onSetAnimSpeed(parseFloat(e.target.value))}
            className="w-full accent-amber-400"
          />
        </label>

        <label className="block space-y-1">
          <div className="flex justify-between text-slate-300">
            <span>Timeline Scrub</span>
            <span className="font-mono text-cyan-300">
              {scrubPhase === null ? 'Live' : `${Math.round(scrubPhase * 100)}%`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={scrubPhase ?? 0}
            onChange={(e) => {
              onSetScrubPhase(parseFloat(e.target.value));
              onBumpInspector();
            }}
            className="w-full accent-cyan-400"
          />
        </label>

        {rigJoints.length > 0 && (
          <div className="space-y-1 pt-1 border-t border-slate-800/80">
            <div className="text-[10px] font-semibold uppercase text-slate-400">
              Rig Joints (Quick Select)
            </div>
            <div className="flex flex-wrap gap-1">
              {rigJoints.map((j) => (
                <button
                  key={j.name}
                  type="button"
                  onClick={() => onSelectUuid(j.group.uuid)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                    selectedUuid === j.group.uuid
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {j.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Object Inspector
        </span>
        {selectedObj && (
          <button
            type="button"
            onClick={onCopySnippet}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-amber-300 cursor-pointer"
          >
            <Copy className="w-3 h-3" />
            <span>{copiedCode ? 'Copied!' : 'Copy Code'}</span>
          </button>
        )}
      </div>

      {!selectedObj ? (
        <div className="text-slate-500 text-xs py-4 text-center">
          Click any part in the 3D scene or Scene Outliner to inspect and edit it.
        </div>
      ) : (
        <>
          <div className="space-y-1 bg-slate-950/60 p-2.5 rounded-lg border border-slate-800">
            <div className="flex justify-between">
              <span className="text-slate-400">Name</span>
              <span className="font-bold text-amber-200">
                {selectedObj.name || selectedObj.type}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Type</span>
              <span className="font-mono text-slate-300">{selectedObj.type}</span>
            </div>
          </div>

          {(
            [
              {
                label: 'Position',
                key: 'position',
                step: 0.01,
                values: [selectedObj.position.x, selectedObj.position.y, selectedObj.position.z],
              },
              {
                label: 'Rotation (°)',
                key: 'rotation',
                step: 1,
                values: [
                  THREE.MathUtils.radToDeg(selectedObj.rotation.x),
                  THREE.MathUtils.radToDeg(selectedObj.rotation.y),
                  THREE.MathUtils.radToDeg(selectedObj.rotation.z),
                ],
              },
              {
                label: 'Scale',
                key: 'scale',
                step: 0.05,
                values: [selectedObj.scale.x, selectedObj.scale.y, selectedObj.scale.z],
              },
            ] as const
          ).map(({ label, key, step, values }) => (
            <div key={label} className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {label}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['X', 'Y', 'Z'] as const).map((axisName, axisIdx) => (
                  <label key={axisName} className="flex flex-col gap-0.5">
                    <span className="text-[10px] text-slate-500 font-mono">{axisName}</span>
                    <input
                      type="number"
                      step={step}
                      value={Number(values[axisIdx].toFixed(3))}
                      onChange={(e) =>
                        onUpdateTransform(key, axisIdx as 0 | 1 | 2, parseFloat(e.target.value))
                      }
                      className="w-full px-1.5 py-1 rounded bg-slate-950 border border-slate-700 text-slate-100 font-mono text-[11px] focus:border-amber-400 focus:outline-none"
                    />
                  </label>
                ))}
              </div>
            </div>
          ))}

          {selectedMaterial && (
            <div className="space-y-2.5 pt-2 border-t border-slate-800">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Material
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-300">Color</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] text-slate-400">
                    #{selectedMaterial.color.getHexString()}
                  </span>
                  <input
                    type="color"
                    value={`#${selectedMaterial.color.getHexString()}`}
                    onChange={(e) => {
                      selectedMaterial.color.set(e.target.value);
                      onBumpInspector();
                    }}
                    className="w-7 h-6 rounded border border-slate-700 bg-transparent cursor-pointer"
                  />
                </div>
              </div>

              {selectedMaterial instanceof THREE.MeshStandardMaterial && (
                <>
                  <label className="block space-y-1">
                    <div className="flex justify-between text-slate-300">
                      <span>Roughness</span>
                      <span className="font-mono text-slate-400">
                        {selectedMaterial.roughness.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={selectedMaterial.roughness}
                      onChange={(e) => {
                        selectedMaterial.roughness = parseFloat(e.target.value);
                        onBumpInspector();
                      }}
                      className="w-full accent-amber-400"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-slate-300">
                      <span>Metalness</span>
                      <span className="font-mono text-slate-400">
                        {selectedMaterial.metalness.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={selectedMaterial.metalness}
                      onChange={(e) => {
                        selectedMaterial.metalness = parseFloat(e.target.value);
                        onBumpInspector();
                      }}
                      className="w-full accent-amber-400"
                    />
                  </label>
                </>
              )}

              <div className="flex items-center gap-4 pt-1">
                <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={selectedMaterial.wireframe}
                    onChange={(e) => {
                      selectedMaterial.wireframe = e.target.checked;
                      selectedMaterial.needsUpdate = true;
                      onBumpInspector();
                    }}
                    className="accent-amber-400"
                  />
                  <span>Wireframe</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={Boolean((selectedMaterial as THREE.MeshStandardMaterial).flatShading)}
                    onChange={(e) => {
                      (selectedMaterial as THREE.MeshStandardMaterial).flatShading =
                        e.target.checked;
                      selectedMaterial.needsUpdate = true;
                      onBumpInspector();
                    }}
                    className="accent-amber-400"
                  />
                  <span>Flat Shade</span>
                </label>
              </div>
            </div>
          )}
        </>
      )}
    </aside>
  );
};
