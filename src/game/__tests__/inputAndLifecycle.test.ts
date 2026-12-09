// @vitest-environment happy-dom
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { isEditableEventTarget, resolveKeyboardAction } from '../keyboardActions';

const rigSetVisibleSpy = vi.fn();
const rigResetSpy = vi.fn();
const rigDisposeSpy = vi.fn();
const decalStampSpy = vi.fn();
const decalDisposeSpy = vi.fn();

vi.mock('../scene/fpViewmodelRig', () => ({
  FpViewmodelRig: class {
    setVisible = rigSetVisibleSpy;
    reset = rigResetSpy;
    triggerScratch = vi.fn(() => true);
    update = vi.fn();
    dispose = rigDisposeSpy;
  },
}));

vi.mock('../scene/fpSandDecalPool', () => ({
  FpSandDecalPool: class {
    stamp = decalStampSpy;
    update = vi.fn();
    dispose = decalDisposeSpy;
  },
}));

import { FirstPersonCatController } from '../scene/firstPersonCatController';

describe('Editable target keyboard guards', () => {
  it('identifies input, textarea, select, and contenteditable elements as editable', () => {
    const input = document.createElement('input');
    const textarea = document.createElement('textarea');
    const select = document.createElement('select');
    const editableDiv = document.createElement('div');
    editableDiv.setAttribute('contenteditable', 'true');
    Object.defineProperty(editableDiv, 'isContentEditable', { value: true });

    const button = document.createElement('button');
    const canvas = document.createElement('canvas');

    expect(isEditableEventTarget(input)).toBe(true);
    expect(isEditableEventTarget(textarea)).toBe(true);
    expect(isEditableEventTarget(select)).toBe(true);
    expect(isEditableEventTarget(editableDiv)).toBe(true);
    expect(isEditableEventTarget(button)).toBe(false);
    expect(isEditableEventTarget(canvas)).toBe(false);
    expect(isEditableEventTarget(null)).toBe(false);
  });

  it('suppresses gameplay shortcuts when isFormTarget is true while preserving Escape', () => {
    const base = {
      isRepeat: false,
      isFormTarget: true,
      inTitleScreen: false,
      hasModalOpen: false,
      isBagModalOpen: false,
      isImprovementsOpen: false,
      isAnimatingMove: false,
      gameOutcome: 'playing' as const,
      cameraMode: 'firstPersonCat' as const,
      currentTurn: 'cat' as const,
      souvenir: null,
      souvenirCollected: false,
    };

    for (const key of [' ', 'Enter', 'w', 'a', 's', 'd', 'e', 'v', 'b', 'r', 'm', 't', '1']) {
      expect(resolveKeyboardAction({ ...base, key })).toBeNull();
    }
    expect(resolveKeyboardAction({ ...base, key: 'Escape' })).toEqual({ type: 'CLOSE_OVERLAYS' });
  });
});

describe('FirstPersonCatController unconditional teardown lifecycle', () => {
  it('deactivates cleanly and restores camera.fov & camera.near even when inputPaused is true', () => {
    rigSetVisibleSpy.mockClear();
    rigResetSpy.mockClear();
    rigDisposeSpy.mockClear();
    decalDisposeSpy.mockClear();

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(54, 16 / 9, 0.1, 100);
    scene.add(camera);
    const domElement = document.createElement('canvas');
    const onPostureChange = vi.fn();

    const controller = new FirstPersonCatController({
      scene,
      camera,
      domElement,
      colliders: [],
      onPostureChange,
    });

    controller.activate();
    expect(controller.isActive()).toBe(true);
    expect(camera.fov).toBe(68);
    expect(camera.near).toBeCloseTo(0.06, 5);
    expect(rigSetVisibleSpy).toHaveBeenLastCalledWith(true);

    // Simulate React pausing FP input before switching cameraMode to 'menu' (Esc Pause Menu)
    controller.setInputPaused(true);
    controller.deactivate();

    expect(controller.isActive()).toBe(false);
    expect(camera.fov).toBe(54);
    expect(camera.near).toBeCloseTo(0.1, 5);
    expect(rigSetVisibleSpy).toHaveBeenLastCalledWith(false);
    expect(onPostureChange).toHaveBeenLastCalledWith(null);

    // Idempotent second deactivate & dispose must clean resources without throwing
    expect(() => controller.deactivate()).not.toThrow();
    expect(() => controller.dispose()).not.toThrow();
    expect(rigDisposeSpy).toHaveBeenCalledTimes(1);
    expect(decalDisposeSpy).toHaveBeenCalledTimes(1);
  });

  it('synchronizes scratch sand gouge & twin particle bursts to claw impact and cancels pending strikes on deactivate', () => {
    decalStampSpy.mockClear();
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(54, 16 / 9, 0.1, 100);
    scene.add(camera);
    const onScratchEmit = vi.fn();

    const controller = new FirstPersonCatController({
      scene,
      camera,
      domElement: document.createElement('canvas'),
      colliders: [],
      onScratchEmit,
    });

    controller.activate();
    controller.triggerScratch();
    // Before claw strike apex (~0.11s), sand decal and splash bursts have not fired yet
    controller.update(0.03, 0.03);
    expect(decalStampSpy).not.toHaveBeenCalled();
    expect(onScratchEmit).not.toHaveBeenCalled();

    // Crossing strike apex stamps 3-claw gouge at 0.78m ahead and fires twin particle bursts
    controller.update(0.05, 0.08);
    controller.update(0.05, 0.13);
    expect(decalStampSpy).toHaveBeenCalledTimes(1);
    expect(decalStampSpy.mock.calls[0][3]).toBe(true);
    expect(onScratchEmit).toHaveBeenCalledTimes(2);

    // Triggering scratch and immediately deactivating cancels pending strike cleanly
    decalStampSpy.mockClear();
    onScratchEmit.mockClear();
    controller.setReducedMotion(true);
    controller.update(0.5, 0.63); // drain prior scratch cooldown
    controller.triggerScratch();
    controller.deactivate();
    controller.activate(true);
    controller.update(0.05, 0.68);
    controller.update(0.05, 0.73);
    expect(decalStampSpy).not.toHaveBeenCalled();
    expect(onScratchEmit).not.toHaveBeenCalled();

    controller.dispose();
  });
});
