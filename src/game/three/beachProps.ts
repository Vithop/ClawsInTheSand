import * as THREE from 'three';
import { buildOctopusMesh, buildSharkMesh, buildVolleyballNetMesh } from './beachSeaCreatures';
import {
  buildBeachBallMesh,
  buildPalmTreeMesh,
  buildSandcastleMesh,
  buildSpiralConchMesh,
  buildStarfishMesh,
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

export interface VolleyballOverride {
  ballPos: THREE.Vector3;
  octopusY?: number;
  sharkY?: number;
}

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
  volleyballNet: THREE.Group;
  setVolleyballOverride: (override: VolleyballOverride | null) => void;
}

const VOLLEYBALL_CENTER_X = -7.8;
const VOLLEYBALL_CENTER_Z = -4.6;

/**
 * Populates the coastal cove with palm trees, a playful beach ball, turreted sandcastle
 * with gate & moat, pink starfish, spiral conches, water volleyball (octopus vs shark), and sky celestials.
 */
export function populateBeachProps(scene: THREE.Scene): BeachPropsHandle {
  // Palm Trees on the sandy beach behind the cat
  addPalmTree(scene, -3.4, 2.8);
  addPalmTree(scene, -5.6, 3.6);
  addPalmTree(scene, 3.4, 2.8);
  addPalmTree(scene, 5.6, 3.6);

  // Decorative Pink Starfish & Sculpted Spiral Conches around the sand board perimeter
  addStarfish(scene, -1.16, -0.35, 0xf472b6, 0.2);
  addStarfish(scene, 1.18, 0.22, 0xf9a8d4, -0.5);
  addStarfish(scene, -1.95, -1.75, 0xec4899, 0.9);
  addSpiralConch(scene, -1.12, 0.38, 0xfde68a, 0.4);
  addSpiralConch(scene, 1.14, -0.8, 0xfecdd3, -0.8);
  addSpiralConch(scene, -1.32, -0.95, 0xfdba74, 1.1);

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

  // Octopus (Inky) & Shark (Chompers) playing beach volleyball at Surf Realm (-7.8, 0, -4.6)
  const octopus = buildOctopusMesh();
  octopus.position.set(VOLLEYBALL_CENTER_X - 1.9, 0.05, VOLLEYBALL_CENTER_Z);
  scene.add(octopus);

  const shark = buildSharkMesh();
  shark.position.set(VOLLEYBALL_CENTER_X + 1.9, 0.05, VOLLEYBALL_CENTER_Z);
  scene.add(shark);

  const volleyballNet = buildVolleyballNetMesh();
  volleyballNet.position.set(VOLLEYBALL_CENTER_X, 0, VOLLEYBALL_CENTER_Z);
  scene.add(volleyballNet);

  const volleyball = buildBeachBallMesh();
  volleyball.scale.setScalar(0.9);
  volleyball.position.set(VOLLEYBALL_CENTER_X, 1.2, VOLLEYBALL_CENTER_Z);
  scene.add(volleyball);

  let activeOverride: VolleyballOverride | null = null;
  const setVolleyballOverride = (override: VolleyballOverride | null) => {
    activeOverride = override;
  };
  volleyball.userData.getOverride = () => activeOverride;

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
    volleyballNet,
    setVolleyballOverride,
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

  const override = (props.volleyball.userData.getOverride as (() => VolleyballOverride | null) | undefined)?.();
  if (override) {
    props.volleyball.position.copy(override.ballPos);
    props.volleyball.rotation.z -= 0.08;
    props.volleyball.rotation.x += 0.05;
    props.octopus.position.y = override.octopusY ?? 0.05;
    props.shark.position.y = override.sharkY ?? 0.05;
    return;
  }

  // Idle Octopus vs Shark water volleyball rally
  const rallyT = totalTime * 1.8;
  const ballX = VOLLEYBALL_CENTER_X + Math.sin(rallyT) * 1.8;
  const ballY = 0.75 + Math.abs(Math.cos(rallyT)) * 1.15;
  props.volleyball.position.set(ballX, ballY, VOLLEYBALL_CENTER_Z);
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
