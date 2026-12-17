import * as THREE from 'three';
import { soundEffects } from '../../audio/soundEffects';
import { GeometryBatchCollector } from '../../threeJSAssets/shared/geometryBatcher';
import type { CameraPoseTarget } from '../scene/cameraGlideController';
import {
  checkConnect4Result,
  CONNECT4_COLS,
  CONNECT4_ROWS,
  createEmptyConnect4Board,
  dropConnect4Token,
  getDropRow,
  getTurtleConnect4Move,
  type Connect4Board,
  type Connect4Coord,
  type Connect4Player,
} from './connect4Logic';
import type { MinigameController, MinigameEnterContext, MinigameHudState } from './minigameTypes';

const STATION_X = 18.15;
const STATION_Z = 4.95;
const COL_SPACING = 0.34;
const ROW_SPACING = 0.28;
const BASE_Y = 0.29;
const DROP_START_Y = 2.08;
const GRAVITY = -14.5;

interface TokenInstance {
  player: Connect4Player;
  row: number;
  col: number;
  y: number;
  vy: number;
  bounced: boolean;
  settled: boolean;
}

export class Connect4Game3D implements MinigameController {
  readonly id = 'connect4' as const;
  readonly title = '3D Sand Connect-4';
  readonly realmId = 'deep' as const;
  readonly group = new THREE.Group();

  // Strictly 2 InstancedMeshes for all 42 tokens (<= 2 draw calls per Section 2.4)
  private readonly catInstanced: THREE.InstancedMesh;
  private readonly turtleInstanced: THREE.InstancedMesh;
  private readonly previewToken: THREE.Mesh;
  private readonly landingRipple: THREE.Mesh;
  private readonly columnHits: THREE.Mesh[] = [];

  private ctx: MinigameEnterContext | null = null;
  private board: Connect4Board = createEmptyConnect4Board();
  private tokens: TokenInstance[] = [];
  private selectedCol = 3;
  private turn: Connect4Player = 'cat';
  private phase: 'player_turn' | 'dropping' | 'turtle_think' | 'won' | 'lost' | 'draw' =
    'player_turn';
  private thinkTimer = 0;
  private rippleTimer = 0;
  private winningCells: Connect4Coord[] | null = null;
  private statusLine = 'Drop a Starfish Medallion [1-7] or Click a Column!';

  private readonly tmpMat = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();

  constructor() {
    this.group.name = 'minigame_connect4';
    this.group.position.set(STATION_X, 0, STATION_Z);

    const frameMat = new THREE.MeshStandardMaterial({ color: '#b48a5a', roughness: 0.88 });
    const postMat = new THREE.MeshStandardMaterial({ color: '#7c5c38', roughness: 0.9 });
    const baseMat = new THREE.MeshStandardMaterial({ color: '#d4b483', roughness: 0.92 });
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    const frameCol = new GeometryBatchCollector();
    const totalW = (CONNECT4_COLS - 1) * COL_SPACING + 0.44;
    const totalH = CONNECT4_ROWS * ROW_SPACING + 0.24;

    // Sandstone base plinth + driftwood side pillars + top/bottom rails + dividers
    frameCol.add(new THREE.BoxGeometry(totalW + 0.34, 0.16, 0.56), baseMat, {
      position: [0, 0.08, 0],
    });
    for (const side of [-1, 1]) {
      frameCol.add(new THREE.CylinderGeometry(0.075, 0.09, totalH + 0.18, 7), postMat, {
        position: [side * (totalW * 0.5), 0.16 + totalH * 0.5, 0],
      });
    }
    frameCol.add(new THREE.BoxGeometry(totalW, 0.09, 0.16), frameMat, {
      position: [0, BASE_Y - 0.15, 0],
    });
    frameCol.add(new THREE.BoxGeometry(totalW, 0.08, 0.16), frameMat, {
      position: [0, BASE_Y + CONNECT4_ROWS * ROW_SPACING - 0.08, 0],
    });
    // Vertical column slats
    for (let c = 0; c <= CONNECT4_COLS; c++) {
      const sx = (c - CONNECT4_COLS * 0.5) * COL_SPACING;
      frameCol.add(new THREE.BoxGeometry(0.035, totalH - 0.04, 0.14), frameMat, {
        position: [sx, BASE_Y + (CONNECT4_ROWS - 1) * ROW_SPACING * 0.5, 0],
      });
    }
    frameCol.build(this.group, { namePrefix: 'c4_frame' });

    // Invisible column click hitboxes
    for (let col = 0; col < CONNECT4_COLS; col++) {
      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(COL_SPACING * 0.94, totalH + 0.35, 0.36),
        hitMat,
      );
      hit.position.set((col - 3) * COL_SPACING, BASE_Y + totalH * 0.45, 0);
      hit.userData.col = col;
      this.group.add(hit);
      this.columnHits.push(hit);
    }

    // 2 InstancedMesh token pools (max 42 each = 2 draw calls)
    const tokenGeo = new THREE.CylinderGeometry(0.118, 0.118, 0.07, 12);
    tokenGeo.rotateX(Math.PI / 2);

    const catMat = new THREE.MeshStandardMaterial({
      color: '#fb923c',
      emissive: '#f59e0b',
      emissiveIntensity: 0.15,
      roughness: 0.42,
    });
    const turtleMat = new THREE.MeshStandardMaterial({
      color: '#34d399',
      emissive: '#059669',
      emissiveIntensity: 0.15,
      roughness: 0.38,
    });

    this.catInstanced = new THREE.InstancedMesh(tokenGeo, catMat, 42);
    this.catInstanced.name = 'c4_cat_tokens';
    this.catInstanced.count = 0;
    this.catInstanced.frustumCulled = false;

    this.turtleInstanced = new THREE.InstancedMesh(tokenGeo, turtleMat, 42);
    this.turtleInstanced.name = 'c4_turtle_tokens';
    this.turtleInstanced.count = 0;
    this.turtleInstanced.frustumCulled = false;

    this.group.add(this.catInstanced, this.turtleInstanced);

    this.previewToken = new THREE.Mesh(
      tokenGeo,
      new THREE.MeshStandardMaterial({
        color: '#fb923c',
        transparent: true,
        opacity: 0.78,
        roughness: 0.4,
      }),
    );
    this.previewToken.position.set(0, DROP_START_Y, 0);
    this.group.add(this.previewToken);

    this.landingRipple = new THREE.Mesh(
      new THREE.RingGeometry(0.12, 0.22, 18),
      new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      }),
    );
    this.landingRipple.visible = false;
    this.group.add(this.landingRipple);
  }

  getBaseCameraPose(): CameraPoseTarget {
    return {
      position: new THREE.Vector3(18.15, 1.48, 8.7),
      lookAt: new THREE.Vector3(18.15, 1.24, 4.95),
      fov: 52,
    };
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  enter(ctx: MinigameEnterContext): void {
    this.ctx = ctx;
    this.group.visible = true;
    this.resetBoard();
  }

  exit(): void {
    this.ctx = null;
    this.landingRipple.visible = false;
    this.previewToken.visible = false;
  }

  private resetBoard(): void {
    this.board = createEmptyConnect4Board();
    this.tokens = [];
    this.catInstanced.count = 0;
    this.turtleInstanced.count = 0;
    this.selectedCol = 3;
    this.turn = 'cat';
    this.phase = 'player_turn';
    this.winningCells = null;
    this.previewToken.visible = true;
    this.statusLine = 'Drop a Starfish Medallion [1-7] or Click a Column!';
    this.ctx?.onHudChanged();
  }

  private dropInColumn(col: number, player: Connect4Player): boolean {
    const res = dropConnect4Token(this.board, col, player);
    if (!res) return false;
    this.board = res.board;
    this.tokens.push({
      player,
      row: res.row,
      col,
      y: DROP_START_Y,
      vy: 0,
      bounced: false,
      settled: false,
    });
    this.previewToken.visible = false;
    this.phase = 'dropping';
    soundEffects.playShellTap();
    return true;
  }

  private selectAndDrop(col: number): void {
    if (this.phase !== 'player_turn') return;
    if (getDropRow(this.board, col) === -1) {
      this.statusLine = 'Column full! Choose another column.';
      this.ctx?.onHudChanged();
      return;
    }
    this.selectedCol = col;
    this.dropInColumn(col, 'cat');
    this.ctx?.onHudChanged();
  }

  private syncInstancedTokens(elapsedTime: number): void {
    let catIdx = 0;
    let turtleIdx = 0;

    for (const tok of this.tokens) {
      const isWinCell =
        this.winningCells?.some((wc) => wc.row === tok.row && wc.col === tok.col) ?? false;
      const pulse = isWinCell ? 1.08 + Math.sin(elapsedTime * 6.5) * 0.08 : 1.0;

      this.tmpPos.set((tok.col - 3) * COL_SPACING, tok.y, 0);
      this.tmpQuat.identity();
      this.tmpScale.set(pulse, pulse, pulse);
      this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpScale);

      if (tok.player === 'cat') {
        this.catInstanced.setMatrixAt(catIdx++, this.tmpMat);
      } else {
        this.turtleInstanced.setMatrixAt(turtleIdx++, this.tmpMat);
      }
    }

    this.catInstanced.count = catIdx;
    this.turtleInstanced.count = turtleIdx;
    this.catInstanced.instanceMatrix.needsUpdate = true;
    this.turtleInstanced.instanceMatrix.needsUpdate = true;
  }

  update(dt: number, elapsedTime: number): void {
    if (!this.ctx) return;

    if (this.previewToken.visible) {
      this.previewToken.position.set(
        (this.selectedCol - 3) * COL_SPACING,
        DROP_START_Y + Math.sin(elapsedTime * 4) * 0.04,
        0,
      );
    }

    if (this.rippleTimer > 0) {
      this.rippleTimer = Math.max(0, this.rippleTimer - dt);
      const p = 1 - this.rippleTimer / 0.38;
      const s = 1 + p * 1.8;
      this.landingRipple.scale.set(s, s, 1);
      (this.landingRipple.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - p);
      if (this.rippleTimer <= 0) this.landingRipple.visible = false;
    }

    if (this.phase === 'dropping') {
      let allSettled = true;
      for (const tok of this.tokens) {
        if (tok.settled) continue;
        allSettled = false;
        const targetY = BASE_Y + tok.row * ROW_SPACING;
        tok.vy += GRAVITY * dt;
        tok.y += tok.vy * dt;
        if (tok.y <= targetY) {
          tok.y = targetY;
          if (!tok.bounced && Math.abs(tok.vy) > 1.2) {
            tok.vy = -tok.vy * 0.24;
            tok.bounced = true;
            this.landingRipple.visible = true;
            this.landingRipple.position.set((tok.col - 3) * COL_SPACING, targetY, 0.08);
            this.rippleTimer = 0.38;
            soundEffects.playPawSandScrape('cat');
          } else {
            tok.vy = 0;
            tok.settled = true;
          }
        }
      }

      if (allSettled) {
        const result = checkConnect4Result(this.board);
        if (result.status === 'cat_win') {
          this.phase = 'won';
          this.winningCells = result.winningCells;
          this.statusLine = '4-in-a-Row! Emerald Deep Rune Claimed!';
          soundEffects.playSparkleChime();
          this.ctx.onSpawnBurst(new THREE.Vector3(STATION_X, 1.4, STATION_Z), 18, true);
          this.ctx.onWinRune('deep');
        } else if (result.status === 'turtle_win') {
          this.phase = 'lost';
          this.winningCells = result.winningCells;
          this.statusLine = 'Barnacle connected 4! Rematch?';
          soundEffects.playCrabSnap();
        } else if (result.status === 'draw') {
          this.phase = 'draw';
          this.statusLine = 'Tide-pool Draw! Try another round?';
        } else if (this.turn === 'cat') {
          this.turn = 'turtle';
          this.phase = 'turtle_think';
          this.thinkTimer = 0.55;
          this.statusLine = 'Barnacle is pondering the tide...';
        } else {
          this.turn = 'cat';
          this.phase = 'player_turn';
          this.previewToken.visible = true;
          this.statusLine = 'Your turn! Drop a Starfish Medallion [1-7].';
        }
        this.ctx.onHudChanged();
      }
    } else if (this.phase === 'turtle_think') {
      this.thinkTimer -= dt;
      if (this.thinkTimer <= 0) {
        const col = getTurtleConnect4Move(this.board);
        if (col !== -1) {
          this.dropInColumn(col, 'turtle');
        }
      }
    }

    this.syncInstancedTokens(elapsedTime);
  }

  handlePointerClick(raycaster: THREE.Raycaster): boolean {
    if (this.phase !== 'player_turn') return false;
    const hits = raycaster.intersectObjects(this.columnHits, false);
    if (hits.length === 0) return false;
    const col = hits[0].object.userData.col as number;
    this.selectAndDrop(col);
    return true;
  }

  handleKeyDown(e: KeyboardEvent): boolean {
    if (e.key >= '1' && e.key <= '7') {
      this.selectAndDrop(Number(e.key) - 1);
      return true;
    }
    if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
      this.selectedCol = Math.max(0, this.selectedCol - 1);
      return true;
    }
    if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
      this.selectedCol = Math.min(CONNECT4_COLS - 1, this.selectedCol + 1);
      return true;
    }
    if ((e.code === 'Space' || e.key === 'Enter') && this.phase === 'player_turn') {
      e.preventDefault();
      this.selectAndDrop(this.selectedCol);
      return true;
    }
    if (
      e.key.toLowerCase() === 'r' &&
      (this.phase === 'won' || this.phase === 'lost' || this.phase === 'draw')
    ) {
      this.resetBoard();
      return true;
    }
    return false;
  }

  handleHudAction(actionId: string): void {
    if (actionId.startsWith('col_')) {
      this.selectAndDrop(Number(actionId.slice(4)));
    } else if (actionId === 'rematch') {
      this.resetBoard();
    }
  }

  getHudState(): MinigameHudState {
    const actions: MinigameHudState['actions'] =
      this.phase === 'player_turn'
        ? Array.from({ length: CONNECT4_COLS }, (_, col) => ({
            id: `col_${col}`,
            label: `Col ${col + 1}`,
            keyHint: String(col + 1),
            disabled: getDropRow(this.board, col) === -1,
            tone: 'primary' as const,
          }))
        : this.phase === 'won' || this.phase === 'lost' || this.phase === 'draw'
          ? [{ id: 'rematch', label: 'Play Again', keyHint: 'R', tone: 'accent' }]
          : [];

    return {
      id: this.id,
      title: this.title,
      statusLine: this.statusLine,
      scoreLine: this.turn === 'cat' ? 'Cat Turn (Orange)' : 'Barnacle Turn (Emerald)',
      phase: this.phase === 'won' ? 'won' : this.phase === 'lost' ? 'lost' : 'playing',
      actions,
    };
  }
}
