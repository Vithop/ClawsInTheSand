import * as THREE from 'three';
import { soundEffects } from '../../audio/soundEffects';
import { GeometryBatchCollector } from '../../threeJSAssets/shared/geometryBatcher';
import type { CameraPoseTarget } from '../scene/cameraGlideController';
import type { MinigameController, MinigameEnterContext, MinigameHudState } from './minigameTypes';

const PAVILION_X = 7.1;
const TABLE_TOP_Y = 0.5;
const PAVILION_Z = 1.8;
const SHELL_SPACING = 0.72;

type ShufflePhase =
  'reveal' | 'settle' | 'shuffling' | 'picking' | 'wrong_wobble' | 'round_clear' | 'won';

interface SwapStep {
  slotA: number;
  slotB: number;
}

export class ShellShuffle3D implements MinigameController {
  readonly id = 'shell_shuffle' as const;
  readonly title = '3D Coconut Shell Shuffle';
  readonly realmId = 'castle' as const;
  readonly group = new THREE.Group();

  private readonly shells: THREE.Group[] = [];
  private readonly shellHits: THREE.Mesh[] = [];
  private readonly pearlMesh: THREE.Mesh;

  private ctx: MinigameEnterContext | null = null;
  private phase: ShufflePhase = 'reveal';
  private phaseTimer = 0;
  private round = 0; // 0, 1, 2
  private pearlShellIdx = 1;
  private slotToShell = [0, 1, 2];
  private swapQueue: SwapStep[] = [];
  private currentSwap: SwapStep | null = null;
  private swapElapsed = 0;
  private swapDuration = 0.48;
  private wobbleShellIdx = -1;
  private statusLine = 'Watch the glowing pearl!';

  constructor() {
    this.group.name = 'minigame_shell_shuffle';
    this.group.position.set(PAVILION_X, TABLE_TOP_Y, PAVILION_Z);

    const shellMat = new THREE.MeshStandardMaterial({ color: '#6b3e26', roughness: 0.88 });
    const rimMat = new THREE.MeshStandardMaterial({ color: '#9c6644', roughness: 0.82 });
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    for (let i = 0; i < 3; i++) {
      const shell = new THREE.Group();
      shell.name = `coconut_shell_${i}`;
      const col = new GeometryBatchCollector();
      col.add(new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), shellMat, {
        scale: [1, 0.92, 1],
      });
      col.add(new THREE.TorusGeometry(0.23, 0.022, 6, 16), rimMat, {
        position: [0, 0.015, 0],
        rotation: [Math.PI / 2, 0, 0],
      });
      col.build(shell, { namePrefix: `shell_${i}` });

      const hit = new THREE.Mesh(new THREE.SphereGeometry(0.29, 8, 6), hitMat);
      hit.position.y = 0.12;
      hit.userData.shellIdx = i;
      shell.add(hit);
      this.shellHits.push(hit);

      shell.position.set((i - 1) * SHELL_SPACING, 0.01, 0);
      this.group.add(shell);
      this.shells.push(shell);
    }

    this.pearlMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 12, 10),
      new THREE.MeshStandardMaterial({
        color: '#fef08a',
        emissive: '#fb7185',
        emissiveIntensity: 0.75,
        roughness: 0.18,
      }),
    );
    this.pearlMesh.name = 'shuffle_pearl';
    this.group.add(this.pearlMesh);
  }

  getBaseCameraPose(): CameraPoseTarget {
    return {
      position: new THREE.Vector3(7.1, 1.85, 3.95),
      lookAt: new THREE.Vector3(7.1, 0.63, 1.65),
      fov: 50,
    };
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  enter(ctx: MinigameEnterContext): void {
    this.ctx = ctx;
    this.group.visible = true;
    this.round = 0;
    this.startRound(0);
  }

  exit(): void {
    this.ctx = null;
    this.swapQueue = [];
    this.currentSwap = null;
    this.resetShellPositions();
    this.pearlMesh.visible = false;
  }

  private resetShellPositions(): void {
    this.slotToShell = [0, 1, 2];
    for (let i = 0; i < 3; i++) {
      this.shells[i].position.set((i - 1) * SHELL_SPACING, 0.01, 0);
      this.shells[i].rotation.set(0, 0, 0);
    }
  }

  private startRound(roundIdx: number): void {
    this.round = roundIdx;
    this.resetShellPositions();
    this.pearlShellIdx = Math.floor(Math.random() * 3);
    this.pearlMesh.visible = true;
    this.pearlMesh.position.set((this.pearlShellIdx - 1) * SHELL_SPACING, 0.09, 0);

    const swapCount = 3 + roundIdx * 2; // 5, 7, 9? Wait: blueprint says 3+round*2 = 5/7/9 for round 1/2/3 -> use 5 + roundIdx * 2
    const totalSwaps = 5 + roundIdx * 2;
    this.swapDuration = Math.max(0.28, 0.48 - roundIdx * 0.06);
    this.swapQueue = [];
    let lastPair = '';
    for (let i = 0; i < totalSwaps; i++) {
      let a = Math.floor(Math.random() * 3);
      let b = (a + 1 + Math.floor(Math.random() * 2)) % 3;
      if (a > b) [a, b] = [b, a];
      const key = `${a}-${b}`;
      if (key === lastPair) {
        b = (b + 1) % 3;
        if (b === a) b = (b + 1) % 3;
      }
      lastPair = `${Math.min(a, b)}-${Math.max(a, b)}`;
      this.swapQueue.push({ slotA: a, slotB: b });
    }
    void swapCount;

    this.phase = 'reveal';
    this.phaseTimer = 0;
    this.currentSwap = null;
    this.statusLine = `Round ${roundIdx + 1}/3: Watch the glowing pearl!`;
    this.ctx?.onHudChanged();
  }

  update(dt: number, elapsedTime: number): void {
    if (!this.ctx) return;

    if (this.pearlMesh.visible) {
      this.pearlMesh.position.y = 0.09 + Math.sin(elapsedTime * 4.5) * 0.018;
    }

    if (this.phase === 'reveal') {
      this.phaseTimer += dt;
      const p = Math.min(1, this.phaseTimer / 1.45);
      const lift = p < 0.7 ? Math.sin((p / 0.7) * Math.PI * 0.5) : 1 - (p - 0.7) / 0.3;
      this.shells[this.pearlShellIdx].position.y = 0.01 + Math.pow(Math.max(0, lift), 0.9) * 0.35;
      if (p >= 1) {
        this.shells[this.pearlShellIdx].position.y = 0.01;
        this.pearlMesh.visible = false;
        this.phase = 'shuffling';
        this.statusLine = `Round ${this.round + 1}/3: Follow the shell...`;
        this.ctx.onHudChanged();
      }
      return;
    }

    if (this.phase === 'shuffling') {
      if (!this.currentSwap) {
        this.currentSwap = this.swapQueue.shift() ?? null;
        this.swapElapsed = 0;
        if (!this.currentSwap) {
          this.phase = 'picking';
          this.statusLine = 'Pick the shell hiding the pearl!';
          this.ctx.onHudChanged();
          return;
        }
        soundEffects.playShellTap();
      }

      this.swapElapsed += dt;
      const p = Math.min(1, this.swapElapsed / this.swapDuration);
      const smooth = p * p * (3 - 2 * p);
      const { slotA, slotB } = this.currentSwap;
      const shellA = this.shells[this.slotToShell[slotA]];
      const shellB = this.shells[this.slotToShell[slotB]];
      const xA = (slotA - 1) * SHELL_SPACING;
      const xB = (slotB - 1) * SHELL_SPACING;

      shellA.position.x = THREE.MathUtils.lerp(xA, xB, smooth);
      shellB.position.x = THREE.MathUtils.lerp(xB, xA, smooth);
      shellA.position.z = Math.sin(p * Math.PI) * 0.34;
      shellB.position.z = -Math.sin(p * Math.PI) * 0.34;
      shellA.position.y = 0.01 + Math.sin(p * Math.PI) * 0.06;
      shellB.position.y = 0.01 + Math.sin(p * Math.PI) * 0.06;
      shellA.rotation.z = Math.sin(p * Math.PI) * 0.1;
      shellB.rotation.z = -Math.sin(p * Math.PI) * 0.1;

      if (p >= 1) {
        shellA.position.set(xB, 0.01, 0);
        shellB.position.set(xA, 0.01, 0);
        shellA.rotation.z = 0;
        shellB.rotation.z = 0;
        const tmp = this.slotToShell[slotA];
        this.slotToShell[slotA] = this.slotToShell[slotB];
        this.slotToShell[slotB] = tmp;
        this.currentSwap = null;
      }
      return;
    }

    if (this.phase === 'wrong_wobble') {
      this.phaseTimer += dt;
      const p = Math.min(1, this.phaseTimer / 0.45);
      if (this.wobbleShellIdx >= 0) {
        this.shells[this.wobbleShellIdx].rotation.z = Math.sin(p * Math.PI * 6) * 0.18 * (1 - p);
      }
      if (p >= 1) {
        if (this.wobbleShellIdx >= 0) this.shells[this.wobbleShellIdx].rotation.z = 0;
        this.pearlMesh.visible = true;
        const winSlot = this.slotToShell.indexOf(this.pearlShellIdx);
        this.pearlMesh.position.set((winSlot - 1) * SHELL_SPACING, 0.09, 0);
        this.shells[this.pearlShellIdx].position.y = 0.32;
      }
      return;
    }

    if (this.phase === 'round_clear') {
      this.phaseTimer += dt;
      this.shells[this.pearlShellIdx].position.y = 0.34;
      if (this.phaseTimer >= 1.15) {
        this.startRound(this.round + 1);
      }
    }
  }

  private pickSlot(slotIdx: number): void {
    if (this.phase !== 'picking' || slotIdx < 0 || slotIdx > 2 || !this.ctx) return;
    const pickedShell = this.slotToShell[slotIdx];
    soundEffects.playShellTap();

    if (pickedShell === this.pearlShellIdx) {
      this.pearlMesh.visible = true;
      this.pearlMesh.position.set((slotIdx - 1) * SHELL_SPACING, 0.09, 0);
      this.shells[pickedShell].position.y = 0.34;
      soundEffects.playSparkleChime();
      this.ctx.onSpawnBurst(
        new THREE.Vector3(
          PAVILION_X + (slotIdx - 1) * SHELL_SPACING,
          TABLE_TOP_Y + 0.25,
          PAVILION_Z,
        ),
        14,
        true,
      );

      if (this.round >= 2) {
        this.phase = 'won';
        this.statusLine = '3/3 Rounds Cleared! Coral Castle Rune Claimed!';
        this.ctx.onWinRune('castle');
      } else {
        this.phase = 'round_clear';
        this.phaseTimer = 0;
        this.statusLine = `Nice eyes! Next round speeds up...`;
      }
    } else {
      this.wobbleShellIdx = pickedShell;
      this.phase = 'wrong_wobble';
      this.phaseTimer = 0;
      this.statusLine = 'Empty coconut! Pinchy giggles—try again!';
    }
    this.ctx.onHudChanged();
  }

  handlePointerClick(raycaster: THREE.Raycaster): boolean {
    if (this.phase !== 'picking') return false;
    const hits = raycaster.intersectObjects(this.shellHits, false);
    if (hits.length === 0) return false;
    const shellIdx = hits[0].object.userData.shellIdx as number;
    const slotIdx = this.slotToShell.indexOf(shellIdx);
    if (slotIdx !== -1) {
      this.pickSlot(slotIdx);
      return true;
    }
    return false;
  }

  handleKeyDown(e: KeyboardEvent): boolean {
    if (e.key === '1') {
      this.pickSlot(0);
      return true;
    }
    if (e.key === '2') {
      this.pickSlot(1);
      return true;
    }
    if (e.key === '3') {
      this.pickSlot(2);
      return true;
    }
    if (
      (e.key === 'r' || e.key === 'R') &&
      (this.phase === 'wrong_wobble' || this.phase === 'won')
    ) {
      this.startRound(this.phase === 'won' ? 0 : this.round);
      return true;
    }
    return false;
  }

  handleHudAction(actionId: string): void {
    if (actionId === 'pick_0') this.pickSlot(0);
    else if (actionId === 'pick_1') this.pickSlot(1);
    else if (actionId === 'pick_2') this.pickSlot(2);
    else if (actionId === 'retry') this.startRound(this.phase === 'won' ? 0 : this.round);
  }

  getHudState(): MinigameHudState {
    const actions: MinigameHudState['actions'] =
      this.phase === 'picking'
        ? [
            { id: 'pick_0', label: 'Left Shell', keyHint: '1', tone: 'primary' },
            { id: 'pick_1', label: 'Middle Shell', keyHint: '2', tone: 'primary' },
            { id: 'pick_2', label: 'Right Shell', keyHint: '3', tone: 'primary' },
          ]
        : this.phase === 'wrong_wobble' || this.phase === 'won'
          ? [
              {
                id: 'retry',
                label: this.phase === 'won' ? 'Play Again' : 'Retry Round',
                keyHint: 'R',
                tone: 'accent',
              },
            ]
          : [];

    return {
      id: this.id,
      title: this.title,
      statusLine: this.statusLine,
      scoreLine: `Round ${Math.min(3, this.round + 1)} / 3`,
      phase: this.phase === 'won' ? 'won' : this.phase === 'wrong_wobble' ? 'lost' : 'playing',
      actions,
    };
  }
}
