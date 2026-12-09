import * as THREE from 'three';

export function createFpPawPrintTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    const drawImprint = (cx: number, cy: number, rx: number, ry: number) => {
      // Sunlit raised sand rim crest around imprint
      ctx.fillStyle = 'rgba(255, 250, 224, 0.56)';
      ctx.beginPath();
      ctx.ellipse(cx - 2.5, cy - 2.5, rx + 2.5, ry + 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Soft outer sand berm shadow
      ctx.fillStyle = 'rgba(94, 58, 22, 0.34)';
      ctx.beginPath();
      ctx.ellipse(cx + 2.2, cy + 2.2, rx + 2.2, ry + 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      // Carved sand depression core
      ctx.fillStyle = 'rgba(112, 70, 28, 0.68)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };

    drawImprint(64, 84, 24, 20);
    const toes = [
      [34, 50],
      [52, 36],
      [76, 36],
      [94, 50],
    ];
    for (const [tx, ty] of toes) {
      drawImprint(tx, ty, 9, 12);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFpScratchTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    ctx.lineCap = 'round';
    const clawStrokes = [
      { x0: 36, y0: 20, cx: 30, cy: 62, x1: 26, y1: 106 },
      { x0: 66, y0: 14, cx: 59, cy: 60, x1: 54, y1: 112 },
      { x0: 96, y0: 22, cx: 88, cy: 64, x1: 82, y1: 106 },
    ];
    for (const s of clawStrokes) {
      // 1. Displaced sand berm shadow
      ctx.lineWidth = 15;
      ctx.strokeStyle = 'rgba(78, 44, 16, 0.44)';
      ctx.beginPath();
      ctx.moveTo(s.x0 + 3.5, s.y0 + 3.5);
      ctx.quadraticCurveTo(s.cx + 3.5, s.cy + 3.5, s.x1 + 3.5, s.y1 + 3.5);
      ctx.stroke();

      // 2. Core carved claw gouge trough
      ctx.lineWidth = 9.5;
      ctx.strokeStyle = 'rgba(46, 22, 7, 0.9)';
      ctx.beginPath();
      ctx.moveTo(s.x0, s.y0);
      ctx.quadraticCurveTo(s.cx, s.cy, s.x1, s.y1);
      ctx.stroke();

      // 3. Sunlit raised sand ridge highlight catching daylight & moonlight
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = 'rgba(255, 250, 224, 0.86)';
      ctx.beginPath();
      ctx.moveTo(s.x0 - 4, s.y0 - 3);
      ctx.quadraticCurveTo(s.cx - 4, s.cy - 3, s.x1 - 4, s.y1 - 3);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
