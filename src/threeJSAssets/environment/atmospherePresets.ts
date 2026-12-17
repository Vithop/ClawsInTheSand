import * as THREE from 'three';

export type TimeOfDay = 'sunny' | 'sunset' | 'starlight';

export interface AtmospherePreset {
  readonly id: TimeOfDay;
  readonly skyColor: THREE.Color;
  readonly fogColor: THREE.Color;
  readonly fogNear: number;
  readonly fogFar: number;
  readonly hemiSkyColor: THREE.Color;
  readonly hemiGroundColor: THREE.Color;
  readonly hemiIntensity: number;
  readonly sunColor: THREE.Color;
  readonly sunIntensity: number;
  readonly sunPosition: THREE.Vector3;
  readonly iblIntensity: number;
  readonly waterShallow: THREE.Color;
  readonly waterSwell: THREE.Color;
  readonly waterDeep: THREE.Color;
  readonly waterSkyReflect: THREE.Color;
  readonly foamTint: THREE.Color;
  readonly sunSpecularColor: THREE.Color;
  readonly biolumIntensity: number;
  readonly celestialRibbonDir: THREE.Vector3;
  readonly showSunDisc: boolean;
  readonly showMoonAndStars: boolean;
}

export const ATMOSPHERE_PRESETS: Record<TimeOfDay, AtmospherePreset> = {
  sunny: {
    id: 'sunny',
    skyColor: new THREE.Color('#7dd3fc'),
    fogColor: new THREE.Color('#7dd3fc'),
    fogNear: 22,
    fogFar: 62,
    hemiSkyColor: new THREE.Color('#bae6fd'),
    hemiGroundColor: new THREE.Color('#fde047'),
    hemiIntensity: 0.85,
    sunColor: new THREE.Color('#fff7ed'),
    sunIntensity: 1.8,
    sunPosition: new THREE.Vector3(3, 7, 4),
    iblIntensity: 1.0,
    waterShallow: new THREE.Color('#22d3ee'),
    waterSwell: new THREE.Color('#0ea5e9'),
    waterDeep: new THREE.Color('#0369a1'),
    waterSkyReflect: new THREE.Color('#bae6fd'),
    foamTint: new THREE.Color('#ffffff'),
    sunSpecularColor: new THREE.Color('#fffbeb'),
    biolumIntensity: 0.0,
    celestialRibbonDir: new THREE.Vector3(0.28, 0.55, -0.78).normalize(),
    showSunDisc: false,
    showMoonAndStars: false,
  },
  sunset: {
    id: 'sunset',
    skyColor: new THREE.Color('#fb923c'),
    fogColor: new THREE.Color('#f97316'),
    fogNear: 22,
    fogFar: 62,
    hemiSkyColor: new THREE.Color('#fda4af'),
    hemiGroundColor: new THREE.Color('#d97706'),
    hemiIntensity: 0.9,
    sunColor: new THREE.Color('#ffedd5'),
    sunIntensity: 2.1,
    sunPosition: new THREE.Vector3(-4, 4.2, 2),
    iblIntensity: 0.72,
    waterShallow: new THREE.Color('#f59e0b'),
    waterSwell: new THREE.Color('#ea580c'),
    waterDeep: new THREE.Color('#1e3a5f'),
    waterSkyReflect: new THREE.Color('#fdba74'),
    foamTint: new THREE.Color('#ffedd5'),
    sunSpecularColor: new THREE.Color('#fde68a'),
    biolumIntensity: 0.04,
    celestialRibbonDir: new THREE.Vector3(-0.14, 0.13, -0.98).normalize(),
    showSunDisc: true,
    showMoonAndStars: false,
  },
  starlight: {
    id: 'starlight',
    skyColor: new THREE.Color('#0b1120'),
    fogColor: new THREE.Color('#0f172a'),
    fogNear: 22,
    fogFar: 62,
    hemiSkyColor: new THREE.Color('#38bdf8'),
    hemiGroundColor: new THREE.Color('#1e3a5f'),
    hemiIntensity: 0.36,
    sunColor: new THREE.Color('#bfdbfe'),
    sunIntensity: 0.45,
    sunPosition: new THREE.Vector3(2, 6, 3),
    iblIntensity: 0.36,
    waterShallow: new THREE.Color('#0e7490'),
    waterSwell: new THREE.Color('#0f172a'),
    waterDeep: new THREE.Color('#020617'),
    waterSkyReflect: new THREE.Color('#1e293b'),
    foamTint: new THREE.Color('#bae6fd'),
    sunSpecularColor: new THREE.Color('#e0f2fe'),
    biolumIntensity: 1.0,
    celestialRibbonDir: new THREE.Vector3(0.16, 0.2, -0.96).normalize(),
    showSunDisc: false,
    showMoonAndStars: true,
  },
};

export const TIME_OF_DAY_ORDER: readonly TimeOfDay[] = ['sunny', 'sunset', 'starlight'];

export function nextTimeOfDay(current: TimeOfDay): TimeOfDay {
  const idx = TIME_OF_DAY_ORDER.indexOf(current);
  return TIME_OF_DAY_ORDER[(idx + 1) % TIME_OF_DAY_ORDER.length];
}
