import * as THREE from 'three';
import {
  solveTwoBoneIK,
  type AnimationPreset,
  type RigControllerHandle,
  type RigJointInfo,
} from '../../shared/rigTypes';
import { createTaboonMaterials, createTaboonTorsoGeometry } from './taboonMeshBuilder';

interface LegJoints {
  hip: THREE.Group;
  upper: THREE.Group;
  lower: THREE.Group;
  paw: THREE.Group;
  upperLen: number;
  lowerLen: number;
}

/**
 * 14-joint quadruped Taboon character with digitigrade hind leg IK (`solveTaboonBackLeg`),
 * 4-beat lateral walk & bounding gallop gaits for DevTools Studio / Animation Inspector.
 */
export class TaboonCharacter implements RigControllerHandle {
  readonly id = 'taboon_quadruped';
  readonly name = 'Taboon (Quadruped)';
  readonly root = new THREE.Group();

  private readonly joints: RigJointInfo[] = [];
  private readonly torso: THREE.Group;
  private readonly neck: THREE.Group;
  private readonly head: THREE.Group;
  private readonly tailBase: THREE.Group;
  private readonly tailTip: THREE.Group;
  private readonly frontLeft: LegJoints;
  private readonly frontRight: LegJoints;
  private readonly backLeft: LegJoints;
  private readonly backRight: LegJoints;
  private readonly ikTarget = new THREE.Vector3();
  private readonly ikPole = new THREE.Vector3();

  private preset: AnimationPreset = 'idle';
  private manualOverride = false;

  constructor() {
    this.root.name = 'taboon_quadruped_root';
    const mats = createTaboonMaterials();
    this.root.userData.extraTextures = mats.extraTextures;

    this.torso = new THREE.Group();
    this.torso.position.set(0, 0.36, 0);
    const torsoMesh = new THREE.Mesh(createTaboonTorsoGeometry(), mats.torsoMat);
    torsoMesh.castShadow = true;
    this.torso.add(torsoMesh);
    this.root.add(this.torso);

    this.neck = new THREE.Group();
    this.neck.position.set(0, 0.06, 0.22);
    this.torso.add(this.neck);

    this.head = new THREE.Group();
    this.head.position.set(0, 0.06, 0.06);
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), mats.headMat);
    headMesh.scale.set(1.06, 0.96, 1.0);
    headMesh.castShadow = true;
    this.head.add(headMesh);

    // Pointed tabby ears, green eyes, pink nose
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.088, 6), mats.headMat);
      ear.position.set(side * 0.065, 0.1, -0.01);
      ear.rotation.z = -side * 0.26;
      this.head.add(ear);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), mats.eyeMat);
      eye.position.set(side * 0.044, 0.015, 0.095);
      this.head.add(eye);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), mats.pupilMat);
      pupil.position.set(side * 0.044, 0.015, 0.109);
      this.head.add(pupil);
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), mats.noseMat);
    nose.position.set(0, -0.015, 0.112);
    this.head.add(nose);
    this.neck.add(this.head);

    // 2-segment ringed tail
    this.tailBase = new THREE.Group();
    this.tailBase.position.set(0, 0.05, -0.22);
    const tailSeg1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.03, 0.18, 8).translate(0, 0.09, 0),
      mats.tailMat,
    );
    tailSeg1.castShadow = true;
    this.tailBase.add(tailSeg1);
    this.torso.add(this.tailBase);

    this.tailTip = new THREE.Group();
    this.tailTip.position.set(0, 0.18, 0);
    const tailSeg2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.022, 0.16, 8).translate(0, 0.08, 0),
      mats.tailMat,
    );
    tailSeg2.castShadow = true;
    this.tailTip.add(tailSeg2);
    this.tailBase.add(this.tailTip);

    // 4 articulated legs
    this.frontLeft = this.buildLeg(mats, -0.082, -0.03, 0.15, 0.16, 0.16);
    this.frontRight = this.buildLeg(mats, 0.082, -0.03, 0.15, 0.16, 0.16);
    this.backLeft = this.buildLeg(mats, -0.086, -0.02, -0.15, 0.17, 0.17);
    this.backRight = this.buildLeg(mats, 0.086, -0.02, -0.15, 0.17, 0.17);

    this.registerJoints();
    this.resetPose();
  }

  private buildLeg(
    mats: ReturnType<typeof createTaboonMaterials>,
    x: number,
    y: number,
    z: number,
    upperLen: number,
    lowerLen: number,
  ): LegJoints {
    const hip = new THREE.Group();
    hip.position.set(x, y, z);
    this.torso.add(hip);

    const upper = new THREE.Group();
    const uMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.036, upperLen, 8).translate(0, upperLen * 0.5, 0),
      mats.limbMat,
    );
    uMesh.castShadow = true;
    upper.add(uMesh);
    hip.add(upper);

    const lower = new THREE.Group();
    lower.position.set(0, upperLen, 0);
    const lMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.028, lowerLen, 8).translate(0, lowerLen * 0.5, 0),
      mats.limbMat,
    );
    lMesh.castShadow = true;
    lower.add(lMesh);
    upper.add(lower);

    const paw = new THREE.Group();
    paw.position.set(0, lowerLen, 0);
    const pawMesh = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), mats.mittenMat);
    pawMesh.scale.set(1, 0.65, 1.3);
    paw.add(pawMesh);
    lower.add(paw);

    return { hip, upper, lower, paw, upperLen, lowerLen };
  }

  private registerJoints(): void {
    const entries: Array<[string, string, THREE.Object3D, [number, number, number]]> = [
      ['torso', 'Torso', this.torso, [0, 0, 0]],
      ['neck', 'Neck', this.neck, [0, 0, 0]],
      ['head', 'Head', this.head, [0, 0, 0]],
      ['tail_base', 'Tail Base', this.tailBase, [-0.55, 0, 0]],
      ['tail_tip', 'Tail Tip', this.tailTip, [0.35, 0, 0]],
      ['fl_upper', 'Front Left Upper', this.frontLeft.upper, [Math.PI, 0, 0]],
      ['fl_lower', 'Front Left Lower', this.frontLeft.lower, [0, 0, 0]],
      ['fr_upper', 'Front Right Upper', this.frontRight.upper, [Math.PI, 0, 0]],
      ['fr_lower', 'Front Right Lower', this.frontRight.lower, [0, 0, 0]],
      ['bl_upper', 'Back Left Upper', this.backLeft.upper, [Math.PI, 0, 0]],
      ['bl_lower', 'Back Left Lower', this.backLeft.lower, [0, 0, 0]],
      ['br_upper', 'Back Right Upper', this.backRight.upper, [Math.PI, 0, 0]],
      ['br_lower', 'Back Right Lower', this.backRight.lower, [0, 0, 0]],
      ['fr_paw', 'Front Right Paw', this.frontRight.paw, [0, 0, 0]],
    ];
    for (const [id, label, object, defaultRotation] of entries) {
      this.joints.push({ id, label, object, defaultRotation });
    }
  }

  getJoints(): readonly RigJointInfo[] {
    return this.joints;
  }

  getActivePreset(): AnimationPreset {
    return this.preset;
  }

  setPreset(preset: AnimationPreset): void {
    this.preset = preset;
  }

  setManualOverride(enabled: boolean): void {
    this.manualOverride = enabled;
  }

  resetPose(): void {
    for (const j of this.joints) {
      j.object.rotation.set(j.defaultRotation[0], j.defaultRotation[1], j.defaultRotation[2]);
    }
  }

  exportPoseJson(): Record<string, [number, number, number]> {
    const out: Record<string, [number, number, number]> = {};
    for (const j of this.joints) {
      out[j.id] = [
        Number(j.object.rotation.x.toFixed(3)),
        Number(j.object.rotation.y.toFixed(3)),
        Number(j.object.rotation.z.toFixed(3)),
      ];
    }
    return out;
  }

  /**
   * 3-part digitigrade hind leg IK helper.
   */
  private solveTaboonBackLeg(leg: LegJoints, strideZ: number, liftY: number): void {
    this.ikTarget.set(0, -0.3 + liftY, strideZ);
    this.ikPole.set(0, 0.15, 0.45);
    solveTwoBoneIK(leg.upper, leg.lower, this.ikTarget, this.ikPole, leg.upperLen, leg.lowerLen);
  }

  private solveFrontLeg(leg: LegJoints, strideZ: number, liftY: number): void {
    this.ikTarget.set(0, -0.29 + liftY, strideZ);
    this.ikPole.set(0, 0.1, -0.45);
    solveTwoBoneIK(leg.upper, leg.lower, this.ikTarget, this.ikPole, leg.upperLen, leg.lowerLen);
  }

  update(_dt: number, elapsedTime: number): void {
    if (this.manualOverride) return;

    const t = elapsedTime;
    this.tailBase.rotation.set(-0.55, Math.sin(t * 2.4) * 0.25, 0);
    this.tailTip.rotation.set(0.35, Math.sin(t * 2.4 - 0.7) * 0.35, 0);

    if (this.preset === 'walk') {
      // 4-beat lateral walk gait
      const speed = 5.4;
      const phases = [0, Math.PI, Math.PI * 0.5, Math.PI * 1.5];
      this.solveFrontLeg(
        this.frontLeft,
        Math.sin(t * speed + phases[0]) * 0.1,
        Math.max(0, Math.cos(t * speed + phases[0])) * 0.05,
      );
      this.solveFrontLeg(
        this.frontRight,
        Math.sin(t * speed + phases[1]) * 0.1,
        Math.max(0, Math.cos(t * speed + phases[1])) * 0.05,
      );
      this.solveTaboonBackLeg(
        this.backLeft,
        Math.sin(t * speed + phases[2]) * 0.1,
        Math.max(0, Math.cos(t * speed + phases[2])) * 0.05,
      );
      this.solveTaboonBackLeg(
        this.backRight,
        Math.sin(t * speed + phases[3]) * 0.1,
        Math.max(0, Math.cos(t * speed + phases[3])) * 0.05,
      );
      this.torso.position.y = 0.36 + Math.abs(Math.sin(t * speed)) * 0.015;
    } else if (this.preset === 'run') {
      // Bounding gallop gait
      const speed = 9.5;
      const frontPhase = t * speed;
      const backPhase = t * speed + Math.PI;
      this.solveFrontLeg(
        this.frontLeft,
        Math.sin(frontPhase) * 0.16,
        Math.max(0, Math.cos(frontPhase)) * 0.09,
      );
      this.solveFrontLeg(
        this.frontRight,
        Math.sin(frontPhase + 0.25) * 0.16,
        Math.max(0, Math.cos(frontPhase + 0.25)) * 0.09,
      );
      this.solveTaboonBackLeg(
        this.backLeft,
        Math.sin(backPhase) * 0.16,
        Math.max(0, Math.cos(backPhase)) * 0.09,
      );
      this.solveTaboonBackLeg(
        this.backRight,
        Math.sin(backPhase + 0.25) * 0.16,
        Math.max(0, Math.cos(backPhase + 0.25)) * 0.09,
      );
      this.torso.rotation.x = Math.sin(frontPhase) * 0.14;
      this.torso.position.y = 0.38 + Math.max(0, Math.sin(frontPhase)) * 0.05;
    } else if (this.preset === 'wave' || this.preset === 'scratch') {
      this.torso.rotation.x = 0;
      this.solveFrontLeg(this.frontLeft, 0, 0);
      this.solveFrontLeg(this.frontRight, 0.18, 0.22 + Math.sin(t * 9) * 0.04);
      this.solveTaboonBackLeg(this.backLeft, 0, 0);
      this.solveTaboonBackLeg(this.backRight, 0, 0);
    } else {
      // Cozy breathing idle
      this.torso.rotation.x = 0;
      this.torso.position.y = 0.36 + Math.sin(t * 2.2) * 0.008;
      this.head.rotation.y = Math.sin(t * 0.9) * 0.14;
      this.solveFrontLeg(this.frontLeft, 0, 0);
      this.solveFrontLeg(this.frontRight, 0, 0);
      this.solveTaboonBackLeg(this.backLeft, 0, 0);
      this.solveTaboonBackLeg(this.backRight, 0, 0);
    }
  }
}
