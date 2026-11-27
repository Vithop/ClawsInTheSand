import * as THREE from 'three';
import {
  buildTaboonFrontLimbSegment,
  buildTaboonPawMesh,
} from '../characters/taboon/taboonLimbBuilder';
import { createTaboonMaterials } from '../characters/taboon/taboonMeshBuilder';
import { buildSpiralConchMesh, buildStarfishMesh } from './beachSceneryMeshes';
import { type BeachEnvironmentController } from './beachEnvironment';

const MENU_CENTER_X = 6.2;
const MENU_LOOK_Z = -1.08;
const MENU_CAM_Y = 2.68;
const MENU_CAM_Z = 0.44;

function buildDriftwoodMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'MenuDriftwood';
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x8d633b,
    roughness: 0.9,
    metalness: 0.02,
  });
  const highlightMat = new THREE.MeshStandardMaterial({
    color: 0xb08456,
    roughness: 0.85,
  });

  const main = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.075, 0.62, 10), woodMat);
  main.rotation.z = Math.PI / 2 - 0.14;
  main.rotation.y = 0.22;
  main.position.set(0, 0.055, 0);
  group.add(main);

  const spur = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.042, 0.24, 8), highlightMat);
  spur.rotation.z = Math.PI / 2 + 0.35;
  spur.rotation.y = -0.35;
  spur.position.set(0.1, 0.072, -0.06);
  group.add(spur);

  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), highlightMat);
  tip.scale.set(1.2, 0.75, 0.85);
  tip.position.set(-0.29, 0.048, 0.05);
  group.add(tip);

  return group;
}

function buildRestingSandPaw(
  namePrefix: string,
  mats: ReturnType<typeof createTaboonMaterials>,
  side: -1 | 1
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.name = `${namePrefix}Pivot`;

  const built = buildTaboonPawMesh(namePrefix, mats, false);
  // Point sculpted cream toes forward (-Z toward the carved menu & shoreline)
  built.paw.rotation.y = Math.PI - side * 0.14;
  built.paw.position.set(0, 0, 0);

  // Seamless spotted tabby forearm rising out of the cream wrist cuff toward bottom edge (+Z)
  const forearm = buildTaboonFrontLimbSegment(`${namePrefix}Arm`, 0.34, 0.044, 0.034, mats);
  forearm.position.set(side * 0.02, 0.045, 0.02);
  forearm.rotation.set(1.18, 0, -side * 0.08);

  pivot.add(built.paw, forearm);
  pivot.scale.setScalar(2.65);
  return pivot;
}

/**
 * Real 3D Sand-Drawn Menu Stage placed along a pristine sunlit shoreline alcove
 * so Title, Pause, and Settings share the exact 3D WebGL beach, animated water
 * shader, PCF shadows, 3D beach props, and Whiskers' sculpted 3D Taboon paws.
 */
export class SandMenuStage3D {
  private readonly propsGroup = new THREE.Group();
  private readonly leftPawPivot: THREE.Group;
  private readonly rightPawPivot: THREE.Group;

  private active = false;
  private pawTapTimer = 0;
  private tapRightNext = true;
  private pointerX = 0;
  private pointerY = 0;
  private smoothPtrX = 0;
  private smoothPtrY = 0;
  private readonly env: BeachEnvironmentController;
  private readonly onEmitSand?: (pos: THREE.Vector3, dir: THREE.Vector3, count: number) => void;

  constructor(
    scene: THREE.Scene,
    _camera: THREE.PerspectiveCamera,
    env: BeachEnvironmentController,
    isSoftwareGl: boolean,
    onEmitSand?: (pos: THREE.Vector3, dir: THREE.Vector3, count: number) => void
  ) {
    this.env = env;
    this.onEmitSand = onEmitSand;
    this.propsGroup.name = 'SandMenuStageProps';

    // Left foreground: sculpted coral-terracotta Starfish + 3 Spiral Shells (fully framed)
    const star = buildStarfishMesh(0xd97736);
    star.scale.setScalar(1.85);
    star.position.set(MENU_CENTER_X - 1.02, 0.035, MENU_LOOK_Z + 0.24);
    star.rotation.y = 0.45;
    this.propsGroup.add(star);

    const shellSpecs: Array<[number, number, number, number, number]> = [
      [MENU_CENTER_X - 1.12, MENU_LOOK_Z - 0.14, 0xfef3c7, 1.35, 0.8],
      [MENU_CENTER_X - 1.14, MENU_LOOK_Z + 0.52, 0xfbcfe8, 1.4, -0.6],
      [MENU_CENTER_X - 0.96, MENU_LOOK_Z + 0.78, 0xfde68a, 1.3, 1.2],
      [MENU_CENTER_X + 1.08, MENU_LOOK_Z + 0.06, 0xfecdd3, 1.4, -1.1],
    ];
    for (const [sx, sz, col, scale, rotY] of shellSpecs) {
      const shell = buildSpiralConchMesh(col);
      shell.scale.setScalar(scale);
      shell.position.set(sx, 0.04, sz);
      shell.rotation.y = rotY;
      this.propsGroup.add(shell);
    }

    // Right foreground: sculpted 3D driftwood branch
    const driftwood = buildDriftwoodMesh();
    driftwood.position.set(MENU_CENTER_X + 0.96, 0.01, MENU_LOOK_Z + 0.56);
    driftwood.rotation.y = -0.32;
    this.propsGroup.add(driftwood);

    // Bottom foreground: Whiskers' real 3D Taboon paws resting directly on the 3D sand
    // Hidden by default so menu arms never float in the world outside 'menu' camera mode.
    const taboonMats = createTaboonMaterials();
    this.leftPawPivot = buildRestingSandPaw('MenuLeft', taboonMats, -1);
    this.leftPawPivot.position.set(MENU_CENTER_X - 0.52, 0.01, MENU_LOOK_Z + 1.04);
    this.leftPawPivot.visible = false;

    this.rightPawPivot = buildRestingSandPaw('MenuRight', taboonMats, 1);
    this.rightPawPivot.position.set(MENU_CENTER_X + 0.52, 0.01, MENU_LOOK_Z + 1.04);
    this.rightPawPivot.visible = false;

    this.propsGroup.add(this.leftPawPivot, this.rightPawPivot);

    this.propsGroup.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = !isSoftwareGl;
        child.receiveShadow = !isSoftwareGl;
      }
    });
    scene.add(this.propsGroup);
  }

  public setActive(active: boolean, camera: THREE.PerspectiveCamera, aspect: number): void {
    this.leftPawPivot.visible = active;
    this.rightPawPivot.visible = active;
    if (this.active === active) return;
    this.active = active;

    if (active) {
      this.env.setShadowFocus?.(MENU_CENTER_X, MENU_LOOK_Z);
      this.syncCamera(camera, aspect);
    } else {
      this.env.setShadowFocus?.(0, 0);
    }
  }

  public setPointer(nx: number, ny: number): void {
    this.pointerX = THREE.MathUtils.clamp(nx, -1, 1);
    this.pointerY = THREE.MathUtils.clamp(ny, -1, 1);
  }

  public triggerPawTap(): void {
    if (!this.active) return;
    this.pawTapTimer = 0.26;
    this.tapRightNext = !this.tapRightNext;
    const xOffset = this.tapRightNext ? 0.52 : -0.52;
    this.onEmitSand?.(
      new THREE.Vector3(MENU_CENTER_X + xOffset, 0.04, MENU_LOOK_Z + 0.88),
      new THREE.Vector3(0, 0.9, -0.25),
      6
    );
  }

  private syncCamera(camera: THREE.PerspectiveCamera, aspect: number): void {
    camera.fov = aspect < 1.0 ? 54 + (1.0 - aspect) * 18 : 48;
    camera.position.set(
      MENU_CENTER_X + this.smoothPtrX * 0.12,
      MENU_CAM_Y,
      MENU_CAM_Z + this.smoothPtrY * 0.07
    );
    camera.lookAt(MENU_CENTER_X + this.smoothPtrX * 0.04, 0, MENU_LOOK_Z);
    camera.updateProjectionMatrix();
  }

  public update(
    camera: THREE.PerspectiveCamera,
    dt: number,
    totalTime: number,
    aspect: number
  ): void {
    if (!this.active) return;

    const lerp = Math.min(1, dt * 5.0);
    this.smoothPtrX = THREE.MathUtils.lerp(this.smoothPtrX, this.pointerX, lerp);
    this.smoothPtrY = THREE.MathUtils.lerp(this.smoothPtrY, this.pointerY, lerp);
    this.syncCamera(camera, aspect);

    const breath = Math.sin(totalTime * 2.1) * 0.012;
    let tapLift = 0;
    if (this.pawTapTimer > 0) {
      this.pawTapTimer = Math.max(0, this.pawTapTimer - dt);
      tapLift = Math.sin((this.pawTapTimer / 0.26) * Math.PI) * 0.065;
    }

    const leftLift = !this.tapRightNext ? tapLift : 0;
    const rightLift = this.tapRightNext ? tapLift : 0;
    this.leftPawPivot.position.set(
      MENU_CENTER_X - 0.52,
      0.01 + leftLift,
      MENU_LOOK_Z + 1.04 + breath - leftLift * 0.4
    );
    this.rightPawPivot.position.set(
      MENU_CENTER_X + 0.52,
      0.01 + rightLift,
      MENU_LOOK_Z + 1.04 - breath - rightLift * 0.4
    );
  }
}
