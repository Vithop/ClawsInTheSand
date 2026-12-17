import * as THREE from 'three';
import { getBoardCellWorldPosition } from '../../environment/sandBoardMeshes';
import { solveTwoBoneIK } from '../../shared/rigTypes';
import {
  buildTaboonPovArm,
  createTaboonMaterials,
  type TaboonPovArmRig,
  type TaboonWearable,
} from './taboonMeshBuilder';

type TaboonAction =
  | { kind: 'idle' }
  | {
      kind: 'scratch_x';
      cellIndex: number;
      elapsed: number;
      onStrokeProgress?: (p: number) => void;
      onComplete?: () => void;
      completed?: boolean;
    }
  | {
      kind: 'win_line';
      combo: readonly [number, number, number];
      elapsed: number;
      onProgress?: (p: number) => void;
      onComplete?: () => void;
      completed?: boolean;
    }
  | {
      kind: 'eat_fish';
      targetPos: THREE.Vector3;
      elapsed: number;
      onBite?: () => void;
      onComplete?: () => void;
      bitesFired: number;
    }
  | {
      kind: 'nudge_kitten';
      targetPos: THREE.Vector3;
      elapsed: number;
      onNudge?: () => void;
      onComplete?: () => void;
      nudged: boolean;
    };

const REST_LEFT = new THREE.Vector3(-0.56, 0.11, 0.72);
const REST_RIGHT = new THREE.Vector3(0.56, 0.11, 0.72);
const SHOULDER_LEFT = new THREE.Vector3(-0.46, 0.34, 1.32);
const SHOULDER_RIGHT = new THREE.Vector3(0.46, 0.34, 1.32);
const POLE_LEFT = new THREE.Vector3(-0.9, 0.55, 0.9);
const POLE_RIGHT = new THREE.Vector3(0.9, 0.55, 0.9);

/**
 * Board-POV First-Person Cat Controller for Taboon:
 * - Stretchy 2-bone IK arms (radial volume preserved via thin = 1 / stretch^0.35)
 * - 15Hz exponential hover tracking + velocity wrist tilt + claw unsheathing (0.85)
 * - Counter-balancing left paw + toe-bean pet wiggle (sin(22t + i*1.1))
 * - 6-phase X slash (\ + /), 3-phase winning line carve, 4-phase fish eat, 2-phase kitten nudge
 */
export class TaboonPlayerController {
  readonly group = new THREE.Group();
  readonly leftArm: TaboonPovArmRig;
  readonly rightArm: TaboonPovArmRig;
  readonly hitMeshes: THREE.Mesh[];

  private readonly curRightTarget = REST_RIGHT.clone();
  private readonly curLeftTarget = REST_LEFT.clone();
  private readonly prevRightTarget = REST_RIGHT.clone();
  private readonly desiredRightTarget = REST_RIGHT.clone();
  private readonly desiredLeftTarget = REST_LEFT.clone();
  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpEnd = new THREE.Vector3();

  private hoverCell: number | null = null;
  private clawExtend = 0;
  private petWiggleTimer = 0;
  private action: TaboonAction = { kind: 'idle' };

  constructor() {
    this.group.name = 'taboon_board_pov';
    const mats = createTaboonMaterials();
    this.group.userData.extraTextures = mats.extraTextures;

    this.leftArm = buildTaboonPovArm(mats, -1);
    this.leftArm.upperBone.position.copy(SHOULDER_LEFT);
    this.group.add(this.leftArm.upperBone);

    this.rightArm = buildTaboonPovArm(mats, 1);
    this.rightArm.upperBone.position.copy(SHOULDER_RIGHT);
    this.group.add(this.rightArm.upperBone);

    this.hitMeshes = [this.leftArm.hitMesh, this.rightArm.hitMesh];
    this.solveArms(0.016, 0);
  }

  setVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  setWearable(wearable: TaboonWearable): void {
    const showBell = wearable === 'bell';
    this.leftArm.bellAccessory.visible = showBell;
    this.rightArm.bellAccessory.visible = showBell;
  }

  setHoverCell(cellIndex: number | null): void {
    this.hoverCell = cellIndex;
  }

  triggerPetReaction(): void {
    this.petWiggleTimer = 1.15;
  }

  playScratchX(
    cellIndex: number,
    onStrokeProgress?: (p: number) => void,
    onComplete?: () => void,
  ): void {
    this.action = {
      kind: 'scratch_x',
      cellIndex,
      elapsed: 0,
      onStrokeProgress,
      onComplete,
    };
  }

  playWinLine(
    combo: readonly [number, number, number],
    onProgress?: (p: number) => void,
    onComplete?: () => void,
  ): void {
    this.action = {
      kind: 'win_line',
      combo,
      elapsed: 0,
      onProgress,
      onComplete,
    };
  }

  playEatFish(targetWorld: THREE.Vector3, onBite?: () => void, onComplete?: () => void): void {
    this.action = {
      kind: 'eat_fish',
      targetPos: targetWorld.clone(),
      elapsed: 0,
      onBite,
      onComplete,
      bitesFired: 0,
    };
  }

  playNudgeKitten(targetWorld: THREE.Vector3, onNudge?: () => void, onComplete?: () => void): void {
    this.action = {
      kind: 'nudge_kitten',
      targetPos: targetWorld.clone(),
      elapsed: 0,
      onNudge,
      onComplete,
      nudged: false,
    };
  }

  reset(): void {
    this.action = { kind: 'idle' };
    this.hoverCell = null;
    this.petWiggleTimer = 0;
  }

  update(dt: number, elapsedTime: number): void {
    if (!this.group.visible) return;
    let targetClaw = 0;

    if (this.action.kind === 'idle') {
      const swayX = Math.sin(elapsedTime * 1.4) * 0.015;
      const swayY = Math.cos(elapsedTime * 1.9) * 0.008;

      if (this.hoverCell !== null) {
        getBoardCellWorldPosition(this.hoverCell, this.tmpVec);
        this.desiredRightTarget.set(
          this.tmpVec.x + 0.05,
          this.tmpVec.y + 0.22 + swayY,
          this.tmpVec.z + 0.14,
        );
        // Counter-balancing left paw leans subtly forward
        this.desiredLeftTarget.set(
          REST_LEFT.x + 0.06,
          REST_LEFT.y + 0.03 + swayY,
          REST_LEFT.z - 0.08,
        );
        targetClaw = 0.85;
      } else {
        this.desiredRightTarget.set(REST_RIGHT.x + swayX, REST_RIGHT.y + swayY, REST_RIGHT.z);
        this.desiredLeftTarget.set(REST_LEFT.x - swayX, REST_LEFT.y - swayY * 0.6, REST_LEFT.z);
      }
    } else if (this.action.kind === 'scratch_x') {
      targetClaw = 1.0;
      this.updateScratchX(this.action, dt);
    } else if (this.action.kind === 'win_line') {
      targetClaw = 1.0;
      this.updateWinLine(this.action, dt);
    } else if (this.action.kind === 'eat_fish') {
      targetClaw = 0.25;
      this.updateEatFish(this.action, dt);
    } else if (this.action.kind === 'nudge_kitten') {
      targetClaw = 0.0;
      this.updateNudgeKitten(this.action, dt);
    }

    // 15 Hz exponential smoothing
    const alpha = 1 - Math.exp(-15 * dt);
    this.prevRightTarget.copy(this.curRightTarget);
    this.curRightTarget.lerp(this.desiredRightTarget, alpha);
    this.curLeftTarget.lerp(this.desiredLeftTarget, alpha);
    this.clawExtend = THREE.MathUtils.lerp(this.clawExtend, targetClaw, 1 - Math.exp(-18 * dt));

    if (this.petWiggleTimer > 0) {
      this.petWiggleTimer = Math.max(0, this.petWiggleTimer - dt);
      const lift = Math.sin((this.petWiggleTimer / 1.15) * Math.PI) * 0.14;
      this.curLeftTarget.y += lift;
      this.curRightTarget.y += lift * 0.7;
    }

    this.solveArms(dt, elapsedTime);
  }

  private updateScratchX(act: Extract<TaboonAction, { kind: 'scratch_x' }>, dt: number): void {
    act.elapsed += dt;
    getBoardCellWorldPosition(act.cellIndex, this.tmpVec);
    const r = 0.11;
    const t = act.elapsed;

    // 6-phase X scratch choreography:
    // 0.00-0.11 windup1, 0.11-0.27 slash1 (\), 0.27-0.37 lift-reposition,
    // 0.37-0.53 slash2 (/), 0.53-0.63 follow-through, 0.63-0.72 settle
    if (t < 0.11) {
      this.desiredRightTarget.set(this.tmpVec.x - r, 0.24, this.tmpVec.z - r);
    } else if (t < 0.27) {
      const p = (t - 0.11) / 0.16;
      this.desiredRightTarget.set(
        this.tmpVec.x - r + r * 2 * p,
        0.055,
        this.tmpVec.z - r + r * 2 * p,
      );
      act.onStrokeProgress?.(p * 0.5);
    } else if (t < 0.37) {
      this.desiredRightTarget.set(this.tmpVec.x + r, 0.23, this.tmpVec.z - r);
    } else if (t < 0.53) {
      const p = (t - 0.37) / 0.16;
      this.desiredRightTarget.set(
        this.tmpVec.x + r - r * 2 * p,
        0.055,
        this.tmpVec.z - r + r * 2 * p,
      );
      act.onStrokeProgress?.(0.5 + p * 0.5);
    } else if (t < 0.63) {
      this.desiredRightTarget.set(this.tmpVec.x - r * 0.6, 0.22, this.tmpVec.z + r);
      act.onStrokeProgress?.(1.0);
    } else {
      this.desiredRightTarget.copy(REST_RIGHT);
      if (!act.completed) {
        act.completed = true;
        const done = act.onComplete;
        this.action = { kind: 'idle' };
        done?.();
      }
    }

    this.desiredLeftTarget.set(REST_LEFT.x + 0.08, REST_LEFT.y + 0.03, REST_LEFT.z - 0.12);
  }

  private updateWinLine(act: Extract<TaboonAction, { kind: 'win_line' }>, dt: number): void {
    act.elapsed += dt;
    getBoardCellWorldPosition(act.combo[0], this.tmpVec);
    getBoardCellWorldPosition(act.combo[2], this.tmpEnd);
    const t = act.elapsed;

    // 3-phase win-line carve: windup (0-0.14), sweep (0.14-0.52), lift (0.52-0.66)
    if (t < 0.14) {
      this.desiredRightTarget.set(this.tmpVec.x, 0.24, this.tmpVec.z);
    } else if (t < 0.52) {
      const p = (t - 0.14) / 0.38;
      this.desiredRightTarget.lerpVectors(this.tmpVec, this.tmpEnd, p);
      this.desiredRightTarget.y = 0.06;
      act.onProgress?.(p);
    } else if (t < 0.66) {
      this.desiredRightTarget.set(this.tmpEnd.x, 0.25, this.tmpEnd.z);
      act.onProgress?.(1.0);
    } else if (!act.completed) {
      act.completed = true;
      const done = act.onComplete;
      this.action = { kind: 'idle' };
      done?.();
    }
  }

  private updateEatFish(act: Extract<TaboonAction, { kind: 'eat_fish' }>, dt: number): void {
    act.elapsed += dt;
    const t = act.elapsed;
    // 4-phase fish eating: scoop -> pull toward mouth -> chomp x3 -> rest
    if (t < 0.22) {
      this.desiredRightTarget.set(act.targetPos.x + 0.06, act.targetPos.y + 0.06, act.targetPos.z);
      this.desiredLeftTarget.set(act.targetPos.x - 0.06, act.targetPos.y + 0.06, act.targetPos.z);
    } else if (t < 0.85) {
      const chomp = Math.sin((t - 0.22) * 24) * 0.045;
      this.desiredRightTarget.set(0.14, 0.42 + chomp, 0.66);
      this.desiredLeftTarget.set(-0.14, 0.42 - chomp * 0.5, 0.66);
      const expectedBites = Math.min(3, Math.floor((t - 0.22) / 0.2) + 1);
      while (act.bitesFired < expectedBites) {
        act.bitesFired++;
        act.onBite?.();
      }
    } else {
      const done = act.onComplete;
      this.action = { kind: 'idle' };
      done?.();
    }
  }

  private updateNudgeKitten(
    act: Extract<TaboonAction, { kind: 'nudge_kitten' }>,
    dt: number,
  ): void {
    act.elapsed += dt;
    const t = act.elapsed;
    // 2-phase gentle kitten nudge
    if (t < 0.28) {
      this.desiredRightTarget.set(
        act.targetPos.x + 0.08,
        act.targetPos.y + 0.08,
        act.targetPos.z + 0.06,
      );
      if (t >= 0.2 && !act.nudged) {
        act.nudged = true;
        act.onNudge?.();
      }
    } else if (t < 0.48) {
      this.desiredRightTarget.copy(REST_RIGHT);
    } else {
      const done = act.onComplete;
      this.action = { kind: 'idle' };
      done?.();
    }
  }

  private solveArms(dt: number, elapsedTime: number): void {
    const safeDt = Math.max(0.004, dt);
    const velX = (this.curRightTarget.x - this.prevRightTarget.x) / safeDt;
    const velZ = (this.curRightTarget.z - this.prevRightTarget.z) / safeDt;

    this.applyArmIK(this.rightArm, this.curRightTarget, POLE_RIGHT, velX, velZ, elapsedTime, 1);
    this.applyArmIK(this.leftArm, this.curLeftTarget, POLE_LEFT, 0, 0, elapsedTime, -1);
  }

  private applyArmIK(
    arm: TaboonPovArmRig,
    target: THREE.Vector3,
    pole: THREE.Vector3,
    velX: number,
    velZ: number,
    elapsedTime: number,
    side: -1 | 1,
  ): void {
    const res = solveTwoBoneIK(
      arm.upperBone,
      arm.lowerBone,
      target,
      pole,
      arm.upperLen,
      arm.lowerLen,
      1.65,
    );

    // Preserve limb volume radially when stretching: thin = 1 / stretch^0.35
    const thin = 1 / Math.pow(Math.max(1, res.stretchRatio), 0.35);
    arm.upperMesh.scale.set(thin, res.stretchRatio, thin);
    arm.lowerMesh.scale.set(thin, res.stretchRatio, thin);
    arm.lowerBone.position.set(0, arm.upperLen * res.stretchRatio, 0);
    arm.wristJoint.position.set(0, arm.lowerLen * res.stretchRatio, 0);

    // Velocity-based wrist pitch/roll + natural paw posture
    const pitchTilt = THREE.MathUtils.clamp(-velZ * 0.14, -0.35, 0.35);
    const rollTilt = THREE.MathUtils.clamp(-velX * 0.16, -0.35, 0.35);
    arm.wristJoint.rotation.set(0.32 + pitchTilt, 0, rollTilt + side * 0.08);

    // Claw unsheathing + toe-bean pet wiggle (sin(22t + i*1.1))
    const wiggleAmp = this.petWiggleTimer > 0 ? Math.min(1, this.petWiggleTimer) * 0.34 : 0;
    for (let i = 0; i < arm.toes.length; i++) {
      const toe = arm.toes[i];
      toe.rotation.x = wiggleAmp > 0 ? Math.sin(elapsedTime * 22 + i * 1.1) * wiggleAmp : 0;
      const claw = arm.claws[i];
      const showClaw = this.clawExtend > 0.04;
      claw.visible = showClaw;
      if (showClaw) {
        claw.scale.set(1, this.clawExtend, 1);
      }
    }
  }
}
