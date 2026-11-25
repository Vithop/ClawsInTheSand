import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { type MinigameHudState, type MinigameStationController } from './minigameTypes';

interface ShellShuffleOptions {
  stationGroup: THREE.Group;
  shellMeshes: THREE.Group[];
  pearlMesh: THREE.Mesh;
  worldOrigin: THREE.Vector3;
  onWin: () => void;
  onEmitParticles: (pos: THREE.Vector3, count?: number) => void;
}

type ShufflePhase = 'idle' | 'reveal_start' | 'shuffling' | 'guessing' | 'reveal_pick' | 'won' | 'lost';

const SLOT_X = [-0.62, 0, 0.62];
const BASE_Z = 0.68;

export function createShellShuffle3D(opts: ShellShuffleOptions): MinigameStationController {
  let phase: ShufflePhase = 'idle';
  let round = 1;
  let phaseTimer = 0;

  // slotOfShell[shellIdx] = visual slot 0..2
  let slotOfShell = [0, 1, 2];
  let pearlShellIdx = 1;
  let pickedShellIdx: number | null = null;

  let swapQueue: Array<[number, number]> = [];
  let currentSwap: { shellA: number; shellB: number; slotA: number; slotB: number; t: number; dur: number } | null = null;
  let statusText = 'Watch the glowing pearl carefully!';

  const swapCounts = [4, 6, 8];
  const swapDurations = [0.46, 0.35, 0.27];

  const resetMeshesToSlots = () => {
    opts.shellMeshes.forEach((shell, idx) => {
      const slot = slotOfShell[idx];
      shell.position.set(SLOT_X[slot], 0.04, BASE_Z);
      shell.rotation.set(0, 0, 0);
      shell.scale.setScalar(1);
    });
    const pearlSlot = slotOfShell[pearlShellIdx];
    opts.pearlMesh.position.set(SLOT_X[pearlSlot], 0.1, BASE_Z);
    opts.pearlMesh.visible = true;
  };

  const buildSwapQueue = (count: number) => {
    const queue: Array<[number, number]> = [];
    let lastPair = '';
    for (let i = 0; i < count; i++) {
      let a = Math.floor(Math.random() * 3);
      let b = (a + 1 + Math.floor(Math.random() * 2)) % 3;
      if (a > b) [a, b] = [b, a];
      const key = `${a}-${b}`;
      if (key === lastPair) {
        a = (a + 1) % 3;
        b = (a + 1) % 3;
        if (a > b) [a, b] = [b, a];
      }
      lastPair = `${a}-${b}`;
      queue.push([a, b]);
    }
    return queue;
  };

  const beginRound = (targetRound: number) => {
    round = targetRound;
    slotOfShell = [0, 1, 2];
    pearlShellIdx = Math.floor(Math.random() * 3);
    pickedShellIdx = null;
    currentSwap = null;
    swapQueue = buildSwapQueue(swapCounts[round - 1] ?? 6);
    resetMeshesToSlots();
    phase = 'reveal_start';
    phaseTimer = 0;
    statusText = `Round ${round}/3: Remember which shell holds the pearl!`;
    soundManager.playShellClack(1.1);
  };

  const pickBySlot = (slotIdx: number) => {
    if (phase !== 'guessing') return;
    const shellIdx = slotOfShell.findIndex((s) => s === slotIdx);
    if (shellIdx === -1) return;
    pickedShellIdx = shellIdx;
    phase = 'reveal_pick';
    phaseTimer = 0;
    soundManager.playShellClack(1.25);

    if (shellIdx === pearlShellIdx) {
      statusText = round >= 3 ? 'Sharp eyes! All 3 rounds cleared!' : `Found it! Get ready for Round ${round + 1}...`;
      const wp = opts.pearlMesh.getWorldPosition(new THREE.Vector3());
      opts.onEmitParticles(wp, 12);
    } else {
      statusText = 'Not under that shell! Watch closely next try.';
    }
  };

  const start = () => {
    beginRound(1);
  };

  const stop = () => {
    phase = 'idle';
    currentSwap = null;
    pickedShellIdx = null;
    slotOfShell = [0, 1, 2];
    pearlShellIdx = 1;
    resetMeshesToSlots();
  };

  const update = (dt: number, totalTime: number) => {
    if (phase === 'idle') return;
    phaseTimer += dt;

    opts.pearlMesh.rotation.y = totalTime * 2.5;

    if (phase === 'reveal_start') {
      const lift = phaseTimer < 0.7 ? Math.min(1, phaseTimer / 0.25) : Math.max(0, 1 - (phaseTimer - 0.7) / 0.3);
      opts.shellMeshes[pearlShellIdx].position.y = 0.04 + lift * 0.34;
      opts.pearlMesh.visible = true;
      if (phaseTimer >= 1.08) {
        opts.shellMeshes[pearlShellIdx].position.y = 0.04;
        opts.pearlMesh.visible = false;
        phase = 'shuffling';
        phaseTimer = 0;
        statusText = `Round ${round}/3: Shuffling shells...`;
      }
      return;
    }

    if (phase === 'shuffling') {
      if (!currentSwap) {
        const next = swapQueue.shift();
        if (!next) {
          resetMeshesToSlots();
          opts.pearlMesh.visible = false;
          phase = 'guessing';
          phaseTimer = 0;
          statusText = 'Pick the shell hiding the pearl! Click or press [1-3]';
          return;
        }
        const [slotA, slotB] = next;
        const shellA = slotOfShell.findIndex((s) => s === slotA);
        const shellB = slotOfShell.findIndex((s) => s === slotB);
        currentSwap = {
          shellA,
          shellB,
          slotA,
          slotB,
          t: 0,
          dur: swapDurations[round - 1] ?? 0.36,
        };
        soundManager.playShellClack(0.92 + round * 0.12);
      }

      currentSwap.t += dt;
      const p = Math.min(1, currentSwap.t / currentSwap.dur);
      const ease = p * p * (3 - 2 * p);
      const xA = THREE.MathUtils.lerp(SLOT_X[currentSwap.slotA], SLOT_X[currentSwap.slotB], ease);
      const xB = THREE.MathUtils.lerp(SLOT_X[currentSwap.slotB], SLOT_X[currentSwap.slotA], ease);
      const arc = Math.sin(p * Math.PI) * 0.34;

      opts.shellMeshes[currentSwap.shellA].position.set(xA, 0.04 + arc * 0.22, BASE_Z + arc);
      opts.shellMeshes[currentSwap.shellB].position.set(xB, 0.04 + arc * 0.12, BASE_Z - arc);

      if (p >= 1) {
        slotOfShell[currentSwap.shellA] = currentSwap.slotB;
        slotOfShell[currentSwap.shellB] = currentSwap.slotA;
        opts.shellMeshes[currentSwap.shellA].position.set(SLOT_X[currentSwap.slotB], 0.04, BASE_Z);
        opts.shellMeshes[currentSwap.shellB].position.set(SLOT_X[currentSwap.slotA], 0.04, BASE_Z);
        const pearlSlot = slotOfShell[pearlShellIdx];
        opts.pearlMesh.position.set(SLOT_X[pearlSlot], 0.1, BASE_Z);
        currentSwap = null;
      }
      return;
    }

    if (phase === 'guessing') {
      opts.shellMeshes.forEach((shell, idx) => {
        shell.position.y = 0.04 + Math.sin(totalTime * 3.5 + idx) * 0.012;
      });
      return;
    }

    if (phase === 'reveal_pick') {
      const lift = Math.min(1, phaseTimer / 0.3);
      if (pickedShellIdx !== null) {
        opts.shellMeshes[pickedShellIdx].position.y = 0.04 + lift * 0.36;
      }
      if (pickedShellIdx !== pearlShellIdx && phaseTimer > 0.35) {
        const revealTrue = Math.min(1, (phaseTimer - 0.35) / 0.3);
        opts.shellMeshes[pearlShellIdx].position.y = 0.04 + revealTrue * 0.34;
      }
      opts.pearlMesh.visible = true;

      if (phaseTimer >= 1.25) {
        if (pickedShellIdx === pearlShellIdx) {
          if (round >= 3) {
            phase = 'won';
            statusText = 'Victory! Pinchy awards you the Coral Castle Rune!';
            soundManager.playRuneChime(2);
            opts.onWin();
          } else {
            beginRound(round + 1);
          }
        } else {
          phase = 'lost';
          statusText = 'Pinchy tricked you! Try Round 1 again?';
        }
      }
    }
  };

  const handlePointerDown = (raycaster: THREE.Raycaster): boolean => {
    if (phase !== 'guessing') return false;
    for (let i = 0; i < opts.shellMeshes.length; i++) {
      const hits = raycaster.intersectObjects(opts.shellMeshes[i].children, true);
      if (hits.length > 0) {
        pickBySlot(slotOfShell[i]);
        return true;
      }
    }
    return false;
  };

  const handleKeyDown = (key: string): boolean => {
    if (phase === 'guessing' && (key === '1' || key === '2' || key === '3')) {
      pickBySlot(Number(key) - 1);
      return true;
    }
    if (phase === 'lost' && (key === 'r' || key === 'R' || key === ' ')) {
      beginRound(1);
      return true;
    }
    return false;
  };

  const getHudState = (): MinigameHudState => ({
    minigameId: 'castle',
    title: 'Shell Shuffle',
    subtitle: 'Pinchy · Castle Realm',
    statusText,
    roundLabel: `Round ${round} / 3`,
    scoreLabel: 'Coral Castle Rune',
    phase: phase === 'won' ? 'won' : phase === 'lost' ? 'lost' : 'playing',
    canRetry: phase === 'lost',
    actionButtons: [0, 1, 2].map((slotIdx) => ({
      id: `shell-${slotIdx}`,
      keyHint: String(slotIdx + 1),
      label: `Shell ${slotIdx + 1}`,
      tone: 'coral',
      disabled: phase !== 'guessing',
      onPress: () => pickBySlot(slotIdx),
    })),
  });

  const getCameraTarget = () => {
    const o = opts.worldOrigin;
    return {
      pos: new THREE.Vector3(o.x, 1.45, o.z + 2.45),
      lookAt: new THREE.Vector3(o.x, 0.25, o.z + 0.32),
    };
  };

  return {
    id: 'castle',
    start,
    stop,
    update,
    handlePointerDown,
    handleKeyDown,
    getHudState,
    getCameraTarget,
  };
}
