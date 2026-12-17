import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';
import {
  createTaboonFurBumpTexture,
  createTaboonHeadFurTexture,
  createTaboonTorsoFurTexture,
} from '../../textures/taboonFurTexture';

export interface TaboonVolleyballAvatarHandle {
  group: THREE.Group;
  setKittenCount(count: number): void;
  triggerSwat(): void;
  update(dt: number, elapsedTime: number, targetX: number, velX: number): void;
}

/**
 * Lightweight third-person Taboon avatar for Beach Volleyball Pong:
 * - Faces -Z toward the net
 * - Velocity-based roll lean
 * - Swatting paw arcs on Power Spike
 * - Up to 5 rescued piggyback mini-kittens cheering along Taboon's back!
 */
export function buildTaboonVolleyballAvatar(): TaboonVolleyballAvatarHandle {
  const group = new THREE.Group();
  group.name = 'taboon_volleyball_avatar';

  const torsoMap = createTaboonTorsoFurTexture();
  const headMap = createTaboonHeadFurTexture();
  const furBumpMap = createTaboonFurBumpTexture();
  const bodyMat = new THREE.MeshStandardMaterial({
    map: torsoMap,
    bumpMap: furBumpMap,
    bumpScale: 0.008,
    roughness: 0.72,
  });
  const headMat = new THREE.MeshStandardMaterial({
    map: headMap,
    bumpMap: furBumpMap,
    bumpScale: 0.006,
    roughness: 0.7,
  });
  const pawMat = new THREE.MeshStandardMaterial({ color: '#faecd7', roughness: 0.75 });
  const earInnerMat = new THREE.MeshStandardMaterial({ color: '#fda4af', roughness: 0.65 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.2 });

  const tiltGroup = new THREE.Group();
  group.add(tiltGroup);

  const col = new GeometryBatchCollector();
  // Torso (aligned along Z facing -Z)
  col.add(new THREE.SphereGeometry(0.17, 12, 10), bodyMat, {
    position: [0, 0.24, 0],
    scale: [0.85, 0.9, 1.45],
  });
  // Head facing -Z
  col.add(new THREE.SphereGeometry(0.145, 12, 10), headMat, {
    position: [0, 0.42, -0.18],
    scale: [1.04, 0.92, 0.98],
  });
  // Ears
  for (const side of [-1, 1]) {
    col.add(new THREE.ConeGeometry(0.052, 0.11, 5), bodyMat, {
      position: [side * 0.095, 0.54, -0.17],
      rotation: [-0.12, 0, side * -0.22],
    });
    col.add(new THREE.ConeGeometry(0.03, 0.075, 4), earInnerMat, {
      position: [side * 0.095, 0.535, -0.185],
      rotation: [-0.12, 0, side * -0.22],
    });
    col.add(new THREE.SphereGeometry(0.02, 6, 5), eyeMat, {
      position: [side * 0.055, 0.43, -0.31],
    });
  }
  // Tail
  col.add(new THREE.CylinderGeometry(0.024, 0.032, 0.34, 7), bodyMat, {
    position: [0, 0.32, 0.26],
    rotation: [0.85, 0, 0],
  });
  col.build(tiltGroup, { namePrefix: 'vb_taboon' });

  // Animated swatting front paws
  const leftPaw = new THREE.Group();
  leftPaw.position.set(-0.11, 0.2, -0.18);
  const rightPaw = new THREE.Group();
  rightPaw.position.set(0.11, 0.2, -0.18);
  for (const [paw, s] of [
    [leftPaw, -1],
    [rightPaw, 1],
  ] as const) {
    const pCol = new GeometryBatchCollector();
    pCol.add(new THREE.CylinderGeometry(0.034, 0.038, 0.18, 7), bodyMat, {
      position: [0, -0.08, 0],
    });
    pCol.add(new THREE.SphereGeometry(0.044, 8, 6), pawMat, {
      position: [0, -0.16, -0.02],
      scale: [1.0, 0.72, 1.25],
    });
    pCol.build(paw, { namePrefix: `vb_paw_${s < 0 ? 'L' : 'R'}` });
    tiltGroup.add(paw);
  }

  // Up to 5 piggyback mini-kittens cheering on Taboon's back
  const kittenColors = ['#f59e0b', '#fb7185', '#38bdf8', '#a855f7', '#34d399'];
  const piggybackKittens: THREE.Group[] = [];
  const offsets: Array<[number, number, number]> = [
    [0, 0.41, -0.02],
    [-0.08, 0.39, 0.09],
    [0.08, 0.39, 0.09],
    [-0.05, 0.37, 0.19],
    [0.05, 0.37, 0.19],
  ];
  for (let i = 0; i < 5; i++) {
    const kGroup = new THREE.Group();
    kGroup.position.set(offsets[i][0], offsets[i][1], offsets[i][2]);
    kGroup.visible = false;
    const kCol = new GeometryBatchCollector();
    const kMat = new THREE.MeshStandardMaterial({ color: kittenColors[i], roughness: 0.7 });
    kCol.add(new THREE.SphereGeometry(0.046, 7, 6), kMat, { scale: [1, 0.85, 1.2] });
    kCol.add(new THREE.SphereGeometry(0.038, 7, 6), kMat, { position: [0, 0.05, -0.03] });
    kCol.add(new THREE.ConeGeometry(0.015, 0.032, 4), kMat, { position: [-0.022, 0.085, -0.03] });
    kCol.add(new THREE.ConeGeometry(0.015, 0.032, 4), kMat, { position: [0.022, 0.085, -0.03] });
    kCol.build(kGroup, { namePrefix: `vb_kitten_${i}`, castShadow: false });
    tiltGroup.add(kGroup);
    piggybackKittens.push(kGroup);
  }

  let swatTimer = 0;

  return {
    group,
    setKittenCount(count: number): void {
      const clamped = Math.max(0, Math.min(5, count));
      for (let i = 0; i < piggybackKittens.length; i++) {
        piggybackKittens[i].visible = i < clamped;
      }
    },
    triggerSwat(): void {
      swatTimer = 0.28;
    },
    update(dt: number, elapsedTime: number, targetX: number, velX: number): void {
      group.position.x = targetX;
      tiltGroup.rotation.z = THREE.MathUtils.lerp(
        tiltGroup.rotation.z,
        THREE.MathUtils.clamp(-velX * 0.065, -0.26, 0.26),
        1 - Math.exp(-14 * dt),
      );

      if (swatTimer > 0) {
        swatTimer = Math.max(0, swatTimer - dt);
        const p = 1 - swatTimer / 0.28;
        const arc = Math.sin(p * Math.PI);
        leftPaw.rotation.x = -arc * 1.35;
        rightPaw.rotation.x = -arc * 1.35;
        tiltGroup.position.y = arc * 0.14;
      } else {
        leftPaw.rotation.x = Math.sin(elapsedTime * 5) * 0.08;
        rightPaw.rotation.x = -Math.sin(elapsedTime * 5) * 0.08;
        tiltGroup.position.y = 0;
      }

      for (let i = 0; i < piggybackKittens.length; i++) {
        if (!piggybackKittens[i].visible) continue;
        piggybackKittens[i].position.y =
          offsets[i][1] + Math.abs(Math.sin(elapsedTime * 4.2 + i * 1.1)) * 0.028;
      }
    },
  };
}
