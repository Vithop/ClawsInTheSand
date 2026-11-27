import * as THREE from 'three';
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
}

/**
 * Owns Taboon's first-person viewmodel paws & forearms attached to the camera,
 * animating walk swing and paw-swipe / sand-scratch motion cleanly.
 */
export class FpViewmodelRig {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly taboonMats: TaboonMaterials;
  private readonly fpPawsGroup = new THREE.Group();
  private readonly leftFpArm: THREE.Group;
  private readonly rightFpArm: THREE.Group;
  private readonly leftFpPaw: THREE.Group;
  private readonly rightFpPaw: THREE.Group;
  private readonly rightFpClaws: THREE.Group[] = [];

  private scratchTimer = 0;
  private readonly scratchDuration = 0.32;

  constructor(camera: THREE.PerspectiveCamera) {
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
  }

  public setVisible(visible: boolean): void {
    this.fpPawsGroup.visible = visible;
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
    const { dt, totalTime, isMoving, walkCycle } = params;
    const idleBreath = Math.sin(totalTime * 2.4) * 0.005;
    const leftSwing = isMoving ? Math.sin(walkCycle) * 0.035 : 0;
    const rightSwing = isMoving ? -Math.sin(walkCycle) * 0.035 : 0;

    this.leftFpPaw.position.set(
      -0.14,
      -0.16 + idleBreath + Math.max(0, leftSwing) * 0.5,
      -0.28 - leftSwing
    );
    this.leftFpArm.position.set(-0.16, -0.24 + idleBreath, -0.16 - leftSwing * 0.6);

    if (this.scratchTimer > 0) {
      this.scratchTimer = Math.max(0, this.scratchTimer - dt);
      const p = 1 - this.scratchTimer / this.scratchDuration;
      const thrust = Math.sin(p * Math.PI);
      this.rightFpPaw.position.set(
        0.12 - thrust * 0.05,
        -0.14 - thrust * 0.04,
        -0.28 - thrust * 0.18
      );
      this.rightFpPaw.rotation.set(-0.18 + thrust * 0.45, Math.PI + 0.08, -0.08 - thrust * 0.25);
      const clawScale = 0.2 + thrust * 0.8;
      for (const c of this.rightFpClaws) {
        c.scale.setScalar(clawScale);
      }
    } else {
      this.rightFpPaw.position.set(
        0.14,
        -0.16 + idleBreath + Math.max(0, rightSwing) * 0.5,
        -0.28 - rightSwing
      );
      this.rightFpPaw.rotation.set(-0.18, Math.PI + 0.08, -0.08);
      for (const c of this.rightFpClaws) {
        c.scale.setScalar(0.2);
      }
    }
    this.rightFpArm.position.set(0.16, -0.24 + idleBreath, -0.16 - rightSwing * 0.6);
  }

  public dispose(): void {
    this.camera.remove(this.fpPawsGroup);
    disposeObject3DResources(this.fpPawsGroup);
    for (const mat of Object.values(this.taboonMats)) {
      const std = mat as THREE.MeshStandardMaterial;
      std.map?.dispose();
      std.bumpMap?.dispose();
      mat.dispose();
    }
  }
}
