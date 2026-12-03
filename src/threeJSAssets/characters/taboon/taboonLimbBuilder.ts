import * as THREE from 'three';
import { attachHeroGlbUpgrade } from '../../shared/glbAssetLoader';
import { disposeObject3DResources } from '../../shared/resourceDisposer';
import { type TaboonMaterials } from './taboonMeshBuilder';

export interface BuiltTaboonPaw {
  paw: THREE.Group;
  toes: THREE.Group[];
  toePads: THREE.Mesh[];
  claws: THREE.Group[];
}

export interface BuiltTaboonHindLeg {
  upperGroup: THREE.Group;
  kneeGroup: THREE.Group;
  lowerGroup: THREE.Group;
  hockGroup: THREE.Group;
  metatarsus: THREE.Group;
}

function disposeGeometriesOnly(root: THREE.Object3D): void {
  const seen = new Set<THREE.BufferGeometry>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry && !seen.has(obj.geometry)) {
      seen.add(obj.geometry);
      obj.geometry.dispose();
    }
  });
}

/**
 * Builds an articulated feline paw (resting on y = 0) with cream sock, 4 sculpted toes,
 * pink metacarpal & toe-bean pads, and optionally extendable claws.
 * Progressively upgrades to the Cycles-baked Blender GLB (`taboon_paw.glb`) while
 * preserving shared TaboonMaterials and claw-extension scaling pivots.
 */
export function buildTaboonPawMesh(
  namePrefix: string,
  mats: TaboonMaterials,
  hasClaws: boolean
): BuiltTaboonPaw {
  const paw = new THREE.Group();
  paw.name = `${namePrefix}Paw`;

  const fallbackVisuals = new THREE.Group();
  fallbackVisuals.name = `${namePrefix}PawFallback`;
  paw.add(fallbackVisuals);

  const cuffGeo = new THREE.CylinderGeometry(0.032, 0.036, 0.034, 12);
  const cuff = new THREE.Mesh(cuffGeo, mats.creamMat);
  cuff.name = `${namePrefix}SockCuff`;
  cuff.position.set(0, 0.038, -0.004);
  fallbackVisuals.add(cuff);

  const bridgeGeo = new THREE.SphereGeometry(0.044, 14, 12);
  bridgeGeo.scale(1.06, 0.7, 1.24);
  const bridge = new THREE.Mesh(bridgeGeo, mats.creamMat);
  bridge.name = `${namePrefix}PawDome`;
  bridge.position.set(0, 0.024, 0.012);
  fallbackVisuals.add(bridge);

  const palmPadGeo = new THREE.SphereGeometry(0.022, 10, 8);
  palmPadGeo.scale(1.15, 0.32, 1.0);
  const palmPad = new THREE.Mesh(palmPadGeo, mats.pinkMat);
  palmPad.name = `${namePrefix}PalmPad`;
  palmPad.position.set(0, 0.005, 0.005);
  fallbackVisuals.add(palmPad);

  const toes: THREE.Group[] = [];
  const toePads: THREE.Mesh[] = [];
  const claws: THREE.Group[] = [];
  const proceduralToeMeshes: THREE.Mesh[] = [];
  const toeOffsets = [-0.027, -0.009, 0.009, 0.027];

  toeOffsets.forEach((tx, idx) => {
    const toeGroup = new THREE.Group();
    toeGroup.name = `${namePrefix}Toe_${idx + 1}`;
    const isInner = idx === 1 || idx === 2;
    toeGroup.position.set(tx, 0.015, 0.044 + (isInner ? 0.009 : 0));
    paw.add(toeGroup);
    toes.push(toeGroup);

    const toeGeo = new THREE.SphereGeometry(0.014, 10, 8);
    toeGeo.scale(0.82, 0.78, 1.25);
    const toeMesh = new THREE.Mesh(toeGeo, mats.creamMat);
    toeGroup.add(toeMesh);
    proceduralToeMeshes.push(toeMesh);

    const beanGeo = new THREE.SphereGeometry(0.009, 8, 6);
    beanGeo.scale(0.9, 0.42, 1.1);
    const bean = new THREE.Mesh(beanGeo, mats.pinkMat);
    bean.position.set(0, -0.008, 0.002);
    toeGroup.add(bean);
    toePads.push(bean);
    proceduralToeMeshes.push(bean);

    if (hasClaws) {
      const clawGroup = new THREE.Group();
      clawGroup.name = `${namePrefix}Claw_${idx + 1}`;
      const clawGeo = new THREE.ConeGeometry(0.0048, 0.024, 8);
      clawGeo.rotateX(Math.PI / 2.6);
      const claw = new THREE.Mesh(clawGeo, mats.clawMat);
      claw.position.set(0, 0.001, 0.014);
      clawGroup.add(claw);
      clawGroup.position.set(0, 0, 0.008);
      clawGroup.scale.setScalar(0.15);
      toeGroup.add(clawGroup);
      claws.push(clawGroup);
    }
  });

  attachHeroGlbUpgrade({
    id: 'taboon_paw',
    host: paw,
    castShadow: true,
    receiveShadow: true,
    onAttach: (loaded) => {
      // Dispose only procedural fallback geometries (TaboonMaterials are shared across limbs/torso)
      fallbackVisuals.parent?.remove(fallbackVisuals);
      disposeGeometriesOnly(fallbackVisuals);
      for (const m of proceduralToeMeshes) {
        m.parent?.remove(m);
        m.geometry.dispose();
      }

      const bodyNode = loaded.scene.getObjectByName('TaboonPawBody');
      if (bodyNode) {
        paw.add(bodyNode);
      } else {
        paw.add(loaded.scene);
      }

      // Wire sculpted sickle-curved Blender claws into existing claw scaling pivots (or dispose if unsheathed)
      for (let i = 0; i < 4; i++) {
        const clawNode = loaded.scene.getObjectByName(`Claw_${i + 1}`);
        if (!clawNode) continue;
        if (hasClaws && claws[i]) {
          const pivot = claws[i];
          disposeGeometriesOnly(pivot);
          pivot.clear();
          // Re-parent pivot directly onto paw at the sculpted claw socket so scale extends cleanly
          paw.add(pivot);
          pivot.position.copy(clawNode.position);
          pivot.quaternion.copy(clawNode.quaternion);
          clawNode.position.set(0, 0, 0);
          clawNode.quaternion.identity();
          pivot.add(clawNode);
        } else {
          clawNode.parent?.remove(clawNode);
          disposeObject3DResources(clawNode);
        }
      }
    },
  });

  return { paw, toes, toePads, claws };
}

/**
 * Builds a 2-bone front leg segment extending along local +Y from 0 to length.
 */
export function buildTaboonFrontLimbSegment(
  name: string,
  length: number,
  topRadius: number,
  bottomRadius: number,
  mats: TaboonMaterials
): THREE.Group {
  const group = new THREE.Group();
  group.name = name;

  const segGeo = new THREE.CylinderGeometry(topRadius, bottomRadius, length, 14);
  segGeo.translate(0, length * 0.5, 0);
  const mesh = new THREE.Mesh(segGeo, mats.limbMat);
  mesh.name = `${name}Mesh`;
  group.add(mesh);

  const jointCap = new THREE.Mesh(
    new THREE.SphereGeometry(bottomRadius * 1.02, 12, 10),
    mats.solidFurMat
  );
  jointCap.name = `${name}JointCap`;
  group.add(jointCap);

  return group;
}

/**
 * Builds a full 3-part feline hind leg: muscular haunch thigh -> knee -> shin -> hock -> metatarsus.
 */
export function buildTaboonHindLeg(
  namePrefix: string,
  side: -1 | 1,
  upperLen: number,
  lowerLen: number,
  mats: TaboonMaterials
): BuiltTaboonHindLeg {
  const upperGroup = new THREE.Group();
  upperGroup.name = `${namePrefix}Thigh`;

  const thighGeo = new THREE.CylinderGeometry(0.042, 0.066, upperLen, 14);
  thighGeo.translate(0, upperLen * 0.5, 0);
  const thighMesh = new THREE.Mesh(thighGeo, mats.limbMat);
  thighMesh.name = `${namePrefix}ThighMesh`;
  upperGroup.add(thighMesh);

  const haunchGeo = new THREE.SphereGeometry(0.068, 14, 12);
  haunchGeo.scale(0.78, 1.25, 1.08);
  const haunchMesh = new THREE.Mesh(haunchGeo, mats.torsoMat);
  haunchMesh.name = `${namePrefix}HaunchMuscle`;
  haunchMesh.position.set(side * 0.008, upperLen * 0.34, -0.022);
  upperGroup.add(haunchMesh);

  const hipCap = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 10), mats.solidFurMat);
  hipCap.name = `${namePrefix}HipCap`;
  upperGroup.add(hipCap);

  const kneeGroup = new THREE.Group();
  kneeGroup.name = `${namePrefix}Knee`;
  kneeGroup.position.set(0, upperLen, 0);
  kneeGroup.add(
    Object.assign(new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), mats.solidFurMat), {
      name: `${namePrefix}KneeCap`,
    })
  );
  upperGroup.add(kneeGroup);

  const lowerGroup = new THREE.Group();
  lowerGroup.name = `${namePrefix}Shin`;
  const shinGeo = new THREE.CylinderGeometry(0.027, 0.041, lowerLen, 14);
  shinGeo.translate(0, lowerLen * 0.5, 0);
  const shinMesh = new THREE.Mesh(shinGeo, mats.limbMat);
  shinMesh.name = `${namePrefix}ShinMesh`;
  lowerGroup.add(shinMesh);
  kneeGroup.add(lowerGroup);

  const hockGroup = new THREE.Group();
  hockGroup.name = `${namePrefix}Hock`;
  hockGroup.add(
    Object.assign(new THREE.Mesh(new THREE.SphereGeometry(0.027, 10, 10), mats.solidFurMat), {
      name: `${namePrefix}HockCap`,
    })
  );

  const metatarsus = new THREE.Group();
  metatarsus.name = `${namePrefix}Metatarsus`;
  const metaGeo = new THREE.CylinderGeometry(0.025, 0.029, 1.0, 12);
  metaGeo.translate(0, 0.5, 0);
  const metaMesh = new THREE.Mesh(metaGeo, mats.creamMat);
  metaMesh.name = `${namePrefix}MetatarsusMesh`;
  metatarsus.add(metaMesh);
  hockGroup.add(metatarsus);

  return { upperGroup, kneeGroup, lowerGroup, hockGroup, metatarsus };
}
