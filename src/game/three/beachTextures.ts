import * as THREE from 'three';

/**
 * Creates a high-fidelity procedural sand color and bump texture.
 */
export function createSandTexture(size = 1024): {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  // 1. Color Map
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const baseGrad = cCtx.createLinearGradient(0, 0, size, size);
  baseGrad.addColorStop(0, '#f8e0ab'); // Sunny warm beach sand
  baseGrad.addColorStop(0.5, '#eed096');
  baseGrad.addColorStop(1, '#e2bf80');
  cCtx.fillStyle = baseGrad;
  cCtx.fillRect(0, 0, size, size);

  // Micro-granular sand flecks
  const imgData = cCtx.getImageData(0, 0, size, size);
  const data = imgData.data;
  const count = size * size;

  for (let i = 0; i < count; i++) {
    const idx = i * 4;
    const noise = (Math.random() - 0.5) * 18;
    data[idx] = Math.min(255, Math.max(0, data[idx] + noise));
    data[idx + 1] = Math.min(255, Math.max(0, data[idx + 1] + noise * 0.85));
    data[idx + 2] = Math.min(255, Math.max(0, data[idx + 2] + noise * 0.65));

    // Specular golden quartz glints
    if (Math.random() < 0.005) {
      data[idx] = 255;
      data[idx + 1] = 252;
      data[idx + 2] = 225;
    }
  }
  cCtx.putImageData(imgData, 0, 0);

  // Scattered tiny seashell crumbs
  for (let s = 0; s < 120; s++) {
    const sx = Math.random() * size;
    const sy = Math.random() * size;
    cCtx.fillStyle = ['#ffecd9', '#ffe2d4', '#fed7aa', '#fdf4ff'][Math.floor(Math.random() * 4)];
    cCtx.beginPath();
    cCtx.ellipse(
      sx,
      sy,
      1.2 + Math.random() * 2,
      0.8 + Math.random() * 1.5,
      Math.random() * Math.PI,
      0,
      Math.PI * 2
    );
    cCtx.fill();
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.repeat.set(4, 4);
  colorMap.colorSpace = THREE.SRGBColorSpace;

  // 2. Bump Map for sand micro-relief
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  const bImg = bCtx.getImageData(0, 0, 512, 512);
  const bData = bImg.data;
  for (let i = 0; i < 512 * 512; i++) {
    const idx = i * 4;
    const val = 128 + (Math.random() - 0.5) * 50;
    bData[idx] = val;
    bData[idx + 1] = val;
    bData[idx + 2] = val;
  }
  bCtx.putImageData(bImg, 0, 0);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(8, 8);

  return { colorMap, bumpMap };
}

/**
 * Deterministic 2D hash in [0, 1) for seamless periodic procedural textures.
 */
function hash2D(ix: number, iy: number, period: number, seed: number): number {
  const wx = ((ix % period) + period) % period;
  const wy = ((iy % period) + period) % period;
  let h = (wx * 374761393 + wy * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Seamless periodic 2D value noise in [0, 1].
 */
function periodicValueNoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const n00 = hash2D(ix, iy, period, seed);
  const n10 = hash2D(ix + 1, iy, period, seed);
  const n01 = hash2D(ix, iy + 1, period, seed);
  const n11 = hash2D(ix + 1, iy + 1, period, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

/**
 * Seamless periodic Voronoi edge distance (d2 - d1) for lacy foam webs.
 */
function periodicVoronoiEdge(u: number, v: number, cells: number, seed: number): number {
  const gx = u * cells;
  const gy = v * cells;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);

  let d1 = 99.0;
  let d2 = 99.0;

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx;
      const cy = iy + dy;
      const px = cx + 0.15 + 0.7 * hash2D(cx, cy, cells, seed);
      const py = cy + 0.15 + 0.7 * hash2D(cx, cy, cells, seed + 17);
      const distX = px - gx;
      const distY = py - gy;
      const dist = Math.sqrt(distX * distX + distY * distY);
      if (dist < d1) {
        d2 = d1;
        d1 = dist;
      } else if (dist < d2) {
        d2 = dist;
      }
    }
  }

  return d2 - d1;
}

/**
 * Creates a tileable RGB procedural foam noise texture:
 * - R: Cellular/Voronoi lacy foam web (bright cell borders, dark bubble interiors)
 * - G: Fine micro-bubble speckle for edge breakup
 * - B: Soft low-frequency cloud mask for organic trail dissipation
 */
export function createFoamNoiseTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      // R: Two-octave lacy Voronoi web
      const edgePrimary = periodicVoronoiEdge(u, v, 8, 101);
      const edgeSecondary = periodicVoronoiEdge(u + 0.37, v + 0.61, 16, 211);
      const web1 = 1.0 - Math.min(1.0, Math.max(0.0, (edgePrimary - 0.015) / 0.16));
      const web2 = 1.0 - Math.min(1.0, Math.max(0.0, (edgeSecondary - 0.01) / 0.18));
      const lacyWeb = Math.min(1.0, web1 * 0.78 + web2 * 0.42);

      // G: Fine micro-bubble speckle
      const n1 = periodicValueNoise(u, v, 24, 307);
      const n2 = periodicValueNoise(u, v, 48, 409);
      const speckle = Math.min(1.0, Math.max(0.0, n1 * 0.6 + n2 * 0.4));

      // B: Soft low-frequency cloud mask for dissipation
      const c1 = periodicValueNoise(u, v, 4, 503);
      const c2 = periodicValueNoise(u, v, 8, 607);
      const cloudMask = Math.min(1.0, Math.max(0.0, c1 * 0.68 + c2 * 0.32));

      data[idx] = Math.round(lacyWeb * 255);
      data[idx + 1] = Math.round(speckle * 255);
      data[idx + 2] = Math.round(cloudMask * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Creates dynamic canvas texture for the 3x3 sand board lines and claw scratches
 */
export class DynamicSandBoardTexture {
  public static readonly PADDING = 64;
  public static readonly SIZE = 1024;

  public canvas: HTMLCanvasElement;
  public ctx: CanvasRenderingContext2D;
  public texture: THREE.CanvasTexture;
  public size = DynamicSandBoardTexture.SIZE;
  public hoveredCell: number | null = null;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.size;
    this.canvas.height = this.size;
    this.ctx = this.canvas.getContext('2d')!;
    this.clear();

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
  }

  public clear() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.size, this.size);

    // 1. Draw smoothed, compacted sand play arena so the board is beautifully visible on the beach
    const pad = DynamicSandBoardTexture.PADDING - 16;
    const arenaSize = this.size - pad * 2;
    const radius = 24;

    ctx.save();
    // Warm compacted sand base
    ctx.beginPath();
    ctx.roundRect(pad, pad, arenaSize, arenaSize, radius);
    ctx.fillStyle = '#e5c486';
    ctx.fill();

    // Subtle grain texture
    ctx.fillStyle = 'rgba(120, 53, 15, 0.05)';
    for (let i = 0; i < 400; i++) {
      const gx = pad + Math.random() * arenaSize;
      const gy = pad + Math.random() * arenaSize;
      ctx.fillRect(gx, gy, 2, 2);
    }

    // 2. Outer carved border trench dug into the sand by cat paws
    ctx.beginPath();
    ctx.roundRect(pad + 4, pad + 4, arenaSize, arenaSize, radius);
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(78, 32, 8, 0.55)';
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(pad, pad, arenaSize, arenaSize, radius);
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(42, 16, 4, 0.9)';
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(pad - 3, pad - 3, arenaSize, arenaSize, radius);
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255, 252, 230, 0.9)';
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Draws the initial 3x3 grid etched into the sand
   */
  public drawGrid(progress = 1.0) {
    const ctx = this.ctx;
    const padding = DynamicSandBoardTexture.PADDING;
    const boardSize = this.size - padding * 2;
    const step = boardSize / 3;

    ctx.save();
    ctx.lineCap = 'round';

    const lines = [
      // Vert 1
      { x1: padding + step, y1: padding, x2: padding + step, y2: padding + boardSize },
      // Vert 2
      { x1: padding + step * 2, y1: padding, x2: padding + step * 2, y2: padding + boardSize },
      // Horiz 1
      { x1: padding, y1: padding + step, x2: padding + boardSize, y2: padding + step },
      // Horiz 2
      { x1: padding, y1: padding + step * 2, x2: padding + boardSize, y2: padding + step * 2 },
    ];

    lines.forEach((line, idx) => {
      const p = Math.min(1, Math.max(0, (progress - idx * 0.2) / 0.4));
      if (p <= 0) return;

      const curX2 = line.x1 + (line.x2 - line.x1) * p;
      const curY2 = line.y1 + (line.y2 - line.y1) * p;

      // 1. Deep carved shadow trench
      ctx.lineWidth = 26;
      ctx.strokeStyle = 'rgba(78, 32, 8, 0.65)';
      ctx.beginPath();
      ctx.moveTo(line.x1 + 4, line.y1 + 4);
      ctx.lineTo(curX2 + 4, curY2 + 4);
      ctx.stroke();

      // 2. Core carved trench
      ctx.lineWidth = 16;
      ctx.strokeStyle = 'rgba(38, 16, 4, 0.95)';
      ctx.beginPath();
      ctx.moveTo(line.x1, line.y1);
      ctx.lineTo(curX2, curY2);
      ctx.stroke();

      // 3. Sunlit raised sand ridge
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(255, 250, 220, 0.95)';
      ctx.beginPath();
      ctx.moveTo(line.x1 - 4, line.y1 - 4);
      ctx.lineTo(curX2 - 4, curY2 - 4);
      ctx.stroke();
    });

    ctx.restore();
    this.texture.needsUpdate = true;
  }

  /**
   * Translates Three.js texture UV coordinates directly to a board cell index (0 to 8).
   * Clamps near-edge UV clicks within the border padding margin to the nearest cell (MED-6).
   */
  public getCellFromUV(u: number, v: number): number | null {
    if (u < 0 || u > 1 || v < 0 || v > 1) return null;
    const px = u * this.size;
    const py = (1 - v) * this.size; // Three.js texture default flipY
    const padding = DynamicSandBoardTexture.PADDING;
    const step = (this.size - padding * 2) / 3;
    const col = Math.floor((px - padding) / step);
    const row = Math.floor((py - padding) / step);
    const clampedCol = Math.max(0, Math.min(2, col));
    const clampedRow = Math.max(0, Math.min(2, row));
    return clampedRow * 3 + clampedCol;
  }

  /**
   * Returns canvas center coordinates for a given cell (0 to 8)
   */
  public getCellCenter(index: number): { x: number; y: number } {
    const padding = DynamicSandBoardTexture.PADDING;
    const boardSize = this.size - padding * 2;
    const step = boardSize / 3;
    const row = Math.floor(index / 3);
    const col = index % 3;
    return {
      x: padding + col * step + step / 2,
      y: padding + row * step + step / 2,
    };
  }

  /**
   * Progressively draws cat's claw scratches (X) into the sand with beveled trough relief (MED-8)
   * stroke: 1 for first diagonal slash (\), 2 for second diagonal slash (/)
   */
  public drawCatClawSlash(index: number, stroke: 1 | 2, progress: number) {
    const { x, y } = this.getCellCenter(index);
    const radius = 95;
    const ctx = this.ctx;

    ctx.save();
    ctx.lineCap = 'round';

    const offsets = [-14, 0, 14]; // 3 sharp claws

    if (stroke === 1) {
      // Slash 1: Top-left to bottom-right
      const startX = x - radius;
      const startY = y - radius;
      const endX = x + radius;
      const endY = y + radius;

      offsets.forEach((off) => {
        const px = -0.707 * off;
        const py = 0.707 * off;
        const curEndX = startX + px + (endX + px - (startX + px)) * progress;
        const curEndY = startY + py + (endY + py - (startY + py)) * progress;

        // 1. Soft displaced sand berm shadow
        ctx.lineWidth = 14;
        ctx.strokeStyle = 'rgba(74, 44, 16, 0.42)';
        ctx.beginPath();
        ctx.moveTo(startX + px + 4, startY + py + 4);
        ctx.lineTo(curEndX + 4, curEndY + 4);
        ctx.stroke();

        // 2. Core carved gouge trough
        ctx.lineWidth = 8;
        ctx.strokeStyle = 'rgba(42, 20, 6, 0.94)';
        ctx.beginPath();
        ctx.moveTo(startX + px, startY + py);
        ctx.lineTo(curEndX, curEndY);
        ctx.stroke();

        // 3. Sunlit raised bevel crest highlight catching specular glint
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = 'rgba(255, 250, 220, 0.85)';
        ctx.beginPath();
        ctx.moveTo(startX + px - 3.5, startY + py - 3.5);
        ctx.lineTo(curEndX - 3.5, curEndY - 3.5);
        ctx.stroke();
      });
    } else {
      // Slash 2: Top-right to bottom-left
      const startX = x + radius;
      const startY = y - radius;
      const endX = x - radius;
      const endY = y + radius;

      offsets.forEach((off) => {
        const px = 0.707 * off;
        const py = 0.707 * off;
        const curEndX = startX + px + (endX + px - (startX + px)) * progress;
        const curEndY = startY + py + (endY + py - (startY + py)) * progress;

        // 1. Soft displaced sand berm shadow
        ctx.lineWidth = 14;
        ctx.strokeStyle = 'rgba(74, 44, 16, 0.42)';
        ctx.beginPath();
        ctx.moveTo(startX + px + 4, startY + py + 4);
        ctx.lineTo(curEndX + 4, curEndY + 4);
        ctx.stroke();

        // 2. Core carved gouge trough
        ctx.lineWidth = 8;
        ctx.strokeStyle = 'rgba(42, 20, 6, 0.94)';
        ctx.beginPath();
        ctx.moveTo(startX + px, startY + py);
        ctx.lineTo(curEndX, curEndY);
        ctx.stroke();

        // 3. Sunlit raised bevel crest highlight catching specular glint
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = 'rgba(255, 250, 220, 0.85)';
        ctx.beginPath();
        ctx.moveTo(startX + px - 3.5, startY + py - 3.5);
        ctx.lineTo(curEndX - 3.5, curEndY - 3.5);
        ctx.stroke();
      });
    }

    ctx.restore();
    this.texture.needsUpdate = true;
  }

  /**
   * Draws dog's paw print in the sand with beveled depth gradients (MED-8)
   */
  public drawDogMark(index: number, progress: number) {
    const { x, y } = this.getCellCenter(index);
    const ctx = this.ctx;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const p = Math.min(1, progress);

    // 1. Large central paw pad with carved bevel radial gradient
    const padRadius = 45 * p;
    ctx.lineWidth = 18;
    ctx.strokeStyle = 'rgba(70, 40, 14, 0.45)';
    const padGrad = ctx.createRadialGradient(
      x - 5,
      y + 6,
      padRadius * 0.15,
      x + 3,
      y + 12,
      padRadius * 1.15
    );
    padGrad.addColorStop(0, 'rgba(34, 16, 4, 0.96)');
    padGrad.addColorStop(0.7, 'rgba(54, 26, 8, 0.9)');
    padGrad.addColorStop(1, 'rgba(84, 44, 16, 0.72)');
    ctx.fillStyle = padGrad;
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 10, padRadius * 1.1, padRadius * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sunlit bevel crest on top edge of pad
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = 'rgba(255, 250, 225, 0.78)';
    ctx.beginPath();
    ctx.ellipse(x - 1, y + 6, padRadius * 1.05, padRadius * 0.8, 0, Math.PI * 0.85, Math.PI * 1.85);
    ctx.stroke();

    // 2. 4 claw indentations with carved trough bevels
    const angles = [-0.7, -0.25, 0.25, 0.7];
    angles.forEach((ang) => {
      const bx = x + Math.sin(ang) * (50 * p);
      const by = y - Math.cos(ang) * (45 * p);
      const tx = x + Math.sin(ang) * (85 * p);
      const ty = y - Math.cos(ang) * (78 * p);

      // Deep gouge shadow
      ctx.lineWidth = 14;
      ctx.strokeStyle = 'rgba(44, 20, 6, 0.9)';
      ctx.beginPath();
      ctx.moveTo(bx + 2, by + 2);
      ctx.lineTo(tx + 2, ty + 2);
      ctx.stroke();

      // Sunlit ridge highlight
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(255, 250, 220, 0.82)';
      ctx.beginPath();
      ctx.moveTo(bx - 3, by - 3);
      ctx.lineTo(tx - 3, ty - 3);
      ctx.stroke();
    });

    ctx.restore();
    this.texture.needsUpdate = true;
  }

  /**
   * Carves a glowing golden sunlit trench connecting the 3 winning cells on the sand board.
   */
  public drawWinningLineCarve(line: [number, number, number]) {
    const start = this.getCellCenter(line[0]);
    const end = this.getCellCenter(line[2]);
    const ctx = this.ctx;

    ctx.save();
    ctx.lineCap = 'round';

    // Warm golden halo glow
    ctx.lineWidth = 42;
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.42)';
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();

    // Deep carved victory trench
    ctx.lineWidth = 18;
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.85)';
    ctx.beginPath();
    ctx.moveTo(start.x + 3, start.y + 3);
    ctx.lineTo(end.x + 3, end.y + 3);
    ctx.stroke();

    // Bright sunlit golden ridge
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.96)';
    ctx.beginPath();
    ctx.moveTo(start.x - 2, start.y - 2);
    ctx.lineTo(end.x - 2, end.y - 2);
    ctx.stroke();

    ctx.restore();
    this.texture.needsUpdate = true;
  }

  /**
   * Washes out the board (simulating wave smoothing the sand)
   */
  public applyWash(waterProgress: number) {
    if (waterProgress <= 0) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, waterProgress * 1.5)})`;
    ctx.fillRect(0, 0, this.size, this.size);
    ctx.restore();
    this.texture.needsUpdate = true;
  }
}
