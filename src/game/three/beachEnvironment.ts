import * as THREE from 'three';
import { createFoamNoiseTexture, createSandTexture } from './beachTextures';
import { clampDeltaTime } from '../interactionGuards';
import { populateBeachProps, updateBeachProps, type BeachPropsHandle } from './beachProps';
import { SHORELINE_GLSL, createStylizedWaterMaterial, type WaterUniforms } from './waterShader';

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
  oceanMat: THREE.ShaderMaterial | THREE.MeshStandardMaterial;
  rollingWaveMeshes: RollingWaveItem[];
  crabGroup: THREE.Group;
  seagullGroups: THREE.Group[];
  props: BeachPropsHandle;
  setTimeOfDay: (mode: TimeOfDay) => void;
  setTideSurge?: (progress: number) => void;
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
  shallowColor: THREE.Color;
  swellColor: THREE.Color;
  foamColor: THREE.Color;
  oceanEmissive: THREE.Color;
  emissiveIntensity: number;
  sunsetFactor: number;
  starlightFactor: number;
  shadowBounds: { left: number; right: number; top: number; bottom: number; far: number };
}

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
    shallowColor: new THREE.Color(0x22d3ee),
    swellColor: new THREE.Color(0x0ea5e9),
    foamColor: new THREE.Color(0xffffff),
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
    shallowColor: new THREE.Color(0x2dd4bf),
    swellColor: new THREE.Color(0x14b8a6),
    foamColor: new THREE.Color(0xfff1e6),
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
    shallowColor: new THREE.Color(0x0891b2),
    swellColor: new THREE.Color(0x0284c7),
    foamColor: new THREE.Color(0xcffafe),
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
  const fogInstance = new THREE.Fog(0x7dd3fc, 24, 72);
  scene.background = bgColor;
  scene.fog = fogInstance;

  // 2. Sand Ground Plane (120x120) with 8x8 tiled maps & synchronized Wet-Sand Swash
  const { colorMap, bumpMap } = createSandTexture(512);
  colorMap.repeat.set(8, 8);
  bumpMap.repeat.set(8, 8);
  const swashUniforms = {
    uTime: { value: 0 },
    uTideSurge: { value: 0 },
    uStarlightFactor: { value: 0 },
  };
  const groundGeo = new THREE.PlaneGeometry(120, 120, 2, 2);
  const groundMat = new THREE.MeshStandardMaterial({
    map: colorMap,
    bumpMap: bumpMap,
    bumpScale: 0.03,
    roughness: 0.88,
    metalness: 0.02,
  });
  groundMat.customProgramCacheKey = () => 'beach-sand-swash-v1';
  groundMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = swashUniforms.uTime;
    shader.uniforms.uTideSurge = swashUniforms.uTideSurge;
    shader.uniforms.uStarlightFactor = swashUniforms.uStarlightFactor;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSwashWorldPos;`)
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>\n  vSwashWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime;
uniform float uTideSurge;
uniform float uStarlightFactor;
varying vec3 vSwashWorldPos;
${SHORELINE_GLSL}
void computeSwashState(vec3 wp, float t, float surge, out float wetMask, out float swashBand, out float curShore) {
  curShore = computeShoreZ(wp.x, t, surge);
  float prev1 = computeShoreZ(wp.x, t - 0.85, surge) - 0.03;
  float prev2 = computeShoreZ(wp.x, t - 1.70, surge) - 0.08;
  float recentReach = max(curShore, max(prev1, prev2));
  float wetAdvance = 1.0 - smoothstep(recentReach - 0.14, recentReach + 0.02, wp.z);
  float safetyBound = 1.0 - smoothstep(-1.89, -1.85, wp.z);
  swashBand = smoothstep(-3.2, -3.0, wp.z) * safetyBound;
  wetMask = wetAdvance * safetyBound;
}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  float swashWetMask = 0.0;
  float swashZoneBand = 0.0;
  float swashCurShore = -2.42;
  computeSwashState(vSwashWorldPos, uTime, uTideSurge, swashWetMask, swashZoneBand, swashCurShore);
  diffuseColor.rgb *= mix(1.0, 0.56, swashWetMask);
  float swashBioEdge = swashWetMask * (1.0 - smoothstep(0.0, 0.18, abs(vSwashWorldPos.z - swashCurShore))) * uStarlightFactor * 0.18;
  diffuseColor.rgb += vec3(0.08, 0.72, 0.85) * swashBioEdge;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, 0.14, swashWetMask);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
  if (swashZoneBand > 0.01) {
    float ripplePhase = vSwashWorldPos.z * 26.0 + sin(vSwashWorldPos.x * 0.9) * 1.4;
    float rippleSlope = cos(ripplePhase) * 0.09 * swashZoneBand * (0.35 + 0.65 * swashWetMask);
    vec3 rippleWorldOffset = vec3(cos(vSwashWorldPos.x * 0.9) * 0.08 * rippleSlope, 0.0, rippleSlope);
    normal = normalize(normal + (viewMatrix * vec4(rippleWorldOffset, 0.0)).xyz);
  }`
      );
  };
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = !isSoftwareGl;
  scene.add(ground);

  // 3. Subdivided Stylized Ocean Mesh (140x52 spanning full island horizon)
  const foamNoiseMap = createFoamNoiseTexture(256);
  const segX = isSoftwareGl ? 72 : 140;
  const segZ = isSoftwareGl ? 40 : 84;
  const oceanGeo = new THREE.PlaneGeometry(140, 52, segX, segZ);
  const oceanMat = createStylizedWaterMaterial(foamNoiseMap, isSoftwareGl);
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, 0.015, -27.8);
  scene.add(ocean);

  const rollingWaveMeshes: RollingWaveItem[] = [];

  // 4. Playground Props, Palm Trees, Conches, Starfish & Celestials
  const props = populateBeachProps(scene);

  // 5. Scuttling 3D Beach Crab Companion (with shadow casting)
  const crabGroup = buildCrabMesh();
  crabGroup.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = !isSoftwareGl;
      child.receiveShadow = !isSoftwareGl;
    }
  });
  crabGroup.position.set(1.28, 0.04, -1.05);
  scene.add(crabGroup);

  // 6. Circling Coastal Seagulls in the Sky
  const seagullGroups = [buildSeagullMesh(), buildSeagullMesh()];
  seagullGroups[0].position.set(-3.5, 4.2, -10);
  seagullGroups[1].position.set(4.0, 4.8, -13);
  seagullGroups.forEach((g) => scene.add(g));

  let targetMode: TimeOfDay = 'sunny';
  let currentSunsetFactor = 0;
  let currentStarlightFactor = 0;
  let currentEmissiveBase = 0.04;
  let currentTideSurge = 0;
  let moatFillLevel = 0.08;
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

  const setTideSurge = (progress: number) => {
    currentTideSurge = THREE.MathUtils.clamp(progress, 0, 1);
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
    hemiLight.intensity = THREE.MathUtils.lerp(
      hemiLight.intensity,
      target.hemiIntensity,
      lerpAlpha
    );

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

    // Update stylized water shader uniforms
    const waterUniforms = oceanMat.uniforms as WaterUniforms;
    waterUniforms.uTime.value = totalTime;
    waterUniforms.uTideSurge.value = currentTideSurge;
    waterUniforms.uDeepColor.value.lerp(target.oceanColor, lerpAlpha);
    waterUniforms.uShallowColor.value.lerp(target.shallowColor, lerpAlpha);
    waterUniforms.uSwellColor.value.lerp(target.swellColor, lerpAlpha);
    waterUniforms.uEmissiveColor.value.lerp(target.oceanEmissive, lerpAlpha);
    waterUniforms.uEmissiveIntensity.value = currentEmissiveBase;
    waterUniforms.uFoamColor.value.lerp(target.foamColor, lerpAlpha);
    waterUniforms.uSunDir.value.copy(sunLight.position).normalize();
    waterUniforms.uSunColor.value.copy(sunLight.color);
    waterUniforms.uSkyColor.value.copy(bgColor);
    waterUniforms.uSunsetFactor.value = currentSunsetFactor;
    waterUniforms.uStarlightFactor.value = currentStarlightFactor;

    // Update synchronized wet-sand swash uniforms
    swashUniforms.uTime.value = totalTime;
    swashUniforms.uTideSurge.value = currentTideSurge;
    swashUniforms.uStarlightFactor.value = currentStarlightFactor;

    if (ballBounceTimer > 0) {
      ballBounceTimer = Math.max(0, ballBounceTimer - clampedDt);
    }
    if (currentTideSurge > 0.05) {
      moatFillLevel = THREE.MathUtils.lerp(
        moatFillLevel,
        Math.max(moatFillLevel, THREE.MathUtils.clamp(currentTideSurge * 1.25, 0, 1)),
        1 - Math.exp(-6.0 * clampedDt)
      );
    } else {
      moatFillLevel = Math.max(0.08, moatFillLevel - clampedDt * 0.07);
    }
    updateBeachProps(
      props,
      totalTime,
      currentSunsetFactor,
      currentStarlightFactor,
      ballBounceTimer / 0.75,
      moatFillLevel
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
    const crabHop =
      crabHopTimer > 0 ? Math.abs(Math.sin((crabHopTimer / 0.6) * Math.PI * 2)) * 0.16 : 0;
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
    setTideSurge,
    triggerCrabReaction,
    triggerBallBounce,
    update,
  };
}

export function buildCrabMesh(): THREE.Group {
  const crab = new THREE.Group();
  crab.name = 'BeachCrab';
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.55 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), bodyMat);
  body.name = 'ShellBody';
  body.scale.set(1.35, 0.55, 1.0);
  crab.add(body);

  [-0.045, 0.045].forEach((ex, idx) => {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0x111827 })
    );
    eye.name = idx === 0 ? 'Eye_Left' : 'Eye_Right';
    eye.position.set(ex, 0.06, 0.06);
    crab.add(eye);
  });

  [-0.12, 0.12].forEach((cx, idx) => {
    const pincer = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), bodyMat);
    pincer.name = idx === 0 ? 'Pincer_Left' : 'Pincer_Right';
    pincer.scale.set(0.8, 0.5, 1.3);
    pincer.position.set(cx, 0.02, 0.09);
    crab.add(pincer);
  });
  return crab;
}

export function buildSeagullMesh(): THREE.Group {
  const gull = new THREE.Group();
  gull.name = 'Seagull';
  const wingMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  [-1, 1].forEach((side) => {
    const wingGeo = new THREE.PlaneGeometry(0.38, 0.12);
    const wing = new THREE.Mesh(wingGeo, wingMat);
    wing.name = side < 0 ? 'Wing_Left' : 'Wing_Right';
    wing.position.set(side * 0.18, 0, 0);
    wing.rotation.x = Math.PI / 2;
    wing.rotation.y = side * 0.25;
    gull.add(wing);
  });
  return gull;
}
