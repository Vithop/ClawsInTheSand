import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Download, RotateCcw } from 'lucide-react';
import { type AnimationPreset } from '../../src/threeJSAssets/shared/rigTypes';
import { ASSET_CATALOG, type AssetId } from './assetCatalog';
import {
  getMeshMaterial,
  type CategoryFilter,
  type GizmoMode,
  type StudioTheme,
} from './editorTypes';
import { InspectorSidebar } from './InspectorSidebar';
import { SceneOutlinerSidebar } from './SceneOutlinerSidebar';
import { useStudioViewport } from './useStudioViewport';
import { ViewportToolbar } from './ViewportToolbar';

interface ThreeJSEditorProps {
  initialAsset?: AssetId;
  onExit: () => void;
  onRegisterCapture?: (captureFn: (() => string | null) | null) => void;
}

export const ThreeJSEditor: React.FC<ThreeJSEditorProps> = ({
  initialAsset = 'dog',
  onExit,
  onRegisterCapture,
}) => {
  const [assetId, setAssetId] = useState<AssetId>(initialAsset);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [gizmoMode, setGizmoMode] = useState<GizmoMode>('translate');
  const [isAnimating, setIsAnimating] = useState(true);
  const [animSpeed, setAnimSpeed] = useState(1.0);
  const [scrubPhase, setScrubPhase] = useState<number | null>(null);
  const [activePreset, setActivePreset] = useState<AnimationPreset>('idle');
  const [turntable, setTurntable] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [showAxes, setShowAxes] = useState(true);
  const [showBBox, setShowBBox] = useState(true);
  const [wireframeAll, setWireframeAll] = useState(false);
  const [studioTheme, setStudioTheme] = useState<StudioTheme>('dark');
  const [copiedCode, setCopiedCode] = useState(false);
  const [resetNonce, setResetNonce] = useState(0);

  const activeMeta = useMemo(
    () => ASSET_CATALOG.find((a) => a.id === assetId) ?? ASSET_CATALOG[0],
    [assetId]
  );

  const filteredCatalog = useMemo(
    () =>
      categoryFilter === 'all'
        ? ASSET_CATALOG
        : ASSET_CATALOG.filter((item) => item.category === categoryFilter),
    [categoryFilter]
  );

  const handleAssetLoadedReset = useCallback(() => {
    setScrubPhase(null);
    setActivePreset('idle');
  }, []);

  const {
    viewportRef,
    treeNodes,
    selectedUuid,
    setSelectedUuid,
    selectedObj,
    rigJoints,
    meshStats,
    bumpInspector,
    setCameraView,
    toggleNodeVisibility,
    triggerRigPreset,
    triggerRigPet,
    updateTransformField,
    exportGLB,
    exportThreeJson,
  } = useStudioViewport({
    assetId,
    activeMeta,
    resetNonce,
    gizmoMode,
    isAnimating,
    animSpeed,
    scrubPhase,
    turntable,
    showGrid,
    showAxes,
    showBBox,
    wireframeAll,
    studioTheme,
    onRegisterCapture,
    onAssetLoadedReset: handleAssetLoadedReset,
  });

  // Sync URL query param ?asset= for easy sharing/focusing
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('editor', '1');
      url.searchParams.set('asset', assetId);
      url.searchParams.delete('animal');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  }, [assetId]);

  // Keyboard shortcuts Q/W/E/R for gizmo modes
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (k === 'q') setGizmoMode('none');
      else if (k === 'w') setGizmoMode('translate');
      else if (k === 'e') setGizmoMode('rotate');
      else if (k === 'r') setGizmoMode('scale');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleTriggerPreset = (preset: AnimationPreset) => {
    setScrubPhase(null);
    setIsAnimating(true);
    setActivePreset(preset);
    triggerRigPreset(preset);
  };

  const handleTriggerPet = () => {
    setScrubPhase(null);
    setIsAnimating(true);
    triggerRigPet();
  };

  const handleCopySnippet = async () => {
    if (!selectedObj) return;
    const p = selectedObj.position;
    const r = selectedObj.rotation;
    const s = selectedObj.scale;
    const mat = getMeshMaterial(selectedObj);
    const lines = [
      `// ${activeMeta.label} -> ${selectedObj.name || selectedObj.type}`,
      `obj.position.set(${p.x.toFixed(3)}, ${p.y.toFixed(3)}, ${p.z.toFixed(3)});`,
      `obj.rotation.set(${r.x.toFixed(3)}, ${r.y.toFixed(3)}, ${r.z.toFixed(3)});`,
      `obj.scale.set(${s.x.toFixed(3)}, ${s.y.toFixed(3)}, ${s.z.toFixed(3)});`,
    ];
    if (mat) {
      lines.push(`// Material color: #${mat.color.getHexString()}`);
    }
    try {
      await navigator.clipboard?.writeText(lines.join('\n'));
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div
      data-testid="threejs-editor-root"
      className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-slate-100 select-none overflow-hidden font-sans"
    >
      {/* Top Studio Bar */}
      <header className="flex flex-col gap-1.5 px-3 py-2 bg-slate-900 border-b border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExit}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Game</span>
            </button>
            <div className="h-4 w-px bg-slate-700 mx-0.5" />
            <span className="text-xs font-black tracking-wide text-amber-300 uppercase">
              Three.js Asset &amp; Animation Studio
            </span>

            <div className="flex items-center gap-1 ml-2 bg-slate-950 p-0.5 rounded-lg border border-slate-800">
              {(
                [
                  { id: 'all', label: `All (${ASSET_CATALOG.length})` },
                  { id: 'characters', label: 'Characters' },
                  { id: 'souvenirs', label: 'Souvenirs' },
                  { id: 'props', label: 'Props & Scenery' },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                    categoryFilter === cat.id
                      ? 'bg-slate-700 text-amber-200'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setResetNonce((n) => n + 1)}
              title="Reset asset to source code defaults"
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={exportThreeJson}
              title="Export Three.js Editor JSON (compatible with threejs.org/editor)"
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Three.js JSON</span>
            </button>
            <button
              type="button"
              onClick={exportGLB}
              title="Export binary GLTF (.glb)"
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.GLB</span>
            </button>
          </div>
        </div>

        {/* Asset Switcher Strip */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {filteredCatalog.map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={`editor-animal-${item.id}`}
              onClick={() => setAssetId(item.id)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                assetId === item.id
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'bg-slate-950/70 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
              }`}
            >
              <span>{item.emoji}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </header>

      {/* Main 3-Column Editor Workspace */}
      <div className="flex-1 flex min-h-0">
        <SceneOutlinerSidebar
          treeNodes={treeNodes}
          selectedUuid={selectedUuid}
          activeMeta={activeMeta}
          onSelectNode={setSelectedUuid}
          onToggleVisibility={toggleNodeVisibility}
        />

        <main className="relative flex-1 min-w-0 bg-slate-950">
          <div ref={viewportRef} className="w-full h-full" />
          <ViewportToolbar
            gizmoMode={gizmoMode}
            onSetGizmoMode={setGizmoMode}
            isAnimating={isAnimating}
            scrubPhase={scrubPhase}
            onTogglePlay={() => {
              setScrubPhase(null);
              setIsAnimating((v) => !v);
            }}
            turntable={turntable}
            onToggleTurntable={() => setTurntable((v) => !v)}
            showGrid={showGrid}
            onToggleGrid={() => setShowGrid((v) => !v)}
            showAxes={showAxes}
            onToggleAxes={() => setShowAxes((v) => !v)}
            showBBox={showBBox}
            onToggleBBox={() => setShowBBox((v) => !v)}
            wireframeAll={wireframeAll}
            onToggleWireframe={() => setWireframeAll((v) => !v)}
            studioTheme={studioTheme}
            onSetStudioTheme={setStudioTheme}
            onSetCameraView={setCameraView}
            meshStats={meshStats}
          />
        </main>

        <InspectorSidebar
          activeMeta={activeMeta}
          activePreset={activePreset}
          animSpeed={animSpeed}
          scrubPhase={scrubPhase}
          rigJoints={rigJoints}
          selectedUuid={selectedUuid}
          selectedObj={selectedObj}
          copiedCode={copiedCode}
          onTriggerPreset={handleTriggerPreset}
          onTriggerPet={handleTriggerPet}
          onSetAnimSpeed={setAnimSpeed}
          onSetScrubPhase={setScrubPhase}
          onSelectUuid={setSelectedUuid}
          onCopySnippet={handleCopySnippet}
          onUpdateTransform={updateTransformField}
          onBumpInspector={bumpInspector}
        />
      </div>
    </div>
  );
};
