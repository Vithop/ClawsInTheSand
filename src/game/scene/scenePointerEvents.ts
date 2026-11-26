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

  const updateMouseNDC = (e: MouseEvent): boolean => {
    const rect = dom.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    return true;
  };

  const handlePointerMove = (e: MouseEvent) => {
    if (ctx.getCameraMode?.() === 'firstPersonCat') {
      ctx.onHoverCellChange(null);
      dom.style.cursor = 'crosshair';
      return;
    }
    if (!updateMouseNDC(e)) return;
    const interactive = ctx.isInteractive();
    const hoveredCell = interactive ? getEmptyCellAtPointer() : null;
    ctx.onHoverCellChange(hoveredCell);

    const dogHits = raycaster.intersectObjects(ctx.dog.group.children, true);
    const pawHits = raycaster.intersectObjects(ctx.catPaws.group.children, true);
    const crabHits = raycaster.intersectObjects(ctx.env.crabGroup.children, true);
    const ballHits = raycaster.intersectObjects(ctx.env.props.beachBall.children, true);

    if (
      (hoveredCell !== null && interactive) ||
      dogHits.length > 0 ||
      pawHits.length > 0 ||
      crabHits.length > 0 ||
      ballHits.length > 0
    ) {
      dom.style.cursor = 'pointer';
    } else {
      dom.style.cursor = 'default';
    }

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

  const handlePointerLeave = () => {
    ctx.onHoverCellChange(null);
    ctx.catPaws.setMouseTrackPoint(null, false);
    ctx.dog.setCursorLookTarget(null);
  };

  const handlePointerDown = (e: MouseEvent) => {
    if (ctx.getCameraMode?.() === 'firstPersonCat') return;
    if (!updateMouseNDC(e)) return;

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

  return () => {
    dom.removeEventListener('pointermove', handlePointerMove);
    dom.removeEventListener('pointerleave', handlePointerLeave);
    dom.removeEventListener('mousedown', handlePointerDown);
  };
}
