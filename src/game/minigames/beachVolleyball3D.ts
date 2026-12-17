import * as THREE from 'three';
import { soundEffects } from '../../audio/soundEffects';
import { buildTaboonVolleyballAvatar } from '../../threeJSAssets/characters/taboon/taboonVolleyballAvatar';
import type { CameraPoseTarget } from '../scene/cameraGlideController';
import type { MinigameController, MinigameEnterContext, MinigameHudState } from './minigameTypes';

const COURT_X = -11.5;
const COURT_Z = -0.6;
const HALF_COURT_X = 2.08;
const PLAYER_Z = 2.22;
const CPU_Z = -2.22;
const PLAYER_HIT_HALF = 0.68;
const CPU_HIT_HALF = 0.62;
const MOVE_SPEED = 5.4;
const WIN_SCORE = 5;

export class BeachVolleyball3D implements MinigameController {
  readonly id = 'beach_volleyball' as const;
  readonly title = 'Surf Beach Volleyball';
  readonly realmId = 'surf' as const;
  readonly group = new THREE.Group();

  private readonly taboonAvatar = buildTaboonVolleyballAvatar();
  private readonly ballMesh: THREE.Mesh;
  private readonly shockRing: THREE.Mesh;
  private readonly cpuPaddleMesh: THREE.Mesh;

  private ctx: MinigameEnterContext | null = null;
  private playerX = 0;
  private playerVelX = 0;
  private cpuX = 0;
  private ballX = 0;
  private ballZ = 0;
  private ballStartX = 0;
  private ballStartZ = 0;
  private ballTargetX = 0;
  private ballTargetZ = PLAYER_Z;
  private flightProgress = 0;
  private flightDuration = 1.05;
  private headingToPlayer = true;
  private playerScore = 0;
  private cpuScore = 0;
  private rallyHits = 0;
  private phase: 'playing' | 'point_pause' | 'won' | 'lost' = 'playing';
  private pauseTimer = 0;
  private spikeCooldown = 0;
  private shockTimer = 0;
  private squashTimer = 0;
  private statusLine = 'Move [A/D] and Power Spike [Space]!';

  private readonly keysHeld = new Set<string>();
  private hudTouchMoveDir = 0;

  constructor() {
    this.group.name = 'minigame_beach_volleyball';
    this.group.position.set(COURT_X, 0, COURT_Z);

    this.taboonAvatar.group.position.set(0, 0, PLAYER_Z);
    this.group.add(this.taboonAvatar.group);

    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 14, 10),
      new THREE.MeshStandardMaterial({ color: '#fef08a', roughness: 0.3 }),
    );
    this.ballMesh.castShadow = true;
    this.group.add(this.ballMesh);

    this.shockRing = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.3, 20),
      new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    this.shockRing.rotation.x = -Math.PI / 2;
    this.shockRing.visible = false;
    this.group.add(this.shockRing);

    // Subtle sand shadow ring for CPU return target
    this.cpuPaddleMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.34, 16),
      new THREE.MeshBasicMaterial({
        color: '#fb7185',
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      }),
    );
    this.cpuPaddleMesh.rotation.x = -Math.PI / 2;
    this.cpuPaddleMesh.position.set(0, 0.03, CPU_Z);
    this.group.add(this.cpuPaddleMesh);
  }

  getBaseCameraPose(): CameraPoseTarget {
    return {
      position: new THREE.Vector3(-11.5, 3.48, 3.82),
      lookAt: new THREE.Vector3(-11.5, 0.12, -0.04),
      fov: 58,
    };
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  enter(ctx: MinigameEnterContext): void {
    this.ctx = ctx;
    this.group.visible = true;
    this.taboonAvatar.setKittenCount(ctx.kittensFoundCount);
    this.resetMatch();
  }

  exit(): void {
    this.ctx = null;
    this.keysHeld.clear();
    this.hudTouchMoveDir = 0;
    this.shockRing.visible = false;
  }

  private resetMatch(): void {
    this.playerScore = 0;
    this.cpuScore = 0;
    this.playerX = 0;
    this.cpuX = 0;
    this.phase = 'playing';
    this.serveBall(true);
    this.statusLine = 'First to 5 points wins the Azure Surf Rune!';
    this.ctx?.onHudChanged();
  }

  private serveBall(toPlayer: boolean): void {
    this.rallyHits = 0;
    this.headingToPlayer = toPlayer;
    this.ballStartX = toPlayer ? this.cpuX : this.playerX;
    this.ballStartZ = toPlayer ? CPU_Z : PLAYER_Z;
    this.ballTargetX = (Math.random() - 0.5) * 2.4;
    this.ballTargetZ = toPlayer ? PLAYER_Z : CPU_Z;
    this.flightProgress = 0;
    this.flightDuration = 1.08;
    this.ballX = this.ballStartX;
    this.ballZ = this.ballStartZ;
  }

  private triggerPowerSpike(): void {
    if (this.phase !== 'playing' || this.spikeCooldown > 0) return;
    this.spikeCooldown = 0.32;
    this.taboonAvatar.triggerSwat();
    this.shockRing.visible = true;
    this.shockRing.position.set(this.playerX, 0.12, PLAYER_Z - 0.2);
    this.shockRing.scale.set(1, 1, 1);
    this.shockTimer = 0.28;

    if (this.headingToPlayer && this.flightProgress >= 0.72) {
      this.returnBallFromPlayer(true);
    }
  }

  private returnBallFromPlayer(spiked: boolean): void {
    this.rallyHits += 1;
    this.headingToPlayer = false;
    this.ballStartX = this.ballX;
    this.ballStartZ = PLAYER_Z;
    const angleOffset = (this.ballX - this.playerX) * 1.35;
    this.ballTargetX = THREE.MathUtils.clamp(
      angleOffset + (Math.random() - 0.5) * 0.9,
      -HALF_COURT_X + 0.22,
      HALF_COURT_X - 0.22,
    );
    this.ballTargetZ = CPU_Z;
    this.flightProgress = 0;
    this.flightDuration = spiked ? 0.76 : 0.98;
    this.squashTimer = spiked ? 0.18 : 0.1;
    soundEffects.playBeachBallBounce({
      x: COURT_X + this.playerX,
      y: 0.6,
      z: COURT_Z + PLAYER_Z,
    });

    if (spiked) {
      this.ctx?.onSpawnBurst(
        new THREE.Vector3(COURT_X + this.playerX, 0.5, COURT_Z + PLAYER_Z - 0.2),
        10,
        true,
      );
      this.statusLine =
        this.rallyHits >= 3 ? `POWER SPIKE! ${this.rallyHits}-hit rally!` : 'POWER SPIKE!';
      this.ctx?.onHudChanged();
    }
  }

  update(dt: number, elapsedTime: number): void {
    if (!this.ctx) return;

    this.spikeCooldown = Math.max(0, this.spikeCooldown - dt);

    if (this.shockTimer > 0) {
      this.shockTimer = Math.max(0, this.shockTimer - dt);
      const p = 1 - this.shockTimer / 0.28;
      const s = 1 + p * 2.4;
      this.shockRing.scale.set(s, s, 1);
      (this.shockRing.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - p);
      if (this.shockTimer <= 0) this.shockRing.visible = false;
    }

    if (this.squashTimer > 0) {
      this.squashTimer = Math.max(0, this.squashTimer - dt);
      const sq = 1 + Math.sin((this.squashTimer / 0.18) * Math.PI) * 0.28;
      this.ballMesh.scale.set(sq, 1 / sq, sq);
    } else {
      this.ballMesh.scale.set(1, 1, 1);
    }

    // Player movement
    let moveDir = this.hudTouchMoveDir;
    if (this.keysHeld.has('a') || this.keysHeld.has('arrowleft')) moveDir -= 1;
    if (this.keysHeld.has('d') || this.keysHeld.has('arrowright')) moveDir += 1;
    moveDir = THREE.MathUtils.clamp(moveDir, -1, 1);

    const targetVel = moveDir * MOVE_SPEED;
    this.playerVelX = THREE.MathUtils.lerp(this.playerVelX, targetVel, 1 - Math.exp(-16 * dt));
    this.playerX = THREE.MathUtils.clamp(
      this.playerX + this.playerVelX * dt,
      -HALF_COURT_X + 0.35,
      HALF_COURT_X - 0.35,
    );
    this.taboonAvatar.update(dt, elapsedTime, this.playerX, this.playerVelX);

    // CPU movement (Sammy & Pip AI)
    const desiredCpuX = this.headingToPlayer ? 0 : this.ballTargetX;
    const cpuDiff = desiredCpuX - this.cpuX;
    const cpuStep = THREE.MathUtils.clamp(cpuDiff, -2.85 * dt, 2.85 * dt);
    this.cpuX = THREE.MathUtils.clamp(this.cpuX + cpuStep, -1.63, 1.63);
    this.cpuPaddleMesh.position.x = this.cpuX;

    if (this.phase === 'point_pause') {
      this.pauseTimer -= dt;
      if (this.pauseTimer <= 0) {
        this.phase = 'playing';
        this.serveBall(true);
        this.ctx.onHudChanged();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    // Ball parabolic flight
    this.flightProgress += dt / this.flightDuration;
    const p = Math.min(1, this.flightProgress);
    this.ballX = THREE.MathUtils.lerp(this.ballStartX, this.ballTargetX, p);
    this.ballZ = THREE.MathUtils.lerp(this.ballStartZ, this.ballTargetZ, p);
    const ballY = 0.42 + Math.sin(p * Math.PI) * 1.48;
    this.ballMesh.position.set(this.ballX, ballY, this.ballZ);
    this.ballMesh.rotation.x += dt * 4.5;

    if (p >= 1) {
      if (this.headingToPlayer) {
        if (Math.abs(this.ballX - this.playerX) <= PLAYER_HIT_HALF) {
          this.returnBallFromPlayer(this.spikeCooldown > 0.14);
        } else {
          this.cpuScore += 1;
          soundEffects.playCrabSnap();
          this.handlePointEnd(false);
        }
      } else {
        if (Math.abs(this.ballX - this.cpuX) <= CPU_HIT_HALF) {
          this.rallyHits += 1;
          this.headingToPlayer = true;
          this.ballStartX = this.ballX;
          this.ballStartZ = CPU_Z;
          this.ballTargetX = THREE.MathUtils.clamp(
            (Math.random() - 0.5) * (HALF_COURT_X * 1.7),
            -HALF_COURT_X + 0.25,
            HALF_COURT_X - 0.25,
          );
          this.ballTargetZ = PLAYER_Z;
          this.flightProgress = 0;
          this.flightDuration = Math.max(0.78, 1.05 - this.rallyHits * 0.03);
          soundEffects.playBeachBallBounce({
            x: COURT_X + this.cpuX,
            y: 0.6,
            z: COURT_Z + CPU_Z,
          });
        } else {
          this.playerScore += 1;
          soundEffects.playSparkleChime();
          this.handlePointEnd(true);
        }
      }
    }
  }

  private handlePointEnd(playerScored: boolean): void {
    if (this.playerScore >= WIN_SCORE) {
      this.phase = 'won';
      this.statusLine = 'Match Won! Azure Surf Rune Claimed!';
      this.ctx?.onWinRune('surf');
    } else if (this.cpuScore >= WIN_SCORE) {
      this.phase = 'lost';
      this.statusLine = 'Sammy & Pip took this set—rematch?';
    } else {
      this.phase = 'point_pause';
      this.pauseTimer = 0.85;
      this.statusLine = playerScored ? 'Point Taboon! Nice return!' : 'Sammy & Pip scored!';
    }
    this.ctx?.onHudChanged();
  }

  handlePointerClick(): boolean {
    if (this.phase === 'playing') {
      this.triggerPowerSpike();
      return true;
    }
    return false;
  }

  handleKeyDown(e: KeyboardEvent): boolean {
    const k = e.key.toLowerCase();
    if (k === 'a' || k === 'arrowleft' || k === 'd' || k === 'arrowright') {
      this.keysHeld.add(k);
      window.addEventListener(
        'keyup',
        (upEvt) => {
          this.keysHeld.delete(upEvt.key.toLowerCase());
        },
        { once: true },
      );
      return true;
    }
    if (e.code === 'Space' && this.phase === 'playing') {
      e.preventDefault();
      this.triggerPowerSpike();
      return true;
    }
    if (k === 'r' && (this.phase === 'won' || this.phase === 'lost')) {
      this.resetMatch();
      return true;
    }
    return false;
  }

  handleHudAction(actionId: string): void {
    if (actionId === 'spike') this.triggerPowerSpike();
    else if (actionId === 'left') {
      this.hudTouchMoveDir = -1;
      window.setTimeout(() => {
        if (this.hudTouchMoveDir === -1) this.hudTouchMoveDir = 0;
      }, 180);
    } else if (actionId === 'right') {
      this.hudTouchMoveDir = 1;
      window.setTimeout(() => {
        if (this.hudTouchMoveDir === 1) this.hudTouchMoveDir = 0;
      }, 180);
    } else if (actionId === 'rematch') {
      this.resetMatch();
    }
  }

  getHudState(): MinigameHudState {
    const actions: MinigameHudState['actions'] =
      this.phase === 'playing' || this.phase === 'point_pause'
        ? [
            { id: 'left', label: '◀ Move Left', keyHint: 'A', tone: 'secondary' },
            { id: 'spike', label: 'Power Spike!', keyHint: 'Space', tone: 'primary' },
            { id: 'right', label: 'Move Right ▶', keyHint: 'D', tone: 'secondary' },
          ]
        : [{ id: 'rematch', label: 'Play Again', keyHint: 'R', tone: 'accent' }];

    return {
      id: this.id,
      title: this.title,
      statusLine: this.statusLine,
      scoreLine: `Taboon ${this.playerScore} — ${this.cpuScore} Sammy & Pip`,
      phase: this.phase === 'won' ? 'won' : this.phase === 'lost' ? 'lost' : 'playing',
      actions,
    };
  }
}
