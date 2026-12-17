import * as THREE from 'three';
import { soundEffects } from '../../audio/soundEffects';
import {
  computeWristAlignedForearmPose,
  evaluateFpScratchCurve,
  SCRATCH_DURATION_SEC,
  type ForearmAlignmentResult,
  type Vec3Tuple,
} from '../fpScratchKinematics';
import {
  buildTaboonFpBody,
  type TaboonFpBodyGroup,
} from '../../threeJSAssets/characters/taboon/taboonFpBodyBuilder';
import { createTaboonMaterials } from '../../threeJSAssets/characters/taboon/taboonMeshBuilder';
import { GeometryBatchCollector } from '../../threeJSAssets/shared/geometryBatcher';

export function computeFpWristAlignedArmPose(
  wristPos: Vec3Tuple,
  forearmLength: number,
  pitchRad: number,
  rollRad: number,
  groundY: number,
): ForearmAlignmentResult {
  return computeWristAlignedForearmPose(wristPos, forearmLength, pitchRad, rollRad, groundY);
}

interface FpForearmAssembly {
  root: THREE.Group;
  clawMesh: THREE.Mesh;
  forearmLength: number;
}

const GROOMING_IDLE_THRESHOLD_SEC = 5.0;

/**
 * First-Person Feline Viewmodel Rig attached to the player camera (<= 8 draw calls total):
 * - Spotted golden-caramel forearms + cream mittens with analytical zero-gap wrist alignment
 * - Spring-physics turn/strafe/land inertia (#3)
 * - Anti-clip floor lift (PAW_FLOOR_CLEARANCE = 0.036m)
 * - 3-beat 0.48s scratch/boop swipe
 * - 5.0s idle paw-grooming animation with purr rumble (#8)
 * - Mouth-carry socket (0, -0.14, -0.26) with whisker arcs (#7)
 * - Optional off-paw Nautilus Compass Shell (#20) rotating pearl needle toward objective
 * - Integrated 3-draw-call Look-Down Body (#2, hidden when pitch >= -0.45)
 */
export class FpViewmodelRig {
  readonly cameraMount = new THREE.Group();
  readonly bodyGroup: TaboonFpBodyGroup;
  readonly mouthCarrySocket = new THREE.Group();

  private readonly leftArm: FpForearmAssembly;
  private readonly rightArm: FpForearmAssembly;
  private readonly whiskersGroup = new THREE.Group();
  private readonly compassGroup = new THREE.Group();
  private readonly compassNeedle = new THREE.Group();

  private active = false;
  private compassVisible = false;
  private scratchTimer = -1;
  private prevScratchTimer = -1;
  private idleStillTimer = 0;
  private groomingBlend = 0;
  private groomingPurrCooldown = 0;

  // Spring-physics viewmodel inertia (#3)
  private swayYaw = 0;
  private swayStrafe = 0;
  private swayLand = 0;

  private readonly tmpTargetWorld = new THREE.Vector3();

  constructor() {
    this.cameraMount.name = 'fp_viewmodel_camera_mount';
    this.cameraMount.visible = false;

    const mats = createTaboonMaterials();
    this.leftArm = this.buildForearm(mats, -1);
    this.rightArm = this.buildForearm(mats, 1);
    this.cameraMount.add(this.leftArm.root, this.rightArm.root);

    // Mouth-Carry socket (#7) + subtle translucent cat whisker arcs
    this.mouthCarrySocket.name = 'fp_mouth_carry_socket';
    this.mouthCarrySocket.position.set(0, -0.14, -0.26);
    this.cameraMount.add(this.mouthCarrySocket);

    const whiskerCol = new GeometryBatchCollector();
    const whiskerMat = new THREE.MeshBasicMaterial({
      color: '#fffbeb',
      transparent: true,
      opacity: 0.45,
    });
    for (const side of [-1, 1]) {
      for (let w = -1; w <= 1; w++) {
        whiskerCol.add(new THREE.CylinderGeometry(0.0012, 0.0007, 0.11, 4), whiskerMat, {
          position: [side * 0.085, -0.15 + w * 0.015, -0.25],
          rotation: [0, side * 0.22, Math.PI / 2 + side * (w * 0.14)],
          castShadow: false,
          receiveShadow: false,
        });
      }
    }
    whiskerCol.build(this.whiskersGroup, { namePrefix: 'fp_whiskers', castShadow: false });
    this.whiskersGroup.visible = false;
    this.cameraMount.add(this.whiskersGroup);

    // Off-paw Nautilus Compass Shell (#20) mounted gently to left wrist area
    this.buildNautilusCompass();
    this.compassGroup.position.set(-0.19, -0.19, -0.34);
    this.compassGroup.visible = false;
    this.cameraMount.add(this.compassGroup);

    // Grounded Look-Down Body (#2, added to world scene by caller)
    this.bodyGroup = buildTaboonFpBody();
  }

  private buildForearm(
    mats: ReturnType<typeof createTaboonMaterials>,
    side: -1 | 1,
  ): FpForearmAssembly {
    const forearmLength = 0.28;
    const root = new THREE.Group();
    root.name = `fp_forearm_${side < 0 ? 'L' : 'R'}`;

    const col = new GeometryBatchCollector();
    // Spotted caramel forearm extending back from wrist (0,0,0) toward shoulder (0,-L,0)
    const armGeo = new THREE.CylinderGeometry(0.036, 0.048, forearmLength, 10);
    armGeo.translate(0, -forearmLength * 0.5, 0);
    col.add(armGeo, mats.limbMat, { castShadow: false, receiveShadow: false });

    // Fluffy cream mitten at wrist origin
    col.add(new THREE.SphereGeometry(0.044, 10, 8), mats.mittenMat, {
      position: [0, 0.028, -0.008],
      scale: [1.14, 0.92, 1.24],
      castShadow: false,
      receiveShadow: false,
    });
    // 4 soft toe bumps
    for (const tx of [-0.028, -0.009, 0.009, 0.028]) {
      col.add(new THREE.SphereGeometry(0.016, 6, 6), mats.mittenMat, {
        position: [tx, 0.032, -0.048],
        scale: [0.95, 0.82, 1.25],
        castShadow: false,
      });
    }
    // Pink toe bean visible during paw-grooming lift
    col.add(new THREE.SphereGeometry(0.02, 7, 5), mats.beanMat, {
      position: [0, 0.004, -0.015],
      scale: [1.1, 0.55, 1.0],
      castShadow: false,
    });
    col.build(root, { namePrefix: `fp_paw_${side < 0 ? 'L' : 'R'}`, castShadow: false });

    // Single batched claw cluster (4 curved cream claws = 1 draw call when unsheathed)
    const clawCol = new GeometryBatchCollector();
    for (const cx of [-0.026, -0.009, 0.009, 0.026]) {
      const cGeo = new THREE.ConeGeometry(0.0055, 0.032, 5);
      cGeo.rotateX(-Math.PI / 2 - 0.25);
      clawCol.add(cGeo, mats.clawMat, { position: [cx, 0.026, -0.068], castShadow: false });
    }
    const clawGroup = clawCol.build(undefined, { namePrefix: 'fp_claws', castShadow: false });
    const clawMesh = clawGroup.children[0] as THREE.Mesh;
    clawMesh.visible = false;
    root.add(clawMesh);

    return { root, clawMesh, forearmLength };
  }

  private buildNautilusCompass(): void {
    this.compassGroup.name = 'fp_nautilus_compass';
    const col = new GeometryBatchCollector();
    const shellMat = new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.42 });
    const rimMat = new THREE.MeshStandardMaterial({ color: '#c2410c', roughness: 0.5 });
    const dialMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.3 });

    col.add(new THREE.TorusGeometry(0.042, 0.014, 7, 14), shellMat, {
      rotation: [Math.PI / 2, 0, 0],
      castShadow: false,
    });
    col.add(new THREE.CylinderGeometry(0.036, 0.038, 0.014, 12), dialMat, {
      position: [0, 0.002, 0],
      castShadow: false,
    });
    col.add(new THREE.SphereGeometry(0.014, 6, 6), rimMat, {
      position: [0.032, 0.005, 0.026],
      castShadow: false,
    });
    col.build(this.compassGroup, { namePrefix: 'nautilus_shell', castShadow: false });

    const needleMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      emissive: '#38bdf8',
      emissiveIntensity: 0.75,
      roughness: 0.2,
    });
    const needleGeo = new THREE.ConeGeometry(0.008, 0.044, 5);
    needleGeo.rotateX(-Math.PI / 2);
    needleGeo.translate(0, 0.014, -0.012);
    const needleMesh = new THREE.Mesh(needleGeo, needleMat);
    this.compassNeedle.add(needleMesh);
    this.compassGroup.add(this.compassNeedle);
  }

  setActive(active: boolean): void {
    this.active = active;
    this.cameraMount.visible = active;
    if (!active) {
      this.bodyGroup.group.visible = false;
      this.scratchTimer = -1;
      this.prevScratchTimer = -1;
      this.idleStillTimer = 0;
      this.groomingBlend = 0;
    }
  }

  setCompassVisible(visible: boolean): void {
    this.compassVisible = visible;
    this.compassGroup.visible = this.active && visible;
  }

  isCompassVisible(): boolean {
    return this.compassVisible;
  }

  setCarryingVisual(isCarrying: boolean): void {
    this.whiskersGroup.visible = isCarrying;
  }

  triggerScratch(): void {
    this.scratchTimer = 0;
    this.prevScratchTimer = -0.001;
    this.idleStillTimer = 0;
  }

  isScratching(): boolean {
    return this.scratchTimer >= 0 && this.scratchTimer < SCRATCH_DURATION_SEC;
  }

  update(opts: {
    dt: number;
    elapsedTime: number;
    feetX: number;
    feetY: number;
    feetZ: number;
    eyeHeight: number;
    yaw: number;
    pitch: number;
    yawDelta: number;
    strafeInput: number;
    speed: number;
    grounded: boolean;
    crouching: boolean;
    wading: boolean;
    pounceCharging: boolean;
    landingDip: number;
    isCarrying: boolean;
    objectiveAnchor: readonly [number, number, number] | null;
    onScratchStrike?: () => void;
  }): void {
    if (!this.active) return;

    const { dt, elapsedTime } = opts;

    // 1. Update Look-Down Body (#2)
    this.bodyGroup.update({
      feetX: opts.feetX,
      feetY: opts.feetY,
      feetZ: opts.feetZ,
      yaw: opts.yaw,
      pitch: opts.pitch,
      crouching: opts.crouching,
      pounceCharging: opts.pounceCharging,
      elapsedTime,
    });

    // 2. Spring-physics viewmodel turn / strafe / landing inertia (#3)
    const damp = 1 - Math.exp(-10 * dt);
    const targetYawSway = THREE.MathUtils.clamp(-opts.yawDelta * 2.2, -0.06, 0.06);
    const targetStrafeSway = THREE.MathUtils.clamp(-opts.strafeInput * 0.028, -0.032, 0.032);
    this.swayYaw = THREE.MathUtils.lerp(this.swayYaw, targetYawSway, damp);
    this.swayStrafe = THREE.MathUtils.lerp(this.swayStrafe, targetStrafeSway, damp);
    this.swayLand = THREE.MathUtils.lerp(this.swayLand, opts.landingDip * 0.85, damp);

    // 3. Evaluate 3-beat scratch curve
    let scratchSample = evaluateFpScratchCurve(-1);
    if (this.scratchTimer >= 0) {
      this.prevScratchTimer = this.scratchTimer;
      this.scratchTimer += dt;
      scratchSample = evaluateFpScratchCurve(this.scratchTimer, this.prevScratchTimer);
      if (scratchSample.strikeTriggered) {
        opts.onScratchStrike?.();
      }
      if (this.scratchTimer >= SCRATCH_DURATION_SEC) {
        this.scratchTimer = -1;
        this.prevScratchTimer = -1;
      }
    }

    // 4. 5.0s Paw-Grooming Idle Animation (#8) when standing still on dry sand and not carrying
    const isStill =
      opts.grounded &&
      opts.speed < 0.08 &&
      Math.abs(opts.yawDelta) < 0.002 &&
      !opts.wading &&
      !opts.isCarrying &&
      this.scratchTimer < 0;
    if (isStill) {
      this.idleStillTimer += dt;
    } else {
      this.idleStillTimer = 0;
    }
    const groomingGoal = this.idleStillTimer >= GROOMING_IDLE_THRESHOLD_SEC ? 1 : 0;
    this.groomingBlend = THREE.MathUtils.lerp(
      this.groomingBlend,
      groomingGoal,
      1 - Math.exp(-5 * dt),
    );

    if (this.groomingBlend > 0.6) {
      this.groomingPurrCooldown -= dt;
      if (this.groomingPurrCooldown <= 0) {
        this.groomingPurrCooldown = 2.6;
        soundEffects.playCatPurr(false);
      }
    }

    // 5. Compute Left & Right Wrist Poses + Analytical Zero-Gap Forearm Alignment + Floor Lift
    const walkSwing = opts.grounded ? Math.sin(elapsedTime * 7.5) * Math.min(1, opts.speed / 4) : 0;
    const bobL = walkSwing * 0.018;
    const bobR = -walkSwing * 0.018;
    const crouchDrop = opts.crouching ? -0.025 : 0;
    const localFloorY = -opts.eyeHeight;

    const leftWrist: Vec3Tuple = {
      x: -0.22 + this.swayYaw + this.swayStrafe + scratchSample.leftBraceOffset.x,
      y: -0.24 + crouchDrop + bobL + this.swayLand + scratchSample.leftBraceOffset.y,
      z: -0.34 + scratchSample.leftBraceOffset.z,
    };
    const leftAligned = computeFpWristAlignedArmPose(
      leftWrist,
      this.leftArm.forearmLength,
      -0.32,
      0.16,
      localFloorY,
    );
    this.leftArm.root.position.set(
      leftAligned.wristPos.x,
      leftAligned.wristPos.y,
      leftAligned.wristPos.z,
    );
    this.leftArm.root.rotation.set(-0.32, 0.12, 0.16);
    this.leftArm.clawMesh.visible = false;

    const groomLick = Math.sin(elapsedTime * 7.2) * 0.022 * this.groomingBlend;
    const rightWrist: Vec3Tuple = {
      x:
        0.22 +
        this.swayYaw +
        this.swayStrafe +
        scratchSample.rightPawOffset.x -
        0.13 * this.groomingBlend,
      y:
        -0.24 +
        crouchDrop +
        bobR +
        this.swayLand +
        scratchSample.rightPawOffset.y +
        0.14 * this.groomingBlend +
        groomLick,
      z: -0.34 + scratchSample.rightPawOffset.z + 0.07 * this.groomingBlend,
    };
    const rPitch = -0.32 + scratchSample.rightPawPitch + 1.15 * this.groomingBlend;
    const rRoll = -0.16 + scratchSample.rightPawRoll + 0.55 * this.groomingBlend;
    const rightAligned = computeFpWristAlignedArmPose(
      rightWrist,
      this.rightArm.forearmLength,
      rPitch,
      rRoll,
      localFloorY,
    );
    this.rightArm.root.position.set(
      rightAligned.wristPos.x,
      rightAligned.wristPos.y,
      rightAligned.wristPos.z,
    );
    this.rightArm.root.rotation.set(rPitch, -0.12 - 0.35 * this.groomingBlend, rRoll);
    this.rightArm.clawMesh.visible = scratchSample.clawExtension > 0.08;
    this.rightArm.clawMesh.scale.set(1, 1, Math.max(0.1, scratchSample.clawExtension));

    // 6. Mouth-carry inertia & Nautilus Compass needle (#20)
    this.mouthCarrySocket.position.set(
      this.swayYaw * 0.4 + this.swayStrafe * 0.5,
      -0.14 + this.swayLand * 0.5 + Math.abs(walkSwing) * 0.008,
      -0.26,
    );
    this.compassGroup.visible = this.compassVisible;
    if (this.compassVisible && opts.objectiveAnchor) {
      this.tmpTargetWorld.set(
        opts.objectiveAnchor[0] - opts.feetX,
        0,
        opts.objectiveAnchor[2] - opts.feetZ,
      );
      const worldAngle = Math.atan2(-this.tmpTargetWorld.x, -this.tmpTargetWorld.z);
      this.compassNeedle.rotation.y = worldAngle - opts.yaw;
    }
  }
}
