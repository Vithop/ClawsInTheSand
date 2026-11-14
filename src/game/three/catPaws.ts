import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { clampDeltaTime } from '../interactionGuards';
import { buildCatArmMesh, buildCatPawMesh } from './catPawMeshBuilder';

export type CatAnimPhase =
  | 'idle'
  | 'lifting'
  | 'reaching'
  | 'stroke1'
  | 'reposition'
  | 'stroke2'
  | 'returning';

export interface DrawAnimCallback {
  onStroke1Progress?: (p: number) => void;
  onStroke2Progress?: (p: number) => void;
  onComplete?: () => void;
  onParticleEmit?: (pos: THREE.Vector3, dir: THREE.Vector3) => void;
}

export class CatPaws {
  public group: THREE.Group;
  public leftPaw: THREE.Group;
  public rightPaw: THREE.Group;
  public rightArm: THREE.Group;
  public leftArm: THREE.Group;
  public rightClaws: THREE.Group[] = [];
  private rightToes: THREE.Mesh[] = [];
  private leftToes: THREE.Mesh[] = [];

  public rightShoulder = new THREE.Vector3(0.55, 0.38, 1.05);
  public leftShoulder = new THREE.Vector3(-0.55, 0.38, 1.05);

  public phase: CatAnimPhase = 'idle';
  private phaseTimer = 0;
  private phaseDuration = 0;

  public restPosLeft = new THREE.Vector3(-0.56, 0.1, 0.72);
  public restPosRight = new THREE.Vector3(0.56, 0.1, 0.72);

  public targetTrackPos = new THREE.Vector3();
  public lastHoverPoint = new THREE.Vector3();
  public isTracking = false;
  public isHoveringCell = false;
  private currentClawExt = 0;
  private happyWaveTimer = 0;
  private prevTrackPos = new THREE.Vector3(0.56, 0.1, 0.72);
  private trackVelX = 0;
  private trackVelZ = 0;

  private startPos = new THREE.Vector3();
  private targetPos = new THREE.Vector3();
  private cellWorldPos = new THREE.Vector3();
  private callbacks: DrawAnimCallback | null = null;
  public animationSpeed = 1.0;

  constructor() {
    this.group = new THREE.Group();

    this.leftArm = buildCatArmMesh();
    this.group.add(this.leftArm);

    this.rightArm = buildCatArmMesh();
    this.group.add(this.rightArm);

    const leftBuilt = buildCatPawMesh(true);
    this.leftPaw = leftBuilt.paw;
    this.leftToes = leftBuilt.toes;
    this.leftPaw.position.copy(this.restPosLeft);
    this.leftPaw.scale.set(1.12, 1.12, 1.12);
    this.createPawHitProxy(this.leftPaw);
    this.group.add(this.leftPaw);

    const rightBuilt = buildCatPawMesh(false);
    this.rightPaw = rightBuilt.paw;
    this.rightClaws = rightBuilt.claws;
    this.rightToes = rightBuilt.toes;
    this.rightPaw.position.copy(this.restPosRight);
    this.rightPaw.scale.set(1.12, 1.12, 1.12);
    this.createPawHitProxy(this.rightPaw);
    this.group.add(this.rightPaw);

    this.updateArms();
    this.enableShadowCasting();
  }

  private createPawHitProxy(paw: THREE.Group): THREE.Mesh {
    const hitGeo = new THREE.SphereGeometry(0.32, 12, 10);
    hitGeo.scale(1.25, 0.85, 1.4);
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const hitProxy = new THREE.Mesh(hitGeo, hitMat);
    hitProxy.name = 'catPawHitProxy';
    hitProxy.userData.isHitProxy = true;
    hitProxy.position.set(0, 0.07, -0.04);
    hitProxy.castShadow = false;
    hitProxy.receiveShadow = false;
    paw.add(hitProxy);
    return hitProxy;
  }

  private enableShadowCasting() {
    this.group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh && !child.userData.isHitProxy) {
        child.castShadow = true;
      }
    });
  }

  private updateArms() {
    this.updateSingleArm(this.rightArm, this.rightShoulder, this.rightPaw.position);
    this.updateSingleArm(this.leftArm, this.leftShoulder, this.leftPaw.position);
  }

  private updateSingleArm(armGroup: THREE.Group, shoulder: THREE.Vector3, handPos: THREE.Vector3) {
    const wrist = handPos.clone().add(new THREE.Vector3(0, 0.05, 0.07));
    const delta = wrist.clone().sub(shoulder);
    const dist = delta.length();
    if (dist < 0.05) return;

    armGroup.position.copy(shoulder).addScaledVector(delta, 0.5);
    armGroup.scale.set(1.25, dist, 1.25);
    armGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  }

  public setMouseTrackPoint(pointOnSand: THREE.Vector3 | null, isHoveringCell: boolean) {
    if (pointOnSand) {
      this.isTracking = true;
      this.isHoveringCell = isHoveringCell;

      const reachX = THREE.MathUtils.clamp(pointOnSand.x + 0.1, -0.22, 0.52);
      const reachZ = THREE.MathUtils.clamp(pointOnSand.z + 0.14, -0.78, 0.58);
      const reachY = isHoveringCell ? 0.05 : 0.09 + Math.max(0, 0.58 - reachZ) * 0.04;

      this.targetTrackPos.set(reachX, reachY, reachZ);
      this.lastHoverPoint.copy(pointOnSand);
    } else {
      this.isTracking = false;
      this.isHoveringCell = false;
      this.targetTrackPos.copy(this.restPosRight);
    }
  }

  public resetToIdle() {
    this.phase = 'idle';
    this.phaseTimer = 0;
    this.callbacks = null;
    this.happyWaveTimer = 0;
    this.trackVelX = 0;
    this.trackVelZ = 0;
    this.rightPaw.position.copy(this.restPosRight);
    this.leftPaw.position.copy(this.restPosLeft);
    this.prevTrackPos.copy(this.restPosRight);
    this.rightPaw.rotation.set(-0.05, 0, 0);
    this.leftPaw.rotation.set(-0.05, 0, 0);
    this.resetToeBeans(this.rightToes);
    this.resetToeBeans(this.leftToes);
    this.setClawExtension(0);
    this.updateArms();
  }

  private resetToeBeans(toes: THREE.Mesh[]) {
    for (const toe of toes) {
      toe.position.y = (toe.userData.baseY as number) ?? 0.02;
      toe.scale.set(1, 1, 1);
    }
  }

  public triggerHappyWave() {
    this.happyWaveTimer = 0.85;
  }

  public setAnimationSpeed(speed: number) {
    this.animationSpeed = THREE.MathUtils.clamp(speed, 0.5, 5.0);
  }

  public getAnimationSpeed(): number {
    return this.animationSpeed;
  }

  public fastForward(multiplier = 2.0) {
    this.animationSpeed = THREE.MathUtils.clamp(multiplier, 1.0, 5.0);
  }

  public completeCurrentAnimation() {
    if (this.phase === 'idle') return;
    this.callbacks?.onStroke1Progress?.(1);
    this.callbacks?.onStroke2Progress?.(1);
    const cb = this.callbacks?.onComplete;
    this.resetToIdle();
    cb?.();
  }

  public startDrawAnimation(
    _cellIndex: number,
    cellWorldPos: THREE.Vector3,
    callbacks: DrawAnimCallback
  ) {
    // Prevent callback clobbering: complete pending callbacks gracefully
    if (this.phase !== 'idle' && this.callbacks?.onComplete) {
      const priorOnComplete = this.callbacks.onComplete;
      this.callbacks.onComplete = undefined;
      priorOnComplete();
    }

    this.cellWorldPos.copy(cellWorldPos);
    this.callbacks = callbacks;
    this.happyWaveTimer = 0;
    this.resetToeBeans(this.rightToes);
    this.resetToeBeans(this.leftToes);

    this.phase = 'lifting';
    this.phaseTimer = 0;
    this.phaseDuration = 0.22;

    this.startPos.copy(this.rightPaw.position);
    this.targetPos.set(this.startPos.x, this.startPos.y + 0.35, this.startPos.z - 0.15);

    soundManager.playPawScrape(true);
  }

  public update(dt: number, totalTime: number) {
    const clampedDt = clampDeltaTime(dt, 0.05);

    if (this.phase === 'idle') {
      this.updateIdlePhase(clampedDt, totalTime);
      this.updateArms();
      return;
    }

    const animDt = clampedDt * this.animationSpeed;
    this.phaseTimer += animDt;
    const progress = Math.min(1, this.phaseTimer / Math.max(this.phaseDuration, 0.001));
    const ease = progress * progress * (3 - 2 * progress);

    switch (this.phase) {
      case 'lifting': {
        this.rightPaw.position.lerpVectors(this.startPos, this.targetPos, ease);
        this.rightPaw.rotation.x = THREE.MathUtils.lerp(-0.08, -0.25, ease);
        this.setClawExtension(ease * 0.5);

        if (progress >= 1) {
          this.phase = 'reaching';
          this.phaseTimer = 0;
          this.phaseDuration = 0.28;
          this.startPos.copy(this.rightPaw.position);
          this.targetPos.set(this.cellWorldPos.x - 0.22, 0.35, this.cellWorldPos.z - 0.22);
        }
        break;
      }

      case 'reaching': {
        this.rightPaw.position.lerpVectors(this.startPos, this.targetPos, ease);
        this.setClawExtension(0.5 + ease * 0.5);

        if (progress >= 1) {
          this.phase = 'stroke1';
          this.phaseTimer = 0;
          this.phaseDuration = 0.4;
          this.startPos.copy(this.rightPaw.position);
          this.targetPos.set(this.cellWorldPos.x + 0.22, 0.02, this.cellWorldPos.z + 0.22);
          soundManager.playPawScrape(true);
        }
        break;
      }

      case 'stroke1': {
        this.rightPaw.position.lerpVectors(this.startPos, this.targetPos, progress);
        this.rightPaw.rotation.z = Math.sin(progress * Math.PI) * 0.2;
        this.callbacks?.onStroke1Progress?.(progress);

        if (this.callbacks?.onParticleEmit && progress > 0.1 && progress < 0.9) {
          const clawTip = this.rightPaw.position.clone().add(new THREE.Vector3(0, -0.02, -0.1));
          const dir = new THREE.Vector3(1, 0.5, 1).normalize();
          this.callbacks.onParticleEmit(clawTip, dir);
        }

        if (progress >= 1) {
          this.phase = 'reposition';
          this.phaseTimer = 0;
          this.phaseDuration = 0.2;
          this.startPos.copy(this.rightPaw.position);
          this.targetPos.set(this.cellWorldPos.x + 0.22, 0.32, this.cellWorldPos.z - 0.22);
        }
        break;
      }

      case 'reposition': {
        this.rightPaw.position.lerpVectors(this.startPos, this.targetPos, ease);
        this.rightPaw.rotation.z = THREE.MathUtils.lerp(0.2, 0, ease);

        if (progress >= 1) {
          this.phase = 'stroke2';
          this.phaseTimer = 0;
          this.phaseDuration = 0.4;
          this.startPos.copy(this.rightPaw.position);
          this.targetPos.set(this.cellWorldPos.x - 0.22, 0.02, this.cellWorldPos.z + 0.22);
          soundManager.playPawScrape(true);
        }
        break;
      }

      case 'stroke2': {
        this.rightPaw.position.lerpVectors(this.startPos, this.targetPos, progress);
        this.rightPaw.rotation.z = -Math.sin(progress * Math.PI) * 0.2;
        this.callbacks?.onStroke2Progress?.(progress);

        if (this.callbacks?.onParticleEmit && progress > 0.1 && progress < 0.9) {
          const clawTip = this.rightPaw.position.clone().add(new THREE.Vector3(0, -0.02, -0.1));
          const dir = new THREE.Vector3(-1, 0.5, 1).normalize();
          this.callbacks.onParticleEmit(clawTip, dir);
        }

        if (progress >= 1) {
          this.phase = 'returning';
          this.phaseTimer = 0;
          this.phaseDuration = 0.35;
          this.startPos.copy(this.rightPaw.position);
          this.targetPos.copy(this.restPosRight);
        }
        break;
      }

      case 'returning': {
        const arcY = Math.sin(progress * Math.PI) * 0.25;
        this.rightPaw.position.lerpVectors(this.startPos, this.targetPos, ease);
        this.rightPaw.position.y += arcY;
        this.rightPaw.rotation.set(-0.05, 0, 0);
        this.setClawExtension(1 - ease);

        if (progress >= 1) {
          this.phase = 'idle';
          this.rightPaw.position.copy(this.restPosRight);
          this.prevTrackPos.copy(this.restPosRight);
          this.setClawExtension(0);
          const cb = this.callbacks?.onComplete;
          this.callbacks = null;
          cb?.();
        }
        break;
      }
    }

    this.updateArms();
  }

  private updateIdlePhase(clampedDt: number, totalTime: number) {
    const breath = Math.sin(totalTime * 2.5) * 0.012;
    if (this.happyWaveTimer > 0) {
      this.happyWaveTimer = Math.max(0, this.happyWaveTimer - clampedDt);
    }

    const isWaving = this.happyWaveTimer > 0;
    const waveOffset = isWaving ? Math.sin(this.happyWaveTimer * 22) * 0.08 : 0;
    const waveLift = isWaving ? Math.sin((this.happyWaveTimer / 0.85) * Math.PI) * 0.14 : 0;
    const beanPeekPitch = isWaving ? Math.sin((this.happyWaveTimer / 0.85) * Math.PI) * 0.42 : 0;

    if (this.isTracking) {
      const t = 1 - Math.exp(-15 * clampedDt);
      this.rightPaw.position.lerp(this.targetTrackPos, t);
      this.rightPaw.position.y += breath * 0.3 + waveLift * 0.4;

      // Velocity-responsive wrist tilt
      if (clampedDt > 0.0001) {
        const instVelX = (this.rightPaw.position.x - this.prevTrackPos.x) / clampedDt;
        const instVelZ = (this.rightPaw.position.z - this.prevTrackPos.z) / clampedDt;
        this.trackVelX = THREE.MathUtils.lerp(this.trackVelX, instVelX, t);
        this.trackVelZ = THREE.MathUtils.lerp(this.trackVelZ, instVelZ, t);
      }
      this.prevTrackPos.copy(this.rightPaw.position);

      const dx = this.lastHoverPoint.x - this.rightPaw.position.x;
      const dz = this.lastHoverPoint.z - this.rightPaw.position.z;
      const targetAngleY = Math.atan2(dx, -dz) * 0.65;
      const reachDepth = Math.min(1, Math.abs(this.rightPaw.position.z - this.restPosRight.z) / 0.8);
      const velocityPitch = THREE.MathUtils.clamp(-this.trackVelZ * 0.04, -0.14, 0.14);
      const velocityRoll = THREE.MathUtils.clamp(-this.trackVelX * 0.08, -0.22, 0.22);
      const targetAngleX = THREE.MathUtils.lerp(-0.08, -0.25, reachDepth) + velocityPitch + beanPeekPitch;
      const targetAngleZ = (this.rightPaw.position.x - this.restPosRight.x) * 0.22 + velocityRoll;

      this.rightPaw.rotation.y = THREE.MathUtils.lerp(this.rightPaw.rotation.y, targetAngleY, t);
      this.rightPaw.rotation.x = THREE.MathUtils.lerp(this.rightPaw.rotation.x, targetAngleX, t);
      this.rightPaw.rotation.z = THREE.MathUtils.lerp(this.rightPaw.rotation.z, targetAngleZ, t);

      const targetClawExt = this.isHoveringCell
        ? 0.85
        : Math.min(0.45, Math.abs(this.rightPaw.position.z - this.restPosRight.z) * 0.5);
      this.currentClawExt = THREE.MathUtils.lerp(this.currentClawExt, targetClawExt, t);
      this.setClawExtension(this.currentClawExt);

      const shiftX = (this.rightPaw.position.x - this.restPosRight.x) * 0.05;
      const shiftZ = (this.rightPaw.position.z - this.restPosRight.z) * 0.04;
      this.leftPaw.position.x = this.restPosLeft.x - shiftX + waveOffset;
      this.leftPaw.position.z = this.restPosLeft.z - shiftZ;
      this.leftPaw.position.y = this.restPosLeft.y + breath + waveLift;
      this.leftPaw.rotation.x = -0.05 + beanPeekPitch;
      this.leftPaw.rotation.z = waveOffset * 2.2;
    } else {
      const t = 1 - Math.exp(-9 * clampedDt);
      this.trackVelX = THREE.MathUtils.lerp(this.trackVelX, 0, t);
      this.trackVelZ = THREE.MathUtils.lerp(this.trackVelZ, 0, t);
      this.rightPaw.position.lerp(this.restPosRight, t);
      this.prevTrackPos.copy(this.rightPaw.position);
      this.rightPaw.position.y = this.restPosRight.y + breath + waveLift * 0.5;
      this.rightPaw.rotation.x = THREE.MathUtils.lerp(this.rightPaw.rotation.x, -0.05 + beanPeekPitch, t);
      this.rightPaw.rotation.y = THREE.MathUtils.lerp(this.rightPaw.rotation.y, 0, t);
      this.rightPaw.rotation.z = THREE.MathUtils.lerp(this.rightPaw.rotation.z, waveOffset * 1.8, t);

      this.currentClawExt = THREE.MathUtils.lerp(this.currentClawExt, isWaving ? 0.45 : 0, t);
      this.setClawExtension(this.currentClawExt);

      this.leftPaw.position.lerp(this.restPosLeft, t);
      this.leftPaw.position.x += waveOffset;
      this.leftPaw.position.y = this.restPosLeft.y + breath + waveLift;
      this.leftPaw.rotation.x = -0.05 + beanPeekPitch;
      this.leftPaw.rotation.z = waveOffset * 2.2;
    }

    this.animateToeBeans(this.rightToes, totalTime, isWaving);
    this.animateToeBeans(this.leftToes, totalTime + 0.4, isWaving);
  }

  private animateToeBeans(toes: THREE.Mesh[], totalTime: number, isWaving: boolean) {
    toes.forEach((toe, idx) => {
      const baseY = (toe.userData.baseY as number) ?? 0.02;
      if (isWaving) {
        const wiggle = Math.sin(totalTime * 22 + idx * 1.1);
        toe.position.y = baseY + Math.max(0, wiggle) * 0.018;
        toe.scale.setScalar(1 + wiggle * 0.14);
      } else {
        toe.position.y = baseY;
        toe.scale.setScalar(1);
      }
    });
  }

  private setClawExtension(t: number) {
    const scale = 0.2 + Math.min(1, Math.max(0, t)) * 0.8;
    this.rightClaws.forEach((c) => {
      c.scale.set(scale, scale, scale);
    });
  }
}
