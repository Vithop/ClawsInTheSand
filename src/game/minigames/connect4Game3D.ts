import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { buildStarfishMesh } from '../../threeJSAssets/environment/beachSceneryMeshes';
import { disposeObject3DResources } from '../../threeJSAssets/shared/resourceDisposer';
import { type CameraGlideTarget } from '../scene/islandInteractionManager';
import {
  CONNECT4_COLS,
  CONNECT4_ROWS,
  checkConnect4Winner,
  createConnect4Board,
  dropConnect4Piece,
  getAvailableDropRow,
  getConnect4WinningCells,
  isConnect4BoardFull,
  pickTurtleConnect4Move,
  type Connect4Board,
} from './connect4Logic';
import { type MinigameController, type MinigameHudState } from './minigameTypes';

interface FallingToken {
  mesh: THREE.Group;
  targetY: number;
  velocityY: number;
  col: number;
}

interface LandingRipple {
  mesh: THREE.Mesh;
  age: number;
}

function buildBeachTokenMesh(player: 'cat' | 'turtle'): THREE.Group {
  const token = new THREE.Group();

  if (player === 'cat') {
    // Warm cream scallop shell medallion with sculpted coral-orange 5-point Starfish emblem
    const shellDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.132, 0.132, 0.056, 16),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 })
    );
    shellDisc.rotation.x = Math.PI / 2;
    token.add(shellDisc);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.128, 0.016, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42 })
    );
    token.add(rim);

    // Dual-sided sculpted orange starfish relief so it shines upright from front & back
    for (const faceZ of [-0.03, 0.03]) {
      const star = buildStarfishMesh(0xf97316);
      star.scale.setScalar(0.92);
      star.rotation.set(faceZ > 0 ? Math.PI / 2 : -Math.PI / 2, faceZ > 0 ? Math.PI : 0, 0);
      star.position.z = faceZ;
      token.add(star);
    }
  } else {
    // Sea-glass emerald turquoise medallion with 5-petal Ivory Sand-Dollar blossom emblem
    const glassDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.132, 0.132, 0.056, 16),
      new THREE.MeshStandardMaterial({
        color: 0x0d9488,
        emissive: 0x0f766e,
        emissiveIntensity: 0.14,
        roughness: 0.28,
        metalness: 0.12,
      })
    );
    glassDisc.rotation.x = Math.PI / 2;
    token.add(glassDisc);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.128, 0.015, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0x5eead4, roughness: 0.35 })
    );
    token.add(rim);

    const petalMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
    const petalGeo = new THREE.SphereGeometry(0.022, 8, 6);
    for (const faceZ of [-0.032, 0.032]) {
      const centerDot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), petalMat);
      centerDot.position.z = faceZ;
      token.add(centerDot);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const petal = new THREE.Mesh(petalGeo, petalMat);
        petal.scale.set(0.85, 1.55, 0.45);
        petal.position.set(Math.sin(a) * 0.052, Math.cos(a) * 0.052, faceZ);
        petal.rotation.z = -a;
        token.add(petal);
      }
    }
  }

  return token;
}

/**
 * Deep Realm Mini-Game (Barnacle): 3D Beach Island Connect-4.
 * 7x6 driftwood & bamboo beach rack placed cleanly on open sand clear of tide-pool rocks,
 * with falling Starfish vs. Sea-Glass Sand-Dollar tokens.
 */
export class Connect4Game3D implements MinigameController {
  public readonly realmId = 'deep' as const;
  private readonly group = new THREE.Group();
  private readonly piecesGroup = new THREE.Group();
  private readonly ripplesGroup = new THREE.Group();
  private readonly previewToken: THREE.Group;
  private readonly previewRing: THREE.Mesh;
  private readonly rippleGeo = new THREE.RingGeometry(0.11, 0.175, 22);
  private readonly colHitboxes: THREE.Mesh[] = [];
  private readonly origin: THREE.Vector3;

  private board: Connect4Board = createConnect4Board();
  private tokenGrid: Array<Array<THREE.Group | null>> = [];
  private winningCells: Array<[number, number]> = [];
  private selectedCol = 3;
  private moveCount = 0;
  private status: 'playing' | 'won' | 'lost' | 'draw' = 'playing';
  private turn: 'cat' | 'turtle' = 'cat';
  private turtleThinkTimer = 0;
  private fallingTokens: FallingToken[] = [];
  private landingRipples: LandingRipple[] = [];

  private readonly onWin: () => void;
  private readonly onNotify: () => void;

  constructor(
    scene: THREE.Scene,
    deepStationPos: THREE.Vector3,
    onWin: () => void,
    onNotify: () => void
  ) {
    // Positioned squarely on flat open southern sand clear of Barnacle & tide-pool rocks
    this.origin = new THREE.Vector3(deepStationPos.x + 0.65, 0.0, deepStationPos.z + 2.95);
    this.onWin = onWin;
    this.onNotify = onNotify;
    this.group.position.copy(this.origin);

    const driftwoodMat = new THREE.MeshStandardMaterial({ color: 0x8b6239, roughness: 0.9 });
    const bambooMat = new THREE.MeshStandardMaterial({ color: 0xd4a363, roughness: 0.75 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xe7d3a8, roughness: 0.92 });

    // Wide driftwood beach plinth + decorative starfish at ends
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.16, 0.42), driftwoodMat);
    base.position.y = 0.08;
    this.group.add(base);

    for (const side of [-1, 1]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.72), driftwoodMat);
      foot.position.set(side * 1.24, 0.06, 0);
      this.group.add(foot);
    }

    // Bamboo vertical column dividers + rope top/bottom crossbars
    for (let c = 0; c <= CONNECT4_COLS; c++) {
      const isOuter = c === 0 || c === CONNECT4_COLS;
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(isOuter ? 0.052 : 0.028, isOuter ? 0.058 : 0.032, 1.92, 8),
        isOuter ? driftwoodMat : bambooMat
      );
      post.position.set((c - CONNECT4_COLS / 2) * 0.34, 1.06, 0);
      this.group.add(post);
    }

    const topBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.044, 2.66, 10),
      driftwoodMat
    );
    topBeam.rotation.z = Math.PI / 2;
    topBeam.position.set(0, 2.02, 0);
    this.group.add(topBeam);

    for (const side of [-1, 1]) {
      const rope = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.018, 6, 12), ropeMat);
      rope.position.set(side * 1.19, 2.0, 0);
      rope.rotation.y = Math.PI / 4;
      this.group.add(rope);
    }

    const cornerStar = buildStarfishMesh(0xf472b6);
    cornerStar.scale.setScalar(1.3);
    cornerStar.position.set(-1.24, 0.16, 0.24);
    cornerStar.rotation.y = 0.4;
    this.group.add(cornerStar);

    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    for (let c = 0; c < CONNECT4_COLS; c++) {
      const hit = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.92, 0.44), hitMat);
      hit.position.set((c - 3) * 0.34, 1.06, 0);
      hit.userData.col = c;
      this.colHitboxes.push(hit);
      this.group.add(hit);
    }

    this.previewToken = buildBeachTokenMesh('cat');
    this.previewRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.014, 8, 22),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9 })
    );
    this.previewToken.add(this.previewRing);
    this.previewToken.position.set(0, 2.22, 0);
    this.previewToken.visible = false;
    this.group.add(this.previewToken);

    this.group.add(this.piecesGroup);
    this.group.add(this.ripplesGroup);
    this.group.visible = false;
    scene.add(this.group);
  }

  public getCameraTarget(): CameraGlideTarget {
    return {
      position: new THREE.Vector3(this.origin.x, 1.48, this.origin.z + 3.75),
      lookAt: new THREE.Vector3(this.origin.x, 1.24, this.origin.z),
      fov: 52,
    };
  }

  public getHudState(): MinigameHudState {
    return {
      realmId: this.realmId,
      title: 'Deep Realm — 3D Island Connect-4',
      subtitle:
        this.status === 'won'
          ? 'Barnacle nods wisely! You won the Emerald Deep Rune!'
          : this.status === 'lost'
            ? 'Barnacle lined up 4 Sand Dollars first!'
            : this.status === 'draw'
              ? 'Full rack — Sand Tie! Even match with Barnacle!'
              : this.turn === 'turtle'
                ? 'Barnacle is pondering his next Sand Dollar...'
                : 'Drop a Starfish Medallion into columns [1]–[7]!',
      controlsHint: 'Click column or press [1]–[7] · [←/→] + [Space] · [Esc] Exit',
      status: this.status,
      scoreLabel:
        this.status === 'playing'
          ? `${this.turn === 'cat' ? 'Starfish Turn' : 'Barnacle Turn'} · Move #${this.moveCount + 1}`
          : `${this.moveCount} Moves Played`,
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
    this.tokenGrid = Array.from({ length: CONNECT4_ROWS }, () =>
      Array.from({ length: CONNECT4_COLS }, () => null)
    );
    this.winningCells = [];
    this.selectedCol = 3;
    this.moveCount = 0;
    this.status = 'playing';
    this.turn = 'cat';
    this.turtleThinkTimer = 0;
    this.fallingTokens = [];
    this.clearRipples();
    disposeObject3DResources(this.piecesGroup);
    this.piecesGroup.clear();
    this.syncPreviewVisibility();
    this.onNotify();
  }

  private clearRipples(): void {
    for (const r of this.landingRipples) {
      (r.mesh.material as THREE.Material).dispose();
    }
    this.landingRipples = [];
    this.ripplesGroup.clear();
  }

  private syncPreviewVisibility(): void {
    const active = this.status === 'playing' && this.turn === 'cat';
    this.previewToken.visible = active;
    if (active && getAvailableDropRow(this.board, this.selectedCol) === -1) {
      const fallback = Array.from({ length: CONNECT4_COLS }, (_, i) => i).find(
        (c) => getAvailableDropRow(this.board, c) !== -1
      );
      if (fallback !== undefined) this.selectedCol = fallback;
      else this.previewToken.visible = false;
    }
  }

  private spawnLandingRipple(x: number, y: number): void {
    const mesh = new THREE.Mesh(
      this.rippleGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    mesh.position.set(x, y, 0.08);
    this.ripplesGroup.add(mesh);
    this.landingRipples.push({ mesh, age: 0 });
  }

  private spawnPieceMesh(row: number, col: number, player: 'cat' | 'turtle'): void {
    const piece = buildBeachTokenMesh(player);
    const targetY = 0.29 + row * 0.28;
    piece.position.set((col - 3) * 0.34, 2.08, 0);
    this.piecesGroup.add(piece);
    this.tokenGrid[row][col] = piece;
    this.fallingTokens.push({ mesh: piece, targetY, velocityY: 0, col });
  }

  private tryDrop(col: number): void {
    if (this.status !== 'playing' || this.turn !== 'cat') return;
    this.selectedCol = col;
    const res = dropConnect4Piece(this.board, col, 'cat');
    if (!res) return;
    this.board = res.board;
    this.moveCount++;
    this.spawnPieceMesh(res.row, col, 'cat');
    soundManager.playShellTap();

    if (checkConnect4Winner(this.board) === 'cat') {
      this.status = 'won';
      this.winningCells = getConnect4WinningCells(this.board);
      soundManager.playRuneChime(4);
      this.onWin();
    } else if (isConnect4BoardFull(this.board)) {
      this.status = 'draw';
    } else {
      this.turn = 'turtle';
      this.turtleThinkTimer = 0.55;
    }
    this.syncPreviewVisibility();
    this.onNotify();
  }

  public handleKeyDown(e: KeyboardEvent): void {
    if (e.key >= '1' && e.key <= '7') {
      this.tryDrop(Number(e.key) - 1);
    } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      this.selectedCol = (this.selectedCol + CONNECT4_COLS - 1) % CONNECT4_COLS;
      this.syncPreviewVisibility();
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      this.selectedCol = (this.selectedCol + 1) % CONNECT4_COLS;
      this.syncPreviewVisibility();
    } else if (e.code === 'Space' || e.key === 'Enter') {
      e.preventDefault();
      this.tryDrop(this.selectedCol);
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

  public update(dt: number, totalTime = 0): void {
    if (!this.group.visible) return;

    if (this.previewToken.visible) {
      this.previewToken.position.x = THREE.MathUtils.lerp(
        this.previewToken.position.x,
        (this.selectedCol - 3) * 0.34,
        Math.min(1, dt * 16)
      );
      this.previewToken.position.y = 2.22 + Math.sin(totalTime * 4.5) * 0.035;
      this.previewRing.scale.setScalar(1 + Math.sin(totalTime * 6) * 0.08);
    }

    for (let i = this.landingRipples.length - 1; i >= 0; i--) {
      const r = this.landingRipples[i];
      r.age += dt;
      const progress = Math.min(1, r.age / 0.38);
      r.mesh.scale.setScalar(1 + progress * 0.95);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - progress);
      if (progress >= 1) {
        this.ripplesGroup.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.landingRipples.splice(i, 1);
      }
    }

    if (this.winningCells.length === 4) {
      const pulse = 1.08 + Math.sin(totalTime * 6.5) * 0.08;
      for (const [wr, wc] of this.winningCells) {
        this.tokenGrid[wr]?.[wc]?.scale.setScalar(pulse);
      }
    }

    // Smooth gravity drop + settle bounce & landing ripple for newly dropped beach tokens
    for (let i = this.fallingTokens.length - 1; i >= 0; i--) {
      const f = this.fallingTokens[i];
      f.velocityY -= 14.5 * dt;
      f.mesh.position.y += f.velocityY * dt;
      if (f.mesh.position.y <= f.targetY) {
        const hadFastImpact = Math.abs(f.velocityY) > 1.4;
        f.mesh.position.y = f.targetY;
        if (hadFastImpact) {
          this.spawnLandingRipple((f.col - 3) * 0.34, f.targetY);
          f.velocityY = -f.velocityY * 0.24;
        } else {
          this.fallingTokens.splice(i, 1);
        }
      }
    }

    if (this.status !== 'playing' || this.turn !== 'turtle') return;
    this.turtleThinkTimer -= dt;
    if (this.turtleThinkTimer <= 0) {
      const col = pickTurtleConnect4Move(this.board);
      const res = dropConnect4Piece(this.board, col, 'turtle');
      if (res) {
        this.board = res.board;
        this.moveCount++;
        this.spawnPieceMesh(res.row, col, 'turtle');
        soundManager.playShellTap();
      }
      if (checkConnect4Winner(this.board) === 'turtle') {
        this.status = 'lost';
        this.winningCells = getConnect4WinningCells(this.board);
      } else if (isConnect4BoardFull(this.board)) {
        this.status = 'draw';
      } else {
        this.turn = 'cat';
      }
      this.syncPreviewVisibility();
      this.onNotify();
    }
  }

  public dispose(): void {
    this.group.visible = false;
    this.previewToken.visible = false;
    this.clearRipples();
  }
}
