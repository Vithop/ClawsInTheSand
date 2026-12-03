import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { disposeObject3DResources } from '../../src/threeJSAssets/shared/resourceDisposer';
import { type AnimationPreset } from '../../src/threeJSAssets/shared/rigTypes';
import {
  ASSET_CATALOG,
  createEditorAsset,
  type AssetId,
  type AssetMetadata,
  type LoadedAssetInstance,
} from './assetCatalog';
import {
  computeMeshStats,
  exportAssetAsGLB,
  exportAssetAsThreeJson,
  flattenSceneTree,
  STUDIO_BG,
  type CameraViewPreset,
  type GizmoMode,
  type SceneTreeNode,
  type StudioTheme,
} from './editorTypes';

interface UseStudioViewportOptions {
  assetId: AssetId;
  activeMeta: AssetMetadata;
  resetNonce: number;
  gizmoMode: GizmoMode;
  isAnimating: boolean;
  animSpeed: number;
  scrubPhase: number | null;
  turntable: boolean;
  showGrid: boolean;
  showAxes: boolean;
  showBBox: boolean;
  wireframeAll: boolean;
  studioTheme: StudioTheme;
  onRegisterCapture?: (captureFn: (() => string | null) | null) => void;
  onAssetLoadedReset: () => void;
}

export function useStudioViewport({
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
  onAssetLoadedReset,
}: UseStudioViewportOptions) {
  const [treeNodes, setTreeNodes] = useState<SceneTreeNode[]>([]);
  const [selectedUuid, setSelectedUuid] = useState<string | null>(null);
  const [inspectorTick, setInspectorTick] = useState(0);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const orbitRef = useRef<OrbitControls | null>(null);
  const transformRef = useRef<TransformControls | null>(null);
  const assetInstanceRef = useRef<LoadedAssetInstance | null>(null);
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
    assetInstanceRef.current?.rig?.setAnimationSpeed(animSpeed);
  }, [animSpeed]);

  const scrubPhaseRef = useRef(scrubPhase);
  useEffect(() => {
    scrubPhaseRef.current = scrubPhase;
    assetInstanceRef.current?.rig?.setScrubPhase(scrubPhase);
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

  const bumpInspector = useCallback(() => {
    setInspectorTick((t) => t + 1);
  }, []);

  const selectedObj = useMemo(() => {
    if (!selectedUuid || !assetInstanceRef.current) return null;
    return assetInstanceRef.current.root.getObjectByProperty('uuid', selectedUuid) ?? null;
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
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // 3-point studio lighting
    scene.add(new THREE.HemisphereLight(0xf0f9ff, 0x334155, 1.15));
    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.85);
    keyLight.position.set(3, 5, 4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.75);
    rimLight.position.set(-3, 2.5, -3);
    scene.add(rimLight);

    const floorGeo = new THREE.CircleGeometry(4, 48);
    floorGeo.rotateX(-Math.PI / 2);
    const floor = new THREE.Mesh(floorGeo, new THREE.ShadowMaterial({ opacity: 0.25 }));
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
    scene.add(transform.getHelper());
    transformRef.current = transform;

    transform.addEventListener('dragging-changed', (event) => {
      orbit.enabled = !event.value;
    });

    transform.addEventListener('objectChange', () => {
      boxHelperRef.current?.update();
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
      if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 4) return;
      if (transform.dragging) return;
      const instance = assetInstanceRef.current;
      if (!instance) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const visibleHit = raycaster
        .intersectObjects(instance.root.children, true)
        .find((h) => h.object.visible);
      if (visibleHit) {
        setSelectedUuid(visibleHit.object.uuid);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const resizeObs = new ResizeObserver(() => {
      const w = Math.max(container.clientWidth, 300);
      const h = Math.max(container.clientHeight, 300);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObs.observe(container);

    let animId = 0;
    let lastTime = performance.now();
    let totalTime = 0;

    const tick = (now: number) => {
      const rawDt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const instance = assetInstanceRef.current;

      if (instance) {
        if (scrubPhaseRef.current !== null) {
          instance.update(0, scrubPhaseRef.current * 4);
        } else if (isAnimatingRef.current) {
          const scaledDt = rawDt * animSpeedRef.current;
          totalTime += scaledDt;
          instance.update(scaledDt, totalTime);
        }
        if (turntableRef.current) {
          instance.root.rotation.y += rawDt * 0.65;
        }
      }

      if (boxHelperRef.current?.visible) {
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

  // Load / swap active asset whenever assetId or resetNonce changes
  useEffect(() => {
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const orbit = orbitRef.current;
    const transform = transformRef.current;
    if (!scene || !camera || !orbit || !transform) return;

    if (assetInstanceRef.current) {
      transform.detach();
      scene.remove(assetInstanceRef.current.root);
      disposeObject3DResources(assetInstanceRef.current.root);
      assetInstanceRef.current = null;
    }

    const instance = createEditorAsset(assetId);
    instance.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    scene.add(instance.root);
    assetInstanceRef.current = instance;

    onAssetLoadedReset();
    instance.rig?.setAnimationSpeed(animSpeedRef.current);

    const meta = ASSET_CATALOG.find((a) => a.id === assetId) ?? ASSET_CATALOG[0];
    camera.position.set(...meta.defaultCameraPos);
    orbit.target.set(...meta.defaultTarget);
    orbit.update();

    const nodes = flattenSceneTree(instance.root);
    setTreeNodes(nodes);
    const firstChild = instance.root.children[0] ?? instance.root;
    setSelectedUuid(firstChild.uuid);
    setInspectorTick((t) => t + 1);
  }, [assetId, resetNonce, onAssetLoadedReset]);

  // Attach TransformControls + BoxHelper to selected object
  useEffect(() => {
    const transform = transformRef.current;
    const boxHelper = boxHelperRef.current;
    const instance = assetInstanceRef.current;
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
    const instance = assetInstanceRef.current;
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

  const setCameraView = useCallback(
    (preset: CameraViewPreset) => {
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

  const toggleNodeVisibility = useCallback((node: SceneTreeNode) => {
    node.obj.visible = !node.obj.visible;
    setTreeNodes((prev) =>
      prev.map((n) => (n.uuid === node.uuid ? { ...n, visible: node.obj.visible } : n))
    );
    setInspectorTick((t) => t + 1);
  }, []);

  const triggerRigPreset = useCallback((preset: AnimationPreset) => {
    assetInstanceRef.current?.rig?.triggerPreset(preset);
  }, []);

  const triggerRigPet = useCallback(() => {
    assetInstanceRef.current?.rig?.triggerPet?.();
  }, []);

  const updateTransformField = useCallback(
    (kind: 'position' | 'rotation' | 'scale', axis: 0 | 1 | 2, rawVal: number) => {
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
      if (boxHelperRef.current?.visible) {
        boxHelperRef.current.update();
      }
      setInspectorTick((t) => t + 1);
    },
    [selectedObj]
  );

  const exportGLB = useCallback(() => {
    if (assetInstanceRef.current) exportAssetAsGLB(assetInstanceRef.current.root, assetId);
  }, [assetId]);

  const exportThreeJson = useCallback(() => {
    if (assetInstanceRef.current) exportAssetAsThreeJson(assetInstanceRef.current.root, assetId);
  }, [assetId]);

  const rigJoints = assetInstanceRef.current?.rig?.getRigJoints() ?? [];
  const meshStats = useMemo(
    () => computeMeshStats(selectedObj ?? assetInstanceRef.current?.root),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedObj, treeNodes, inspectorTick]
  );

  return {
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
  };
}
