import * as THREE from 'three';
import { createSandTexture } from './beachTextures';
import { clampDeltaTime } from '../interactionGuards';
import { populateBeachProps, updateBeachProps, type BeachPropsHandle } from './beachProps';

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
  props: BeachPropsHandle;
  setTimeOfDay: (mode: TimeOfDay) => void;
  triggerCrabReaction: () => void;
  triggerBallBounce: () => void;
  update: (totalTime: number, dt?: number) => void;
}

interface AtmospherePreset {
  sky: THREE.Color;
  fog: THREE.Color;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunPos: THREE.Vector3;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  oceanColor: THREE.Color;
  swellColor: THREE.Color;
  oceanEmissive: THREE.Color;
  emissiveIntensity: number;
  sunsetFactor: number;
  starlightFactor: number;
  shadowBounds: { left: number; right: number; top: number; bottom: number; far: number };
}

const SHIMMER_SUNNY = new THREE.Color(0xe0f2fe);
const SHIMMER_SUNSET = new THREE.Color(0xfef08a);
const SHIMMER_STARLIGHT = new THREE.Color(0x22d3ee);

const ATMOSPHERE_PRESETS: Record<TimeOfDay, AtmospherePreset> = {
  sunny: {
    sky: new THREE.Color(0x7dd3fc),
    fog: new THREE.Color(0x7dd3fc),
    sunColor: new THREE.Color(0xfff7ed),
    sunIntensity: 1.8,
    sunPos: new THREE.Vector3(3, 7, 4),
    hemiSky: new THREE.Color(0xbae6fd),
    hemiGround: new THREE.Color(0xfde047),
    hemiIntensity: 0.85,
    oceanColor: new THREE.Color(0x0284c7),
    swellColor: new THREE.Color(0x0ea5e9),
    oceanEmissive: new THREE.Color(0x0284c7),
    emissiveIntensity: 0.04,
    sunsetFactor: 0,
    starlightFactor: 0,
    shadowBounds: { left: -5.5, right: 5.5, top: 5.5, bottom: -5.5, far: 20 },
  },
  sunset: {
    sky: new THREE.Color(0xfb923c),
    fog: new THREE.Color(0xf97316),
    sunColor: new THREE.Color(0xffedd5),
    sunIntensity: 2.1,
    sunPos: new THREE.Vector3(-4, 4.2, 2),
    hemiSky: new THREE.Color(0xfda4af),
    hemiGround: new THREE.Color(0xd97706),
    hemiIntensity: 0.9,
    oceanColor: new THREE.Color(0x0f766e),
    swellColor: new THREE.Color(0x14b8a6),
    oceanEmissive: new THREE.Color(0xf97316),
    emissiveIntensity: 0.1,
    sunsetFactor: 1,
    starlightFactor: 0,
    shadowBounds: { left: -7.5, right: 7.5, top: 7.5, bottom: -7.5, far: 26 },
  },
  starlight: {
    sky: new THREE.Color(0x0b1120),
    fog: new THREE.Color(0x0f172a),
    sunColor: new THREE.Color(0x93c5fd),
    sunIntensity: 0.45,
    sunPos: new THREE.Vector3(2, 6, 3),
    hemiSky: new THREE.Color(0x38bdf8),
    hemiGround: new THREE.Color(0x1e3a5f),
    hemiIntensity: 0.36,
    oceanColor: new THREE.Color(0x0c4a6e),
    swellColor: new THREE.Color(0x0284c7),
    oceanEmissive: new THREE.Color(0x06b6d4),
    emissiveIntensity: 0.16,
    sunsetFactor: 0,
    starlightFactor: 1,
    shadowBounds: { left: -5.5, right: 5.5, top: 5.5, bottom: -5.5, far: 20 },
  },
};

export function createBeachEnvironment(
  scene: THREE.Scene,
  isSoftwareGl: boolean
): BeachEnvironmentController {
  // 1. Lighting Rig with expanded shadow frustum to eliminate peripheral clipping (HIGH-9)
  const sunLight = new THREE.DirectionalLight(0xfff7ed, 1.8);
  sunLight.position.set(3, 7, 4);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 0.5;
  sunLight.shadow.camera.far = 20;
  sunLight.shadow.camera.left = -5.5;
  sunLight.shadow.camera.right = 5.5;
  sunLight.shadow.camera.top = 5.5;
  sunLight.shadow.camera.bottom = -5.5;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.camera.updateProjectionMatrix();
  scene.add(sunLight);

  const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0xfde047, 0.85);
  scene.add(hemiLight);

  // Reusable sky & fog instances so Time-of-Day transitions never reallocate
  const bgColor = new THREE.Color(0x7dd3fc);
  const fogInstance = new THREE.Fog(0x7dd3fc, 12, 38);
  scene.background = bgColor;
  scene.fog = fogInstance;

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
  ground.receiveShadow = !isSoftwareGl;
  scene.add(ground);

  // 3. Ocean Water Plane + Shimmering Specular Path
  const oceanGeo = new THREE.PlaneGeometry(90, 45);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    emissive: 0x0284c7,
    emissiveIntensity: 0.04,
    roughness: 0.16,
    metalness: 0.4,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, 0.015, -25);
  scene.add(ocean);

  const shimmerMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.18,
  });
  const shimmerPath = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 22), shimmerMat);
  shimmerPath.rotation.x = -Math.PI / 2;
  shimmerPath.position.set(0, 0.018, -14);
  scene.add(shimmerPath);

  // 4. Shoreline Foam Wash
  const shoreFoamGeo = new THREE.PlaneGeometry(90, 0.85);
  const shoreFoamMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x22d3ee,
    emissiveIntensity: 0,
    roughness: 0.7,
    transparent: true,
    opacity: 0.9,
  });
  const shoreFoam = new THREE.Mesh(shoreFoamGeo, shoreFoamMat);
  shoreFoam.rotation.x = -Math.PI / 2;
  shoreFoam.position.set(0, 0.02, -2.6);
  scene.add(shoreFoam);

  // 5. Rolling Ocean Waves (Soft organic swells rather than stark bars)
  const waveConfigs = [
    { z: -3.5, y: 0.04, height: 0.12, width: 60, speed: 1.8, phase: 0 },
    { z: -5.8, y: 0.06, height: 0.16, width: 70, speed: 1.5, phase: 1.8 },
    { z: -8.6, y: 0.08, height: 0.21, width: 80, speed: 1.2, phase: 3.5 },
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
      emissive: 0x06b6d4,
      emissiveIntensity: 0.05,
      roughness: 0.22,
      metalness: 0.3,
    });
    const swellMesh = new THREE.Mesh(swellGeo, swellMat);
    swellMesh.rotation.z = Math.PI / 2;
    swellMesh.rotation.x = Math.PI * 0.45;
    waveGroup.add(swellMesh);

    const foamGeo = new THREE.CylinderGeometry(cfg.height * 0.35, cfg.height * 0.45, cfg.width, 10);
    const foamMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x67e8f9,
      emissiveIntensity: 0,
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

  // 6. Playground Props, Palm Trees, Conches, Starfish & Celestials
  const props = populateBeachProps(scene);

  // 7. Scuttling 3D Beach Crab Companion (with shadow casting)
  const crabGroup = buildCrabMesh();
  crabGroup.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = !isSoftwareGl;
      child.receiveShadow = !isSoftwareGl;
    }
  });
  crabGroup.position.set(1.28, 0.04, -1.05);
  scene.add(crabGroup);

  // 8. Circling Coastal Seagulls in the Sky
  const seagullGroups = [buildSeagullMesh(), buildSeagullMesh()];
  seagullGroups[0].position.set(-3.5, 4.2, -10);
  seagullGroups[1].position.set(4.0, 4.8, -13);
  seagullGroups.forEach((g) => scene.add(g));

  let targetMode: TimeOfDay = 'sunny';
  let currentSunsetFactor = 0;
  let currentStarlightFactor = 0;
  let currentEmissiveBase = 0.04;
  let crabHopTimer = 0;
  let ballBounceTimer = 0;

  const setTimeOfDay = (mode: TimeOfDay) => {
    targetMode = mode;
    if (sunLight.castShadow) {
      const b = ATMOSPHERE_PRESETS[mode].shadowBounds;
      sunLight.shadow.camera.left = b.left;
      sunLight.shadow.camera.right = b.right;
      sunLight.shadow.camera.top = b.top;
      sunLight.shadow.camera.bottom = b.bottom;
      sunLight.shadow.camera.far = b.far;
      sunLight.shadow.camera.updateProjectionMatrix();
    }
  };

  const triggerCrabReaction = () => {
    crabHopTimer = 0.6;
  };

  const triggerBallBounce = () => {
    ballBounceTimer = 0.75;
  };

  const update = (totalTime: number, dt = 0.016) => {
    const clampedDt = clampDeltaTime(dt, 0.05);
    const lerpAlpha = 1 - Math.exp(-3.6 * clampedDt);
    const target = ATMOSPHERE_PRESETS[targetMode];

    bgColor.lerp(target.sky, lerpAlpha);
    fogInstance.color.lerp(target.fog, lerpAlpha);
    sunLight.color.lerp(target.sunColor, lerpAlpha);
    sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, target.sunIntensity, lerpAlpha);
    sunLight.position.lerp(target.sunPos, lerpAlpha);
    hemiLight.color.lerp(target.hemiSky, lerpAlpha);
    hemiLight.groundColor.lerp(target.hemiGround, lerpAlpha);
    hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, target.hemiIntensity, lerpAlpha);
    oceanMat.color.lerp(target.oceanColor, lerpAlpha);
    oceanMat.emissive.lerp(target.oceanEmissive, lerpAlpha);

    currentSunsetFactor = THREE.MathUtils.lerp(currentSunsetFactor, target.sunsetFactor, lerpAlpha);
    currentStarlightFactor = THREE.MathUtils.lerp(
      currentStarlightFactor,
      target.starlightFactor,
      lerpAlpha
    );
    currentEmissiveBase = THREE.MathUtils.lerp(
      currentEmissiveBase,
      target.emissiveIntensity,
      lerpAlpha
    );

    // Clamp exponential lerp residuals to 0 when mode switch is within 0.01 (MED-9)
    if (Math.abs(currentSunsetFactor - target.sunsetFactor) < 0.01) {
      currentSunsetFactor = target.sunsetFactor;
    }
    if (Math.abs(currentStarlightFactor - target.starlightFactor) < 0.01) {
      currentStarlightFactor = target.starlightFactor;
    }
    if (Math.abs(currentEmissiveBase - target.emissiveIntensity) < 0.005) {
      currentEmissiveBase = target.emissiveIntensity;
    }

    // Bioluminescent cyan shimmer pulse in Starlight mode + warm specular shimmer in Sunlight/Sunset
    const bioPulse = 0.5 + 0.5 * Math.sin(totalTime * 2.6);
    oceanMat.emissiveIntensity =
      currentEmissiveBase + currentStarlightFactor * bioPulse * 0.25;
    shoreFoamMat.emissiveIntensity = currentStarlightFactor * (0.25 + bioPulse * 0.45);
    shimmerMat.color.lerpColors(
      SHIMMER_SUNNY,
      currentStarlightFactor > currentSunsetFactor ? SHIMMER_STARLIGHT : SHIMMER_SUNSET,
      Math.max(currentSunsetFactor, currentStarlightFactor)
    );
    shimmerMat.opacity = 0.14 + Math.sin(totalTime * 3.1) * 0.05 + currentStarlightFactor * 0.14;
    shimmerPath.position.x = -currentSunsetFactor * 2.4 + currentStarlightFactor * 2.0;

    for (const w of rollingWaveMeshes) {
      const cycle = totalTime * w.speed + w.phase;
      w.waveGroup.position.y = w.baseY + Math.sin(cycle) * w.amplitude;
      w.waveGroup.position.z = w.baseZ + Math.cos(cycle) * (w.amplitude * 0.9);
      w.waveGroup.rotation.x = Math.sin(cycle) * 0.12;
      w.foamMesh.material.opacity = 0.42 + Math.sin(cycle * 1.5) * 0.12;
      w.swellMesh.material.color.lerp(target.swellColor, lerpAlpha);
      w.swellMesh.material.emissiveIntensity =
        0.04 + currentStarlightFactor * (0.22 + Math.sin(cycle * 2) * 0.12);
      w.foamMesh.material.emissiveIntensity = currentStarlightFactor * (0.2 + bioPulse * 0.25);
    }

    if (ballBounceTimer > 0) {
      ballBounceTimer = Math.max(0, ballBounceTimer - clampedDt);
    }
    updateBeachProps(
      props,
      totalTime,
      currentSunsetFactor,
      currentStarlightFactor,
      ballBounceTimer / 0.75
    );

    // Enforce celestial mutual exclusivity: sun disc and moon are never visible simultaneously (MED-9)
    if (props.sunDiscMesh.visible && props.moonMesh.visible) {
      if (targetMode === 'sunset') {
        props.moonMesh.visible = false;
        props.moonMat.opacity = 0;
      } else if (targetMode === 'starlight') {
        props.sunDiscMesh.visible = false;
        props.sunDiscMat.opacity = 0;
      } else if (currentSunsetFactor >= currentStarlightFactor) {
        props.moonMesh.visible = false;
        props.moonMat.opacity = 0;
      } else {
        props.sunDiscMesh.visible = false;
        props.sunDiscMat.opacity = 0;
      }
    }
    if (targetMode === 'sunny') {
      if (currentSunsetFactor <= 0.02) {
        props.sunDiscMesh.visible = false;
        props.sunDiscMat.opacity = 0;
      }
      if (currentStarlightFactor <= 0.02) {
        props.moonMesh.visible = false;
        props.moonMat.opacity = 0;
      }
    }

    // Scuttling crab sideways motion + click hop reaction
    if (crabHopTimer > 0) {
      crabHopTimer = Math.max(0, crabHopTimer - clampedDt);
    }
    const crabHop = crabHopTimer > 0 ? Math.abs(Math.sin((crabHopTimer / 0.6) * Math.PI * 2)) * 0.16 : 0;
    crabGroup.position.x = 1.28 + Math.sin(totalTime * 1.4) * 0.22;
    crabGroup.position.y = 0.04 + crabHop;
    crabGroup.rotation.z = Math.sin(totalTime * (crabHopTimer > 0 ? 18 : 9)) * 0.1;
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
    props,
    setTimeOfDay,
    triggerCrabReaction,
    triggerBallBounce,
    update,
  };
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
