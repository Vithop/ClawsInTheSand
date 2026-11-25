import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import {
  ANIMAL_CATALOG,
  type AnimalId,
  type AssetCategory,
  createEditorAnimal,
  type LoadedAnimalInstance,
} from '../game/three/animalFactory';
import { type AnimationPreset } from '../threeJSAssets/shared/rigTypes';
import { disposeObject3DResources } from '../threeJSAssets/shared/resourceDisposer';
import {
  ArrowLeft,
  Box,
  Camera,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  Grid,
  Move,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Scaling,
  MousePointer,
  Sparkles,
} from 'lucide-react';

interface AnimalEditorProps {
  initialAnimal?: AnimalId;
  onExit: () => void;
  onRegisterCapture?: (captureFn: (() => string | null) | null) => void;
}

interface SceneTreeNode {
  uuid: string;
  name: string;
  type: string;
  visible: boolean;
  depth: number;
  hasChildren: boolean;
  obj: THREE.Object3D;
}

type GizmoMode = 'none' | 'translate' | 'rotate' | 'scale';
type StudioTheme = 'dark' | 'sky' | 'ocean';
type CategoryFilter = 'all' | AssetCategory;

const STUDIO_BG: Record<StudioTheme, number> = {
  dark: 0x181c24,
  sky: 0x7dd3fc,
  ocean: 0x0c4a6e,
};

const RIG_PRESETS: AnimationPreset[] = ['idle', 'scratch', 'wave', 'eat'];

function flattenSceneTree(
  root: THREE.Object3D,
  depth = 0,
  out: SceneTreeNode[] = []
): SceneTreeNode[] {
  out.push({
    uuid: root.uuid,
    name: root.name || root.type,
    type: root.type,
    visible: root.visible,
    depth,
    hasChildren: root.children.length > 0,
    obj: root,
  });
  for (const child of root.children) {
    flattenSceneTree(child, depth + 1, out);
  }
  return out;
}

function getMeshMaterial(
  obj: THREE.Object3D | null
): THREE.MeshStandardMaterial | THREE.MeshBasicMaterial | null {
  if (!obj || !(obj instanceof THREE.Mesh)) return null;
  const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
  if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshBasicMaterial) {
    return mat;
  }
  return null;
}

export const AnimalEditor: React.FC<AnimalEditorProps> = ({
  initialAnimal = 'dog',
  onExit,
  onRegisterCapture,
}) => {
  const [animalId, setAnimalId] = useState<AnimalId>(initialAnimal);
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

  const [treeNodes, setTreeNodes] = useState<SceneTreeNode[]>([]);
  const [selectedUuid, setSelectedUuid] = useState<string | null>(null);
  const [inspectorTick, setInspectorTick] = useState(0);
  const [copiedCode, setCopiedCode] = useState(false);
  const [resetNonce, setResetNonce] = useState(0);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const orbitRef = useRef<OrbitControls | null>(null);
  const transformRef = useRef<TransformControls | null>(null);
  const animalInstanceRef = useRef<LoadedAnimalInstance | null>(null);
  const boxHelperRef = useRef<THREE.BoxHelper | null>(null);
  const gridHelperRef = useRef<THREE.GridHelper | null>(null);
  const axesHelperRef = useRef<THREE.AxesHelper | null>(null);

  const isAnimatingRef = useRef(isAnimating);
  useEffect(() => {
    isAnimatingRef.current = isAnimating;
  }, [isAnimating]);

  const animSpeedRef = useRef(animSpeed);
  useEffect(() => {
    animSpeedRef.current = animSpeed;
    animalInstanceRef.current?.rig?.setAnimationSpeed(animSpeed);
  }, [animSpeed]);

  const scrubPhaseRef = useRef(scrubPhase);
  useEffect(() => {
    scrubPhaseRef.current = scrubPhase;
    const rig = animalInstanceRef.current?.rig;
    if (rig) {
      rig.setScrubPhase(scrubPhase);
    }
  }, [scrubPhase]);

  const turntableRef = useRef(turntable);
  useEffect(() => {
    turntableRef.current = turntable;
  }, [turntable]);

  const showBBoxRef = useRef(showBBox);
  useEffect(() => {
    showBBoxRef.current = showBBox;
    if (boxHelperRef.current) {
      boxHelperRef.current.visible = showBBox && Boolean(selectedUuid);
    }
  }, [showBBox, selectedUuid]);

  const activeMeta = useMemo(
    () => ANIMAL_CATALOG.find((a) => a.id === animalId) ?? ANIMAL_CATALOG[0],
    [animalId]
  );

  const filteredCatalog = useMemo(
    () =>
      categoryFilter === 'all'
        ? ANIMAL_CATALOG
        : ANIMAL_CATALOG.filter((item) => item.category === categoryFilter),
    [categoryFilter]
  );

  // Sync URL query param ?animal= for easy sharing/focusing
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('editor', '1');
      url.searchParams.set('animal', animalId);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
  }, [animalId]);

  const selectedObj = useMemo(() => {
    if (!selectedUuid || !animalInstanceRef.current) return null;
    return animalInstanceRef.current.root.getObjectByProperty('uuid', selectedUuid) ?? null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedUuid, treeNodes, inspectorTick]);

  // Initialize Three.js Studio Scene once
  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(STUDIO_BG.dark);
    sceneRef.current = scene;

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 300);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.02, 100);
    camera.position.set(1.35, 0.95, 1.85);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // 3-point studio lighting
    const hemiLight = new THREE.HemisphereLight(0xf0f9ff, 0x334155, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.85);
    keyLight.position.set(3, 5, 4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.75);
    rimLight.position.set(-3, 2.5, -3);
    scene.add(rimLight);

    const floorGeo = new THREE.CircleGeometry(4, 48);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.25 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    floor.position.y = -0.001;
    scene.add(floor);

    const grid = new THREE.GridHelper(8, 32, 0x475569, 0x334155);
    scene.add(grid);
    gridHelperRef.current = grid;

    const axes = new THREE.AxesHelper(0.8);
    scene.add(axes);
    axesHelperRef.current = axes;

    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.08;
    orbit.minDistance = 0.2;
    orbit.maxDistance = 16;
    orbitRef.current = orbit;

    const transform = new TransformControls(camera, renderer.domElement);
    transform.setSize(0.75);
    const helper = transform.getHelper();
    scene.add(helper);
    transformRef.current = transform;

    transform.addEventListener('dragging-changed', (event) => {
      orbit.enabled = !event.value;
    });

    transform.addEventListener('objectChange', () => {
      if (boxHelperRef.current) boxHelperRef.current.update();
      setInspectorTick((t) => t + 1);
    });

    const boxHelper = new THREE.BoxHelper(new THREE.Object3D(), 0xfbbf24);
    boxHelper.visible = false;
    scene.add(boxHelper);
    boxHelperRef.current = boxHelper;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moved > 4) return;
      if (transform.dragging) return;
      const instance = animalInstanceRef.current;
      if (!instance) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(instance.root.children, true);
      const visibleHit = hits.find((h) => h.object.visible);
      if (visibleHit) {
        setSelectedUuid(visibleHit.object.uuid);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 300);
      const h = Math.max(container.clientHeight, 300);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(container);

    let animId = 0;
    let lastTime = performance.now();
    let totalTime = 0;

    const tick = (now: number) => {
      const rawDt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const instance = animalInstanceRef.current;

      if (instance) {
        if (scrubPhaseRef.current !== null) {
          if (instance.rig) {
            instance.update(0, scrubPhaseRef.current * 4);
          } else {
            instance.update(0, scrubPhaseRef.current * 4);
          }
        } else if (isAnimatingRef.current) {
          const scaledDt = rawDt * animSpeedRef.current;
          totalTime += scaledDt;
          instance.update(scaledDt, totalTime);
        }
        if (turntableRef.current) {
          instance.root.rotation.y += rawDt * 0.65;
        }
      }

      if (boxHelperRef.current && boxHelperRef.current.visible) {
        boxHelperRef.current.update();
      }
      orbit.update();
      renderer.render(scene, camera);
      animId = requestAnimationFrame(tick);
    };
    animId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(animId);
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      transform.dispose();
      orbit.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    if (!onRegisterCapture) return;
    onRegisterCapture(() => {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      if (!renderer || !scene || !camera) return null;
      try {
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL('image/png');
      } catch {
        return null;
      }
    });
    return () => onRegisterCapture(null);
  }, [onRegisterCapture]);

  // Load / swap active asset whenever animalId or resetNonce changes
  useEffect(() => {
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const orbit = orbitRef.current;
    const transform = transformRef.current;
    if (!scene || !camera || !orbit || !transform) return;

    if (animalInstanceRef.current) {
      transform.detach();
      scene.remove(animalInstanceRef.current.root);
      disposeObject3DResources(animalInstanceRef.current.root);
      animalInstanceRef.current = null;
    }

    const instance = createEditorAnimal(animalId);
    instance.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    scene.add(instance.root);
    animalInstanceRef.current = instance;

    // Reset animation state for newly loaded asset
    setScrubPhase(null);
    setActivePreset('idle');
    instance.rig?.setAnimationSpeed(animSpeedRef.current);

    const meta = ANIMAL_CATALOG.find((a) => a.id === animalId) ?? ANIMAL_CATALOG[0];
    camera.position.set(...meta.defaultCameraPos);
    orbit.target.set(...meta.defaultTarget);
    orbit.update();

    const nodes = flattenSceneTree(instance.root);
    setTreeNodes(nodes);
    const firstChild = instance.root.children[0] ?? instance.root;
    setSelectedUuid(firstChild.uuid);
    setInspectorTick((t) => t + 1);
  }, [animalId, resetNonce]);

  // Attach TransformControls + BoxHelper to selected object
  useEffect(() => {
    const transform = transformRef.current;
    const boxHelper = boxHelperRef.current;
    const instance = animalInstanceRef.current;
    if (!transform || !boxHelper || !instance) return;

    const obj = selectedUuid ? instance.root.getObjectByProperty('uuid', selectedUuid) : null;
    if (obj && gizmoMode !== 'none') {
      transform.attach(obj);
      transform.setMode(gizmoMode);
      transform.getHelper().visible = true;
    } else {
      transform.detach();
      transform.getHelper().visible = false;
    }

    if (obj && showBBoxRef.current) {
      boxHelper.setFromObject(obj);
      boxHelper.visible = true;
    } else {
      boxHelper.visible = false;
    }
  }, [selectedUuid, gizmoMode, treeNodes]);

  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.background = new THREE.Color(STUDIO_BG[studioTheme]);
    }
  }, [studioTheme]);

  useEffect(() => {
    if (gridHelperRef.current) gridHelperRef.current.visible = showGrid;
  }, [showGrid]);

  useEffect(() => {
    if (axesHelperRef.current) axesHelperRef.current.visible = showAxes;
  }, [showAxes]);

  useEffect(() => {
    const instance = animalInstanceRef.current;
    if (!instance) return;
    instance.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if ('wireframe' in m) {
            (m as THREE.MeshStandardMaterial).wireframe = wireframeAll;
            m.needsUpdate = true;
          }
        }
      }
    });
    setInspectorTick((t) => t + 1);
  }, [wireframeAll]);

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

  const setCameraView = useCallback(
    (preset: 'hero' | 'front' | 'side' | 'top') => {
      const camera = cameraRef.current;
      const orbit = orbitRef.current;
      if (!camera || !orbit) return;
      const [tx, ty, tz] = activeMeta.defaultTarget;
      const [hx, hy, hz] = activeMeta.defaultCameraPos;
      const dist = Math.hypot(hx - tx, hy - ty, hz - tz);
      orbit.target.set(tx, ty, tz);
      if (preset === 'hero') camera.position.set(hx, hy, hz);
      else if (preset === 'front') camera.position.set(tx, ty + dist * 0.15, tz + dist);
      else if (preset === 'side') camera.position.set(tx + dist, ty + dist * 0.15, tz);
      else if (preset === 'top') camera.position.set(tx, ty + dist * 1.15, tz + 0.01);
      orbit.update();
    },
    [activeMeta]
  );

  const toggleNodeVisibility = (node: SceneTreeNode) => {
    node.obj.visible = !node.obj.visible;
    setTreeNodes((prev) =>
      prev.map((n) => (n.uuid === node.uuid ? { ...n, visible: node.obj.visible } : n))
    );
    setInspectorTick((t) => t + 1);
  };

  const handleTriggerPreset = (preset: AnimationPreset) => {
    setScrubPhase(null);
    setIsAnimating(true);
    setActivePreset(preset);
    animalInstanceRef.current?.rig?.triggerPreset(preset);
  };

  const handleTriggerPet = () => {
    setScrubPhase(null);
    setIsAnimating(true);
    animalInstanceRef.current?.rig?.triggerPet?.();
  };

  const updateTransformField = (
    kind: 'position' | 'rotation' | 'scale',
    axis: 0 | 1 | 2,
    rawVal: number
  ) => {
    if (!selectedObj || Number.isNaN(rawVal)) return;
    if (kind === 'position') {
      selectedObj.position.setComponent(axis, rawVal);
    } else if (kind === 'scale') {
      selectedObj.scale.setComponent(axis, Math.max(0.01, rawVal));
    } else {
      const rad = THREE.MathUtils.degToRad(rawVal);
      if (axis === 0) selectedObj.rotation.x = rad;
      if (axis === 1) selectedObj.rotation.y = rad;
      if (axis === 2) selectedObj.rotation.z = rad;
    }
    if (boxHelperRef.current && boxHelperRef.current.visible) {
      boxHelperRef.current.update();
    }
    setInspectorTick((t) => t + 1);
  };

  const selectedMaterial = getMeshMaterial(selectedObj);
  const rigJoints = animalInstanceRef.current?.rig?.getRigJoints() ?? [];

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

  const handleExportGLB = () => {
    const instance = animalInstanceRef.current;
    if (!instance) return;
    const exporter = new GLTFExporter();
    exporter.parse(
      instance.root,
      (result) => {
        const blob =
          result instanceof ArrayBuffer
            ? new Blob([result], { type: 'model/gltf-binary' })
            : new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
        const ext = result instanceof ArrayBuffer ? 'glb' : 'gltf';
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `claws-${animalId}.${ext}`;
        a.click();
        URL.revokeObjectURL(url);
      },
      (err) => console.error('GLTF export failed:', err),
      { binary: true }
    );
  };

  const handleExportThreeJson = () => {
    const instance = animalInstanceRef.current;
    if (!instance) return;
    const json = instance.root.toJSON();
    const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `claws-${animalId}-threejs-scene.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const meshStats = useMemo(() => {
    let meshes = 0;
    let triangles = 0;
    const target = selectedObj ?? animalInstanceRef.current?.root;
    target?.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        meshes++;
        const geo = o.geometry;
        triangles += geo.index ? geo.index.count / 3 : (geo.attributes.position?.count ?? 0) / 3;
      }
    });
    return { meshes, triangles: Math.round(triangles) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedObj, treeNodes, inspectorTick]);

  return (
    <div
      data-testid="animal-editor-root"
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
              Three.js Asset & Animation Studio
            </span>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1 ml-2 bg-slate-950 p-0.5 rounded-lg border border-slate-800">
              {(
                [
                  { id: 'all', label: `All (${ANIMAL_CATALOG.length})` },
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

          {/* Export Actions */}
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
              onClick={handleExportThreeJson}
              title="Export Three.js Editor JSON (compatible with threejs.org/editor)"
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Three.js JSON</span>
            </button>
            <button
              type="button"
              onClick={handleExportGLB}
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
              onClick={() => setAnimalId(item.id)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                animalId === item.id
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
        {/* Left Panel: Scene Hierarchy Outliner */}
        <aside className="w-64 bg-slate-900/95 border-r border-slate-800 flex flex-col min-h-0">
          <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Scene Outliner
            </span>
            <span className="text-[11px] text-slate-500">{treeNodes.length} nodes</span>
          </div>
          <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5 text-xs">
            {treeNodes.map((node) => {
              const isSelected = node.uuid === selectedUuid;
              return (
                <div
                  key={node.uuid}
                  onClick={() => setSelectedUuid(node.uuid)}
                  style={{ paddingLeft: `${8 + node.depth * 12}px` }}
                  className={`flex items-center justify-between pr-1.5 py-1 rounded cursor-pointer transition ${
                    isSelected
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                      : 'text-slate-300 hover:bg-slate-800/80'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0 truncate">
                    {node.hasChildren ? (
                      <ChevronDown className="w-3 h-3 shrink-0 text-slate-500" />
                    ) : (
                      <ChevronRight className="w-3 h-3 shrink-0 opacity-30" />
                    )}
                    <span className="truncate font-medium">{node.name}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-[10px] text-slate-500">
                      {node.type === 'Mesh' ? 'M' : 'G'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleNodeVisibility(node);
                      }}
                      className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
                      title={node.visible ? 'Hide' : 'Show'}
                    >
                      {node.visible ? (
                        <Eye className="w-3 h-3" />
                      ) : (
                        <EyeOff className="w-3 h-3 text-rose-400" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="p-2.5 border-t border-slate-800 bg-slate-950/60 text-[11px] text-slate-400 space-y-1">
            <div className="font-bold text-slate-200">
              {activeMeta.emoji} {activeMeta.label}
            </div>
            <div className="text-[10px] text-sky-300 font-mono truncate">
              {activeMeta.sourceFile}
            </div>
            <p className="text-[11px] leading-snug text-slate-400">{activeMeta.description}</p>
          </div>
        </aside>

        {/* Center: 3D Three.js Viewport + Floating Toolbars */}
        <main className="relative flex-1 min-w-0 bg-slate-950">
          <div ref={viewportRef} className="w-full h-full" />

          {/* Top Floating Viewport Controls */}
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
                    onClick={() => setGizmoMode(id)}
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
                  onClick={() => {
                    setScrubPhase(null);
                    setIsAnimating((v) => !v);
                  }}
                  className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold cursor-pointer ${
                    isAnimating && scrubPhase === null
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-slate-300'
                  }`}
                >
                  {isAnimating && scrubPhase === null ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                  <span>{isAnimating && scrubPhase === null ? 'Live' : 'Paused'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTurntable((v) => !v)}
                  className={`px-2 py-1 rounded text-xs font-semibold cursor-pointer ${
                    turntable ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Turntable
                </button>
                <button
                  type="button"
                  onClick={() => setShowGrid((v) => !v)}
                  title="Toggle Grid"
                  className={`p-1.5 rounded cursor-pointer ${showGrid ? 'text-amber-300' : 'text-slate-500'}`}
                >
                  <Grid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowAxes((v) => !v)}
                  title="Toggle Axes"
                  className={`px-1.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                    showAxes ? 'text-amber-300' : 'text-slate-500'
                  }`}
                >
                  XYZ
                </button>
                <button
                  type="button"
                  onClick={() => setShowBBox((v) => !v)}
                  title="Toggle Selection Box"
                  className={`p-1.5 rounded cursor-pointer ${showBBox ? 'text-amber-300' : 'text-slate-500'}`}
                >
                  <Box className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setWireframeAll((v) => !v)}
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
                    onClick={() => setCameraView(view)}
                    className="px-2 py-1 rounded text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white capitalize cursor-pointer"
                  >
                    {view}
                  </button>
                ))}
              </div>
              <div className="flex items-center bg-slate-900/90 border border-slate-700 rounded-lg p-0.5 shadow-lg backdrop-blur">
                {(['dark', 'sky', 'ocean'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setStudioTheme(t)}
                    className={`px-2 py-1 rounded text-xs font-semibold capitalize cursor-pointer ${
                      studioTheme === t
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom Viewport Stats */}
          <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700/70 text-[11px] text-slate-300 backdrop-blur pointer-events-none">
            Orbit: Left Drag · Pan: Right Drag · Zoom: Scroll · Select Part: Click Mesh ·{' '}
            <span className="text-amber-300 font-semibold">
              {meshStats.meshes} meshes · {meshStats.triangles} tris
            </span>
          </div>
        </main>

        {/* Right Panel: Animation Studio + Object & Material Properties Inspector */}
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
                  onClick={() => setScrubPhase(null)}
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
                      onClick={() => handleTriggerPreset(preset)}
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
                    onClick={handleTriggerPet}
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
                onChange={(e) => setAnimSpeed(parseFloat(e.target.value))}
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
                  setScrubPhase(parseFloat(e.target.value));
                  setInspectorTick((t) => t + 1);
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
                      onClick={() => setSelectedUuid(j.group.uuid)}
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
                onClick={handleCopySnippet}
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
                    values: [
                      selectedObj.position.x,
                      selectedObj.position.y,
                      selectedObj.position.z,
                    ],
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
                            updateTransformField(
                              key,
                              axisIdx as 0 | 1 | 2,
                              parseFloat(e.target.value)
                            )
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
                          setInspectorTick((t) => t + 1);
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
                            setInspectorTick((t) => t + 1);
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
                            setInspectorTick((t) => t + 1);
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
                          setInspectorTick((t) => t + 1);
                        }}
                        className="accent-amber-400"
                      />
                      <span>Wireframe</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                      <input
                        type="checkbox"
                        checked={Boolean(
                          (selectedMaterial as THREE.MeshStandardMaterial).flatShading
                        )}
                        onChange={(e) => {
                          (selectedMaterial as THREE.MeshStandardMaterial).flatShading =
                            e.target.checked;
                          selectedMaterial.needsUpdate = true;
                          setInspectorTick((t) => t + 1);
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
      </div>
    </div>
  );
};
