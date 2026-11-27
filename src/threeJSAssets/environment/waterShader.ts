import * as THREE from 'three';

/**
 * Shared GLSL shoreline wave function used by both the ocean water shader
 * and the sand ground's wet-sand swash onBeforeCompile extension.
 * Bounded so ambient swash (surge = 0) stays strictly within z ∈ [-2.98, -1.86],
 * safely clear of dog (z = -1.68) and boardPlane (z >= -1.125).
 */
export const SHORELINE_GLSL = /* glsl */ `
float computeShoreZ(float x, float t, float surge) {
  float primary = sin(t * 1.15 + x * 0.18) * 0.36;
  float secondary = sin(t * 2.3 + x * 0.42 + 0.6) * 0.09;
  float curve = cos(x * 0.11) * 0.08;
  return -2.42 + primary + secondary + curve + surge * 0.12;
}
`;

export interface WaterUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uTideSurge: THREE.IUniform<number>;
  uQuality: THREE.IUniform<number>;
  uDeepColor: THREE.IUniform<THREE.Color>;
  uShallowColor: THREE.IUniform<THREE.Color>;
  uSwellColor: THREE.IUniform<THREE.Color>;
  uEmissiveColor: THREE.IUniform<THREE.Color>;
  uEmissiveIntensity: THREE.IUniform<number>;
  uFoamColor: THREE.IUniform<THREE.Color>;
  uFoamEmissive: THREE.IUniform<THREE.Color>;
  uSunDir: THREE.IUniform<THREE.Vector3>;
  uCelestialDir: THREE.IUniform<THREE.Vector3>;
  uSunColor: THREE.IUniform<THREE.Color>;
  uSkyColor: THREE.IUniform<THREE.Color>;
  uHorizonColor: THREE.IUniform<THREE.Color>;
  uStarlightFactor: THREE.IUniform<number>;
  uSunsetFactor: THREE.IUniform<number>;
  uFoamNoise: THREE.IUniform<THREE.Texture>;
}

const WATER_VERTEX_SHADER = /* glsl */ `
uniform float uTime;
uniform float uTideSurge;
uniform float uQuality;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying float vCrest;
varying float vShoreDist;

#include <fog_pars_vertex>

${SHORELINE_GLSL}

void main() {
  vec4 worldPos4 = modelMatrix * vec4(position, 1.0);
  vec3 worldPos = worldPos4.xyz;

  float shoreZ = computeShoreZ(worldPos.x, uTime, uTideSurge);
  float shoreDist = shoreZ - worldPos.z;
  float waveAtten = smoothstep(0.0, 2.2, max(0.0, shoreDist));

  // 1. Primary shoreward swell (sharpened cartoony crest)
  vec2 d1 = normalize(vec2(0.08, 1.0));
  float f1 = 1.14;
  float p1 = dot(worldPos.xz, d1) * f1 - uTime * 1.85;
  float a1 = 0.105 * waveAtten;
  float y1 = a1 * (sin(p1) + 0.35 * sin(2.0 * p1));
  float dp1 = a1 * f1 * (cos(p1) + 0.70 * cos(2.0 * p1));

  // 2. Oblique cross-swell
  vec2 d2 = normalize(vec2(-0.28, 0.96));
  float f2 = 1.65;
  float p2 = dot(worldPos.xz, d2) * f2 - uTime * 1.45;
  float a2 = 0.062 * waveAtten;
  float y2 = a2 * sin(p2);
  float dp2 = a2 * f2 * cos(p2);

  // 3. Medium surface chop
  vec2 d3 = normalize(vec2(0.22, 0.97));
  float f3 = 2.95;
  float p3 = dot(worldPos.xz, d3) * f3 - uTime * 2.35;
  float a3 = 0.028 * waveAtten * (0.6 + 0.4 * uQuality);
  float y3 = a3 * sin(p3);
  float dp3 = a3 * f3 * cos(p3);

  // 4. Shoaling curl lift near the breaking shoreline band
  float shoalBand = smoothstep(0.15, 0.95, shoreDist) * (1.0 - smoothstep(1.25, 2.6, shoreDist));
  float curlWave = max(0.0, sin(p1 + 0.4));
  float y4 = shoalBand * curlWave * 0.075;
  float zLean = shoalBand * curlWave * 0.065;

  float totalY = y1 + y2 + y3 + y4;
  // Smoothly taper water height to kiss the sand at the shoreline edge and keep
  // nearshore wave troughs slightly above the flat seabed so sand never pokes through
  float edgeTaper = smoothstep(0.0, 0.45, max(0.0, shoreDist));
  float rawWaterY = mix(0.004, worldPos.y + totalY, edgeTaper);
  float nearshoreFloor = mix(0.006, -0.35, smoothstep(0.75, 2.6, max(0.0, shoreDist)));
  worldPos.y = max(nearshoreFloor, rawWaterY);
  worldPos.z += zLean;

  float dYdX = dp1 * d1.x + dp2 * d2.x + dp3 * d3.x;
  float dYdZ = dp1 * d1.y + dp2 * d2.y + dp3 * d3.y;

  vWorldPos = worldPos;
  vNormal = normalize(vec3(-dYdX, 1.0, -dYdZ));
  vCrest = clamp((totalY / 0.16) * 0.5 + 0.5, 0.0, 1.0) * waveAtten;
  vShoreDist = shoreDist;

  vec4 mvPosition = viewMatrix * vec4(worldPos, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
uniform float uTime;
uniform float uQuality;
uniform vec3 uDeepColor;
uniform vec3 uShallowColor;
uniform vec3 uSwellColor;
uniform vec3 uEmissiveColor;
uniform float uEmissiveIntensity;
uniform vec3 uFoamColor;
uniform vec3 uFoamEmissive;
uniform vec3 uSunDir;
uniform vec3 uCelestialDir;
uniform vec3 uSunColor;
uniform vec3 uSkyColor;
uniform vec3 uHorizonColor;
uniform float uStarlightFactor;
uniform float uSunsetFactor;
uniform sampler2D uFoamNoise;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying float vCrest;
varying float vShoreDist;

#include <fog_pars_fragment>

void main() {
  if (vShoreDist < -0.04) {
    discard;
  }

  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uSunDir);
  vec3 C = normalize(uCelestialDir);
  vec3 H = normalize(C + V);
  vec3 R = reflect(-V, N);

  // 1. Shallow-to-deep water body color
  float shallowMix = smoothstep(0.0, 2.8, max(0.0, vShoreDist));
  float deepMix = smoothstep(2.2, 12.0, max(0.0, vShoreDist));
  vec3 waterColor = mix(uShallowColor, uSwellColor, shallowMix);
  waterColor = mix(waterColor, uDeepColor, deepMix);

  // Stylized shoreline caustic ribbons in sunlit/sunset shallows (muted at night)
  float dayLightness = 1.0 - uStarlightFactor * 0.82;
  if (uQuality > 0.5 && vShoreDist > 0.0 && vShoreDist < 3.2) {
    float c1 = sin(vWorldPos.x * 3.1 + uTime * 1.9 + sin(vWorldPos.z * 2.4 - uTime * 1.4));
    float c2 = sin(vWorldPos.x * 2.3 - uTime * 1.5 + cos(vWorldPos.z * 3.2 + uTime * 1.2));
    float caustic = smoothstep(0.62, 0.95, 0.5 + 0.25 * (c1 + c2));
    float causticMask = (1.0 - smoothstep(0.6, 3.2, vShoreDist)) * smoothstep(0.02, 0.25, vShoreDist);
    waterColor += uShallowColor * caustic * causticMask * 0.22 * dayLightness;
  }

  // 2. Stylized wrap diffuse shading
  float NdotL = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
  float toonLight = mix(0.60, 1.06, smoothstep(0.22, 0.85, NdotL));
  waterColor *= toonLight;

  // 3. Physically grounded Fresnel sky reflection across Sunny, Sunset, and Starlight
  float skyElevation = clamp(R.y * 2.2, 0.0, 1.0);
  vec3 reflectedSky = mix(uHorizonColor, uSkyColor, smoothstep(0.0, 0.85, skyElevation));
  // Subtle golden horizon warmth during sunset & cool moonlit indigo sheen at night
  float horizonBand = pow(1.0 - skyElevation, 2.6);
  reflectedSky += uSunColor * horizonBand * (0.28 * uSunsetFactor + 0.09 * uStarlightFactor);

  float ndotv = max(dot(N, V), 0.0);
  float schlickFresnel = 0.14 + 0.86 * pow(1.0 - ndotv, 3.2);
  float distanceReflect = smoothstep(1.2, 16.0, max(0.0, vShoreDist));
  float reflectStrength = clamp(
    schlickFresnel * (0.58 + 0.34 * distanceReflect) + distanceReflect * 0.18,
    0.0,
    0.88
  );
  // Keep very shallow swash translucent enough to read sand depth, stronger sky mirror offshore
  float shoreReflectFade = smoothstep(0.05, 1.15, max(0.0, vShoreDist));
  waterColor = mix(waterColor, reflectedSky, reflectStrength * (0.35 + 0.65 * shoreReflectFade));

  // 4. Crisp sun / sunset path / moonlit specular glitter reflection
  float glitterNoise = texture2D(uFoamNoise, vWorldPos.xz * 0.55 + vec2(uTime * 0.04, -uTime * 0.05)).g;
  float specBase = max(dot(N, H), 0.0);
  float crispSpec = smoothstep(0.90, 0.96, specBase);
  float broadSpec = pow(specBase, 20.0) * (0.24 + uSunsetFactor * 0.36 + uStarlightFactor * 0.18);
  // Shimmering reflection ribbon aligned toward the sun disc (sunset) or moon (starlight)
  float reflAlign = max(dot(normalize(vec3(R.x, max(0.02, R.y * 0.45), R.z)), C), 0.0);
  float celestialRibbon = pow(reflAlign, 22.0) * (0.15 + uSunsetFactor * 0.72 + uStarlightFactor * 0.52);
  float glitter = crispSpec * smoothstep(0.32, 0.74, glitterNoise) * (1.05 + uSunsetFactor * 0.55 + uStarlightFactor * 0.35);
  waterColor += uSunColor * (glitter + broadSpec + celestialRibbon * (0.65 + 0.35 * glitterNoise));

  // Gentle bioluminescence confined near shoreline ripples at Starlight (not flooding deep sea)
  float bioPulse = 0.5 + 0.5 * sin(uTime * 2.6 + vWorldPos.x * 0.35);
  float shoreBioZone = (1.0 - smoothstep(0.6, 3.6, max(0.0, vShoreDist))) * smoothstep(0.0, 0.25, vShoreDist);
  waterColor += uEmissiveColor * (uEmissiveIntensity + uStarlightFactor * shoreBioZone * bioPulse * 0.16);

  // 4. Three-layer lacy foam system
  vec2 uv1 = vWorldPos.xz * vec2(0.38, 0.48) + vec2(uTime * 0.03, uTime * 0.07);
  vec2 uv2 = vWorldPos.xz * vec2(0.75, 0.90) - vec2(uTime * 0.02, uTime * 0.045);
  vec3 foam1 = texture2D(uFoamNoise, uv1).rgb;
  vec3 foam2 = texture2D(uFoamNoise, uv2).rgb;
  float lacyPattern = clamp(foam1.r * 0.72 + foam2.r * 0.48, 0.0, 1.0);
  float cloudBreakup = foam1.b;

  // Layer A: Wave-crest whitecaps
  float slopeSteepness = 1.0 - N.y;
  float crestTrigger = smoothstep(0.62, 0.88, vCrest + slopeSteepness * 1.35);
  float crestFoam = smoothstep(0.36, 0.62, lacyPattern * crestTrigger * (0.65 + 0.35 * cloudBreakup));

  // Layer B: Breaking shoreline surf lip
  float surfZone = smoothstep(0.28, 0.75, vShoreDist) * (1.0 - smoothstep(0.85, 1.85, vShoreDist));
  float surfWave = smoothstep(0.35, 0.85, 0.5 + 0.5 * sin(vWorldPos.z * 2.1 - uTime * 1.85 + vWorldPos.x * 0.18));
  float surfFoam = smoothstep(0.30, 0.58, lacyPattern * surfZone * (0.45 + 0.55 * surfWave));

  // Layer C: Leading shoreline swash rim & dissipating lacy trails
  float edgeRim = 1.0 - smoothstep(0.0, 0.14, abs(vShoreDist - 0.03));
  float trailZone = (1.0 - smoothstep(0.06, 0.65, max(0.0, vShoreDist)));
  float trailFoam = smoothstep(0.34, 0.64, lacyPattern * cloudBreakup * trailZone * 1.25);
  float swashFoam = max(edgeRim * 0.92, trailFoam);

  float totalFoam = clamp(max(crestFoam * 0.85, max(surfFoam, swashFoam)), 0.0, 1.0);

  vec3 foamShade = uFoamColor + uFoamEmissive * (uStarlightFactor * (0.45 + bioPulse * 0.55));
  vec3 finalColor = mix(waterColor, foamShade, totalFoam);

  float edgeAlpha = smoothstep(-0.04, 0.16, vShoreDist);
  float depthAlpha = mix(0.76, 0.96, smoothstep(0.0, 2.4, max(0.0, vShoreDist)));
  float finalAlpha = clamp(edgeAlpha * mix(depthAlpha, 1.0, totalFoam), 0.0, 1.0);

  gl_FragColor = vec4(finalColor, finalAlpha);
  #include <fog_fragment>
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createStylizedWaterMaterial(
  foamNoiseMap: THREE.Texture,
  isSoftwareGl: boolean
): THREE.ShaderMaterial {
  const customUniforms: WaterUniforms = {
    uTime: { value: 0 },
    uTideSurge: { value: 0 },
    uQuality: { value: isSoftwareGl ? 0.0 : 1.0 },
    uDeepColor: { value: new THREE.Color(0x0284c7) },
    uShallowColor: { value: new THREE.Color(0x22d3ee) },
    uSwellColor: { value: new THREE.Color(0x0ea5e9) },
    uEmissiveColor: { value: new THREE.Color(0x0284c7) },
    uEmissiveIntensity: { value: 0.04 },
    uFoamColor: { value: new THREE.Color(0xffffff) },
    uFoamEmissive: { value: new THREE.Color(0x22d3ee) },
    uSunDir: { value: new THREE.Vector3(3, 7, 4).normalize() },
    uCelestialDir: { value: new THREE.Vector3(3, 7, -14).normalize() },
    uSunColor: { value: new THREE.Color(0xfff7ed) },
    uSkyColor: { value: new THREE.Color(0x7dd3fc) },
    uHorizonColor: { value: new THREE.Color(0xe0f2fe) },
    uStarlightFactor: { value: 0 },
    uSunsetFactor: { value: 0 },
    uFoamNoise: { value: foamNoiseMap },
  };

  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, customUniforms]);

  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: WATER_VERTEX_SHADER,
    fragmentShader: WATER_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: true,
    fog: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}
