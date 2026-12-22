import * as THREE from 'three';
import { buildOctopusMesh } from '../characters/octopus/octopusMeshBuilder';
import { buildSharkMesh } from '../characters/shark/sharkMeshBuilder';
import { freezeStaticTransform } from '../shared/geometryBatcher';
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
  stars: THREE.Points;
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

  // Horizon Sunset Sun Disc, Starlight Moon, and Twinkling Starfield
  // Positioned cleanly in upper coastal sky visible unclipped in both Board & FP cameras
  // Single vertex-alpha radial gradient mesh per celestial body saves 1 draw call vs 2-mesh halo
  const sunDiscMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const sunDiscMesh = new THREE.Mesh(
    buildCelestialGlowGeometry(1.05, 1.85, 0xfdba74, 0xfef08a, 32),
    sunDiscMat
  );
  sunDiscMesh.position.set(-5.2, 1.2, -32);
  sunDiscMesh.visible = false;
  scene.add(sunDiscMesh);

  const moonMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const moonMesh = new THREE.Mesh(
    buildCelestialGlowGeometry(0.9, 1.6, 0xe0f2fe, 0xbae6fd, 28),
    moonMat
  );
  moonMesh.position.set(5.4, 1.38, -31);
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
  stars.visible = false;
  scene.add(stars);
  freezeStaticTransform(stars);

  // Octopus & Shark playing beach volleyball in the shallow surf (framed unclipped
  // inside Board left horizon and safely clear of Buster at x = 0)
  const courtX = -3.15;
  const courtZ = -5.6;
  const octopus = buildOctopusMesh();
  octopus.position.set(courtX - 1.45, 0.05, courtZ);
  octopus.scale.setScalar(0.76);
  scene.add(octopus);

  const shark = buildSharkMesh();
  shark.position.set(courtX + 1.45, 0.05, courtZ);
  shark.scale.setScalar(0.85);
  scene.add(shark);

  const volleyballNet = buildVolleyballNetMesh();
  volleyballNet.position.set(courtX, 0, courtZ);
  scene.add(volleyballNet);
  freezeStaticTransform(volleyballNet);

  const volleyball = buildBeachBallMesh();
  volleyball.scale.setScalar(0.78);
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
    stars,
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

  props.sunDiscMat.opacity = sunsetFactor * 0.94;
  props.sunDiscMesh.visible = sunsetFactor > 0.02;
  props.sunDiscMesh.position.y = 0.52 + sunsetFactor * 0.68;

  props.moonMat.opacity = starlightFactor * 0.95;
  props.moonMesh.visible = starlightFactor > 0.02;

  const twinkle = 0.8 + Math.sin(totalTime * 2.2) * 0.2;
  props.stars.visible = starlightFactor > 0.02;
  props.starsMat.opacity = starlightFactor * 0.9 * twinkle;

  // Octopus vs Shark water volleyball rally (paused safely at Starlight night)
  const courtX = -3.15;
  const courtZ = -5.6;
  const daylightPlay = THREE.MathUtils.clamp(1 - starlightFactor * 1.45, 0, 1);

  if (daylightPlay > 0.02) {
    const rallyT = totalTime * 1.8;
    const activeBallX = courtX + Math.sin(rallyT) * 1.35;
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
  freezeStaticTransform(tree);
}

function addStarfish(scene: THREE.Scene, x: number, z: number, color: number, rotY: number) {
  const star = buildStarfishMesh(color);
  star.position.set(x, 0.02, z);
  star.rotation.y = rotY;
  scene.add(star);
  freezeStaticTransform(star);
}

function addSpiralConch(scene: THREE.Scene, x: number, z: number, color: number, rotY: number) {
  const conch = buildSpiralConchMesh(color);
  conch.position.set(x, 0.032, z);
  conch.rotation.y = rotY;
  scene.add(conch);
  freezeStaticTransform(conch);
}

function buildCelestialGlowGeometry(
  coreRadius: number,
  outerRadius: number,
  coreHex: number,
  glowHex: number,
  segments: number
): THREE.BufferGeometry {
  const core = new THREE.Color(coreHex);
  const glow = new THREE.Color(glowHex);
  const midRadius = coreRadius + (outerRadius - coreRadius) * 0.28;
  const vertCount = 1 + segments * 3;
  const positions = new Float32Array(vertCount * 3);
  const colors = new Float32Array(vertCount * 4);

  const setVertex = (idx: number, x: number, y: number, c: THREE.Color, a: number) => {
    positions[idx * 3] = x;
    positions[idx * 3 + 1] = y;
    colors[idx * 4] = c.r;
    colors[idx * 4 + 1] = c.g;
    colors[idx * 4 + 2] = c.b;
    colors[idx * 4 + 3] = a;
  };

  setVertex(0, 0, 0, core, 1.0);
  const rings: Array<{ r: number; c: THREE.Color; a: number; base: number }> = [
    { r: coreRadius, c: core, a: 0.96, base: 1 },
    { r: midRadius, c: glow, a: 0.34, base: 1 + segments },
    { r: outerRadius, c: glow, a: 0.0, base: 1 + segments * 2 },
  ];

  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    for (const ring of rings) {
      setVertex(ring.base + i, cos * ring.r, sin * ring.r, ring.c, ring.a);
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < segments; i++) {
    const next = (i + 1) % segments;
    indices.push(0, 1 + i, 1 + next);

    const inA = 1 + i;
    const inB = 1 + next;
    const midA = 1 + segments + i;
    const midB = 1 + segments + next;
    const outA = 1 + segments * 2 + i;
    const outB = 1 + segments * 2 + next;

    indices.push(inA, midA, midB, inA, midB, inB);
    indices.push(midA, outA, outB, midA, outB, midB);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

function buildStarfieldPoints(starsMat: THREE.PointsMaterial): THREE.Points {
  const count = 160;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 44;
    positions[i * 3 + 1] = 0.9 + Math.random() * 11;
    positions[i * 3 + 2] = -21 - Math.random() * 14;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return new THREE.Points(geo, starsMat);
}
