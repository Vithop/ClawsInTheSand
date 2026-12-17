import * as THREE from 'three';

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

/**
 * 512x512 seamless warm sunlit beach sand color texture with subtle RGB grain,
 * quartz glints, and 120 tiny pastel shells.
 */
export function createSandTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#f8e0ab');
    grad.addColorStop(0.5, '#eed096');
    grad.addColorStop(1, '#e7c688');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const rng = createSeededRandom(0x5a4d01);
    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;

    for (let i = 0; i < data.length; i += 4) {
      const grain = (rng() - 0.5) * 16;
      const glint = rng() > 0.993 ? 28 : 0;
      data[i] = Math.max(0, Math.min(255, data[i] + grain + glint));
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + grain * 0.92 + glint));
      data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + grain * 0.8 + glint * 0.85));
    }
    ctx.putImageData(imgData, 0, 0);

    // Subtle organic dune warmth variation (wrapped across tile edges)
    for (let i = 0; i < 24; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 34 + rng() * 58;
      const alpha = 0.04 + rng() * 0.05;
      const color = rng() > 0.5 ? `rgba(255,246,214,${alpha})` : `rgba(196,154,94,${alpha})`;
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          const g = ctx.createRadialGradient(x + ox, y + oy, 2, x + ox, y + oy, r);
          g.addColorStop(0, color);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 120 tiny pastel coastal shells & coral flecks
    const shellPalette = ['#fff7ed', '#fde68a', '#fecdd3', '#fed7aa', '#e0f2fe', '#e7e5e4'];
    for (let i = 0; i < 120; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const rx = 1.4 + rng() * 2.4;
      const ry = rx * (0.55 + rng() * 0.4);
      const rot = rng() * Math.PI * 2;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = 'rgba(116, 78, 36, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0.8, 0.9, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shellPalette[Math.floor(rng() * shellPalette.length)];
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * 512x512 seamless beach sand bump texture combining wind ripples and granular micro-relief.
 */
export function createSandBumpTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const imgData = ctx.createImageData(size, size);
    const data = imgData.data;
    const rng = createSeededRandom(0x5a4db0);

    for (let y = 0; y < size; y++) {
      const v = (y / size) * Math.PI * 2;
      for (let x = 0; x < size; x++) {
        const u = (x / size) * Math.PI * 2;
        const ripple =
          Math.sin(v * 7 + Math.sin(u * 2) * 0.85) * 18 +
          Math.sin(v * 14 + u * 2) * 7 +
          Math.cos(u * 5 - v * 3) * 6;
        const grain = (rng() - 0.5) * 34;
        const val = Math.max(0, Math.min(255, Math.round(128 + ripple + grain)));
        const idx = (y * size + x) * 4;
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

function hash2D(ix: number, iy: number, period: number, seed: number): number {
  const px = ((ix % period) + period) % period;
  const py = ((iy % period) + period) % period;
  let h = (Math.imul(px, 374761393) + Math.imul(py, 668265263) + Math.imul(seed, 1442695041)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 0xffffffff;
}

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

function periodicVoronoiEdge(u: number, v: number, cells: number, seed: number): number {
  const x = u * cells;
  const y = v * cells;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let d1 = 8;
  let d2 = 8;

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx;
      const cy = iy + dy;
      const rx = dx + hash2D(cx, cy, cells, seed) - (x - ix);
      const ry = dy + hash2D(cx, cy, cells, seed + 97) - (y - iy);
      const d = Math.hypot(rx, ry);
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) {
        d2 = d;
      }
    }
  }
  // Crisp lacy web along Voronoi borders (bright near d2 - d1 == 0)
  const edge = Math.max(0, 1 - (d2 - d1) * 3.8);
  return edge * edge;
}

/**
 * 256x256 tileable RGB periodic foam noise texture for the custom ocean water shader:
 * - R: 2-octave Voronoi lacy bubble web
 * - G: high-frequency specular glitter / micro-foam
 * - B: low-frequency cloud breakup
 */
export function createFoamNoiseTexture(): THREE.DataTexture {
  const size = 256;
  const data = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;

      const vorA = periodicVoronoiEdge(u, v, 8, 13);
      const vorB = periodicVoronoiEdge(u, v, 16, 41);
      const rVal = Math.min(1, vorA * 0.68 + vorB * 0.52);

      const microA = periodicValueNoise(u, v, 24, 71);
      const microB = periodicValueNoise(u, v, 48, 113);
      const gVal = Math.min(1, microA * 0.55 + microB * 0.45);

      const cloudA = periodicValueNoise(u, v, 4, 157);
      const cloudB = periodicValueNoise(u, v, 8, 211);
      const bVal = Math.min(1, cloudA * 0.65 + cloudB * 0.35);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(rVal * 255);
      data[idx + 1] = Math.round(gVal * 255);
      data[idx + 2] = Math.round(bVal * 255);
      data[idx + 3] = 255;
    }
  }

  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
