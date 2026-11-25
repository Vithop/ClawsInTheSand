import * as THREE from 'three';
import { type AnimationPreset, type RigJointInfo } from '../../shared/rigTypes';

export interface KittenRigController {
  shellGroup: THREE.Group;
  kittenGroup: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  tailGroup: THREE.Group;
  frontLeftLeg: THREE.Group;
  frontRightLeg: THREE.Group;
  backLeftLeg: THREE.Group;
  backRightLeg: THREE.Group;
  setPose: (mode: 'shell' | 'stand' | 'run', t?: number, preservePos?: boolean) => void;
}

function buildKittenLeg(
  name: string,
  isBack: boolean,
  furMat: THREE.Material,
  creamMat: THREE.Material,
  pinkMat: THREE.Material
): THREE.Group {
  const legGroup = new THREE.Group();
  legGroup.name = name;

  if (isBack) {
    // Rounded haunch thigh + lower leg + cream hind paw
    const thighGeo = new THREE.SphereGeometry(0.042, 12, 10);
    thighGeo.scale(0.78, 1.15, 1.05);
    const thigh = new THREE.Mesh(thighGeo, furMat);
    thigh.name = `${name}_Thigh`;
    thigh.position.set(0, -0.02, -0.006);
    legGroup.add(thigh);
  }

  const shinGeo = new THREE.CylinderGeometry(0.022, 0.018, 0.072, 10);
  shinGeo.translate(0, -0.042, 0);
  const shin = new THREE.Mesh(shinGeo, furMat);
  shin.name = `${name}_Shaft`;
  legGroup.add(shin);

  const pawGeo = new THREE.SphereGeometry(0.026, 10, 8);
  pawGeo.scale(0.95, 0.65, 1.25);
  const paw = new THREE.Mesh(pawGeo, creamMat);
  paw.name = `${name}_Paw`;
  paw.position.set(0, -0.082, 0.012);
  legGroup.add(paw);

  const toeBean = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 6), pinkMat);
  toeBean.name = `${name}_ToeBean`;
  toeBean.position.set(0, -0.084, 0.036);
  legGroup.add(toeBean);

  return legGroup;
}

function buildShellCradle(): THREE.Group {
  const shellGroup = new THREE.Group();
  shellGroup.name = 'ShellCradle';

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    roughness: 0.38,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });
  const shellBowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 22, 14, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52),
    shellMat
  );
  shellBowl.name = 'ShellBowl';
  shellBowl.scale.set(1.18, 0.48, 1.15);
  shellBowl.position.set(0, 0.04, 0);
  shellGroup.add(shellBowl);

  const ribMat = new THREE.MeshStandardMaterial({ color: 0xfed7aa, roughness: 0.42 });
  for (let i = -4; i <= 4; i++) {
    const angle = i * 0.24;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.022, 0.27, 8), ribMat);
    rib.name = `ShellRib_${i + 5}`;
    rib.rotation.x = Math.PI / 2;
    rib.rotation.z = -angle;
    rib.position.set(Math.sin(angle) * 0.14, -0.02, Math.cos(angle) * 0.12 - 0.04);
    shellGroup.add(rib);
  }

  const cushion = new THREE.Mesh(
    new THREE.SphereGeometry(0.19, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xfecdd3, roughness: 0.85 })
  );
  cushion.name = 'ShellCushion';
  cushion.scale.set(1.12, 0.34, 1.05);
  cushion.position.set(0, 0.01, 0.01);
  shellGroup.add(cushion);

  return shellGroup;
}

/**
 * Builds the separated ShellCradle and articulated 4-legged KittenCharacter so the kitten
 * can sit cozily inside the shell, stand up on all 4 legs, and run away independently.
 */
export function buildKittenSouvenirGroup(group: THREE.Group): KittenRigController {
  const shellGroup = buildShellCradle();
  group.add(shellGroup);

  const kittenGroup = new THREE.Group();
  kittenGroup.name = 'KittenCharacter';
  group.add(kittenGroup);

  const torsoGroup = new THREE.Group();
  torsoGroup.name = 'KittenTorso';
  kittenGroup.add(torsoGroup);

  const furMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.78 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.82 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.55 });
  const earOuterMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.72 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), furMat);
  body.name = 'KittenBody';
  body.scale.set(0.95, 0.86, 1.25);
  body.position.set(0, 0.095, -0.01);
  torsoGroup.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), creamMat);
  belly.name = 'KittenChest';
  belly.scale.set(0.92, 0.85, 0.92);
  belly.position.set(0, 0.088, 0.062);
  torsoGroup.add(belly);

  // 4 Articulated Legs (2 Front + 2 Back)
  const frontLeftLeg = buildKittenLeg('FrontLeftLeg', false, furMat, creamMat, pinkMat);
  frontLeftLeg.position.set(-0.068, 0.088, 0.068);
  const frontRightLeg = buildKittenLeg('FrontRightLeg', false, furMat, creamMat, pinkMat);
  frontRightLeg.position.set(0.068, 0.088, 0.068);

  const backLeftLeg = buildKittenLeg('BackLeftLeg', true, furMat, creamMat, pinkMat);
  backLeftLeg.position.set(-0.072, 0.092, -0.082);
  const backRightLeg = buildKittenLeg('BackRightLeg', true, furMat, creamMat, pinkMat);
  backRightLeg.position.set(0.072, 0.092, -0.082);

  torsoGroup.add(frontLeftLeg, frontRightLeg, backLeftLeg, backRightLeg);

  // Articulated Tail
  const tailGroup = new THREE.Group();
  tailGroup.name = 'KittenTail';
  tailGroup.position.set(0, 0.1, -0.13);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.06, -0.08),
    new THREE.Vector3(0, 0.14, -0.09),
    new THREE.Vector3(0, 0.19, -0.05),
  ]);
  const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.022, 8, false), furMat);
  tailMesh.name = 'KittenTailFur';
  tailGroup.add(tailMesh);

  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 10), creamMat);
  tailTip.name = 'KittenTailTip';
  tailTip.position.set(0, 0.19, -0.05);
  tailGroup.add(tailTip);
  torsoGroup.add(tailGroup);

  // Head Group
  const headGroup = new THREE.Group();
  headGroup.name = 'KittenHead';
  headGroup.position.set(0, 0.195, 0.075);
  torsoGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 16), furMat);
  head.name = 'KittenSkull';
  head.scale.set(1.06, 0.96, 1.0);
  headGroup.add(head);

  [-1, 1].forEach((side) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), creamMat);
    cheek.name = side < 0 ? 'KittenCheek_Left' : 'KittenCheek_Right';
    cheek.scale.set(1.1, 0.85, 0.85);
    cheek.position.set(side * 0.046, -0.032, 0.086);
    headGroup.add(cheek);

    const outerEar = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.1, 10), earOuterMat);
    outerEar.name = side < 0 ? 'KittenEar_Left' : 'KittenEar_Right';
    outerEar.position.set(side * 0.08, 0.108, -0.01);
    outerEar.rotation.z = side * -0.28;
    outerEar.rotation.x = 0.14;
    headGroup.add(outerEar);

    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.065, 10), pinkMat);
    innerEar.name = side < 0 ? 'KittenInnerEar_Left' : 'KittenInnerEar_Right';
    innerEar.position.set(side * 0.078, 0.102, 0.006);
    innerEar.rotation.z = side * -0.28;
    innerEar.rotation.x = 0.14;
    headGroup.add(innerEar);
  });

  // Big glossy eyes with dual catchlights
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.08,
    metalness: 0.15,
  });
  const sparkleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.5,
    roughness: 0.1,
  });

  [-1, 1].forEach((side) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 12), eyeMat);
    eye.name = side < 0 ? 'KittenEye_Left' : 'KittenEye_Right';
    eye.position.set(side * 0.05, 0.012, 0.104);
    headGroup.add(eye);

    const catchlightMain = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), sparkleMat);
    catchlightMain.position.set(side * 0.042, 0.023, 0.13);
    headGroup.add(catchlightMain);

    const catchlightSub = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), sparkleMat);
    catchlightSub.position.set(side * 0.058, 0.002, 0.13);
    headGroup.add(catchlightSub);
  });

  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(0.015, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.35 })
  );
  nose.name = 'KittenNose';
  nose.scale.set(1.2, 0.85, 0.85);
  nose.position.set(0, -0.018, 0.128);
  headGroup.add(nose);

  const whiskerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  const whiskerGeo = new THREE.CylinderGeometry(0.0022, 0.0012, 0.1, 6);
  [-1, 1].forEach((side) => {
    [-0.18, 0, 0.18].forEach((tilt, idx) => {
      const whisker = new THREE.Mesh(whiskerGeo, whiskerMat);
      whisker.name = `KittenWhisker_${side < 0 ? 'L' : 'R'}_${idx + 1}`;
      whisker.position.set(side * 0.094, -0.025 + (idx - 1) * 0.01, 0.1);
      whisker.rotation.z = Math.PI / 2 + side * tilt;
      whisker.rotation.y = side * -0.22;
      headGroup.add(whisker);
    });
  });

  const setPose = (mode: 'shell' | 'stand' | 'run', t = 0, preservePos = false) => {
    if (mode === 'shell') {
      if (!preservePos) {
        kittenGroup.position.set(0, 0.01, -0.01);
        kittenGroup.rotation.set(0, 0, 0);
      }
      torsoGroup.position.set(0, 0, 0);
      torsoGroup.rotation.set(0, 0, 0);
      headGroup.position.set(0, 0.195, 0.075);
      headGroup.rotation.set(0.05, Math.sin(t * 2) * 0.08, Math.sin(t * 1.4) * 0.04);

      // Front paws resting on front shell rim, back legs tucked neatly forward
      frontLeftLeg.rotation.set(-0.95, 0, 0.12);
      frontRightLeg.rotation.set(-0.95, 0, -0.12);
      backLeftLeg.rotation.set(-1.35, 0.25, 0.22);
      backRightLeg.rotation.set(-1.35, -0.25, -0.22);
      tailGroup.rotation.set(-0.4, -0.9 + Math.sin(t * 2.5) * 0.18, -0.35);
      return;
    }

    if (mode === 'stand') {
      const p = THREE.MathUtils.clamp(t, 0, 1);
      const ease = p * p * (3 - 2 * p);
      if (!preservePos) {
        kittenGroup.position.set(
          0,
          THREE.MathUtils.lerp(0.01, 0.035, ease),
          THREE.MathUtils.lerp(-0.01, 0.24, ease)
        );
        torsoGroup.position.set(0, Math.sin(ease * Math.PI) * 0.075, 0);
      } else {
        torsoGroup.position.set(0, 0, 0);
      }
      torsoGroup.rotation.set(0, 0, 0);
      headGroup.position.set(0, 0.195, 0.075);
      headGroup.rotation.set(-0.05, 0, 0);

      frontLeftLeg.rotation.set(
        THREE.MathUtils.lerp(-0.95, 0, ease),
        0,
        THREE.MathUtils.lerp(0.12, 0, ease)
      );
      frontRightLeg.rotation.set(
        THREE.MathUtils.lerp(-0.95, 0, ease),
        0,
        THREE.MathUtils.lerp(-0.12, 0, ease)
      );
      backLeftLeg.rotation.set(
        THREE.MathUtils.lerp(-1.35, 0, ease),
        THREE.MathUtils.lerp(0.25, 0, ease),
        THREE.MathUtils.lerp(0.22, 0, ease)
      );
      backRightLeg.rotation.set(
        THREE.MathUtils.lerp(-1.35, 0, ease),
        THREE.MathUtils.lerp(-0.25, 0, ease),
        THREE.MathUtils.lerp(-0.22, 0, ease)
      );
      tailGroup.rotation.set(
        THREE.MathUtils.lerp(-0.4, 0.15, ease),
        THREE.MathUtils.lerp(-0.9, 0, ease),
        THREE.MathUtils.lerp(-0.35, 0, ease)
      );
      return;
    }

    // 'run' — bounding 4-legged kitten gallop
    const gallop = t * 14;
    const boundY = Math.max(0, Math.sin(gallop)) * 0.095;
    const pitch = Math.cos(gallop) * 0.22;
    if (!preservePos) {
      kittenGroup.position.set(0, 0.035, 0.26);
    }
    torsoGroup.position.set(0, boundY, 0);
    torsoGroup.rotation.set(pitch, 0, 0);
    headGroup.position.set(0, 0.195, 0.075);
    headGroup.rotation.set(-pitch * 0.6, 0, Math.sin(gallop * 0.5) * 0.06);

    const frontSwing = Math.sin(gallop) * 0.72;
    const backSwing = -Math.sin(gallop + 0.35) * 0.78;
    frontLeftLeg.rotation.set(frontSwing, 0, 0);
    frontRightLeg.rotation.set(frontSwing * 0.9 + 0.18, 0, 0);
    backLeftLeg.rotation.set(backSwing, 0, 0);
    backRightLeg.rotation.set(backSwing * 0.9 - 0.18, 0, 0);
    tailGroup.rotation.set(-0.35 + Math.sin(gallop) * 0.25, Math.sin(gallop * 0.5) * 0.22, 0);
  };

  setPose('shell', 0);

  return {
    shellGroup,
    kittenGroup,
    torsoGroup,
    headGroup,
    tailGroup,
    frontLeftLeg,
    frontRightLeg,
    backLeftLeg,
    backRightLeg,
    setPose,
  };
}

/**
 * Studio rig adapter so Three.js Editor can preview Kitten sitting in shell, standing up,
 * and running away on all 4 legs.
 */
export function createKittenStudioAdapter(rig: KittenRigController) {
  let mode: 'shell' | 'stand' | 'run' = 'shell';
  let animSpeed = 1.0;
  let standTime = 0;
  let scrubPhase: number | null = null;
  const overrides = new Map<string, THREE.Euler>();

  const rigJoints: RigJointInfo[] = [
    {
      name: 'torso',
      label: 'Torso',
      group: rig.torsoGroup,
      defaultRotation: [0, 0, 0],
      min: [-1, -1, -1],
      max: [1, 1, 1],
    },
    {
      name: 'head',
      label: 'Head',
      group: rig.headGroup,
      defaultRotation: [0.05, 0, 0],
      min: [-0.8, -0.8, -0.5],
      max: [0.8, 0.8, 0.5],
    },
    {
      name: 'tail',
      label: 'Tail',
      group: rig.tailGroup,
      defaultRotation: [-0.4, -0.9, -0.35],
      min: [-1.2, -1.2, -1],
      max: [1, 1.2, 1],
    },
    {
      name: 'frontLeft',
      label: 'Front L Leg',
      group: rig.frontLeftLeg,
      defaultRotation: [-0.95, 0, 0.12],
      min: [-1.5, -0.5, -0.5],
      max: [1.5, 0.5, 0.5],
    },
    {
      name: 'frontRight',
      label: 'Front R Leg',
      group: rig.frontRightLeg,
      defaultRotation: [-0.95, 0, -0.12],
      min: [-1.5, -0.5, -0.5],
      max: [1.5, 0.5, 0.5],
    },
    {
      name: 'backLeft',
      label: 'Back L Leg',
      group: rig.backLeftLeg,
      defaultRotation: [-1.35, 0.25, 0.22],
      min: [-1.6, -0.5, -0.5],
      max: [1.5, 0.5, 0.5],
    },
    {
      name: 'backRight',
      label: 'Back R Leg',
      group: rig.backRightLeg,
      defaultRotation: [-1.35, -0.25, -0.22],
      min: [-1.6, -0.5, -0.5],
      max: [1.5, 0.5, 0.5],
    },
  ];

  const applyOverrides = () => {
    for (const j of rigJoints) {
      const ov = overrides.get(j.name);
      if (ov) j.group.rotation.copy(ov);
    }
  };

  return {
    update: (dt: number, totalTime: number) => {
      if (scrubPhase !== null) {
        applyOverrides();
        return;
      }
      if (mode === 'stand') {
        standTime = Math.min(1, standTime + dt * animSpeed * 2.2);
        rig.setPose('stand', standTime);
      } else if (mode === 'run') {
        rig.setPose('run', totalTime * animSpeed);
      } else {
        rig.setPose('shell', totalTime * animSpeed);
      }
      applyOverrides();
    },
    rig: {
      getRigJoints: () => rigJoints,
      setJointOverride: (name: string, euler: THREE.Euler) => {
        overrides.set(name, euler.clone());
        applyOverrides();
      },
      clearJointOverrides: () => {
        overrides.clear();
        mode = 'shell';
        rig.setPose('shell', 0);
      },
      setScrubPhase: (phase: number | null) => {
        scrubPhase = phase;
        if (phase === null) return;
        if (phase < 0.35) {
          rig.setPose('stand', phase / 0.35);
        } else {
          rig.setPose('run', (phase - 0.35) * 1.4);
        }
        applyOverrides();
      },
      triggerPreset: (preset: AnimationPreset) => {
        scrubPhase = null;
        if (preset === 'idle') {
          mode = 'shell';
        } else if (preset === 'wave' || preset === 'scratch') {
          mode = 'stand';
          standTime = 0;
        } else {
          mode = 'run';
        }
      },
      setAnimationSpeed: (speed: number) => {
        animSpeed = THREE.MathUtils.clamp(speed, 0.1, 4.0);
      },
      getAnimationSpeed: () => animSpeed,
      triggerPet: () => {
        scrubPhase = null;
        mode = mode === 'run' ? 'shell' : 'run';
      },
    },
  };
}
