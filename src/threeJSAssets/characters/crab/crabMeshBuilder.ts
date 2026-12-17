import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';

export interface BeachCrabHandle {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  triggerSnapHop(): void;
  update(dt: number, elapsedTime: number): void;
}

/**
 * Builds an animated 2-draw-call batched coastal beach crab with obstacle-avoiding
 * shoreline scuttle, eye stalks, waving claws, and playful double-hop reaction.
 */
export function buildBeachCrabMesh(scale = 1.0): THREE.Group {
  const group = new THREE.Group();
  group.name = 'beach_crab_mesh';

  const collector = new GeometryBatchCollector();
  const shellMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.22 });

  // Rounded crimson carapace
  collector.add(new THREE.SphereGeometry(0.11 * scale, 12, 8), shellMat, {
    position: [0, 0.065 * scale, 0],
    scale: [1.28, 0.56, 0.94],
  });

  // 2 stalked glossy eyes
  for (const side of [-1, 1]) {
    collector.add(
      new THREE.CylinderGeometry(0.011 * scale, 0.012 * scale, 0.052 * scale, 6),
      shellMat,
      {
        position: [side * 0.048 * scale, 0.115 * scale, 0.065 * scale],
      },
    );
    collector.add(new THREE.SphereGeometry(0.018 * scale, 8, 6), darkMat, {
      position: [side * 0.048 * scale, 0.145 * scale, 0.072 * scale],
    });

    // Front pincer arm + chunky claw
    collector.add(
      new THREE.CylinderGeometry(0.016 * scale, 0.02 * scale, 0.095 * scale, 6),
      shellMat,
      {
        position: [side * 0.125 * scale, 0.08 * scale, 0.085 * scale],
        rotation: [0.4, side * -0.45, side * -0.5],
      },
    );
    collector.add(new THREE.SphereGeometry(0.042 * scale, 8, 6), shellMat, {
      position: [side * 0.15 * scale, 0.095 * scale, 0.135 * scale],
      scale: [0.95, 0.72, 1.35],
    });

    // 3 articulated scuttling legs per side
    for (let l = 0; l < 3; l++) {
      const zOff = (l - 1) * 0.052 * scale;
      collector.add(
        new THREE.CylinderGeometry(0.008 * scale, 0.011 * scale, 0.11 * scale, 5),
        shellMat,
        {
          position: [side * 0.145 * scale, 0.045 * scale, zOff],
          rotation: [0, 0, side * 0.95],
        },
      );
    }
  }

  collector.build(group, { namePrefix: 'crab_part' });
  return group;
}

export function createRoamingBeachCrab(startPos: [number, number, number]): BeachCrabHandle {
  const group = new THREE.Group();
  group.name = 'roaming_beach_crab';
  group.position.set(startPos[0], startPos[1], startPos[2]);

  const mesh = buildBeachCrabMesh(1.0);
  group.add(mesh);

  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 8, 6),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitMesh.name = 'beach_crab_hit';
  hitMesh.position.y = 0.09;
  hitMesh.userData.interactiveType = 'crab';
  group.add(hitMesh);

  let dirX = 1;
  let hopTimer = 0;
  let pauseTimer = 0.8;

  return {
    group,
    hitMesh,
    triggerSnapHop(): void {
      hopTimer = 0.56;
      dirX = -dirX;
    },
    update(dt: number, elapsedTime: number): void {
      if (hopTimer > 0) {
        hopTimer = Math.max(0, hopTimer - dt);
        // Double-hop joyful snap
        const phase = (1 - hopTimer / 0.56) * Math.PI * 2;
        mesh.position.y = Math.abs(Math.sin(phase)) * 0.16;
        mesh.rotation.z = Math.sin(phase * 2) * 0.24;
        return;
      }

      mesh.position.y = 0;
      if (pauseTimer > 0) {
        pauseTimer -= dt;
        mesh.rotation.z = Math.sin(elapsedTime * 3) * 0.04;
        return;
      }

      // Sideways shoreline scuttle avoiding the 3x3 board & sandcastle
      const speed = 0.58;
      group.position.x += dirX * speed * dt;
      mesh.rotation.z = Math.sin(elapsedTime * 18) * 0.12;
      mesh.rotation.y = Math.sin(elapsedTime * 9) * 0.06;

      if (group.position.x > 2.65) {
        group.position.x = 2.65;
        dirX = -1;
        pauseTimer = 1.2;
      } else if (group.position.x < -2.45) {
        group.position.x = -2.45;
        dirX = 1;
        pauseTimer = 1.4;
      }
    },
  };
}
