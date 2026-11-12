import { type Player, type BoardState, type WinningLine } from './ticTacToe';
import { soundManager } from '../audio/soundEffects';
import {
  buildCellScratchStrokes,
  paintAnimatedPaw2D,
  paintOceanWave2D,
  paintWinningCarve2D,
} from './sandCanvasPainters';

export interface SandParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface ClawStroke {
  points: { x: number; y: number }[];
  width: number;
  depth: number;
}

export interface CellScratch {
  player: Player;
  progress: number;
  strokes: ClawStroke[];
}

export interface WaveState {
  active: boolean;
  phase: 'idle' | 'surging' | 'retreating' | 'finished';
  waterY: number;
  foamHeight: number;
  tideProgress: number;
}

export interface PawAnimation {
  active: boolean;
  player: Player;
  cellIndex: number;
  progress: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
}

export interface BoardDrawAnimation {
  active: boolean;
  progress: number;
}

export class SandCanvasEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width: number = 600;
  private height: number = 600;
  private offscreenSand: HTMLCanvasElement | null = null;

  private board: BoardState = Array(9).fill(null);
  private cellScratches: (CellScratch | null)[] = Array(9).fill(null);
  private particles: SandParticle[] = [];
  private winningLine: WinningLine | null = null;

  public pawAnim: PawAnimation | null = null;
  public wave: WaveState = {
    active: false,
    phase: 'idle',
    waterY: -100,
    foamHeight: 45,
    tideProgress: 0,
  };
  public boardDrawAnim: BoardDrawAnimation = { active: false, progress: 1 };

  public padding: number = 40;
  public cellSize: number = 160;
  public boardLeft: number = 60;
  public boardTop: number = 60;

  private sandWetness: number = 0.15;
  private animFrameId: number | null = null;
  private onTideCompleteCallback?: () => void;
  private onMoveAnimCompleteCallback?: () => void;
  private isRunning: boolean = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not get 2d canvas context');
    this.ctx = context;
    this.resize(canvas.clientWidth || 600, canvas.clientHeight || 600);
    this.bakeSandTexture();
  }

  public resize(w: number, h: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.canvas.width = w * dpr;
    this.canvas.height = h * dpr;
    this.ctx.resetTransform?.();
    this.ctx.scale(dpr, dpr);

    const boardDimension = Math.min(w * 0.82, h * 0.82, 520);
    this.cellSize = boardDimension / 3;
    this.boardLeft = (w - boardDimension) / 2;
    this.boardTop = (h - boardDimension) / 2 + 10;

    this.bakeSandTexture();
  }

  private bakeSandTexture() {
    this.offscreenSand = document.createElement('canvas');
    this.offscreenSand.width = this.width;
    this.offscreenSand.height = this.height;
    const sCtx = this.offscreenSand.getContext('2d');
    if (!sCtx) return;

    const baseGrad = sCtx.createLinearGradient(0, 0, this.width, this.height);
    baseGrad.addColorStop(0, '#f5d89f');
    baseGrad.addColorStop(0.5, '#eecf90');
    baseGrad.addColorStop(1, '#dfbd7e');
    sCtx.fillStyle = baseGrad;
    sCtx.fillRect(0, 0, this.width, this.height);

    const imgData = sCtx.getImageData(0, 0, this.width, this.height);
    const data = imgData.data;
    const totalPixels = this.width * this.height;

    for (let i = 0; i < totalPixels; i++) {
      const idx = i * 4;
      const noise = (Math.random() - 0.5) * 22;
      data[idx] = Math.min(255, Math.max(0, data[idx] + noise));
      data[idx + 1] = Math.min(255, Math.max(0, data[idx + 1] + noise * 0.9));
      data[idx + 2] = Math.min(255, Math.max(0, data[idx + 2] + noise * 0.7));

      if (Math.random() < 0.008) {
        data[idx] = 255;
        data[idx + 1] = 250;
        data[idx + 2] = 220;
      }
    }
    sCtx.putImageData(imgData, 0, 0);

    for (let s = 0; s < 70; s++) {
      const sx = Math.random() * this.width;
      const sy = Math.random() * this.height;
      const shellColor = ['#ffecd9', '#ffe2d4', '#fce7f3', '#fffbeb'][Math.floor(Math.random() * 4)];
      sCtx.fillStyle = shellColor;
      sCtx.beginPath();
      sCtx.ellipse(
        sx,
        sy,
        1.5 + Math.random() * 2,
        1 + Math.random() * 1.5,
        Math.random() * Math.PI,
        0,
        Math.PI * 2
      );
      sCtx.fill();
    }
  }

  public setBoardState(board: BoardState, winningLine: WinningLine | null = null) {
    this.board = [...board];
    this.winningLine = winningLine;

    for (let i = 0; i < 9; i++) {
      const val = board[i];
      if (val && !this.cellScratches[i]) {
        const { centerX, centerY } = this.getCellCoordinates(i);
        this.cellScratches[i] = buildCellScratchStrokes(centerX, centerY, this.cellSize, val);
      } else if (!val) {
        this.cellScratches[i] = null;
      }
    }
    this.requestRender();
  }

  public getCellCoordinates(index: number): {
    x: number;
    y: number;
    centerX: number;
    centerY: number;
  } {
    const row = Math.floor(index / 3);
    const col = index % 3;
    const x = this.boardLeft + col * this.cellSize;
    const y = this.boardTop + row * this.cellSize;
    return {
      x,
      y,
      centerX: x + this.cellSize / 2,
      centerY: y + this.cellSize / 2,
    };
  }

  public getCellAtPoint(px: number, py: number): number | null {
    for (let i = 0; i < 9; i++) {
      const { x, y } = this.getCellCoordinates(i);
      if (px >= x && px <= x + this.cellSize && py >= y && py <= y + this.cellSize) {
        return i;
      }
    }
    return null;
  }

  public emitSandParticles(x: number, y: number, dirX: number, dirY: number, count: number = 18) {
    for (let i = 0; i < count; i++) {
      const speed = 1.5 + Math.random() * 4.5;
      const spread = (Math.random() - 0.5) * 1.6;
      const angle = Math.atan2(dirY, dirX) + spread;
      const colors = ['#dfb872', '#c99f57', '#ebd196', '#9c733a', '#fffae0'];

      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed + 0.5,
        size: 1.5 + Math.random() * 2.5,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 0.95,
        life: 0,
        maxLife: 25 + Math.random() * 20,
      });
    }
  }

  public triggerMoveAnimation(cellIndex: number, player: Player, onComplete?: () => void) {
    this.onMoveAnimCompleteCallback = onComplete;
    const safeIdx = Math.max(0, Math.min(8, cellIndex));
    const { centerX, centerY } = this.getCellCoordinates(safeIdx);

    const startX = player === 'cat' ? centerX - 120 : centerX + 120;
    const startY = player === 'cat' ? centerY + 140 : centerY - 140;

    this.pawAnim = {
      active: true,
      player,
      cellIndex: safeIdx,
      progress: 0,
      startX,
      startY,
      targetX: centerX,
      targetY: centerY,
    };

    const scratch = buildCellScratchStrokes(centerX, centerY, this.cellSize, player);
    scratch.progress = 0;
    this.cellScratches[safeIdx] = scratch;

    soundManager.playPawScrape(player === 'cat');
    this.startLoop();
  }

  public triggerBoardDrawAnimation(onComplete?: () => void) {
    this.boardDrawAnim = { active: true, progress: 0 };
    soundManager.playDrawBoard();
    this.startLoop();
    if (onComplete) {
      setTimeout(onComplete, 850);
    }
  }

  public triggerTideWash(onComplete?: () => void) {
    this.onTideCompleteCallback = onComplete;
    this.wave = {
      active: true,
      phase: 'surging',
      waterY: -100,
      foamHeight: 50,
      tideProgress: 0,
    };
    soundManager.playTideWave();
    this.startLoop();
  }

  public requestRender() {
    if (!this.isRunning) {
      this.draw();
    }
  }

  public startLoop() {
    if (this.isRunning) return;
    this.isRunning = true;

    let lastTime = performance.now();
    const render = (now: number) => {
      if (!this.isRunning) return;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      this.update(dt);
      this.draw();

      const hasActiveWork =
        this.boardDrawAnim.active ||
        (this.pawAnim && this.pawAnim.active) ||
        this.particles.length > 0 ||
        this.wave.active;

      if (hasActiveWork) {
        this.animFrameId = requestAnimationFrame(render);
      } else {
        this.isRunning = false;
        this.animFrameId = null;
      }
    };

    this.animFrameId = requestAnimationFrame(render);
  }

  public wakeLoop() {
    this.startLoop();
  }

  public stopLoop() {
    this.isRunning = false;
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
  }

  private update(dt: number) {
    if (this.boardDrawAnim.active) {
      this.boardDrawAnim.progress += dt * 1.6;
      if (this.boardDrawAnim.progress >= 1) {
        this.boardDrawAnim.progress = 1;
        this.boardDrawAnim.active = false;
      }
    }

    if (this.pawAnim && this.pawAnim.active) {
      this.pawAnim.progress += dt * 2.2;
      const scratch = this.cellScratches[this.pawAnim.cellIndex];
      if (scratch) {
        scratch.progress = Math.min(1, this.pawAnim.progress * 1.5);
      }

      if (this.pawAnim.progress > 0.15 && this.pawAnim.progress < 0.85) {
        const currentX =
          this.pawAnim.startX + (this.pawAnim.targetX - this.pawAnim.startX) * this.pawAnim.progress;
        const currentY =
          this.pawAnim.startY + (this.pawAnim.targetY - this.pawAnim.startY) * this.pawAnim.progress;
        this.emitSandParticles(
          currentX,
          currentY,
          this.pawAnim.targetX - this.pawAnim.startX,
          this.pawAnim.targetY - this.pawAnim.startY,
          3
        );
      }

      if (this.pawAnim.progress >= 1) {
        this.pawAnim.active = false;
        this.pawAnim = null;
        if (this.onMoveAnimCompleteCallback) {
          const cb = this.onMoveAnimCompleteCallback;
          this.onMoveAnimCompleteCallback = undefined;
          cb();
        }
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.94;
      p.vy += 0.15;
      p.life += 1;
      p.alpha = Math.max(0, 1 - p.life / p.maxLife);
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
      }
    }

    if (this.wave.active) {
      if (this.wave.phase === 'surging') {
        this.wave.waterY += dt * (this.height * 0.95);
        this.wave.tideProgress = Math.min(1, this.wave.waterY / this.height);

        for (let i = 0; i < 9; i++) {
          const { centerY } = this.getCellCoordinates(i);
          if (this.wave.waterY > centerY - 40) {
            const scratch = this.cellScratches[i];
            if (scratch) {
              scratch.strokes.forEach((s) => {
                s.depth = Math.max(0, s.depth - dt * 2.8);
              });
            }
          }
        }

        if (this.wave.waterY >= this.height + 60) {
          this.wave.phase = 'retreating';
          this.sandWetness = 0.55;
        }
      } else if (this.wave.phase === 'retreating') {
        this.wave.waterY -= dt * (this.height * 0.85);
        if (this.wave.waterY <= -80) {
          this.wave.phase = 'finished';
          this.wave.active = false;
          this.cellScratches = Array(9).fill(null);
          if (this.onTideCompleteCallback) {
            const cb = this.onTideCompleteCallback;
            this.onTideCompleteCallback = undefined;
            cb();
          }
        }
      }
    }
  }

  private draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    if (this.offscreenSand) {
      ctx.drawImage(this.offscreenSand, 0, 0);
    }

    if (this.sandWetness > 0.05) {
      ctx.fillStyle = `rgba(80, 50, 15, ${this.sandWetness * 0.35})`;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    this.drawBoardGridGrooves();

    for (let i = 0; i < 9; i++) {
      const scratch = this.cellScratches[i];
      if (scratch) {
        this.drawScratch(scratch);
      }
    }

    if (this.winningLine && !this.wave.active) {
      paintWinningCarve2D(ctx, this.winningLine, (idx) => this.getCellCoordinates(idx));
    }

    ctx.save();
    for (const p of this.particles) {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (this.wave.active) {
      paintOceanWave2D(ctx, this.width, this.wave);
    }

    if (this.pawAnim && this.pawAnim.active) {
      paintAnimatedPaw2D(ctx, this.pawAnim);
    }
  }

  private drawBoardGridGrooves() {
    const ctx = this.ctx;
    const progress = this.boardDrawAnim.active ? this.boardDrawAnim.progress : 1;
    const { boardLeft, boardTop, cellSize } = this;
    const boardSize = cellSize * 3;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const lines = [
      { x1: boardLeft + cellSize, y1: boardTop, x2: boardLeft + cellSize, y2: boardTop + boardSize },
      {
        x1: boardLeft + cellSize * 2,
        y1: boardTop,
        x2: boardLeft + cellSize * 2,
        y2: boardTop + boardSize,
      },
      { x1: boardLeft, y1: boardTop + cellSize, x2: boardLeft + boardSize, y2: boardTop + cellSize },
      {
        x1: boardLeft,
        y1: boardTop + cellSize * 2,
        x2: boardLeft + boardSize,
        y2: boardTop + cellSize * 2,
      },
    ];

    lines.forEach((line, idx) => {
      const lineProgress = Math.min(1, Math.max(0, (progress - idx * 0.2) / 0.4));
      if (lineProgress <= 0) return;

      const currentX2 = line.x1 + (line.x2 - line.x1) * lineProgress;
      const currentY2 = line.y1 + (line.y2 - line.y1) * lineProgress;

      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(92, 58, 22, 0.45)';
      ctx.beginPath();
      ctx.moveTo(line.x1 + 2, line.y1 + 2);
      ctx.lineTo(currentX2 + 2, currentY2 + 2);
      ctx.stroke();

      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(64, 38, 12, 0.85)';
      ctx.beginPath();
      ctx.moveTo(line.x1, line.y1);
      ctx.lineTo(currentX2, currentY2);
      ctx.stroke();

      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(255, 244, 185, 0.75)';
      ctx.beginPath();
      ctx.moveTo(line.x1 - 3, line.y1 - 3);
      ctx.lineTo(currentX2 - 3, currentY2 - 3);
      ctx.stroke();
    });

    ctx.restore();
  }

  private drawScratch(scratch: CellScratch) {
    const ctx = this.ctx;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    scratch.strokes.forEach((stroke) => {
      if (stroke.depth <= 0.05 || stroke.points.length < 2) return;
      const pts = stroke.points;
      const ptsToDraw = Math.max(2, Math.floor(pts.length * scratch.progress));

      ctx.lineWidth = stroke.width * 1.5;
      ctx.strokeStyle = `rgba(85, 52, 20, ${0.45 * stroke.depth})`;
      ctx.beginPath();
      ctx.moveTo(pts[0].x + 2, pts[0].y + 2);
      for (let i = 1; i < ptsToDraw; i++) ctx.lineTo(pts[i].x + 2, pts[i].y + 2);
      ctx.stroke();

      ctx.lineWidth = stroke.width;
      ctx.strokeStyle = `rgba(55, 30, 8, ${0.85 * stroke.depth})`;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < ptsToDraw; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();

      ctx.lineWidth = stroke.width * 0.65;
      ctx.strokeStyle = `rgba(255, 247, 195, ${0.75 * stroke.depth})`;
      ctx.beginPath();
      ctx.moveTo(pts[0].x - 2.5, pts[0].y - 2.5);
      for (let i = 1; i < ptsToDraw; i++) ctx.lineTo(pts[i].x - 2.5, pts[i].y - 2.5);
      ctx.stroke();
    });

    ctx.restore();
  }
}
