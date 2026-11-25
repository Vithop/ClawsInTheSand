import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { type CameraGlideTarget } from '../scene/islandInteractionManager';
import { type MinigameController, type MinigameHudState } from './minigameTypes';

const CONCH_COLORS = [0xf43f5e, 0xf59e0b, 0x38bdf8, 0xa855f7];

/**
 * Sky Realm Mini-Game (Captain Squawk): 3D Conch Shell Melody.
 * 4 glowing conches on the driftwood pier; repeat 3 escalating audio-visual note patterns.
 */
export class ConchMelody3D implements MinigameController {
  public readonly realmId = 'sky' as const;
  private readonly group = new THREE.Group();
  private readonly conches: THREE.Mesh[] = [];
  private readonly origin: THREE.Vector3;

  private round = 1;
  private readonly maxRounds = 3;
  private sequence: number[] = [];
  private playbackIdx = 0;
  private inputIdx = 0;
  private playbackTimer = 0;
  private glowTimers = [0, 0, 0, 0];
  private phase: 'playing_seq' | 'listening' | 'won' | 'lost' = 'playing_seq';

  private readonly onWin: () => void;
  private readonly onNotify: () => void;

  constructor(
    scene: THREE.Scene,
    skyStationPos: THREE.Vector3,
    onWin: () => void,
    onNotify: () => void
  ) {
    this.origin = new THREE.Vector3(skyStationPos.x, 0.44, skyStationPos.z - 0.8);
    this.onWin = onWin;
    this.onNotify = onNotify;
    this.group.position.copy(this.origin);

    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: CONCH_COLORS[i],
        emissive: CONCH_COLORS[i],
        emissiveIntensity: 0.15,
        roughness: 0.35,
      });
      const conch = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.38, 12), mat);
      conch.rotation.z = Math.PI * 0.35;
      conch.position.set((i - 1.5) * 0.52, 0.18, 0);
      conch.userData.conchIndex = i;
      this.conches.push(conch);
      this.group.add(conch);
    }

    this.group.visible = false;
    scene.add(this.group);
  }

  public getCameraTarget(): CameraGlideTarget {
    return {
      position: new THREE.Vector3(this.origin.x, 1.5, this.origin.z + 2.2),
      lookAt: new THREE.Vector3(this.origin.x, 0.55, this.origin.z),
      fov: 50,
    };
  }

  public getHudState(): MinigameHudState {
    return {
      realmId: this.realmId,
      title: 'Sky Realm — Conch Shell Melody',
      subtitle:
        this.phase === 'playing_seq'
          ? 'Listen closely to Captain Squawk’s conch tune...'
          : this.phase === 'listening'
            ? `Repeat the melody (${this.inputIdx}/${this.sequence.length}) using [1]-[4] or clicking conches!`
            : this.phase === 'won'
              ? 'Squawk salutes! You won the Pearl Sky Rune!'
              : 'Off-key note! Captain Squawk squawks in dismay.',
      controlsHint: 'Click conches or press [1] [2] [3] [4] · [Esc] Exit',
      status: this.phase === 'won' ? 'won' : this.phase === 'lost' ? 'lost' : 'playing',
      scoreLabel: `Melody ${this.round} / ${this.maxRounds}`,
      actionButtons:
        this.phase === 'listening'
          ? [
              { id: 'note-0', label: '🐚 1' },
              { id: 'note-1', label: '🐚 2' },
              { id: 'note-2', label: '🐚 3' },
              { id: 'note-3', label: '🐚 4' },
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
    const len = 2 + this.round;
    this.sequence = Array.from({ length: len }, () => Math.floor(Math.random() * 4));
    this.playbackIdx = 0;
    this.inputIdx = 0;
    this.playbackTimer = 0.5;
    this.phase = 'playing_seq';
    this.onNotify();
  }

  private pulseConch(idx: number): void {
    this.glowTimers[idx] = 0.36;
    soundManager.playConchNote(idx);
  }

  private handleNoteInput(idx: number): void {
    if (this.phase !== 'listening' || idx < 0 || idx > 3) return;
    this.pulseConch(idx);
    if (this.sequence[this.inputIdx] === idx) {
      this.inputIdx++;
      if (this.inputIdx >= this.sequence.length) {
        if (this.round >= this.maxRounds) {
          this.phase = 'won';
          soundManager.playRuneChime(3);
          this.onWin();
        } else {
          this.round++;
          this.startRound();
          return;
        }
      }
    } else {
      this.phase = 'lost';
    }
    this.onNotify();
  }

  public handleKeyDown(e: KeyboardEvent): void {
    if (e.key >= '1' && e.key <= '4') {
      this.handleNoteInput(Number(e.key) - 1);
    }
  }

  public handleAction(actionId: string): void {
    if (actionId.startsWith('note-')) {
      this.handleNoteInput(Number(actionId.replace('note-', '')));
    } else if (actionId === 'retry') {
      this.start();
    }
  }

  public handlePointerClick(raycaster: THREE.Raycaster): void {
    if (this.phase !== 'listening') return;
    const hits = raycaster.intersectObjects(this.conches, false);
    if (hits.length === 0) return;
    this.handleNoteInput(hits[0].object.userData.conchIndex as number);
  }

  public update(dt: number): void {
    if (!this.group.visible) return;
    for (let i = 0; i < 4; i++) {
      this.glowTimers[i] = Math.max(0, this.glowTimers[i] - dt);
      const mat = this.conches[i].material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = this.glowTimers[i] > 0 ? 1.2 : 0.15;
    }

    if (this.phase === 'playing_seq') {
      this.playbackTimer -= dt;
      if (this.playbackTimer <= 0) {
        if (this.playbackIdx < this.sequence.length) {
          this.pulseConch(this.sequence[this.playbackIdx]);
          this.playbackIdx++;
          this.playbackTimer = 0.55;
        } else {
          this.phase = 'listening';
          this.onNotify();
        }
      }
    }
  }

  public dispose(): void {
    this.group.visible = false;
  }
}
