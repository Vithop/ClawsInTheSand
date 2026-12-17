import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { buildBeachBallMesh } from '../../threeJSAssets/environment/beachSceneryMeshes';
import {
  buildTaboonVolleyballAvatar,
  type TaboonVolleyballAvatar,
} from '../../threeJSAssets/characters/taboon/taboonVolleyballAvatar';
import { type CameraGlideTarget } from '../scene/islandInteractionManager';
import { type MinigameController, type MinigameHudState } from './minigameTypes';

const HALF_COURT_X = 2.08;
const PLAYER_Z = 2.22;
const CPU_Z = -2.22;
const CAT_HIT_HALF_WIDTH = 0.68;
const CPU_HIT_HALF_WIDTH = 0.62;
const PLAYER_MOVE_SPEED = 5.4;

/**
 * Surf Realm Mini-Game (Sammy the Seal & Pip the Mouse): Pong-Style 3D Beach Volleyball.
 * Play as 3D Taboon the Cat with smooth continuous controls, crisp Pong return angles,
 * parabolic arc + sand shadow ring, and out-of-bounds rope sidelines!
 */
export class BeachVolleyball3D implements MinigameController {
  public readonly realmId = 'surf' as const;
  private readonly group = new THREE.Group();
  private readonly ball: THREE.Group;
  private readonly ballShadow: THREE.Mesh;
  private readonly impactRing: THREE.Mesh;
  private readonly impactRingMat: THREE.MeshBasicMaterial;
  private readonly taboon: TaboonVolleyballAvatar;
  private readonly origin: THREE.Vector3;
  private readonly sealGroup: THREE.Group;
  private readonly mouseGroup: THREE.Group;
  private readonly sealRestPos: THREE.Vector3;
  private readonly mouseRestPos: THREE.Vector3;
  private readonly getCarriedKittenCount: () => number;

  private playerScore = 0;
  private cpuScore = 0;
  private readonly targetScore = 5;
  private status: 'playing' | 'won' | 'lost' = 'playing';
  private statusNote =
    'Move [A/D] or [←/→] to return volleys · Keep the ball inside the white ropes!';

  private catX = 0;
  private catVelX = 0;
  private cpuX = 0;
  private swatTimer = 0;
  private impactRingTimer = 0;
  private impactRingPower = false;
  private ballPopTimer = 0;
  private servePauseTimer = 0;
  private pendingServeDir: 1 | -1 = 1;

  private ballX = 0;
  private ballZ = -1.6;
  private ballVx = 0;
  private ballVz = 3.2;
  private flightStartZ = -1.6;
  private flightTargetZ = PLAYER_Z;
  private lastHitter: 'cat' | 'cpu' = 'cpu';
  private rallySpeedBoost = 1.0;
  private rallyCount = 0;
  private bestRally = 0;

  private readonly heldKeys = new Set<string>();
  private readonly onWin: () => void;
  private readonly onNotify: () => void;

  private readonly onWindowKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  constructor(
    scene: THREE.Scene,
    surfStationPos: THREE.Vector3,
    sealGroup: THREE.Group,
    mouseGroup: THREE.Group,
    getCarriedKittenCount: () => number,
    onWin: () => void,
    onNotify: () => void
  ) {
    this.origin = surfStationPos.clone();
    this.sealGroup = sealGroup;
    this.mouseGroup = mouseGroup;
    this.sealRestPos = sealGroup.position.clone();
    this.mouseRestPos = mouseGroup.position.clone();
    this.getCarriedKittenCount = getCarriedKittenCount;
    this.onWin = onWin;
    this.onNotify = onNotify;
    this.group.position.copy(this.origin);

    // Colorful beach volleyball + crisp ground shadow ring so Pong trajectory is effortless to read
    this.ball = buildBeachBallMesh();
    this.ball.scale.setScalar(0.86);
    this.group.add(this.ball);

    const shadowGeo = new THREE.CircleGeometry(0.24, 18);
    shadowGeo.rotateX(-Math.PI / 2);
    this.ballShadow = new THREE.Mesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({
        color: 0x3b2313,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      })
    );
    this.ballShadow.position.y = 0.025;
    this.group.add(this.ballShadow);

    const impactGeo = new THREE.RingGeometry(0.32, 0.52, 24);
    impactGeo.rotateX(-Math.PI / 2);
    this.impactRingMat = new THREE.MeshBasicMaterial({
      color: 0xea580c,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.impactRing = new THREE.Mesh(impactGeo, this.impactRingMat);
    this.impactRing.position.y = 0.045;
    this.impactRing.visible = false;
    this.group.add(this.impactRing);

    // Real 3D Taboon Cat avatar (replaces flat yellow cylinder!)
    this.taboon = buildTaboonVolleyballAvatar();
    this.taboon.group.position.set(0, 0, PLAYER_Z);
    this.group.add(this.taboon.group);

    this.group.visible = false;
    scene.add(this.group);
  }

  public getCameraTarget(): CameraGlideTarget {
    return {
      position: new THREE.Vector3(this.origin.x, 3.48, this.origin.z + 4.42),
      lookAt: new THREE.Vector3(this.origin.x, 0.12, this.origin.z + 0.56),
      fov: 58,
    };
  }

  public getHudState(): MinigameHudState {
    const rallySuffix = this.rallyCount >= 2 ? ` · 🔥 x${this.rallyCount}` : '';
    return {
      realmId: this.realmId,
      title: 'Surf Realm — Volleyball Pong',
      subtitle:
        this.status === 'won'
          ? `Sammy & Pip cheer! Won the Azure Surf Rune! (Best Rally: ${this.bestRally})`
          : this.status === 'lost'
            ? `Sammy & Pip took the set! (Best Rally: ${this.bestRally})`
            : this.statusNote,
      controlsHint:
        'Hold [A/D] or [←/→] Move · [Space]/Click Power Spike · Stay inside ropes · [Esc] Exit',
      status: this.status,
      scoreLabel: `Taboon ${this.playerScore} – ${this.cpuScore} Sammy & Pip (to ${this.targetScore})${rallySuffix}`,
      actionButtons:
        this.status === 'playing'
          ? [
              { id: 'left', label: '◀ Left' },
              { id: 'swat', label: '🐾 Power Spike [Space]' },
              { id: 'right', label: 'Right ▶' },
            ]
          : undefined,
    };
  }

  public start(): void {
    this.group.visible = true;
    window.addEventListener('keyup', this.onWindowKeyUp);
    this.playerScore = 0;
    this.cpuScore = 0;
    this.status = 'playing';
    this.catX = 0;
    this.catVelX = 0;
    this.cpuX = 0;
    this.swatTimer = 0;
    this.impactRingTimer = 0;
    this.ballPopTimer = 0;
    this.rallyCount = 0;
    this.bestRally = 0;
    this.impactRing.visible = false;
    this.heldKeys.clear();
    this.taboon.setKittenCount(this.getCarriedKittenCount());
    this.queueServe(1, 'Ready! Return Sammy & Pip’s serve inside the white ropes!');
    this.onNotify();
  }

  private queueServe(towardZ: 1 | -1, note: string): void {
    this.statusNote = note;
    this.servePauseTimer = 1.05;
    this.rallyCount = 0;
    this.pendingServeDir = towardZ;
    this.ballX = 0;
    this.ballZ = towardZ > 0 ? -1.45 : 1.45;
    this.ballVx = 0;
    this.ballVz = 0;
    this.ball.position.set(this.ballX, 0.85, this.ballZ);
    this.ballShadow.position.set(this.ballX, 0.025, this.ballZ);
  }

  private triggerImpactRing(x: number, z: number, power: boolean): void {
    this.impactRingPower = power;
    this.impactRingTimer = 0.34;
    this.impactRingMat.color.setHex(power ? 0xea580c : 0x0284c7);
    this.impactRingMat.opacity = power ? 0.94 : 0.76;
    this.impactRing.position.set(x, 0.045, z);
    this.impactRing.scale.setScalar(1);
    this.impactRing.visible = true;
  }

  private launchServe(towardZ: 1 | -1): void {
    this.rallySpeedBoost = 1.0;
    this.lastHitter = towardZ > 0 ? 'cpu' : 'cat';
    this.ballX = (Math.random() - 0.5) * 1.1;
    this.ballZ = towardZ > 0 ? -1.65 : 1.65;
    this.flightStartZ = this.ballZ;
    this.flightTargetZ = towardZ > 0 ? PLAYER_Z : CPU_Z;
    // Keep serve angles well inside the sidelines so every serve is fair & playable
    this.ballVx = (Math.random() - 0.5) * 1.35;
    this.ballVz = towardZ * 3.15;
    this.ballPopTimer = 0.2;
    this.triggerImpactRing(this.ballX, this.ballZ, false);
    this.statusNote = 'Move [A/D] or [←/→] · Angle shots like Pong — don’t hit past the ropes!';
    soundManager.playBallBounce();
    this.onNotify();
  }

  private triggerSpike(): void {
    if (this.status !== 'playing') return;
    this.swatTimer = 0.28;
    this.triggerImpactRing(this.catX, PLAYER_Z, true);
    soundManager.playPawScrape(true);
  }

  public handleKeyDown(e: KeyboardEvent): void {
    if (
      e.code === 'KeyA' ||
      e.code === 'KeyD' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      this.heldKeys.add(e.code);
    } else if (e.code === 'Space') {
      e.preventDefault();
      this.triggerSpike();
    }
  }

  public handleAction(actionId: string): void {
    if (actionId === 'left') {
      this.catX = THREE.MathUtils.clamp(
        this.catX - 0.62,
        -HALF_COURT_X + 0.32,
        HALF_COURT_X - 0.32
      );
    } else if (actionId === 'right') {
      this.catX = THREE.MathUtils.clamp(
        this.catX + 0.62,
        -HALF_COURT_X + 0.32,
        HALF_COURT_X - 0.32
      );
    } else if (actionId === 'swat') {
      this.triggerSpike();
    } else if (actionId === 'retry') {
      this.start();
    }
  }

  public handlePointerClick(): void {
    this.triggerSpike();
  }

  private awardPoint(winner: 'cat' | 'cpu', reason: string): void {
    if (winner === 'cat') {
      this.playerScore++;
      soundManager.playShellTap();
    } else {
      this.cpuScore++;
      soundManager.playBallBounce();
    }

    if (this.playerScore >= this.targetScore) {
      this.status = 'won';
      soundManager.playRuneChime(2);
      this.onWin();
    } else if (this.cpuScore >= this.targetScore) {
      this.status = 'lost';
    } else {
      this.queueServe(winner === 'cat' ? 1 : -1, reason);
    }
    this.onNotify();
  }

  public update(dt: number, totalTime: number): void {
    if (!this.group.visible) return;

    // 1. Continuous responsive Taboon movement
    let inputX = 0;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) inputX -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) inputX += 1;

    const targetVel = inputX * PLAYER_MOVE_SPEED;
    this.catVelX = THREE.MathUtils.lerp(this.catVelX, targetVel, Math.min(1, dt * 16));
    this.catX = THREE.MathUtils.clamp(
      this.catX + this.catVelX * dt,
      -HALF_COURT_X + 0.34,
      HALF_COURT_X - 0.34
    );
    this.taboon.group.position.set(this.catX, 0, PLAYER_Z);

    this.swatTimer = Math.max(0, this.swatTimer - dt);
    const swatProgress = this.swatTimer > 0 ? 1 - this.swatTimer / 0.28 : 0;
    this.taboon.updateAnimation(totalTime, this.catVelX, swatProgress);

    if (this.impactRingTimer > 0) {
      this.impactRingTimer = Math.max(0, this.impactRingTimer - dt);
      const t = 1 - this.impactRingTimer / 0.34;
      const maxScale = this.impactRingPower ? 2.4 : 1.65;
      this.impactRing.scale.setScalar(1 + t * (maxScale - 1));
      this.impactRingMat.opacity = (this.impactRingPower ? 0.92 : 0.72) * (1 - t);
      if (this.impactRingTimer <= 0) {
        this.impactRing.visible = false;
      }
    }

    if (this.ballPopTimer > 0) {
      this.ballPopTimer = Math.max(0, this.ballPopTimer - dt);
      const pop = this.ballPopTimer / 0.2;
      this.ball.scale.set(
        0.86 * (1 + pop * 0.22),
        0.86 * (1 - pop * 0.18),
        0.86 * (1 + pop * 0.22)
      );
    } else {
      this.ball.scale.setScalar(0.86);
    }

    // 2. Animate Sammy the Seal & Pip the Mouse sliding smoothly along the far court side
    const desiredCpuX =
      this.ballVz < 0
        ? THREE.MathUtils.clamp(this.ballX, -HALF_COURT_X + 0.45, HALF_COURT_X - 0.45)
        : 0;
    const cpuMaxStep = 2.85 * dt;
    const cpuDelta = THREE.MathUtils.clamp(desiredCpuX - this.cpuX, -cpuMaxStep, cpuMaxStep);
    this.cpuX += cpuDelta;

    this.sealGroup.position.set(this.origin.x + this.cpuX - 0.48, 0, this.origin.z + CPU_Z);
    this.mouseGroup.position.set(this.origin.x + this.cpuX + 0.48, 0, this.origin.z + CPU_Z + 0.15);

    if (this.status !== 'playing') return;

    // 3. Clean serve pause between points
    if (this.servePauseTimer > 0) {
      this.servePauseTimer -= dt;
      this.ball.position.y = 0.85 + Math.sin(totalTime * 6) * 0.08;
      if (this.servePauseTimer <= 0) {
        this.launchServe(this.pendingServeDir);
      }
      return;
    }

    // 4. Advance Pong ball trajectory + parabolic volleyball arc over net
    this.ballX += this.ballVx * dt;
    this.ballZ += this.ballVz * dt;

    const span = Math.max(0.4, Math.abs(this.flightTargetZ - this.flightStartZ));
    const progress = THREE.MathUtils.clamp(Math.abs(this.ballZ - this.flightStartZ) / span, 0, 1);
    const arcY = 0.42 + Math.sin(progress * Math.PI) * 1.48;

    this.ball.position.set(this.ballX, arcY, this.ballZ);
    this.ball.rotation.x += this.ballVz * dt * 2.2;
    this.ball.rotation.z -= this.ballVx * dt * 2.2;
    this.ballShadow.position.set(this.ballX, 0.025, this.ballZ);
    const shadowScale = THREE.MathUtils.lerp(1.15, 0.55, (arcY - 0.42) / 1.5);
    this.ballShadow.scale.setScalar(shadowScale);

    // 5. Out-of-bounds rope sidelines (hitting the side wall = Out of Bounds!)
    if (Math.abs(this.ballX) > HALF_COURT_X) {
      if (this.lastHitter === 'cat') {
        this.awardPoint('cpu', 'Out of bounds! Keep shots inside the white ropes!');
      } else {
        this.awardPoint('cat', 'Sammy & Pip hit it out of bounds! Point Taboon!');
      }
      return;
    }

    // 6. Player (Taboon) Pong paddle deflection at near baseline
    if (this.ballVz > 0 && this.ballZ >= PLAYER_Z - 0.25 && this.ballZ <= PLAYER_Z + 0.42) {
      const hitOffset = this.ballX - this.catX;
      if (Math.abs(hitOffset) <= CAT_HIT_HALF_WIDTH) {
        const isSpike = this.swatTimer > 0;
        this.rallyCount++;
        this.bestRally = Math.max(this.bestRally, this.rallyCount);
        this.rallySpeedBoost = Math.min(1.55, this.rallySpeedBoost + (isSpike ? 0.14 : 0.06));
        this.lastHitter = 'cat';
        this.flightStartZ = this.ballZ;
        this.flightTargetZ = CPU_Z;
        // Pong angle reflection: center = straight, edge = sharper angle (careful not to hit out of bounds!)
        const normalizedOffset = hitOffset / CAT_HIT_HALF_WIDTH;
        this.ballVx = normalizedOffset * (isSpike ? 3.45 : 2.75) + this.catVelX * 0.16;
        this.ballVz = -(3.35 * this.rallySpeedBoost * (isSpike ? 1.18 : 1.0));
        const kittens = this.getCarriedKittenCount();
        const cheerNote =
          kittens > 0 && (isSpike || this.rallyCount >= 3) ? ` ${kittens} kitten(s) cheer!` : '';
        this.statusNote = isSpike
          ? `⚡ Claw Power Spike!${cheerNote}`
          : this.rallyCount >= 3
            ? `🔥 ${this.rallyCount}-hit Rally!${cheerNote}`
            : 'Nice volley! Aim past Sammy & Pip without hitting the ropes!';
        this.ballPopTimer = 0.22;
        this.triggerImpactRing(this.ballX, PLAYER_Z, isSpike);
        soundManager.playBallBounce();
        this.onNotify();
        return;
      }
    }

    // Missed past Taboon's baseline
    if (this.ballZ > PLAYER_Z + 0.55) {
      this.awardPoint('cpu', 'Volley landed past Taboon! Point Seal & Mouse!');
      return;
    }

    // 7. Opponent (Sammy the Seal & Pip the Mouse) Pong return at far baseline
    if (this.ballVz < 0 && this.ballZ <= CPU_Z + 0.25 && this.ballZ >= CPU_Z - 0.42) {
      const cpuOffset = this.ballX - this.cpuX;
      if (Math.abs(cpuOffset) <= CPU_HIT_HALF_WIDTH) {
        this.rallyCount++;
        this.bestRally = Math.max(this.bestRally, this.rallyCount);
        this.rallySpeedBoost = Math.min(1.5, this.rallySpeedBoost + 0.05);
        this.lastHitter = 'cpu';
        this.flightStartZ = this.ballZ;
        this.flightTargetZ = PLAYER_Z;
        // Occasional slight over-angle error by Pip & Sammy makes out-of-bounds lively & fair
        const aimVx = (cpuOffset / CPU_HIT_HALF_WIDTH) * 2.1 + (Math.random() - 0.5) * 1.45;
        this.ballVx = aimVx;
        this.ballVz = 3.25 * this.rallySpeedBoost;
        this.ballPopTimer = 0.2;
        this.triggerImpactRing(this.ballX, CPU_Z, false);
        soundManager.playBallBounce();
        return;
      }
    }

    // Scored past Sammy & Pip's baseline!
    if (this.ballZ < CPU_Z - 0.55) {
      this.awardPoint('cat', 'Clean winner past Sammy & Pip! Point Taboon!');
    }
  }

  public dispose(): void {
    this.group.visible = false;
    window.removeEventListener('keyup', this.onWindowKeyUp);
    this.heldKeys.clear();
    this.sealGroup.position.copy(this.sealRestPos);
    this.mouseGroup.position.copy(this.mouseRestPos);
  }
}
