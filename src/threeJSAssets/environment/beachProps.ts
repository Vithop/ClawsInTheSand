import * as THREE from 'three';
import { buildOctopusMesh } from '../characters/octopus/octopusMeshBuilder';
import { buildSharkMesh } from '../characters/shark/sharkMeshBuilder';
import { createStaticContactShadows } from './coastalEnvironmentMap';
import {
  buildBeachBallMesh,
  buildPalmTreeMesh,
  buildSandcastleMesh,
  buildSpiralConchMesh,
  buildStarfishMesh,
  buildVolleyballNetMesh,
} from './beachSceneryMeshes';

export {
  buildOctopusMesh,
  buildSharkMesh,
  buildVolleyballNetMesh,
  buildBeachBallMesh,
  buildPalmTreeMesh,
  buildSandcastleMesh,
  buildSpiralConchMesh,
  buildStarfishMesh,
};

export interface BeachPropsHandle {
  beachBall: THREE.Group;
  sandcastleFlag: THREE.Mesh;
  updateSandcastleMoat: (fill: number, time?: number) => void;
  sunDiscMesh: THREE.Mesh;
  sunDiscMat: THREE.MeshBasicMaterial;
  moonMesh: THREE.Mesh;
  moonMat: THREE.MeshBasicMaterial;
  starsMat: THREE.PointsMaterial;
  octopus: THREE.Group;
  shark: THREE.Group;
  volleyball: THREE.Group;
}

export const COVE_PALM_TREES: ReadonlyArray<readonly [number, number]> = [
  [-3.4, 2.8],
  [-5.6, 3.6],
  [3.4, 2.8],
  [5.6, 3.6],
];

/**
 * Populates the coastal cove with palm trees, a playful beach ball, turreted sandcastle
 * with gate & moat, pink starfish, spiral conches, water volleyball (octopus vs shark), and sky celestials.
 */
export function populateBeachProps(scene: THREE.Scene): BeachPropsHandle {
  // Palm Trees on the sandy beach behind the cat
  for (const [px, pz] of COVE_PALM_TREES) {
    addPalmTree(scene, px, pz);
  }

  // Decorative Pink Starfish & Sculpted Spiral Conches around the cat-sized sand board perimeter
  addStarfish(scene, -0.92, -0.26, 0xf472b6, 0.2);
  addStarfish(scene, 0.94, 0.16, 0xf9a8d4, -0.5);
  addStarfish(scene, -1.62, -1.52, 0xec4899, 0.9);
  addSpiralConch(scene, -0.88, 0.3, 0xfde68a, 0.4);
  addSpiralConch(scene, 0.88, -0.44, 0xfecdd3, -0.8);
  addSpiralConch(scene, -0.86, -0.62, 0xfdba74, 1.1);

  // Playground Beach Ball & Turreted Sandcastle with Gate & Tide-Filled Moat
  const beachBall = buildBeachBallMesh();
  beachBall.position.set(-1.18, 0.22, -1.04);
  scene.add(beachBall);

  const { castle, flagMesh, updateMoatFill } = buildSandcastleMesh();
  castle.position.set(1.24, 0, -1.18);
  castle.rotation.y = -0.35;
  scene.add(castle);

  // Single-draw-call instanced soft contact shadows grounding foreground beach props
  scene.add(
    createStaticContactShadows([
      { x: -1.18, z: -1.04, radiusX: 0.34, radiusZ: 0.32 }, // Beach ball
      { x: 1.24, z: -1.18, radiusX: 0.56, radiusZ: 0.56 }, // Sandcastle
      { x: -3.4, z: 2.8, radiusX: 0.9, radiusZ: 0.85 }, // Palm trees
      { x: -5.6, z: 3.6, radiusX: 0.9, radiusZ: 0.85 },
      { x: 3.4, z: 2.8, radiusX: 0.9, radiusZ: 0.85 },
      { x: 5.6, z: 3.6, radiusX: 0.9, radiusZ: 0.85 },
      { x: -0.92, z: -0.26, radiusX: 0.16 }, // Starfish & conches
      { x: 0.94, z: 0.16, radiusX: 0.16 },
      { x: -1.62, z: -1.52, radiusX: 0.16 },
      { x: -0.88, z: 0.3, radiusX: 0.14 },
      { x: 0.88, z: -0.44, radiusX: 0.14 },
      { x: -0.86, z: -0.62, radiusX: 0.14 },
    ])
  );

  // Horizon Sunset Sun Disc, Starlight Moon, and Twinkling Starfield
  const sunDiscMat = new THREE.MeshBasicMaterial({
    color: 0xfdba74,
    transparent: true,
    opacity: 0,
    fog: false,
  });
  const sunDiscMesh = new THREE.Mesh(new THREE.CircleGeometry(2.6, 32), sunDiscMat);
  sunDiscMesh.position.set(-4.5, 4.2, -32);
  sunDiscMesh.visible = false;
  scene.add(sunDiscMesh);

  const moonMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0,
    fog: false,
  });
  const moonMesh = new THREE.Mesh(new THREE.CircleGeometry(1.5, 28), moonMat);
  moonMesh.position.set(5.2, 6.2, -31);
  moonMesh.visible = false;
  scene.add(moonMesh);

  const starsMat = new THREE.PointsMaterial({
    color: 0xf0f9ff,
    size: 0.16,
    transparent: true,
    opacity: 0,
    fog: false,
    sizeAttenuation: true,
  });
  const stars = buildStarfieldPoints(starsMat);
  scene.add(stars);

  // Octopus & Shark playing beach volleyball in the shallow surf (offset off-center
  // so the net posts never sit directly behind Buster's head at x = 0)
  const courtX = -3.8;
  const courtZ = -5.2;
  const octopus = buildOctopusMesh();
  octopus.position.set(courtX - 1.9, 0.05, courtZ);
  scene.add(octopus);

  const shark = buildSharkMesh();
  shark.position.set(courtX + 1.9, 0.05, courtZ);
  scene.add(shark);

  const volleyballNet = buildVolleyballNetMesh();
  volleyballNet.position.set(courtX, 0, courtZ);
  scene.add(volleyballNet);

  const volleyball = buildBeachBallMesh();
  volleyball.scale.setScalar(0.9);
  volleyball.position.set(courtX, 1.2, courtZ);
  scene.add(volleyball);

  return {
    beachBall,
    sandcastleFlag: flagMesh,
    updateSandcastleMoat: updateMoatFill,
    sunDiscMesh,
    sunDiscMat,
    moonMesh,
    moonMat,
    starsMat,
    octopus,
    shark,
    volleyball,
  };
}

/**
 * Updates ambient motion for playground props, sandcastle moat fill, and sky celestials.
 */
export function updateBeachProps(
  props: BeachPropsHandle,
  totalTime: number,
  sunsetFactor: number,
  starlightFactor: number,
  ballBounceProgress = 0,
  moatFillLevel = 0
) {
  const bounceHop =
    ballBounceProgress > 0 ? Math.abs(Math.sin(ballBounceProgress * Math.PI * 2.5)) * 0.28 : 0;
  const spinBoost = ballBounceProgress > 0 ? Math.sin(ballBounceProgress * Math.PI) * 1.4 : 0;

  props.beachBall.rotation.z = Math.sin(totalTime * 1.1) * 0.12 + spinBoost;
  props.beachBall.rotation.x = Math.cos(totalTime * 0.9) * 0.08 + spinBoost * 0.5;
  props.beachBall.position.y = 0.22 + Math.abs(Math.sin(totalTime * 1.4)) * 0.025 + bounceHop;

  props.sandcastleFlag.rotation.y = Math.sin(totalTime * 4.5) * 0.22;
  props.updateSandcastleMoat(moatFillLevel, totalTime);

  props.sunDiscMat.opacity = sunsetFactor * 0.92;
  props.sunDiscMesh.visible = sunsetFactor > 0.02;
  props.sunDiscMesh.position.y = 3.2 + sunsetFactor * 1.2;

  props.moonMat.opacity = starlightFactor * 0.95;
  props.moonMesh.visible = starlightFactor > 0.02;

  const twinkle = 0.8 + Math.sin(totalTime * 2.2) * 0.2;
  props.starsMat.opacity = starlightFactor * 0.9 * twinkle;

  // Octopus vs Shark water volleyball rally (paused safely at Starlight night)
  const courtX = -3.8;
  const courtZ = -5.2;
  const daylightPlay = THREE.MathUtils.clamp(1 - starlightFactor * 1.45, 0, 1);

  if (daylightPlay > 0.02) {
    const rallyT = totalTime * 1.8;
    const activeBallX = courtX + Math.sin(rallyT) * 1.75;
    const activeBallY = 0.72 + Math.abs(Math.cos(rallyT)) * 1.1;
    const restBallX = courtX + 0.55;
    const restBallY = 0.21 + Math.sin(totalTime * 1.6) * 0.03;

    props.volleyball.position.set(
      THREE.MathUtils.lerp(restBallX, activeBallX, daylightPlay),
      THREE.MathUtils.lerp(restBallY, activeBallY, daylightPlay),
      courtZ + (1 - daylightPlay) * 0.45
    );
    props.volleyball.rotation.z -= 0.06 * daylightPlay;
    props.volleyball.rotation.x += 0.04 * daylightPlay;

    props.octopus.position.y = 0.05 + Math.max(0, -Math.sin(rallyT)) * 0.25 * daylightPlay;
    props.octopus.rotation.z = Math.sin(totalTime * 3.0) * 0.08 * daylightPlay;

    props.shark.position.y = 0.05 + Math.max(0, Math.sin(rallyT)) * 0.28 * daylightPlay;
    props.shark.rotation.z = Math.cos(totalTime * 2.6) * 0.07 * daylightPlay;
    props.shark.rotation.y = Math.sin(totalTime * 2.2) * 0.08 * daylightPlay;
  } else {
    // Starlight night: ball floats quietly beside the net; animals rest calmly in the surf
    props.volleyball.position.set(
      courtX + 0.55,
      0.21 + Math.sin(totalTime * 1.4) * 0.025,
      courtZ + 0.45
    );
    props.volleyball.rotation.z = Math.sin(totalTime * 0.8) * 0.08;
    props.octopus.position.y = 0.04 + Math.sin(totalTime * 1.3) * 0.025;
    props.octopus.rotation.z = Math.sin(totalTime * 1.2) * 0.03;
    props.shark.position.y = 0.04 + Math.sin(totalTime * 1.2 + 1.1) * 0.025;
    props.shark.rotation.z = Math.cos(totalTime * 1.1) * 0.03;
    props.shark.rotation.y = Math.sin(totalTime * 0.8) * 0.04;
  }
}

function addPalmTree(scene: THREE.Scene, x: number, z: number) {
  const tree = buildPalmTreeMesh(x > 0 ? 1 : -1);
  tree.position.set(x, 0, z);
  scene.add(tree);
}

function addStarfish(scene: THREE.Scene, x: number, z: number, color: number, rotY: number) {
  const star = buildStarfishMesh(color);
  star.position.set(x, 0.02, z);
  star.rotation.y = rotY;
  scene.add(star);
}

function addSpiralConch(scene: THREE.Scene, x: number, z: number, color: number, rotY: number) {
  const conch = buildSpiralConchMesh(color);
  conch.position.set(x, 0.032, z);
  conch.rotation.y = rotY;
  scene.add(conch);
}

function buildStarfieldPoints(starsMat: THREE.PointsMaterial): THREE.Points {
  const count = 140;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 44;
    positions[i * 3 + 1] = 3.5 + Math.random() * 14;
    positions[i * 3 + 2] = -22 - Math.random() * 14;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return new THREE.Points(geo, starsMat);
}
