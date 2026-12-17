import * as THREE from 'three';
import type { DynamicSandBoardTexture } from '../../threeJSAssets/textures/beachTextures';
import type { BoardOrbitController } from './boardOrbitController';

export interface ScenePointerTargets {
  getSouvenirHitMesh(): THREE.Mesh | null;
  boardPlane: THREE.Mesh;
  cellHitboxes: THREE.Mesh[];
  busterHitMesh: THREE.Mesh;
  taboonHitMeshes: THREE.Mesh[];
  crabHitMesh: THREE.Mesh;
  beachBallHitMesh: THREE.Mesh;
  boardTexture: DynamicSandBoardTexture;
}

export interface ScenePointerCallbacks {
  isBoardInteractive(): boolean;
  isMenuMode(): boolean;
  onHoverCell(cellIndex: number | null, worldPoint: THREE.Vector3 | null): void;
  onMenuPointerMove(nx: number, ny: number): void;
  onClickSouvenir(): void;
  onClickCell(cellIndex: number): void;
  onClickBuster(): void;
  onClickTaboonPaw(): void;
  onClickCrab(): void;
  onClickBeachBall(): void;
}

/**
 * Handles canvas pointer events and strict board-first raycast priority:
 * (1) Active Souvenir -> (2) Empty 3x3 Board Cell (above paws & Buster!) ->
 * (3) Buster -> (4) Taboon Paws -> (5) Beach Crab -> (6) Beach Ball.
 */
export class ScenePointerEvents {
  private readonly domElement: HTMLElement;
  private readonly camera: THREE.Camera;
  private readonly orbit: BoardOrbitController;
  private readonly targets: ScenePointerTargets;
  private readonly callbacks: ScenePointerCallbacks;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private viewportW = 1;
  private viewportH = 1;
  private viewportLeft = 0;
  private viewportTop = 0;

  constructor(
    domElement: HTMLElement,
    camera: THREE.Camera,
    orbit: BoardOrbitController,
    targets: ScenePointerTargets,
    callbacks: ScenePointerCallbacks,
  ) {
    this.domElement = domElement;
    this.camera = camera;
    this.orbit = orbit;
    this.targets = targets;
    this.callbacks = callbacks;

    this.updateCachedRect();
    domElement.addEventListener('pointerdown', this.handlePointerDown);
    domElement.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    domElement.addEventListener('pointerleave', this.handlePointerLeave);
  }

  updateCachedRect(): void {
    const rect = this.domElement.getBoundingClientRect();
    this.viewportLeft = rect.left;
    this.viewportTop = rect.top;
    this.viewportW = Math.max(1, rect.width);
    this.viewportH = Math.max(1, rect.height);
  }

  private setRayFromEvent(e: PointerEvent): void {
    const localX = e.clientX - this.viewportLeft;
    const localY = e.clientY - this.viewportTop;
    this.pointerNdc.set((localX / this.viewportW) * 2 - 1, -(localY / this.viewportH) * 2 + 1);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
  }

  private raycastBoardCell(): { cell: number; point: THREE.Vector3 } | null {
    // Primary UV-based lookup on 1.24m x 1.24m board plane (zero click offset)
    const planeHits = this.raycaster.intersectObject(this.targets.boardPlane, false);
    if (planeHits.length > 0 && planeHits[0].uv) {
      const cell = this.targets.boardTexture.getCellFromUV(planeHits[0].uv);
      if (cell !== null) {
        return { cell, point: planeHits[0].point };
      }
    }
    // Fallback to invisible cell hitboxes
    const boxHits = this.raycaster.intersectObjects(this.targets.cellHitboxes, false);
    if (boxHits.length > 0) {
      const idx = boxHits[0].object.userData.cellIndex;
      if (typeof idx === 'number') {
        return { cell: idx, point: boxHits[0].point };
      }
    }
    return null;
  }

  private readonly handlePointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    if (!this.callbacks.isBoardInteractive()) return;
    this.orbit.onPointerDown(e.clientX, e.clientY);
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    const localX = e.clientX - this.viewportLeft;
    const localY = e.clientY - this.viewportTop;

    if (this.callbacks.isMenuMode()) {
      const nx = (localX / this.viewportW) * 2 - 1;
      const ny = (localY / this.viewportH) * 2 - 1;
      this.callbacks.onMenuPointerMove(nx, ny);
      return;
    }

    if (!this.callbacks.isBoardInteractive()) return;
    this.orbit.onPointerMove(localX, localY, this.viewportW, this.viewportH);

    if (this.orbit.isDragExceeded()) {
      this.callbacks.onHoverCell(null, null);
      this.domElement.style.cursor = 'grabbing';
      return;
    }

    this.setRayFromEvent(e);
    const cellHit = this.raycastBoardCell();
    if (cellHit) {
      this.callbacks.onHoverCell(cellHit.cell, cellHit.point);
      this.domElement.style.cursor = 'pointer';
      return;
    }

    this.callbacks.onHoverCell(null, null);

    const souvenirHit = this.targets.getSouvenirHitMesh();
    const interactiveList: THREE.Object3D[] = [
      this.targets.busterHitMesh,
      ...this.targets.taboonHitMeshes,
      this.targets.crabHitMesh,
      this.targets.beachBallHitMesh,
    ];
    if (souvenirHit) interactiveList.unshift(souvenirHit);
    const anyHit = this.raycaster.intersectObjects(interactiveList, false).length > 0;
    this.domElement.style.cursor = anyHit ? 'pointer' : 'grab';
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    if (!this.callbacks.isBoardInteractive()) return;
    const wasDrag = this.orbit.onPointerUp();
    if (wasDrag || e.button !== 0) return;

    // Ignore pointerup outside canvas bounds
    const localX = e.clientX - this.viewportLeft;
    const localY = e.clientY - this.viewportTop;
    if (localX < 0 || localY < 0 || localX > this.viewportW || localY > this.viewportH) {
      return;
    }

    this.setRayFromEvent(e);

    // Priority 1: Active Souvenir
    const souvenirHit = this.targets.getSouvenirHitMesh();
    if (souvenirHit && this.raycaster.intersectObject(souvenirHit, false).length > 0) {
      this.callbacks.onClickSouvenir();
      return;
    }

    // Priority 2: 3x3 Board Cell (strictly prioritized ABOVE paws & Buster!)
    const cellHit = this.raycastBoardCell();
    if (cellHit) {
      this.callbacks.onClickCell(cellHit.cell);
      return;
    }

    // Priority 3: Buster
    if (this.raycaster.intersectObject(this.targets.busterHitMesh, false).length > 0) {
      this.callbacks.onClickBuster();
      return;
    }

    // Priority 4: Taboon Paws
    if (this.raycaster.intersectObjects(this.targets.taboonHitMeshes, false).length > 0) {
      this.callbacks.onClickTaboonPaw();
      return;
    }

    // Priority 5: Beach Crab
    if (this.raycaster.intersectObject(this.targets.crabHitMesh, false).length > 0) {
      this.callbacks.onClickCrab();
      return;
    }

    // Priority 6: Beach Ball
    if (this.raycaster.intersectObject(this.targets.beachBallHitMesh, false).length > 0) {
      this.callbacks.onClickBeachBall();
    }
  };

  private readonly handlePointerLeave = (): void => {
    this.callbacks.onHoverCell(null, null);
  };

  dispose(): void {
    this.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.domElement.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.domElement.removeEventListener('pointerleave', this.handlePointerLeave);
  }
}
