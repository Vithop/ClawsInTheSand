import * as THREE from 'three';
import { computeLookDownTailWag, computeViewmodelGroundLift } from '../fpMovementPhysics';
import { computeFpScratchKinematics, computeFpWristAlignedArmPose } from '../fpScratchKinematics';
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
  cameraY: number;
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

const LOOK_DOWN_BODY_PITCH_THRESHOLD = -0.45;
const PAW_FLOOR_CLEARANCE = 0.036;
const BODY_SAND_FLOOR_OFFSET = 0.022;

/**
 * Owns Taboon's first-person viewmodel front paws (camera-attached) and world-yaw-aligned
 * look-down body awareness group (chest ruff, flanks, grounded cream paws, 2-joint wagging tail).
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
  private readonly tailTipPivot: THREE.Group;

  private visible = false;
  private scratchTimer = 0;
  private readonly scratchDuration = 0.48;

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
    this.leftFpPaw.position.set(-0.14, -0.155, -0.28);
    this.leftFpPaw.rotation.set(-0.18, Math.PI - 0.08, 0.08);
    this.leftFpArm = buildTaboonFrontLimbSegment('FpLeftArm', 0.24, 0.036, 0.032, this.taboonMats);
    this.leftFpArm.position.set(-0.16, -0.235, -0.16);
    this.leftFpArm.rotation.set(-1.25, 0, -0.1);
    this.fpPawsGroup.add(this.leftFpArm, this.leftFpPaw);

    const rightBuilt = buildTaboonPawMesh('FpRight', this.taboonMats, true);
    this.rightFpPaw = rightBuilt.paw;
    this.rightFpClaws = rightBuilt.claws;
    this.rightFpPaw.scale.setScalar(0.95);
    this.rightFpPaw.position.set(0.14, -0.155, -0.28);
    this.rightFpPaw.rotation.set(-0.18, Math.PI + 0.08, -0.08);
    this.rightFpArm = buildTaboonFrontLimbSegment(
      'FpRightArm',
      0.24,
      0.036,
      0.032,
      this.taboonMats
    );
    this.rightFpArm.position.set(0.16, -0.235, -0.16);
    this.rightFpArm.rotation.set(-1.25, 0, 0.1);
    this.fpPawsGroup.add(this.rightFpArm, this.rightFpPaw);

    const builtBody = buildTaboonFpBody(this.taboonMats);
    this.bodyGroup = builtBody.bodyGroup;
    this.tailPivot = builtBody.tailPivot;
    this.tailTipPivot = builtBody.tailTipPivot;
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
      cameraY,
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

    // Stalk / crouch frames spotted orange forearms + cream paws wide & taut above the sand
    const stalkOutX = crouchBlend * 0.032;
    const stalkLiftY = crouchBlend * 0.016;
    const stalkFwdZ = -crouchBlend * 0.038;
    const stalkFlatPitch = crouchBlend * 0.14;

    // Charged pounce coils paws back tensely while keeping paws + unsheathed claws clearly visible
    const coilBackZ = pounceCharge * 0.032;
    const coilLiftY = pounceCharge * 0.016;
    const coilQuiver = pounceCharge > 0.08 ? Math.sin(totalTime * 38) * 0.0028 * pounceCharge : 0;

    // Smoothly tuck & hide camera-space paws when looking steep down so grounded body takes focus
    const lookDownTuck = THREE.MathUtils.clamp((-pitch - 0.5) / 0.32, 0, 1);
    const lookDownDropY = -lookDownTuck * 0.14;
    this.fpPawsGroup.visible = this.visible && lookDownTuck < 0.92;

    // Airborne jump tuck & forward pounce reach
    const airLiftY = !grounded ? THREE.MathUtils.clamp(verticalVelocity * 0.009, -0.03, 0.045) : 0;
    const pounceReachZ = isPouncing ? -0.065 : !grounded ? -0.02 : 0;
    const landBounceY = landingDip * 0.42;

    const armLen = 0.24;
    // Level forearms slightly more horizontally during stalk so elbows never dip toward sand
    const armPitch = -1.24 - crouchBlend * 0.14;

    let baseY =
      -0.155 + idleBreath + stalkLiftY + coilLiftY + airLiftY + landBounceY + lookDownDropY;
    const baseZ = -0.28 + stalkFwdZ + coilBackZ + pounceReachZ;
    const baseArmY = baseY + 0.024 - Math.cos(-armPitch) * armLen;
    const baseArmZ = baseZ + 0.018 + Math.sin(-armPitch) * armLen;

    // Enforce world-space sand clearance whenever camera paws are active (prevents arm/paw ground clipping)
    if (lookDownTuck < 0.5) {
      const floorLift = computeViewmodelGroundLift(
        cameraY,
        pitch,
        feetY + PAW_FLOOR_CLEARANCE,
        baseY,
        baseZ,
        baseArmY,
        baseArmZ
      );
      if (floorLift > 0) {
        baseY += floorLift;
      }
    }

    const basePitch = -0.18 + stalkFlatPitch - pounceCharge * 0.24 + (isPouncing ? 0.22 : 0);
    const scratchActive = this.scratchTimer > 0;
    const scratchProgress = scratchActive ? 1 - this.scratchTimer / this.scratchDuration : 0;
    if (scratchActive) {
      this.scratchTimer = Math.max(0, this.scratchTimer - dt);
    }
    const scratchKin = scratchActive
      ? computeFpScratchKinematics(scratchProgress, 0.09 + crouchBlend * 0.06)
      : null;

    const leftPawX = -0.14 - stalkOutX + coilQuiver - (scratchKin?.leftBraceOutX ?? 0);
    const leftPawY = baseY + Math.max(0, leftSwing) * 0.5;
    const leftPawZ = baseZ - leftSwing + (scratchKin?.leftBraceBackZ ?? 0);
    const leftArmRoll = -0.09 - crouchBlend * 0.06;
    const leftArmPose = computeFpWristAlignedArmPose(
      leftPawX,
      leftPawY + 0.024,
      leftPawZ + 0.018,
      armLen,
      armPitch,
      leftArmRoll
    );

    this.leftFpPaw.position.set(leftPawX, leftPawY, leftPawZ);
    this.leftFpPaw.rotation.set(
      basePitch,
      Math.PI - 0.08 - crouchBlend * 0.06,
      0.08 + crouchBlend * 0.09
    );
    this.leftFpArm.position.set(leftArmPose.x, leftArmPose.y, leftArmPose.z);
    this.leftFpArm.rotation.set(leftArmPose.pitch, 0, leftArmPose.roll);

    if (scratchKin) {
      const rightPawX = 0.14 + stalkOutX + scratchKin.pawOffsetX;
      const rightPawY = Math.max(baseY - 0.018, baseY + scratchKin.pawOffsetY);
      const rightPawZ = baseZ + scratchKin.pawOffsetZ;
      const rightArmPitch = armPitch + scratchKin.armPitchDelta;
      const rightArmPose = computeFpWristAlignedArmPose(
        rightPawX,
        rightPawY + 0.024,
        rightPawZ + 0.018,
        armLen,
        rightArmPitch,
        scratchKin.armRoll
      );

      this.rightFpPaw.position.set(rightPawX, rightPawY, rightPawZ);
      this.rightFpPaw.rotation.set(
        basePitch + scratchKin.pawPitchDelta,
        Math.PI + 0.08 + crouchBlend * 0.06 + scratchKin.pawYawDelta,
        -0.08 - crouchBlend * 0.09 + scratchKin.pawRollDelta
      );
      this.rightFpArm.position.set(rightArmPose.x, rightArmPose.y, rightArmPose.z);
      this.rightFpArm.rotation.set(rightArmPose.pitch, 0, rightArmPose.roll);
      for (const c of this.rightFpClaws) {
        c.scale.setScalar(scratchKin.clawExtension);
      }
    } else {
      const rightPawX = 0.14 + stalkOutX - coilQuiver;
      const rightPawY = baseY + Math.max(0, rightSwing) * 0.5;
      const rightPawZ = baseZ - rightSwing;
      const rightArmRoll = 0.09 + crouchBlend * 0.06;
      const rightArmPose = computeFpWristAlignedArmPose(
        rightPawX,
        rightPawY + 0.024,
        rightPawZ + 0.018,
        armLen,
        armPitch,
        rightArmRoll
      );

      this.rightFpPaw.position.set(rightPawX, rightPawY, rightPawZ);
      this.rightFpPaw.rotation.set(
        basePitch,
        Math.PI + 0.08 + crouchBlend * 0.06,
        -0.08 - crouchBlend * 0.09
      );
      this.rightFpArm.position.set(rightArmPose.x, rightArmPose.y, rightArmPose.z);
      this.rightFpArm.rotation.set(rightArmPose.pitch, 0, rightArmPose.roll);
      const readyClaw = isPouncing ? 0.78 : 0.2 + pounceCharge * 0.72;
      for (const c of this.rightFpClaws) {
        c.scale.setScalar(readyClaw);
      }
    }

    // Look-down body awareness (0 extra draw calls when looking forward or slightly down)
    const showBody = this.visible && pitch < LOOK_DOWN_BODY_PITCH_THRESHOLD;
    this.bodyGroup.visible = showBody;
    if (showBody) {
      // Ground cleanly on top of the sand board plane (y >= feetY + 0.022) and scale smoothly with crouch
      const backOffset = THREE.MathUtils.lerp(0.026, 0.018, crouchBlend) + pounceCharge * 0.014;
      this.bodyGroup.position.set(
        playerX + Math.sin(yaw) * backOffset,
        feetY + BODY_SAND_FLOOR_OFFSET,
        playerZ + Math.cos(yaw) * backOffset
      );
      this.bodyGroup.rotation.set(0, yaw, 0);
      this.bodyGroup.scale.set(
        THREE.MathUtils.lerp(1.0, 0.78, crouchBlend),
        THREE.MathUtils.lerp(1.0, 0.62, crouchBlend) * (1 - pounceCharge * 0.1),
        THREE.MathUtils.lerp(1.0, 0.72, crouchBlend)
      );

      const tailWag = computeLookDownTailWag(
        totalTime,
        isMoving,
        walkCycle,
        crouchBlend,
        pounceCharge
      );
      this.tailPivot.rotation.set(0, tailWag.baseYaw, 0);
      this.tailTipPivot.rotation.set(tailWag.tipPitch, tailWag.tipYaw, 0);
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
