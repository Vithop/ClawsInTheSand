import * as THREE from 'three';
import { soundManager } from '../../../audio/soundEffects';
import { type EatAnimCallback } from '../../shared/rigTypes';

export interface DogAnimCallback {
  onProgress?: (p: number) => void;
  onComplete?: () => void;
  onParticleEmit?: (pos: THREE.Vector3, dir: THREE.Vector3) => void;
}

export type DogActionPhase =
  | 'idle'
  | 'lifting'
  | 'scratching'
  | 'returning'
  | 'win_reach'
  | 'win_draw'
  | 'win_return'
  | 'eating_reach'
  | 'eating_pickup'
  | 'eating_chew'
  | 'eating_return';

export const DOG_WORLD_SCALE = 0.68;
export const DOG_REST_POS = new THREE.Vector3(0, 0, -1.16);
export const DOG_REST_HEAD = new THREE.Vector3(0, 0.74, 0.12);

export interface DogAnimationContext {
  group: THREE.Group;
  neckGroup: THREE.Group;
  headGroup: THREE.Group;
  jawGroup: THREE.Group;
  mouthAnchor: THREE.Object3D;
  tailBase: THREE.Group;
  tailMid: THREE.Group;
  tailTip: THREE.Group;
  leftEar: THREE.Mesh;
  rightEar: THREE.Mesh;
  rightPaw: THREE.Group;
  tongue: THREE.Mesh;
  restPawRight: THREE.Vector3;
  isActing: boolean;
  actionPhase: DogActionPhase;
  actionTimer: number;
  actionDuration: number;
  startPawPos: THREE.Vector3;
  targetPawPos: THREE.Vector3;
  targetCellPos: THREE.Vector3;
  callbacks: DogAnimCallback | null;
  eatCallbacks: EatAnimCallback | null;
  eatTargetPos: THREE.Vector3;
  eatStartGroupPos: THREE.Vector3;
  eatPickupFired: boolean;
  eatBiteIndex: number;
  petReactionTimer: number;
  hopPhase: number;
  animationSpeed: number;
  hasBoardThreat: boolean;
  cursorLookTarget: THREE.Vector3 | null;
  worldTmp: THREE.Vector3;
  isEating: () => boolean;
  resetToIdle: () => void;
}

export function stepDogAmbientAndIdle(
  ctx: DogAnimationContext,
  clampedDt: number,
  totalTime: number
): boolean {
  if (ctx.petReactionTimer > 0) {
    ctx.petReactionTimer = Math.max(0, ctx.petReactionTimer - clampedDt);
  }

  // Continuous hop animation smoothing
  const isHopping = (ctx.petReactionTimer > 0 || ctx.hopPhase > 0) && !ctx.isEating();
  if (isHopping) {
    ctx.hopPhase += clampedDt * 14.0;
    const hopSin = Math.sin(ctx.hopPhase);
    if (hopSin >= 0) {
      ctx.group.position.y = hopSin * 0.12;
    } else if (ctx.petReactionTimer > 0) {
      ctx.hopPhase = ctx.hopPhase % Math.PI;
      ctx.group.position.y = Math.sin(ctx.hopPhase) * 0.12;
    } else {
      ctx.hopPhase = 0;
      ctx.group.position.y = 0;
    }
  } else {
    ctx.group.position.y = 0;
  }

  const wagSpeed = ctx.petReactionTimer > 0 ? 18 : ctx.hasBoardThreat ? 13.5 : 7.5;
  const wagAmp = ctx.petReactionTimer > 0 ? 0.72 : ctx.hasBoardThreat ? 0.58 : 0.45;
  const earPerk = ctx.petReactionTimer > 0 ? 0.18 : ctx.hasBoardThreat ? 0.1 : 0;

  ctx.tailBase.rotation.z = Math.sin(totalTime * wagSpeed) * wagAmp * 0.65;
  ctx.tailMid.rotation.z = Math.sin(totalTime * wagSpeed - 0.5) * wagAmp * 0.55;
  ctx.tailTip.rotation.z = Math.sin(totalTime * wagSpeed - 1.0) * wagAmp * 0.45;

  ctx.leftEar.rotation.z = -0.24 - earPerk - Math.sin(totalTime * 3) * 0.05;
  ctx.rightEar.rotation.z = 0.24 + earPerk + Math.sin(totalTime * 3) * 0.05;

  if (!ctx.isEating()) {
    const targetHeadZ = ctx.hasBoardThreat ? 0.16 : 0.12;
    ctx.neckGroup.position.z = THREE.MathUtils.lerp(
      ctx.neckGroup.position.z,
      targetHeadZ,
      clampedDt * 6
    );
    ctx.neckGroup.position.y = THREE.MathUtils.lerp(
      ctx.neckGroup.position.y,
      DOG_REST_HEAD.y,
      clampedDt * 6
    );
  }

  if (!ctx.isActing) {
    if (ctx.cursorLookTarget) {
      const targetYaw = THREE.MathUtils.clamp(-ctx.cursorLookTarget.x * 0.28, -0.32, 0.32);
      const targetTilt = THREE.MathUtils.clamp(ctx.cursorLookTarget.x * 0.14, -0.18, 0.18);
      ctx.headGroup.rotation.y = THREE.MathUtils.lerp(
        ctx.headGroup.rotation.y,
        targetYaw,
        clampedDt * 8
      );
      ctx.headGroup.rotation.z = THREE.MathUtils.lerp(
        ctx.headGroup.rotation.z,
        targetTilt,
        clampedDt * 8
      );
    } else {
      ctx.headGroup.rotation.z = Math.sin(totalTime * 1.5) * 0.08;
      ctx.headGroup.rotation.y = Math.sin(totalTime * 0.8) * 0.12;
    }
    ctx.headGroup.rotation.x = THREE.MathUtils.lerp(ctx.headGroup.rotation.x, 0, clampedDt * 8);
    ctx.tongue.scale.y = 1.088 * (1 + Math.sin(totalTime * 4) * 0.15);
    return true;
  }

  return false;
}

export function stepDogActionPhase(
  ctx: DogAnimationContext,
  clampedDt: number
): (() => void) | undefined {
  const actionDt = clampedDt * ctx.animationSpeed;
  ctx.actionTimer += actionDt;
  const progress = Math.min(1, ctx.actionTimer / Math.max(ctx.actionDuration, 0.001));
  const ease = progress * progress * (3 - 2 * progress);
  const groupScale = Math.max(0.01, ctx.group.scale.x);
  const invScale = 1 / groupScale;
  const localCell = ctx.targetCellPos.clone().sub(ctx.group.position).multiplyScalar(invScale);

  const updateHeadLookAtCell = () => {
    const targetYaw = THREE.MathUtils.clamp(
      Math.atan2(localCell.x, Math.max(0.25, localCell.z)) * 0.35,
      -0.45,
      0.45
    );
    ctx.headGroup.rotation.y = THREE.MathUtils.lerp(
      ctx.headGroup.rotation.y,
      targetYaw,
      clampedDt * 8
    );
    ctx.headGroup.rotation.x = THREE.MathUtils.lerp(ctx.headGroup.rotation.x, 0.18, clampedDt * 8);
  };

  switch (ctx.actionPhase) {
    case 'lifting': {
      ctx.rightPaw.position.lerpVectors(ctx.startPawPos, ctx.targetPawPos, ease);
      updateHeadLookAtCell();

      if (progress >= 1) {
        ctx.actionPhase = 'scratching';
        ctx.actionTimer = 0;
        ctx.actionDuration = 0.48;
        ctx.startPawPos.copy(ctx.rightPaw.position);
        ctx.targetPawPos.set(localCell.x, 0.04, localCell.z);
        soundManager.playPawScrape(false);
      }
      break;
    }

    case 'scratching': {
      ctx.rightPaw.position.lerpVectors(ctx.startPawPos, ctx.targetPawPos, ease);
      updateHeadLookAtCell();

      ctx.callbacks?.onProgress?.(progress);
      if (ctx.callbacks?.onParticleEmit && progress > 0.2 && progress < 0.85) {
        const worldPaw = ctx.rightPaw.position
          .clone()
          .multiplyScalar(groupScale)
          .add(ctx.group.position);
        ctx.callbacks.onParticleEmit(worldPaw, new THREE.Vector3(0, 0.6, -1).normalize());
      }

      if (progress >= 1) {
        ctx.actionPhase = 'returning';
        ctx.actionTimer = 0;
        ctx.actionDuration = 0.38;
        ctx.startPawPos.copy(ctx.rightPaw.position);
        ctx.targetPawPos.copy(ctx.restPawRight);
      }
      break;
    }

    case 'returning': {
      ctx.rightPaw.position.lerpVectors(ctx.startPawPos, ctx.targetPawPos, ease);
      ctx.headGroup.rotation.x = THREE.MathUtils.lerp(ctx.headGroup.rotation.x, 0, clampedDt * 8);
      ctx.headGroup.rotation.y = THREE.MathUtils.lerp(ctx.headGroup.rotation.y, 0, clampedDt * 8);
      ctx.headGroup.rotation.z = THREE.MathUtils.lerp(ctx.headGroup.rotation.z, 0, clampedDt * 8);

      if (progress >= 1) {
        ctx.isActing = false;
        ctx.actionPhase = 'idle';
        ctx.rightPaw.position.copy(ctx.restPawRight);
        return ctx.callbacks?.onComplete;
      }
      break;
    }

    case 'win_reach': {
      ctx.rightPaw.position.lerpVectors(ctx.startPawPos, ctx.targetPawPos, ease);
      ctx.rightPaw.position.y += Math.sin(progress * Math.PI) * 0.32;
      updateHeadLookAtCell();
      if (progress >= 1) {
        ctx.actionPhase = 'win_draw';
        ctx.actionTimer = 0;
        ctx.actionDuration = 0.85;
        ctx.startPawPos.copy(ctx.targetPawPos);
        const localEnd = ctx.eatTargetPos.clone().sub(ctx.group.position).multiplyScalar(invScale);
        ctx.targetPawPos.set(localEnd.x, 0.04, localEnd.z - 0.06);
        soundManager.playPawScrape(false);
      }
      break;
    }

    case 'win_draw': {
      ctx.rightPaw.position.lerpVectors(ctx.startPawPos, ctx.targetPawPos, ease);
      ctx.targetCellPos
        .copy(ctx.rightPaw.position)
        .multiplyScalar(groupScale)
        .add(ctx.group.position);
      updateHeadLookAtCell();
      ctx.callbacks?.onProgress?.(ease);
      if (ctx.callbacks?.onParticleEmit && ease > 0.04 && ease < 0.96) {
        const worldPaw = ctx.rightPaw.position
          .clone()
          .multiplyScalar(groupScale)
          .add(ctx.group.position);
        worldPaw.z += 0.06;
        ctx.callbacks.onParticleEmit(worldPaw, new THREE.Vector3(0, 0.85, -0.3).normalize());
      }
      if (progress >= 1) {
        ctx.actionPhase = 'win_return';
        ctx.actionTimer = 0;
        ctx.actionDuration = 0.38;
        ctx.startPawPos.copy(ctx.rightPaw.position);
        ctx.targetPawPos.copy(ctx.restPawRight);
      }
      break;
    }

    case 'win_return': {
      ctx.rightPaw.position.lerpVectors(ctx.startPawPos, ctx.targetPawPos, ease);
      ctx.rightPaw.position.y += Math.sin(progress * Math.PI) * 0.22;
      ctx.headGroup.rotation.x = THREE.MathUtils.lerp(ctx.headGroup.rotation.x, 0, clampedDt * 8);
      ctx.headGroup.rotation.y = THREE.MathUtils.lerp(ctx.headGroup.rotation.y, 0, clampedDt * 8);
      ctx.headGroup.rotation.z = THREE.MathUtils.lerp(ctx.headGroup.rotation.z, 0, clampedDt * 8);
      if (progress >= 1) {
        ctx.isActing = false;
        ctx.actionPhase = 'idle';
        ctx.rightPaw.position.copy(ctx.restPawRight);
        return ctx.callbacks?.onComplete;
      }
      break;
    }

    case 'eating_reach': {
      // Lunge Buster forward toward eatTargetPos (0, 0.15, -0.2) so mouthAnchor physically reaches it
      const reachPos = new THREE.Vector3(
        ctx.eatTargetPos.x,
        0,
        ctx.eatTargetPos.z - 0.37 * groupScale
      );
      ctx.group.position.lerpVectors(ctx.eatStartGroupPos, reachPos, ease);
      ctx.neckGroup.position.lerpVectors(DOG_REST_HEAD, new THREE.Vector3(0, 0.34, 0.16), ease);
      ctx.headGroup.rotation.x = THREE.MathUtils.lerp(0, 0.65, ease);
      ctx.headGroup.rotation.y = THREE.MathUtils.lerp(ctx.headGroup.rotation.y, 0, ease);
      ctx.jawGroup.rotation.x = THREE.MathUtils.lerp(0, 0.48, ease);

      if (progress >= 1) {
        ctx.actionPhase = 'eating_pickup';
        ctx.actionTimer = 0;
        ctx.actionDuration = 0.22;
      }
      break;
    }

    case 'eating_pickup': {
      ctx.jawGroup.rotation.x = THREE.MathUtils.lerp(0.48, 0.02, ease);
      if (!ctx.eatPickupFired && progress >= 0.45) {
        ctx.eatPickupFired = true;
        ctx.group.updateMatrixWorld(true);
        ctx.eatCallbacks?.onPickup?.();
      }
      if (progress >= 1) {
        ctx.actionPhase = 'eating_chew';
        ctx.actionTimer = 0;
        ctx.actionDuration = 0.95;
        ctx.eatStartGroupPos.copy(ctx.group.position);
      }
      break;
    }

    case 'eating_chew': {
      const liftEase = Math.min(1, progress * 3);
      const chewPos = new THREE.Vector3(
        ctx.eatTargetPos.x,
        0,
        ctx.eatTargetPos.z - 0.58 * groupScale
      );
      ctx.group.position.lerpVectors(ctx.eatStartGroupPos, chewPos, liftEase);
      ctx.neckGroup.position.lerpVectors(new THREE.Vector3(0, 0.34, 0.16), DOG_REST_HEAD, liftEase);
      ctx.headGroup.rotation.x =
        THREE.MathUtils.lerp(0.65, -0.05, liftEase) + Math.sin(progress * Math.PI * 6) * 0.1;
      ctx.jawGroup.rotation.x = Math.abs(Math.sin(progress * Math.PI * 3)) * 0.38;

      const targetBite = Math.floor(progress * 3);
      if (targetBite > ctx.eatBiteIndex && ctx.eatBiteIndex < 3) {
        ctx.eatCallbacks?.onBite?.(ctx.eatBiteIndex);
        if (ctx.eatCallbacks?.onParticleEmit) {
          ctx.mouthAnchor.getWorldPosition(ctx.worldTmp);
          ctx.eatCallbacks.onParticleEmit(ctx.worldTmp.clone(), true);
        }
        ctx.eatBiteIndex = targetBite;
      }

      if (progress >= 1) {
        ctx.actionPhase = 'eating_return';
        ctx.actionTimer = 0;
        ctx.actionDuration = 0.35;
        ctx.eatStartGroupPos.copy(ctx.group.position);
      }
      break;
    }

    case 'eating_return': {
      ctx.group.position.lerpVectors(ctx.eatStartGroupPos, DOG_REST_POS, ease);
      ctx.neckGroup.position.lerpVectors(ctx.neckGroup.position, DOG_REST_HEAD, ease);
      ctx.headGroup.rotation.x = THREE.MathUtils.lerp(ctx.headGroup.rotation.x, 0, ease);
      ctx.jawGroup.rotation.x = THREE.MathUtils.lerp(ctx.jawGroup.rotation.x, 0, ease);

      if (progress >= 1) {
        const cb = ctx.eatCallbacks?.onComplete;
        ctx.resetToIdle();
        ctx.isActing = false;
        ctx.actionPhase = 'idle';
        ctx.actionTimer = 0;
        return cb;
      }
      break;
    }
  }
  return undefined;
}
