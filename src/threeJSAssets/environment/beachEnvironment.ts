import * as THREE from 'three';
import { ATMOSPHERE_PRESETS, type TimeOfDay } from './atmospherePresets';
import {
  buildBoardBorders,
  buildCoveSandcastle,
  buildInteractiveBeachBall,
  buildSpiralShellMesh,
  buildStarfishMesh,
  type BeachBallHandle,
  type BoardBorderHandle,
  type BoardBorderStyle,
  type CoveSandcastleHandle,
} from './beachProps';
import { buildBeachSceneryMeshes } from './beachSceneryMeshes';
import { ISLAND_PALM_PLACEMENTS } from './islandLandmarks';
import {
  buildPalmGroveBatched,
  type PalmGroveHandle,
  type PalmPlacement,
} from './palmTreeMeshBuilder';
import { createOceanWaterMesh, SHORELINE_GLSL, type OceanWaterHandle } from './waterShader';
import {
  createFoamNoiseTexture,
  createSandBumpTexture,
  createSandTexture,
} from '../textures/beachSurfaceTextures';

export interface BeachEnvironmentLights {
  hemiLight: THREE.HemisphereLight;
  sunLight: THREE.DirectionalLight;
}

export interface BeachEnvironmentHandle {
  group: THREE.Group;
  sandBumpTexture: THREE.CanvasTexture;
  foamNoiseTexture: THREE.DataTexture;
  ocean: OceanWaterHandle;
  palmGrove: PalmGroveHandle;
  beachBall: BeachBallHandle;
  sandcastle: CoveSandcastleHandle;
  boardBorders: BoardBorderHandle;
  starfishProp: THREE.Group;
  shellProp: THREE.Group;
  setTimeOfDay(tod: TimeOfDay, immediate?: boolean): void;
  getTimeOfDay(): TimeOfDay;
  setBoardBorderStyle(style: BoardBorderStyle): void;
  setBoardModeCulling(isBoardOrMenu: boolean): void;
  setWeatherModifiers(breezeStrength: number, sunShower01: number): void;
  update(dt: number, elapsedTime: number, tideSurge?: number): void;
}

const COVE_PALM_PLACEMENTS: readonly PalmPlacement[] = [
  { x: -4.4, z: 0.4, scale: 1.08, leanX: 0.36, leanZ: -0.22, rotationY: 0.4 },
  { x: -5.8, z: 3.1, scale: 0.96, leanX: 0.28, leanZ: -0.14, rotationY: 1.9 },
  { x: 4.6, z: 0.2, scale: 1.05, leanX: -0.34, leanZ: -0.24, rotationY: -0.5 },
  { x: 6.2, z: 3.4, scale: 0.94, leanX: -0.26, leanZ: -0.15, rotationY: 2.3 },
  { x: -10.5, z: 5.2, scale: 1.12, leanX: 0.25, leanZ: -0.18, rotationY: 0.9 },
  { x: 10.8, z: 5.5, scale: 1.1, leanX: -0.24, leanZ: -0.2, rotationY: -1.2 },
  { x: 1.8, z: 6.8, scale: 1.0, leanX: -0.18, leanZ: -0.2, rotationY: 0.2 },
  { x: -2.4, z: 7.4, scale: 0.95, leanX: 0.22, leanZ: -0.15, rotationY: 2.8 },
];

function createSlopedBeachGround(
  sandMap: THREE.CanvasTexture,
  sandBump: THREE.CanvasTexture,
  swashUniforms: {
    uSwashTime: THREE.IUniform<number>;
    uSwashSurge: THREE.IUniform<number>;
    uSwashBiolum: THREE.IUniform<number>;
  },
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(110, 44, 64, 48);
  geo.rotateX(-Math.PI / 2);

  // Slope seabed downward for worldZ < -3.05 down to -0.48m so wave troughs never clip dry sand
  const centerZ = 10.0;
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const localZ = pos.getZ(i);
    const worldZ = localZ + centerZ;
    let y = 0;
    if (worldZ < -3.05) {
      const t = THREE.MathUtils.clamp((-3.05 - worldZ) / 6.5, 0, 1);
      y = -0.48 * t * t * (3 - 2 * t);
    } else if (worldZ > 17.5) {
      // Gentle outer perimeter dune berm behind the playable 45m x 35m island fence
      const d = THREE.MathUtils.clamp((worldZ - 17.5) / 10.0, 0, 1);
      y = d * 0.85 + Math.sin(x * 0.22) * 0.2 * d;
    }
    pos.setY(i, y);
  }
  geo.computeVertexNormals();

  sandMap.repeat.set(22, 9);
  sandBump.repeat.set(22, 9);

  const mat = new THREE.MeshStandardMaterial({
    map: sandMap,
    bumpMap: sandBump,
    bumpScale: 0.032,
    roughness: 0.92,
    metalness: 0.02,
  });

  // Synchronized Wet-Sand Swash shader hook reusing SHORELINE_GLSL across (t, t-0.85, t-1.70)
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSwashTime = swashUniforms.uSwashTime;
    shader.uniforms.uSwashSurge = swashUniforms.uSwashSurge;
    shader.uniforms.uSwashBiolum = swashUniforms.uSwashBiolum;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSandWorldPos;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvSandWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSwashTime;
        uniform float uSwashSurge;
        uniform float uSwashBiolum;
        varying vec3 vSandWorldPos;
        ${SHORELINE_GLSL}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float sz0 = computeShoreZ(vSandWorldPos.x, uSwashTime, uSwashSurge);
        float sz1 = computeShoreZ(vSandWorldPos.x, uSwashTime - 0.85, uSwashSurge);
        float sz2 = computeShoreZ(vSandWorldPos.x, uSwashTime - 1.70, uSwashSurge);
        float maxWetZ = min(-1.85, max(sz0, max(sz1, sz2)) + 0.42);
        float wetMask = smoothstep(maxWetZ + 0.34, maxWetZ - 0.22, vSandWorldPos.z) * step(vSandWorldPos.z, -1.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.56, wetMask);
        diffuseColor.rgb += vec3(0.08, 0.48, 0.58) * uSwashBiolum * wetMask * 0.35;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.14, wetMask);`,
      );
  };
  mat.customProgramCacheKey = () => 'beach_wet_sand_swash_v1';

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'beach_ground';
  mesh.position.set(0, 0, centerZ);
  mesh.receiveShadow = true;
  return mesh;
}

function createCelestialGroup(): {
  group: THREE.Group;
  sunDisc: THREE.Mesh;
  godRay: THREE.Mesh;
  moonDisc: THREE.Mesh;
  stars: THREE.Points;
  starSizes: Float32Array;
  update(elapsedTime: number): void;
} {
  const group = new THREE.Group();
  group.name = 'celestial_bodies';

  // Sunset Horizon Sun Disc at (-4.5, 4.2, -32) + subtle golden god-ray (#87)
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(2.6, 24),
    new THREE.MeshBasicMaterial({ color: '#fde68a', fog: false }),
  );
  sunDisc.position.set(-4.5, 4.2, -32);
  sunDisc.visible = false;
  group.add(sunDisc);

  const godRay = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 9),
    new THREE.MeshBasicMaterial({
      color: '#fdba74',
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      fog: false,
    }),
  );
  godRay.position.set(-4.5, 4.6, -32.4);
  godRay.visible = false;
  group.add(godRay);

  // Starlight Moon at (5.2, 6.2, -31)
  const moonDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1.75, 24),
    new THREE.MeshBasicMaterial({ color: '#e0f2fe', fog: false }),
  );
  moonDisc.position.set(5.2, 6.2, -31);
  moonDisc.visible = false;
  group.add(moonDisc);

  // 140 twinkling stars in 1 Points draw call
  const starCount = 140;
  const starPos = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  let seed = 0x57a401;
  const rand = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = 0; i < starCount; i++) {
    const az = (rand() - 0.5) * Math.PI * 1.4;
    const el = 0.14 + rand() * 0.72;
    const radius = 56;
    starPos[i * 3] = Math.sin(az) * Math.cos(el) * radius;
    starPos[i * 3 + 1] = Math.sin(el) * radius;
    starPos[i * 3 + 2] = -Math.cos(az) * Math.cos(el) * radius;
    starSizes[i] = 0.5 + rand() * 0.5;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: '#e0f2fe',
    size: 0.34,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.9,
    fog: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.name = 'starlight_stars';
  stars.visible = false;
  group.add(stars);

  return {
    group,
    sunDisc,
    godRay,
    moonDisc,
    stars,
    starSizes,
    update(elapsedTime: number): void {
      if (stars.visible) {
        starMat.opacity = 0.72 + Math.sin(elapsedTime * 2.2) * 0.22;
      }
      if (godRay.visible) {
        (godRay.material as THREE.MeshBasicMaterial).opacity =
          0.11 + Math.sin(elapsedTime * 0.8) * 0.04;
      }
    },
  };
}

export function createBeachEnvironment(
  scene: THREE.Scene,
  lights: BeachEnvironmentLights,
  isSoftwareGl: boolean,
): BeachEnvironmentHandle {
  const group = new THREE.Group();
  group.name = 'beach_environment';

  const sandTexture = createSandTexture();
  const sandBumpTexture = createSandBumpTexture();
  const foamNoiseTexture = createFoamNoiseTexture();

  const swashUniforms = {
    uSwashTime: { value: 0 },
    uSwashSurge: { value: 0 },
    uSwashBiolum: { value: 0 },
  };

  const ground = createSlopedBeachGround(sandTexture, sandBumpTexture, swashUniforms);
  group.add(ground);

  const ocean = createOceanWaterMesh(foamNoiseTexture, isSoftwareGl);
  group.add(ocean.mesh);

  const celestial = createCelestialGroup();
  group.add(celestial.group);

  const palmGrove = buildPalmGroveBatched([...COVE_PALM_PLACEMENTS, ...ISLAND_PALM_PLACEMENTS]);
  group.add(palmGrove.group);

  const scenery = buildBeachSceneryMeshes();
  group.add(scenery);

  const sandcastle = buildCoveSandcastle([1.24, 0, -1.18]);
  group.add(sandcastle.group);

  const beachBall = buildInteractiveBeachBall([-1.28, 0.24, -1.02]);
  group.add(beachBall.group);

  const boardBorders = buildBoardBorders();
  group.add(boardBorders.group);

  // Accent starfish & spiral shells resting around the sand board
  const starfishA = buildStarfishMesh('#f97316', 0.95);
  starfishA.position.set(-0.92, 0.025, 0.28);
  starfishA.rotation.y = 0.6;
  group.add(starfishA);

  const shellA = buildSpiralShellMesh('#fde68a', 0.9);
  shellA.position.set(0.95, 0.032, 0.22);
  shellA.rotation.y = -0.7;
  group.add(shellA);

  // Atmosphere lerp state (zero per-frame allocations)
  let targetTod: TimeOfDay = 'sunny';
  let breezeStrength = 1.0;
  let sunShower01 = 0;
  const curSky = ATMOSPHERE_PRESETS.sunny.skyColor.clone();
  const curFog = ATMOSPHERE_PRESETS.sunny.fogColor.clone();
  const curSunDir = ATMOSPHERE_PRESETS.sunny.sunPosition.clone().normalize();

  const applyPresetImmediate = (tod: TimeOfDay): void => {
    const p = ATMOSPHERE_PRESETS[tod];
    curSky.copy(p.skyColor);
    curFog.copy(p.fogColor);
    scene.background = curSky;
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.copy(curFog);
      scene.fog.near = p.fogNear;
      scene.fog.far = p.fogFar;
    }
    lights.hemiLight.color.copy(p.hemiSkyColor);
    lights.hemiLight.groundColor.copy(p.hemiGroundColor);
    lights.hemiLight.intensity = p.hemiIntensity;
    lights.sunLight.color.copy(p.sunColor);
    lights.sunLight.intensity = p.sunIntensity;
    lights.sunLight.position.copy(p.sunPosition);
    scene.environmentIntensity = p.iblIntensity;

    const u = ocean.material.uniforms;
    (u.uShallowColor.value as THREE.Color).copy(p.waterShallow);
    (u.uSwellColor.value as THREE.Color).copy(p.waterSwell);
    (u.uDeepColor.value as THREE.Color).copy(p.waterDeep);
    (u.uSkyReflectColor.value as THREE.Color).copy(p.waterSkyReflect);
    (u.uFoamTint.value as THREE.Color).copy(p.foamTint);
    (u.uSunColor.value as THREE.Color).copy(p.sunSpecularColor);
    curSunDir.copy(p.sunPosition).normalize();
    (u.uSunDir.value as THREE.Vector3).copy(curSunDir);
    (u.uCelestialDir.value as THREE.Vector3).copy(p.celestialRibbonDir);
    u.uBiolumIntensity.value = p.biolumIntensity;
    swashUniforms.uSwashBiolum.value = p.biolumIntensity;

    // Mutual celestial exclusivity (Sunset sun disc vs Starlight moon + stars)
    celestial.sunDisc.visible = p.showSunDisc;
    celestial.godRay.visible = p.showSunDisc;
    celestial.moonDisc.visible = p.showMoonAndStars;
    celestial.stars.visible = p.showMoonAndStars;
  };

  applyPresetImmediate('sunny');

  return {
    group,
    sandBumpTexture,
    foamNoiseTexture,
    ocean,
    palmGrove,
    beachBall,
    sandcastle,
    boardBorders,
    starfishProp: starfishA,
    shellProp: shellA,
    setTimeOfDay(tod: TimeOfDay, immediate = false): void {
      targetTod = tod;
      const p = ATMOSPHERE_PRESETS[tod];
      celestial.sunDisc.visible = p.showSunDisc;
      celestial.godRay.visible = p.showSunDisc;
      celestial.moonDisc.visible = p.showMoonAndStars;
      celestial.stars.visible = p.showMoonAndStars;
      if (immediate) {
        applyPresetImmediate(tod);
      }
    },
    getTimeOfDay(): TimeOfDay {
      return targetTod;
    },
    setBoardBorderStyle(style: BoardBorderStyle): void {
      boardBorders.setStyle(style);
    },
    setBoardModeCulling(_isBoardOrMenu: boolean): void {
      // Far-island landmark culling is coordinated by IslandRuntimeController
    },
    setWeatherModifiers(breeze: number, shower01: number): void {
      breezeStrength = Math.max(0.4, breeze);
      sunShower01 = THREE.MathUtils.clamp(shower01, 0, 1);
    },
    update(dt: number, elapsedTime: number, tideSurge = 0): void {
      const alpha = 1 - Math.exp(-3.6 * dt);
      const p = ATMOSPHERE_PRESETS[targetTod];

      curSky.lerp(p.skyColor, alpha);
      curFog.lerp(p.fogColor, alpha);
      scene.background = curSky;
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.copy(curFog);
        const targetNear = THREE.MathUtils.lerp(p.fogNear, 18, sunShower01);
        scene.fog.near = THREE.MathUtils.lerp(scene.fog.near, targetNear, alpha);
      }
      lights.hemiLight.color.lerp(p.hemiSkyColor, alpha);
      lights.hemiLight.groundColor.lerp(p.hemiGroundColor, alpha);
      lights.hemiLight.intensity = THREE.MathUtils.lerp(
        lights.hemiLight.intensity,
        p.hemiIntensity,
        alpha,
      );
      lights.sunLight.color.lerp(p.sunColor, alpha);
      const targetSunIntensity = p.sunIntensity * THREE.MathUtils.lerp(1.0, 0.72, sunShower01);
      lights.sunLight.intensity = THREE.MathUtils.lerp(
        lights.sunLight.intensity,
        targetSunIntensity,
        alpha,
      );
      lights.sunLight.position.lerp(p.sunPosition, alpha);
      scene.environmentIntensity = THREE.MathUtils.lerp(
        scene.environmentIntensity,
        p.iblIntensity,
        alpha,
      );

      const u = ocean.material.uniforms;
      (u.uShallowColor.value as THREE.Color).lerp(p.waterShallow, alpha);
      (u.uSwellColor.value as THREE.Color).lerp(p.waterSwell, alpha);
      (u.uDeepColor.value as THREE.Color).lerp(p.waterDeep, alpha);
      (u.uSkyReflectColor.value as THREE.Color).lerp(p.waterSkyReflect, alpha);
      (u.uFoamTint.value as THREE.Color).lerp(p.foamTint, alpha);
      (u.uSunColor.value as THREE.Color).lerp(p.sunSpecularColor, alpha);
      curSunDir.copy(lights.sunLight.position).normalize();
      (u.uSunDir.value as THREE.Vector3).copy(curSunDir);
      (u.uCelestialDir.value as THREE.Vector3).lerp(p.celestialRibbonDir, alpha);
      u.uBiolumIntensity.value = THREE.MathUtils.lerp(
        u.uBiolumIntensity.value as number,
        p.biolumIntensity,
        alpha,
      );

      swashUniforms.uSwashTime.value = elapsedTime;
      swashUniforms.uSwashSurge.value = tideSurge;
      swashUniforms.uSwashBiolum.value = u.uBiolumIntensity.value as number;

      ocean.update(elapsedTime, tideSurge);
      celestial.update(elapsedTime);
      palmGrove.update(elapsedTime, breezeStrength);
      beachBall.update(dt);
      sandcastle.setMoatFill(0.5 + Math.sin(elapsedTime * 0.9) * 0.35);
      sandcastle.update(dt, elapsedTime);
    },
  };
}
