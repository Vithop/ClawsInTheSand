import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { GeometryBatchCollector } from '../../threeJSAssets/shared/geometryBatcher';
import { type CameraGlideTarget } from '../scene/islandInteractionManager';
import { type MinigameController, type MinigameHudState } from './minigameTypes';

export interface ShellSwapPose {
  x: number;
  y: number;
  z: number;
  tiltZ: number;
}

export function easeInOutCubic(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

export function computeShellLiftY(fromY: number, toY: number, progress: number): number {
  const eased = easeInOutCubic(progress);
  return fromY + (toY - fromY) * eased;
}

export function computeShellSwapPose(
  fromX: number,
  toX: number,
  progress: number,
  arcSign: 1 | -1
): ShellSwapPose {
  const clamped = Math.max(0, Math.min(1, progress));
  const eased = easeInOutCubic(clamped);
  const arc = Math.sin(eased * Math.PI);
  const dir = Math.sign(toX - fromX) || 1;
  return {
    x: fromX + (toX - fromX) * eased,
    y: 0.01 + arc * 0.06,
    z: arc * 0.34 * arcSign,
    tiltZ: -Math.sin(clamped * Math.PI * 2) * 0.1 * dir,
  };
}

function createCoconutShellTexture(): THREE.CanvasTexture | null {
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
  const eyeAngles = [0.18, 0.52, 0.84];
  for (const u of eyeAngles) {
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

function buildCoconutShellCup(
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
  const rimCutMat = new THREE.MeshStandardMaterial({
    color: 0x3b1d0b,
    roughness: 0.92,
  });
  const meatMat = new THREE.MeshStandardMaterial({
    color: 0xfefce8,
    roughness: 0.52,
    side: THREE.DoubleSide,
  });

  // Smooth rounded oval half-coconut outer shell (taller egg-like profile, no spikes)
  batch.add(
    new THREE.SphereGeometry(0.24, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
    huskMat,
    'CoconutHusk',
    { scale: [1.02, 1.08, 1.02] }
  );

  // Creamy white coconut meat lining strictly inside the shell (visible underneath when lifted)
  batch.add(
    new THREE.SphereGeometry(0.208, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0xfffef5, roughness: 0.5, side: THREE.BackSide }),
    'CoconutInnerMeat',
    { scale: [1.0, 1.04, 1.0] }
  );

  // Clean horizontal cut bottom face: thin dark brown outer shell edge + crisp white coconut meat ring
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

/**
 * Castle Realm Mini-Game (Pinchy): 3D Coconut Shell Shuffle on the Seaside Shell Pavilion Table.
 * 3 escalating rounds of inverted coconut shells sliding over a deep teal beach mat.
 */
export class ShellShuffle3D implements MinigameController {
  public readonly realmId = 'castle' as const;
  private readonly group = new THREE.Group();
  private readonly shells: THREE.Group[] = [];
  private readonly pearl: THREE.Group;
  private readonly pearlOrb: THREE.Mesh;
  private readonly pearlRing: THREE.Mesh;
  private readonly origin: THREE.Vector3;

  private round = 1;
  private readonly maxRounds = 3;
  private phase: 'reveal' | 'shuffling' | 'picking' | 'won' | 'lost' = 'reveal';
  private pearlSlot = 1;
  private slotToShell = [0, 1, 2];
  private phaseTimer = 0;
  private swapsRemaining = 0;
  private isSettlingToShuffle = false;
  private wobbleTimer = 0;
  private pickedWrongShellIdx = -1;
  private liftAnim: {
    fromY: number;
    toY: number;
    progress: number;
    duration: number;
  } | null = null;
  private activeSwap: { a: number; b: number; progress: number; duration: number } | null = null;
  private readonly onWin: () => void;
  private readonly onNotify: () => void;

  constructor(
    scene: THREE.Scene,
    pavilionStationPos: THREE.Vector3,
    onWin: () => void,
    onNotify: () => void
  ) {
    // Sits squarely atop the scenic Seaside Shell Pavilion woven table (y = 0.47)
    this.origin = new THREE.Vector3(pavilionStationPos.x, 0.47, pavilionStationPos.z);
    this.onWin = onWin;
    this.onNotify = onNotify;
    this.group.position.copy(this.origin);

    // High-contrast gleaming pearl with golden pedestal ring & grounding shadow on the teal mat
    this.pearl = new THREE.Group();
    this.pearlOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 18, 14),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfef08a,
        emissiveIntensity: 0.42,
        roughness: 0.12,
        metalness: 0.18,
      })
    );
    this.pearlOrb.position.y = 0.11;
    this.pearlRing = new THREE.Mesh(
      new THREE.RingGeometry(0.12, 0.16, 24),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide })
    );
    this.pearlRing.rotation.x = -Math.PI / 2;
    this.pearlRing.position.y = 0.008;
    const pearlShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.12, 20),
      new THREE.MeshBasicMaterial({ color: 0x042f2e, transparent: true, opacity: 0.65 })
    );
    pearlShadow.rotation.x = -Math.PI / 2;
    pearlShadow.position.y = 0.006;
    this.pearl.add(pearlShadow, this.pearlRing, this.pearlOrb);
    this.pearl.position.set(0, 0, 0);
    this.group.add(this.pearl);

    const huskTex = createCoconutShellTexture();
    for (let i = 0; i < 3; i++) {
      const shell = buildCoconutShellCup(i, huskTex);
      shell.position.set((i - 1) * 0.72, 0.01, 0);
      this.shells.push(shell);
      this.group.add(shell);
    }

    // Show the 3 coconut shells resting cleanly on the pavilion table even while exploring
    this.pearl.visible = false;
    this.group.visible = true;
    scene.add(this.group);
  }

  public getCameraTarget(): CameraGlideTarget {
    return {
      position: new THREE.Vector3(this.origin.x, this.origin.y + 1.38, this.origin.z + 2.15),
      lookAt: new THREE.Vector3(this.origin.x, this.origin.y + 0.16, this.origin.z - 0.15),
      fov: 50,
    };
  }

  public getHudState(): MinigameHudState {
    return {
      realmId: this.realmId,
      title: 'Castle Realm — 3D Coconut Shell Shuffle',
      subtitle:
        this.phase === 'reveal'
          ? 'Watch the glowing pearl!'
          : this.phase === 'shuffling'
            ? 'Keep your eyes on the coconut...'
            : this.phase === 'picking'
              ? 'Which coconut hides the pearl? Click or press [1] [2] [3]'
              : this.phase === 'won'
                ? 'Pinchy applauds! You won the Coral Castle Rune!'
                : 'Wrong coconut! Pinchy snickers.',
      controlsHint: 'Click a coconut or press [1] [2] [3] · [Esc] Exit',
      status: this.phase === 'won' ? 'won' : this.phase === 'lost' ? 'lost' : 'playing',
      scoreLabel: `Round ${this.round} / ${this.maxRounds}`,
      actionButtons:
        this.phase === 'picking'
          ? [
              { id: 'pick-0', label: 'Left [1]' },
              { id: 'pick-1', label: 'Middle [2]' },
              { id: 'pick-2', label: 'Right [3]' },
            ]
          : undefined,
    };
  }

  public start(): void {
    this.group.visible = true;
    this.round = 1;
    this.startRound();
  }

  private startRound(): void {
    this.phase = 'reveal';
    this.phaseTimer = 1.45;
    this.isSettlingToShuffle = false;
    this.wobbleTimer = 0;
    this.pickedWrongShellIdx = -1;
    this.slotToShell = [0, 1, 2];
    this.pearlSlot = Math.floor(Math.random() * 3);
    this.swapsRemaining = 3 + this.round * 2;
    this.activeSwap = null;
    this.syncShellPositions(0.01);
    this.liftAnim = { fromY: 0.01, toY: 0.36, progress: 0, duration: 0.26 };
    this.pearl.visible = true;
    this.pearl.position.set((this.pearlSlot - 1) * 0.72, 0, 0);
    this.onNotify();
  }

  private syncShellPositions(liftY: number): void {
    for (let slot = 0; slot < 3; slot++) {
      const shellIdx = this.slotToShell[slot];
      this.shells[shellIdx].position.set((slot - 1) * 0.72, liftY, 0);
      this.shells[shellIdx].rotation.set(0, 0, 0);
    }
  }

  private pickSlot(slot: number): void {
    if (this.phase !== 'picking' || slot < 0 || slot > 2) return;
    soundManager.playShellTap();
    this.pearl.visible = true;
    this.pearl.position.set((this.pearlSlot - 1) * 0.72, 0, 0);

    if (slot === this.pearlSlot) {
      if (this.round >= this.maxRounds) {
        this.phase = 'won';
        this.liftAnim = { fromY: 0.01, toY: 0.36, progress: 0, duration: 0.26 };
        soundManager.playRuneChime(1);
        this.onWin();
      } else {
        this.round++;
        this.startRound();
        return;
      }
    } else {
      this.phase = 'lost';
      this.pickedWrongShellIdx = this.slotToShell[slot];
      this.wobbleTimer = 0.45;
      this.liftAnim = { fromY: 0.01, toY: 0.36, progress: 0, duration: 0.26 };
    }
    this.onNotify();
  }

  public handleKeyDown(e: KeyboardEvent): void {
    if (e.key === '1') this.pickSlot(0);
    else if (e.key === '2') this.pickSlot(1);
    else if (e.key === '3') this.pickSlot(2);
  }

  public handleAction(actionId: string): void {
    if (actionId === 'pick-0') this.pickSlot(0);
    else if (actionId === 'pick-1') this.pickSlot(1);
    else if (actionId === 'pick-2') this.pickSlot(2);
    else if (actionId === 'retry') this.start();
  }

  public handlePointerClick(raycaster: THREE.Raycaster): void {
    if (this.phase !== 'picking') return;
    const hits = raycaster.intersectObjects(this.shells, true);
    if (hits.length === 0) return;
    const shellIdx = hits[0].object.userData.shellIndex;
    if (typeof shellIdx !== 'number') return;
    const slot = this.slotToShell.indexOf(shellIdx);
    if (slot !== -1) this.pickSlot(slot);
  }

  public update(dt: number, totalTime = 0): void {
    if (!this.group.visible) return;

    if (this.pearl.visible) {
      this.pearlOrb.position.y = 0.12 + Math.sin(totalTime * 4.5) * 0.022;
      this.pearlRing.scale.setScalar(1 + Math.sin(totalTime * 5.0) * 0.08);
    }

    if (this.liftAnim) {
      this.liftAnim.progress += dt / this.liftAnim.duration;
      const y = computeShellLiftY(this.liftAnim.fromY, this.liftAnim.toY, this.liftAnim.progress);
      this.syncShellPositions(y);
      if (this.liftAnim.progress >= 1) {
        this.syncShellPositions(this.liftAnim.toY);
        this.liftAnim = null;
        if (this.isSettlingToShuffle) {
          this.isSettlingToShuffle = false;
          this.pearl.visible = false;
          this.phase = 'shuffling';
          this.onNotify();
        }
      }
    }

    if (this.wobbleTimer > 0 && this.pickedWrongShellIdx >= 0) {
      this.wobbleTimer = Math.max(0, this.wobbleTimer - dt);
      const decay = this.wobbleTimer / 0.45;
      this.shells[this.pickedWrongShellIdx].rotation.z =
        Math.sin((1 - decay) * Math.PI * 5) * 0.16 * decay;
    }

    if (this.phase === 'reveal') {
      if (!this.isSettlingToShuffle) {
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) {
          this.isSettlingToShuffle = true;
          this.liftAnim = { fromY: 0.36, toY: 0.01, progress: 0, duration: 0.24 };
        }
      }
      return;
    }

    if (this.phase === 'shuffling') {
      if (!this.activeSwap) {
        if (this.swapsRemaining <= 0) {
          this.phase = 'picking';
          this.onNotify();
          return;
        }
        const a = Math.floor(Math.random() * 3);
        const b = (a + 1 + Math.floor(Math.random() * 2)) % 3;
        this.activeSwap = {
          a,
          b,
          progress: 0,
          duration: Math.max(0.28, 0.48 - this.round * 0.06),
        };
        soundManager.playShellTap();
      }

      const swap = this.activeSwap;
      swap.progress += dt / swap.duration;
      const ax = (swap.a - 1) * 0.72;
      const bx = (swap.b - 1) * 0.72;
      const shellA = this.shells[this.slotToShell[swap.a]];
      const shellB = this.shells[this.slotToShell[swap.b]];
      const poseA = computeShellSwapPose(ax, bx, swap.progress, 1);
      const poseB = computeShellSwapPose(bx, ax, swap.progress, -1);

      shellA.position.set(poseA.x, poseA.y, poseA.z);
      shellA.rotation.z = poseA.tiltZ;
      shellB.position.set(poseB.x, poseB.y, poseB.z);
      shellB.rotation.z = poseB.tiltZ;

      if (swap.progress >= 1) {
        shellA.rotation.z = 0;
        shellB.rotation.z = 0;
        const tmp = this.slotToShell[swap.a];
        this.slotToShell[swap.a] = this.slotToShell[swap.b];
        this.slotToShell[swap.b] = tmp;
        if (this.pearlSlot === swap.a) this.pearlSlot = swap.b;
        else if (this.pearlSlot === swap.b) this.pearlSlot = swap.a;
        this.swapsRemaining--;
        this.activeSwap = null;
      }
    }
  }

  public dispose(): void {
    this.pearl.visible = false;
    this.syncShellPositions(0.01);
  }
}
