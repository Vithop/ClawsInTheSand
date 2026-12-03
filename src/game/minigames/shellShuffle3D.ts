import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { GeometryBatchCollector } from '../../threeJSAssets/shared/geometryBatcher';
import { type CameraGlideTarget } from '../scene/islandInteractionManager';
import { type MinigameController, type MinigameHudState } from './minigameTypes';

function buildCoconutShellCup(shellIndex: number): THREE.Group {
  const shell = new THREE.Group();
  shell.name = `ShuffleCoconut_${shellIndex}`;
  shell.userData.shellIndex = shellIndex;
  const batch = new GeometryBatchCollector();

  const huskMat = new THREE.MeshStandardMaterial({
    color: 0x6b3b1c,
    roughness: 0.88,
    metalness: 0.04,
  });
  const fiberMat = new THREE.MeshStandardMaterial({
    color: 0x4a2511,
    roughness: 0.95,
  });
  const meatMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.58,
  });
  const innerMeatMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    roughness: 0.55,
    side: THREE.BackSide,
  });

  // Main inverted half-coconut dome
  batch.add(
    new THREE.SphereGeometry(0.24, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
    huskMat,
    'CoconutHusk',
    { scale: [1.04, 0.96, 1.04] }
  );

  // Creamy white coconut meat visible inside & along the cut rim when lifted
  batch.add(
    new THREE.SphereGeometry(0.218, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54),
    innerMeatMat,
    'CoconutInnerMeat',
    { scale: [1.02, 0.93, 1.02] }
  );
  batch.add(new THREE.TorusGeometry(0.232, 0.017, 7, 22), meatMat, 'CoconutMeatRim', {
    position: [0, 0.014, 0],
    rotation: [Math.PI / 2, 0, 0],
  });

  // Subtle vertical fibrous husk ridges around the brown shell
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    batch.add(new THREE.CylinderGeometry(0.008, 0.013, 0.23, 6), fiberMat, 'CoconutFibers', {
      position: [Math.sin(a) * 0.165, 0.115, Math.cos(a) * 0.165],
      rotation: [Math.cos(a) * 0.56, 0, -Math.sin(a) * 0.56],
    });
  }

  // Three iconic dark coconut eyes (pores) near the crown
  const eyeOffsets: Array<[number, number, number]> = [
    [-0.048, 0.215, 0.036],
    [0.048, 0.215, 0.036],
    [0, 0.222, -0.045],
  ];
  for (const [ex, ey, ez] of eyeOffsets) {
    batch.add(new THREE.SphereGeometry(0.026, 8, 6), fiberMat, 'CoconutEyes', {
      position: [ex, ey, ez],
      scale: [1.1, 0.55, 1.1],
    });
  }

  batch.flushInto(shell);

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
 * Castle Realm Mini-Game (Pinchy): 3D Coconut Shell Shuffle on the Seaside Shell Pavilion Table.
 * 3 escalating rounds of inverted coconut shells sliding over a deep teal beach mat.
 */
export class ShellShuffle3D implements MinigameController {
  public readonly realmId = 'castle' as const;
  private readonly group = new THREE.Group();
  private readonly shells: THREE.Group[] = [];
  private readonly pearl: THREE.Group;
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

    // High-contrast gleaming pearl with golden pedestal ring & grounding shadow on the teal mat
    this.pearl = new THREE.Group();
    const pearlOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 18, 14),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfef08a,
        emissiveIntensity: 0.42,
        roughness: 0.12,
        metalness: 0.18,
      })
    );
    pearlOrb.position.y = 0.11;
    const pearlRing = new THREE.Mesh(
      new THREE.RingGeometry(0.12, 0.16, 24),
      new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide })
    );
    pearlRing.rotation.x = -Math.PI / 2;
    pearlRing.position.y = 0.008;
    const pearlShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.12, 20),
      new THREE.MeshBasicMaterial({ color: 0x042f2e, transparent: true, opacity: 0.65 })
    );
    pearlShadow.rotation.x = -Math.PI / 2;
    pearlShadow.position.y = 0.006;
    this.pearl.add(pearlShadow, pearlRing, pearlOrb);
    this.pearl.position.set(0, 0, 0);
    this.group.add(this.pearl);

    for (let i = 0; i < 3; i++) {
      const shell = buildCoconutShellCup(i);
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
    this.slotToShell = [0, 1, 2];
    this.pearlSlot = Math.floor(Math.random() * 3);
    this.swapsRemaining = 3 + this.round * 2;
    this.activeSwap = null;
    this.syncShellPositions(0.36);
    this.pearl.visible = true;
    this.pearl.position.set((this.pearlSlot - 1) * 0.72, 0, 0);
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
    this.syncShellPositions(0.36);
    this.pearl.visible = true;
    this.pearl.position.set((this.pearlSlot - 1) * 0.72, 0, 0);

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
