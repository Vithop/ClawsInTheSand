import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { type SouvenirType } from '../souvenirs';
import { type DynamicSandBoardTexture } from '../../threeJSAssets/textures/beachTextures';
import { type BeachEnvironmentController } from '../../threeJSAssets/environment/beachEnvironment';
import { type TaboonPlayerController } from '../../threeJSAssets/characters/taboon/taboonPlayerController';
import { type DogCharacter } from '../../threeJSAssets/characters/dog/dogCharacter';
import { type CameraMode } from './sceneBootstrap';

export interface ScenePointerContext {
  dom: HTMLElement;
  camera: THREE.PerspectiveCamera;
  raycaster: THREE.Raycaster;
  mouse: THREE.Vector2;
  boardPlane: THREE.Mesh;
  cellBoxes: THREE.Mesh[];
  boardTexture: DynamicSandBoardTexture;
  catPaws: TaboonPlayerController;
  dog: DogCharacter;
  env: BeachEnvironmentController;
  souvenirGroup: THREE.Group;
  isInteractive: () => boolean;
  getCameraMode?: () => CameraMode;
  isEmptyCell: (cell: number) => boolean;
  getActiveSouvenir: () => SouvenirType | null;
  onHoverCellChange: (cell: number | null) => void;
  onCellSelect: (cell: number) => void;
  onSouvenirSelect: (type: SouvenirType) => void;
  onCharacterPet: (who: 'cat' | 'dog') => void;
  emitPropParticles: (pos: THREE.Vector3) => void;
}

/**
 * Composes pointer raycasting for board cells, souvenirs, Buster, Taboon the spotted tabby, and the beach crab.
 */
export function bindBeachScenePointerEvents(ctx: ScenePointerContext): () => void {
  const { dom, raycaster, mouse, camera } = ctx;
  const sandPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const sandHitPoint = new THREE.Vector3();

  let cachedRect: DOMRect | null = null;
  let lastCursor = '';
  let lastHoverCell: number | null = null;
  let moveRafId: number | null = null;
  let pendingClientX = 0;
  let pendingClientY = 0;

  const setCursor = (cursor: string) => {
    if (lastCursor === cursor) return;
    lastCursor = cursor;
    dom.style.cursor = cursor;
  };

  const setHoverCell = (cell: number | null) => {
    if (lastHoverCell === cell) return;
    lastHoverCell = cell;
    ctx.onHoverCellChange(cell);
  };

  const invalidateRect = () => {
    cachedRect = null;
  };

  let ro: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(invalidateRect);
    ro.observe(dom);
  }

  const getEmptyCellAtPointer = (): number | null => {
    const boardHits = raycaster.intersectObject(ctx.boardPlane);
    if (boardHits.length > 0 && boardHits[0].uv) {
      const uvCell = ctx.boardTexture.getCellFromUV(boardHits[0].uv.x, boardHits[0].uv.y);
      if (uvCell === null) return null;
      return ctx.isEmptyCell(uvCell) ? uvCell : null;
    }
    const boxHits = raycaster.intersectObjects(ctx.cellBoxes);
    if (boxHits.length > 0) {
      const idx = boxHits[0].object.userData.cellIndex as number;
      return ctx.isEmptyCell(idx) ? idx : null;
    }
    return null;
  };

  const updateMouseNDCFromCoords = (clientX: number, clientY: number): boolean => {
    const rect = cachedRect ?? dom.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    cachedRect = rect;
    mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    return true;
  };

  const processBoardPointerMove = (clientX: number, clientY: number) => {
    if (ctx.getCameraMode?.() === 'firstPersonCat') {
      setHoverCell(null);
      setCursor('crosshair');
      return;
    }
    if (!updateMouseNDCFromCoords(clientX, clientY)) return;
    const interactive = ctx.isInteractive();
    const hoveredCell = interactive ? getEmptyCellAtPointer() : null;
    setHoverCell(hoveredCell);

    // Short-circuit recursive character/prop raycasts as soon as any interactive target hits
    const hasClickableTarget =
      (hoveredCell !== null && interactive) ||
      raycaster.intersectObjects(ctx.dog.group.children, true).length > 0 ||
      raycaster.intersectObjects(ctx.catPaws.group.children, true).length > 0 ||
      raycaster.intersectObjects(ctx.env.crabGroup.children, true).length > 0 ||
      raycaster.intersectObjects(ctx.env.props.beachBall.children, true).length > 0;

    setCursor(hasClickableTarget ? 'pointer' : 'default');

    if (interactive) {
      const hit = raycaster.ray.intersectPlane(sandPlane, sandHitPoint);
      if (hit) {
        ctx.catPaws.setMouseTrackPoint(sandHitPoint, hoveredCell !== null);
        ctx.dog.setCursorLookTarget(sandHitPoint);
        return;
      }
    }

    ctx.catPaws.setMouseTrackPoint(null, false);
    ctx.dog.setCursorLookTarget(null);
  };

  const handlePointerMove = (e: MouseEvent) => {
    if (ctx.getCameraMode?.() === 'firstPersonCat') {
      setHoverCell(null);
      setCursor('crosshair');
      return;
    }
    pendingClientX = e.clientX;
    pendingClientY = e.clientY;
    if (moveRafId !== null) return;
    moveRafId = window.requestAnimationFrame(() => {
      moveRafId = null;
      processBoardPointerMove(pendingClientX, pendingClientY);
    });
  };

  const handlePointerLeave = () => {
    if (moveRafId !== null) {
      window.cancelAnimationFrame(moveRafId);
      moveRafId = null;
    }
    setHoverCell(null);
    ctx.catPaws.setMouseTrackPoint(null, false);
    ctx.dog.setCursorLookTarget(null);
  };

  const handlePointerDown = (e: MouseEvent) => {
    if (ctx.getCameraMode?.() === 'firstPersonCat') return;
    cachedRect = null;
    if (!updateMouseNDCFromCoords(e.clientX, e.clientY)) return;

    const activeSouvenir = ctx.getActiveSouvenir();
    if (activeSouvenir) {
      const souvenirHits = raycaster.intersectObjects(ctx.souvenirGroup.children, true);
      if (souvenirHits.length > 0) {
        ctx.onSouvenirSelect(activeSouvenir);
        return;
      }
    }

    // Prioritize empty 3x3 board cells over foreground paws or Buster's sand paws
    if (ctx.isInteractive()) {
      const cell = getEmptyCellAtPointer();
      if (cell !== null) {
        ctx.onCellSelect(cell);
        return;
      }
    }

    if (raycaster.intersectObjects(ctx.dog.group.children, true).length > 0) {
      ctx.onCharacterPet('dog');
      return;
    }

    if (raycaster.intersectObjects(ctx.catPaws.group.children, true).length > 0) {
      ctx.onCharacterPet('cat');
      return;
    }

    if (raycaster.intersectObjects(ctx.env.crabGroup.children, true).length > 0) {
      ctx.env.triggerCrabReaction();
      soundManager.playCrabSnap();
      ctx.emitPropParticles(ctx.env.crabGroup.position.clone());
      return;
    }

    if (raycaster.intersectObjects(ctx.env.props.beachBall.children, true).length > 0) {
      ctx.env.triggerBallBounce();
      soundManager.playBallBounce();
      ctx.emitPropParticles(ctx.env.props.beachBall.position.clone());
    }
  };

  dom.addEventListener('pointermove', handlePointerMove);
  dom.addEventListener('pointerleave', handlePointerLeave);
  dom.addEventListener('mousedown', handlePointerDown);
  window.addEventListener('resize', invalidateRect);

  return () => {
    if (moveRafId !== null) {
      window.cancelAnimationFrame(moveRafId);
      moveRafId = null;
    }
    ro?.disconnect();
    window.removeEventListener('resize', invalidateRect);
    dom.removeEventListener('pointermove', handlePointerMove);
    dom.removeEventListener('pointerleave', handlePointerLeave);
    dom.removeEventListener('mousedown', handlePointerDown);
  };
}
