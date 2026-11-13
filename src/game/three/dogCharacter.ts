import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { clampDeltaTime } from '../interactionGuards';

export interface DogAnimCallback {
  onProgress?: (p: number) => void;
  onComplete?: () => void;
  onParticleEmit?: (pos: THREE.Vector3, dir: THREE.Vector3) => void;
}

export class DogCharacter {
  public group: THREE.Group;
  public headGroup: THREE.Group;
  public tailMesh: THREE.Mesh;
  public leftEar: THREE.Mesh;
  public rightEar: THREE.Mesh;
  public rightPaw: THREE.Group;
  public leftPaw: THREE.Group;
  public tongue: THREE.Mesh;

  // Animation states
  public isActing: boolean = false;
  private actionTimer: number = 0;
  private actionDuration: number = 0;
  private actionPhase: 'idle' | 'lifting' | 'scratching' | 'returning' = 'idle';

  // Positions
  public restPawRight = new THREE.Vector3(0.24, 0.04, 0.28);
  public restPawLeft = new THREE.Vector3(-0.24, 0.04, 0.28);
  private startPawPos = new THREE.Vector3();
  private targetPawPos = new THREE.Vector3();
  private targetCellPos = new THREE.Vector3();
  private callbacks: DogAnimCallback | null = null;
  private petReactionTimer: number = 0;
  private hasBoardThreat: boolean = false;
  private cursorLookTarget: THREE.Vector3 | null = null;

  constructor() {
    this.group = new THREE.Group();
    this.group.position.set(0, 0, -1.68);

    // Build the dog body and parts
    const furMat = new THREE.MeshStandardMaterial({
      color: 0xc27a38, // Golden brown retriever fur
      roughness: 0.82,
      metalness: 0.05,
    });

    const creamFurMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a, // Soft cream muzzle / chest
      roughness: 0.85,
    });

    const blackMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.3,
      metalness: 0.1,
    });

    // 1. Torso / Body (sitting pose)
    const bodyGeo = new THREE.SphereGeometry(0.38, 16, 16);
    bodyGeo.scale(0.85, 1.1, 0.95);
    const body = new THREE.Mesh(bodyGeo, furMat);
    body.position.set(0, 0.42, 0);
    this.group.add(body);

    // Cream chest patch
    const chestGeo = new THREE.SphereGeometry(0.24, 12, 12);
    chestGeo.scale(0.7, 1.0, 0.4);
    const chest = new THREE.Mesh(chestGeo, creamFurMat);
    chest.position.set(0, 0.4, 0.26);
    this.group.add(chest);

    // 2. Beach Bandana (Cyan) + Gold Tag
    const bandanaGeo = new THREE.ConeGeometry(0.32, 0.22, 4);
    bandanaGeo.rotateY(Math.PI / 4);
    const bandanaMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4, // Bright beach cyan
      roughness: 0.7,
    });
    const bandana = new THREE.Mesh(bandanaGeo, bandanaMat);
    bandana.position.set(0, 0.56, 0.22);
    bandana.rotation.x = Math.PI / 6;
    this.group.add(bandana);

    const tagMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.4 });
    const collarTag = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), tagMat);
    collarTag.position.set(0, 0.52, 0.34);
    this.group.add(collarTag);

    // 3. Head Group (supports tilting/nodding)
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.76, 0.15);
    this.group.add(this.headGroup);

    // Head sphere
    const headGeo = new THREE.SphereGeometry(0.26, 16, 16);
    const head = new THREE.Mesh(headGeo, furMat);
    this.headGroup.add(head);

    // Sculpted Rounded Muzzle / Snout
    const muzzleGeo = new THREE.SphereGeometry(0.135, 14, 12);
    muzzleGeo.scale(1.18, 0.82, 1.2);
    const muzzle = new THREE.Mesh(muzzleGeo, creamFurMat);
    muzzle.position.set(0, -0.045, 0.21);
    this.headGroup.add(muzzle);

    // Black Nose
    const noseGeo = new THREE.SphereGeometry(0.045, 10, 10);
    noseGeo.scale(1.2, 0.8, 1.0);
    const nose = new THREE.Mesh(noseGeo, blackMat);
    nose.position.set(0, 0.015, 0.34);
    this.headGroup.add(nose);

    // Eyes
    [-0.09, 0.09].forEach((ex) => {
      const eyeGeo = new THREE.SphereGeometry(0.038, 10, 10);
      const eye = new THREE.Mesh(eyeGeo, blackMat);
      eye.position.set(ex, 0.08, 0.22);
      this.headGroup.add(eye);

      // Eye highlight
      const hlGeo = new THREE.SphereGeometry(0.012, 6, 6);
      const hlMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const hl = new THREE.Mesh(hlGeo, hlMat);
      hl.position.set(ex + 0.012, 0.095, 0.25);
      this.headGroup.add(hl);
    });

    // Soft Rounded Floppy Ears
    const earGeo = new THREE.SphereGeometry(0.11, 12, 10);
    earGeo.scale(0.52, 1.45, 0.88);
    const earMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.85 });

    this.leftEar = new THREE.Mesh(earGeo, earMat);
    this.leftEar.position.set(-0.24, -0.04, 0.02);
    this.leftEar.rotation.z = -0.14;
    this.headGroup.add(this.leftEar);

    this.rightEar = new THREE.Mesh(earGeo, earMat);
    this.rightEar.position.set(0.24, -0.04, 0.02);
    this.rightEar.rotation.z = 0.14;
    this.headGroup.add(this.rightEar);

    // Panting Pink Tongue
    const tongueGeo = new THREE.BoxGeometry(0.07, 0.12, 0.02);
    const tongueMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 });
    this.tongue = new THREE.Mesh(tongueGeo, tongueMat);
    this.tongue.position.set(0, -0.13, 0.3);
    this.tongue.rotation.x = Math.PI / 4;
    this.headGroup.add(this.tongue);

    // 4. Wagging Tail
    const tailGeo = new THREE.CylinderGeometry(0.04, 0.07, 0.45, 8);
    this.tailMesh = new THREE.Mesh(tailGeo, furMat);
    this.tailMesh.position.set(0, 0.25, -0.38);
    this.tailMesh.rotation.x = -Math.PI / 3;
    this.group.add(this.tailMesh);

    // 5. Front Paws
    this.leftPaw = this.buildDogPaw(furMat, blackMat);
    this.leftPaw.position.copy(this.restPawLeft);
    this.group.add(this.leftPaw);

    this.rightPaw = this.buildDogPaw(furMat, blackMat);
    this.rightPaw.position.copy(this.restPawRight);
    this.group.add(this.rightPaw);

    // Natural sand shadow / depression beneath Buster (blends with beach sand)
    const sandHollowGeo = new THREE.CircleGeometry(0.42, 16);
    const sandHollowMat = new THREE.MeshStandardMaterial({
      color: 0xc89e58,
      roughness: 0.95,
      transparent: true,
      opacity: 0.45,
    });
    const sandHollow = new THREE.Mesh(sandHollowGeo, sandHollowMat);
    sandHollow.rotation.x = -Math.PI / 2;
    sandHollow.position.set(0, 0.005, 0.08);
    this.group.add(sandHollow);
  }

  private buildDogPaw(furMat: THREE.Material, padMat: THREE.Material): THREE.Group {
    const paw = new THREE.Group();

    // Compact front legs keeping chest, bandana, and cheeks clearly visible
    const legGeo = new THREE.CylinderGeometry(0.068, 0.09, 0.34, 12);
    const leg = new THREE.Mesh(legGeo, furMat);
    leg.position.set(0, 0.16, 0.12);
    leg.rotation.x = -Math.PI / 10;
    paw.add(leg);

    // Main Paw Mitten
    const mittenGeo = new THREE.SphereGeometry(0.14, 12, 12);
    mittenGeo.scale(1.1, 0.65, 1.3);
    const mitten = new THREE.Mesh(mittenGeo, furMat);
    mitten.position.set(0, 0.05, 0.2);
    paw.add(mitten);

    // Dog claw nails
    [-0.08, -0.03, 0.03, 0.08].forEach((cx) => {
      const clawGeo = new THREE.ConeGeometry(0.018, 0.06, 6);
      clawGeo.rotateX(-Math.PI / 3);
      const claw = new THREE.Mesh(clawGeo, padMat);
      claw.position.set(cx, 0.02, 0.32);
      paw.add(claw);
    });

    return paw;
  }

  /**
   * Immediately resets Buster to his idle pose, cancelling any active animation callbacks.
   */
  public resetToIdle() {
    this.isActing = false;
    this.actionPhase = 'idle';
    this.actionTimer = 0;
    this.callbacks = null;
    this.petReactionTimer = 0;
    this.rightPaw.position.copy(this.restPawRight);
    this.leftPaw.position.copy(this.restPawLeft);
    this.headGroup.rotation.set(0, 0, 0);
    this.group.position.set(0, 0, -1.68);
  }

  /**
   * Triggers a joyful hop, rapid tail wag, and ear perk when Buster is petted or wins.
   */
  public triggerPetReaction() {
    this.petReactionTimer = 0.9;
  }

  /**
   * Updates the 3D sand point Buster curiously glances towards during player hover.
   */
  public setCursorLookTarget(worldPoint: THREE.Vector3 | null) {
    this.cursorLookTarget = worldPoint ? worldPoint.clone() : null;
  }

  /**
   * Perks Buster's ears and speeds up tail wagging when the board has a 2-in-a-row threat.
   */
  public setBoardThreat(hasThreat: boolean) {
    this.hasBoardThreat = hasThreat;
  }

  /**
   * Triggers the Dog's move carving animation in 3D
   */
  public startDogMoveAnimation(
    cellWorldPos: THREE.Vector3,
    callbacks: DogAnimCallback
  ) {
    this.callbacks = callbacks;
    this.targetCellPos.copy(cellWorldPos);

    this.isActing = true;
    this.actionPhase = 'lifting';
    this.actionTimer = 0;
    this.actionDuration = 0.35;

    // Convert cell world pos to local dog space
    const localTarget = cellWorldPos.clone().sub(this.group.position);
    this.startPawPos.copy(this.rightPaw.position);
    this.targetPawPos.set(localTarget.x, 0.45, localTarget.z - 0.2);

    soundManager.playDogBark();
  }

  public update(dt: number, totalTime: number) {
    const clampedDt = clampDeltaTime(dt, 0.05);
    if (this.petReactionTimer > 0) {
      this.petReactionTimer = Math.max(0, this.petReactionTimer - clampedDt);
    }

    const wagSpeed = this.petReactionTimer > 0 ? 18 : this.hasBoardThreat ? 13.5 : 7.5;
    const wagAmp = this.petReactionTimer > 0 ? 0.72 : this.hasBoardThreat ? 0.58 : 0.45;
    const earPerk = this.petReactionTimer > 0 ? 0.18 : this.hasBoardThreat ? 0.1 : 0;

    // 1. Idle tail wagging & soft ear bounce
    this.tailMesh.rotation.z = Math.sin(totalTime * wagSpeed) * wagAmp;
    this.leftEar.rotation.z = -0.14 - earPerk - Math.sin(totalTime * 3) * 0.05;
    this.rightEar.rotation.z = 0.14 + earPerk + Math.sin(totalTime * 3) * 0.05;

    const targetHeadZ = this.hasBoardThreat ? 0.19 : 0.15;
    this.headGroup.position.z = THREE.MathUtils.lerp(
      this.headGroup.position.z,
      targetHeadZ,
      clampedDt * 6
    );

    // Joyful hop when petted
    this.group.position.y =
      this.petReactionTimer > 0 ? Math.abs(Math.sin(this.petReactionTimer * Math.PI * 2)) * 0.12 : 0;

    if (!this.isActing) {
      if (this.cursorLookTarget) {
        const targetYaw = THREE.MathUtils.clamp(-this.cursorLookTarget.x * 0.28, -0.32, 0.32);
        const targetTilt = THREE.MathUtils.clamp(this.cursorLookTarget.x * 0.14, -0.18, 0.18);
        this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, targetYaw, clampedDt * 8);
        this.headGroup.rotation.z = THREE.MathUtils.lerp(this.headGroup.rotation.z, targetTilt, clampedDt * 8);
      } else {
        // Gentle breathing & head tilt
        this.headGroup.rotation.z = Math.sin(totalTime * 1.5) * 0.08;
        this.headGroup.rotation.y = Math.sin(totalTime * 0.8) * 0.12;
      }
      this.tongue.scale.y = 1 + Math.sin(totalTime * 4) * 0.15;
      return;
    }

    // 2. Active Dog Scratch Animation
    this.actionTimer += clampedDt;
    const progress = Math.min(1, this.actionTimer / this.actionDuration);
    const ease = progress * progress * (3 - 2 * progress);

    const localCell = this.targetCellPos.clone().sub(this.group.position);

    switch (this.actionPhase) {
      case 'lifting': {
        this.rightPaw.position.lerpVectors(this.startPawPos, this.targetPawPos, ease);
        this.headGroup.lookAt(localCell);

        if (progress >= 1) {
          this.actionPhase = 'scratching';
          this.actionTimer = 0;
          this.actionDuration = 0.48;
          this.startPawPos.copy(this.rightPaw.position);
          this.targetPawPos.set(localCell.x, 0.04, localCell.z);
          soundManager.playPawScrape(false);
        }
        break;
      }

      case 'scratching': {
        // Paw stamps down and gouges into sand
        this.rightPaw.position.lerpVectors(this.startPawPos, this.targetPawPos, ease);

        if (this.callbacks?.onProgress) {
          this.callbacks.onProgress(progress);
        }

        if (this.callbacks?.onParticleEmit && progress > 0.2 && progress < 0.85) {
          const worldPaw = this.rightPaw.position.clone().add(this.group.position);
          const dir = new THREE.Vector3(0, 0.6, -1).normalize();
          this.callbacks.onParticleEmit(worldPaw, dir);
        }

        if (progress >= 1) {
          this.actionPhase = 'returning';
          this.actionTimer = 0;
          this.actionDuration = 0.38;
          this.startPawPos.copy(this.rightPaw.position);
          this.targetPawPos.copy(this.restPawRight);
        }
        break;
      }

      case 'returning': {
        this.rightPaw.position.lerpVectors(this.startPawPos, this.targetPawPos, ease);
        this.headGroup.rotation.set(0, 0, 0);

        if (progress >= 1) {
          this.isActing = false;
          this.actionPhase = 'idle';
          this.rightPaw.position.copy(this.restPawRight);
          if (this.callbacks?.onComplete) {
            this.callbacks.onComplete();
          }
        }
        break;
      }
    }
  }
}
