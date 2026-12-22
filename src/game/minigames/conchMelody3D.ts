import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { type CameraGlideTarget } from '../scene/islandInteractionManager';
import { type MinigameController, type MinigameHudState } from './minigameTypes';

const CONCH_COLORS = [0xf43f5e, 0xf59e0b, 0x38bdf8, 0xa855f7];

/**
 * Generates a musical 4-shell sequence avoiding monotonous 3-in-a-row repeats.
 */
export function generateConchSequence(length: number, rng: () => number = Math.random): number[] {
  const seq: number[] = [];
  for (let i = 0; i < length; i++) {
    let next = Math.floor(rng() * 4) % 4;
    if (i >= 2 && seq[i - 1] === next && seq[i - 2] === next) {
      next = (next + 1 + (Math.floor(rng() * 3) % 3)) % 4;
    }
    seq.push(next);
  }
  return seq;
}

interface BuiltConchShell {
  group: THREE.Group;
  glowMaterials: THREE.MeshStandardMaterial[];
  chimeRing: THREE.Mesh;
  chimeRingMat: THREE.MeshBasicMaterial;
  baseY: number;
}

/**
 * Builds a sculpted 3D tropical Queen Conch shell with ascending spiral spire whorls,
 * shoulder crown nodules, and a flared glossy pearlescent aperture lip.
 */
function buildMusicalConchMesh(
  colorHex: number,
  conchIndex: number,
  chimeGeo: THREE.RingGeometry
): BuiltConchShell {
  const group = new THREE.Group();
  group.name = `MusicalConch_${conchIndex}`;
  group.userData.conchIndex = conchIndex;

  const shellMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.14,
    roughness: 0.36,
    metalness: 0.08,
  });
  const lipMat = new THREE.MeshStandardMaterial({
    color: 0xfff1f2,
    emissive: colorHex,
    emissiveIntensity: 0.18,
    roughness: 0.24,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0x451a2b,
    roughness: 0.72,
  });

  // Main bulbous body whorl
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 12), shellMat);
  body.scale.set(1.22, 0.88, 0.92);
  body.position.set(-0.02, 0, 0);
  group.add(body);

  // Tapered siphonal canal tip pointing left-down
  const canal = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.17, 10), shellMat);
  canal.rotation.z = Math.PI / 2 + 0.14;
  canal.position.set(-0.2, -0.025, 0.01);
  group.add(canal);

  // 4 ascending spiral spire whorls tapering to an apex on the right
  const whorls: Array<[number, number, number]> = [
    [0.105, 0.095, 0.025],
    [0.175, 0.072, 0.045],
    [0.23, 0.05, 0.062],
    [0.272, 0.032, 0.076],
  ];
  for (const [wx, wr, wy] of whorls) {
    const whorl = new THREE.Mesh(new THREE.SphereGeometry(wr, 12, 10), shellMat);
    whorl.scale.set(0.95, 0.92, 0.92);
    whorl.position.set(wx, wy, 0);
    group.add(whorl);
  }
  const apex = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.075, 8), lipMat);
  apex.rotation.z = -Math.PI / 2 + 0.28;
  apex.position.set(0.312, 0.088, 0);
  group.add(apex);

  // Iconic queen-conch shoulder crown spines encircling the main ridge
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spine = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.062, 6), lipMat);
    spine.position.set(0.06, Math.cos(a) * 0.115, Math.sin(a) * 0.115);
    spine.rotation.x = a;
    spine.rotation.z = -0.35;
    group.add(spine);
  }

  // Flared glossy aperture wing + rolled porcelain rim cradling recessed shell opening
  const lipWing = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 16, 12, 0, Math.PI, 0, Math.PI),
    lipMat
  );
  lipWing.name = 'conch-lip-wing';
  lipWing.scale.set(1.06, 0.88, 0.14);
  lipWing.position.set(-0.028, -0.018, 0.068);
  lipWing.rotation.y = 0.12;
  group.add(lipWing);

  const lipRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.086, 0.016, 8, 20, Math.PI * 1.25),
    lipMat
  );
  lipRim.name = 'conch-lip-rim';
  lipRim.scale.set(0.92, 1.08, 0.65);
  lipRim.position.set(-0.036, -0.022, 0.084);
  lipRim.rotation.set(0, 0.12, Math.PI * 0.9);
  group.add(lipRim);

  const cavity = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), innerMat);
  cavity.name = 'conch-cavity';
  cavity.scale.set(0.76, 0.98, 0.24);
  cavity.position.set(-0.038, -0.024, 0.092);
  cavity.rotation.z = -0.22;
  group.add(cavity);

  // Invisible click hitbox covering the entire sculpted conch
  const hitProxy = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 8, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.userData.conchIndex = conchIndex;
  group.add(hitProxy);

  group.traverse((obj) => {
    obj.userData.conchIndex = conchIndex;
  });

  // Gentle coastal tilt so the flared glossy opening & spiral spire read clearly from the pier camera
  group.rotation.set(-0.22, -0.35, 0.18);

  const chimeRingMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const chimeRing = new THREE.Mesh(chimeGeo, chimeRingMat);
  chimeRing.position.set(0, 0.032, 0.02);
  chimeRing.visible = false;

  return { group, glowMaterials: [shellMat, lipMat], chimeRing, chimeRingMat, baseY: 0.16 };
}

/**
 * Sky Realm Mini-Game (Captain Squawk): 3D Conch Shell Melody.
 * 4 sculpted spiral conch shells on the driftwood pier with generous round pauses,
 * glowing audio-visual sonic chime ripples, and hover responsiveness.
 */
export class ConchMelody3D implements MinigameController {
  public readonly realmId = 'sky' as const;
  private readonly group = new THREE.Group();
  private readonly conches: BuiltConchShell[] = [];
  private readonly origin: THREE.Vector3;

  private round = 1;
  private readonly maxRounds = 3;
  private hearts = 2;
  private readonly maxHearts = 2;
  private encoreUsed = false;
  private wrongNoteRetry = false;
  private sequence: number[] = [];
  private playbackIdx = 0;
  private inputIdx = 0;
  private playbackTimer = 0;
  private roundPauseTimer = 0;
  private wrongShudderTimer = 0;
  private hoveredConchIdx: number | null = null;
  private glowTimers = [0, 0, 0, 0];
  private phase: 'playing_seq' | 'listening' | 'round_clear' | 'won' | 'lost' = 'playing_seq';

  private readonly onWin: () => void;
  private readonly onNotify: () => void;

  constructor(
    scene: THREE.Scene,
    skyStationPos: THREE.Vector3,
    onWin: () => void,
    onNotify: () => void
  ) {
    this.origin = new THREE.Vector3(skyStationPos.x, 0.43, skyStationPos.z - 0.85);
    this.onWin = onWin;
    this.onNotify = onNotify;
    this.group.position.copy(this.origin);

    const chimeGeo = new THREE.RingGeometry(0.16, 0.255, 24);
    chimeGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < 4; i++) {
      const built = buildMusicalConchMesh(CONCH_COLORS[i], i, chimeGeo);
      const conchX = -0.12 + (i - 1.5) * 0.47;
      built.chimeRing.position.x = conchX;
      built.group.position.set(conchX, built.baseY, 0);
      this.conches.push(built);
      this.group.add(built.chimeRing);
      this.group.add(built.group);
    }

    this.group.visible = false;
    scene.add(this.group);
  }

  public getCameraTarget(): CameraGlideTarget {
    return {
      position: new THREE.Vector3(this.origin.x + 0.14, 1.72, this.origin.z + 2.85),
      lookAt: new THREE.Vector3(this.origin.x + 0.1, 0.84, this.origin.z),
      fov: 54,
    };
  }

  public getHudState(): MinigameHudState {
    const heartsDisplay = `${'❤️'.repeat(this.hearts)}${'🤍'.repeat(
      Math.max(0, this.maxHearts - this.hearts)
    )}`;
    const replaySuffix = this.encoreUsed ? '' : ' · [R] Replay';
    const actionButtons =
      this.phase === 'listening'
        ? [
            { id: 'note-0', label: '🐚 1' },
            { id: 'note-1', label: '🐚 2' },
            { id: 'note-2', label: '🐚 3' },
            { id: 'note-3', label: '🐚 4' },
            ...(!this.encoreUsed ? [{ id: 'encore', label: '🎵 Replay [R]' }] : []),
          ]
        : undefined;

    return {
      realmId: this.realmId,
      title: 'Sky Realm — Conch Shell Melody',
      subtitle:
        this.phase === 'round_clear'
          ? `✨ Purr-fect! Take a breath — Melody ${this.round + 1} coming up...`
          : this.phase === 'playing_seq'
            ? this.wrongNoteRetry
              ? 'Off-key note! Watch Captain Squawk’s tune again (1 heart left)...'
              : 'Listen closely to Captain Squawk’s conch tune...'
            : this.phase === 'listening'
              ? `Repeat the melody (${this.inputIdx}/${this.sequence.length})!${replaySuffix}`
              : this.phase === 'won'
                ? 'Squawk salutes! You won the Pearl Sky Rune!'
                : 'Out of hearts! Captain Squawk squawks for another try.',
      controlsHint: 'Click conches or [1]–[4] · [R] Replay Tune · [Esc] Exit',
      status: this.phase === 'won' ? 'won' : this.phase === 'lost' ? 'lost' : 'playing',
      scoreLabel: `Melody ${this.round}/${this.maxRounds} · ${heartsDisplay}`,
      actionButtons,
    };
  }

  public start(): void {
    this.group.visible = true;
    this.round = 1;
    this.hearts = this.maxHearts;
    this.roundPauseTimer = 0;
    this.wrongShudderTimer = 0;
    this.hoveredConchIdx = null;
    this.glowTimers = [0, 0, 0, 0];
    this.startRound();
  }

  private startRound(): void {
    const len = 2 + this.round;
    this.sequence = generateConchSequence(len);
    this.playbackIdx = 0;
    this.inputIdx = 0;
    this.encoreUsed = false;
    this.wrongNoteRetry = false;
    // Sync initial lead-in pause cleanly to the 0.55s camera glide arrival
    this.playbackTimer = 0.56;
    this.phase = 'playing_seq';
    this.onNotify();
  }

  private triggerEncore(): void {
    if (this.phase !== 'listening' || this.encoreUsed) return;
    this.encoreUsed = true;
    this.wrongNoteRetry = false;
    this.playbackIdx = 0;
    this.inputIdx = 0;
    this.playbackTimer = 0.45;
    this.phase = 'playing_seq';
    this.onNotify();
  }

  private pulseConch(idx: number): void {
    this.glowTimers[idx] = 0.44;
    const conch = this.conches[idx];
    if (conch) {
      conch.chimeRing.visible = true;
      conch.chimeRing.scale.setScalar(1);
      conch.chimeRingMat.opacity = 0.92;
    }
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
          // Comfortable breathing room between rounds so notes never blur together
          this.phase = 'round_clear';
          this.roundPauseTimer = 1.75;
        }
      }
    } else if (this.hearts > 1) {
      this.hearts--;
      this.wrongNoteRetry = true;
      this.wrongShudderTimer = 0.36;
      this.playbackIdx = 0;
      this.inputIdx = 0;
      this.playbackTimer = 0.72;
      this.phase = 'playing_seq';
    } else {
      this.hearts = 0;
      this.wrongShudderTimer = 0.36;
      this.phase = 'lost';
    }
    this.onNotify();
  }

  public handleKeyDown(e: KeyboardEvent): void {
    if (e.key >= '1' && e.key <= '4') {
      this.handleNoteInput(Number(e.key) - 1);
    } else if (e.key === 'r' || e.key === 'R') {
      this.triggerEncore();
    }
  }

  public handleAction(actionId: string): void {
    if (actionId.startsWith('note-')) {
      this.handleNoteInput(Number(actionId.replace('note-', '')));
    } else if (actionId === 'encore') {
      this.triggerEncore();
    } else if (actionId === 'retry') {
      this.start();
    }
  }

  public handlePointerMove(raycaster: THREE.Raycaster): void {
    if (this.phase !== 'listening') {
      this.hoveredConchIdx = null;
      return;
    }
    const roots = this.conches.map((c) => c.group);
    const hits = raycaster.intersectObjects(roots, true);
    const idx = hits.length > 0 ? hits[0].object.userData.conchIndex : null;
    this.hoveredConchIdx = typeof idx === 'number' ? idx : null;
  }

  public handlePointerClick(raycaster: THREE.Raycaster): void {
    if (this.phase !== 'listening') return;
    const roots = this.conches.map((c) => c.group);
    const hits = raycaster.intersectObjects(roots, true);
    if (hits.length === 0) return;
    const idx = hits[0].object.userData.conchIndex;
    if (typeof idx === 'number') {
      this.handleNoteInput(idx);
    }
  }

  public update(dt: number, totalTime = 0): void {
    if (!this.group.visible) return;
    if (this.wrongShudderTimer > 0) {
      this.wrongShudderTimer = Math.max(0, this.wrongShudderTimer - dt);
    }
    const shudderZ =
      this.wrongShudderTimer > 0
        ? Math.sin((this.wrongShudderTimer / 0.36) * Math.PI * 5) * 0.12
        : 0;

    for (let i = 0; i < 4; i++) {
      this.glowTimers[i] = Math.max(0, this.glowTimers[i] - dt);
      const active = this.glowTimers[i] / 0.44;
      const elapsed = 1 - active;
      const pulse = Math.sin(active * Math.PI);
      const conch = this.conches[i];
      const isHovered = this.phase === 'listening' && this.hoveredConchIdx === i;
      const idleBob = Math.sin(totalTime * 2.2 + i * 0.9) * 0.01;
      conch.group.position.y = conch.baseY + idleBob + pulse * 0.11 + (isHovered ? 0.035 : 0);
      conch.group.scale.setScalar(1 + pulse * 0.13 + (isHovered ? 0.06 : 0));
      conch.group.rotation.z =
        0.18 + Math.sin(active * Math.PI * 2) * 0.14 * (active > 0 ? 1 : 0) + shudderZ;
      for (const mat of conch.glowMaterials) {
        mat.emissiveIntensity = 0.15 + pulse * 1.2 + (isHovered ? 0.25 : 0);
      }

      if (active > 0) {
        conch.chimeRing.visible = true;
        conch.chimeRing.scale.setScalar(1 + elapsed * 1.55);
        conch.chimeRingMat.opacity = 0.95 * active;
      } else {
        conch.chimeRing.visible = false;
      }
    }

    if (this.phase === 'round_clear') {
      this.roundPauseTimer -= dt;
      if (this.roundPauseTimer <= 0) {
        this.round++;
        this.startRound();
      }
      return;
    }

    if (this.phase === 'playing_seq') {
      this.playbackTimer -= dt;
      if (this.playbackTimer <= 0) {
        if (this.playbackIdx < this.sequence.length) {
          this.pulseConch(this.sequence[this.playbackIdx]);
          this.playbackIdx++;
          this.playbackTimer = 0.68;
        } else {
          this.phase = 'listening';
          this.onNotify();
        }
      }
    }
  }

  public dispose(): void {
    this.group.visible = false;
    this.hoveredConchIdx = null;
    for (const c of this.conches) {
      c.chimeRing.visible = false;
    }
  }
}
