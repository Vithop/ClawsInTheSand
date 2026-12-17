import * as THREE from 'three';
import {
  BOARD_Y,
  getBoardCellWorldPosition,
} from '../../threeJSAssets/environment/sandBoardMeshes';

/**
 * Lightweight 1-draw-call hover ring over empty 3x3 board cells (hidden when not hovering).
 */
export class HoverIndicator {
  readonly mesh: THREE.Mesh;
  private readonly material: THREE.MeshBasicMaterial;
  private readonly tmpPos = new THREE.Vector3();
  private hoveredCell: number | null = null;

  constructor() {
    const geo = new THREE.RingGeometry(0.115, 0.145, 28);
    geo.rotateX(-Math.PI / 2);
    this.material = new THREE.MeshBasicMaterial({
      color: '#fffbeb',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.name = 'board_hover_indicator';
    this.mesh.visible = false;
    this.mesh.renderOrder = 3;
  }

  setCell(cellIndex: number | null): void {
    this.hoveredCell = cellIndex;
    if (cellIndex === null) {
      this.mesh.visible = false;
      return;
    }
    getBoardCellWorldPosition(cellIndex, this.tmpPos);
    this.mesh.position.set(this.tmpPos.x, BOARD_Y + 0.012, this.tmpPos.z);
    this.mesh.visible = true;
  }

  getCell(): number | null {
    return this.hoveredCell;
  }

  update(elapsedTime: number): void {
    if (!this.mesh.visible) return;
    const pulse = 1 + Math.sin(elapsedTime * 5.0) * 0.045;
    this.mesh.scale.set(pulse, 1, pulse);
    this.material.opacity = 0.44 + Math.sin(elapsedTime * 5.0) * 0.14;
  }
}
