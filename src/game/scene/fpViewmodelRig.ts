import * as THREE from 'three';
import { computeLookDownTailWag } from '../fpMovementPhysics';
import { computeFpScratchKinematics } from '../fpScratchKinematics';
import {
  FP_FRONT_LOWER_LEN,
  FP_FRONT_UPPER_LEN,
  buildTaboonFpBody,
  type BuiltTaboonFpBody,
} from '../../threeJSAssets/characters/taboon/taboonFpBodyBuilder';
import {
  createTaboonMaterials,
  type TaboonMaterials,
} from '../../threeJSAssets/characters/taboon/taboonMeshBuilder';
import { disposeObject3DResources } from '../../threeJSAssets/shared/resourceDisposer';
import { solveTwoBoneIK } from '../../threeJSAssets/shared/rigTypes';

export interface FpViewmodelUpdateParams {
  dt: number;
  totalTime: number;
  isMoving: boolean;
  speedRatio: number;
  sprintBlend: number;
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

const BODY_SAND_FLOOR_OFFSET = 0.008;
const IDLE_FRONT_PAW_X = 0.088;
const IDLE_FRONT_PAW_Z = -0.06;
const WRIST_OFFSET_Y = 0.03;
const WRIST_OFFSET_Z = 0.01;
const MAX_ARM_REACH = FP_FRONT_UPPER_LEN + FP_FRONT_LOWER_LEN - 0.014;

/**
 * Evaluates a single front paw's world-grounded feline stride target (relative to bodyGroup,
 * where -Z is forward and y = 0 is the sand). At idle the paw stays tucked below the forward
 * camera frustum; during the forward swing apex it reaches organically into the bottom-left /
 * bottom-right peripheral corners cleanly outside the center HUD hint pill.
 */
function computeFrontStridePose(
  side: -1 | 1,
  cycle: number,
  phaseOffset: number,
  moveBlend: number,
  sprintBlend: number,
  crouchBlend: number,
  pounceCharge: number,
  grounded: boolean,
  isPouncing: boolean,
  verticalVelocity: number,
  outPos: THREE.Vector3
): number {
  const restX = side * (IDLE_FRONT_PAW_X + crouchBlend * 0.036);
  const restZ = IDLE_FRONT_PAW_Z - crouchBlend * 0.175 + pounceCharge * 0.038;

  if (!grounded) {
    const airReachZ = isPouncing ? -0.34 : -0.28;
    const airLiftY = THREE.MathUtils.clamp(0.13 + verticalVelocity * 0.012, 0.05, 0.17);
    outPos.set(restX + side * 0.042, airLiftY, airReachZ);
    return isPouncing ? -0.28 : -0.18;
  }

  // Normalize cycle to [0, 1); stance = [0, 0.56), forward swing = [0.56, 1.0)
  const u = (((cycle / (Math.PI * 2) + phaseOffset) % 1) + 1) % 1;
  const stanceFrac = THREE.MathUtils.lerp(0.56, 0.48, sprintBlend);

  const swingFwdZ = THREE.MathUtils.lerp(-0.355, -0.375, sprintBlend);
  const stanceBackZ = THREE.MathUtils.lerp(0.04, 0.075, sprintBlend);
  const swingLiftY = THREE.MathUtils.lerp(0.165, 0.188, sprintBlend) * (1 - crouchBlend * 0.52);
  const activeSwingZ = THREE.MathUtils.lerp(swingFwdZ, -0.295, crouchBlend);

  let strideZ: number;
  let strideY: number;
  let pawPitch: number;

  if (u < stanceFrac) {
    const sp = u / stanceFrac;
    strideZ = THREE.MathUtils.lerp(activeSwingZ * 0.74, stanceBackZ, sp);
    strideY = 0;
    pawPitch = 0;
  } else {
    const sw = (u - stanceFrac) / (1 - stanceFrac);
    const easeSw = sw * sw * (3 - 2 * sw);
    strideZ = THREE.MathUtils.lerp(stanceBackZ, activeSwingZ, easeSw);
    // Asymmetric feline lift peaking right as the cream paw reaches forward into the lower corner
    strideY = Math.sin(Math.pow(sw, 0.78) * Math.PI) * swingLiftY;
    pawPitch = -Math.sin(sw * Math.PI) * 0.28;
  }

  const forwardFactor = Math.max(0, -strideZ / 0.35);
  const lateralSwingX = restX + side * (0.062 * moveBlend * forwardFactor);
  outPos.set(lateralSwingX, strideY * moveBlend, THREE.MathUtils.lerp(restZ, strideZ, moveBlend));
  return pawPitch * moveBlend;
}

/**
 * Owns Taboon's (Tibo's) unified, world-grounded, headless 4-legged first-person cat body:
 * - Zero fake floating camera-attached arms.
 * - Real 2-bone IK front legs & articulated hind legs stand on the sand beneath the eyes,
 *   tucked cleanly out of the forward frame at idle, naturally peeking into the bottom corners
 *   during alternating walking/sprinting strides, lifting cleanly into view on claw swipes, and
 *   revealing the full spotted torso, fluffy chest ruff, stepping paws, and wagging tail on look-down.
 */
export class FpViewmodelRig {
  private readonly scene: THREE.Scene;
  private readonly taboonMats: TaboonMaterials;
  private readonly built: BuiltTaboonFpBody;

  private visible = false;
  private scratchTimer = 0;
  private readonly scratchDuration = 0.48;
  private moveBlendSmooth = 0;

  private readonly _leftShoulder = new THREE.Vector3();
  private readonly _rightShoulder = new THREE.Vector3();
  private readonly _leftPawTarget = new THREE.Vector3();
  private readonly _rightPawTarget = new THREE.Vector3();
  private readonly _wristTarget = new THREE.Vector3();
  private readonly _reachDelta = new THREE.Vector3();
  // Feline elbows always bend downward and backward (never upward into the camera lens)
  private readonly _poleLeft = new THREE.Vector3(-0.08, -0.72, 0.68);
  private readonly _poleRight = new THREE.Vector3(0.08, -0.72, 0.68);

  constructor(scene: THREE.Scene, _camera: THREE.PerspectiveCamera) {
    this.scene = scene;
    this.taboonMats = createTaboonMaterials();
    this.built = buildTaboonFpBody(this.taboonMats);
    this.built.bodyGroup.visible = false;
    this.scene.add(this.built.bodyGroup);
  }

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.built.bodyGroup.visible = visible;
  }

  public reset(): void {
    this.scratchTimer = 0;
    this.moveBlendSmooth = 0;
  }

  public triggerScratch(): boolean {
    if (this.scratchTimer > 0) return false;
    this.scratchTimer = this.scratchDuration;
    return true;
  }

  private solveFrontLimbClamped(
    shoulder: THREE.Vector3,
    pawTarget: THREE.Vector3,
    pole: THREE.Vector3,
    upper: THREE.Group,
    elbow: THREE.Group,
    paw: THREE.Group,
    pawPitch: number,
    pawYaw: number,
    pawRoll: number
  ): void {
    this._wristTarget.set(pawTarget.x, pawTarget.y + WRIST_OFFSET_Y, pawTarget.z + WRIST_OFFSET_Z);
    this._reachDelta.subVectors(this._wristTarget, shoulder);
    const dist = this._reachDelta.length();
    if (dist > MAX_ARM_REACH && dist > 1e-5) {
      this._reachDelta.multiplyScalar(MAX_ARM_REACH / dist);
      this._wristTarget.copy(shoulder).add(this._reachDelta);
    }

    solveTwoBoneIK(
      shoulder,
      this._wristTarget,
      FP_FRONT_UPPER_LEN,
      FP_FRONT_LOWER_LEN,
      pole,
      upper,
      elbow
    );

    // Lock paw rigidly to the exact clamped wrist point so zero wrist seam ever opens
    paw.position.set(
      this._wristTarget.x,
      this._wristTarget.y - WRIST_OFFSET_Y,
      this._wristTarget.z - WRIST_OFFSET_Z
    );
    paw.rotation.set(pawPitch, pawYaw, pawRoll);
  }

  public update(params: FpViewmodelUpdateParams): void {
    const {
      dt,
      totalTime,
      isMoving,
      speedRatio,
      sprintBlend,
      walkCycle,
      playerX,
      feetY,
      playerZ,
      yaw,
      crouchBlend,
      pounceCharge,
      grounded,
      isPouncing,
      verticalVelocity,
      landingDip,
    } = params;

    this.built.bodyGroup.visible = this.visible;
    if (!this.visible) return;

    const targetMoveBlend = grounded ? THREE.MathUtils.clamp(speedRatio, 0, 1) : 0;
    this.moveBlendSmooth = THREE.MathUtils.lerp(
      this.moveBlendSmooth,
      targetMoveBlend,
      1 - Math.exp(-12 * dt)
    );

    // Anchor the full 4-legged cat body solidly onto the sand right beneath Tibo's eyes
    this.built.bodyGroup.position.set(playerX, feetY + BODY_SAND_FLOOR_OFFSET, playerZ);
    this.built.bodyGroup.rotation.set(0, yaw, 0);

    // Torso height, stalk crouch, pounce coil, and natural gait pitch/roll
    const idleBreath = Math.sin(totalTime * 2.2) * 0.004 * (1 - crouchBlend * 0.4);
    const gaitTorsoY = Math.cos(walkCycle * 2) * 0.008 * this.moveBlendSmooth;
    const gaitTorsoX = Math.sin(walkCycle) * 0.008 * this.moveBlendSmooth;
    const crouchDropY = crouchBlend * 0.088 + pounceCharge * 0.028;
    const sprintDropY = sprintBlend * 0.022 * (1 - crouchBlend);
    const landSquashY = landingDip * 0.55;
    const torsoY = Math.max(
      0.095,
      0.215 - crouchDropY - sprintDropY + idleBreath + gaitTorsoY + landSquashY
    );

    this.built.torsoGroup.position.set(
      gaitTorsoX,
      torsoY,
      0.22 + crouchBlend * 0.02 + pounceCharge * 0.025
    );

    const airPitch = !grounded ? THREE.MathUtils.clamp(verticalVelocity * 0.06, -0.22, 0.28) : 0;
    const stalkPitch = crouchBlend * 0.08 + pounceCharge * 0.12;
    this.built.torsoGroup.rotation.set(
      airPitch + stalkPitch + Math.sin(walkCycle * 2) * 0.025 * this.moveBlendSmooth,
      Math.cos(walkCycle) * 0.03 * this.moveBlendSmooth,
      Math.sin(walkCycle) * 0.035 * this.moveBlendSmooth
    );

    // Compute scratch swipe kinematics if active
    const scratchActive = this.scratchTimer > 0;
    const scratchProgress = scratchActive ? 1 - this.scratchTimer / this.scratchDuration : 0;
    if (scratchActive) {
      this.scratchTimer = Math.max(0, this.scratchTimer - dt);
    }
    const scratchKin = scratchActive ? computeFpScratchKinematics(scratchProgress, 0.09) : null;

    // 1. Alternating world-grounded front paw stride targets (FL phase 0.0, FR phase 0.5)
    const leftPawPitch = computeFrontStridePose(
      -1,
      walkCycle,
      0.0,
      this.moveBlendSmooth,
      sprintBlend,
      crouchBlend,
      pounceCharge,
      grounded,
      isPouncing,
      verticalVelocity,
      this._leftPawTarget
    );
    const rightPawPitch = computeFrontStridePose(
      1,
      walkCycle,
      0.5,
      this.moveBlendSmooth,
      sprintBlend,
      crouchBlend,
      pounceCharge,
      grounded,
      isPouncing,
      verticalVelocity,
      this._rightPawTarget
    );

    const coilQuiver = pounceCharge > 0.08 ? Math.sin(totalTime * 38) * 0.0025 * pounceCharge : 0;
    this._leftPawTarget.x += coilQuiver - (scratchKin?.leftBraceOutX ?? 0);
    this._leftPawTarget.z += scratchKin?.leftBraceBackZ ?? 0;

    // 2. Override right front paw with 3-beat feline claw rake lifted smoothly from the sand
    let rightPawYaw = -0.06;
    let rightPawRoll = -0.04;
    let finalRightPitch = rightPawPitch;
    if (scratchKin) {
      const swipeWeight = Math.sin(scratchProgress * Math.PI);
      const peakY = 0.17 - crouchBlend * 0.05;
      const liftY = THREE.MathUtils.lerp(0.02, peakY, swipeWeight);
      this._rightPawTarget.set(
        0.155 + scratchKin.pawOffsetX * 1.15,
        Math.max(0.02, liftY + scratchKin.pawOffsetY * 0.85),
        THREE.MathUtils.lerp(this._rightPawTarget.z, -0.23, swipeWeight) +
          scratchKin.pawOffsetZ * 0.48
      );
      finalRightPitch = 0.16 - scratchKin.pawPitchDelta * 0.45;
      rightPawYaw = 0.12 + scratchKin.pawYawDelta;
      rightPawRoll = 0.18 + scratchKin.pawRollDelta;
      this.built.rightClawsGroup.scale.setScalar(scratchKin.clawExtension);
    } else {
      this._rightPawTarget.x -= coilQuiver;
      const readyClaw = isPouncing ? 0.8 : 0.16 + pounceCharge * 0.78;
      this.built.rightClawsGroup.scale.setScalar(readyClaw);
    }

    // 3. Solve clamped 2-bone IK from shoulders (with natural feline scapula protraction on reach)
    const shoulderY = torsoY + 0.012;
    const shoulderX = 0.082 + crouchBlend * 0.012;
    const leftProtract = THREE.MathUtils.clamp((-this._leftPawTarget.z - 0.1) * 0.25, 0, 0.07);
    const rightProtract = THREE.MathUtils.clamp((-this._rightPawTarget.z - 0.1) * 0.25, 0, 0.075);

    this._leftShoulder.set(-shoulderX + gaitTorsoX, shoulderY, 0.055 - leftProtract);
    this._rightShoulder.set(shoulderX + gaitTorsoX, shoulderY, 0.055 - rightProtract);

    this.solveFrontLimbClamped(
      this._leftShoulder,
      this._leftPawTarget,
      this._poleLeft,
      this.built.frontLeftUpper,
      this.built.frontLeftElbow,
      this.built.frontLeftPaw,
      leftPawPitch,
      0.06,
      0.04
    );

    this.solveFrontLimbClamped(
      this._rightShoulder,
      this._rightPawTarget,
      this._poleRight,
      this.built.frontRightUpper,
      this.built.frontRightElbow,
      this.built.frontRightPaw,
      finalRightPitch,
      rightPawYaw,
      rightPawRoll
    );

    // 4. Articulated 4-beat hind leg swing (BL trails FL by 0.25 cycle, BR trails FR by 0.25)
    const hindAmp = (0.34 + sprintBlend * 0.2) * this.moveBlendSmooth;
    const hindCrouch = crouchBlend * 0.35 + pounceCharge * 0.28;
    const hindAir = !grounded ? (isPouncing ? -0.45 : -0.25) : 0;
    this.built.backLeftLeg.rotation.x =
      Math.sin(walkCycle - Math.PI * 0.5) * hindAmp + hindCrouch + hindAir;
    this.built.backRightLeg.rotation.x =
      Math.sin(walkCycle + Math.PI * 0.5) * hindAmp + hindCrouch + hindAir;
    const hindScaleY = THREE.MathUtils.clamp(torsoY / 0.215, 0.58, 1.04);
    this.built.backLeftLeg.scale.set(1, hindScaleY, 1);
    this.built.backRightLeg.scale.set(1, hindScaleY, 1);

    // 5. Expressive 2-joint wagging ringed tabby tail
    const tailWag = computeLookDownTailWag(
      totalTime,
      isMoving,
      walkCycle,
      crouchBlend,
      pounceCharge
    );
    this.built.tailPivot.rotation.set(0, tailWag.baseYaw, 0);
    this.built.tailTipPivot.rotation.set(tailWag.tipPitch, tailWag.tipYaw, 0);
  }

  public dispose(): void {
    this.scene.remove(this.built.bodyGroup);
    disposeObject3DResources(this.built.bodyGroup);
    for (const mat of Object.values(this.taboonMats)) {
      const std = mat as THREE.MeshStandardMaterial;
      std.map?.dispose();
      std.bumpMap?.dispose();
      mat.dispose();
    }
  }
}
