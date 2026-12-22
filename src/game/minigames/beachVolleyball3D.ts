import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { type MouseRigController } from '../../threeJSAssets/characters/mouse/mouseMeshBuilder';
import { type SealRigController } from '../../threeJSAssets/characters/seal/sealMeshBuilder';
import {
  buildTaboonVolleyballAvatar,
  type TaboonVolleyballAvatar,
} from '../../threeJSAssets/characters/taboon/taboonVolleyballAvatar';
import { buildBeachBallMesh } from '../../threeJSAssets/environment/beachSceneryMeshes';
import { type CameraGlideTarget } from '../scene/islandInteractionManager';
import { type MinigameController, type MinigameHudState } from './minigameTypes';
import {
  VOLLEY_CAT_HIT_HALF_WIDTH,
  VOLLEY_CPU_HIT_HALF_WIDTH,
  VOLLEY_CPU_REACTION_BASE_SEC,
  VOLLEY_CPU_REACTION_SPIKE_SEC,
  VOLLEY_CPU_Z,
  VOLLEY_HALF_COURT_X,
  VOLLEY_PLAYER_MOVE_SPEED,
  VOLLEY_PLAYER_Z,
  computeCpuReturnVelocity,
  computePlayerVolleyVelocity,
  formatKittenCheerSuffix,
  stepCpuVolleyballChase,
} from './volleyballFairness';
import { VolleyballVfxController } from './volleyballVfx';

/**
 * Surf Realm Mini-Game (Sammy the Seal & Pip the Mouse): Pong-Style 3D Beach Volleyball.
 * Fair CPU reaction latency & lateral speed, corner-clamped directional aiming,
 * articulated beach volleyball poses for Taboon/Sammy/Pip, and crisp ground VFX.
 */
export class BeachVolleyball3D implements MinigameController {
  public readonly realmId = 'surf' as const;
  private readonly group = new THREE.Group();
  private readonly ball: THREE.Group;
  private readonly vfx: VolleyballVfxController;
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
  private cpuVelX = 0;
  private cpuTargetX = 0;
  private cpuReactionTimer = 0;
  private cpuReturnTimer = 0;
  private cpuHitter: 'seal' | 'mouse' = 'seal';
  private swatTimer = 0;
  private playerBumpTimer = 0;
  private servePauseTimer = 0;
  private pendingServeDir: 1 | -1 = 1;

  private ballX = 0;
  private ballZ = -1.6;
  private ballVx = 0;
  private ballVz = 3.2;
  private flightStartZ = -1.6;
  private flightTargetZ = VOLLEY_PLAYER_Z;
  private lastHitter: 'cat' | 'cpu' = 'cpu';
  private rallySpeedBoost = 1.0;
  private rallyCount = 0;
  private bestRally = 0;

  private readonly heldKeys = new Set<string>();
  private readonly onWin: () => void;
  private readonly onNotify: () => void;
  private readonly onEmitSand?: (pos: THREE.Vector3, dir: THREE.Vector3, count: number) => void;
  private lastRallyWasSpike = false;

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
    onNotify: () => void,
    onEmitSand?: (pos: THREE.Vector3, dir: THREE.Vector3, count: number) => void
  ) {
    this.origin = surfStationPos.clone();
    this.sealGroup = sealGroup;
    this.mouseGroup = mouseGroup;
    this.sealRestPos = sealGroup.position.clone();
    this.mouseRestPos = mouseGroup.position.clone();
    this.getCarriedKittenCount = getCarriedKittenCount;
    this.onWin = onWin;
    this.onNotify = onNotify;
    this.onEmitSand = onEmitSand;
    this.group.position.copy(this.origin);

    this.ball = buildBeachBallMesh();
    this.ball.scale.setScalar(0.86);
    this.group.add(this.ball);
    this.vfx = new VolleyballVfxController(this.group);

    this.taboon = buildTaboonVolleyballAvatar();
    this.taboon.group.position.set(0, 0, VOLLEY_PLAYER_Z);
    this.taboon.group.scale.setScalar(0.72);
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
    if (typeof window !== 'undefined') window.addEventListener('keyup', this.onWindowKeyUp);
    this.playerScore = 0;
    this.cpuScore = 0;
    this.status = 'playing';
    this.catX = 0;
    this.catVelX = 0;
    this.cpuX = 0;
    this.cpuVelX = 0;
    this.cpuTargetX = 0;
    this.cpuReactionTimer = 0;
    this.cpuReturnTimer = 0;
    this.swatTimer = 0;
    this.playerBumpTimer = 0;
    this.rallyCount = 0;
    this.bestRally = 0;
    this.vfx.reset(this.ball);
    this.heldKeys.clear();
    this.taboon.setKittenCount(this.getCarriedKittenCount());
    this.queueServe(1, 'Ready! Return Sammy & Pip’s serve inside the white ropes!');
    this.onNotify();
  }

  private queueServe(towardZ: 1 | -1, note: string): void {
    this.statusNote = note;
    this.servePauseTimer = 0.62;
    this.rallyCount = 0;
    this.lastRallyWasSpike = false;
    this.cpuReactionTimer = 0;
    this.cpuTargetX = 0;
    this.pendingServeDir = towardZ;
    this.ballX = 0;
    this.ballZ = towardZ > 0 ? -1.45 : 1.45;
    this.ballVx = 0;
    this.ballVz = 0;
    this.ball.position.set(this.ballX, 0.85, this.ballZ);
    this.vfx.hideTrails();
    this.vfx.setBallShadow(this.ballX, this.ballZ);
  }

  private launchServe(towardZ: 1 | -1): void {
    this.rallySpeedBoost = 1.0;
    this.lastHitter = towardZ > 0 ? 'cpu' : 'cat';
    this.ballX = (Math.random() - 0.5) * 1.1;
    this.ballZ = towardZ > 0 ? -1.65 : 1.65;
    this.flightStartZ = this.ballZ;
    this.flightTargetZ = towardZ > 0 ? VOLLEY_PLAYER_Z : VOLLEY_CPU_Z;
    this.ballVx = (Math.random() - 0.5) * 1.35;
    this.ballVz = towardZ * 3.15;
    if (towardZ > 0) {
      this.cpuHitter = this.ballX <= this.cpuX ? 'seal' : 'mouse';
      this.cpuReturnTimer = 0.34;
    } else {
      this.cpuReactionTimer = VOLLEY_CPU_REACTION_BASE_SEC;
    }
    this.vfx.triggerBallPop(0.2);
    this.vfx.triggerImpactRing(this.ballX, this.ballZ, false);
    this.statusNote = 'Move [A/D] or [←/→] · Aim toward open corners — beat Sammy & Pip!';
    soundManager.playBallBounce();
    this.onNotify();
  }

  private triggerSpike(): void {
    if (this.status !== 'playing') return;
    this.swatTimer = 0.3;
    this.vfx.triggerImpactRing(this.catX, VOLLEY_PLAYER_Z, true);
    this.emitCourtSand(this.catX, VOLLEY_PLAYER_Z, -0.35, 6);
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
    if (actionId === 'left' || actionId === 'right') {
      const deltaX = actionId === 'left' ? -0.62 : 0.62;
      this.catX = THREE.MathUtils.clamp(
        this.catX + deltaX,
        -VOLLEY_HALF_COURT_X + 0.32,
        VOLLEY_HALF_COURT_X - 0.32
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

    // 1. Continuous responsive Taboon movement + articulated volleyball poses
    let inputX = 0;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) inputX -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) inputX += 1;

    const targetVel = inputX * VOLLEY_PLAYER_MOVE_SPEED;
    this.catVelX = THREE.MathUtils.lerp(this.catVelX, targetVel, Math.min(1, dt * 16));
    this.catX = THREE.MathUtils.clamp(
      this.catX + this.catVelX * dt,
      -VOLLEY_HALF_COURT_X + 0.34,
      VOLLEY_HALF_COURT_X - 0.34
    );
    this.taboon.group.position.set(this.catX, 0, VOLLEY_PLAYER_Z);

    this.swatTimer = Math.max(0, this.swatTimer - dt);
    this.playerBumpTimer = Math.max(0, this.playerBumpTimer - dt);
    const swatProgress = this.swatTimer > 0 ? 1 - this.swatTimer / 0.3 : 0;
    const bumpProgress = this.playerBumpTimer > 0 ? 1 - this.playerBumpTimer / 0.28 : 0;
    this.taboon.updateAnimation(
      totalTime,
      this.catVelX,
      swatProgress,
      bumpProgress,
      this.servePauseTimer <= 0 && this.ballVz > 0
    );
    this.vfx.update(dt, this.ball);

    // 2. Fair speed-capped Sammy & Pip chase with reaction delay & articulated poses
    const chase = stepCpuVolleyballChase({
      cpuX: this.cpuX,
      ballX: this.ballX,
      ballVx: this.ballVx,
      ballVz: this.ballVz,
      reactionTimer: this.cpuReactionTimer,
      targetX: this.cpuTargetX,
      dt,
    });
    this.cpuX = chase.cpuX;
    this.cpuVelX = chase.velX;
    this.cpuReactionTimer = chase.reactionTimer;
    this.cpuTargetX = chase.targetX;
    this.cpuReturnTimer = Math.max(0, this.cpuReturnTimer - dt);
    const cpuReturnProgress = this.cpuReturnTimer > 0 ? 1 - this.cpuReturnTimer / 0.34 : 0;
    const cpuDiving =
      this.ballVz < 0 && this.cpuReactionTimer <= 0 && Math.abs(this.cpuTargetX - this.cpuX) > 0.7;

    this.sealGroup.position.set(this.origin.x + this.cpuX - 0.48, 0, this.origin.z + VOLLEY_CPU_Z);
    this.mouseGroup.position.set(
      this.origin.x + this.cpuX + 0.48,
      0,
      this.origin.z + VOLLEY_CPU_Z + 0.15
    );
    const sealRig = this.sealGroup.userData.sealRig as SealRigController | undefined;
    const mouseRig = this.mouseGroup.userData.mouseRig as MouseRigController | undefined;
    const poseBase = { totalTime, moveVelX: this.cpuVelX, isDiving: cpuDiving };
    sealRig?.updateVolleyballPose({
      ...poseBase,
      returnProgress: this.cpuHitter === 'seal' ? cpuReturnProgress : 0,
    });
    mouseRig?.updateVolleyballPose({
      ...poseBase,
      returnProgress: this.cpuHitter === 'mouse' ? cpuReturnProgress : 0,
    });

    if (this.status !== 'playing') {
      this.vfx.setMatchPointActive(false, totalTime);
      return;
    }

    this.vfx.setMatchPointActive(
      this.playerScore >= this.targetScore - 1 || this.cpuScore >= this.targetScore - 1,
      totalTime
    );

    if (this.servePauseTimer > 0) {
      this.servePauseTimer -= dt;
      this.ball.position.y = 0.85 + Math.sin(totalTime * 6) * 0.08;
      if (this.servePauseTimer <= 0) {
        this.launchServe(this.pendingServeDir);
      }
      return;
    }

    this.ballX += this.ballVx * dt;
    this.ballZ += this.ballVz * dt;

    const span = Math.max(0.4, Math.abs(this.flightTargetZ - this.flightStartZ));
    const progress = THREE.MathUtils.clamp(Math.abs(this.ballZ - this.flightStartZ) / span, 0, 1);
    const arcY = 0.42 + Math.sin(progress * Math.PI) * 1.48;

    this.ball.position.set(this.ballX, arcY, this.ballZ);
    this.ball.rotation.x += this.ballVz * dt * 2.2;
    this.ball.rotation.z -= this.ballVx * dt * 2.2;
    const shadowScale = THREE.MathUtils.lerp(1.15, 0.55, (arcY - 0.42) / 1.5);
    this.vfx.setBallShadow(this.ballX, this.ballZ, shadowScale);
    this.vfx.setBallTrail(this.ball, this.ballVx, this.ballVz, this.lastRallyWasSpike);

    if (Math.abs(this.ballX) > VOLLEY_HALF_COURT_X) {
      if (this.lastHitter === 'cat') {
        this.awardPoint('cpu', 'Out of bounds! Keep shots inside the white ropes!');
      } else {
        this.awardPoint('cat', 'Sammy & Pip hit it out of bounds! Point Taboon!');
      }
      return;
    }

    // 3. Player (Taboon) return with corner-clamped aiming + bump/spike reaction
    if (
      this.ballVz > 0 &&
      this.ballZ >= VOLLEY_PLAYER_Z - 0.25 &&
      this.ballZ <= VOLLEY_PLAYER_Z + 0.42
    ) {
      const hitOffset = this.ballX - this.catX;
      if (Math.abs(hitOffset) <= VOLLEY_CAT_HIT_HALF_WIDTH) {
        const isSpike = this.swatTimer > 0;
        if (!isSpike) this.playerBumpTimer = 0.28;
        this.rallyCount++;
        this.bestRally = Math.max(this.bestRally, this.rallyCount);
        this.rallySpeedBoost = Math.min(1.55, this.rallySpeedBoost + (isSpike ? 0.14 : 0.06));
        this.lastHitter = 'cat';
        this.lastRallyWasSpike = isSpike;
        this.flightStartZ = this.ballZ;
        this.flightTargetZ = VOLLEY_CPU_Z;
        this.cpuReactionTimer = isSpike
          ? VOLLEY_CPU_REACTION_SPIKE_SEC
          : VOLLEY_CPU_REACTION_BASE_SEC;

        const nextVel = computePlayerVolleyVelocity({
          ballX: this.ballX,
          ballZ: this.ballZ,
          hitOffset,
          catVelX: this.catVelX,
          isSpike,
          rallySpeedBoost: this.rallySpeedBoost,
        });
        this.ballVx = nextVel.vx;
        this.ballVz = nextVel.vz;

        const cheerNote = formatKittenCheerSuffix(
          this.getCarriedKittenCount(),
          isSpike,
          this.rallyCount
        );
        this.statusNote = isSpike
          ? `⚡ Claw Power Spike!${cheerNote}`
          : this.rallyCount >= 3
            ? `🔥 ${this.rallyCount}-hit Rally!${cheerNote}`
            : 'Nice volley! Aim past Sammy & Pip toward the open corner!';
        this.vfx.triggerBallPop(0.22);
        this.vfx.triggerImpactRing(this.ballX, VOLLEY_PLAYER_Z, isSpike);
        this.emitCourtSand(this.ballX, VOLLEY_PLAYER_Z, -0.4, isSpike ? 8 : 5);
        soundManager.playBallBounce();
        this.onNotify();
        return;
      }
    }

    if (this.ballZ > VOLLEY_PLAYER_Z + 0.55) {
      this.awardPoint('cpu', 'Volley landed past Taboon! Point Seal & Mouse!');
      return;
    }

    // 4. Opponent (Sammy & Pip) return with nose-boop / hop-bump trigger
    if (this.ballVz < 0 && this.ballZ <= VOLLEY_CPU_Z + 0.25 && this.ballZ >= VOLLEY_CPU_Z - 0.42) {
      const cpuOffset = this.ballX - this.cpuX;
      if (Math.abs(cpuOffset) <= VOLLEY_CPU_HIT_HALF_WIDTH) {
        this.rallyCount++;
        this.bestRally = Math.max(this.bestRally, this.rallyCount);
        this.rallySpeedBoost = Math.min(1.5, this.rallySpeedBoost + 0.05);
        this.lastHitter = 'cpu';
        this.lastRallyWasSpike = false;
        this.cpuHitter = this.ballX <= this.cpuX ? 'seal' : 'mouse';
        this.cpuReturnTimer = 0.34;
        this.flightStartZ = this.ballZ;
        this.flightTargetZ = VOLLEY_PLAYER_Z;
        const cpuVel = computeCpuReturnVelocity(cpuOffset, this.rallySpeedBoost);
        this.ballVx = cpuVel.vx;
        this.ballVz = cpuVel.vz;
        this.vfx.triggerBallPop(0.2);
        this.vfx.triggerImpactRing(this.ballX, VOLLEY_CPU_Z, false);
        this.emitCourtSand(this.ballX, VOLLEY_CPU_Z, 0.35, 4);
        soundManager.playBallBounce();
        return;
      }
    }

    if (this.ballZ < VOLLEY_CPU_Z - 0.55) {
      this.awardPoint('cat', 'Clean winner past Sammy & Pip! Point Taboon!');
    }
  }

  private emitCourtSand(x: number, z: number, vzDir: number, count: number): void {
    this.onEmitSand?.(
      new THREE.Vector3(this.origin.x + x, 0.12, this.origin.z + z),
      new THREE.Vector3(0, 0.9, vzDir),
      count
    );
  }

  public dispose(): void {
    this.group.visible = false;
    if (typeof window !== 'undefined') window.removeEventListener('keyup', this.onWindowKeyUp);
    this.heldKeys.clear();
    this.sealGroup.position.copy(this.sealRestPos);
    this.mouseGroup.position.copy(this.mouseRestPos);
    (this.sealGroup.userData.sealRig as SealRigController | undefined)?.resetPose();
    (this.mouseGroup.userData.mouseRig as MouseRigController | undefined)?.resetPose();
  }
}
