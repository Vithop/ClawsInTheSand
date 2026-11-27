import * as THREE from 'three';
import { buildTaboonFpBody } from '../../threeJSAssets/characters/taboon/taboonFpBodyBuilder';
import {
  buildTaboonFrontLimbSegment,
  buildTaboonPawMesh,
} from '../../threeJSAssets/characters/taboon/taboonLimbBuilder';
import {
  createTaboonMaterials,
  type TaboonMaterials,
} from '../../threeJSAssets/characters/taboon/taboonMeshBuilder';
import { disposeObject3DResources } from '../../threeJSAssets/shared/resourceDisposer';

export interface FpViewmodelUpdateParams {
  dt: number;
  totalTime: number;
  isMoving: boolean;
  walkCycle: number;
  playerX: number;
  feetY: number;
  playerZ: number;
  yaw: number;
  pitch: number;
  crouchBlend: number;
  pounceCharge: number;
  grounded: boolean;
  isPouncing: boolean;
  verticalVelocity: number;
  landingDip: number;
}

const LOOK_DOWN_BODY_PITCH_THRESHOLD = -0.22;

/**
 * Owns Taboon's first-person viewmodel front paws (camera-attached) and world-yaw-aligned
 * look-down body awareness group (chest ruff, flanks, tucked hind paws, swaying tail).
 */
export class FpViewmodelRig {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly taboonMats: TaboonMaterials;
  private readonly fpPawsGroup = new THREE.Group();
  private readonly leftFpArm: THREE.Group;
  private readonly rightFpArm: THREE.Group;
  private readonly leftFpPaw: THREE.Group;
  private readonly rightFpPaw: THREE.Group;
  private readonly rightFpClaws: THREE.Group[] = [];
  private readonly bodyGroup: THREE.Group;
  private readonly tailPivot: THREE.Group;

  private visible = false;
  private scratchTimer = 0;
  private readonly scratchDuration = 0.32;

  constructor(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    this.scene = scene;
    this.camera = camera;
    this.fpPawsGroup.name = 'FpViewmodelPawsGroup';
    this.fpPawsGroup.visible = false;
    this.camera.add(this.fpPawsGroup);

    this.taboonMats = createTaboonMaterials();
    const leftBuilt = buildTaboonPawMesh('FpLeft', this.taboonMats, false);
    this.leftFpPaw = leftBuilt.paw;
    this.leftFpPaw.scale.setScalar(0.95);
    this.leftFpPaw.position.set(-0.14, -0.16, -0.28);
    this.leftFpPaw.rotation.set(-0.18, Math.PI - 0.08, 0.08);
    this.leftFpArm = buildTaboonFrontLimbSegment('FpLeftArm', 0.24, 0.036, 0.032, this.taboonMats);
    this.leftFpArm.position.set(-0.16, -0.24, -0.16);
    this.leftFpArm.rotation.set(-1.25, 0, -0.1);
    this.fpPawsGroup.add(this.leftFpArm, this.leftFpPaw);

    const rightBuilt = buildTaboonPawMesh('FpRight', this.taboonMats, true);
    this.rightFpPaw = rightBuilt.paw;
    this.rightFpClaws = rightBuilt.claws;
    this.rightFpPaw.scale.setScalar(0.95);
    this.rightFpPaw.position.set(0.14, -0.16, -0.28);
    this.rightFpPaw.rotation.set(-0.18, Math.PI + 0.08, -0.08);
    this.rightFpArm = buildTaboonFrontLimbSegment(
      'FpRightArm',
      0.24,
      0.036,
      0.032,
      this.taboonMats
    );
    this.rightFpArm.position.set(0.16, -0.24, -0.16);
    this.rightFpArm.rotation.set(-1.25, 0, 0.1);
    this.fpPawsGroup.add(this.rightFpArm, this.rightFpPaw);

    const builtBody = buildTaboonFpBody(this.taboonMats);
    this.bodyGroup = builtBody.bodyGroup;
    this.tailPivot = builtBody.tailPivot;
    this.bodyGroup.visible = false;
    this.scene.add(this.bodyGroup);
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.fpPawsGroup.visible = visible;
    if (!visible) {
      this.bodyGroup.visible = false;
    }
  }

  public reset(): void {
    this.scratchTimer = 0;
  }

  public triggerScratch(): boolean {
    if (this.scratchTimer > 0) return false;
    this.scratchTimer = this.scratchDuration;
    return true;
  }

  public update(params: FpViewmodelUpdateParams): void {
    const {
      dt,
      totalTime,
      isMoving,
      walkCycle,
      playerX,
      feetY,
      playerZ,
      yaw,
      pitch,
      crouchBlend,
      pounceCharge,
      grounded,
      isPouncing,
      verticalVelocity,
      landingDip,
    } = params;

    const idleBreath = Math.sin(totalTime * 2.4) * 0.005 * (1 - crouchBlend * 0.4);
    const swingScale = grounded ? 1 - crouchBlend * 0.45 : 0.15;
    const leftSwing = isMoving ? Math.sin(walkCycle) * 0.035 * swingScale : 0;
    const rightSwing = isMoving ? -Math.sin(walkCycle) * 0.035 * swingScale : 0;

    // Stalk / crouch widens and flattens front paws into a sneaky low stance
    const stalkOutX = crouchBlend * 0.034;
    const stalkDropY = -crouchBlend * 0.032;
    const stalkFwdZ = -crouchBlend * 0.025;
    const stalkFlatPitch = crouchBlend * 0.14;

    // Charged pounce pulls paws back in a coiled spring with gentle feline quiver
    const coilBackZ = pounceCharge * 0.072;
    const coilDropY = -pounceCharge * 0.022;
    const coilQuiver = pounceCharge > 0.1 ? Math.sin(totalTime * 36) * 0.0024 * pounceCharge : 0;

    // Airborne jump tuck & forward pounce reach
    const airLiftY = !grounded ? THREE.MathUtils.clamp(verticalVelocity * 0.009, -0.035, 0.045) : 0;
    const pounceReachZ = isPouncing ? -0.075 : !grounded ? -0.02 : 0;
    const landBounceY = landingDip * 0.45;

    const baseY = -0.16 + idleBreath + stalkDropY + coilDropY + airLiftY + landBounceY;
    const baseZ = -0.28 + stalkFwdZ + coilBackZ + pounceReachZ;
    const baseArmY = -0.24 + idleBreath + stalkDropY * 0.7 + coilDropY * 0.6 + landBounceY * 0.7;
    const baseArmZ = -0.16 + stalkFwdZ * 0.5 + coilBackZ * 0.75 + pounceReachZ * 0.5;
    const basePitch = -0.18 + stalkFlatPitch - pounceCharge * 0.18 + (isPouncing ? 0.22 : 0);

    this.leftFpPaw.position.set(
      -0.14 - stalkOutX + coilQuiver,
      baseY + Math.max(0, leftSwing) * 0.5,
      baseZ - leftSwing
    );
    this.leftFpPaw.rotation.set(
      basePitch,
      Math.PI - 0.08 - crouchBlend * 0.08,
      0.08 + crouchBlend * 0.1
    );
    this.leftFpArm.position.set(-0.16 - stalkOutX * 0.85, baseArmY, baseArmZ - leftSwing * 0.6);
    this.leftFpArm.rotation.set(-1.25 - crouchBlend * 0.12, 0, -0.1 - crouchBlend * 0.1);

    if (this.scratchTimer > 0) {
      this.scratchTimer = Math.max(0, this.scratchTimer - dt);
      const p = 1 - this.scratchTimer / this.scratchDuration;
      const thrust = Math.sin(p * Math.PI);
      this.rightFpPaw.position.set(
        0.12 + stalkOutX * 0.5 - thrust * 0.05,
        -0.14 + stalkDropY * 0.5 - thrust * 0.04 + landBounceY,
        -0.28 - thrust * 0.18
      );
      this.rightFpPaw.rotation.set(-0.18 + thrust * 0.45, Math.PI + 0.08, -0.08 - thrust * 0.25);
      const clawScale = 0.2 + thrust * 0.8;
      for (const c of this.rightFpClaws) {
        c.scale.setScalar(clawScale);
      }
    } else {
      this.rightFpPaw.position.set(
        0.14 + stalkOutX - coilQuiver,
        baseY + Math.max(0, rightSwing) * 0.5,
        baseZ - rightSwing
      );
      this.rightFpPaw.rotation.set(
        basePitch,
        Math.PI + 0.08 + crouchBlend * 0.08,
        -0.08 - crouchBlend * 0.1
      );
      const readyClaw = isPouncing ? 0.72 : 0.2 + pounceCharge * 0.45;
      for (const c of this.rightFpClaws) {
        c.scale.setScalar(readyClaw);
      }
    }
    this.rightFpArm.position.set(0.16 + stalkOutX * 0.85, baseArmY, baseArmZ - rightSwing * 0.6);
    this.rightFpArm.rotation.set(-1.25 - crouchBlend * 0.12, 0, 0.1 + crouchBlend * 0.1);

    // Look-down body awareness (0 extra draw calls when looking forward)
    const showBody = this.visible && pitch < LOOK_DOWN_BODY_PITCH_THRESHOLD;
    this.bodyGroup.visible = showBody;
    if (showBody) {
      // Shift body gently backward along facing axis while crouching so chest never near-clips camera
      const backOffset = 0.02 + crouchBlend * 0.045 + pounceCharge * 0.025;
      this.bodyGroup.position.set(
        playerX + Math.sin(yaw) * backOffset,
        feetY,
        playerZ + Math.cos(yaw) * backOffset
      );
      this.bodyGroup.rotation.set(0, yaw, 0);
      this.bodyGroup.scale.set(
        1 + crouchBlend * 0.08,
        1 - crouchBlend * 0.3 - pounceCharge * 0.1,
        1 + crouchBlend * 0.06
      );

      const walkTailSway = isMoving ? Math.sin(walkCycle) * 0.12 : 0;
      const pounceTwitch = pounceCharge > 0.05 ? Math.sin(totalTime * 18) * 0.22 * pounceCharge : 0;
      this.tailPivot.rotation.set(
        !grounded ? -0.18 : crouchBlend * 0.08,
        Math.sin(totalTime * 2.1) * 0.16 + walkTailSway + pounceTwitch,
        0
      );
    }
  }

  public dispose(): void {
    this.camera.remove(this.fpPawsGroup);
    this.scene.remove(this.bodyGroup);
    disposeObject3DResources(this.fpPawsGroup);
    disposeObject3DResources(this.bodyGroup);
    for (const mat of Object.values(this.taboonMats)) {
      const std = mat as THREE.MeshStandardMaterial;
      std.map?.dispose();
      std.bumpMap?.dispose();
      mat.dispose();
    }
  }
}
