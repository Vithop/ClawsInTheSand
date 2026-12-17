import * as THREE from 'three';
import { buildBeachCrabMesh } from '../characters/crab/crabMeshBuilder';
import { buildPipMouse } from '../characters/mouse/mouseMeshBuilder';
import { buildOctopusCharacter } from '../characters/octopus/octopusMeshBuilder';
import { buildSammySeal } from '../characters/seal/sealMeshBuilder';
import { buildSeagullMesh } from '../characters/seagull/seagullMeshBuilder';
import { buildSharkCharacter } from '../characters/shark/sharkMeshBuilder';
import { buildBarnacleTurtle } from '../characters/turtle/turtleCharacter';
import { GeometryBatchCollector } from '../shared/geometryBatcher';

export interface IslandCastHandle {
  group: THREE.Group;
  update(elapsedTime: number): void;
}

/**
 * Builds and animates the 4 in-world Realm Guardians (Pinchy, Sammy & Pip, Captain Squawk, Barnacle)
 * plus the offshore Shark & Octopus water-edge volleyball rally (#53).
 * (Buster is already the core 5th Guardian at the Sand Board.)
 */
export function buildIslandCast(): IslandCastHandle {
  const group = new THREE.Group();
  group.name = 'island_realm_cast';

  // 1. Pinchy the Castle Crab at (5.08, 0.08, 2.75)
  const pinchy = buildBeachCrabMesh(1.45);
  pinchy.position.set(5.08, 0.04, 2.75);
  pinchy.rotation.y = 0.42;
  group.add(pinchy);

  // 2. Sammy & Pip at Surf Court (-12.5, 0, -2.05) & (-10.5, 0, -1.95)
  const sammy = buildSammySeal(1.0);
  sammy.group.position.set(-12.5, 0, -2.05);
  sammy.group.rotation.y = 0.25;
  group.add(sammy.group);

  const pip = buildPipMouse(1.05);
  pip.group.position.set(-10.5, 0, -1.95);
  pip.group.rotation.y = -0.25;
  group.add(pip.group);

  // 3. Captain Squawk perched at (-13.4, 0.85, 5.35) with tricorn pirate hat
  const squawk = buildSeagullMesh(1.15);
  squawk.group.position.set(-13.4, 0.85, 5.35);
  squawk.group.rotation.y = 0.55;
  const hatCol = new GeometryBatchCollector();
  const hatMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.72 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.4 });
  hatCol.add(new THREE.CylinderGeometry(0.11, 0.13, 0.06, 3), hatMat, {
    position: [0, 0.145, 0.21],
    rotation: [0.1, Math.PI / 3, 0],
  });
  hatCol.add(new THREE.CylinderGeometry(0.065, 0.08, 0.06, 8), hatMat, {
    position: [0, 0.175, 0.21],
  });
  hatCol.add(new THREE.TorusGeometry(0.072, 0.012, 6, 12), trimMat, {
    position: [0, 0.155, 0.21],
    rotation: [Math.PI / 2, 0, 0],
  });
  hatCol.build(squawk.group, { namePrefix: 'squawk_tricorn', castShadow: false });
  group.add(squawk.group);

  // 4. Barnacle the Ancient Sea Turtle at (15.75, 0, 4.25)
  const barnacle = buildBarnacleTurtle(1.02);
  barnacle.group.position.set(15.75, 0, 4.25);
  barnacle.group.rotation.y = -0.58;
  group.add(barnacle.group);

  // 5. Offshore Shark & Octopus water-edge volleyball rally
  const shark = buildSharkCharacter(0.88);
  shark.group.position.set(-3.8, 0.18, -4.9);
  shark.group.rotation.y = -Math.PI * 0.45;
  group.add(shark.group);

  const octo = buildOctopusCharacter(0.88);
  octo.group.position.set(-5.8, 0.18, -5.1);
  octo.group.rotation.y = Math.PI * 0.45;
  group.add(octo.group);

  // Rally ball arcing between Shark and Octopus
  const rallyBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#fb7185', roughness: 0.35 }),
  );
  rallyBall.name = 'offshore_rally_ball';
  group.add(rallyBall);

  return {
    group,
    update(elapsedTime: number): void {
      pinchy.position.y = 0.04 + Math.abs(Math.sin(elapsedTime * 3.1)) * 0.025;
      pinchy.rotation.y = 0.42 + Math.sin(elapsedTime * 1.4) * 0.16;

      sammy.update(elapsedTime);
      pip.update(elapsedTime);

      squawk.group.position.y = 0.85 + Math.sin(elapsedTime * 2.1) * 0.02;
      squawk.leftWing.rotation.z = Math.sin(elapsedTime * 3.4) * 0.12 - 0.15;
      squawk.rightWing.rotation.z = -Math.sin(elapsedTime * 3.4) * 0.12 + 0.15;

      barnacle.update(elapsedTime);

      shark.update(elapsedTime);
      shark.group.position.y = 0.18 + Math.sin(elapsedTime * 2.1 + 1.2) * 0.05;
      octo.update(elapsedTime);
      octo.group.position.y = 0.18 + Math.sin(elapsedTime * 2.2) * 0.05;

      const rallyPhase = (elapsedTime * 0.72) % 2;
      const p = rallyPhase <= 1 ? rallyPhase : 2 - rallyPhase;
      rallyBall.position.set(
        THREE.MathUtils.lerp(-3.85, -5.75, p),
        0.58 + Math.sin(p * Math.PI) * 1.25,
        THREE.MathUtils.lerp(-4.9, -5.1, p),
      );
      rallyBall.rotation.z = elapsedTime * 3.2;
    },
  };
}
