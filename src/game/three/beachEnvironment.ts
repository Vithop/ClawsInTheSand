import * as THREE from 'three';
import { createSandTexture } from './beachTextures';

export type TimeOfDay = 'sunny' | 'sunset' | 'starlight';

export interface RollingWaveItem {
  waveGroup: THREE.Group;
  foamMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  swellMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  baseZ: number;
  baseY: number;
  amplitude: number;
  speed: number;
  phase: number;
}

export interface BeachEnvironmentController {
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  oceanMat: THREE.MeshStandardMaterial;
  rollingWaveMeshes: RollingWaveItem[];
  crabGroup: THREE.Group;
  seagullGroups: THREE.Group[];
  setTimeOfDay: (mode: TimeOfDay) => void;
  update: (totalTime: number) => void;
}

export function createBeachEnvironment(
  scene: THREE.Scene,
  isSoftwareGl: boolean
): BeachEnvironmentController {
  // 1. Lighting Rig
  const sunLight = new THREE.DirectionalLight(0xfff7ed, 1.8);
  sunLight.position.set(3, 7, 4);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 0.5;
  sunLight.shadow.camera.far = 16;
  sunLight.shadow.camera.left = -3;
  sunLight.shadow.camera.right = 3;
  sunLight.shadow.camera.top = 3;
  sunLight.shadow.camera.bottom = -3;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0xfde047, 0.85);
  scene.add(hemiLight);

  // 2. Sand Ground Plane
  const { colorMap, bumpMap } = createSandTexture(512);
  const groundGeo = new THREE.PlaneGeometry(60, 60, 2, 2);
  const groundMat = new THREE.MeshStandardMaterial({
    map: colorMap,
    bumpMap: bumpMap,
    bumpScale: 0.03,
    roughness: 0.88,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = !isSoftwareGl;
  scene.add(ground);

  // 3. Ocean Water Plane
  const oceanGeo = new THREE.PlaneGeometry(90, 45);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.18,
    metalness: 0.35,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, 0.015, -25);
  scene.add(ocean);

  // 4. Shoreline Foam Wash
  const shoreFoamGeo = new THREE.PlaneGeometry(90, 0.85);
  const shoreFoamMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.7,
    transparent: true,
    opacity: 0.9,
  });
  const shoreFoam = new THREE.Mesh(shoreFoamGeo, shoreFoamMat);
  shoreFoam.rotation.x = -Math.PI / 2;
  shoreFoam.position.set(0, 0.02, -2.6);
  scene.add(shoreFoam);

  // 5. Rolling Ocean Waves
  const waveConfigs = [
    { z: -3.3, y: 0.06, height: 0.18, width: 60, speed: 1.8, phase: 0 },
    { z: -5.4, y: 0.09, height: 0.26, width: 70, speed: 1.5, phase: 1.8 },
    { z: -8.2, y: 0.12, height: 0.34, width: 80, speed: 1.2, phase: 3.5 },
  ];

  const rollingWaveMeshes: RollingWaveItem[] = [];
  waveConfigs.forEach((cfg) => {
    const waveGroup = new THREE.Group();
    waveGroup.position.set(0, cfg.y, cfg.z);

    const swellGeo = new THREE.CylinderGeometry(
      cfg.height,
      cfg.height * 1.4,
      cfg.width,
      16,
      1,
      false,
      0,
      Math.PI
    );
    const swellMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.22,
      metalness: 0.28,
    });
    const swellMesh = new THREE.Mesh(swellGeo, swellMat);
    swellMesh.rotation.z = Math.PI / 2;
    swellMesh.rotation.x = Math.PI * 0.45;
    waveGroup.add(swellMesh);

    const foamGeo = new THREE.CylinderGeometry(cfg.height * 0.35, cfg.height * 0.45, cfg.width, 10);
    const foamMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.6,
      transparent: true,
      opacity: 0.92,
    });
    const foamMesh = new THREE.Mesh(foamGeo, foamMat);
    foamMesh.rotation.z = Math.PI / 2;
    foamMesh.position.set(0, cfg.height * 0.85, 0.08);
    waveGroup.add(foamMesh);

    scene.add(waveGroup);
    rollingWaveMeshes.push({
      waveGroup,
      foamMesh,
      swellMesh,
      baseZ: cfg.z,
      baseY: cfg.y,
      amplitude: cfg.height * 0.6,
      speed: cfg.speed,
      phase: cfg.phase,
    });
  });

  // 6. Palm Trees
  addPalmTree(scene, -3.8, -4.2);
  addPalmTree(scene, -6.5, -5.5);
  addPalmTree(scene, 3.8, -4.5);
  addPalmTree(scene, 6.5, -5.8);

  // 7. Decorative Starfish & Seashells around the board perimeter
  addStarfish(scene, -1.25, -0.35, 0xf97316, 0.2);
  addStarfish(scene, 1.32, 0.25, 0xf43f5e, -0.5);
  addSeashellProp(scene, -1.18, 0.42, 0xfde68a);
  addSeashellProp(scene, 1.18, -0.82, 0xfecdd3);

  // 8. Scuttling 3D Beach Crab Companion
  const crabGroup = buildCrabMesh();
  crabGroup.position.set(1.45, 0.04, -1.1);
  scene.add(crabGroup);

  // 9. Circling Coastal Seagulls in the Sky
  const seagullGroups = [buildSeagullMesh(), buildSeagullMesh()];
  seagullGroups[0].position.set(-3.5, 4.2, -10);
  seagullGroups[1].position.set(4.0, 4.8, -13);
  seagullGroups.forEach((g) => scene.add(g));

  const setTimeOfDay = (mode: TimeOfDay) => {
    if (mode === 'sunny') {
      scene.background = new THREE.Color(0x7dd3fc);
      scene.fog = new THREE.Fog(0x7dd3fc, 12, 38);
      sunLight.color.setHex(0xfff7ed);
      sunLight.intensity = 1.8;
      sunLight.position.set(3, 7, 4);
      hemiLight.color.setHex(0xbae6fd);
      hemiLight.groundColor.setHex(0xfde047);
      hemiLight.intensity = 0.85;
      oceanMat.color.setHex(0x0284c7);
      rollingWaveMeshes.forEach((w) => w.swellMesh.material.color.setHex(0x0ea5e9));
    } else if (mode === 'sunset') {
      scene.background = new THREE.Color(0xfb923c);
      scene.fog = new THREE.Fog(0xf97316, 10, 36);
      sunLight.color.setHex(0xffedd5);
      sunLight.intensity = 2.1;
      sunLight.position.set(-4, 4.2, 2);
      hemiLight.color.setHex(0xfda4af);
      hemiLight.groundColor.setHex(0xd97706);
      hemiLight.intensity = 0.9;
      oceanMat.color.setHex(0x0f766e);
      rollingWaveMeshes.forEach((w) => w.swellMesh.material.color.setHex(0x14b8a6));
    } else {
      scene.background = new THREE.Color(0x0f172a);
      scene.fog = new THREE.Fog(0x0f172a, 10, 34);
      sunLight.color.setHex(0xe0f2fe);
      sunLight.intensity = 1.35;
      sunLight.position.set(2, 6, 3);
      hemiLight.color.setHex(0x38bdf8);
      hemiLight.groundColor.setHex(0x92400e);
      hemiLight.intensity = 0.75;
      oceanMat.color.setHex(0x0369a1);
      rollingWaveMeshes.forEach((w) => w.swellMesh.material.color.setHex(0x06b6d4));
    }
  };

  const update = (totalTime: number) => {
    for (const w of rollingWaveMeshes) {
      const cycle = totalTime * w.speed + w.phase;
      w.waveGroup.position.y = w.baseY + Math.sin(cycle) * w.amplitude;
      w.waveGroup.position.z = w.baseZ + Math.cos(cycle) * (w.amplitude * 0.9);
      w.waveGroup.rotation.x = Math.sin(cycle) * 0.12;
      w.foamMesh.material.opacity = 0.82 + Math.sin(cycle * 1.5) * 0.15;
    }

    // Scuttling crab sideways motion & claw snap
    crabGroup.position.x = 1.45 + Math.sin(totalTime * 1.4) * 0.32;
    crabGroup.rotation.z = Math.sin(totalTime * 9) * 0.08;
    crabGroup.rotation.y = -0.35 + Math.cos(totalTime * 1.4) * 0.15;

    // Gliding seagulls
    seagullGroups.forEach((gull, idx) => {
      const phase = totalTime * 0.55 + idx * 2.4;
      gull.position.x = Math.cos(phase) * (5.5 + idx * 1.5);
      gull.position.z = -11 - idx * 2.5 + Math.sin(phase) * 2.2;
      gull.position.y = 4.2 + idx * 0.5 + Math.sin(totalTime * 2 + idx) * 0.18;
      gull.rotation.y = -phase;
    });
  };

  return {
    sunLight,
    hemiLight,
    oceanMat,
    rollingWaveMeshes,
    crabGroup,
    seagullGroups,
    setTimeOfDay,
    update,
  };
}

function addPalmTree(scene: THREE.Scene, x: number, z: number) {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 4.5, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.set(0, 2.2, 0);
  trunk.rotation.z = x > 0 ? -0.15 : 0.15;
  tree.add(trunk);

  const frondMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 });
  for (let i = 0; i < 7; i++) {
    const frondGeo = new THREE.ConeGeometry(0.45, 2.2, 4);
    frondGeo.scale(1.2, 1, 0.2);
    const frond = new THREE.Mesh(frondGeo, frondMat);
    const angle = (i / 7) * Math.PI * 2;
    frond.position.set(Math.cos(angle) * 0.8, 4.4, Math.sin(angle) * 0.8);
    frond.rotation.set(Math.sin(angle) * 0.8, angle, Math.cos(angle) * 0.8);
    tree.add(frond);
  }

  scene.add(tree);
}

function addStarfish(scene: THREE.Scene, x: number, z: number, color: number, rotY: number) {
  const star = new THREE.Group();
  star.position.set(x, 0.02, z);
  star.rotation.y = rotY;
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
  for (let i = 0; i < 5; i++) {
    const armGeo = new THREE.ConeGeometry(0.04, 0.14, 5);
    armGeo.rotateX(Math.PI / 2);
    const arm = new THREE.Mesh(armGeo, mat);
    const ang = (i / 5) * Math.PI * 2;
    arm.position.set(Math.sin(ang) * 0.05, 0, Math.cos(ang) * 0.05);
    arm.rotation.y = ang;
    star.add(arm);
  }
  scene.add(star);
}

function addSeashellProp(scene: THREE.Scene, x: number, z: number, color: number) {
  const shellGeo = new THREE.SphereGeometry(0.075, 10, 8);
  shellGeo.scale(1.2, 0.45, 1.0);
  const shellMat = new THREE.MeshStandardMaterial({ color, roughness: 0.5 });
  const shell = new THREE.Mesh(shellGeo, shellMat);
  shell.position.set(x, 0.02, z);
  scene.add(shell);
}

function buildCrabMesh(): THREE.Group {
  const crab = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.55 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), bodyMat);
  body.scale.set(1.35, 0.55, 1.0);
  crab.add(body);

  [-0.045, 0.045].forEach((ex) => {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0x111827 })
    );
    eye.position.set(ex, 0.06, 0.06);
    crab.add(eye);
  });

  [-0.12, 0.12].forEach((cx) => {
    const pincer = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), bodyMat);
    pincer.scale.set(0.8, 0.5, 1.3);
    pincer.position.set(cx, 0.02, 0.09);
    crab.add(pincer);
  });
  return crab;
}

function buildSeagullMesh(): THREE.Group {
  const gull = new THREE.Group();
  const wingMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  [-1, 1].forEach((side) => {
    const wingGeo = new THREE.PlaneGeometry(0.38, 0.12);
    const wing = new THREE.Mesh(wingGeo, wingMat);
    wing.position.set(side * 0.18, 0, 0);
    wing.rotation.x = Math.PI / 2;
    wing.rotation.y = side * 0.25;
    gull.add(wing);
  });
  return gull;
}
