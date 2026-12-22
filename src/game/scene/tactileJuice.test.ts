// @vitest-environment happy-dom
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { populateBeachProps, updateBeachProps } from '../../threeJSAssets/environment/beachProps';
import { BeachVolleyball3D } from '../minigames/beachVolleyball3D';
import { ConchMelody3D } from '../minigames/conchMelody3D';
import { Connect4Game3D } from '../minigames/connect4Game3D';
import { ShellShuffle3D } from '../minigames/shellShuffle3D';
import { createCellHoverIndicator } from './hoverIndicator';
import { SandEffectsController } from './sandEffectsController';
import { warmupPooledSceneEffects, withPooledWarmupRender } from './sceneLoopHelpers';

vi.mock('../../threeJSAssets/characters/taboon/taboonVolleyballAvatar', () => ({
  buildTaboonVolleyballAvatar: () => ({
    group: new THREE.Group(),
    updateAnimation: vi.fn(),
    setKittenCount: vi.fn(),
  }),
}));

vi.mock('../../audio/soundEffects', () => ({
  soundManager: {
    playShellTap: vi.fn(),
    playRuneChime: vi.fn(),
    playBallBounce: vi.fn(),
    playPawScrape: vi.fn(),
    playConchNote: vi.fn(),
    playTideWave: vi.fn(),
  },
}));

describe('hyp_009 tactile juice & deterministic GPU warmup', () => {
  it('warms up pooled effect meshes and restores visibility & scale', () => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera();
    const effects = new SandEffectsController(scene);
    const hover = createCellHoverIndicator(scene, 0.35);
    const meshes = [...effects.getWarmupMeshes(), hover.group];

    for (const m of meshes) {
      expect(m.visible).toBe(false);
    }

    const rendered: Array<{ visible: boolean; scaleX: number }> = [];
    const fakeRenderer = {
      render: vi.fn(() => {
        for (const m of meshes) {
          rendered.push({ visible: m.visible, scaleX: m.scale.x });
        }
      }),
    } as unknown as THREE.WebGLRenderer;

    withPooledWarmupRender(meshes, () => fakeRenderer.render(scene, camera));
    warmupPooledSceneEffects(fakeRenderer, scene, camera, meshes);

    expect(fakeRenderer.render).toHaveBeenCalledTimes(2);
    expect(rendered.every((r) => r.visible && r.scaleX === 0.0001)).toBe(true);
    for (const m of meshes) {
      expect(m.visible).toBe(false);
      expect(m.scale.x).toBeCloseTo(1, 5);
    }
  });

  it('triggers pooled sand ripples and corner-bracket hover snap pops cleanly', () => {
    const scene = new THREE.Scene();
    const effects = new SandEffectsController(scene);
    const mockEnv = { setTideSurge: vi.fn() } as unknown as Parameters<
      SandEffectsController['update']
    >[1];
    const mockBoardTex = {
      clear: vi.fn(),
      drawGrid: vi.fn(),
      applyWash: vi.fn(),
    } as unknown as Parameters<SandEffectsController['update']>[2];

    effects.triggerBoardRipple(new THREE.Vector3(0.2, 0, -0.2), 0xf97316, 1.9, 0.3);
    const warmRipples = effects.getWarmupMeshes().filter((m) => m.visible);
    expect(warmRipples.length).toBe(1);

    effects.update(0.15, mockEnv, mockBoardTex);
    expect(warmRipples[0].scale.x).toBeGreaterThan(0.9);
    effects.update(0.2, mockEnv, mockBoardTex);
    expect(warmRipples[0].visible).toBe(false);

    const hover = createCellHoverIndicator(scene, 0.38);
    hover.stepSmooth(new THREE.Vector3(0, 0.03, 0), 0.016, 0.1);
    expect(hover.group.visible).toBe(true);
    expect(hover.group.children.length).toBe(3);
    expect(hover.group.scale.x).toBeGreaterThan(1.0);
  });

  it('emits Conch sonic chime rings and Shell Shuffle reveal tilt & table tap rings', () => {
    const conchScene = new THREE.Scene();
    const conch = new ConchMelody3D(
      conchScene,
      new THREE.Vector3(-14, 0, 5.5),
      () => {},
      () => {}
    );
    conch.start();
    // Advance past lead-in (0.56s) so first conch note triggers cleanly
    conch.update(0.62, 0.62);
    conch.update(0.08, 0.7);
    const activeConchRings: THREE.Mesh[] = [];
    conchScene.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry.type === 'RingGeometry' && obj.visible) {
        activeConchRings.push(obj);
      }
    });
    expect(activeConchRings.length).toBe(1);
    expect(activeConchRings[0].scale.x).toBeGreaterThan(1.0);
    conch.dispose();

    const shuffleScene = new THREE.Scene();
    const shuffle = new ShellShuffle3D(
      shuffleScene,
      new THREE.Vector3(6, 0, -2),
      () => {},
      () => {}
    );
    shuffle.start();
    shuffle.update(0.3, 0.3);
    const liftedShell = shuffleScene.getObjectByName('ShuffleCoconut_0')!;
    expect(liftedShell.rotation.x).toBeLessThan(-0.15);

    // Advance until cups drop back onto the table to trigger tapRing & squash settle
    for (let i = 0; i < 16; i++) shuffle.update(0.12, 0.3 + i * 0.12);
    const tapRings: THREE.Mesh[] = [];
    shuffleScene.traverse((obj) => {
      if (
        obj instanceof THREE.Mesh &&
        obj.geometry.type === 'RingGeometry' &&
        obj.visible &&
        obj.position.y > 0.0085
      ) {
        tapRings.push(obj);
      }
    });
    expect(tapRings.length).toBeGreaterThanOrEqual(1);
    shuffle.dispose();
  });

  it('shows Connect-4 target slot ring & rack bounce + Volleyball trails & sand bursts', () => {
    const c4Emit = vi.fn();
    const c4Scene = new THREE.Scene();
    const connect4 = new Connect4Game3D(
      c4Scene,
      new THREE.Vector3(17.5, 0, 2),
      () => {},
      () => {},
      c4Emit
    );
    connect4.start();
    connect4.update(0.02, 0.2);

    const visibleSlotRings: THREE.Mesh[] = [];
    c4Scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry.type === 'RingGeometry' && obj.visible) {
        visibleSlotRings.push(obj);
      }
    });
    expect(visibleSlotRings.length).toBe(1);
    const startX = visibleSlotRings[0].position.x;

    connect4.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight' }));
    connect4.update(0.3, 0.5);
    expect(visibleSlotRings[0].position.x).toBeGreaterThan(startX + 0.2);

    connect4.handleKeyDown(new KeyboardEvent('keydown', { key: ' ', code: 'Space' }));
    for (let i = 0; i < 35; i++) connect4.update(0.02, 0.5 + i * 0.02);
    expect(c4Emit).toHaveBeenCalled();
    connect4.dispose();

    const volleyEmit = vi.fn();
    const vScene = new THREE.Scene();
    const volley = new BeachVolleyball3D(
      vScene,
      new THREE.Vector3(-11.5, 0, -0.6),
      new THREE.Group(),
      new THREE.Group(),
      () => 1,
      () => {},
      () => {},
      volleyEmit
    );
    volley.start();
    volley.handleKeyDown(new KeyboardEvent('keydown', { key: ' ', code: 'Space' }));
    expect(volleyEmit).toHaveBeenCalledTimes(1);

    // Advance past 0.62s serve pause into live flight -> motion trail spheres become visible
    for (let i = 0; i < 10; i++) volley.update(0.1, i * 0.1);
    const trailSpheres: THREE.Mesh[] = [];
    vScene.traverse((obj) => {
      if (
        obj instanceof THREE.Mesh &&
        obj.geometry.type === 'SphereGeometry' &&
        obj.visible &&
        (obj.material as THREE.MeshBasicMaterial).transparent
      ) {
        trailSpheres.push(obj);
      }
    });
    expect(trailSpheres.length).toBe(2);
    volley.dispose();
  });

  it('adds Connect-4 drop-guide Clarity, Conch dock post clearance, and Starlight single-draw celestials', () => {
    const c4Scene = new THREE.Scene();
    const connect4 = new Connect4Game3D(
      c4Scene,
      new THREE.Vector3(17.5, 0, 2),
      () => {},
      () => {}
    );
    connect4.start();
    connect4.update(0.02, 0.2);

    const visibleCircles: THREE.Mesh[] = [];
    const visibleGuides: THREE.Mesh[] = [];
    c4Scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.visible) {
        if (obj.geometry.type === 'CircleGeometry') visibleCircles.push(obj);
        if (obj.geometry.type === 'PlaneGeometry') visibleGuides.push(obj);
      }
    });
    expect(visibleCircles.length).toBe(1);
    expect(visibleGuides.length).toBe(1);
    const initialGuideHeight = visibleGuides[0].scale.y;
    expect(initialGuideHeight).toBeGreaterThan(1.4);

    // Drop in col 3 -> switch to turtle then force cat turn simulation by starting col 3 again won't work until turtle plays
    connect4.handleKeyDown(new KeyboardEvent('keydown', { key: '4', code: '4' }));
    for (let i = 0; i < 40; i++) connect4.update(0.02, 0.2 + i * 0.02);
    connect4.handleKeyDown(new KeyboardEvent('keydown', { key: '4', code: '4' }));
    connect4.update(0.4, 1.4);
    expect(visibleGuides[0].scale.y).toBeLessThan(initialGuideHeight);
    connect4.dispose();

    const conchScene = new THREE.Scene();
    const skyPos = new THREE.Vector3(-14, 0, 5.5);
    const conch = new ConchMelody3D(
      conchScene,
      skyPos,
      () => {},
      () => {}
    );
    conch.start();
    const root = conchScene.children[0] as THREE.Group;
    const conchXs = root.children
      .filter((c) => c instanceof THREE.Group)
      .map((g) => g.position.x)
      .sort((a, b) => a - b);
    expect(conchXs.length).toBe(4);
    expect(conchXs[0]).toBeGreaterThan(-0.86);
    expect(conchXs[3]).toBeLessThan(0.62);
    conch.dispose();

    const beachScene = new THREE.Scene();
    const props = populateBeachProps(beachScene);
    expect(props.sunDiscMesh.children.length).toBe(0);
    expect(props.moonMesh.children.length).toBe(0);

    updateBeachProps(props, 0, 0, 0);
    expect(props.stars.visible).toBe(false);
    updateBeachProps(props, 0, 0, 1);
    expect(props.stars.visible).toBe(true);
  });
});
