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

export interface Connect4TargetOverlay {
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  centerDot: THREE.Mesh;
  dropGuide: THREE.Mesh;
  dropGuideMat: THREE.MeshBasicMaterial;
  setVisible: (visible: boolean) => void;
  updateTransform: (x: number, targetY: number, pulse?: number) => void;
}

/**
 * Builds the diegetic landing-slot indicator for 3D Connect-4: a pulsing ring,
 * crisp center crosshair dot, and vertical column drop beam from top beam to row.
 */
export function buildConnect4TargetOverlay(parent: THREE.Group): Connect4TargetOverlay {
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.105, 0.15, 24), ringMat);
  ring.position.set(0, 0.29, 0.06);
  ring.visible = false;
  parent.add(ring);

  const centerDotMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const centerDot = new THREE.Mesh(new THREE.CircleGeometry(0.036, 14), centerDotMat);
  centerDot.position.set(0, 0.29, 0.065);
  centerDot.visible = false;
  parent.add(centerDot);

  const dropGuideMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const dropGuide = new THREE.Mesh(new THREE.PlaneGeometry(0.072, 1), dropGuideMat);
  dropGuide.position.set(0, 1.15, 0.055);
  dropGuide.visible = false;
  parent.add(dropGuide);

  return {
    ring,
    ringMat,
    centerDot,
    dropGuide,
    dropGuideMat,
    setVisible(visible: boolean) {
      ring.visible = visible;
      centerDot.visible = visible;
      dropGuide.visible = visible;
    },
    updateTransform(x: number, targetY: number, pulse = 0.5) {
      ring.position.set(x, targetY, 0.06);
      ring.scale.setScalar(0.95 + pulse * 0.16);
      ringMat.opacity = 0.52 + pulse * 0.38;

      centerDot.position.set(x, targetY, 0.065);
      centerDot.scale.setScalar(0.9 + pulse * 0.22);
      centerDotMat.opacity = 0.72 + pulse * 0.26;

      const beamTop = 2.02;
      const beamBottom = Math.min(beamTop - 0.08, targetY + 0.125);
      const beamHeight = Math.max(0.08, beamTop - beamBottom);
      dropGuide.position.set(x, beamBottom + beamHeight * 0.5, 0.055);
      dropGuide.scale.set(1, beamHeight, 1);
      dropGuideMat.opacity = 0.16 + pulse * 0.12;
    },
  };
}
