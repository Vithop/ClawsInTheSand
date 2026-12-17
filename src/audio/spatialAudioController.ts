import { audioContextManager } from './audioContextManager';

export interface SpatialVec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * True 3D Spatialized Web Audio Controller (#91):
 * Syncs AudioListener position & orientation each frame to Taboon's camera
 * and creates lightweight equalpower PannerNodes for world-anchored sound effects.
 */
export class SpatialAudioController {
  /**
   * Updates the Web Audio AudioListener pose to match the active 3D camera.
   */
  syncListener(pos: SpatialVec3, forward: SpatialVec3, up: SpatialVec3): void {
    const ctx = audioContextManager.getContext();
    if (!ctx || ctx.state !== 'running') return;

    const listener = ctx.listener;
    const now = ctx.currentTime;

    if ('positionX' in listener && listener.positionX) {
      listener.positionX.setValueAtTime(pos.x, now);
      listener.positionY.setValueAtTime(pos.y, now);
      listener.positionZ.setValueAtTime(pos.z, now);
      listener.forwardX.setValueAtTime(forward.x, now);
      listener.forwardY.setValueAtTime(forward.y, now);
      listener.forwardZ.setValueAtTime(forward.z, now);
      listener.upX.setValueAtTime(up.x, now);
      listener.upY.setValueAtTime(up.y, now);
      listener.upZ.setValueAtTime(up.z, now);
    } else if (typeof listener.setPosition === 'function') {
      listener.setPosition(pos.x, pos.y, pos.z);
      listener.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
    }
  }

  /**
   * Resolves a destination AudioNode—if `worldPos` is provided and PannerNode is supported,
   * returns an equalpower 3D PannerNode connected into the SFX bus; otherwise returns the SFX bus.
   */
  resolveDestination(worldPos?: SpatialVec3): AudioNode | null {
    const ctx = audioContextManager.getContext();
    const sfxBus = audioContextManager.getSfxBus();
    if (!ctx || !sfxBus) return null;
    if (!worldPos || typeof ctx.createPanner !== 'function') {
      return sfxBus;
    }

    try {
      const panner = ctx.createPanner();
      panner.panningModel = 'equalpower';
      panner.distanceModel = 'inverse';
      panner.refDistance = 1.4;
      panner.maxDistance = 36;
      panner.rolloffFactor = 0.85;
      panner.positionX.setValueAtTime(worldPos.x, ctx.currentTime);
      panner.positionY.setValueAtTime(worldPos.y, ctx.currentTime);
      panner.positionZ.setValueAtTime(worldPos.z, ctx.currentTime);
      panner.connect(sfxBus);
      return panner;
    } catch {
      return sfxBus;
    }
  }
}

export const spatialAudio = new SpatialAudioController();
