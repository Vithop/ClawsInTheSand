import * as THREE from 'three';
import { GeometryBatchCollector } from '../shared/geometryBatcher';

/**
 * Generates a 512x256 procedural coir fiber texture for half-coconut Shell Shuffle cups.
 */
export function createCoconutShellTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Natural woody coconut brown gradient (darker near crown pole, warm fibrous chestnut along sides)
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#43200d');
  bg.addColorStop(0.28, '#5c3016');
  bg.addColorStop(0.75, '#6b3a1d');
  bg.addColorStop(1, '#4e2711');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  // Fine organic longitudinal coir fiber striations running from crown to cut edge
  for (let i = 0; i < 420; i++) {
    const x = ((i * 73) % 512) + Math.sin(i * 1.7) * 3;
    const isDark = i % 3 !== 0;
    ctx.strokeStyle = isDark ? 'rgba(38, 17, 6, 0.36)' : 'rgba(138, 86, 44, 0.24)';
    ctx.lineWidth = isDark ? 1.1 + (i % 3) * 0.5 : 1.0;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(
      x + Math.sin(i * 0.9) * 6,
      85,
      x - Math.cos(i * 0.7) * 6,
      170,
      x + Math.sin(i * 1.3) * 4,
      256
    );
    ctx.stroke();
  }

  // Subtle horizontal husk mottling near lower cut edge
  for (let i = 0; i < 65; i++) {
    const x = (i * 97) % 512;
    const y = 30 + ((i * 53) % 210);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(42, 19, 7, 0.22)' : 'rgba(126, 76, 38, 0.16)';
    ctx.beginPath();
    ctx.ellipse(x, y, 8 + (i % 10), 2.5 + (i % 3), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Three recessed dark coconut germination pores ("eyes") clustered near the crown
  for (const u of [0.18, 0.52, 0.84]) {
    const ex = u * 512;
    const ey = 36;
    const grad = ctx.createRadialGradient(ex, ey, 2, ex, ey, 18);
    grad.addColorStop(0, '#1c0b04');
    grad.addColorStop(0.6, '#2b1207');
    grad.addColorStop(1, 'rgba(67, 32, 13, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 16, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a single batched 3D half-coconut Shell Shuffle cup with interior white meat rim and invisible raycast hit proxy.
 */
export function buildCoconutShellCup(
  shellIndex: number,
  huskTex: THREE.CanvasTexture | null
): THREE.Group {
  const shell = new THREE.Group();
  shell.name = `ShuffleCoconut_${shellIndex}`;
  shell.userData.shellIndex = shellIndex;
  const batch = new GeometryBatchCollector();

  const huskMat = new THREE.MeshStandardMaterial({
    color: huskTex ? 0xffffff : 0x5c3016,
    map: huskTex ?? undefined,
    bumpMap: huskTex ?? undefined,
    bumpScale: 0.018,
    roughness: 0.88,
    metalness: 0.03,
  });
  const rimCutMat = new THREE.MeshStandardMaterial({ color: 0x3b1d0b, roughness: 0.92 });
  const meatMat = new THREE.MeshStandardMaterial({
    color: 0xfefce8,
    roughness: 0.52,
    side: THREE.DoubleSide,
  });

  batch.add(
    new THREE.SphereGeometry(0.24, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
    huskMat,
    'CoconutHusk',
    { scale: [1.02, 1.08, 1.02] }
  );
  batch.add(
    new THREE.SphereGeometry(0.208, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0xfffef5, roughness: 0.5, side: THREE.BackSide }),
    'CoconutInnerMeat',
    { scale: [1.0, 1.04, 1.0] }
  );
  batch.add(new THREE.RingGeometry(0.21, 0.244, 28), rimCutMat, 'CoconutShellCutEdge', {
    position: [0, 0.002, 0],
    rotation: [Math.PI / 2, 0, 0],
  });
  batch.add(new THREE.RingGeometry(0.184, 0.212, 28), meatMat, 'CoconutMeatBottomRing', {
    position: [0, 0.003, 0],
    rotation: [Math.PI / 2, 0, 0],
  });
  batch.flushInto(shell);

  const hitProxy = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 8, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.y = 0.13;
  shell.add(hitProxy);

  shell.traverse((obj) => {
    obj.userData.shellIndex = shellIndex;
  });
  return shell;
}
