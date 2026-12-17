import * as THREE from 'three';

export interface GlbAssetResult {
  group: THREE.Group;
  source: 'glb' | 'procedural';
}

const arrayBufferCache = new Map<string, Promise<ArrayBuffer | null>>();

/**
 * Lightweight optional ArrayBuffer-cached GLB asset loader adapter.
 * Automatically falls back to the supplied procedural builder if no GLB URL is configured
 * or if fetching/parsing fails (zero console errors, zero external asset 404s required).
 */
export async function loadOptionalGlbOrFallback(
  url: string | null | undefined,
  proceduralFallback: () => THREE.Group,
): Promise<GlbAssetResult> {
  if (!url) {
    return { group: proceduralFallback(), source: 'procedural' };
  }

  try {
    let bufferPromise = arrayBufferCache.get(url);
    if (!bufferPromise) {
      bufferPromise = fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .catch(() => null);
      arrayBufferCache.set(url, bufferPromise);
    }

    const buffer = await bufferPromise;
    if (!buffer) {
      return { group: proceduralFallback(), source: 'procedural' };
    }

    // Dynamic import keeps GLTFLoader out of production chunks unless explicitly invoked
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    const loader = new GLTFLoader();
    const gltf = await loader.parseAsync(buffer, '');
    const wrapper = new THREE.Group();
    wrapper.add(gltf.scene);
    return { group: wrapper, source: 'glb' };
  } catch {
    return { group: proceduralFallback(), source: 'procedural' };
  }
}

export function clearGlbAssetCache(): void {
  arrayBufferCache.clear();
}
