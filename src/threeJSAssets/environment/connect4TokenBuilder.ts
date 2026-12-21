import * as THREE from 'three';
import { buildStarfishMesh } from './beachSceneryMeshes';

/**
 * Builds a dual-sided 3D Connect-4 beach medallion for either Taboon's coral-orange
 * Starfish pieces or Barnacle's emerald sea-glass Sand-Dollar pieces.
 */
export function buildConnect4TokenMesh(player: 'cat' | 'turtle'): THREE.Group {
  const token = new THREE.Group();

  if (player === 'cat') {
    const shellDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.132, 0.132, 0.056, 16),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 })
    );
    shellDisc.rotation.x = Math.PI / 2;
    token.add(shellDisc);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.128, 0.016, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42 })
    );
    token.add(rim);

    // Dual-sided sculpted orange starfish relief so it shines upright from front & back
    for (const faceZ of [-0.03, 0.03]) {
      const star = buildStarfishMesh(0xf97316);
      star.scale.setScalar(0.92);
      star.rotation.set(faceZ > 0 ? Math.PI / 2 : -Math.PI / 2, faceZ > 0 ? Math.PI : 0, 0);
      star.position.z = faceZ;
      token.add(star);
    }
  } else {
    const glassDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.132, 0.132, 0.056, 16),
      new THREE.MeshStandardMaterial({
        color: 0x0d9488,
        emissive: 0x0f766e,
        emissiveIntensity: 0.14,
        roughness: 0.28,
        metalness: 0.12,
      })
    );
    glassDisc.rotation.x = Math.PI / 2;
    token.add(glassDisc);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.128, 0.015, 8, 18),
      new THREE.MeshStandardMaterial({ color: 0x5eead4, roughness: 0.35 })
    );
    token.add(rim);

    const petalMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
    const petalGeo = new THREE.SphereGeometry(0.022, 8, 6);
    for (const faceZ of [-0.032, 0.032]) {
      const centerDot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), petalMat);
      centerDot.position.z = faceZ;
      token.add(centerDot);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const petal = new THREE.Mesh(petalGeo, petalMat);
        petal.scale.set(0.85, 1.55, 0.45);
        petal.position.set(Math.sin(a) * 0.052, Math.cos(a) * 0.052, faceZ);
        petal.rotation.z = -a;
        token.add(petal);
      }
    }
  }

  return token;
}
