import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import {
  CONNECT4_COLS,
  CONNECT4_ROWS,
  checkConnect4Result,
  createConnect4Board,
  dropConnect4Disc,
  getTurtleConnect4Move,
  isValidConnect4Column,
  type Connect4Board,
  type Connect4Player,
} from './connect4Logic';
import { type MinigameHudState, type MinigameStationController } from './minigameTypes';

interface Connect4Game3DOptions {
  rackGroup: THREE.Group;
  columnHitboxes: THREE.Mesh[];
  hoverRing: THREE.Mesh;
  worldOrigin: THREE.Vector3;
  onTurtleNod: () => void;
  onWin: () => void;
  onEmitParticles: (pos: THREE.Vector3, count?: number) => void;
}

interface FallingDisc {
  mesh: THREE.Mesh;
  targetY: number;
  vy: number;
  player: Connect4Player;
}

const COL_PITCH = 0.24;
const ROW_PITCH = 0.21;
const BASE_ROW_Y = 0.24;
const DROP_START_Y = 1.56;
const GRAVITY = 24;

export function createConnect4Game3D(opts: Connect4Game3DOptions): MinigameStationController {
  const discsGroup = new THREE.Group();
  discsGroup.name = 'Connect4ShellDiscs';
  opts.rackGroup.add(discsGroup);

  const discGeo = new THREE.CylinderGeometry(0.088, 0.095, 0.055, 16);
  discGeo.rotateX(Math.PI / 2);

  const catMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.22,
    roughness: 0.35,
  });
  const turtleMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.22,
    roughness: 0.35,
  });

  let board: Connect4Board = createConnect4Board();
  let turn: Connect4Player = 'cat';
  let phase: 'playing' | 'ai_thinking' | 'won' | 'lost' = 'playing';
  let aiTimer = 0;
  let fallingDisc: FallingDisc | null = null;
  let hoveredCol = 3;
  let statusText = 'Your turn! Click a column or press [1-7] to drop an Amber shell.';

  const clearDiscs = () => {
    while (discsGroup.children.length > 0) {
      const child = discsGroup.children[0];
      discsGroup.remove(child);
    }
    fallingDisc = null;
  };

  const spawnDisc = (col: number, row: number, player: Connect4Player) => {
    const mesh = new THREE.Mesh(discGeo, player === 'cat' ? catMat : turtleMat);
    const localX = (col - 3) * COL_PITCH;
    const targetY = BASE_ROW_Y + row * ROW_PITCH;
    mesh.position.set(localX, DROP_START_Y, 0);
    mesh.castShadow = true;
    discsGroup.add(mesh);
    fallingDisc = { mesh, targetY, vy: 0, player };
  };

  const handleMove = (col: number, player: Connect4Player): boolean => {
    if (!isValidConnect4Column(board, col)) return false;
    const res = dropConnect4Disc(board, col, player);
    if (!res) return false;
    board = res.nextBoard;
    spawnDisc(col, res.row, player);
    return true;
  };

  const start = () => {
    clearDiscs();
    board = createConnect4Board();
    turn = 'cat';
    phase = 'playing';
    aiTimer = 0;
    hoveredCol = 3;
    opts.hoverRing.visible = true;
    statusText = 'Your turn! Drop an Amber shell in columns [1-7].';
  };

  const stop = () => {
    phase = 'playing';
    opts.hoverRing.visible = false;
    clearDiscs();
  };

  const settleCurrentDisc = () => {
    if (!fallingDisc) return;
    const player = fallingDisc.player;
    soundManager.playShellClack(player === 'cat' ? 1.15 : 0.85);
    const wp = fallingDisc.mesh.getWorldPosition(new THREE.Vector3());
    opts.onEmitParticles(wp, 6);
    fallingDisc = null;

    const result = checkConnect4Result(board);
    if (result.winner === 'cat') {
      phase = 'won';
      opts.hoverRing.visible = false;
      statusText = 'Four in a row! Barnacle awards you the Emerald Deep Rune!';
      soundManager.playRuneChime(5);
      opts.onWin();
      return;
    }
    if (result.winner === 'turtle') {
      phase = 'lost';
      opts.hoverRing.visible = false;
      statusText = 'Barnacle connected 4! Try a fresh board?';
      return;
    }
    if (result.isDraw) {
      phase = 'lost';
      opts.hoverRing.visible = false;
      statusText = 'Tide-pool draw! Play another board to claim the Deep Rune.';
      return;
    }

    if (player === 'cat') {
      turn = 'turtle';
      phase = 'ai_thinking';
      aiTimer = 0.35;
      opts.onTurtleNod();
      statusText = 'Barnacle is pondering the tide-pool...';
    } else {
      turn = 'cat';
      phase = 'playing';
      statusText = 'Your turn! Drop an Amber shell in columns [1-7].';
    }
  };

  const update = (dt: number) => {
    opts.hoverRing.position.x = (hoveredCol - 3) * COL_PITCH;
    opts.hoverRing.visible = phase === 'playing' && !fallingDisc;

    if (fallingDisc) {
      fallingDisc.vy -= GRAVITY * dt;
      fallingDisc.mesh.position.y += fallingDisc.vy * dt;
      if (fallingDisc.mesh.position.y <= fallingDisc.targetY) {
        fallingDisc.mesh.position.y = fallingDisc.targetY;
        settleCurrentDisc();
      }
      return;
    }

    if (phase === 'ai_thinking') {
      aiTimer -= dt;
      if (aiTimer <= 0) {
        const aiCol = getTurtleConnect4Move(board);
        if (aiCol >= 0) {
          handleMove(aiCol, 'turtle');
        } else {
          phase = 'lost';
          statusText = 'Board full! Ready for a rematch?';
        }
      }
    }
  };

  const dropPlayerColumn = (col: number) => {
    if (phase !== 'playing' || turn !== 'cat' || fallingDisc) return;
    if (handleMove(col, 'cat')) {
      hoveredCol = col;
    }
  };

  const handlePointerMove = (raycaster: THREE.Raycaster) => {
    if (phase !== 'playing' || fallingDisc) return;
    const hits = raycaster.intersectObjects(opts.columnHitboxes);
    if (hits.length > 0) {
      const col = hits[0].object.userData.colIndex as number;
      if (Number.isInteger(col) && col >= 0 && col < CONNECT4_COLS) {
        hoveredCol = col;
      }
    }
  };

  const handlePointerDown = (raycaster: THREE.Raycaster): boolean => {
    if (phase !== 'playing' || turn !== 'cat' || fallingDisc) return false;
    const hits = raycaster.intersectObjects(opts.columnHitboxes);
    if (hits.length > 0) {
      const col = hits[0].object.userData.colIndex as number;
      dropPlayerColumn(col);
      return true;
    }
    return false;
  };

  const handleKeyDown = (key: string): boolean => {
    if (phase === 'lost' && (key === 'r' || key === 'R' || key === ' ')) {
      start();
      return true;
    }
    if (phase === 'playing' && turn === 'cat' && !fallingDisc && key >= '1' && key <= '7') {
      dropPlayerColumn(Number(key) - 1);
      return true;
    }
    return false;
  };

  const getHudState = (): MinigameHudState => ({
    minigameId: 'deep',
    title: 'Shell Connect-4',
    subtitle: 'Barnacle · Deep Realm',
    statusText,
    roundLabel: `${CONNECT4_COLS}×${CONNECT4_ROWS} Driftwood Rack`,
    scoreLabel: phase === 'won' ? 'Deep Rune Earned!' : turn === 'cat' ? 'Cat Turn (Amber)' : 'Turtle Turn (Emerald)',
    phase: phase === 'won' ? 'won' : phase === 'lost' ? 'lost' : 'playing',
    canRetry: phase === 'lost',
    actionButtons: Array.from({ length: CONNECT4_COLS }, (_, col) => ({
      id: `c4-col-${col}`,
      keyHint: String(col + 1),
      label: `Col ${col + 1}`,
      tone: 'emerald' as const,
      disabled: phase !== 'playing' || turn !== 'cat' || Boolean(fallingDisc) || !isValidConnect4Column(board, col),
      active: hoveredCol === col && phase === 'playing',
      onPress: () => dropPlayerColumn(col),
    })),
  });

  const getCameraTarget = () => {
    const o = opts.worldOrigin;
    return {
      pos: new THREE.Vector3(o.x + 0.1, 1.38, o.z + 2.55),
      lookAt: new THREE.Vector3(o.x, 0.78, o.z),
    };
  };

  return {
    id: 'deep',
    start,
    stop,
    update,
    handlePointerDown,
    handlePointerMove,
    handleKeyDown,
    getHudState,
    getCameraTarget,
  };
}
