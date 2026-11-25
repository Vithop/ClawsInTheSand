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

