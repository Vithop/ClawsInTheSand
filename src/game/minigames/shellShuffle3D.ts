import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { type CameraGlideTarget } from '../scene/islandInteractionManager';
import { type MinigameController, type MinigameHudState } from './minigameTypes';

function buildFlutedScallopShell(shellIndex: number): THREE.Group {
  const shell = new THREE.Group();
  shell.name = `ShuffleShell_${shellIndex}`;
  shell.userData.shellIndex = shellIndex;

  const mainMat = new THREE.MeshStandardMaterial({
    color: 0xfda4af,
    roughness: 0.52,
    metalness: 0.08,
  });
  const ribMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    roughness: 0.45,
    metalness: 0.06,
  });
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0xfff1f2,
    roughness: 0.3,
    side: THREE.BackSide,
  });

  // Main fluted scallop dome
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
    mainMat
  );
  dome.scale.set(1.06, 0.92, 1.0);
  shell.add(dome);

  const inner = new THREE.Mesh(
    new THREE.SphereGeometry(0.228, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54),
    innerMat
  );
  inner.scale.set(1.04, 0.9, 0.98);
  shell.add(inner);

  // Radiating scallop ridges fanning across the dome
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.028, 0.24, 7), ribMat);
    ridge.position.set(Math.sin(a) * 0.145, 0.115, Math.cos(a) * 0.135);
    ridge.rotation.x = Math.cos(a) * 0.65;
    ridge.rotation.z = -Math.sin(a) * 0.65;
    shell.add(ridge);
  }

  // Scallop crown hinge bead at top
  const umbo = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), ribMat);
  umbo.position.set(0, 0.22, -0.02);
  shell.add(umbo);

  const hitProxy = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 8, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.y = 0.12;
  shell.add(hitProxy);

  shell.traverse((obj) => {
    obj.userData.shellIndex = shellIndex;
  });
  return shell;
}

/**
 * Castle Realm Mini-Game (Pinchy): 3D Shell Shuffle on the Seaside Shell Pavilion Table.
 * 3 escalating rounds of sculpted fluted scallop shells sliding over a woven beach mat.
 */
export class ShellShuffle3D implements MinigameController {
  public readonly realmId = 'castle' as const;
  private readonly group = new THREE.Group();
  private readonly shells: THREE.Group[] = [];
  private readonly pearl: THREE.Mesh;
  private readonly origin: THREE.Vector3;

  private round = 1;
  private readonly maxRounds = 3;
  private phase: 'reveal' | 'shuffling' | 'picking' | 'won' | 'lost' = 'reveal';
  private pearlSlot = 1;
  private slotToShell = [0, 1, 2];
  private phaseTimer = 0;
  private swapsRemaining = 0;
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

    const pearlMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfde047,
      emissiveIntensity: 0.75,
      roughness: 0.18,
      metalness: 0.2,
    });
    this.pearl = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), pearlMat);
    this.pearl.position.set(0, 0.1, 0);
    this.group.add(this.pearl);

    for (let i = 0; i < 3; i++) {
      const shell = buildFlutedScallopShell(i);
      shell.position.set((i - 1) * 0.72, 0.01, 0);
      this.shells.push(shell);
      this.group.add(shell);
    }

    // Show the 3 shells resting cleanly on the pavilion table even while exploring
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
      title: 'Castle Realm — 3D Shell Shuffle',
      subtitle:
        this.phase === 'reveal'
          ? 'Watch the glowing pearl!'
          : this.phase === 'shuffling'
            ? 'Keep your eyes on the shell...'
            : this.phase === 'picking'
              ? 'Which shell hides the pearl? Click or press [1] [2] [3]'
              : this.phase === 'won'
                ? 'Pinchy applauds! You won the Coral Castle Rune!'
                : 'Wrong shell! Pinchy snickers.',
      controlsHint: 'Click a shell or press [1] [2] [3] · [Esc] Exit',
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
    this.phaseTimer = 1.35;
    this.slotToShell = [0, 1, 2];
    this.pearlSlot = Math.floor(Math.random() * 3);
    this.swapsRemaining = 3 + this.round * 2;
    this.activeSwap = null;
    this.syncShellPositions(0.3);
    this.pearl.visible = true;
    this.pearl.position.set((this.pearlSlot - 1) * 0.72, 0.1, 0);
    this.onNotify();
  }

  private syncShellPositions(liftY: number): void {
    for (let slot = 0; slot < 3; slot++) {
      const shellIdx = this.slotToShell[slot];
      this.shells[shellIdx].position.set((slot - 1) * 0.72, liftY, 0);
    }
  }

  private pickSlot(slot: number): void {
    if (this.phase !== 'picking' || slot < 0 || slot > 2) return;
    soundManager.playShellTap();
    this.syncShellPositions(0.32);
    this.pearl.visible = true;
    this.pearl.position.set((this.pearlSlot - 1) * 0.72, 0.1, 0);

    if (slot === this.pearlSlot) {
      if (this.round >= this.maxRounds) {
        this.phase = 'won';
        soundManager.playRuneChime(1);
        this.onWin();
      } else {
        this.round++;
        this.startRound();
        return;
      }
    } else {
      this.phase = 'lost';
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

  public update(dt: number): void {
    if (!this.group.visible) return;
    if (this.phase === 'reveal') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.pearl.visible = false;
        this.syncShellPositions(0.01);
        this.phase = 'shuffling';
        this.onNotify();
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
          duration: Math.max(0.26, 0.46 - this.round * 0.06),
        };
        soundManager.playShellTap();
      }

      const swap = this.activeSwap;
      swap.progress += dt / swap.duration;
      const t = Math.min(1, swap.progress);
      const ax = (swap.a - 1) * 0.72;
      const bx = (swap.b - 1) * 0.72;
      const shellA = this.shells[this.slotToShell[swap.a]];
      const shellB = this.shells[this.slotToShell[swap.b]];
      const arc = Math.sin(t * Math.PI) * 0.34;

      shellA.position.set(THREE.MathUtils.lerp(ax, bx, t), 0.01, arc);
      shellB.position.set(THREE.MathUtils.lerp(bx, ax, t), 0.01, -arc);

      if (t >= 1) {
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
