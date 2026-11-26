import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { type CameraGlideTarget } from '../scene/islandInteractionManager';
import {
  CONNECT4_COLS,
  checkConnect4Winner,
  createConnect4Board,
  dropConnect4Piece,
  isConnect4BoardFull,
  pickTurtleConnect4Move,
  type Connect4Board,
} from './connect4Logic';
import { type MinigameController, type MinigameHudState } from './minigameTypes';

/**
 * Deep Realm Mini-Game (Barnacle): 3D Sand Connect-4.
 * 7x6 driftwood & sandstone beach rack with falling shell pieces vs. tactical Turtle AI.
 */
export class Connect4Game3D implements MinigameController {
  public readonly realmId = 'deep' as const;
  private readonly group = new THREE.Group();
  private readonly piecesGroup = new THREE.Group();
  private readonly colHitboxes: THREE.Mesh[] = [];
  private readonly origin: THREE.Vector3;

  private board: Connect4Board = createConnect4Board();
  private status: 'playing' | 'won' | 'lost' = 'playing';
  private turn: 'cat' | 'turtle' = 'cat';
  private turtleThinkTimer = 0;

  private readonly onWin: () => void;
  private readonly onNotify: () => void;

  constructor(
    scene: THREE.Scene,
    deepStationPos: THREE.Vector3,
    onWin: () => void,
    onNotify: () => void
  ) {
    this.origin = new THREE.Vector3(deepStationPos.x - 0.5, 0.05, deepStationPos.z + 2.4);
    this.onWin = onWin;
    this.onNotify = onNotify;
    this.group.position.copy(this.origin);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x8b6239, roughness: 0.9 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.35), frameMat);
    base.position.y = 0.08;
    this.group.add(base);

    for (let c = 0; c <= CONNECT4_COLS; c++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.9, 8), frameMat);
      post.position.set((c - CONNECT4_COLS / 2) * 0.34, 1.05, 0);
      this.group.add(post);
    }

    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    for (let c = 0; c < CONNECT4_COLS; c++) {
      const hit = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.9, 0.4), hitMat);
      hit.position.set((c - 3) * 0.34, 1.05, 0);
      hit.userData.col = c;
      this.colHitboxes.push(hit);
      this.group.add(hit);
    }

    this.group.add(this.piecesGroup);
    this.group.visible = false;
    scene.add(this.group);
  }

  public getCameraTarget(): CameraGlideTarget {
    return {
      position: new THREE.Vector3(this.origin.x, 1.35, this.origin.z + 2.95),
      lookAt: new THREE.Vector3(this.origin.x, 0.95, this.origin.z),
      fov: 50,
    };
  }

  public getHudState(): MinigameHudState {
    return {
      realmId: this.realmId,
      title: 'Deep Realm — 3D Sand Connect-4',
      subtitle:
        this.status === 'won'
          ? 'Barnacle nods wisely! You won the Emerald Deep Rune!'
          : this.status === 'lost'
            ? 'Barnacle connected 4 shells first!'
            : this.turn === 'turtle'
              ? 'Barnacle is pondering his next shell...'
              : 'Drop an orange shell into columns [1]–[7]!',
      controlsHint: 'Click column or press [1]–[7] · [Esc] Exit',
      status: this.status,
      scoreLabel: this.turn === 'cat' ? 'Your Turn (Orange)' : 'Barnacle’s Turn (Emerald)',
      actionButtons:
        this.status === 'playing' && this.turn === 'cat'
          ? Array.from({ length: CONNECT4_COLS }, (_, c) => ({
              id: `col-${c}`,
              label: `${c + 1}`,
            }))
          : undefined,
    };
  }

  public start(): void {
    this.group.visible = true;
    this.board = createConnect4Board();
    this.status = 'playing';
    this.turn = 'cat';
    this.turtleThinkTimer = 0;
    this.piecesGroup.clear();
    this.onNotify();
  }

  private spawnPieceMesh(row: number, col: number, player: 'cat' | 'turtle'): void {
    const mat = new THREE.MeshStandardMaterial({
      color: player === 'cat' ? 0xf59e0b : 0x10b981,
      roughness: 0.45,
    });
    const piece = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 14), mat);
    piece.rotation.x = Math.PI / 2;
    piece.position.set((col - 3) * 0.34, 0.28 + row * 0.28, 0);
    this.piecesGroup.add(piece);
  }

  private tryDrop(col: number): void {
    if (this.status !== 'playing' || this.turn !== 'cat') return;
    const res = dropConnect4Piece(this.board, col, 'cat');
    if (!res) return;
    this.board = res.board;
    this.spawnPieceMesh(res.row, col, 'cat');
    soundManager.playShellTap();

    if (checkConnect4Winner(this.board) === 'cat') {
      this.status = 'won';
      soundManager.playRuneChime(4);
      this.onWin();
    } else if (isConnect4BoardFull(this.board)) {
      this.status = 'lost';
    } else {
      this.turn = 'turtle';
      this.turtleThinkTimer = 0.55;
    }
    this.onNotify();
  }

  public handleKeyDown(e: KeyboardEvent): void {
    if (e.key >= '1' && e.key <= '7') {
      this.tryDrop(Number(e.key) - 1);
    }
  }

  public handleAction(actionId: string): void {
    if (actionId.startsWith('col-')) {
      this.tryDrop(Number(actionId.replace('col-', '')));
    } else if (actionId === 'retry') {
      this.start();
    }
  }

  public handlePointerClick(raycaster: THREE.Raycaster): void {
    if (this.status !== 'playing' || this.turn !== 'cat') return;
    const hits = raycaster.intersectObjects(this.colHitboxes, false);
    if (hits.length === 0) return;
    this.tryDrop(hits[0].object.userData.col as number);
  }

  public update(dt: number): void {
    if (!this.group.visible || this.status !== 'playing' || this.turn !== 'turtle') return;
    this.turtleThinkTimer -= dt;
    if (this.turtleThinkTimer <= 0) {
      const col = pickTurtleConnect4Move(this.board);
      const res = dropConnect4Piece(this.board, col, 'turtle');
      if (res) {
        this.board = res.board;
        this.spawnPieceMesh(res.row, col, 'turtle');
        soundManager.playShellTap();
      }
      if (checkConnect4Winner(this.board) === 'turtle' || isConnect4BoardFull(this.board)) {
        this.status = 'lost';
      } else {
        this.turn = 'cat';
      }
      this.onNotify();
    }
  }

  public dispose(): void {
    this.group.visible = false;
  }
}
