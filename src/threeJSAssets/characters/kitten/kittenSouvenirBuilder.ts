import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';

export type KittenPose = 'shell' | 'stand' | 'run';

export interface KittenSouvenirHandle {
  group: THREE.Group;
  shellCradle: THREE.Group;
  kittenGroup: THREE.Group;
  legs: [THREE.Group, THREE.Group, THREE.Group, THREE.Group];
  tail: THREE.Group;
  setPose(pose: KittenPose, phase?: number): void;
}

/**
 * Builds the adorable 4-legged beach kitten nested inside a separate pink-and-cream scallop shell
 * cradle, supporting 'shell' | 'stand' | 'run' poses (+ Calico rare variant #80).
 */
export function buildKittenSouvenir(isRareCalico = false): KittenSouvenirHandle {
  const group = new THREE.Group();
  group.name = isRareCalico ? 'souvenir_calico_kitten' : 'souvenir_kitten';

  // 1. Separate Scallop Shell Cradle
  const shellCradle = new THREE.Group();
  shellCradle.name = 'kitten_shell_cradle';
  const shellCol = new GeometryBatchCollector();
  const shellOuterMat = new THREE.MeshStandardMaterial({ color: '#fda4af', roughness: 0.45 });
  const shellInnerMat = new THREE.MeshStandardMaterial({ color: '#fff1f2', roughness: 0.35 });

  shellCol.add(
    new THREE.SphereGeometry(0.18, 14, 10, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48),
    shellOuterMat,
    { position: [0, 0.08, 0], scale: [1.15, 0.56, 1.08] },
  );
  shellCol.add(
    new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45),
    shellInnerMat,
    { position: [0, 0.088, 0], scale: [1.08, 0.5, 1.02] },
  );
  // Scallop hinge ridges
  for (let i = -2; i <= 2; i++) {
    shellCol.add(new THREE.CylinderGeometry(0.016, 0.022, 0.14, 6), shellOuterMat, {
      position: [i * 0.042, 0.02, -0.14],
      rotation: [Math.PI / 2 - 0.15, i * 0.12, 0],
    });
  }
  shellCol.build(shellCradle, { namePrefix: 'scallop_shell' });
  group.add(shellCradle);

  // 2. Separate 4-Legged Kitten
  const kittenGroup = new THREE.Group();
  kittenGroup.name = 'kitten_actor';
  kittenGroup.position.set(0, 0.065, 0);

  const furMat = new THREE.MeshStandardMaterial({
    color: isRareCalico ? '#fff7ed' : '#f6c27a',
    roughness: 0.78,
  });
  const patchMat = new THREE.MeshStandardMaterial({
    color: isRareCalico ? '#ea580c' : '#faecd7',
    roughness: 0.8,
  });
  const darkPatchMat = new THREE.MeshStandardMaterial({ color: '#374151', roughness: 0.8 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.12 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: '#fb7185', roughness: 0.45 });

  const bodyCol = new GeometryBatchCollector();
  // Round kitten body & head
  bodyCol.add(new THREE.SphereGeometry(0.085, 12, 10), furMat, {
    position: [0, 0.065, -0.015],
    scale: [0.95, 0.85, 1.25],
  });
  bodyCol.add(new THREE.SphereGeometry(0.075, 12, 10), furMat, {
    position: [0, 0.115, 0.082],
    scale: [1.06, 0.96, 0.96],
  });
  // Optional Calico patches
  if (isRareCalico) {
    bodyCol.add(new THREE.SphereGeometry(0.044, 8, 6), patchMat, {
      position: [0.042, 0.12, 0.095],
      scale: [0.85, 0.9, 0.85],
    });
    bodyCol.add(new THREE.SphereGeometry(0.048, 8, 6), darkPatchMat, {
      position: [-0.045, 0.085, -0.04],
      scale: [0.95, 0.85, 1.1],
    });
  } else {
    bodyCol.add(new THREE.SphereGeometry(0.045, 8, 6), patchMat, {
      position: [0, 0.07, 0.065],
      scale: [1.1, 0.95, 0.7],
    });
  }
  // Cute triangular kitten ears, dark button eyes, tiny pink nose
  for (const side of [-1, 1]) {
    bodyCol.add(new THREE.ConeGeometry(0.028, 0.056, 5), furMat, {
      position: [side * 0.046, 0.18, 0.075],
      rotation: [0, 0, -side * 0.25],
    });
    bodyCol.add(new THREE.ConeGeometry(0.016, 0.036, 4), pinkMat, {
      position: [side * 0.046, 0.175, 0.088],
      rotation: [0, 0, -side * 0.25],
    });
    bodyCol.add(new THREE.SphereGeometry(0.015, 8, 6), eyeMat, {
      position: [side * 0.032, 0.125, 0.145],
    });
  }
  bodyCol.add(new THREE.SphereGeometry(0.011, 6, 6), pinkMat, {
    position: [0, 0.105, 0.155],
  });
  bodyCol.build(kittenGroup, { namePrefix: 'kitten_body' });

  // Articulated tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.08, -0.11);
  const tailMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.018, 0.12, 6).translate(0, 0.06, 0),
    isRareCalico ? darkPatchMat : furMat,
  );
  tailMesh.rotation.x = -0.45;
  tail.add(tailMesh);
  kittenGroup.add(tail);

  // 4 articulated kitten legs
  const legCoords: Array<[number, number, number]> = [
    [-0.045, 0.04, 0.045],
    [0.045, 0.04, 0.045],
    [-0.045, 0.04, -0.065],
    [0.045, 0.04, -0.065],
  ];
  const legs = legCoords.map(([lx, ly, lz]) => {
    const leg = new THREE.Group();
    leg.position.set(lx, ly, lz);
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.016, 0.068, 6).translate(0, -0.03, 0),
      patchMat,
    );
    leg.add(m);
    kittenGroup.add(leg);
    return leg;
  }) as [THREE.Group, THREE.Group, THREE.Group, THREE.Group];

  group.add(kittenGroup);

  const setPose = (pose: KittenPose, phase = 0): void => {
    if (pose === 'shell') {
      kittenGroup.scale.set(1.06, 0.84, 0.92);
      for (const leg of legs) {
        leg.rotation.x = 1.25;
      }
      tail.rotation.set(0.3, Math.sin(phase * 3) * 0.25, 0);
    } else if (pose === 'stand') {
      kittenGroup.scale.set(1, 1, 1);
      for (const leg of legs) {
        leg.rotation.x = 0;
      }
      tail.rotation.set(-0.2, Math.sin(phase * 4.5) * 0.35, 0);
    } else {
      // Galloping run cycle
      kittenGroup.scale.set(1.02, 0.98 + Math.sin(phase * 2) * 0.06, 1.06);
      const frontSwing = Math.sin(phase) * 0.85;
      const backSwing = Math.sin(phase + Math.PI) * 0.85;
      legs[0].rotation.x = frontSwing;
      legs[1].rotation.x = frontSwing * 0.9;
      legs[2].rotation.x = backSwing;
      legs[3].rotation.x = backSwing * 0.9;
      tail.rotation.set(-0.45, Math.sin(phase * 1.4) * 0.45, 0);
    }
  };

  setPose('shell', 0);

  return { group, shellCradle, kittenGroup, legs, tail, setPose };
}
