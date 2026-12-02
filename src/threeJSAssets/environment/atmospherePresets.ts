import * as THREE from 'three';

export type TimeOfDay = 'sunny' | 'sunset' | 'starlight';

export interface AtmospherePreset {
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

export const ATMOSPHERE_PRESETS: Record<TimeOfDay, AtmospherePreset> = {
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
