import { type Player, type BoardState, type WinningLine } from './ticTacToe';
import { soundManager } from '../audio/soundEffects';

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
  progress: number; // 0 to 1
  strokes: ClawStroke[];
}

export interface WaveState {
  active: boolean;
  phase: 'idle' | 'surging' | 'retreating' | 'finished';
  waterY: number; // Front edge of the wave in pixels
  foamHeight: number;
  tideProgress: number; // 0 to 1
}

export interface PawAnimation {
  active: boolean;
  player: Player;
  cellIndex: number;
  progress: number; // 0 to 1
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
}

export interface BoardDrawAnimation {
  active: boolean;
  progress: number; // 0 to 1
}

export class SandCanvasEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width: number = 600;
  private height: number = 600;
  private offscreenSand: HTMLCanvasElement | null = null;
  private wetSandMask: HTMLCanvasElement | null = null;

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

  // Board layout geometry
  public padding: number = 40;
  public cellSize: number = 160;
  public boardLeft: number = 60;
  public boardTop: number = 60;

  // Wetness level across board from wave (0 to 1)
  private sandWetness: number = 0.15;
  private animFrameId: number | null = null;
  private onTideCompleteCallback?: () => void;
  private onMoveAnimCompleteCallback?: () => void;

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

    // Recalculate board grid layout
    const boardDimension = Math.min(w * 0.82, h * 0.82, 520);
    this.cellSize = boardDimension / 3;
    this.boardLeft = (w - boardDimension) / 2;
    this.boardTop = (h - boardDimension) / 2 + 10;

    this.bakeSandTexture();
  }

  /**
   * Pre-renders the textured sand background onto an offscreen canvas
   * with high fidelity grain noise, sun specular glints, and seashell flecks.
   */
  private bakeSandTexture() {
    this.offscreenSand = document.createElement('canvas');
    this.offscreenSand.width = this.width;
    this.offscreenSand.height = this.height;
    const sCtx = this.offscreenSand.getContext('2d');
    if (!sCtx) return;

    // Base beach sand gradient (sunlight angle from upper right)
    const baseGrad = sCtx.createLinearGradient(0, 0, this.width, this.height);
    baseGrad.addColorStop(0, '#f5d89f'); // Sun-warmed golden sand
    baseGrad.addColorStop(0.5, '#eecf90');
    baseGrad.addColorStop(1, '#dfbd7e'); // Rich deeper beach sand
    sCtx.fillStyle = baseGrad;
    sCtx.fillRect(0, 0, this.width, this.height);

    // Sand grain flecks
    const imgData = sCtx.getImageData(0, 0, this.width, this.height);
    const data = imgData.data;
    const totalPixels = this.width * this.height;

    for (let i = 0; i < totalPixels; i++) {
      const idx = i * 4;
      // High frequency grain noise
      const noise = (Math.random() - 0.5) * 22;
      data[idx] = Math.min(255, Math.max(0, data[idx] + noise));
      data[idx + 1] = Math.min(255, Math.max(0, data[idx + 1] + noise * 0.9));
      data[idx + 2] = Math.min(255, Math.max(0, data[idx + 2] + noise * 0.7));

      // Occasional glistening specular sand grain (catches sunlight)
      if (Math.random() < 0.008) {
        data[idx] = 255;
        data[idx + 1] = 250;
        data[idx + 2] = 220;
      }
    }
    sCtx.putImageData(imgData, 0, 0);

    // Subtle crushed seashell flecks (corals, pearlescent whites)
    for (let s = 0; s < 70; s++) {
      const sx = Math.random() * this.width;
      const sy = Math.random() * this.height;
      const shellColor = ['#ffecd9', '#ffe2d4', '#fce7f3', '#fffbeb'][Math.floor(Math.random() * 4)];
      sCtx.fillStyle = shellColor;
      sCtx.beginPath();
      sCtx.ellipse(sx, sy, 1.5 + Math.random() * 2, 1 + Math.random() * 1.5, Math.random() * Math.PI, 0, Math.PI * 2);
      sCtx.fill();
    }
  }

  public setBoardState(board: BoardState, winningLine: WinningLine | null = null) {
    this.board = [...board];
    this.winningLine = winningLine;

    // Generate scratches for new moves
    for (let i = 0; i < 9; i++) {
      const val = board[i];
      if (val && !this.cellScratches[i]) {
        this.cellScratches[i] = this.createCellScratch(i, val);
      } else if (!val) {
        this.cellScratches[i] = null;
      }
    }
    this.requestRender();
  }

  public getCellCoordinates(index: number): { x: number; y: number; centerX: number; centerY: number } {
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

  /**
   * Generates realistic multi-rake claw scratch paths for Cat ("X" claw marks)
   * or Dog (paw print pad + claw drag gouges).
   */
  private createCellScratch(index: number, player: Player): CellScratch {
    const { centerX, centerY } = this.getCellCoordinates(index);
    const radius = this.cellSize * 0.32;
    const strokes: ClawStroke[] = [];

    if (player === 'cat') {
      // Cat: 3 parallel sharp claw scratches on primary slash, 3 on crossing slash
      const clawOffsets = [-10, 0, 10];

      // Slash 1: Top-Left to Bottom-Right
      clawOffsets.forEach((offset) => {
        const perpX = -0.707 * offset;
        const perpY = 0.707 * offset;
        strokes.push({
          width: 4.5,
          depth: 1.0,
          points: [
            { x: centerX - radius + perpX, y: centerY - radius + perpY },
            { x: centerX - radius * 0.3 + perpX + (Math.random() - 0.5) * 4, y: centerY - radius * 0.3 + perpY },
            { x: centerX + radius * 0.4 + perpX, y: centerY + radius * 0.4 + perpY },
            { x: centerX + radius + perpX, y: centerY + radius + perpY },
          ],
        });
      });

      // Slash 2: Top-Right to Bottom-Left
      clawOffsets.forEach((offset) => {
        const perpX = 0.707 * offset;
        const perpY = 0.707 * offset;
        strokes.push({
          width: 4.5,
          depth: 1.0,
          points: [
            { x: centerX + radius + perpX, y: centerY - radius + perpY },
            { x: centerX + radius * 0.3 + perpX + (Math.random() - 0.5) * 4, y: centerY - radius * 0.3 + perpY },
            { x: centerX - radius * 0.4 + perpX, y: centerY + radius * 0.4 + perpY },
            { x: centerX - radius + perpX, y: centerY + radius + perpY },
          ],
        });
      });
    } else {
      // Dog: Rounded carved paw pad + 4 claw scratch digs
      const mainPadRadius = radius * 0.58;
      // Heart/pear shaped main pad
      const mainPoints = [];
      const steps = 18;
      for (let s = 0; s <= steps; s++) {
        const angle = (s / steps) * Math.PI * 2;
        const rMod = 1 + 0.18 * Math.cos(angle * 2);
        mainPoints.push({
          x: centerX + Math.cos(angle) * mainPadRadius * rMod,
          y: centerY + 6 + Math.sin(angle) * mainPadRadius * 0.85 * rMod,
        });
      }
      strokes.push({ width: 7, depth: 1.1, points: mainPoints });

      // 4 toe claws dragging into the sand
      const toeAngles = [-0.75, -0.28, 0.28, 0.75];
      toeAngles.forEach((ang) => {
        const toeBaseX = centerX + Math.sin(ang) * (radius * 0.65);
        const toeBaseY = centerY - Math.cos(ang) * (radius * 0.55);
        const toeTipX = centerX + Math.sin(ang) * (radius * 1.15);
        const toeTipY = centerY - Math.cos(ang) * (radius * 1.05);
        strokes.push({
          width: 5.5,
          depth: 1.0,
          points: [
            { x: toeBaseX, y: toeBaseY },
            { x: (toeBaseX + toeTipX) / 2 + (Math.random() - 0.5) * 3, y: (toeBaseY + toeTipY) / 2 },
            { x: toeTipX, y: toeTipY },
          ],
        });
      });
    }

    return {
      player,
      progress: 1.0,
      strokes,
    };
  }

  /**
   * Spawns sand particles along claw swipe path
   */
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

  /**
   * Start animated claw scratch move
   */
  public triggerMoveAnimation(cellIndex: number, player: Player, onComplete?: () => void) {
    this.onMoveAnimCompleteCallback = onComplete;
    const { centerX, centerY } = this.getCellCoordinates(indexSafe(cellIndex));

    // Position paw entry vector
    const startX = player === 'cat' ? centerX - 120 : centerX + 120;
    const startY = player === 'cat' ? centerY + 140 : centerY - 140;

    this.pawAnim = {
      active: true,
      player,
      cellIndex,
      progress: 0,
      startX,
      startY,
      targetX: centerX,
      targetY: centerY,
    };

    // Prepare scratch ready for progressive reveal
    const scratch = this.createCellScratch(cellIndex, player);
    scratch.progress = 0;
    this.cellScratches[cellIndex] = scratch;

    soundManager.playPawScrape(player === 'cat');
    this.startLoop();
  }

  /**
   * Start initial board grid drawing animation
   */
  public triggerBoardDrawAnimation(onComplete?: () => void) {
    this.boardDrawAnim = {
      active: true,
      progress: 0,
    };
    soundManager.playDrawBoard();
    this.startLoop();
    if (onComplete) {
      setTimeout(onComplete, 850);
    }
  }

  /**
   * Trigger the ocean tide wave that washes away the board and leaves a souvenir
   */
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

  private isRunning: boolean = false;

  public requestRender() {
    if (!this.isRunning) {
      this.draw();
    }
  }

  /**
   * Main animation loop step - active only while animations or particles are ticking
   */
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
    // 1. Update Board Draw Animation
    if (this.boardDrawAnim.active) {
      this.boardDrawAnim.progress += dt * 1.6;
      if (this.boardDrawAnim.progress >= 1) {
        this.boardDrawAnim.progress = 1;
        this.boardDrawAnim.active = false;
      }
    }

    // 2. Update Paw Claw Animation
    if (this.pawAnim && this.pawAnim.active) {
      this.pawAnim.progress += dt * 2.2;
      const scratch = this.cellScratches[this.pawAnim.cellIndex];
      if (scratch) {
        scratch.progress = Math.min(1, this.pawAnim.progress * 1.5);
      }

      // Emit sand particles during claw drag
      if (this.pawAnim.progress > 0.15 && this.pawAnim.progress < 0.85) {
        const currentX = this.pawAnim.startX + (this.pawAnim.targetX - this.pawAnim.startX) * this.pawAnim.progress;
        const currentY = this.pawAnim.startY + (this.pawAnim.targetY - this.pawAnim.startY) * this.pawAnim.progress;
        const dirX = this.pawAnim.targetX - this.pawAnim.startX;
        const dirY = this.pawAnim.targetY - this.pawAnim.startY;
        this.emitSandParticles(currentX, currentY, dirX, dirY, 3);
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

    // 3. Update Sand Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.94;
      p.vy += 0.15; // gravity
      p.life += 1;
      p.alpha = Math.max(0, 1 - p.life / p.maxLife);

      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
      }
    }

    // 4. Update Ocean Tide Wave
    if (this.wave.active) {
      if (this.wave.phase === 'surging') {
        this.wave.waterY += dt * (this.height * 0.95);
        this.wave.tideProgress = Math.min(1, this.wave.waterY / this.height);

        // Smooth out grooves that water passes over
        for (let i = 0; i < 9; i++) {
          const { centerY } = this.getCellCoordinates(i);
          if (this.wave.waterY > centerY - 40) {
            const scratch = this.cellScratches[i];
            if (scratch && scratch.strokes.length > 0) {
              // Fade strokes as water washes over them
              scratch.strokes.forEach((s) => {
                s.depth = Math.max(0, s.depth - dt * 2.8);
              });
            }
          }
        }

        if (this.wave.waterY >= this.height + 60) {
          this.wave.phase = 'retreating';
          this.sandWetness = 0.55; // Sand is now wet and glossy
        }
      } else if (this.wave.phase === 'retreating') {
        this.wave.waterY -= dt * (this.height * 0.85);

        if (this.wave.waterY <= -80) {
          this.wave.phase = 'finished';
          this.wave.active = false;
          // Clear remaining scratches now that tide washed them flat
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

  /**
   * Draw the entire sand beach, board grooves, moves, and wave
   */
  private draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // 1. Draw Textured Sand Background
    if (this.offscreenSand) {
      ctx.drawImage(this.offscreenSand, 0, 0);
    }

    // 2. Draw Wet Sand Darkening Overlay if washed
    if (this.sandWetness > 0.05) {
      ctx.fillStyle = `rgba(80, 50, 15, ${this.sandWetness * 0.35})`;
      ctx.fillRect(0, 0, this.width, this.height);

      // Subtle water sheen highlight
      const sheen = ctx.createLinearGradient(0, 0, this.width, this.height);
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
      sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.0)');
      sheen.addColorStop(1, 'rgba(255, 255, 255, 0.04)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // 3. Draw 3x3 Sand Board Grooves
    this.drawBoardGridGrooves();

    // 4. Draw Carved Moves (Cat claws & Dog paws)
    for (let i = 0; i < 9; i++) {
      const scratch = this.cellScratches[i];
      if (scratch) {
        this.drawScratch(scratch);
      }
    }

    // 5. Draw Winning Line Carve Highlight
    if (this.winningLine && !this.wave.active) {
      this.drawWinningCarve(this.winningLine);
    }

    // 6. Draw Sand Particles
    this.drawParticles();

    // 7. Draw Incoming/Retreating Ocean Tide Wave
    if (this.wave.active) {
      this.drawOceanWave();
    }

    // 8. Draw Animated Paw on Move
    if (this.pawAnim && this.pawAnim.active) {
      this.drawAnimatedPaw(this.pawAnim);
    }
  }

  /**
   * Renders the 3x3 grid lines carved into the sand with realistic depth:
   * Dark shadow groove + Raised sun-facing sand ridge!
   */
  private drawBoardGridGrooves() {
    const ctx = this.ctx;
    const progress = this.boardDrawAnim.active ? this.boardDrawAnim.progress : 1;
    const { boardLeft, boardTop, cellSize } = this;
    const boardSize = cellSize * 3;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const lines = [
      // Vertical line 1
      { x1: boardLeft + cellSize, y1: boardTop, x2: boardLeft + cellSize, y2: boardTop + boardSize },
      // Vertical line 2
      { x1: boardLeft + cellSize * 2, y1: boardTop, x2: boardLeft + cellSize * 2, y2: boardTop + boardSize },
      // Horizontal line 1
      { x1: boardLeft, y1: boardTop + cellSize, x2: boardLeft + boardSize, y2: boardTop + cellSize },
      // Horizontal line 2
      { x1: boardLeft, y1: boardTop + cellSize * 2, x2: boardLeft + boardSize, y2: boardTop + cellSize * 2 },
    ];

    lines.forEach((line, idx) => {
      const lineProgress = Math.min(1, Math.max(0, (progress - idx * 0.2) / 0.4));
      if (lineProgress <= 0) return;

      const currentX2 = line.x1 + (line.x2 - line.x1) * lineProgress;
      const currentY2 = line.y1 + (line.y2 - line.y1) * lineProgress;

      // Pass A: Deep trench shadow (offset down-right)
      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(92, 58, 22, 0.45)';
      ctx.beginPath();
      ctx.moveTo(line.x1 + 2, line.y1 + 2);
      ctx.lineTo(currentX2 + 2, currentY2 + 2);
      ctx.stroke();

      // Pass B: Core carved trench
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(64, 38, 12, 0.85)';
      ctx.beginPath();
      ctx.moveTo(line.x1, line.y1);
      ctx.lineTo(currentX2, currentY2);
      ctx.stroke();

      // Pass C: Raised sand ridge (sunlight highlight on upper-left)
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(255, 244, 185, 0.75)';
      ctx.beginPath();
      ctx.moveTo(line.x1 - 3, line.y1 - 3);
      ctx.lineTo(currentX2 - 3, currentY2 - 3);
      ctx.stroke();
    });

    ctx.restore();
  }

  /**
   * Renders a claw stroke carved into the sand
   */
  private drawScratch(scratch: CellScratch) {
    const ctx = this.ctx;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    scratch.strokes.forEach((stroke) => {
      if (stroke.depth <= 0.05) return;
      const pts = stroke.points;
      if (pts.length < 2) return;

      const ptsToDraw = Math.max(2, Math.floor(pts.length * scratch.progress));

      // 1. Groove shadow (depressed trench)
      ctx.lineWidth = stroke.width * 1.5;
      ctx.strokeStyle = `rgba(85, 52, 20, ${0.45 * stroke.depth})`;
      ctx.beginPath();
      ctx.moveTo(pts[0].x + 2, pts[0].y + 2);
      for (let i = 1; i < ptsToDraw; i++) {
        ctx.lineTo(pts[i].x + 2, pts[i].y + 2);
      }
      ctx.stroke();

      // 2. Core dark groove
      ctx.lineWidth = stroke.width;
      ctx.strokeStyle = `rgba(55, 30, 8, ${0.85 * stroke.depth})`;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < ptsToDraw; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();

      // 3. Raised sand ridge on sunlit edge
      ctx.lineWidth = stroke.width * 0.65;
      ctx.strokeStyle = `rgba(255, 247, 195, ${0.75 * stroke.depth})`;
      ctx.beginPath();
      ctx.moveTo(pts[0].x - 2.5, pts[0].y - 2.5);
      for (let i = 1; i < ptsToDraw; i++) {
        ctx.lineTo(pts[i].x - 2.5, pts[i].y - 2.5);
      }
      ctx.stroke();
    });

    ctx.restore();
  }

  /**
   * Draws a golden glowing sand trench for the winning 3-in-a-row
   */
  private drawWinningCarve(line: WinningLine) {
    const ctx = this.ctx;
    const start = this.getCellCoordinates(line[0]);
    const end = this.getCellCoordinates(line[2]);

    ctx.save();
    ctx.lineCap = 'round';

    // Glowing sand halo
    ctx.lineWidth = 18;
    ctx.strokeStyle = 'rgba(255, 215, 0, 0.35)';
    ctx.beginPath();
    ctx.moveTo(start.centerX, start.centerY);
    ctx.lineTo(end.centerX, end.centerY);
    ctx.stroke();

    // Golden streak
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(255, 235, 120, 0.9)';
    ctx.beginPath();
    ctx.moveTo(start.centerX, start.centerY);
    ctx.lineTo(end.centerX, end.centerY);
    ctx.stroke();

    ctx.restore();
  }

  private drawParticles() {
    const ctx = this.ctx;
    ctx.save();
    for (const p of this.particles) {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Renders the animated Cat or Dog paw sweeping down and clawing into the sand
   */
  private drawAnimatedPaw(anim: PawAnimation) {
    const ctx = this.ctx;
    const { player, progress, startX, startY, targetX, targetY } = anim;

    // Paw trajectory interpolation with bounce/strike curve
    const currentX = startX + (targetX - startX) * progress;
    // Parabolic arc: paw lifts then strikes down
    const strikeArc = Math.sin(progress * Math.PI) * -35;
    const currentY = startY + (targetY - startY) * progress + strikeArc;

    ctx.save();
    ctx.translate(currentX, currentY);

    if (player === 'cat') {
      // Feline Cat Paw (warm ginger/orange tabby with white mitt, cute pink toe pads, sharp claws)
      ctx.rotate(-0.25 + Math.sin(progress * Math.PI) * 0.4);

      // Main paw limb
      ctx.fillStyle = '#ea8535'; // Ginger tabby fur
      ctx.beginPath();
      ctx.ellipse(0, 20, 26, 40, 0, 0, Math.PI * 2);
      ctx.fill();

      // White paw tip / mitten
      ctx.fillStyle = '#fff5ed';
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 24, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3 Claws extending out when striking!
      const clawExtend = Math.sin(Math.min(1, progress * 1.5) * Math.PI) * 12;
      ctx.fillStyle = '#fafafa';
      ctx.strokeStyle = '#b89260';
      ctx.lineWidth = 1;

      [-10, 0, 10].forEach((cx) => {
        ctx.beginPath();
        ctx.moveTo(cx - 2, -18);
        ctx.quadraticCurveTo(cx, -18 - clawExtend, cx + 2, -18);
        ctx.fill();
        ctx.stroke();
      });

      // Soft pink paw pads
      ctx.fillStyle = '#fca5a5';
      ctx.beginPath();
      ctx.ellipse(0, 2, 8, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Toe pads
      [-10, -3, 4, 11].forEach((tx, i) => {
        ctx.beginPath();
        ctx.ellipse(tx, -10 + (i === 1 || i === 2 ? -2 : 1), 4, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    } else {
      // Sturdy Dog Paw (golden retriever / beagle brown fur with dark pads and sturdy blunt claws)
      ctx.rotate(0.3 - Math.sin(progress * Math.PI) * 0.4);

      // Dog arm/limb
      ctx.fillStyle = '#925828';
      ctx.beginPath();
      ctx.ellipse(0, -25, 32, 45, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dog paw body
      ctx.fillStyle = '#c88746';
      ctx.beginPath();
      ctx.ellipse(0, 0, 28, 28, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tough black paw pad
      ctx.fillStyle = '#2b2118';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dog toe pads
      [-12, -4, 4, 12].forEach((tx) => {
        ctx.beginPath();
        ctx.ellipse(tx, 13, 5, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      });

      // 4 dog claws
      ctx.fillStyle = '#1e1610';
      [-12, -4, 4, 12].forEach((tx) => {
        ctx.beginPath();
        ctx.moveTo(tx - 2, 18);
        ctx.lineTo(tx, 26);
        ctx.lineTo(tx + 2, 18);
        ctx.fill();
      });
    }

    ctx.restore();
  }

  /**
   * Renders the dynamic ocean wave washing across the beach:
   * Turquoise sea body, glistening caustic streaks, and a frothy bubbly white foam crest!
   */
  private drawOceanWave() {
    const ctx = this.ctx;
    const { waterY, foamHeight } = this.wave;

    ctx.save();

    // Ocean water body gradient
    const seaGrad = ctx.createLinearGradient(0, 0, 0, waterY);
    seaGrad.addColorStop(0, 'rgba(12, 110, 168, 0.88)');
    seaGrad.addColorStop(0.65, 'rgba(32, 164, 214, 0.75)');
    seaGrad.addColorStop(0.92, 'rgba(72, 210, 230, 0.65)');
    seaGrad.addColorStop(1, 'rgba(180, 240, 250, 0.45)');

    ctx.fillStyle = seaGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(this.width, 0);

    // Wavy leading edge
    const wavePoints: { x: number; y: number }[] = [];
    const segments = 24;
    for (let i = 0; i <= segments; i++) {
      const wx = (i / segments) * this.width;
      const waveOffset = Math.sin(i * 0.8 + performance.now() * 0.005) * 14 +
                         Math.cos(i * 1.5 + performance.now() * 0.003) * 8;
      const wy = waterY + waveOffset;
      wavePoints.push({ x: wx, y: wy });
      ctx.lineTo(wx, wy);
    }
    ctx.lineTo(this.width, 0);
    ctx.closePath();
    ctx.fill();

    // Foamy bubbly wave crest
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.strokeStyle = 'rgba(235, 250, 255, 0.9)';
    ctx.lineWidth = 4;

    for (const pt of wavePoints) {
      // Clustered foam bubbles along the wave front
      ctx.beginPath();
      ctx.arc(pt.x, pt.y - 2, 8 + Math.sin(pt.x) * 4, 0, Math.PI * 2);
      ctx.fill();

      // Trailing foam spray
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.beginPath();
      ctx.arc(pt.x + (Math.sin(pt.x * 2) * 8), pt.y - 12 - Math.random() * 8, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function indexSafe(idx: number): number {
  return Math.max(0, Math.min(8, idx));
}
