import * as THREE from 'three';
import { GeometryBatchCollector } from '../shared/geometryBatcher';

export type BoardBorderStyle = 'none' | 'rope' | 'shells' | 'pebbles' | 'driftwood';

export interface BeachBallHandle {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  kick(impulseX?: number, impulseZ?: number, lift?: number): void;
  update(dt: number): void;
  reset(): void;
}

export interface CoveSandcastleHandle {
  group: THREE.Group;
  setLevel(level: 0 | 1 | 2 | 3): void;
  setMoatFill(level01: number): void;
  wiggle(): void;
  update(dt: number, elapsedTime: number): void;
}

export interface BoardBorderHandle {
  group: THREE.Group;
  setStyle(style: BoardBorderStyle): void;
}

/**
 * Interactive striped beach ball that bounces and rolls when clicked or paw-booped.
 */
export function buildInteractiveBeachBall(homePos: [number, number, number]): BeachBallHandle {
  const group = new THREE.Group();
  group.name = 'beach_ball';
  group.position.set(homePos[0], homePos[1], homePos[2]);

  const radius = 0.24;
  const ballRoot = new THREE.Group();
  group.add(ballRoot);

  const collector = new GeometryBatchCollector();
  const colors = ['#f43f5e', '#fef08a', '#38bdf8', '#ffffff', '#fb923c', '#ffffff'];
  const mats = colors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.28, metalness: 0.04 }),
  );
  const segAngle = (Math.PI * 2) / 6;

  for (let i = 0; i < 6; i++) {
    const wedge = new THREE.SphereGeometry(
      radius,
      8,
      12,
      i * segAngle,
      segAngle,
      0.14,
      Math.PI - 0.28,
    );
    collector.add(wedge, mats[i], { castShadow: true, receiveShadow: true });
  }
  const capMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 });
  collector.add(new THREE.SphereGeometry(radius * 0.24, 10, 6), capMat, {
    position: [0, radius * 0.94, 0],
  });
  collector.add(new THREE.SphereGeometry(radius * 0.24, 10, 6), capMat, {
    position: [0, -radius * 0.94, 0],
  });
  collector.build(ballRoot, { namePrefix: 'ball_panel' });

  // Zero-draw-call hit volume for raycasting
  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.25, 8, 6),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.name = 'beach_ball_hit';
  hitMesh.userData.interactiveType = 'beach_ball';
  group.add(hitMesh);

  const vel = new THREE.Vector3();
  const home = new THREE.Vector3(homePos[0], homePos[1], homePos[2]);

  return {
    group,
    hitMesh,
    kick(impulseX = (Math.random() - 0.5) * 1.4, impulseZ = -0.7, lift = 2.6): void {
      vel.set(impulseX, lift, impulseZ);
    },
    update(dt: number): void {
      if (vel.lengthSq() > 0.0001 || group.position.y > radius + 0.002) {
        vel.y -= 9.8 * dt;
        group.position.addScaledVector(vel, dt);

        if (group.position.y <= radius) {
          group.position.y = radius;
          if (Math.abs(vel.y) > 0.45) {
            vel.y = -vel.y * 0.56;
          } else {
            vel.y = 0;
          }
          vel.x *= Math.exp(-2.8 * dt);
          vel.z *= Math.exp(-2.8 * dt);
        }

        // Gentle elastic tether back toward cove if kicked far
        const dx = group.position.x - home.x;
        const dz = group.position.z - home.z;
        if (dx * dx + dz * dz > 3.2) {
          vel.x -= dx * 1.4 * dt;
          vel.z -= dz * 1.4 * dt;
        }

        ballRoot.rotation.x += (vel.z / radius) * dt;
        ballRoot.rotation.z -= (vel.x / radius) * dt;
      }
    },
    reset(): void {
      vel.set(0, 0, 0);
      group.position.copy(home);
      ballRoot.rotation.set(0, 0, 0);
    },
  };
}

/**
 * Cove Sandcastle at (1.24, 0, -1.18) with tide-filling moat (#17), fluttering pennant,
 * and upgradeable turrets (#54).
 */
export function buildCoveSandcastle(position: [number, number, number]): CoveSandcastleHandle {
  const group = new THREE.Group();
  group.name = 'cove_sandcastle';
  group.position.set(position[0], position[1], position[2]);

  const sandMat = new THREE.MeshStandardMaterial({ color: '#e6c283', roughness: 0.92 });
  const darkSandMat = new THREE.MeshStandardMaterial({ color: '#c49a5d', roughness: 0.94 });
  const flagMat = new THREE.MeshStandardMaterial({
    color: '#f43f5e',
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const stickMat = new THREE.MeshStandardMaterial({ color: '#7c532d', roughness: 0.88 });

  const baseCollector = new GeometryBatchCollector();
  // Central keep & 4 corner turrets
  baseCollector.add(new THREE.BoxGeometry(0.42, 0.34, 0.42), sandMat, { position: [0, 0.17, 0] });
  const corners: Array<[number, number]> = [
    [-0.22, -0.22],
    [0.22, -0.22],
    [-0.22, 0.22],
    [0.22, 0.22],
  ];
  for (const [cx, cz] of corners) {
    baseCollector.add(new THREE.CylinderGeometry(0.085, 0.1, 0.44, 8), sandMat, {
      position: [cx, 0.22, cz],
    });
    baseCollector.add(new THREE.ConeGeometry(0.098, 0.14, 8), darkSandMat, {
      position: [cx, 0.51, cz],
    });
  }
  // Arched doorway recess
  baseCollector.add(new THREE.BoxGeometry(0.11, 0.14, 0.04), darkSandMat, {
    position: [0, 0.07, 0.21],
  });
  // Flag pole
  baseCollector.add(new THREE.CylinderGeometry(0.01, 0.012, 0.32, 6), stickMat, {
    position: [0, 0.48, 0],
  });
  baseCollector.build(group, { namePrefix: 'sandcastle_base' });

  // Bonus upgrade turret group (visible at sandcastleLevel >= 1)
  const upgradeGroup = new THREE.Group();
  const upCol = new GeometryBatchCollector();
  upCol.add(new THREE.CylinderGeometry(0.11, 0.12, 0.24, 8), sandMat, { position: [0, 0.42, 0] });
  upCol.add(new THREE.ConeGeometry(0.13, 0.16, 8), darkSandMat, { position: [0, 0.62, 0] });
  upCol.build(upgradeGroup, { namePrefix: 'sandcastle_upgrade' });
  upgradeGroup.visible = false;
  group.add(upgradeGroup);

  // Fluttering pennant flag
  const flagGeo = new THREE.PlaneGeometry(0.18, 0.1);
  flagGeo.translate(0.09, 0, 0);
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(0, 0.58, 0);
  group.add(flagMesh);

  // Moat water ring (#17 Sandcastle Moat Tide Clock)
  const moatMat = new THREE.MeshStandardMaterial({
    color: '#22d3ee',
    roughness: 0.16,
    metalness: 0.05,
    transparent: true,
    opacity: 0.72,
  });
  const moatMesh = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.52, 24), moatMat);
  moatMesh.rotation.x = -Math.PI / 2;
  moatMesh.position.y = 0.012;
  group.add(moatMesh);

  let wiggleTimer = 0;

  return {
    group,
    setLevel(level: 0 | 1 | 2 | 3): void {
      upgradeGroup.visible = level >= 1;
      upgradeGroup.scale.setScalar(level >= 2 ? 1.15 : 1.0);
    },
    setMoatFill(level01: number): void {
      const clamped = THREE.MathUtils.clamp(level01, 0, 1);
      moatMesh.position.y = 0.004 + clamped * 0.022;
      moatMat.opacity = 0.25 + clamped * 0.55;
    },
    wiggle(): void {
      wiggleTimer = 0.45;
    },
    update(dt: number, elapsedTime: number): void {
      flagMesh.rotation.y = Math.sin(elapsedTime * 5.2) * 0.28 + 0.35;
      if (wiggleTimer > 0) {
        wiggleTimer = Math.max(0, wiggleTimer - dt);
        const s = Math.sin(wiggleTimer * 28) * wiggleTimer * 0.18;
        group.scale.set(1 + s, 1 - s * 0.7, 1 + s);
      } else {
        group.scale.set(1, 1, 1);
      }
    },
  };
}

/**
 * Builds a cute low-poly 5-arm coastal starfish mesh.
 */
export function buildStarfishMesh(color = '#f97316', scale = 1.0): THREE.Group {
  const collector = new GeometryBatchCollector();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.72 });
  collector.add(new THREE.SphereGeometry(0.055 * scale, 8, 6), mat, {
    position: [0, 0.016 * scale, 0],
    scale: [1, 0.38, 1],
  });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const armGeo = new THREE.ConeGeometry(0.036 * scale, 0.135 * scale, 6);
    armGeo.rotateX(Math.PI / 2);
    armGeo.scale(1, 0.44, 1);
    armGeo.translate(0, 0.016 * scale, 0.068 * scale);
    armGeo.rotateY(a);
    collector.add(armGeo, mat);
  }
  return collector.build(undefined, { namePrefix: 'starfish' });
}

/**
 * Builds a stylized spiral conch / beach shell mesh.
 */
export function buildSpiralShellMesh(color = '#fde68a', scale = 1.0): THREE.Group {
  const collector = new GeometryBatchCollector();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
  const innerMat = new THREE.MeshStandardMaterial({ color: '#fda4af', roughness: 0.6 });
  collector.add(new THREE.ConeGeometry(0.055 * scale, 0.14 * scale, 8), mat, {
    rotation: [0, 0, Math.PI / 2],
  });
  collector.add(new THREE.SphereGeometry(0.048 * scale, 8, 6), innerMat, {
    position: [-0.032 * scale, 0, 0],
    scale: [0.9, 0.8, 1.1],
  });
  return collector.build(undefined, { namePrefix: 'spiral_shell' });
}

/**
 * Builds customizable 3D sand board borders (#64) around the 1.24m x 1.24m board at (0, 0.02, -0.2).
 * Only the currently selected border style is visible (at most 1 draw call).
 */
export function buildBoardBorders(): BoardBorderHandle {
  const group = new THREE.Group();
  group.name = 'board_borders';
  group.position.set(0, 0.025, -0.2);

  const half = 0.65;
  const styles = new Map<BoardBorderStyle, THREE.Group>();

  // 1. Coiled Rope Border
  const ropeCol = new GeometryBatchCollector();
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#d6b482', roughness: 0.9 });
  const segLen = half * 2 + 0.06;
  ropeCol.add(new THREE.CylinderGeometry(0.024, 0.024, segLen, 8), ropeMat, {
    position: [0, 0.012, -half],
    rotation: [0, 0, Math.PI / 2],
  });
  ropeCol.add(new THREE.CylinderGeometry(0.024, 0.024, segLen, 8), ropeMat, {
    position: [0, 0.012, half],
    rotation: [0, 0, Math.PI / 2],
  });
  ropeCol.add(new THREE.CylinderGeometry(0.024, 0.024, segLen, 8), ropeMat, {
    position: [-half, 0.012, 0],
    rotation: [Math.PI / 2, 0, 0],
  });
  ropeCol.add(new THREE.CylinderGeometry(0.024, 0.024, segLen, 8), ropeMat, {
    position: [half, 0.012, 0],
    rotation: [Math.PI / 2, 0, 0],
  });
  styles.set('rope', ropeCol.build(undefined, { namePrefix: 'border_rope' }));

  // 2. Pastel Shells Border
  const shellCol = new GeometryBatchCollector();
  const shellMat = new THREE.MeshStandardMaterial({ color: '#fecdd3', roughness: 0.52 });
  for (let i = -3; i <= 3; i++) {
    const off = i * 0.2;
    for (const side of [-half, half]) {
      shellCol.add(new THREE.SphereGeometry(0.032, 7, 5), shellMat, {
        position: [off, 0.01, side],
        scale: [1.1, 0.55, 0.9],
      });
      shellCol.add(new THREE.SphereGeometry(0.032, 7, 5), shellMat, {
        position: [side, 0.01, off],
        scale: [0.9, 0.55, 1.1],
      });
    }
  }
  styles.set('shells', shellCol.build(undefined, { namePrefix: 'border_shells' }));

  // 3. Glowing Starlight Pebbles Border
  const pebCol = new GeometryBatchCollector();
  const pebMat = new THREE.MeshStandardMaterial({
    color: '#7dd3fc',
    emissive: '#0ea5e9',
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  for (let i = -3; i <= 3; i++) {
    const off = i * 0.2;
    for (const side of [-half, half]) {
      pebCol.add(new THREE.DodecahedronGeometry(0.028, 0), pebMat, {
        position: [off, 0.012, side],
        scale: [1.1, 0.6, 0.9],
      });
      pebCol.add(new THREE.DodecahedronGeometry(0.028, 0), pebMat, {
        position: [side, 0.012, off],
        scale: [0.9, 0.6, 1.1],
      });
    }
  }
  styles.set('pebbles', pebCol.build(undefined, { namePrefix: 'border_pebbles' }));

  // 4. Smooth Driftwood Border
  const woodCol = new GeometryBatchCollector();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#a88964', roughness: 0.88 });
  woodCol.add(new THREE.BoxGeometry(segLen, 0.04, 0.055), woodMat, { position: [0, 0.015, -half] });
  woodCol.add(new THREE.BoxGeometry(segLen, 0.04, 0.055), woodMat, { position: [0, 0.015, half] });
  woodCol.add(new THREE.BoxGeometry(0.055, 0.04, segLen), woodMat, { position: [-half, 0.015, 0] });
  woodCol.add(new THREE.BoxGeometry(0.055, 0.04, segLen), woodMat, { position: [half, 0.015, 0] });
  styles.set('driftwood', woodCol.build(undefined, { namePrefix: 'border_driftwood' }));

  for (const child of styles.values()) {
    child.visible = false;
    group.add(child);
  }

  return {
    group,
    setStyle(style: BoardBorderStyle): void {
      for (const [key, mesh] of styles.entries()) {
        mesh.visible = key === style;
      }
    },
  };
}
