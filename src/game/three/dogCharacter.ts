import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { clampDeltaTime } from '../interactionGuards';

export interface DogAnimCallback {
  onProgress?: (p: number) => void;
  onComplete?: () => void;
  onParticleEmit?: (pos: THREE.Vector3, dir: THREE.Vector3) => void;
}

const UP_AXIS = new THREE.Vector3(0, 1, 0);

export class DogCharacter {
  public group: THREE.Group;
  public headGroup: THREE.Group;
  public tailMesh: THREE.Mesh;
  public leftEar: THREE.Mesh;
  public rightEar: THREE.Mesh;
  public rightPaw: THREE.Group;
  public leftPaw: THREE.Group;
  public leftLeg: THREE.Mesh;
  public rightLeg: THREE.Mesh;
  public tongue: THREE.Mesh;

  // Animation states
  public isActing: boolean = false;
  private actionTimer: number = 0;
  private actionDuration: number = 0;
  private actionPhase: 'idle' | 'lifting' | 'scratching' | 'returning' = 'idle';

  // Positions
  public restPawRight = new THREE.Vector3(0.21, 0.04, 0.32);
  public restPawLeft = new THREE.Vector3(-0.21, 0.04, 0.32);
  private leftShoulder = new THREE.Vector3(-0.19, 0.4, 0.1);
  private rightShoulder = new THREE.Vector3(0.19, 0.4, 0.1);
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

    const furMat = new THREE.MeshStandardMaterial({
      color: 0xc27a38,
      roughness: 0.82,
      metalness: 0.05,
    });
    const creamFurMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      roughness: 0.85,
    });
    const blackMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.3,
      metalness: 0.1,
    });

    // 1. Torso, Chest & Sitting Haunches
    const bodyGeo = new THREE.SphereGeometry(0.34, 16, 16);
    bodyGeo.scale(0.88, 1.05, 0.96);
    const body = new THREE.Mesh(bodyGeo, furMat);
    body.position.set(0, 0.36, 0);
    this.group.add(body);

    const chestGeo = new THREE.SphereGeometry(0.21, 12, 12);
    chestGeo.scale(0.75, 0.95, 0.45);
    const chest = new THREE.Mesh(chestGeo, creamFurMat);
    chest.position.set(0, 0.36, 0.24);
    this.group.add(chest);

    this.buildSittingHaunches(furMat, blackMat);

    // 2. Snug Cyan Collar, Kerchief Bandana & Gold Tag
    const bandanaMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.65 });
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.026, 10, 24), bandanaMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.56, 0.07);
    this.group.add(collar);

    const kerchief = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.16, 3), bandanaMat);
    kerchief.position.set(0, 0.48, 0.24);
    kerchief.rotation.set(Math.PI + 0.25, Math.PI, 0);
    this.group.add(kerchief);

    const tagMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.4 });
    const collarTag = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 10), tagMat);
    collarTag.position.set(0, 0.53, 0.26);
    this.group.add(collarTag);

    // 3. Head Group with Top-Pivoted Floppy Ears & Expressive Snout
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.74, 0.12);
    this.group.add(this.headGroup);

    const { leftEar, rightEar, tongue } = this.buildHeadMeshes(furMat, creamFurMat, blackMat);
    this.leftEar = leftEar;
    this.rightEar = rightEar;
    this.tongue = tongue;

    // 4. Wagging Tail
    const tailGeo = new THREE.CylinderGeometry(0.04, 0.07, 0.42, 8);
    this.tailMesh = new THREE.Mesh(tailGeo, furMat);
    this.tailMesh.position.set(0, 0.24, -0.34);
    this.tailMesh.rotation.x = -Math.PI / 3;
    this.group.add(this.tailMesh);

    // 5. Shoulders, Dynamic Front Legs & Paws
    const shoulderGeo = new THREE.SphereGeometry(0.088, 12, 12);
    [this.leftShoulder, this.rightShoulder].forEach((pos) => {
      const shoulder = new THREE.Mesh(shoulderGeo, furMat);
      shoulder.position.copy(pos);
      this.group.add(shoulder);
    });

    const legGeo = new THREE.CylinderGeometry(0.062, 0.078, 1, 12);
    this.leftLeg = new THREE.Mesh(legGeo, furMat);
    this.group.add(this.leftLeg);
    this.rightLeg = new THREE.Mesh(legGeo, furMat);
    this.group.add(this.rightLeg);

    this.leftPaw = this.buildDogPaw(furMat, blackMat);
    this.leftPaw.position.copy(this.restPawLeft);
    this.group.add(this.leftPaw);

    this.rightPaw = this.buildDogPaw(furMat, blackMat);
    this.rightPaw.position.copy(this.restPawRight);
    this.group.add(this.rightPaw);

    this.updateLegs();

    // Soft sand shadow beneath Buster
    const sandHollow = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 16),
      new THREE.MeshStandardMaterial({
        color: 0xc89e58,
        roughness: 0.95,
        transparent: true,
        opacity: 0.45,
      })
    );
    sandHollow.rotation.x = -Math.PI / 2;
    sandHollow.position.set(0, 0.005, 0.06);
    this.group.add(sandHollow);
  }

  private buildSittingHaunches(furMat: THREE.Material, padMat: THREE.Material) {
    const haunchGeo = new THREE.SphereGeometry(0.15, 12, 12);
    haunchGeo.scale(0.75, 1.05, 1.1);
    const hindPawGeo = new THREE.SphereGeometry(0.09, 10, 10);
    hindPawGeo.scale(1.0, 0.58, 1.25);

    [-1, 1].forEach((side) => {
      const haunch = new THREE.Mesh(haunchGeo, furMat);
      haunch.position.set(side * 0.23, 0.18, -0.04);
      this.group.add(haunch);

      const hindPaw = new THREE.Mesh(hindPawGeo, furMat);
      hindPaw.position.set(side * 0.25, 0.04, 0.12);
      this.group.add(hindPaw);

      const padTip = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), padMat);
      padTip.position.set(side * 0.25, 0.02, 0.22);
      this.group.add(padTip);
    });
  }

  private buildHeadMeshes(
    furMat: THREE.Material,
    creamFurMat: THREE.Material,
    blackMat: THREE.Material
  ): { leftEar: THREE.Mesh; rightEar: THREE.Mesh; tongue: THREE.Mesh } {
    this.headGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 16), furMat));

    // Snout bridge + cream muzzle
    const bridgeGeo = new THREE.SphereGeometry(0.085, 10, 10);
    bridgeGeo.scale(1.1, 0.75, 1.15);
    const bridge = new THREE.Mesh(bridgeGeo, furMat);
    bridge.position.set(0, -0.02, 0.19);
    this.headGroup.add(bridge);

    const muzzleGeo = new THREE.SphereGeometry(0.125, 14, 12);
    muzzleGeo.scale(1.18, 0.78, 1.15);
    const muzzle = new THREE.Mesh(muzzleGeo, creamFurMat);
    muzzle.position.set(0, -0.055, 0.21);
    this.headGroup.add(muzzle);

    // Nose & nose specular highlight
    const noseGeo = new THREE.SphereGeometry(0.046, 10, 10);
    noseGeo.scale(1.25, 0.82, 1.0);
    const nose = new THREE.Mesh(noseGeo, blackMat);
    nose.position.set(0, -0.01, 0.34);
    this.headGroup.add(nose);

    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const noseGlint = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), whiteMat);
    noseGlint.position.set(0.015, 0.005, 0.38);
    this.headGroup.add(noseGlint);

    // Eyes & Eyebrow Puffs
    const browGeo = new THREE.SphereGeometry(0.042, 8, 8);
    browGeo.scale(1.25, 0.55, 0.7);
    [-0.09, 0.09].forEach((ex) => {
      const brow = new THREE.Mesh(browGeo, creamFurMat);
      brow.position.set(ex, 0.145, 0.215);
      this.headGroup.add(brow);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), blackMat);
      eye.position.set(ex, 0.075, 0.22);
      this.headGroup.add(eye);

      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), whiteMat);
      hl.position.set(ex + 0.012, 0.09, 0.25);
      this.headGroup.add(hl);
    });

    // Top-pivoted floppy Golden Retriever ears
    const earGeo = new THREE.SphereGeometry(0.095, 14, 12);
    earGeo.scale(0.46, 1.45, 0.82);
    earGeo.translate(0, -0.11, 0);
    const earMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.85 });

    const leftEar = new THREE.Mesh(earGeo, earMat);
    leftEar.position.set(-0.22, 0.11, 0);
    leftEar.rotation.set(0.1, 0, -0.24);
    this.headGroup.add(leftEar);

    const rightEar = new THREE.Mesh(earGeo, earMat);
    rightEar.position.set(0.22, 0.11, 0);
    rightEar.rotation.set(0.1, 0, 0.24);
    this.headGroup.add(rightEar);

    // Rounded pink tongue
    const tongueGeo = new THREE.SphereGeometry(0.042, 10, 10);
    tongueGeo.scale(0.85, 1.35, 0.35);
    const tongueMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4 });
    const tongue = new THREE.Mesh(tongueGeo, tongueMat);
    tongue.position.set(0, -0.12, 0.27);
    tongue.rotation.x = Math.PI / 5;
    this.headGroup.add(tongue);

    return { leftEar, rightEar, tongue };
  }

  private buildDogPaw(furMat: THREE.Material, padMat: THREE.Material): THREE.Group {
    const paw = new THREE.Group();

    const mittenGeo = new THREE.SphereGeometry(0.115, 12, 12);
    mittenGeo.scale(1.05, 0.65, 1.25);
    const mitten = new THREE.Mesh(mittenGeo, furMat);
    mitten.position.set(0, 0.04, 0.06);
    paw.add(mitten);

    [-0.065, -0.022, 0.022, 0.065].forEach((cx) => {
      const clawGeo = new THREE.ConeGeometry(0.016, 0.055, 6);
      clawGeo.rotateX(-Math.PI / 3);
      const claw = new THREE.Mesh(clawGeo, padMat);
      claw.position.set(cx, 0.015, 0.17);
      paw.add(claw);
    });

    return paw;
  }

  private updateLegs() {
    this.updateSingleLeg(this.leftLeg, this.leftShoulder, this.leftPaw.position);
    this.updateSingleLeg(this.rightLeg, this.rightShoulder, this.rightPaw.position);
  }

  private updateSingleLeg(legMesh: THREE.Mesh, shoulder: THREE.Vector3, pawPos: THREE.Vector3) {
    const wrist = pawPos.clone().add(new THREE.Vector3(0, 0.05, 0.04));
    const delta = shoulder.clone().sub(wrist);
    const dist = delta.length();
    if (dist < 0.05) return;

    legMesh.position.copy(wrist).addScaledVector(delta, 0.5);
    legMesh.scale.set(1, dist, 1);
    legMesh.quaternion.setFromUnitVectors(UP_AXIS, delta.normalize());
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
    this.updateLegs();
  }

  public triggerPetReaction() {
    this.petReactionTimer = 0.9;
  }

  public setCursorLookTarget(worldPoint: THREE.Vector3 | null) {
    this.cursorLookTarget = worldPoint ? worldPoint.clone() : null;
  }

  public setBoardThreat(hasThreat: boolean) {
    this.hasBoardThreat = hasThreat;
  }

  public startDogMoveAnimation(cellWorldPos: THREE.Vector3, callbacks: DogAnimCallback) {
    this.callbacks = callbacks;
    this.targetCellPos.copy(cellWorldPos);

    this.isActing = true;
    this.actionPhase = 'lifting';
    this.actionTimer = 0;
    this.actionDuration = 0.35;

    const localTarget = cellWorldPos.clone().sub(this.group.position);
    this.startPawPos.copy(this.rightPaw.position);
    this.targetPawPos.set(localTarget.x, 0.42, localTarget.z - 0.16);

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

    this.tailMesh.rotation.z = Math.sin(totalTime * wagSpeed) * wagAmp;
    this.leftEar.rotation.z = -0.24 - earPerk - Math.sin(totalTime * 3) * 0.05;
    this.rightEar.rotation.z = 0.24 + earPerk + Math.sin(totalTime * 3) * 0.05;

    const targetHeadZ = this.hasBoardThreat ? 0.16 : 0.12;
    this.headGroup.position.z = THREE.MathUtils.lerp(
      this.headGroup.position.z,
      targetHeadZ,
      clampedDt * 6
    );

    this.group.position.y =
      this.petReactionTimer > 0 ? Math.abs(Math.sin(this.petReactionTimer * Math.PI * 2)) * 0.12 : 0;

    if (!this.isActing) {
      if (this.cursorLookTarget) {
        const targetYaw = THREE.MathUtils.clamp(-this.cursorLookTarget.x * 0.28, -0.32, 0.32);
        const targetTilt = THREE.MathUtils.clamp(this.cursorLookTarget.x * 0.14, -0.18, 0.18);
        this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, targetYaw, clampedDt * 8);
        this.headGroup.rotation.z = THREE.MathUtils.lerp(this.headGroup.rotation.z, targetTilt, clampedDt * 8);
      } else {
        this.headGroup.rotation.z = Math.sin(totalTime * 1.5) * 0.08;
        this.headGroup.rotation.y = Math.sin(totalTime * 0.8) * 0.12;
      }
      this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, 0, clampedDt * 8);
      this.tongue.scale.y = 1 + Math.sin(totalTime * 4) * 0.15;
      this.updateLegs();
      return;
    }

    this.actionTimer += clampedDt;
    const progress = Math.min(1, this.actionTimer / this.actionDuration);
    const ease = progress * progress * (3 - 2 * progress);
    const localCell = this.targetCellPos.clone().sub(this.group.position);

    switch (this.actionPhase) {
      case 'lifting': {
        this.rightPaw.position.lerpVectors(this.startPawPos, this.targetPawPos, ease);
        const targetYaw = THREE.MathUtils.clamp(
          Math.atan2(localCell.x, Math.max(0.25, localCell.z)) * 0.35,
          -0.45,
          0.45
        );
        this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, targetYaw, clampedDt * 8);
        this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, 0.18, clampedDt * 8);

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
        this.rightPaw.position.lerpVectors(this.startPawPos, this.targetPawPos, ease);
        const targetYaw = THREE.MathUtils.clamp(
          Math.atan2(localCell.x, Math.max(0.25, localCell.z)) * 0.35,
          -0.45,
          0.45
        );
        this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, targetYaw, clampedDt * 8);
        this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, 0.18, clampedDt * 8);

        this.callbacks?.onProgress?.(progress);
        if (this.callbacks?.onParticleEmit && progress > 0.2 && progress < 0.85) {
          const worldPaw = this.rightPaw.position.clone().add(this.group.position);
          this.callbacks.onParticleEmit(worldPaw, new THREE.Vector3(0, 0.6, -1).normalize());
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
        this.headGroup.rotation.x = THREE.MathUtils.lerp(this.headGroup.rotation.x, 0, clampedDt * 8);
        this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, 0, clampedDt * 8);
        this.headGroup.rotation.z = THREE.MathUtils.lerp(this.headGroup.rotation.z, 0, clampedDt * 8);

        if (progress >= 1) {
          this.isActing = false;
          this.actionPhase = 'idle';
          this.rightPaw.position.copy(this.restPawRight);
          this.callbacks?.onComplete?.();
        }
        break;
      }
    }

    this.updateLegs();
  }
}
