import * as THREE from 'three';
import { type SouvenirType } from '../souvenirs';
import { DynamicSandBoardTexture } from './beachTextures';
import { type SandParticle3D } from './beachScene3D';

/**
 * Creates a reusable pool of 60 3D sand & sparkle particles.
 */
export function createParticlePool3D(scene: THREE.Scene): SandParticle3D[] {
  const particles: SandParticle3D[] = [];
  const geo = new THREE.SphereGeometry(0.018, 6, 6);
  const colors = [0xdfb872, 0xc99f57, 0xfde047, 0xfb7185, 0xffedd5];

  for (let i = 0; i < 60; i++) {
    const isSparkle = i % 5 === 2 || i % 5 === 3;
    const color = colors[i % colors.length];
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: isSparkle ? color : 0x000000,
      emissiveIntensity: isSparkle ? 0.45 : 0,
      roughness: isSparkle ? 0.35 : 0.75,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    scene.add(mesh);

    particles.push({
      mesh,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.6,
      active: false,
    });
  }
  return particles;
}

export function updateParticlePool3D(particles: SandParticle3D[], dt: number) {
  for (const p of particles) {
    if (!p.active) continue;
    p.life += dt;
    p.vy -= 4.2 * dt;
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y += p.vy * dt;
    p.mesh.position.z += p.vz * dt;

    const lifeRatio = Math.min(1, p.life / Math.max(p.maxLife, 0.01));
    p.mesh.scale.setScalar(Math.max(0.15, 1 - lifeRatio * 0.75));

    if (p.mesh.position.y < 0.015) {
      p.mesh.position.y = 0.015;
      p.vx *= 0.5;
      p.vz *= 0.5;
    }

    if (p.life >= p.maxLife) {
      p.active = false;
      p.mesh.visible = false;
    }
  }
}

/**
 * Creates the 3D sand board plane and 9 invisible raycast hitboxes.
 */
export function buildSandBoardMeshes(
  scene: THREE.Scene,
  boardTexture: DynamicSandBoardTexture,
  isSoftwareGl: boolean
): { boardPlane: THREE.Mesh; cellBoxes: THREE.Mesh[] } {
  const size = 1.85;
  const geo = new THREE.PlaneGeometry(size, size);
  const mat = new THREE.MeshStandardMaterial({
    map: boardTexture.texture,
    transparent: true,
    roughness: 0.95,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const boardPlane = new THREE.Mesh(geo, mat);
  boardPlane.rotation.x = -Math.PI / 2;
  boardPlane.position.set(0, 0.02, -0.2);
  boardPlane.receiveShadow = !isSoftwareGl;

  const cellBoxes: THREE.Mesh[] = [];
  const step =
    ((boardTexture.size - DynamicSandBoardTexture.PADDING * 2) / 3 / boardTexture.size) * size;
  const hitGeo = new THREE.BoxGeometry(step * 0.96, 0.1, step * 0.96);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  for (let i = 0; i < 9; i++) {
    const { x, y } = boardTexture.getCellCenter(i);
    const worldX = boardPlane.position.x + (x / boardTexture.size - 0.5) * size;
    const worldZ = boardPlane.position.z + (y / boardTexture.size - 0.5) * size;

    const box = new THREE.Mesh(hitGeo, hitMat);
    box.position.set(worldX, 0.05, worldZ);
    box.userData = { cellIndex: i };
    scene.add(box);
    cellBoxes.push(box);
  }

  return { boardPlane, cellBoxes };
}

/**
 * Creates the surging 3D ocean tide wave mesh.
 */
export function buildOceanTideWaveMesh(): THREE.Mesh {
  const waveGeo = new THREE.PlaneGeometry(12, 4, 32, 8);
  const waveMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    roughness: 0.1,
    metalness: 0.2,
  });
  const wave = new THREE.Mesh(waveGeo, waveMat);
  wave.rotation.x = -Math.PI / 2;
  wave.position.set(0, 0.06, -7);
  wave.visible = false;
  return wave;
}

/**
 * Populates a THREE.Group with the procedural 3D souvenir mesh for a given SouvenirType.
 */
export function populateSouvenirGroup(group: THREE.Group, type: SouvenirType) {
  group.clear();
  group.position.set(0, 0.15, -0.2);

  if (type === 'fish') {
    const fishBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.6 })
    );
    fishBody.scale.set(1.4, 0.65, 0.45);
    group.add(fishBody);

    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.3, 4),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3 })
    );
    tail.position.set(-0.35, 0, 0);
    tail.rotation.z = Math.PI / 2;
    group.add(tail);

    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x111827 })
    );
    eye.position.set(0.2, 0.05, 0.12);
    group.add(eye);
  } else if (type === 'kitten') {
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xffedd5, roughness: 0.4, metalness: 0.2 })
    );
    shell.scale.set(1.2, 0.5, 1.2);
    group.add(shell);

    const kittenHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.85 })
    );
    kittenHead.position.set(0, 0.12, 0);
    group.add(kittenHead);

    [-0.08, 0.08].forEach((kx) => {
      const kEar = new THREE.Mesh(
        new THREE.ConeGeometry(0.04, 0.08, 4),
        new THREE.MeshStandardMaterial({ color: 0xd97706 })
      );
      kEar.position.set(kx, 0.22, 0);
      group.add(kEar);
    });
  } else {
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.4, 8),
      new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.5 })
    );
    shaft.rotation.z = Math.PI / 2;
    group.add(shaft);

    [-0.2, 0.2].forEach((bx) => {
      [-0.05, 0.05].forEach((by) => {
        const knob = new THREE.Mesh(
          new THREE.SphereGeometry(0.065, 8, 8),
          new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.5 })
        );
        knob.position.set(bx, by, 0);
        group.add(knob);
      });
    });
  }
}
