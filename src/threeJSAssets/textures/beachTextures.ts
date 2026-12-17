import * as THREE from 'three';

export type BoardBiomeId = 'sand' | 'coral' | 'pier' | 'starlight';
export type SandMarkStyle = 'classic' | 'starfish' | 'starlight' | 'swirl';

export interface BoardBiomePalette {
  arenaFill: string;
  arenaEdge: string;
  grooveShadow: string;
  grooveCore: string;
  grooveHighlight: string;
  winGlowOuter: string;
  winGlowMid: string;
  winGlowCore: string;
}

const BIOME_PALETTES: Record<BoardBiomeId, BoardBiomePalette> = {
  sand: {
    arenaFill: 'rgba(235, 198, 134, 0.52)',
    arenaEdge: 'rgba(138, 86, 36, 0.32)',
    grooveShadow: 'rgba(148, 92, 34, 0.52)',
    grooveCore: '#5f3612',
    grooveHighlight: 'rgba(255, 246, 214, 0.88)',
    winGlowOuter: 'rgba(245, 158, 11, 0.52)',
    winGlowMid: '#fbbf24',
    winGlowCore: '#fef3c7',
  },
  coral: {
    arenaFill: 'rgba(249, 206, 178, 0.55)',
    arenaEdge: 'rgba(190, 82, 92, 0.36)',
    grooveShadow: 'rgba(159, 64, 76, 0.48)',
    grooveCore: '#7c2d3a',
    grooveHighlight: 'rgba(255, 241, 242, 0.88)',
    winGlowOuter: 'rgba(251, 113, 133, 0.55)',
    winGlowMid: '#fb7185',
    winGlowCore: '#ffe4e6',
  },
  pier: {
    arenaFill: 'rgba(214, 176, 128, 0.58)',
    arenaEdge: 'rgba(104, 66, 34, 0.42)',
    grooveShadow: 'rgba(84, 52, 24, 0.56)',
    grooveCore: '#45260e',
    grooveHighlight: 'rgba(254, 243, 199, 0.82)',
    winGlowOuter: 'rgba(251, 146, 60, 0.55)',
    winGlowMid: '#f97316',
    winGlowCore: '#ffedd5',
  },
  starlight: {
    arenaFill: 'rgba(104, 134, 174, 0.38)',
    arenaEdge: 'rgba(56, 189, 248, 0.42)',
    grooveShadow: 'rgba(15, 23, 42, 0.65)',
    grooveCore: '#1e3a5f',
    grooveHighlight: 'rgba(186, 230, 253, 0.88)',
    winGlowOuter: 'rgba(34, 211, 238, 0.55)',
    winGlowMid: '#38bdf8',
    winGlowCore: '#e0f2fe',
  },
};

export const BOARD_TEXTURE_SIZE = 1024;
export const BOARD_TEXTURE_PADDING = 64;

/**
 * 1024x1024 dynamic carved-sand canvas texture for the 3x3 beach Tic-Tac-Toe board.
 * Paints 3-layer beveled grooves, compacted sand arena, staggered grid lines,
 * Cat Claw X (3-rake parallel slashes + unlockable styles), Dog Paw O (radial pad + 4 toes),
 * Golden Winning Trench, side-margin score tallies (#11), biome palettes (#76),
 * and destination-out progressive tide wash.
 */
export class DynamicSandBoardTexture {
  readonly canvas: HTMLCanvasElement;
  readonly texture: THREE.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D | null;
  private biome: BoardBiomeId = 'sand';
  private markStyle: SandMarkStyle = 'classic';
  private catScoreTally = 0;
  private dogScoreTally = 0;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = BOARD_TEXTURE_SIZE;
    this.canvas.height = BOARD_TEXTURE_SIZE;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.resetBoard(true);
  }

  getPalette(): BoardBiomePalette {
    return BIOME_PALETTES[this.biome];
  }

  setBiome(biome: BoardBiomeId): void {
    this.biome = biome;
  }

  setMarkStyle(style: SandMarkStyle): void {
    this.markStyle = style;
  }

  setScoreTallies(catWins: number, dogWins: number): void {
    this.catScoreTally = Math.max(0, Math.floor(catWins));
    this.dogScoreTally = Math.max(0, Math.floor(dogWins));
    this.drawSideScoreTallies();
    this.texture.needsUpdate = true;
  }

  /**
   * Direct UV-to-cell mapping guaranteeing zero click offset at any resolution.
   * UV (0,1) is top-left of board canvas (cell 0); UV (1,0) is bottom-right (cell 8).
   */
  getCellFromUV(uv: THREE.Vector2): number | null {
    const px = uv.x * BOARD_TEXTURE_SIZE;
    const py = (1 - uv.y) * BOARD_TEXTURE_SIZE;
    const innerSize = BOARD_TEXTURE_SIZE - BOARD_TEXTURE_PADDING * 2;
    const rx = (px - BOARD_TEXTURE_PADDING) / innerSize;
    const ry = (py - BOARD_TEXTURE_PADDING) / innerSize;
    if (rx < 0 || rx >= 1 || ry < 0 || ry >= 1) {
      return null;
    }
    const col = Math.min(2, Math.max(0, Math.floor(rx * 3)));
    const row = Math.min(2, Math.max(0, Math.floor(ry * 3)));
    return row * 3 + col;
  }

  getCellCenterPx(index: number): { x: number; y: number; cellPx: number } {
    const row = Math.floor(index / 3);
    const col = index % 3;
    const inner = BOARD_TEXTURE_SIZE - BOARD_TEXTURE_PADDING * 2;
    const cellPx = inner / 3;
    return {
      x: BOARD_TEXTURE_PADDING + (col + 0.5) * cellPx,
      y: BOARD_TEXTURE_PADDING + (row + 0.5) * cellPx,
      cellPx,
    };
  }

  clearAll(): void {
    if (!this.ctx) return;
    this.ctx.clearRect(0, 0, BOARD_TEXTURE_SIZE, BOARD_TEXTURE_SIZE);
    this.texture.needsUpdate = true;
  }

  resetBoard(drawGridImmediately = true): void {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.clearRect(0, 0, BOARD_TEXTURE_SIZE, BOARD_TEXTURE_SIZE);
    this.drawCompactedArena();
    if (drawGridImmediately) {
      this.drawGridLines(1);
    }
    this.drawSideScoreTallies();
    this.texture.needsUpdate = true;
  }

  drawCompactedArena(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const pal = this.getPalette();
    const pad = 28;
    const w = BOARD_TEXTURE_SIZE - pad * 2;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(pad, pad, w, w, 58);
    ctx.fillStyle = pal.arenaFill;
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = pal.arenaEdge;
    ctx.stroke();

    // Subtle biome texture motif (planks for pier, shells for coral)
    if (this.biome === 'pier') {
      ctx.strokeStyle = 'rgba(72, 42, 16, 0.14)';
      ctx.lineWidth = 3;
      for (let y = pad + 64; y < BOARD_TEXTURE_SIZE - pad; y += 72) {
        ctx.beginPath();
        ctx.moveTo(pad + 18, y);
        ctx.lineTo(BOARD_TEXTURE_SIZE - pad - 18, y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /**
   * Paints a 3-layer beveled sand groove:
   * (1) displaced berm shadow (+4,+4), (2) dark espresso core (0,0), (3) sunlit rim (-4,-4).
   */
  private strokeBeveledPath(drawFn: (ctx: CanvasRenderingContext2D) => void, width: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const pal = this.getPalette();

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Layer 1: displaced sand berm shadow (+4, +4)
    ctx.save();
    ctx.translate(4, 4);
    ctx.strokeStyle = pal.grooveShadow;
    ctx.lineWidth = width + 5;
    ctx.beginPath();
    drawFn(ctx);
    ctx.stroke();
    ctx.restore();

    // Layer 3: bright sunlit crest (-4, -4)
    ctx.save();
    ctx.translate(-4, -4);
    ctx.strokeStyle = pal.grooveHighlight;
    ctx.lineWidth = width + 3;
    ctx.beginPath();
    drawFn(ctx);
    ctx.stroke();
    ctx.restore();

    // Layer 2: dark espresso carved core (0, 0)
    ctx.strokeStyle = pal.grooveCore;
    ctx.lineWidth = width;
    ctx.beginPath();
    drawFn(ctx);
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Draws the 4 staggered sand-carved Tic-Tac-Toe grid lines with organic wobble.
   * `progress` in [0, 1] animates the 4 lines sequentially.
   */
  drawGridLines(progress = 1): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const p = Math.max(0, Math.min(1, progress));
    const pad = BOARD_TEXTURE_PADDING;
    const inner = BOARD_TEXTURE_SIZE - pad * 2;
    const c1 = pad + inner / 3;
    const c2 = pad + (inner * 2) / 3;
    const end = BOARD_TEXTURE_SIZE - pad;

    const lines: Array<[number, number, number, number, number]> = [
      [c1, pad + 12, c1, end - 12, 7],
      [c2, pad + 12, c2, end - 12, -6],
      [pad + 12, c1, end - 12, c1, 6],
      [pad + 12, c2, end - 12, c2, -7],
    ];

    for (let i = 0; i < lines.length; i++) {
      const segProgress = Math.max(0, Math.min(1, p * 4 - i));
      if (segProgress <= 0) continue;
      const [x0, y0, x1, y1, wobble] = lines[i];
      const cx = (x0 + x1) * 0.5 + (y0 === y1 ? 0 : wobble);
      const cy = (y0 + y1) * 0.5 + (x0 === x1 ? 0 : wobble);
      const ex = x0 + (x1 - x0) * segProgress;
      const ey = y0 + (y1 - y0) * segProgress;

      this.strokeBeveledPath((c) => {
        c.moveTo(x0, y0);
        c.quadraticCurveTo(x0 + (cx - x0) * segProgress, y0 + (cy - y0) * segProgress, ex, ey);
      }, 14);
    }

    this.texture.needsUpdate = true;
  }

  /**
   * Carves Taboon's Cat Claw X (3-rake parallel claw slashes) or unlockable sand mark style.
   */
  drawCatMark(index: number, strokeProgress = 1): void {
    if (!this.ctx) return;
    const { x, y, cellPx } = this.getCellCenterPx(index);
    const r = cellPx * 0.31;
    const p = Math.max(0, Math.min(1, strokeProgress));

    if (this.markStyle === 'starfish') {
      this.strokeBeveledPath((c) => {
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
          c.moveTo(x, y);
          c.lineTo(x + Math.cos(a) * r * p, y + Math.sin(a) * r * p);
        }
      }, 13);
      this.texture.needsUpdate = true;
      return;
    }

    // 3 parallel claw rakes for diagonal 1 (\) then diagonal 2 (/)
    const p1 = Math.min(1, p * 2);
    const p2 = Math.max(0, p * 2 - 1);
    const drawDiagonal = (sign: 1 | -1, prog: number) => {
      if (prog <= 0) return;
      for (const off of [-14, 0, 14]) {
        const perpX = -sign * off * 0.707;
        const perpY = off * 0.707;
        const sx = x - sign * r + perpX;
        const sy = y - r + perpY;
        const ex = sx + sign * r * 2 * prog;
        const ey = sy + r * 2 * prog;
        this.strokeBeveledPath(
          (c) => {
            c.moveTo(sx, sy);
            c.quadraticCurveTo(x + perpX + sign * 6, y + perpY - 6, ex, ey);
          },
          off === 0 ? 10 : 7,
        );
      }
    };
    drawDiagonal(1, p1);
    drawDiagonal(-1, p2);

    if (this.markStyle === 'starlight' && p >= 0.95) {
      const ctx = this.ctx;
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (this.markStyle === 'swirl' && p >= 0.95) {
      this.strokeBeveledPath((c) => {
        c.arc(x, y, r * 0.42, 0, Math.PI * 1.65);
      }, 6);
    }

    this.texture.needsUpdate = true;
  }

  /**
   * Stamps Buster's Dog Paw O: radial-gradient center pad + 4 toe gouges + outer ring.
   */
  drawDogMark(index: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const pal = this.getPalette();
    const { x, y, cellPx } = this.getCellCenterPx(index);
    const r = cellPx * 0.31;

    // Outer circular O paw impression
    this.strokeBeveledPath((c) => {
      c.arc(x, y, r, 0, Math.PI * 2);
    }, 11);

    // Recessed radial-gradient main paw pad
    ctx.save();
    const padY = y + r * 0.14;
    const grad = ctx.createRadialGradient(x - 4, padY - 4, 4, x, padY, r * 0.48);
    grad.addColorStop(0, pal.grooveCore);
    grad.addColorStop(0.75, pal.grooveShadow);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, padY, r * 0.44, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4 toe bean gouges arched above main pad
    const toeAngles = [-2.28, -1.78, -1.36, -0.86];
    for (const a of toeAngles) {
      const tx = x + Math.cos(a) * r * 0.56;
      const ty = y + Math.sin(a) * r * 0.56 + 4;
      ctx.fillStyle = pal.grooveHighlight;
      ctx.beginPath();
      ctx.ellipse(tx - 3, ty - 3, 13, 16, a + Math.PI / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.grooveCore;
      ctx.beginPath();
      ctx.ellipse(tx, ty, 11, 14, a + Math.PI / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    this.texture.needsUpdate = true;
  }

  /**
   * Erases a single cell (used by High-Tide 3-Mark Sliding Variant #75 when oldest mark washes away).
   */
  eraseCell(index: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const { x, y, cellPx } = this.getCellCenterPx(index);
    const r = cellPx * 0.42;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const g = ctx.createRadialGradient(x, y, r * 0.45, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    this.texture.needsUpdate = true;
  }

  /**
   * Carves the glowing 3-layer Golden Winning Trench (30px amber / 18px gold / 9px sunlit).
   */
  drawWinningLine(combo: readonly [number, number, number], progress = 1): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const pal = this.getPalette();
    const start = this.getCellCenterPx(combo[0]);
    const end = this.getCellCenterPx(combo[2]);
    const p = Math.max(0, Math.min(1, progress));
    const ex = start.x + (end.x - start.x) * p;
    const ey = start.y + (end.y - start.y) * p;

    ctx.save();
    ctx.lineCap = 'round';
    const layers: Array<[string, number]> = [
      [pal.winGlowOuter, 30],
      [pal.winGlowMid, 18],
      [pal.winGlowCore, 9],
    ];
    for (const [color, width] of layers) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
    ctx.restore();
    this.texture.needsUpdate = true;
  }

  /**
   * Physical sand-carved score tallies (#11) along the left (Cat) and right (Dog) board margins.
   */
  private drawSideScoreTallies(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const pal = this.getPalette();
    const maxMarks = 15;

    ctx.save();
    ctx.strokeStyle = pal.grooveCore;
    ctx.fillStyle = pal.grooveCore;
    ctx.lineCap = 'round';
    ctx.lineWidth = 4;

    const catCount = Math.min(maxMarks, this.catScoreTally);
    for (let i = 0; i < catCount; i++) {
      const y = 132 + i * 52;
      const isFifth = (i + 1) % 5 === 0;
      ctx.beginPath();
      if (isFifth) {
        ctx.moveTo(22, y - 16);
        ctx.lineTo(48, y + 12);
      } else {
        ctx.moveTo(26, y - 10);
        ctx.lineTo(44, y + 10);
      }
      ctx.stroke();
    }

    const dogCount = Math.min(maxMarks, this.dogScoreTally);
    for (let i = 0; i < dogCount; i++) {
      const y = 132 + i * 52;
      ctx.beginPath();
      ctx.arc(BOARD_TEXTURE_SIZE - 35, y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Progressively erases carved marks from top (oceanward) to bottom (playerward)
   * using destination-out as the tide wave sweeps across the board.
   */
  eraseTideWash(progress: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const clamped = Math.max(0, Math.min(1, progress));
    const washY = clamped * (BOARD_TEXTURE_SIZE + 96);

    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const grad = ctx.createLinearGradient(0, Math.max(0, washY - 96), 0, washY);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, BOARD_TEXTURE_SIZE, washY);
    ctx.restore();

    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
