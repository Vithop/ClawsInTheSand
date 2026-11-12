import * as THREE from 'three';
import { type SouvenirType } from '../souvenirs';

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
