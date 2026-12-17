import * as THREE from 'three';
import { ATMOSPHERE_PRESETS } from './atmospherePresets';

/**
 * Shared shoreline formula used identically by both the Ocean Water Shader
 * and the Beach Ground Wet-Sand Swash onBeforeCompile hook.
 * Strictly bounded z in [-2.98, -1.86] at surge = 0, clear of Buster and the 3x3 board.
 */
export const SHORELINE_GLSL = /* glsl */ `
float computeShoreZ(float x, float t, float surge) {
  return -2.42
    + sin(1.15 * t + 0.18 * x) * 0.36
    + sin(2.3 * t + 0.42 * x + 0.6) * 0.09
    + cos(0.11 * x) * 0.08
    + surge * 0.12;
}
`;

const WATER_VERTEX_SHADER = /* glsl */ `
#include <common>
#include <fog_pars_vertex>

uniform float uTime;
uniform float uSurge;

varying vec3 vWorldPos;
varying vec3 vNormalWorld;
varying float vShoreDist;
varying float vCrestFactor;

${SHORELINE_GLSL}

void main() {
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  float x = worldPosition.x;
  float z = worldPosition.z;
  float shoreZ = computeShoreZ(x, uTime, uSurge);
  float shoreDist = max(0.0, shoreZ - z);
  float atten = smoothstep(0.0, 2.2, shoreDist);

  // Layer 1: Sharpened primary swell
  float p1 = z * 0.62 + uTime * 1.45 + x * 0.05;
  float w1 = (sin(p1) + 0.35 * sin(2.0 * p1)) * 0.068 * atten;
  float dw1dZ = (cos(p1) * 0.62 + 0.7 * cos(2.0 * p1) * 0.62) * 0.068 * atten;
  float dw1dX = (cos(p1) * 0.05 + 0.7 * cos(2.0 * p1) * 0.05) * 0.068 * atten;

  // Layer 2: Oblique cross-swell
  float p2 = x * 0.34 - z * 0.44 + uTime * 1.15;
  float w2 = sin(p2) * 0.038 * atten;
  float dw2dX = cos(p2) * 0.34 * 0.038 * atten;
  float dw2dZ = -cos(p2) * 0.44 * 0.038 * atten;

  // Layer 3: Medium chop
  float p3 = x * 0.85 + z * 0.92 - uTime * 2.1;
  float w3 = sin(p3) * 0.018 * atten;
  float dw3dX = cos(p3) * 0.85 * 0.018 * atten;
  float dw3dZ = cos(p3) * 0.92 * 0.018 * atten;

  // Layer 4: Shoaling curl lift near breaking band
  float shoalBand = exp(-pow((shoreDist - 1.15) / 0.82, 2.0));
  float curlPhase = sin(uTime * 1.45 + x * 0.18 + 0.4);
  float curlLift = max(0.0, curlPhase) * shoalBand;
  float w4Y = curlLift * 0.075;
  float w4Z = curlLift * 0.065;

  // Edge taper near shoreline so wave never pokes harshly into dry sand
  float edgeTaper = smoothstep(0.0, 0.38, shoreDist);
  float waveY = (w1 + w2 + w3 + w4Y) * edgeTaper;

  // Nearshore floor clamp so troughs stay gently above seabed slope
  float floorY = mix(0.008, -0.32, smoothstep(0.0, 4.5, shoreDist));
  worldPosition.y = max(floorY, worldPosition.y + waveY);
  worldPosition.z += w4Z * edgeTaper;

  float dYdX = (dw1dX + dw2dX + dw3dX) * edgeTaper;
  float dYdZ = (dw1dZ + dw2dZ + dw3dZ) * edgeTaper;
  vNormalWorld = normalize(vec3(-dYdX, 1.0, -dYdZ));
  vWorldPos = worldPosition.xyz;
  vShoreDist = shoreDist;
  vCrestFactor = clamp((w1 + w2 + w4Y) * 6.5 + curlLift * 0.7, 0.0, 1.0);

  vec4 mvPosition = viewMatrix * worldPosition;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
#include <common>
#include <fog_pars_fragment>

uniform float uTime;
uniform float uSurge;
uniform float uQuality;
uniform float uBiolumIntensity;
uniform sampler2D uFoamNoise;
uniform vec3 uShallowColor;
uniform vec3 uSwellColor;
uniform vec3 uDeepColor;
uniform vec3 uSkyReflectColor;
uniform vec3 uFoamTint;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform vec3 uCelestialDir;

varying vec3 vWorldPos;
varying vec3 vNormalWorld;
varying float vShoreDist;
varying float vCrestFactor;

${SHORELINE_GLSL}

void main() {
  float shoreZ = computeShoreZ(vWorldPos.x, uTime, uSurge);
  float shoreDist = shoreZ - vWorldPos.z;
  if (shoreDist < -0.04) {
    discard;
  }

  vec3 N = normalize(vNormalWorld);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uSunDir);

  // Sample periodic foam/glitter/cloud noise
  vec2 uvA = vWorldPos.xz * 0.24 + vec2(uTime * 0.025, uTime * 0.06);
  vec2 uvB = vWorldPos.xz * 0.42 - vec2(uTime * 0.032, -uTime * 0.045);
  vec3 noiseA = texture2D(uFoamNoise, uvA).rgb;
  vec3 noiseB = texture2D(uFoamNoise, uvB).rgb;

  // 3-band depth color (shallow turquoise -> cerulean swell -> deep azure)
  float shallowMix = smoothstep(0.0, 3.6, shoreDist);
  float deepMix = smoothstep(3.2, 22.0, shoreDist);
  vec3 baseColor = mix(uShallowColor, uSwellColor, shallowMix);
  baseColor = mix(baseColor, uDeepColor, deepMix);

  // Dual-sine shallow caustics (skipped when uQuality < 0.5 in software WebGL)
  if (uQuality > 0.5) {
    float c1 = sin(vWorldPos.x * 3.1 + uTime * 1.8 + sin(vWorldPos.z * 2.4 - uTime));
    float c2 = sin(vWorldPos.z * 3.4 - uTime * 1.5 + cos(vWorldPos.x * 2.1 + uTime * 0.9));
    float caustic = pow(max(0.0, (c1 * c2 + 1.0) * 0.5), 3.0);
    float shallowMask = 1.0 - smoothstep(0.2, 5.2, shoreDist);
    baseColor += vec3(0.28, 0.42, 0.45) * caustic * shallowMask * (0.45 + 0.35 * noiseA.b);
  }

  // Wrap toon diffuse lighting
  float wrapDiff = clamp((dot(N, L) + 0.55) / 1.55, 0.0, 1.0);
  vec3 litColor = baseColor * (0.64 + 0.42 * wrapDiff);

  // Schlick Fresnel sky mirror reflection
  float NdotV = max(dot(N, V), 0.0);
  float fresnel = 0.14 + 0.86 * pow(1.0 - NdotV, 3.2);
  litColor = mix(litColor, uSkyReflectColor, fresnel * 0.58);

  // Dual specular glitter + celestial horizon reflection ribbon
  vec3 H = normalize(L + V);
  float glitterNoise = noiseA.g * 0.55 + noiseB.g * 0.45;
  float specBroad = pow(max(dot(N, H), 0.0), 36.0) * 0.35;
  float specGlint = pow(max(dot(N, H), 0.0), 160.0) * smoothstep(0.54, 0.86, glitterNoise) * 1.35;
  litColor += uSunColor * (specBroad + specGlint);

  vec3 celH = normalize(normalize(uCelestialDir) + V);
  float ribbon = pow(max(dot(N, celH), 0.0), 42.0) * smoothstep(1.5, 16.0, shoreDist);
  litColor += uSunColor * ribbon * (0.35 + 0.65 * noiseB.g) * 0.72;

  // Starlight shoreline bioluminescence
  float biolumMask = exp(-pow((shoreDist - 0.32) / 0.58, 2.0));
  float biolumPulse = 0.65 + 0.35 * sin(uTime * 2.4 + vWorldPos.x * 0.9);
  litColor += vec3(0.13, 0.83, 0.93) * uBiolumIntensity * biolumMask * (0.55 + 0.75 * noiseA.r) * biolumPulse;

  // 3-layer lacy foam: (1) leading swash rim & trails, (2) breaking surf lip, (3) crest whitecaps
  float voronoiWeb = max(noiseA.r, noiseB.r * 0.8);
  float leadRim = smoothstep(0.46, 0.0, shoreDist) * (0.65 + 0.55 * voronoiWeb);
  float surfLip = exp(-pow((shoreDist - 1.15) / 0.52, 2.0)) * smoothstep(0.32, 0.78, voronoiWeb * 0.75 + noiseB.b * 0.55);
  float whitecaps = smoothstep(0.55, 0.95, vCrestFactor) * smoothstep(0.42, 0.82, voronoiWeb) * smoothstep(1.0, 5.0, shoreDist);
  float foamAmount = clamp(leadRim + surfLip * 0.88 + whitecaps * 0.65, 0.0, 1.0);
  litColor = mix(litColor, uFoamTint, foamAmount);

  // Soft shoreline alpha feathering for seamless blending onto wet sand
  float alpha = smoothstep(-0.04, 0.22, shoreDist);
  alpha = max(alpha, leadRim * 0.92);

  gl_FragColor = vec4(litColor, clamp(alpha, 0.0, 0.96));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

export interface OceanWaterHandle {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  update(time: number, surge: number): void;
  setQuality(highQuality: boolean): void;
  dispose(): void;
}

export function createOceanWaterMesh(
  foamNoiseTexture: THREE.Texture,
  isSoftwareGl: boolean,
): OceanWaterHandle {
  const segX = isSoftwareGl ? 72 : 140;
  const segZ = isSoftwareGl ? 40 : 84;
  const geometry = new THREE.PlaneGeometry(140, 62, segX, segZ);
  geometry.rotateX(-Math.PI / 2);

  const sunny = ATMOSPHERE_PRESETS.sunny;
  const uniforms: Record<string, THREE.IUniform> = {
    ...THREE.UniformsLib.fog,
    uTime: { value: 0 },
    uSurge: { value: 0 },
    uQuality: { value: isSoftwareGl ? 0.0 : 1.0 },
    uBiolumIntensity: { value: sunny.biolumIntensity },
    uFoamNoise: { value: foamNoiseTexture },
    uShallowColor: { value: sunny.waterShallow.clone() },
    uSwellColor: { value: sunny.waterSwell.clone() },
    uDeepColor: { value: sunny.waterDeep.clone() },
    uSkyReflectColor: { value: sunny.waterSkyReflect.clone() },
    uFoamTint: { value: sunny.foamTint.clone() },
    uSunColor: { value: sunny.sunSpecularColor.clone() },
    uSunDir: { value: sunny.sunPosition.clone().normalize() },
    uCelestialDir: { value: sunny.celestialRibbonDir.clone() },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: WATER_VERTEX_SHADER,
    fragmentShader: WATER_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: true,
    fog: true,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'ocean_water';
  mesh.position.set(0, 0.015, -31.8);
  mesh.renderOrder = 2;

  return {
    mesh,
    material,
    update(time: number, surge: number): void {
      material.uniforms.uTime.value = time;
      material.uniforms.uSurge.value = surge;
    },
    setQuality(highQuality: boolean): void {
      material.uniforms.uQuality.value = highQuality ? 1.0 : 0.0;
    },
    dispose(): void {
      geometry.dispose();
      material.dispose();
    },
  };
}
