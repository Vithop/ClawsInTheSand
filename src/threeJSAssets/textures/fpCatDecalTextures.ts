import * as THREE from 'three';

export function createFpPawPrintTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 64, 64);
    ctx.fillStyle = 'rgba(130, 88, 38, 0.52)';
    ctx.beginPath();
    ctx.ellipse(32, 42, 12, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    const toes = [
      [17, 25],
      [26, 18],
      [38, 18],
      [47, 25],
    ];
    for (const [tx, ty] of toes) {
      ctx.beginPath();
      ctx.ellipse(tx, ty, 4.5, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFpScratchTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 64, 64);
    ctx.strokeStyle = 'rgba(120, 78, 32, 0.65)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 4.5;
    for (const offset of [-12, 0, 12]) {
      ctx.beginPath();
      ctx.moveTo(32 + offset, 12);
      ctx.lineTo(32 + offset * 0.85, 52);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
