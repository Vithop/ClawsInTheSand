import * as THREE from 'three';

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function drawFurStrokes(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  count: number,
  rand: () => number,
  vertical = true
) {
  for (let i = 0; i < count; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const len = 5 + rand() * 10;
    const bright = rand() > 0.5;
    ctx.strokeStyle = bright ? 'rgba(255, 240, 214, 0.14)' : 'rgba(68, 34, 12, 0.12)';
    ctx.lineWidth = 1 + rand() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    if (vertical) {
      ctx.lineTo(x + (rand() - 0.5) * 2.5, y + len);
    } else {
      ctx.lineTo(x + len, y + (rand() - 0.5) * 2.5);
    }
    ctx.stroke();
  }
}

function drawWrappedSpot(
  ctx: CanvasRenderingContext2D,
  width: number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  angle: number,
  haloColor: string,
  coreColor: string
) {
  for (const offsetX of [-width, 0, width]) {
    const x = cx + offsetX;
    if (x + rx * 1.8 < 0 || x - rx * 1.8 > width) continue;

    ctx.save();
    ctx.translate(x, cy);
    ctx.rotate(angle);

    // Soft tawny-russet halo around each tabby spot
    ctx.fillStyle = haloColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 1.28, ry * 1.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rich dark espresso spot core
    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

/**
 * Generates the seamless spotted-tabby torso texture aligned to the LatheGeometry UV layout:
 * - u = 0.5 is the dorsal spine
 * - u = 0.25 / 0.75 are the left and right flanks
 * - u = 0.0 / 1.0 are the creamy ventral belly
 * - v = 0 is rump, v = 1 is chest
 */
export function createSpottedTabbyTorsoTexture(width = 512, height = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const rand = createSeededRandom(42071);

  // Horizontal gradient: creamy belly at edges -> warm golden tabby flanks -> rich amber dorsal spine
  const coatGrad = ctx.createLinearGradient(0, 0, width, 0);
  coatGrad.addColorStop(0.0, '#f7e5cb');
  coatGrad.addColorStop(0.11, '#ebd0a8');
  coatGrad.addColorStop(0.24, '#d99e5b');
  coatGrad.addColorStop(0.5, '#c47c38');
  coatGrad.addColorStop(0.76, '#d99e5b');
  coatGrad.addColorStop(0.89, '#ebd0a8');
  coatGrad.addColorStop(1.0, '#f7e5cb');
  ctx.fillStyle = coatGrad;
  ctx.fillRect(0, 0, width, height);

  // Dorsal spine tabby stripe (broken organic beads along u = 0.5)
  for (let i = 0; i < 16; i++) {
    const t = (i + 0.5) / 16;
    const cy = t * height;
    const w = 11 + rand() * 6;
    const h = 16 + rand() * 8;
    drawWrappedSpot(
      ctx,
      width,
      width * 0.5 + (rand() - 0.5) * 4,
      cy,
      w,
      h,
      (rand() - 0.5) * 0.15,
      'rgba(122, 66, 26, 0.55)',
      'rgba(58, 29, 12, 0.92)'
    );
  }

  // Flank & shoulder/haunch tabby spots (rows staggered like an Ocicat / Egyptian Mau)
  const flankRows = 9;
  for (const sideSign of [-1, 1]) {
    for (let row = 0; row < flankRows; row++) {
      const v = 0.12 + (row / (flankRows - 1)) * 0.76;
      const cy = v * height + (rand() - 0.5) * 14;
      for (let col = 0; col < 3; col++) {
        const flankOffset = 0.11 + col * 0.105 + (row % 2) * 0.032;
        const u = 0.5 + sideSign * flankOffset;
        const cx = u * width + (rand() - 0.5) * 10;
        const rx = 10 + rand() * 8;
        const ry = 13 + rand() * 9;
        const angle = sideSign * (0.2 + rand() * 0.35);
        drawWrappedSpot(
          ctx,
          width,
          cx,
          cy,
          rx,
          ry,
          angle,
          'rgba(130, 72, 28, 0.45)',
          'rgba(62, 31, 12, 0.88)'
        );
      }
    }
  }

  // Soft "vest button" belly spots near u = 0 / u = 1
  for (let i = 0; i < 10; i++) {
    const cy = (0.18 + (i / 9) * 0.64) * height;
    const cx = (i % 2 === 0 ? 0.035 : 0.965) * width + (rand() - 0.5) * 8;
    drawWrappedSpot(
      ctx,
      width,
      cx,
      cy,
      6 + rand() * 4,
      7 + rand() * 4,
      0,
      'rgba(175, 118, 68, 0.25)',
      'rgba(128, 78, 38, 0.45)'
    );
  }

  drawFurStrokes(ctx, width, height, 2600, rand, true);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Generates a spotted & barred tabby texture for limbs (consistent warm golden tabby coat
 * so upper/lower segments blend seamlessly at joints without pale seam rings).
 */
export function createSpottedTabbyLimbTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = createSeededRandom(91337);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#d59650');
  grad.addColorStop(0.5, '#d99e5a');
  grad.addColorStop(1.0, '#d59650');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Broken tabby leg bars & spots
  for (let row = 0; row < 5; row++) {
    const cy = size * (0.14 + row * 0.18);
    const numSpots = 3 + (row % 2);
    for (let s = 0; s < numSpots; s++) {
      const cx = ((s + 0.5 + (row % 2) * 0.3) / numSpots) * size;
      drawWrappedSpot(
        ctx,
        size,
        cx,
        cy + (rand() - 0.5) * 6,
        13 + rand() * 6,
        5.5 + rand() * 3.5,
        (rand() - 0.5) * 0.2,
        'rgba(126, 70, 28, 0.4)',
        'rgba(60, 30, 12, 0.85)'
      );
    }
  }

  drawFurStrokes(ctx, size, size, 900, rand, true);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Generates a warm golden tabby head coat texture with crown spots and a classic
 * painted tabby "M" forehead marking aligned to SphereGeometry's +Z face (u = 0.25).
 */
export function createSpottedTabbyHeadTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = createSeededRandom(55109);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#c8833e');
  grad.addColorStop(0.55, '#da9e59');
  grad.addColorStop(1.0, '#e6bd89');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 16; i++) {
    const cx = rand() * size;
    const cy = size * (0.1 + rand() * 0.52);
    // Keep forehead center clear for the tabby M marking
    if (Math.abs(cx - size * 0.25) < size * 0.12 && cy > size * 0.18 && cy < size * 0.42) continue;
    drawWrappedSpot(
      ctx,
      size,
      cx,
      cy,
      4 + rand() * 3.5,
      6 + rand() * 4.5,
      (rand() - 0.5) * 0.35,
      'rgba(128, 72, 28, 0.35)',
      'rgba(64, 32, 13, 0.72)'
    );
  }

  // Classic tabby "M" forehead marking centered at u = 0.25 (+Z face)
  const fx = size * 0.25;
  const fy = size * 0.31;
  ctx.strokeStyle = 'rgba(60, 29, 11, 0.88)';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.022;
  ctx.beginPath();
  // Outer left brow curve
  ctx.moveTo(fx - size * 0.068, fy + size * 0.042);
  ctx.quadraticCurveTo(fx - size * 0.055, fy - size * 0.045, fx - size * 0.032, fy - size * 0.07);
  // Inner left V into center
  ctx.moveTo(fx - size * 0.034, fy - size * 0.055);
  ctx.lineTo(fx, fy + size * 0.015);
  ctx.lineTo(fx + size * 0.034, fy - size * 0.055);
  // Outer right brow curve
  ctx.moveTo(fx + size * 0.032, fy - size * 0.07);
  ctx.quadraticCurveTo(fx + size * 0.055, fy - size * 0.045, fx + size * 0.068, fy + size * 0.042);
  // Center vertical crown line
  ctx.moveTo(fx, fy + size * 0.015);
  ctx.lineTo(fx, fy - size * 0.09);
  ctx.stroke();

  drawFurStrokes(ctx, size, size, 950, rand, true);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Generates a flush ringed tabby tail texture so rings appear as soft fur bands.
 */
export function createRingedTailTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = createSeededRandom(31415);

  ctx.fillStyle = '#d89b56';
  ctx.fillRect(0, 0, size, size);

  const ringCount = 3;
  for (let i = 0; i < ringCount; i++) {
    const cy = size * ((i + 0.5) / ringCount);
    const bandGrad = ctx.createLinearGradient(0, cy - 22, 0, cy + 22);
    bandGrad.addColorStop(0, 'rgba(62, 32, 13, 0)');
    bandGrad.addColorStop(0.32, 'rgba(62, 32, 13, 0.85)');
    bandGrad.addColorStop(0.5, 'rgba(48, 23, 9, 0.94)');
    bandGrad.addColorStop(0.68, 'rgba(62, 32, 13, 0.85)');
    bandGrad.addColorStop(1, 'rgba(62, 32, 13, 0)');
    ctx.fillStyle = bandGrad;
    ctx.fillRect(0, cy - 22, size, 44);
  }

  drawFurStrokes(ctx, size, size, 650, rand, true);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Generates a subtle fine fur bump map for tactile surface shading.
 */
export function createTaboonFurBumpTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = createSeededRandom(7733);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 4 + rand() * 7;
    const shade = Math.floor(95 + rand() * 68);
    ctx.strokeStyle = `rgb(${shade},${shade},${shade})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 1.5, y + len);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}
