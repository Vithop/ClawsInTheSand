import * as THREE from 'three';

function paintPawPrint(
  ctx: CanvasRenderingContext2D,
  coreColor: string,
  shadowColor: string,
  highlightColor: string,
): void {
  const paintShapes = (ox: number, oy: number, color: string, scale = 1) => {
    ctx.save();
    ctx.translate(64 + ox, 68 + oy);
    ctx.fillStyle = color;

    // Main metacarpal pad
    ctx.beginPath();
    ctx.ellipse(0, 12, 20 * scale, 16 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4 feline toe beans
    const toes: Array<[number, number, number]> = [
      [-23, -10, -0.35],
      [-8, -22, -0.1],
      [9, -22, 0.1],
      [23, -10, 0.35],
    ];
    for (const [tx, ty, rot] of toes) {
      ctx.beginPath();
      ctx.ellipse(tx, ty, 8.5 * scale, 11.5 * scale, rot, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  paintShapes(3, 3, shadowColor, 1.08);
  paintShapes(-2.5, -2.5, highlightColor, 1.04);
  paintShapes(0, 0, coreColor, 1.0);
}

/**
 * 128x128 3-layer beveled dry-sand feline paw print decal texture.
 */
export function createDryPawDecalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    paintPawPrint(
      ctx,
      'rgba(108, 66, 26, 0.72)',
      'rgba(156, 102, 44, 0.42)',
      'rgba(255, 246, 214, 0.75)',
    );
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 128x128 darkened glossy wet-sand feline paw print decal texture (#6).
 */
export function createWetPawDecalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    paintPawPrint(
      ctx,
      'rgba(58, 34, 14, 0.85)',
      'rgba(40, 22, 10, 0.52)',
      'rgba(196, 232, 248, 0.45)',
    );
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 128x128 3-claw curved sand scratch gouge decal texture for FP scratches & sketching.
 */
export function createClawScratchDecalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const drawClaws = (ox: number, oy: number, color: string, width: number) => {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      const offsets = [-22, 0, 22];
      for (const off of offsets) {
        ctx.beginPath();
        ctx.moveTo(26 + off * 0.5, 18);
        ctx.quadraticCurveTo(66 + off, 64, 48 + off * 0.85, 110);
        ctx.stroke();
      }
      ctx.restore();
    };

    drawClaws(3, 3, 'rgba(148, 92, 34, 0.48)', 11);
    drawClaws(-2.5, -2.5, 'rgba(255, 246, 214, 0.78)', 9);
    drawClaws(0, 0, 'rgba(95, 54, 18, 0.84)', 7);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
