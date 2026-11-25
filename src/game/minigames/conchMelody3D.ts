import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { type MinigameHudState, type MinigameStationController } from './minigameTypes';

interface ConchMelodyOptions {
  conchMeshes: THREE.Group[];
  worldOrigin: THREE.Vector3;
  onWin: () => void;
  onEmitParticles: (pos: THREE.Vector3, count?: number) => void;
}

const CONCH_NAMES = ['Amber', 'Coral', 'Azure', 'Pearl'];
const CONCH_TONES: Array<'amber' | 'coral' | 'azure' | 'pearl'> = ['amber', 'coral', 'azure', 'pearl'];
const ROUND_LENGTHS = [3, 4, 5];

export function createConchMelody3D(opts: ConchMelodyOptions): MinigameStationController {
  let phase: 'idle' | 'showing' | 'input' | 'won' | 'lost' = 'idle';
  let round = 1;
  let sequence: number[] = [];
  let showIdx = 0;
  let showTimer = 0;
  let inputIdx = 0;
  let activeFlashIdx: number | null = null;
  let activeFlashTimer = 0;
  let statusText = 'Listen to Captain Squawk’s singing conches!';

  const setConchGlow = (idx: number, intensity: number, scale: number) => {
    const group = opts.conchMeshes[idx];
    if (!group) return;
    group.scale.setScalar(scale);
    group.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
        child.material.emissiveIntensity = intensity;
      }
    });
  };

  const resetConchVisuals = () => {
    for (let i = 0; i < opts.conchMeshes.length; i++) {
      setConchGlow(i, 0.15, 1.0);
    }
  };

  const buildRoundSequence = (length: number): number[] => {
    const seq: number[] = [];
    for (let i = 0; i < length; i++) {
      seq.push(Math.floor(Math.random() * 4));
    }
    return seq;
  };

  const beginRound = (targetRound: number) => {
    round = targetRound;
    sequence = buildRoundSequence(ROUND_LENGTHS[round - 1] ?? 4);
    showIdx = 0;
    showTimer = 0.45; // brief pause before note 1
    inputIdx = 0;
    activeFlashIdx = null;
    activeFlashTimer = 0;
    phase = 'showing';
    resetConchVisuals();
    statusText = `Round ${round}/3: Listen closely (${sequence.length} notes)...`;
  };

  const handleNoteInput = (noteIdx: number) => {
    if (phase !== 'input') return;
    if (noteIdx < 0 || noteIdx >= 4) return;

    soundManager.playConchNote(noteIdx);
    activeFlashIdx = noteIdx;
    activeFlashTimer = 0.34;
    const wp = opts.conchMeshes[noteIdx]?.getWorldPosition(new THREE.Vector3());
    if (wp) opts.onEmitParticles(wp, 5);

    if (sequence[inputIdx] === noteIdx) {
      inputIdx += 1;
      if (inputIdx >= sequence.length) {
        if (round >= 3) {
          phase = 'won';
          statusText = 'SQUAWK! Golden ears! The Pearl Sky Rune is yours!';
          soundManager.playRuneChime(4);
          opts.onWin();
        } else {
          const nextRound = round + 1;
          statusText = `Splendid tune! Preparing Round ${nextRound}/3...`;
          phase = 'showing';
          round = nextRound;
          sequence = buildRoundSequence(ROUND_LENGTHS[nextRound - 1] ?? 4);
          showIdx = 0;
          showTimer = -0.35; // gentle gap before next round plays
          inputIdx = 0;
        }
      } else {
        statusText = `Good note! (${inputIdx}/${sequence.length})`;
      }
    } else {
      phase = 'lost';
      statusText = 'Wrong note! Ready to listen to the sequence again?';
    }
  };

  const start = () => {
    beginRound(1);
  };

  const stop = () => {
    phase = 'idle';
    activeFlashIdx = null;
    resetConchVisuals();
  };

  const update = (dt: number, totalTime: number) => {
    if (phase === 'idle') return;

    if (activeFlashTimer > 0) {
      activeFlashTimer = Math.max(0, activeFlashTimer - dt);
      if (activeFlashTimer <= 0) {
        activeFlashIdx = null;
      }
    }

    for (let i = 0; i < opts.conchMeshes.length; i++) {
      const isLit = activeFlashIdx === i;
      setConchGlow(i, isLit ? 1.25 : 0.18, isLit ? 1.22 : 1.0);
      opts.conchMeshes[i].position.y = 0.56 + (isLit ? 0.08 : Math.sin(totalTime * 2.5 + i) * 0.015);
    }

    if (phase === 'showing') {
      showTimer += dt;
      if (showTimer >= 0.64) {
        showTimer = 0;
        if (showIdx < sequence.length) {
          const note = sequence[showIdx];
          soundManager.playConchNote(note);
          activeFlashIdx = note;
          activeFlashTimer = 0.4;
          const wp = opts.conchMeshes[note]?.getWorldPosition(new THREE.Vector3());
          if (wp) opts.onEmitParticles(wp, 4);
          showIdx += 1;
        } else {
          phase = 'input';
          inputIdx = 0;
          statusText = `Your turn! Repeat ${sequence.length} notes (Click or keys [1-4])`;
        }
      }
    }
  };

  const handlePointerDown = (raycaster: THREE.Raycaster): boolean => {
    if (phase !== 'input') return false;
    for (let i = 0; i < opts.conchMeshes.length; i++) {
      const hits = raycaster.intersectObjects(opts.conchMeshes[i].children, true);
      if (hits.length > 0) {
        handleNoteInput(i);
        return true;
      }
    }
    return false;
  };

  const handleKeyDown = (key: string): boolean => {
    if (phase === 'input' && (key === '1' || key === '2' || key === '3' || key === '4')) {
      handleNoteInput(Number(key) - 1);
      return true;
    }
    if (phase === 'lost' && (key === 'r' || key === 'R' || key === ' ')) {
      beginRound(1);
      return true;
    }
    return false;
  };

  const getHudState = (): MinigameHudState => ({
    minigameId: 'sky',
    title: 'Conch Melody',
    subtitle: 'Captain Squawk · Sky Realm',
    statusText,
    roundLabel: `Round ${round} / 3 (${sequence.length} notes)`,
    scoreLabel: `Progress: ${inputIdx} / ${sequence.length}`,
    phase: phase === 'won' ? 'won' : phase === 'lost' ? 'lost' : 'playing',
    canRetry: phase === 'lost',
    actionButtons: CONCH_NAMES.map((name, idx) => ({
      id: `conch-${idx}`,
      keyHint: String(idx + 1),
      label: name,
      tone: CONCH_TONES[idx],
      active: activeFlashIdx === idx,
      disabled: phase !== 'input',
      onPress: () => handleNoteInput(idx),
    })),
  });

  const getCameraTarget = () => {
    const o = opts.worldOrigin;
    return {
      pos: new THREE.Vector3(o.x, 1.55, o.z + 2.35),
      lookAt: new THREE.Vector3(o.x, 0.62, o.z - 0.15),
    };
  };

  return {
    id: 'sky',
    start,
    stop,
    update,
    handlePointerDown,
    handleKeyDown,
    getHudState,
    getCameraTarget,
  };
}
