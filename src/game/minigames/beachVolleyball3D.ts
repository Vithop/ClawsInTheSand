import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { type CameraGlideTarget } from '../scene/islandInteractionManager';
import { type MinigameController, type MinigameHudState } from './minigameTypes';

/**
 * Surf Realm Mini-Game (Chompers & Inky): 3D Beach Volleyball Rally.
 * Move left/right (A/D or Left/Right) and swat with Space/Click to score 5 rally points.
 */
export class BeachVolleyball3D implements MinigameController {
  public readonly realmId = 'surf' as const;
  private readonly group = new THREE.Group();
  private readonly ball: THREE.Mesh;
  private readonly pawPad: THREE.Mesh;
  private readonly origin: THREE.Vector3;

  private playerScore = 0;
  private cpuScore = 0;
  private readonly targetScore = 5;
  private status: 'playing' | 'won' | 'lost' = 'playing';

  private pawX = 0;
  private moveDir = 0;
  private swatTimer = 0;
  private ballPos = new THREE.Vector3(0, 1.5, -1.2);
  private ballVel = new THREE.Vector3(0, 2.5, 2.2);

  private readonly onWin: () => void;
  private readonly onNotify: () => void;

  constructor(
    scene: THREE.Scene,
    surfStationPos: THREE.Vector3,
    onWin: () => void,
    onNotify: () => void
  ) {
    this.origin = surfStationPos.clone();
    this.onWin = onWin;
    this.onNotify = onNotify;
    this.group.position.copy(this.origin);

    this.ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.45 })
    );
    this.group.add(this.ball);

    this.pawPad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.38, 0.1, 14),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.7 })
    );
    this.pawPad.position.set(0, 0.35, 1.45);
    this.group.add(this.pawPad);

    this.group.visible = false;
    scene.add(this.group);
  }

  public getCameraTarget(): CameraGlideTarget {
    return {
      position: new THREE.Vector3(this.origin.x, 1.85, this.origin.z + 4.3),
      lookAt: new THREE.Vector3(this.origin.x, 0.95, this.origin.z - 0.3),
      fov: 56,
    };
  }

  public getHudState(): MinigameHudState {
    return {
      realmId: this.realmId,
      title: 'Surf Realm — Beach Volleyball Rally',
      subtitle:
        this.status === 'won'
          ? 'Chompers & Inky cheer! You won the Azure Surf Rune!'
          : this.status === 'lost'
            ? 'Splashdown! Chompers & Inky took the set.'
            : 'Move [A/D] under the ball and press [Space] or Swat!',
      controlsHint: 'A / D Move · Space / Click Swat · [Esc] Exit',
      status: this.status,
      scoreLabel: `Cat ${this.playerScore} – ${this.cpuScore} Surf Duo (First to ${this.targetScore})`,
      actionButtons:
        this.status === 'playing'
          ? [
              { id: 'left', label: '◀ Left' },
              { id: 'swat', label: '🐾 Swat [Space]' },
              { id: 'right', label: 'Right ▶' },
            ]
          : undefined,
    };
  }

  public start(): void {
    this.group.visible = true;
    this.playerScore = 0;
    this.cpuScore = 0;
    this.status = 'playing';
    this.pawX = 0;
    this.serveBall(1);
    this.onNotify();
  }

  private serveBall(towardZ: 1 | -1): void {
    this.ballPos.set((Math.random() - 0.5) * 1.4, 1.55, towardZ > 0 ? -1.2 : 1.2);
    this.ballVel.set((Math.random() - 0.5) * 0.9, 3.0, towardZ * 2.3);
  }

  private triggerSwat(): void {
    if (this.status !== 'playing') return;
    this.swatTimer = 0.22;
    soundManager.playPawScrape(true);
    const dx = Math.abs(this.ballPos.x - this.pawX);
    const dz = Math.abs(this.ballPos.z - 1.45);
    if (dx < 0.78 && dz < 0.85 && this.ballPos.y < 1.75) {
      soundManager.playBallBounce();
      this.ballVel.set((this.ballPos.x - this.pawX) * 2.2, 3.8, -2.6);
    }
  }

  public handleKeyDown(e: KeyboardEvent): void {
    if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') this.moveDir = -1;
    else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') this.moveDir = 1;
    else if (e.key === ' ') {
      e.preventDefault();
      this.triggerSwat();
    }
  }

  public handleAction(actionId: string): void {
    if (actionId === 'left') this.pawX = THREE.MathUtils.clamp(this.pawX - 0.5, -1.45, 1.45);
    else if (actionId === 'right') this.pawX = THREE.MathUtils.clamp(this.pawX + 0.5, -1.45, 1.45);
    else if (actionId === 'swat') this.triggerSwat();
    else if (actionId === 'retry') this.start();
  }

  public handlePointerClick(): void {
    this.triggerSwat();
  }

  public update(dt: number): void {
    if (!this.group.visible || this.status !== 'playing') return;
    if (this.moveDir !== 0) {
      this.pawX = THREE.MathUtils.clamp(this.pawX + this.moveDir * 3.4 * dt, -1.45, 1.45);
      this.moveDir *= 0.82;
      if (Math.abs(this.moveDir) < 0.05) this.moveDir = 0;
    }
    this.swatTimer = Math.max(0, this.swatTimer - dt);
    this.pawPad.position.set(this.pawX, 0.35 + (this.swatTimer > 0 ? 0.25 : 0), 1.45);

    this.ballVel.y -= 5.4 * dt;
    this.ballPos.addScaledVector(this.ballVel, dt);
    this.ball.position.copy(this.ballPos);

    // CPU auto-return on far side (z < -1.35)
    if (this.ballPos.z < -1.35 && this.ballVel.z < 0 && this.ballPos.y > 0.25) {
      if (Math.random() < 0.82) {
        soundManager.playBallBounce();
        this.ballVel.set((Math.random() - 0.5) * 1.6, 3.6, 2.35);
      } else {
        this.playerScore++;
        this.checkWinOrServe(-1);
      }
    }

    // Ground bounce check
    if (this.ballPos.y <= 0.22) {
      if (this.ballPos.z > 0) {
        this.cpuScore++;
        this.checkWinOrServe(1);
      } else {
        this.playerScore++;
        this.checkWinOrServe(-1);
      }
    }
  }

  private checkWinOrServe(nextDir: 1 | -1): void {
    if (this.playerScore >= this.targetScore) {
      this.status = 'won';
      soundManager.playRuneChime(2);
      this.onWin();
    } else if (this.cpuScore >= this.targetScore) {
      this.status = 'lost';
    } else {
      this.serveBall(nextDir);
    }
    this.onNotify();
  }

  public dispose(): void {
    this.group.visible = false;
  }
}
