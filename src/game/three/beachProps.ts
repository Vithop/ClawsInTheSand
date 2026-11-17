import * as THREE from 'three';
import {
  buildOctopusMesh,
  buildSharkMesh,
  buildVolleyballMesh,
  buildVolleyballNetMesh,
} from './beachSeaCreatures';
import {
  buildBeachBallMesh,
  buildPalmTreeMesh,
  buildSandcastleMesh,
  buildSpiralConchMesh,
  buildStarfishMesh,
  type ConchVariantOptions,
} from './beachSceneryMeshes';

export {
  buildOctopusMesh,
  buildSharkMesh,
  buildVolleyballMesh,
  buildVolleyballNetMesh,
  buildBeachBallMesh,
  buildPalmTreeMesh,
  buildSandcastleMesh,
  buildSpiralConchMesh,
  buildStarfishMesh,
  type ConchVariantOptions,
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

const CONCH_SCATTER_PRESETS: Array<{
  x: number;
  z: number;
  rotY: number;
  variant: ConchVariantOptions;
}> = [
  { x: -1.12, z: 0.38, rotY: 0.4, variant: { color: 0xfde68a, lipColor: 0xfecdd3, turns: 3.8, growthRate: 0.21, spireHeight: 0.145, scale: 1.05 } },
  { x: 1.14, z: -0.8, rotY: -0.8, variant: { color: 0xfecdd3, lipColor: 0xfda4af, turns: 4.3, growthRate: 0.19, spireHeight: 0.17, apertureRadius: 0.036, scale: 0.95 } },
  { x: -1.32, z: -0.95, rotY: 1.1, variant: { color: 0xfdba74, lipColor: 0xffedd5, turns: 3.4, growthRate: 0.24, spireHeight: 0.115, apertureRadius: 0.046, scale: 1.0 } },
  { x: -2.05, z: -0.42, rotY: -1.6, variant: { color: 0xfef3c7, lipColor: 0xf9a8d4, turns: 4.8, growthRate: 0.17, spireHeight: 0.19, apertureRadius: 0.032, ribAmp: 0.14, scale: 0.92 } },
  { x: 1.88, z: 0.55, rotY: 2.2, variant: { color: 0xfed7aa, lipColor: 0xfecdd3, turns: 3.6, growthRate: 0.22, spireHeight: 0.13, scale: 0.88 } },
  { x: -2.45, z: 1.35, rotY: 0.7, variant: { color: 0xfbcfe8, lipColor: 0xf472b6, turns: 4.1, growthRate: 0.2, spireHeight: 0.15, scale: 1.1 } },
  { x: 2.42, z: -1.78, rotY: -2.5, variant: { color: 0xfde68a, lipColor: 0xfdba74, turns: 3.5, growthRate: 0.23, spireHeight: 0.12, ribAmp: 0.15, scale: 0.85 } },
  { x: -1.68, z: -1.92, rotY: 1.85, variant: { color: 0xffe4e6, lipColor: 0xfb7185, turns: 4.6, growthRate: 0.18, spireHeight: 0.165, apertureRadius: 0.034, scale: 0.9 } },
  { x: 0.96, z: 0.94, rotY: -0.35, variant: { color: 0xfef08a, lipColor: 0xffedd5, turns: 3.9, growthRate: 0.21, spireHeight: 0.135, scale: 0.78 } },
  { x: 2.85, z: 1.45, rotY: 2.9, variant: { color: 0xfdba74, lipColor: 0xfecdd3, turns: 4.4, growthRate: 0.19, spireHeight: 0.16, scale: 1.05 } },
];

/**
 * Populates the coastal cove with palm trees, a playful beach ball, turreted sandcastle
 * with gate & moat, pink starfish, scattered logarithmic helico-spiral conches,
 * water volleyball (octopus vs shark), and sky celestials.
 */
export function populateBeachProps(scene: THREE.Scene): BeachPropsHandle {
  // Palm Trees on the sandy beach behind the cat
  addPalmTree(scene, -3.4, 2.8);
  addPalmTree(scene, -5.6, 3.6);
  addPalmTree(scene, 3.4, 2.8);
  addPalmTree(scene, 5.6, 3.6);

  // Decorative Pink Starfish & Varied Logarithmic Helico-Spiral Conches scattered across the beach
  addStarfish(scene, -1.16, -0.35, 0xf472b6, 0.2);
  addStarfish(scene, 1.18, 0.22, 0xf9a8d4, -0.5);
  addStarfish(scene, -1.95, -1.75, 0xec4899, 0.9);
  for (const item of CONCH_SCATTER_PRESETS) {
    addSpiralConch(scene, item.x, item.z, item.variant, item.rotY);
  }

  // Playground Beach Ball & Turreted Sandcastle with Gate & Tide-Filled Moat
  const beachBall = buildBeachBallMesh();
  beachBall.position.set(-1.38, 0.22, -1.25);
  scene.add(beachBall);

  const { castle, flagMesh, updateMoatFill } = buildSandcastleMesh();
  castle.position.set(1.48, 0, -1.42);
  castle.rotation.y = -0.35;
  scene.add(castle);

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

  // Octopus & Shark playing beach volleyball in the water
  const octopus = buildOctopusMesh();
  octopus.position.set(-2.2, 0.05, -5.2);
  scene.add(octopus);

  const shark = buildSharkMesh();
  shark.position.set(2.2, 0.05, -5.2);
  scene.add(shark);

  const volleyballNet = buildVolleyballNetMesh();
  volleyballNet.position.set(0, 0, -5.2);
  scene.add(volleyballNet);

  const volleyball = buildVolleyballMesh();
  volleyball.position.set(0, 1.2, -5.2);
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
  props.beachBall.position.y =
    0.22 + Math.abs(Math.sin(totalTime * 1.4)) * 0.025 + bounceHop;

  props.sandcastleFlag.rotation.y = Math.sin(totalTime * 4.5) * 0.22;
  props.updateSandcastleMoat(moatFillLevel, totalTime);

  props.sunDiscMat.opacity = sunsetFactor * 0.92;
  props.sunDiscMesh.visible = sunsetFactor > 0.02;
  props.sunDiscMesh.position.y = 3.2 + sunsetFactor * 1.2;

  props.moonMat.opacity = starlightFactor * 0.95;
  props.moonMesh.visible = starlightFactor > 0.02;

  const twinkle = 0.8 + Math.sin(totalTime * 2.2) * 0.2;
  props.starsMat.opacity = starlightFactor * 0.9 * twinkle;

  // Octopus vs Shark water volleyball rally
  const rallyT = totalTime * 1.8;
  const ballX = Math.sin(rallyT) * 2.0;
  const ballY = 0.75 + Math.abs(Math.cos(rallyT)) * 1.15;
  props.volleyball.position.set(ballX, ballY, -5.2);
  props.volleyball.rotation.z -= 0.06;
  props.volleyball.rotation.x += 0.04;

  props.octopus.position.y = 0.05 + Math.max(0, -Math.sin(rallyT)) * 0.25;
  props.octopus.rotation.z = Math.sin(totalTime * 3.0) * 0.08;

  props.shark.position.y = 0.05 + Math.max(0, Math.sin(rallyT)) * 0.28;
  props.shark.rotation.z = Math.cos(totalTime * 2.6) * 0.07;
  props.shark.rotation.y = Math.sin(totalTime * 2.2) * 0.08;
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

function addSpiralConch(
  scene: THREE.Scene,
  x: number,
  z: number,
  variant: ConchVariantOptions,
  rotY: number
) {
  const conch = buildSpiralConchMesh(variant);
  conch.position.set(x, 0.005, z);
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
