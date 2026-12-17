import * as THREE from 'three';
import { GeometryBatchCollector } from '../../shared/geometryBatcher';

export interface ArcingDolphinsHandle {
  group: THREE.Group;
  update(elapsedTime: number): void;
}

function buildSingleDolphinMesh(bodyMat: THREE.Material, bellyMat: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const col = new GeometryBatchCollector();

  // Streamlined torpedo body via LatheGeometry
  const profile = [
    new THREE.Vector2(0.01, -0.82),
    new THREE.Vector2(0.08, -0.58),
    new THREE.Vector2(0.18, -0.25),
    new THREE.Vector2(0.24, 0.08),
    new THREE.Vector2(0.21, 0.36),
    new THREE.Vector2(0.11, 0.56),
    new THREE.Vector2(0.055, 0.72),
    new THREE.Vector2(0.01, 0.79),
  ];
  const bodyGeo = new THREE.LatheGeometry(profile, 10);
  bodyGeo.rotateX(Math.PI / 2);
  col.add(bodyGeo, bodyMat, { castShadow: false, receiveShadow: false });

  // Pale cream belly patch
  col.add(new THREE.SphereGeometry(0.19, 8, 6), bellyMat, {
    position: [0, -0.09, 0.08],
    scale: [0.88, 0.52, 2.1],
    castShadow: false,
    receiveShadow: false,
  });

  // Swept dorsal fin
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.quadraticCurveTo(-0.08, 0.24, -0.22, 0.27);
  finShape.quadraticCurveTo(-0.14, 0.1, -0.18, 0);
  finShape.closePath();
  const dorsalGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.03, bevelEnabled: false });
  dorsalGeo.translate(0, 0, -0.015);
  dorsalGeo.rotateY(Math.PI / 2);
  col.add(dorsalGeo, bodyMat, { position: [0, 0.17, 0.05], castShadow: false });

  // Pectoral flippers & tail fluke
  for (const side of [-1, 1]) {
    col.add(new THREE.BoxGeometry(0.32, 0.03, 0.12), bodyMat, {
      position: [side * 0.22, -0.04, 0.12],
      rotation: [0.15, -side * 0.42, -side * 0.28],
      castShadow: false,
    });
    col.add(new THREE.BoxGeometry(0.24, 0.025, 0.12), bodyMat, {
      position: [side * 0.11, 0, -0.78],
      rotation: [0, side * 0.35, 0],
      castShadow: false,
    });
  }

  return col.build(group, { namePrefix: 'dolphin', castShadow: false, receiveShadow: false });
}

/**
 * Builds two distant bay dolphins that periodically leap in graceful parabolic arcs
 * across x in [-18, 18], z = -14 (#86). Strictly 4 draw calls total, hidden when submerged.
 */
export function buildArcingDolphins(): ArcingDolphinsHandle {
  const group = new THREE.Group();
  group.name = 'bay_arcing_dolphins';

  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#477694',
    roughness: 0.32,
    metalness: 0.08,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: '#e2f1f8',
    roughness: 0.38,
    metalness: 0.04,
  });

  const dolphins = [
    { mesh: buildSingleDolphinMesh(bodyMat, bellyMat), phaseOffset: 0, zOffset: -14.0 },
    { mesh: buildSingleDolphinMesh(bodyMat, bellyMat), phaseOffset: 0.42, zOffset: -15.6 },
  ];
  for (const d of dolphins) {
    d.mesh.scale.setScalar(1.25);
    group.add(d.mesh);
  }

  return {
    group,
    update(elapsedTime: number): void {
      const cycleSec = 14.0;
      for (let i = 0; i < dolphins.length; i++) {
        const d = dolphins[i];
        const raw = (elapsedTime / cycleSec + d.phaseOffset) % 1;
        // Leap active during first 24% of cycle, swimming peacefully submerged otherwise
        if (raw < 0.24) {
          const p = raw / 0.24;
          const baseX = Math.sin(elapsedTime * 0.07 + i * 2.1) * 14.0;
          const dir = i === 0 ? 1 : -1;
          const arcX = baseX + (p - 0.5) * 4.4 * dir;
          const arcY = -0.35 + Math.sin(p * Math.PI) * 1.95;
          const slope = Math.cos(p * Math.PI) * 0.85;

          d.mesh.visible = true;
          d.mesh.position.set(arcX, arcY, d.zOffset);
          d.mesh.rotation.set(-slope, dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0);
        } else {
          d.mesh.visible = false;
        }
      }
    },
  };
}
