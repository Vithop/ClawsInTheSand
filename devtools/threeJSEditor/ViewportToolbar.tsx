import React from 'react';
import {
  Box,
  Camera,
  Grid,
  MousePointer,
  Move,
  Pause,
  Play,
  RotateCw,
  Scaling,
} from 'lucide-react';
import { type CameraViewPreset, type GizmoMode, type StudioTheme } from './editorTypes';

interface ViewportToolbarProps {
  gizmoMode: GizmoMode;
  onSetGizmoMode: (mode: GizmoMode) => void;
  isAnimating: boolean;
  scrubPhase: number | null;
  onTogglePlay: () => void;
  turntable: boolean;
  onToggleTurntable: () => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  showAxes: boolean;
  onToggleAxes: () => void;
  showBBox: boolean;
  onToggleBBox: () => void;
  wireframeAll: boolean;
  onToggleWireframe: () => void;
  studioTheme: StudioTheme;
  onSetStudioTheme: (theme: StudioTheme) => void;
  onSetCameraView: (preset: CameraViewPreset) => void;
  meshStats: { meshes: number; triangles: number };
}

export const ViewportToolbar: React.FC<ViewportToolbarProps> = ({
  gizmoMode,
  onSetGizmoMode,
  isAnimating,
  scrubPhase,
  onTogglePlay,
  turntable,
  onToggleTurntable,
  showGrid,
  onToggleGrid,
  showAxes,
  onToggleAxes,
  showBBox,
  onToggleBBox,
  wireframeAll,
  onToggleWireframe,
  studioTheme,
  onSetStudioTheme,
  onSetCameraView,
  meshStats,
}) => {
  const isLive = isAnimating && scrubPhase === null;

  return (
    <>
      <div className="absolute top-3 inset-x-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
          <div className="flex items-center bg-slate-900/90 border border-slate-700 rounded-lg p-0.5 shadow-lg backdrop-blur">
            {(
              [
                { id: 'none', label: 'Select (Q)', icon: MousePointer },
                { id: 'translate', label: 'Move (W)', icon: Move },
                { id: 'rotate', label: 'Rotate (E)', icon: RotateCw },
                { id: 'scale', label: 'Scale (R)', icon: Scaling },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                title={label}
                onClick={() => onSetGizmoMode(id)}
                className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold cursor-pointer ${
                  gizmoMode === id
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{label.split(' ')[0]}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center bg-slate-900/90 border border-slate-700 rounded-lg p-0.5 shadow-lg backdrop-blur">
            <button
              type="button"
              onClick={onTogglePlay}
              className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold cursor-pointer ${
                isLive ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-300'
              }`}
            >
              {isLive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isLive ? 'Live' : 'Paused'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleTurntable}
              className={`px-2 py-1 rounded text-xs font-semibold cursor-pointer ${
                turntable ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-300 hover:text-white'
              }`}
            >
              Turntable
            </button>
            <button
              type="button"
              onClick={onToggleGrid}
              title="Toggle Grid"
              className={`p-1.5 rounded cursor-pointer ${showGrid ? 'text-amber-300' : 'text-slate-500'}`}
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleAxes}
              title="Toggle Axes"
              className={`px-1.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                showAxes ? 'text-amber-300' : 'text-slate-500'
              }`}
            >
              XYZ
            </button>
            <button
              type="button"
              onClick={onToggleBBox}
              title="Toggle Selection Box"
              className={`p-1.5 rounded cursor-pointer ${showBBox ? 'text-amber-300' : 'text-slate-500'}`}
            >
              <Box className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleWireframe}
              className={`px-2 py-1 rounded text-xs font-semibold cursor-pointer ${
                wireframeAll ? 'bg-purple-500/25 text-purple-200' : 'text-slate-300'
              }`}
            >
              Wire
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
          <div className="flex items-center bg-slate-900/90 border border-slate-700 rounded-lg p-0.5 shadow-lg backdrop-blur">
            <Camera className="w-3.5 h-3.5 text-slate-400 mx-1.5" />
            {(['hero', 'front', 'side', 'top'] as const).map((view) => (
              <button
                key={view}
                type="button"
                onClick={() => onSetCameraView(view)}
                className="px-2 py-1 rounded text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white capitalize cursor-pointer"
              >
                {view}
              </button>
            ))}
          </div>
          <div className="flex items-center bg-slate-900/90 border border-slate-700 rounded-lg p-0.5 shadow-lg backdrop-blur">
            {(['dark', 'sky', 'ocean'] as const).map((theme) => (
              <button
                key={theme}
                type="button"
                onClick={() => onSetStudioTheme(theme)}
                className={`px-2 py-1 rounded text-xs font-semibold capitalize cursor-pointer ${
                  studioTheme === theme
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {theme}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700/70 text-[11px] text-slate-300 backdrop-blur pointer-events-none">
        Orbit: Left Drag · Pan: Right Drag · Zoom: Scroll · Select Part: Click Mesh ·{' '}
        <span className="text-amber-300 font-semibold">
          {meshStats.meshes} meshes · {meshStats.triangles} tris
        </span>
      </div>
    </>
  );
};
