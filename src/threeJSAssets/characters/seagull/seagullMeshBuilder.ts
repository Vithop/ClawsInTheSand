import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';

export interface SoaringGullRig {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  orbitRadius: number;
  orbitSpeed: number;
  baseHeight: number;
  centerX: number;
  centerZ: number;
  phase: number;
}

export interface SeagullFlockHandle {
  group: THREE.Group;
  update(elapsedTime: number): void;
}

/**
 * Builds a stylized low-poly coastal seagull with articulated flapping wings.
 */
export function buildSeagullMesh(scale = 1.0): {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
} {
  const group = new THREE.Group();
  group.name = 'seagull';

  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 });
  const grayMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.72 });
  const beakMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.5 });

  const bodyCol = new GeometryBatchCollector();
  bodyCol.add(new THREE.SphereGeometry(0.11 * scale, 10, 8), whiteMat, {
    scale: [0.85, 0.8, 1.85],
  });
  bodyCol.add(new THREE.SphereGeometry(0.075 * scale, 8, 8), whiteMat, {
    position: [0, 0.06 * scale, 0.19 * scale],
  });
  bodyCol.add(new THREE.ConeGeometry(0.024 * scale, 0.09 * scale, 6), beakMat, {
    position: [0, 0.055 * scale, 0.28 * scale],
    rotation: [Math.PI / 2, 0, 0],
  });
  bodyCol.add(new THREE.BoxGeometry(0.12 * scale, 0.02 * scale, 0.14 * scale), grayMat, {
    position: [0, 0.01 * scale, -0.22 * scale],
  });
  bodyCol.build(group, { namePrefix: 'gull_body', castShadow: false, receiveShadow: false });

  const makeWing = (side: -1 | 1): THREE.Group => {
    const wing = new THREE.Group();
    wing.position.set(side * 0.06 * scale, 0.03 * scale, 0);
    const wingCol = new GeometryBatchCollector();
    wingCol.add(new THREE.BoxGeometry(0.26 * scale, 0.022 * scale, 0.13 * scale), whiteMat, {
      position: [side * 0.13 * scale, 0, 0],
    });
    wingCol.add(new THREE.BoxGeometry(0.22 * scale, 0.018 * scale, 0.095 * scale), grayMat, {
      position: [side * 0.34 * scale, -0.01 * scale, -0.02 * scale],
      rotation: [0, side * -0.18, 0],
    });
    wingCol.build(wing, { namePrefix: `gull_wing_${side < 0 ? 'L' : 'R'}`, castShadow: false });
    return wing;
  };

  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);
  group.add(leftWing, rightWing);

  return { group, leftWing, rightWing };
}

/**
 * Creates a small flock of 3 soaring coastal seagulls circling high above the sunlit surf.
 */
export function createSoaringSeagullFlock(): SeagullFlockHandle {
  const group = new THREE.Group();
  group.name = 'soaring_seagull_flock';

  const specs = [
    { cx: -3.5, cz: -10.5, r: 5.8, y: 4.4, speed: 0.34, phase: 0, scale: 1.0 },
    { cx: 4.2, cz: -13.0, r: 7.2, y: 5.2, speed: -0.28, phase: 2.1, scale: 0.92 },
    { cx: 0.4, cz: -16.5, r: 9.0, y: 6.1, speed: 0.24, phase: 4.3, scale: 1.08 },
  ];

  const gulls: SoaringGullRig[] = specs.map((s) => {
    const built = buildSeagullMesh(s.scale);
    group.add(built.group);
    return {
      ...built,
      orbitRadius: s.r,
      orbitSpeed: s.speed,
      baseHeight: s.y,
      centerX: s.cx,
      centerZ: s.cz,
      phase: s.phase,
    };
  });

  return {
    group,
    update(elapsedTime: number): void {
      for (const g of gulls) {
        const a = elapsedTime * g.orbitSpeed + g.phase;
        const x = g.centerX + Math.cos(a) * g.orbitRadius;
        const z = g.centerZ + Math.sin(a) * g.orbitRadius * 0.55;
        const y = g.baseHeight + Math.sin(elapsedTime * 1.1 + g.phase) * 0.38;
        g.group.position.set(x, y, z);

        // Face forward along elliptical tangent
        const dx = -Math.sin(a) * g.orbitSpeed * g.orbitRadius;
        const dz = Math.cos(a) * g.orbitSpeed * g.orbitRadius * 0.55;
        g.group.rotation.y = Math.atan2(dx, dz);
        g.group.rotation.z = g.orbitSpeed > 0 ? -0.18 : 0.18;

        // Occasional glide interspersed with graceful wing flaps
        const flapCycle = Math.sin(elapsedTime * 0.9 + g.phase) > -0.25 ? 1 : 0.15;
        const flap = Math.sin(elapsedTime * 6.8 + g.phase * 2) * 0.48 * flapCycle;
        g.leftWing.rotation.z = flap;
        g.rightWing.rotation.z = -flap;
      }
    },
  };
}
