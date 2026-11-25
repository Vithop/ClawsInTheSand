import * as THREE from 'three';
import { clampDeltaTime } from '../interactionGuards';
import { type AnimationPreset, type RigJointInfo } from './rigTypes';

/**
 * Barnacle (Old Sea Turtle): Deep Realm sage with domed emerald scute carapace,
 * knitted cyan scarf, animated flippers, and wise nodding head.
 */
export class TurtleCharacter {
  public readonly group: THREE.Group;
  public readonly shellGroup: THREE.Group;
  public readonly headPivot: THREE.Group;
  public readonly frontLeftFlipper: THREE.Group;
  public readonly frontRightFlipper: THREE.Group;
  public readonly backLeftFlipper: THREE.Group;
  public readonly backRightFlipper: THREE.Group;
  public readonly tailMesh: THREE.Mesh;

  private nodTimer = 0;
  private animationSpeed = 1.0;
  private scrubPhase: number | null = null;
  private readonly jointOverrides = new Map<string, THREE.Euler>();
  private readonly rigJoints: RigJointInfo[] = [];

  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'BarnacleTurtle';

    this.shellGroup = new THREE.Group();
    this.shellGroup.name = 'TurtleShellBody';
    this.group.add(this.shellGroup);

    const carapaceMat = new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.55 });
    const scuteMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.48 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.72 });
    const plastronMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.78 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.72 });
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.65 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 });
    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const glassRimMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      metalness: 0.6,
      roughness: 0.3,
    });

    // Domed carapace
    const domeGeo = new THREE.SphereGeometry(0.46, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52);
    domeGeo.scale(1.0, 0.72, 1.18);
    const dome = new THREE.Mesh(domeGeo, carapaceMat);
    dome.name = 'CarapaceDome';
    dome.position.y = 0.14;
    this.shellGroup.add(dome);

    // Sculpted emerald scute plates on dome
    const scutePositions: Array<[number, number, number, number]> = [
      [0, 0.45, 0.02, 0.15],
      [0, 0.39, 0.24, 0.12],
      [0, 0.39, -0.22, 0.12],
      [-0.22, 0.34, 0.08, 0.11],
      [0.22, 0.34, 0.08, 0.11],
      [-0.21, 0.33, -0.15, 0.1],
      [0.21, 0.33, -0.15, 0.1],
    ];
    scutePositions.forEach(([sx, sy, sz, sr], idx) => {
      const scuteGeo = new THREE.CylinderGeometry(sr, sr * 1.12, 0.04, 6);
      const scute = new THREE.Mesh(scuteGeo, scuteMat);
      scute.name = `CarapaceScute_${idx + 1}`;
      scute.position.set(sx, sy, sz);
      scute.lookAt(sx * 2, sy + 1.2, sz * 2);
      scute.rotateX(Math.PI / 2);
      this.shellGroup.add(scute);
    });

    // Shell marginal rim & golden plastron belly
    const rimGeo = new THREE.TorusGeometry(0.47, 0.052, 10, 26);
    rimGeo.rotateX(Math.PI / 2);
    rimGeo.scale(1.0, 0.65, 1.18);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.name = 'CarapaceRim';
    rim.position.y = 0.14;
    this.shellGroup.add(rim);

    const bellyGeo = new THREE.CylinderGeometry(0.4, 0.38, 0.09, 18);
    bellyGeo.scale(1.0, 1.0, 1.15);
    const belly = new THREE.Mesh(bellyGeo, plastronMat);
    belly.name = 'Plastron';
    belly.position.y = 0.09;
    this.shellGroup.add(belly);

    // Cyan scarf around neck opening
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.042, 10, 20), scarfMat);
    scarf.name = 'CyanScarf';
    scarf.position.set(0, 0.21, 0.45);
    scarf.rotation.x = 0.35;
    this.shellGroup.add(scarf);

    const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.028), scarfMat);
    scarfTail.name = 'CyanScarfTail';
    scarfTail.position.set(0.11, 0.15, 0.5);
    scarfTail.rotation.set(0.25, 0.2, -0.35);
    this.shellGroup.add(scarfTail);

    // Wise nodding head + spectacles
    this.headPivot = new THREE.Group();
    this.headPivot.name = 'TurtleHead';
    this.headPivot.position.set(0, 0.24, 0.46);
    this.shellGroup.add(this.headPivot);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.18, 12), skinMat);
    neck.name = 'Neck';
    neck.rotation.x = Math.PI / 2.6;
    neck.position.set(0, 0.02, 0.08);
    this.headPivot.add(neck);

    const headGeo = new THREE.SphereGeometry(0.145, 16, 14);
    headGeo.scale(0.95, 0.88, 1.18);
    const skull = new THREE.Mesh(headGeo, skinMat);
    skull.name = 'Skull';
    skull.position.set(0, 0.06, 0.21);
    this.headPivot.add(skull);

    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), plastronMat);
    jaw.name = 'Jaw';
    jaw.scale.set(0.92, 0.46, 1.12);
    jaw.position.set(0, -0.015, 0.22);
    this.headPivot.add(jaw);

    // Wise tiny golden spectacles + friendly eyes
    [-1, 1].forEach((side) => {
      const label = side < 0 ? 'Left' : 'Right';
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), eyeMat);
      eye.name = `Eye_${label}`;
      eye.position.set(side * 0.075, 0.09, 0.31);
      this.headPivot.add(eye);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), whiteMat);
      glint.position.set(side * 0.068, 0.1, 0.335);
      this.headPivot.add(glint);

      const frame = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.006, 6, 14), glassRimMat);
      frame.name = `Spectacle_${label}`;
      frame.position.set(side * 0.076, 0.09, 0.328);
      frame.rotation.y = side * 0.35;
      this.headPivot.add(frame);
    });

    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.08, 6), glassRimMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.095, 0.345);
    this.headPivot.add(bridge);

    // 4 Articulated Flippers
    this.frontLeftFlipper = this.buildFlipper('FrontLeftFlipper', -1, true, skinMat);
    this.frontLeftFlipper.position.set(-0.34, 0.11, 0.24);
    this.frontRightFlipper = this.buildFlipper('FrontRightFlipper', 1, true, skinMat);
    this.frontRightFlipper.position.set(0.34, 0.11, 0.24);
    this.backLeftFlipper = this.buildFlipper('BackLeftFlipper', -1, false, skinMat);
    this.backLeftFlipper.position.set(-0.3, 0.09, -0.32);
    this.backRightFlipper = this.buildFlipper('BackRightFlipper', 1, false, skinMat);
    this.backRightFlipper.position.set(0.3, 0.09, -0.32);

    this.shellGroup.add(
      this.frontLeftFlipper,
      this.frontRightFlipper,
      this.backLeftFlipper,
      this.backRightFlipper
    );

    const tailGeo = new THREE.ConeGeometry(0.05, 0.16, 8);
    tailGeo.rotateX(-Math.PI / 2);
    this.tailMesh = new THREE.Mesh(tailGeo, skinMat);
    this.tailMesh.name = 'Tail';
    this.tailMesh.position.set(0, 0.1, -0.56);
    this.shellGroup.add(this.tailMesh);

    this.rigJoints = [
      {
        name: 'shell',
        label: 'Shell',
        group: this.shellGroup,
        defaultRotation: [0, 0, 0],
        min: [-0.3, -0.5, -0.3],
        max: [0.3, 0.5, 0.3],
      },
      {
        name: 'head',
        label: 'Head',
        group: this.headPivot,
        defaultRotation: [0, 0, 0],
        min: [-0.5, -0.7, -0.3],
        max: [0.5, 0.7, 0.3],
      },
      {
        name: 'frontLeft',
        label: 'Front L Flipper',
        group: this.frontLeftFlipper,
        defaultRotation: [0, 0.25, 0],
        min: [-0.6, -0.8, -0.6],
        max: [0.6, 0.8, 0.6],
      },
      {
        name: 'frontRight',
        label: 'Front R Flipper',
        group: this.frontRightFlipper,
        defaultRotation: [0, -0.25, 0],
        min: [-0.6, -0.8, -0.6],
        max: [0.6, 0.8, 0.6],
      },
    ];

    this.group.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }

  private buildFlipper(
    name: string,
    side: -1 | 1,
    isFront: boolean,
    mat: THREE.Material
  ): THREE.Group {
    const pivot = new THREE.Group();
    pivot.name = name;
    const len = isFront ? 0.34 : 0.24;
    const geo = new THREE.SphereGeometry(0.11, 12, 10);
    geo.scale(len / 0.11, 0.24, isFront ? 0.85 : 0.72);
    geo.translate(side * (len * 0.45), -0.01, 0.04);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `${name}_Blade`;
    pivot.add(mesh);
    pivot.rotation.y = side * (isFront ? -0.25 : 0.28);
    return pivot;
  }

  public triggerWiseNod(): void {
    this.nodTimer = 1.25;
  }

  public getRigJoints(): RigJointInfo[] {
    return this.rigJoints;
  }

  public setJointOverride(name: string, euler: THREE.Euler): void {
    this.jointOverrides.set(name, euler.clone());
    const j = this.rigJoints.find((item) => item.name === name);
    if (j) j.group.rotation.copy(euler);
  }

  public clearJointOverrides(): void {
    this.jointOverrides.clear();
  }

  public setScrubPhase(phase: number | null): void {
    this.scrubPhase = phase === null ? null : THREE.MathUtils.clamp(phase, 0, 1);
  }

  public triggerPreset(preset: AnimationPreset): void {
    if (preset === 'wave' || preset === 'eat') this.triggerWiseNod();
  }

  public setAnimationSpeed(speed: number): void {
    this.animationSpeed = THREE.MathUtils.clamp(speed, 0.2, 4.0);
  }

  public getAnimationSpeed(): number {
    return this.animationSpeed;
  }

  public update(dt: number, totalTime: number): void {
    const clampedDt = clampDeltaTime(dt, 0.05);
    const t = this.scrubPhase !== null ? this.scrubPhase * 4 : totalTime * this.animationSpeed;

    if (this.nodTimer > 0) {
      this.nodTimer = Math.max(0, this.nodTimer - clampedDt);
    }

    const breath = Math.sin(t * 1.4) * 0.015;
    this.shellGroup.position.y = breath;
    this.shellGroup.rotation.z = Math.sin(t * 0.9) * 0.025;

    const nodAngle =
      this.nodTimer > 0
        ? Math.sin((this.nodTimer / 1.25) * Math.PI * 4) * 0.16
        : Math.sin(t * 1.1) * 0.05;
    this.headPivot.rotation.set(nodAngle, Math.sin(t * 0.65) * 0.16, 0);

    const paddle = Math.sin(t * 1.8) * 0.14;
    this.frontLeftFlipper.rotation.z = paddle;
    this.frontRightFlipper.rotation.z = -paddle;
    this.frontLeftFlipper.rotation.y = 0.22 + Math.cos(t * 1.8) * 0.12;
    this.frontRightFlipper.rotation.y = -0.22 - Math.cos(t * 1.8) * 0.12;
    this.backLeftFlipper.rotation.z = -paddle * 0.6;
    this.backRightFlipper.rotation.z = paddle * 0.6;
    this.tailMesh.rotation.y = Math.sin(t * 2.1) * 0.2;

    for (const j of this.rigJoints) {
      const ov = this.jointOverrides.get(j.name);
      if (ov) j.group.rotation.copy(ov);
    }
  }
}
