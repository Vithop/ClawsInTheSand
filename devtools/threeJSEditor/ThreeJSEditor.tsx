import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { isEditableEventTarget } from '../../src/game/interactionGuards';
import { disposeObject3DResources } from '../../src/threeJSAssets/shared/resourceDisposer';
import { STUDIO_ASSET_CATALOG, type StudioAssetInstance } from './assetCatalog';

interface ThreeJSEditorProps {
  onClose: () => void;
}

type TransformMode = 'translate' | 'rotate' | 'scale';

function applyWireframe(root: THREE.Object3D, enabled: boolean): void {
  root.traverse((obj) => {
    if ('material' in obj && obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if ('wireframe' in mat) {
          (mat as THREE.MeshStandardMaterial).wireframe = enabled;
        }
      }
    }
  });
}

export function ThreeJSEditor({ onClose }: ThreeJSEditorProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [selectedId, setSelectedId] = useState(STUDIO_ASSET_CATALOG[0].id);
  const [turntable, setTurntable] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [transformMode, setTransformMode] = useState<TransformMode>('translate');
  const [transformAttached, setTransformAttached] = useState(true);
  const [animPlaying, setAnimPlaying] = useState(true);
  const [animSpeed, setAnimSpeed] = useState(1.0);
  const [animPhase, setAnimPhase] = useState(0);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const stateRef = useRef({
    turntable,
    wireframe,
    showGrid,
    transformMode,
    transformAttached,
    animPlaying,
    animSpeed,
    animPhase,
  });

  useEffect(() => {
    stateRef.current = {
      turntable,
      wireframe,
      showGrid,
      transformMode,
      transformAttached,
      animPlaying,
      animSpeed,
      animPhase,
    };
  }, [
    turntable,
    wireframe,
    showGrid,
    transformMode,
    transformAttached,
    animPlaying,
    animSpeed,
    animPhase,
  ]);

  const assetRef = useRef<StudioAssetInstance | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const transformCtrlRef = useRef<TransformControls | null>(null);

  // Studio WebGL lifecycle
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0f172a');
    sceneRef.current = scene;

    const width = Math.max(1, container.clientWidth || 800);
    const height = Math.max(1, container.clientHeight || 600);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.05, 100);
    camera.position.set(1.6, 1.2, 2.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight('#fffbeb', '#334155', 1.35);
    const dir = new THREE.DirectionalLight('#fff7ed', 2.0);
    dir.position.set(3, 5, 4);
    const rim = new THREE.DirectionalLight('#38bdf8', 0.65);
    rim.position.set(-3, 2, -4);
    scene.add(hemi, dir, rim);

    const grid = new THREE.GridHelper(6, 12, '#38bdf8', '#334155');
    gridRef.current = grid;
    scene.add(grid);

    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = true;
    orbit.target.set(0, 0.35, 0);

    const transformCtrl = new TransformControls(camera, renderer.domElement);
    transformCtrl.addEventListener('dragging-changed', (ev) => {
      orbit.enabled = !ev.value;
    });
    transformCtrlRef.current = transformCtrl;
    scene.add(transformCtrl.getHelper());

    const handleResize = () => {
      const w = Math.max(1, container.clientWidth || 800);
      const h = Math.max(1, container.clientHeight || 600);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    ro?.observe(container);

    let rafId = 0;
    let lastMs = performance.now();
    let elapsed = 0;

    const loop = (nowMs: number) => {
      rafId = window.requestAnimationFrame(loop);
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
      lastMs = nowMs;

      const s = stateRef.current;
      if (gridRef.current) gridRef.current.visible = s.showGrid;

      const current = assetRef.current;
      if (current) {
        if (s.turntable) {
          current.root.rotation.y += dt * 0.75;
        }
        if (s.animPlaying) {
          elapsed += dt * s.animSpeed;
          current.update?.(dt * s.animSpeed, elapsed);
        } else {
          current.update?.(0, s.animPhase * 4.0);
        }
      }

      orbit.update();
      renderer.render(scene, camera);
    };
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      transformCtrl.detach();
      transformCtrl.dispose();
      orbit.dispose();
      if (assetRef.current) {
        scene.remove(assetRef.current.root);
        disposeObject3DResources(assetRef.current.root);
        assetRef.current = null;
      }
      grid.geometry.dispose();
      if (Array.isArray(grid.material)) {
        grid.material.forEach((m) => m.dispose());
      } else {
        grid.material.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
    };
  }, []);

  // Asset switching with strict resource disposal
  useEffect(() => {
    const scene = sceneRef.current;
    const transformCtrl = transformCtrlRef.current;
    if (!scene || !transformCtrl) return;

    if (assetRef.current) {
      transformCtrl.detach();
      scene.remove(assetRef.current.root);
      disposeObject3DResources(assetRef.current.root);
      assetRef.current = null;
    }

    const entry =
      STUDIO_ASSET_CATALOG.find((item) => item.id === selectedId) ?? STUDIO_ASSET_CATALOG[0];
    const instance = entry.build();
    applyWireframe(instance.root, stateRef.current.wireframe);
    scene.add(instance.root);
    assetRef.current = instance;

    if (stateRef.current.transformAttached) {
      transformCtrl.attach(instance.root);
    }
  }, [selectedId]);

  // Sync wireframe & TransformControls mode
  useEffect(() => {
    if (assetRef.current) {
      applyWireframe(assetRef.current.root, wireframe);
    }
  }, [wireframe]);

  useEffect(() => {
    const tc = transformCtrlRef.current;
    if (!tc) return;
    tc.setMode(transformMode);
    if (transformAttached && assetRef.current) {
      tc.attach(assetRef.current.root);
    } else {
      tc.detach();
    }
  }, [transformMode, transformAttached]);

  // Q/W/E/R TransformControls shortcuts (guarded against editable inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableEventTarget(e.target)) return;
      const k = e.key.toLowerCase();
      if (k === 'q') {
        setTransformAttached((v) => !v);
      } else if (k === 'w') {
        setTransformAttached(true);
        setTransformMode('translate');
      } else if (k === 'e') {
        setTransformAttached(true);
        setTransformMode('rotate');
      } else if (k === 'r') {
        setTransformAttached(true);
        setTransformMode('scale');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleExportGlb = () => {
    const current = assetRef.current;
    if (!current) return;
    setExportStatus('Exporting...');
    const exporter = new GLTFExporter();
    exporter.parse(
      current.root,
      (result) => {
        const blob =
          result instanceof ArrayBuffer
            ? new Blob([result], { type: 'model/gltf-binary' })
            : new Blob([JSON.stringify(result)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${selectedId}.glb`;
        a.click();
        URL.revokeObjectURL(url);
        setExportStatus(`Exported ${selectedId}.glb`);
      },
      (err) => {
        setExportStatus(`Export failed: ${String(err)}`);
      },
      { binary: true },
    );
  };

  return (
    <div
      data-testid="threejs-editor-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Three.js Studio Editor"
      className="fixed inset-0 z-50 flex bg-slate-950/95 text-slate-100"
    >
      <div ref={mountRef} className="relative h-full flex-1 overflow-hidden" />

      <aside className="flex w-80 flex-col gap-3 overflow-y-auto border-l border-slate-700 bg-slate-900 p-4 text-sm">
        <div className="flex items-center justify-between border-b border-slate-700 pb-2">
          <h2 className="font-bold text-amber-300">Three.js Studio [F9]</h2>
          <button
            type="button"
            data-testid="editor-close-btn"
            onClick={onClose}
            className="rounded bg-slate-700 px-2.5 py-1 text-xs font-semibold hover:bg-slate-600"
          >
            Close
          </button>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-xs text-slate-400">
            Asset Catalog ({STUDIO_ASSET_CATALOG.length})
          </span>
          <select
            data-testid="editor-asset-select"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="rounded border border-slate-600 bg-slate-800 px-2 py-1.5 text-slate-100"
          >
            {STUDIO_ASSET_CATALOG.map((item) => (
              <option key={item.id} value={item.id}>
                [{item.category}] {item.label}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-4 gap-1">
          <button
            type="button"
            onClick={() => setTransformAttached((v) => !v)}
            className={`rounded px-2 py-1 text-xs font-semibold ${
              !transformAttached ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-200'
            }`}
          >
            Q Gizmo
          </button>
          {(['translate', 'rotate', 'scale'] as const).map((m, idx) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setTransformAttached(true);
                setTransformMode(m);
              }}
              className={`rounded px-2 py-1 text-xs font-semibold ${
                transformAttached && transformMode === m
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-slate-800 text-slate-200'
              }`}
            >
              {['W Move', 'E Rot', 'R Scl'][idx]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="flex items-center gap-1.5 text-xs">
            <input
              type="checkbox"
              checked={turntable}
              onChange={(e) => setTurntable(e.target.checked)}
            />
            Turntable
          </label>
          <label className="flex items-center gap-1.5 text-xs">
            <input
              type="checkbox"
              checked={wireframe}
              onChange={(e) => setWireframe(e.target.checked)}
            />
            Wireframe
          </label>
          <label className="flex items-center gap-1.5 text-xs">
            <input
              type="checkbox"
              checked={showGrid}
              onChange={(e) => setShowGrid(e.target.checked)}
            />
            Grid
          </label>
        </div>

        <div className="flex flex-col gap-2 rounded border border-slate-700 bg-slate-800/60 p-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300">Animation</span>
            <button
              type="button"
              onClick={() => setAnimPlaying((v) => !v)}
              className="rounded bg-slate-700 px-2 py-0.5 text-xs hover:bg-slate-600"
            >
              {animPlaying ? 'Pause' : 'Play'}
            </button>
          </div>
          <label className="flex flex-col gap-1 text-xs">
            <span>Speed ({animSpeed.toFixed(2)}×)</span>
            <input
              type="range"
              min={0}
              max={2.5}
              step={0.05}
              value={animSpeed}
              onChange={(e) => setAnimSpeed(Number(e.target.value))}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span>Phase Scrub ({animPhase.toFixed(2)})</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={animPhase}
              onChange={(e) => {
                setAnimPlaying(false);
                setAnimPhase(Number(e.target.value));
              }}
            />
          </label>
        </div>

        <button
          type="button"
          data-testid="editor-export-glb-btn"
          onClick={handleExportGlb}
          className="rounded bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500"
        >
          Export .GLB
        </button>
        {exportStatus && <p className="text-xs text-emerald-300">{exportStatus}</p>}
      </aside>
    </div>
  );
}
