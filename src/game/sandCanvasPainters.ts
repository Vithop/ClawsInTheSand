import { type Player, type WinningLine } from './ticTacToe';
import { type CellScratch, type ClawStroke, type PawAnimation, type WaveState } from './sandCanvas';

/**
 * Generates realistic multi-rake claw scratch paths for Cat ("X" claw marks)
 * or Dog (paw print pad + claw drag gouges).
 */
export function buildCellScratchStrokes(
  centerX: number,
  centerY: number,
  cellSize: number,
  player: Player
): CellScratch {
  const radius = cellSize * 0.32;
  const strokes: ClawStroke[] = [];

  if (player === 'cat') {
    const clawOffsets = [-10, 0, 10];
    clawOffsets.forEach((offset) => {
      const perpX = -0.707 * offset;
      const perpY = 0.707 * offset;
      strokes.push({
        width: 4.5,
        depth: 1.0,
        points: [
          { x: centerX - radius + perpX, y: centerY - radius + perpY },
          {
            x: centerX - radius * 0.3 + perpX + (Math.random() - 0.5) * 4,
            y: centerY - radius * 0.3 + perpY,
          },
          { x: centerX + radius * 0.4 + perpX, y: centerY + radius * 0.4 + perpY },
          { x: centerX + radius + perpX, y: centerY + radius + perpY },
        ],
      });
    });

    clawOffsets.forEach((offset) => {
      const perpX = 0.707 * offset;
      const perpY = 0.707 * offset;
      strokes.push({
        width: 4.5,
        depth: 1.0,
        points: [
          { x: centerX + radius + perpX, y: centerY - radius + perpY },
          {
            x: centerX + radius * 0.3 + perpX + (Math.random() - 0.5) * 4,
            y: centerY - radius * 0.3 + perpY,
          },
          { x: centerX - radius * 0.4 + perpX, y: centerY + radius * 0.4 + perpY },
          { x: centerX - radius + perpX, y: centerY + radius + perpY },
        ],
      });
    });
  } else {
    const mainPadRadius = radius * 0.58;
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
          {
            x: (toeBaseX + toeTipX) / 2 + (Math.random() - 0.5) * 3,
            y: (toeBaseY + toeTipY) / 2,
          },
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

export function paintAnimatedPaw2D(ctx: CanvasRenderingContext2D, anim: PawAnimation) {
  const { player, progress, startX, startY, targetX, targetY } = anim;
  const currentX = startX + (targetX - startX) * progress;
  const strikeArc = Math.sin(progress * Math.PI) * -35;
  const currentY = startY + (targetY - startY) * progress + strikeArc;

  ctx.save();
  ctx.translate(currentX, currentY);

  if (player === 'cat') {
    ctx.rotate(-0.25 + Math.sin(progress * Math.PI) * 0.4);
    ctx.fillStyle = '#ea8535';
    ctx.beginPath();
    ctx.ellipse(0, 20, 26, 40, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff5ed';
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 24, 0, 0, Math.PI * 2);
    ctx.fill();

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

    ctx.fillStyle = '#fca5a5';
    ctx.beginPath();
    ctx.ellipse(0, 2, 8, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    [-10, -3, 4, 11].forEach((tx, i) => {
      ctx.beginPath();
      ctx.ellipse(tx, -10 + (i === 1 || i === 2 ? -2 : 1), 4, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  } else {
    ctx.rotate(0.3 - Math.sin(progress * Math.PI) * 0.4);
    ctx.fillStyle = '#925828';
    ctx.beginPath();
    ctx.ellipse(0, -25, 32, 45, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#c88746';
    ctx.beginPath();
    ctx.ellipse(0, 0, 28, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2b2118';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    [-12, -4, 4, 12].forEach((tx) => {
      ctx.beginPath();
      ctx.ellipse(tx, 13, 5, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    });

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

export function paintOceanWave2D(ctx: CanvasRenderingContext2D, width: number, wave: WaveState) {
  const { waterY } = wave;
  ctx.save();

  const seaGrad = ctx.createLinearGradient(0, 0, 0, waterY);
  seaGrad.addColorStop(0, 'rgba(12, 110, 168, 0.88)');
  seaGrad.addColorStop(0.65, 'rgba(32, 164, 214, 0.75)');
  seaGrad.addColorStop(0.92, 'rgba(72, 210, 230, 0.65)');
  seaGrad.addColorStop(1, 'rgba(180, 240, 250, 0.45)');

  ctx.fillStyle = seaGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(width, 0);

  const wavePoints: { x: number; y: number }[] = [];
  const segments = 24;
  for (let i = 0; i <= segments; i++) {
    const wx = (i / segments) * width;
    const waveOffset =
      Math.sin(i * 0.8 + performance.now() * 0.005) * 14 +
      Math.cos(i * 1.5 + performance.now() * 0.003) * 8;
    const wy = waterY + waveOffset;
    wavePoints.push({ x: wx, y: wy });
    ctx.lineTo(wx, wy);
  }
  ctx.lineTo(width, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.strokeStyle = 'rgba(235, 250, 255, 0.9)';
  ctx.lineWidth = 4;

  for (const pt of wavePoints) {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y - 2, 8 + Math.sin(pt.x) * 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.arc(pt.x + Math.sin(pt.x * 2) * 8, pt.y - 12 - Math.random() * 8, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function paintWinningCarve2D(
  ctx: CanvasRenderingContext2D,
  line: WinningLine,
  getCoords: (idx: number) => { centerX: number; centerY: number }
) {
  const start = getCoords(line[0]);
  const end = getCoords(line[2]);

  ctx.save();
  ctx.lineCap = 'round';

  ctx.lineWidth = 18;
  ctx.strokeStyle = 'rgba(255, 215, 0, 0.35)';
  ctx.beginPath();
  ctx.moveTo(start.centerX, start.centerY);
  ctx.lineTo(end.centerX, end.centerY);
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(255, 235, 120, 0.9)';
  ctx.beginPath();
  ctx.moveTo(start.centerX, start.centerY);
  ctx.lineTo(end.centerX, end.centerY);
  ctx.stroke();

  ctx.restore();
}

export function paintBoardGridGrooves2D(
  ctx: CanvasRenderingContext2D,
  boardLeft: number,
  boardTop: number,
  cellSize: number,
  progress: number
) {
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

export function paintScratch2D(ctx: CanvasRenderingContext2D, scratch: CellScratch) {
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
