import * as THREE from 'three';
import { soundEffects } from '../../audio/soundEffects';
import { GeometryBatchCollector } from '../../threeJSAssets/shared/geometryBatcher';
import type { CameraPoseTarget } from '../scene/cameraGlideController';
import type { MinigameController, MinigameEnterContext, MinigameHudState } from './minigameTypes';

const PIER_X = -14.0;
const PIER_DECK_Y = 0.43;
const PIER_Z = 4.65;

const CONCH_SPECS = [
  { color: '#f43f5e', label: 'Coral C5', x: -0.78 },
  { color: '#f59e0b', label: 'Amber E5', x: -0.26 },
  { color: '#38bdf8', label: 'Azure G5', x: 0.26 },
  { color: '#a855f7', label: 'Plum B5', x: 0.78 },
] as const;

const ROUND_LENGTHS = [3, 4, 5] as const;

function generateMelodySequence(len: number): number[] {
  const seq: number[] = [];
  for (let i = 0; i < len; i++) {
    let note = Math.floor(Math.random() * 4);
    if (i >= 2 && seq[i - 1] === note && seq[i - 2] === note) {
      note = (note + 1 + Math.floor(Math.random() * 3)) % 4;
    }
    seq.push(note);
  }
  return seq;
}

export class ConchMelody3D implements MinigameController {
  readonly id = 'conch_melody' as const;
  readonly title = 'Conch Shell Melody';
  readonly realmId = 'sky' as const;
  readonly group = new THREE.Group();

  private readonly conchGroups: THREE.Group[] = [];
  private readonly conchMats: THREE.MeshStandardMaterial[] = [];
  private readonly conchHits: THREE.Mesh[] = [];
  private readonly glowTimers = [0, 0, 0, 0];

  private ctx: MinigameEnterContext | null = null;
  private round = 0;
  private sequence: number[] = [];
  private playbackIdx = 0;
  private playbackTimer = 0;
  private inputIdx = 0;
  private hearts = 2;
  private encoreUsedThisRound = false;
  private phase: 'demo' | 'input' | 'round_clear' | 'won' | 'lost' = 'demo';
  private pauseTimer = 0;
  private statusLine = 'Listen to Captain Squawk’s conch melody!';

  constructor() {
    this.group.name = 'minigame_conch_melody';
    this.group.position.set(PIER_X, PIER_DECK_Y, PIER_Z);

    const woodMat = new THREE.MeshStandardMaterial({ color: '#785838', roughness: 0.88 });
    const apertureMat = new THREE.MeshStandardMaterial({ color: '#3b0764', roughness: 0.45 });
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    // Low driftwood stand on pier deck
    const stand = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.68), woodMat);
    stand.position.set(0, 0.07, 0);
    stand.receiveShadow = true;
    this.group.add(stand);

    for (let i = 0; i < CONCH_SPECS.length; i++) {
      const spec = CONCH_SPECS[i];
      const cGroup = new THREE.Group();
      cGroup.position.set(spec.x, 0.24, 0);

      const shellMat = new THREE.MeshStandardMaterial({
        color: spec.color,
        emissive: spec.color,
        emissiveIntensity: 0.08,
        roughness: 0.36,
      });
      this.conchMats.push(shellMat);

      const col = new GeometryBatchCollector();
      // Main Queen Conch whorl
      col.add(new THREE.SphereGeometry(0.14, 12, 10), shellMat, {
        scale: [1.0, 0.85, 1.35],
      });
      // Spiral spire tip
      col.add(new THREE.ConeGeometry(0.085, 0.18, 8), shellMat, {
        position: [0, 0.02, -0.17],
        rotation: [-Math.PI / 2.2, 0, 0],
      });
      // Flared lip + recessed dark-plum spiral aperture
      col.add(new THREE.TorusGeometry(0.095, 0.026, 6, 12), shellMat, {
        position: [0, -0.01, 0.12],
        rotation: [0.35, 0, 0],
      });
      col.add(new THREE.SphereGeometry(0.068, 8, 6), apertureMat, {
        position: [0, -0.01, 0.13],
        scale: [0.85, 1.1, 0.45],
      });
      col.build(cGroup, { namePrefix: `conch_${i}` });

      const hit = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), hitMat);
      hit.userData.conchIdx = i;
      cGroup.add(hit);
      this.conchHits.push(hit);

      this.group.add(cGroup);
      this.conchGroups.push(cGroup);
    }
  }

  getBaseCameraPose(): CameraPoseTarget {
    return {
      position: new THREE.Vector3(-13.86, 1.72, 7.5),
      lookAt: new THREE.Vector3(-13.9, 0.84, 4.65),
      fov: 54,
    };
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  enter(ctx: MinigameEnterContext): void {
    this.ctx = ctx;
    this.group.visible = true;
    this.round = 0;
    this.hearts = 2;
    this.startRound(0);
  }

  exit(): void {
    this.ctx = null;
    for (let i = 0; i < 4; i++) {
      this.glowTimers[i] = 0;
      this.conchMats[i].emissiveIntensity = 0.08;
      this.conchGroups[i].position.y = 0.24;
    }
  }

  private startRound(roundIdx: number): void {
    this.round = roundIdx;
    this.sequence = generateMelodySequence(ROUND_LENGTHS[roundIdx]);
    this.encoreUsedThisRound = false;
    this.beginDemo();
  }

  private beginDemo(): void {
    this.phase = 'demo';
    this.playbackIdx = 0;
    this.playbackTimer = 0.45;
    this.inputIdx = 0;
    this.statusLine = `Round ${this.round + 1}/3: Listen closely (${this.sequence.length} notes)...`;
    this.ctx?.onHudChanged();
  }

  private pulseConch(idx: number): void {
    this.glowTimers[idx] = 0.36;
    soundEffects.playConchNote(idx);
  }

  private handleNoteInput(idx: number): void {
    if (this.phase !== 'input' || !this.ctx) return;
    this.pulseConch(idx);

    if (this.sequence[this.inputIdx] === idx) {
      this.inputIdx += 1;
      if (this.inputIdx >= this.sequence.length) {
        soundEffects.playSparkleChime();
        this.ctx.onSpawnBurst(new THREE.Vector3(PIER_X, PIER_DECK_Y + 0.55, PIER_Z), 14, true);
        if (this.round >= ROUND_LENGTHS.length - 1) {
          this.phase = 'won';
          this.statusLine = 'Harmony Complete! Pearl Sky Rune Claimed!';
          this.ctx.onWinRune('sky');
        } else {
          this.phase = 'round_clear';
          this.pauseTimer = 1.05;
          this.statusLine = 'Purrfect pitch! Next melody coming up...';
        }
        this.ctx.onHudChanged();
      } else {
        this.statusLine = `Note ${this.inputIdx}/${this.sequence.length} — keep going!`;
        this.ctx.onHudChanged();
      }
      return;
    }

    // Wrong note: consume forgiveness heart
    this.hearts -= 1;
    soundEffects.playCrabSnap();
    if (this.hearts > 0) {
      this.statusLine = 'Off-key! 1 Heart left—listen again!';
      this.beginDemo();
    } else {
      this.phase = 'lost';
      this.statusLine = 'Out of hearts! Retry from Round 1?';
      this.ctx.onHudChanged();
    }
  }

  private triggerEncore(): void {
    if (this.phase !== 'input' || this.encoreUsedThisRound) return;
    this.encoreUsedThisRound = true;
    this.statusLine = 'Free Encore! Listen again...';
    this.beginDemo();
  }

  update(dt: number, elapsedTime: number): void {
    for (let i = 0; i < 4; i++) {
      if (this.glowTimers[i] > 0) {
        this.glowTimers[i] = Math.max(0, this.glowTimers[i] - dt);
        const g = this.glowTimers[i] / 0.36;
        this.conchMats[i].emissiveIntensity = 0.08 + g * 1.1;
        this.conchGroups[i].position.y = 0.24 + Math.sin(g * Math.PI) * 0.09;
      } else {
        this.conchMats[i].emissiveIntensity = 0.08;
        this.conchGroups[i].position.y = 0.24 + Math.sin(elapsedTime * 2 + i) * 0.008;
      }
    }

    if (!this.ctx) return;

    if (this.phase === 'demo') {
      this.playbackTimer -= dt;
      if (this.playbackTimer <= 0) {
        if (this.playbackIdx < this.sequence.length) {
          this.pulseConch(this.sequence[this.playbackIdx]);
          this.playbackIdx += 1;
          this.playbackTimer = 0.56;
        } else {
          this.phase = 'input';
          this.statusLine = `Your turn! Repeat ${this.sequence.length} notes [1-4].`;
          this.ctx.onHudChanged();
        }
      }
      return;
    }

    if (this.phase === 'round_clear') {
      this.pauseTimer -= dt;
      if (this.pauseTimer <= 0) {
        this.startRound(this.round + 1);
      }
    }
  }

  handlePointerClick(raycaster: THREE.Raycaster): boolean {
    if (this.phase !== 'input') return false;
    const hits = raycaster.intersectObjects(this.conchHits, false);
    if (hits.length === 0) return false;
    const idx = hits[0].object.userData.conchIdx as number;
    this.handleNoteInput(idx);
    return true;
  }

  handleKeyDown(e: KeyboardEvent): boolean {
    if (e.key >= '1' && e.key <= '4') {
      this.handleNoteInput(Number(e.key) - 1);
      return true;
    }
    if (e.key.toLowerCase() === 'r') {
      if (this.phase === 'input' && !this.encoreUsedThisRound) {
        this.triggerEncore();
        return true;
      }
      if (this.phase === 'won' || this.phase === 'lost') {
        this.hearts = 2;
        this.startRound(0);
        return true;
      }
    }
    return false;
  }

  handleHudAction(actionId: string): void {
    if (actionId.startsWith('conch_')) {
      this.handleNoteInput(Number(actionId.slice(6)));
    } else if (actionId === 'encore') {
      this.triggerEncore();
    } else if (actionId === 'retry') {
      this.hearts = 2;
      this.startRound(0);
    }
  }

  getHudState(): MinigameHudState {
    const actions: MinigameHudState['actions'] =
      this.phase === 'input'
        ? [
            ...CONCH_SPECS.map((c, i) => ({
              id: `conch_${i}`,
              label: c.label,
              keyHint: String(i + 1),
              tone: 'primary' as const,
            })),
            {
              id: 'encore',
              label: this.encoreUsedThisRound ? 'Encore Used' : 'Encore',
              keyHint: 'R',
              disabled: this.encoreUsedThisRound,
              tone: 'secondary' as const,
            },
          ]
        : this.phase === 'won' || this.phase === 'lost'
          ? [{ id: 'retry', label: 'Play Again', keyHint: 'R', tone: 'accent' }]
          : [];

    return {
      id: this.id,
      title: this.title,
      statusLine: this.statusLine,
      scoreLine: `Round ${this.round + 1}/3`,
      hearts: this.hearts,
      maxHearts: 2,
      phase: this.phase === 'won' ? 'won' : this.phase === 'lost' ? 'lost' : 'playing',
      actions,
    };
  }
}
