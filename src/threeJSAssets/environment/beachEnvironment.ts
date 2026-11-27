import * as THREE from 'three';
import { createFoamNoiseTexture, createSandTexture } from '../textures/beachTextures';
import { clampDeltaTime } from '../../game/interactionGuards';
import { buildCrabMesh } from '../characters/crab/crabMeshBuilder';
import { buildSeagullMesh } from '../characters/seagull/seagullMeshBuilder';
import { populateBeachProps, updateBeachProps, type BeachPropsHandle } from './beachProps';
import { SHORELINE_GLSL, createStylizedWaterMaterial, type WaterUniforms } from './waterShader';

export { buildCrabMesh, buildSeagullMesh };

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
  setShadowFocus?: (x: number, z: number) => void;
  setTideSurge?: (progress: number) => void;
  triggerCrabReaction: () => void;
  triggerBallBounce: () => void;
  update: (totalTime: number, dt?: number) => void;
}

interface AtmospherePreset {
  sky: THREE.Color;
  horizonColor: THREE.Color;
  fog: THREE.Color;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunPos: THREE.Vector3;
  celestialDir: THREE.Vector3;
  envIntensity: number;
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
    horizonColor: new THREE.Color(0xdbeafe),
    fog: new THREE.Color(0x7dd3fc),
    sunColor: new THREE.Color(0xfff7ed),
    sunIntensity: 1.8,
    sunPos: new THREE.Vector3(3, 7, 4),
    celestialDir: new THREE.Vector3(3, 7, -14).normalize(),
    envIntensity: 1.0,
    hemiSky: new THREE.Color(0xbae6fd),
    hemiGround: new THREE.Color(0xfde047),
    hemiIntensity: 0.85,
    oceanColor: new THREE.Color(0x0369a1),
    shallowColor: new THREE.Color(0x22d3ee),
    swellColor: new THREE.Color(0x0ea5e9),
    foamColor: new THREE.Color(0xffffff),
    oceanEmissive: new THREE.Color(0x0284c7),
    emissiveIntensity: 0.02,
    sunsetFactor: 0,
    starlightFactor: 0,
    shadowBounds: { left: -5.5, right: 5.5, top: 5.5, bottom: -5.5, far: 20 },
  },
  sunset: {
    sky: new THREE.Color(0xfb923c),
    horizonColor: new THREE.Color(0xfdba74),
    fog: new THREE.Color(0xf97316),
    sunColor: new THREE.Color(0xffedd5),
    sunIntensity: 2.1,
    sunPos: new THREE.Vector3(-4, 4.2, 2),
    celestialDir: new THREE.Vector3(-4.5, 4.2, -32).normalize(),
    envIntensity: 0.72,
    hemiSky: new THREE.Color(0xfda4af),
    hemiGround: new THREE.Color(0xd97706),
    hemiIntensity: 0.9,
    oceanColor: new THREE.Color(0x1e3a5f),
    shallowColor: new THREE.Color(0x2c6e7a),
    swellColor: new THREE.Color(0x1d4e68),
    foamColor: new THREE.Color(0xffedd5),
    oceanEmissive: new THREE.Color(0xf97316),
    emissiveIntensity: 0.05,
    sunsetFactor: 1,
    starlightFactor: 0,
    shadowBounds: { left: -7.5, right: 7.5, top: 7.5, bottom: -7.5, far: 26 },
  },
  starlight: {
    sky: new THREE.Color(0x0b1120),
    horizonColor: new THREE.Color(0x172554),
    fog: new THREE.Color(0x0f172a),
    sunColor: new THREE.Color(0xbfdbfe),
    sunIntensity: 0.45,
    sunPos: new THREE.Vector3(2, 6, 3),
    celestialDir: new THREE.Vector3(5.2, 6.2, -31).normalize(),
    envIntensity: 0.36,
    hemiSky: new THREE.Color(0x38bdf8),
    hemiGround: new THREE.Color(0x1e3a5f),
    hemiIntensity: 0.36,
    oceanColor: new THREE.Color(0x040914),
    shallowColor: new THREE.Color(0x0c243d),
    swellColor: new THREE.Color(0x071529),
    foamColor: new THREE.Color(0x94a3b8),
    oceanEmissive: new THREE.Color(0x0891b2),
    emissiveIntensity: 0.03,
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
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0xfde047, 0.85);
  scene.add(hemiLight);

  // Reusable sky & fog instances so Time-of-Day transitions never reallocate
  const bgColor = new THREE.Color(0x7dd3fc);
  const fogInstance = new THREE.Fog(0x7dd3fc, 22, 62);
  scene.background = bgColor;
  scene.fog = fogInstance;

  // 2. Sand Ground Plane with synchronized Wet-Sand Swash (z ∈ [-3.2, -1.85])
  const { colorMap, bumpMap } = createSandTexture(512);
  const swashUniforms = {
    uTime: { value: 0 },
    uTideSurge: { value: 0 },
    uStarlightFactor: { value: 0 },
  };
  const groundGeo = new THREE.PlaneGeometry(110, 44, 2, 32);
  // Gently slope the northern seabed strictly north of max low-tide (-2.98) so
  // ocean wave troughs never clip sand and low-POV views have zero horizon seam.
  const gPos = groundGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const localY = gPos.getY(i);
    const worldZ = 16.5 - localY;
    if (worldZ < -3.05) {
      const dip = Math.min(1, (-3.05 - worldZ) / 2.45);
      gPos.setZ(i, -dip * 0.48);
    }
  }
  groundGeo.computeVertexNormals();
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
  ground.position.set(0, 0, 16.5);
  ground.receiveShadow = !isSoftwareGl;
  scene.add(ground);

  // 3. Subdivided Stylized Ocean Mesh (140x84 HW / 72x40 SW)
  const foamNoiseMap = createFoamNoiseTexture(256);
  const segX = isSoftwareGl ? 72 : 140;
  const segZ = isSoftwareGl ? 40 : 84;
  const oceanGeo = new THREE.PlaneGeometry(140, 62, segX, segZ);
  const oceanMat = createStylizedWaterMaterial(foamNoiseMap, isSoftwareGl);
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, 0.015, -31.8);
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
  const shadowFocus = new THREE.Vector3(0, 0, 0);
  const desiredSunPos = new THREE.Vector3();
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

  const setShadowFocus = (x: number, z: number) => {
    shadowFocus.set(x, 0, z);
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
    desiredSunPos.copy(target.sunPos).add(shadowFocus);
    sunLight.position.lerp(desiredSunPos, lerpAlpha);
    sunLight.target.position.lerp(shadowFocus, lerpAlpha);
    sunLight.target.updateMatrixWorld();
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

    // Smoothly attenuate IBL intensity so Starlight feels moonlit without losing readability
    scene.environmentIntensity = THREE.MathUtils.lerp(
      scene.environmentIntensity,
      target.envIntensity,
      lerpAlpha
    );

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
    waterUniforms.uCelestialDir.value.lerp(target.celestialDir, lerpAlpha).normalize();
    waterUniforms.uSunColor.value.copy(sunLight.color);
    waterUniforms.uSkyColor.value.copy(bgColor);
    waterUniforms.uHorizonColor.value.lerp(target.horizonColor, lerpAlpha);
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

    // Gliding coastal seagulls with smooth wingbeats
    seagullGroups.forEach((gull, idx) => {
      const phase = totalTime * 0.55 + idx * 2.4;
      gull.position.x = Math.cos(phase) * (5.5 + idx * 1.5);
      gull.position.z = -11 - idx * 2.5 + Math.sin(phase) * 2.2;
      gull.position.y = 4.2 + idx * 0.5 + Math.sin(totalTime * 2 + idx) * 0.18;
      gull.rotation.y = -phase;
      const flap = Math.sin(totalTime * 4.8 + idx * 1.9) * 0.24;
      const leftWing = gull.getObjectByName('Wing_Left');
      const rightWing = gull.getObjectByName('Wing_Right');
      if (leftWing) leftWing.rotation.z = flap;
      if (rightWing) rightWing.rotation.z = -flap;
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
    setShadowFocus,
    setTideSurge,
    triggerCrabReaction,
    triggerBallBounce,
    update,
  };
}
