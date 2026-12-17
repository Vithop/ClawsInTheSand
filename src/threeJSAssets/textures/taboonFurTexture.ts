import * as THREE from 'three';

function createLcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function drawWrappedOvalSpot(
  ctx: CanvasRenderingContext2D,
  width: number,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rot: number,
): void {
  for (const ox of [-width, 0, width]) {
    ctx.save();
    ctx.translate(x + ox, y);
    ctx.rotate(rot);
    // Warm tawny outer halo
    ctx.fillStyle = 'rgba(154, 92, 42, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 1.22, ry * 1.22, 0, 0, Math.PI * 2);
    ctx.fill();
    // Crisp dark espresso-brown center spot
    ctx.fillStyle = 'rgba(98, 52, 20, 0.84)';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.82, ry * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function paintFurStrands(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  rng: () => number,
  count: number,
): void {
  ctx.save();
  ctx.lineWidth = 1.2;
  for (let i = 0; i < count; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const len = 5 + rng() * 11;
    ctx.strokeStyle = rng() > 0.5 ? 'rgba(255, 244, 222, 0.16)' : 'rgba(130, 74, 30, 0.14)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 3, y + len);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 512x512 spotted caramel-tabby torso texture aligned to LatheGeometry UVs:
 * cream belly band, honey flanks, warm caramel spine, horizontally wrapped two-tone spots.
 */
export function createTaboonTorsoFurTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Horizontal UV wraps around torso circumference (u=0.5 belly cream, u=0/1 dorsal caramel)
    const grad = ctx.createLinearGradient(0, 0, size, 0);
    grad.addColorStop(0.0, '#d89652');
    grad.addColorStop(0.24, '#e2a866');
    grad.addColorStop(0.42, '#f5dec0');
    grad.addColorStop(0.5, '#faecd7');
    grad.addColorStop(0.58, '#f5dec0');
    grad.addColorStop(0.76, '#e2a866');
    grad.addColorStop(1.0, '#d89652');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle dorsal mackerel stripe along u = 0 / 1
    ctx.fillStyle = 'rgba(116, 62, 22, 0.36)';
    ctx.fillRect(0, 0, 26, size);
    ctx.fillRect(size - 26, 0, 26, size);

    const rng = createLcg(0x7ab001);
    for (let i = 0; i < 68; i++) {
      const u = rng();
      // Keep cream belly strip clean
      if (u > 0.41 && u < 0.59) continue;
      const x = u * size;
      const y = 26 + rng() * (size - 52);
      const rx = 8 + rng() * 14;
      const ry = 6 + rng() * 10;
      drawWrappedOvalSpot(ctx, size, x, y, rx, ry, (rng() - 0.5) * 0.7);
    }

    paintFurStrands(ctx, size, size, rng, 900);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * 256x256 spotted tabby limb texture with warm golden-caramel upper fur fading to cream mittens.
 */
export function createTaboonLimbFurTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#dc9d5a');
    grad.addColorStop(0.62, '#e2a866');
    grad.addColorStop(0.84, '#f3debe');
    grad.addColorStop(1, '#faecd7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const rng = createLcg(0x7ab002);
    for (let i = 0; i < 28; i++) {
      const x = rng() * size;
      const y = 14 + rng() * (size * 0.7);
      drawWrappedOvalSpot(ctx, size, x, y, 7 + rng() * 8, 5 + rng() * 6, (rng() - 0.5) * 0.5);
    }

    paintFurStrands(ctx, size, size, rng, 360);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * 256x256 tabby head texture featuring the signature forehead "M" stripes and soft cream muzzle.
 */
export function createTaboonHeadFurTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#e2a866';
    ctx.fillRect(0, 0, size, size);

    // Cream chin & muzzle patch
    const muzzleGrad = ctx.createRadialGradient(128, 176, 12, 128, 176, 62);
    muzzleGrad.addColorStop(0, '#faecd7');
    muzzleGrad.addColorStop(1, 'rgba(250, 236, 215, 0)');
    ctx.fillStyle = muzzleGrad;
    ctx.fillRect(0, 100, size, 156);

    // Forehead tabby "M" stripes
    ctx.strokeStyle = 'rgba(98, 52, 20, 0.85)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(96, 104);
    ctx.lineTo(108, 66);
    ctx.lineTo(128, 92);
    ctx.lineTo(148, 66);
    ctx.lineTo(160, 104);
    ctx.stroke();

    // Cheek whiskers stripes
    ctx.lineWidth = 5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(128 + side * 48, 134);
      ctx.lineTo(128 + side * 88, 126);
      ctx.moveTo(128 + side * 46, 150);
      ctx.lineTo(128 + side * 86, 154);
      ctx.stroke();
    }

    const rng = createLcg(0x7ab003);
    paintFurStrands(ctx, size, size, rng, 340);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * 256x256 ringed tabby tail texture with alternating caramel and espresso rings + dark tip.
 */
export function createTaboonTailFurTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#e2a866';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 6; i++) {
      const y = 18 + i * 36;
      ctx.fillStyle = 'rgba(98, 52, 20, 0.82)';
      ctx.fillRect(0, y, size, 16);
    }
    // Dark chocolate tip
    ctx.fillStyle = '#5c3114';
    ctx.fillRect(0, size - 28, size, 28);

    const rng = createLcg(0x7ab004);
    paintFurStrands(ctx, size, size, rng, 280);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * 256x256 directional fur bump texture for tactile softness under ACESFilmic lighting.
 */
export function createTaboonFurBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    const rng = createLcg(0x7ab005);
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 1400; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const v = Math.round(92 + rng() * 72);
      ctx.strokeStyle = `rgb(${v},${v},${v})`;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rng() - 0.5) * 2.5, y + 6 + rng() * 10);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}
