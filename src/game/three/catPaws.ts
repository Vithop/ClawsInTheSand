import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';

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

  // Shoulder anchor points in first-person camera space
  public rightShoulder = new THREE.Vector3(0.55, 0.38, 1.05);
  public leftShoulder = new THREE.Vector3(-0.55, 0.38, 1.05);

  // Active drawing state
  public phase: CatAnimPhase = 'idle';
  private phaseTimer: number = 0;
  private phaseDuration: number = 0;

  // Resting positions in front-bottom corners of first-person view
  public restPosLeft = new THREE.Vector3(-0.44, 0.16, 0.58);
  public restPosRight = new THREE.Vector3(0.44, 0.16, 0.58);

  // Mouse cursor tracking
  public targetTrackPos = new THREE.Vector3();
  public lastHoverPoint = new THREE.Vector3();
  public isTracking = false;
  public isHoveringCell = false;
  private currentClawExt = 0;
  private happyWaveTimer = 0;

  // Animation interpolation points
  private startPos = new THREE.Vector3();
  private targetPos = new THREE.Vector3();
  private currentCellIndex: number = -1;
  private cellWorldPos = new THREE.Vector3();

  private callbacks: DrawAnimCallback | null = null;

  constructor() {
    this.group = new THREE.Group();

    // 1. Forearms anchored at shoulders
    this.leftArm = this.buildArmMesh();
    this.group.add(this.leftArm);

    this.rightArm = this.buildArmMesh();
    this.group.add(this.rightArm);

    // 2. Paw hands (mittens, pads, claws)
    this.leftPaw = this.buildPawMesh(true);
    this.leftPaw.position.copy(this.restPosLeft);
    this.leftPaw.scale.set(1.3, 1.3, 1.3);
    this.group.add(this.leftPaw);

    this.rightPaw = this.buildPawMesh(false);
    this.rightPaw.position.copy(this.restPosRight);
    this.rightPaw.scale.set(1.3, 1.3, 1.3);
    this.group.add(this.rightPaw);

    this.updateArms();
  }

  /**
   * Builds a ginger tabby forearm with stripes and soft fur texture
   */
  private buildArmMesh(): THREE.Group {
    const group = new THREE.Group();
    // Cylinder centered along Y, height = 1.0
    const armGeo = new THREE.CylinderGeometry(0.11, 0.15, 1.0, 16);
    const armMat = new THREE.MeshStandardMaterial({
      color: 0xdf7a28, // Warm ginger tabby fur
      roughness: 0.85,
      metalness: 0.05,
    });
    const arm = new THREE.Mesh(armGeo, armMat);
    group.add(arm);

    // Tabby stripe rings
    const stripeGeo = new THREE.TorusGeometry(0.13, 0.012, 8, 16);
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x9c4810, roughness: 0.9 });
    for (let i = 0; i < 2; i++) {
      const stripe = new THREE.Mesh(stripeGeo, stripeMat);
      stripe.rotation.x = Math.PI / 2;
      stripe.position.set(0, -0.18 + i * 0.36, 0);
      group.add(stripe);
    }

    return group;
  }

  /**
   * Procedurally builds a feline cat paw mitten with soft cream fur, pads, and claws.
   */
  private buildPawMesh(isLeft: boolean): THREE.Group {
    const paw = new THREE.Group();

    // 1. Paw Mitten (White cream tip)
    const mittenGeo = new THREE.SphereGeometry(0.18, 16, 16);
    mittenGeo.scale(1.1, 0.75, 1.25);
    const mittenMat = new THREE.MeshStandardMaterial({
      color: 0xfff6ed, // Cream white mitten
      roughness: 0.75,
      metalness: 0.02,
    });
    const mitten = new THREE.Mesh(mittenGeo, mittenMat);
    mitten.position.set(0, 0.08, 0);
    paw.add(mitten);

    // 2. Central Palm Pad (Underneath)
    const palmPadGeo = new THREE.SphereGeometry(0.065, 12, 12);
    palmPadGeo.scale(1.2, 0.4, 1.1);
    const padMat = new THREE.MeshStandardMaterial({
      color: 0xfb7185, // Cute pink toe bean
      roughness: 0.5,
      metalness: 0.0,
    });
    const palmPad = new THREE.Mesh(palmPadGeo, padMat);
    palmPad.position.set(0, 0.02, 0.04);
    paw.add(palmPad);

    // 3. Four Toe Beans + Retractable Claws
    const clawList: THREE.Group[] = [];
    const toeOffsets = [-0.11, -0.04, 0.04, 0.11];

    toeOffsets.forEach((tx, idx) => {
      // Toe bean
      const toeGeo = new THREE.SphereGeometry(0.042, 10, 10);
      toeGeo.scale(0.9, 0.5, 1.2);
      const toe = new THREE.Mesh(toeGeo, padMat);
      toe.position.set(tx, 0.02, -0.12 - (idx === 1 || idx === 2 ? 0.02 : 0));
      paw.add(toe);

      // Sharp white claw (retractable)
      if (idx > 0 || !isLeft) {
        const clawGroup = new THREE.Group();
        const clawGeo = new THREE.ConeGeometry(0.015, 0.08, 8);
        clawGeo.rotateX(-Math.PI / 3); // Curved claw hook
        const clawMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.2,
          metalness: 0.1,
        });
        const claw = new THREE.Mesh(clawGeo, clawMat);
        claw.position.set(0, 0.02, -0.04);
        clawGroup.add(claw);
        clawGroup.position.set(tx, 0.04, -0.16);

        // Initially retracted inside fur
        clawGroup.scale.set(0.2, 0.2, 0.2);
        paw.add(clawGroup);
        clawList.push(clawGroup);
      }
    });

    if (!isLeft) {
      this.rightClaws = clawList;
    }

    return paw;
  }

  /**
   * Updates forearm orientation and scale connecting shoulder anchor to paw wrist
   */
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

    // Cylinder height is along Y axis (0, 1, 0)
    const dir = delta.normalize();
    armGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  }

  /**
   * Sets the 3D position on the sand that the cat paw should track towards
   */
  public setMouseTrackPoint(pointOnSand: THREE.Vector3 | null, isHoveringCell: boolean) {
    if (pointOnSand) {
      this.isTracking = true;
      this.isHoveringCell = isHoveringCell;

      // Position paw comfortably adjacent to cursor so cell and sand remain clearly visible
      const reachX = THREE.MathUtils.clamp(pointOnSand.x + 0.10, -0.22, 0.52);
      const reachZ = THREE.MathUtils.clamp(pointOnSand.z + 0.14, -0.78, 0.58);
      // Height: poised low to sand when hovering a cell, slightly higher in transit
      const reachY = isHoveringCell ? 0.05 : 0.09 + Math.max(0, 0.58 - reachZ) * 0.04;

      this.targetTrackPos.set(reachX, reachY, reachZ);
      this.lastHoverPoint.copy(pointOnSand);
    } else {
      this.isTracking = false;
      this.isHoveringCell = false;
      this.targetTrackPos.copy(this.restPosRight);
    }
  }

  /**
   * Immediately resets cat paws to idle resting state, cancelling any in-flight callbacks.
   */
  public resetToIdle() {
    this.phase = 'idle';
    this.phaseTimer = 0;
    this.callbacks = null;
    this.happyWaveTimer = 0;
    this.rightPaw.position.copy(this.restPosRight);
    this.leftPaw.position.copy(this.restPosLeft);
    this.rightPaw.rotation.set(-0.05, 0, 0);
    this.leftPaw.rotation.set(-0.05, 0, 0);
    this.setClawExtension(0);
    this.updateArms();
  }

  /**
   * Triggers a playful feline paw wave and toe-bean wiggle when petted or celebrating.
   */
  public triggerHappyWave() {
    this.happyWaveTimer = 0.85;
  }

  /**
   * Triggers the full claw scratching sequence for a target cell in 3D
   */
  public startDrawAnimation(
    cellIndex: number,
    cellWorldPos: THREE.Vector3,
    callbacks: DrawAnimCallback
  ) {
    this.currentCellIndex = cellIndex;
    this.cellWorldPos.copy(cellWorldPos);
    this.callbacks = callbacks;

    // Start Phase 1: Lifting paw off sand directly from tracked position
    this.phase = 'lifting';
    this.phaseTimer = 0;
    this.phaseDuration = 0.22;

    this.startPos.copy(this.rightPaw.position);
    this.targetPos.set(this.startPos.x, this.startPos.y + 0.35, this.startPos.z - 0.15);

    soundManager.playPawScrape(true);
  }

  public update(dt: number, totalTime: number) {
    // Idle phase: dynamically track the player's mouse cursor across the sand
    if (this.phase === 'idle') {
      const clampedDt = Math.min(Math.max(dt, 0), 0.05);
      const breath = Math.sin(totalTime * 2.5) * 0.012;
      if (this.happyWaveTimer > 0) {
        this.happyWaveTimer = Math.max(0, this.happyWaveTimer - clampedDt);
      }
      const waveOffset =
        this.happyWaveTimer > 0 ? Math.sin(this.happyWaveTimer * 22) * 0.08 : 0;
      const waveLift = this.happyWaveTimer > 0 ? Math.sin(this.happyWaveTimer * Math.PI) * 0.14 : 0;

      if (this.isTracking) {
        // High-fidelity exponential lerp
        const t = 1 - Math.exp(-15 * clampedDt);
        this.rightPaw.position.lerp(this.targetTrackPos, t);
        this.rightPaw.position.y += breath * 0.3;

        // Angle the paw hand and claws so they point towards the cursor on the sand!
        const dx = this.lastHoverPoint.x - this.rightPaw.position.x;
        const dz = this.lastHoverPoint.z - this.rightPaw.position.z;
        const targetAngleY = Math.atan2(dx, -dz) * 0.65;
        const targetAngleX = THREE.MathUtils.lerp(-0.08, -0.25, Math.min(1, Math.abs(this.rightPaw.position.z - this.restPosRight.z) / 0.8));

        this.rightPaw.rotation.y = THREE.MathUtils.lerp(this.rightPaw.rotation.y, targetAngleY, t);
        this.rightPaw.rotation.x = THREE.MathUtils.lerp(this.rightPaw.rotation.x, targetAngleX, t);
        this.rightPaw.rotation.z = THREE.MathUtils.lerp(this.rightPaw.rotation.z, (this.rightPaw.position.x - this.restPosRight.x) * 0.22, t);

        // Claws extend smoothly when hovering or reaching
        const targetClawExt = this.isHoveringCell ? 0.85 : Math.min(0.45, Math.abs(this.rightPaw.position.z - this.restPosRight.z) * 0.5);
        this.currentClawExt = THREE.MathUtils.lerp(this.currentClawExt, targetClawExt, t);
        this.setClawExtension(this.currentClawExt);

        // Sympathetic left paw bracing
        const shiftX = (this.rightPaw.position.x - this.restPosRight.x) * 0.05;
        const shiftZ = (this.rightPaw.position.z - this.restPosRight.z) * 0.04;
        this.leftPaw.position.x = this.restPosLeft.x - shiftX + waveOffset;
        this.leftPaw.position.z = this.restPosLeft.z - shiftZ;
        this.leftPaw.position.y = this.restPosLeft.y + breath + waveLift;
        this.leftPaw.rotation.z = waveOffset * 2.2;
      } else {
        // Smoothly ease back to resting pose
        const t = 1 - Math.exp(-9 * clampedDt);
        this.rightPaw.position.lerp(this.restPosRight, t);
        this.rightPaw.position.y = this.restPosRight.y + breath + waveLift * 0.5;
        this.rightPaw.rotation.x = THREE.MathUtils.lerp(this.rightPaw.rotation.x, -0.05, t);
        this.rightPaw.rotation.y = THREE.MathUtils.lerp(this.rightPaw.rotation.y, 0, t);
        this.rightPaw.rotation.z = THREE.MathUtils.lerp(this.rightPaw.rotation.z, waveOffset * 1.8, t);

        this.currentClawExt = THREE.MathUtils.lerp(this.currentClawExt, this.happyWaveTimer > 0 ? 0.45 : 0, t);
        this.setClawExtension(this.currentClawExt);

        this.leftPaw.position.lerp(this.restPosLeft, t);
        this.leftPaw.position.x += waveOffset;
        this.leftPaw.position.y = this.restPosLeft.y + breath + waveLift;
        this.leftPaw.rotation.z = waveOffset * 2.2;
      }

      this.updateArms();
      return;
    }

    this.phaseTimer += dt;
    const progress = Math.min(1, this.phaseTimer / this.phaseDuration);
    const ease = progress * progress * (3 - 2 * progress);

    switch (this.phase) {
      case 'lifting': {
        this.rightPaw.position.lerpVectors(this.startPos, this.targetPos, ease);
        this.rightPaw.rotation.x = THREE.MathUtils.lerp(-0.08, -0.25, ease);
        this.setClawExtension(ease * 0.5);

        if (progress >= 1) {
          // Transition to REACH above cell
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
        this.setClawExtension(0.5 + ease * 0.5); // Fully extend claws!

        if (progress >= 1) {
          // Transition to STROKE 1 (Slash \)
          this.phase = 'stroke1';
          this.phaseTimer = 0;
          this.phaseDuration = 0.40;
          this.startPos.copy(this.rightPaw.position);
          this.targetPos.set(this.cellWorldPos.x + 0.22, 0.02, this.cellWorldPos.z + 0.22);
          soundManager.playPawScrape(true);
        }
        break;
      }

      case 'stroke1': {
        // Claw drags into sand
        this.rightPaw.position.lerpVectors(this.startPos, this.targetPos, progress);
        this.rightPaw.rotation.z = Math.sin(progress * Math.PI) * 0.2;

        if (this.callbacks?.onStroke1Progress) {
          this.callbacks.onStroke1Progress(progress);
        }

        // Emit sand particles along claw trajectory
        if (this.callbacks?.onParticleEmit && progress > 0.1 && progress < 0.9) {
          const clawTip = this.rightPaw.position.clone().add(new THREE.Vector3(0, -0.02, -0.1));
          const dir = new THREE.Vector3(1, 0.5, 1).normalize();
          this.callbacks.onParticleEmit(clawTip, dir);
        }

        if (progress >= 1) {
          // Transition to REPOSITION for Stroke 2
          this.phase = 'reposition';
          this.phaseTimer = 0;
          this.phaseDuration = 0.20;
          this.startPos.copy(this.rightPaw.position);
          this.targetPos.set(this.cellWorldPos.x + 0.22, 0.32, this.cellWorldPos.z - 0.22);
        }
        break;
      }

      case 'reposition': {
        this.rightPaw.position.lerpVectors(this.startPos, this.targetPos, ease);
        this.rightPaw.rotation.z = THREE.MathUtils.lerp(0.2, 0, ease);

        if (progress >= 1) {
          // Transition to STROKE 2 (Slash /)
          this.phase = 'stroke2';
          this.phaseTimer = 0;
          this.phaseDuration = 0.40;
          this.startPos.copy(this.rightPaw.position);
          this.targetPos.set(this.cellWorldPos.x - 0.22, 0.02, this.cellWorldPos.z + 0.22);
          soundManager.playPawScrape(true);
        }
        break;
      }

      case 'stroke2': {
        this.rightPaw.position.lerpVectors(this.startPos, this.targetPos, progress);
        this.rightPaw.rotation.z = -Math.sin(progress * Math.PI) * 0.2;

        if (this.callbacks?.onStroke2Progress) {
          this.callbacks.onStroke2Progress(progress);
        }

        if (this.callbacks?.onParticleEmit && progress > 0.1 && progress < 0.9) {
          const clawTip = this.rightPaw.position.clone().add(new THREE.Vector3(0, -0.02, -0.1));
          const dir = new THREE.Vector3(-1, 0.5, 1).normalize();
          this.callbacks.onParticleEmit(clawTip, dir);
        }

        if (progress >= 1) {
          // Transition to RETURNING to rest position
          this.phase = 'returning';
          this.phaseTimer = 0;
          this.phaseDuration = 0.35;
          this.startPos.copy(this.rightPaw.position);
          this.targetPos.copy(this.restPosRight);
        }
        break;
      }

      case 'returning': {
        // Parabolic arc returning home
        const arcY = Math.sin(progress * Math.PI) * 0.25;
        this.rightPaw.position.lerpVectors(this.startPos, this.targetPos, ease);
        this.rightPaw.position.y += arcY;
        this.rightPaw.rotation.set(-0.05, 0, 0);

        // Retract claws
        this.setClawExtension(1 - ease);

        if (progress >= 1) {
          this.phase = 'idle';
          this.rightPaw.position.copy(this.restPosRight);
          this.setClawExtension(0);
          if (this.callbacks?.onComplete) {
            this.callbacks.onComplete();
          }
        }
        break;
      }
    }

    this.updateArms();
  }

  private setClawExtension(t: number) {
    const scale = 0.2 + t * 0.8;
    this.rightClaws.forEach((c) => {
      c.scale.set(scale, scale, scale);
    });
  }
}
