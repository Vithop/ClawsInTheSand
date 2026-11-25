import * as THREE from 'three';
import { soundManager } from '../../audio/soundEffects';
import { type BeachPropsHandle } from '../three/beachProps';
import { type MinigameHudState, type MinigameStationController } from './minigameTypes';

interface BeachVolleyballOptions {
  scene: THREE.Scene;
  props: BeachPropsHandle;
  onWin: () => void;
  onEmitParticles: (pos: THREE.Vector3, count?: number) => void;
}

const COURT_X = -7.8;
const NET_Z = -4.6;
const PLAYER_Z = -2.0;
const MIN_X = COURT_X - 1.9;
const MAX_X = COURT_X + 1.9;
const POINTS_TO_WIN = 5;
const MAX_STRIKES = 3;

export function createBeachVolleyball3D(opts: BeachVolleyballOptions): MinigameStationController {
  // Visual court markers created once and shown only while playing volleyball
  const courtGroup = new THREE.Group();
  courtGroup.name = 'VolleyballMinigameMarkers';
  courtGroup.visible = false;

  const sandPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const rayHit = new THREE.Vector3();

  // Player receiver ring
  const playerRingGeo = new THREE.RingGeometry(0.32, 0.44, 28);
  playerRingGeo.rotateX(-Math.PI / 2);
  const playerRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.88,
  });
  const playerRing = new THREE.Mesh(playerRingGeo, playerRingMat);
  playerRing.position.set(COURT_X, 0.04, PLAYER_Z);
  courtGroup.add(playerRing);

  // Incoming ball landing ring
  const targetRingGeo = new THREE.RingGeometry(0.24, 0.34, 24);
  targetRingGeo.rotateX(-Math.PI / 2);
  const targetRingMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
  });
  const targetRing = new THREE.Mesh(targetRingGeo, targetRingMat);
  targetRing.position.set(COURT_X, 0.035, PLAYER_Z);
  courtGroup.add(targetRing);

  // Court boundary tape lines on sand
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.65 });
  const baseline = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.06), lineMat);
  baseline.rotation.x = -Math.PI / 2;
  baseline.position.set(COURT_X, 0.025, PLAYER_Z + 0.5);
  courtGroup.add(baseline);

  opts.scene.add(courtGroup);

  let active = false;
  let phase: 'playing' | 'won' | 'lost' = 'playing';
  let points = 0;
  let strikes = 0;
  let playerX = COURT_X;
  let moveDir = 0;
  let statusText = 'Move onto the golden ring and press [Space] or Click to swat!';

  // Ball rally arc state
  let ballFlight: 'to_player' | 'to_surf' = 'to_player';
  let flightT = 0;
  let flightDur = 1.45;
  let startPos = new THREE.Vector3(COURT_X, 0.9, NET_Z - 0.3);
  let endPos = new THREE.Vector3(COURT_X, 0.25, PLAYER_Z);
  let swatLock = false;

  const launchServeToPlayer = () => {
    ballFlight = 'to_player';
    flightT = 0;
    flightDur = Math.max(1.05, 1.55 - points * 0.08);
    const fromShark = points % 2 === 0;
    startPos = new THREE.Vector3(COURT_X + (fromShark ? 1.5 : -1.5), 0.95, NET_Z - 0.4);
    const targetOffset = (Math.random() - 0.5) * 3.1;
    endPos = new THREE.Vector3(THREE.MathUtils.clamp(COURT_X + targetOffset, MIN_X, MAX_X), 0.22, PLAYER_Z);
    targetRing.position.set(endPos.x, 0.035, PLAYER_Z);
    targetRing.visible = true;
    swatLock = false;
  };

  const triggerSwat = () => {
    if (!active || phase !== 'playing' || ballFlight !== 'to_player' || swatLock) return;
    const dist = Math.abs(playerX - endPos.x);
    if (flightT >= 0.45 && dist <= 0.92) {
      swatLock = true;
      points += 1;
      soundManager.playBallBounce();
      const curBallPos = opts.props.volleyball.position.clone();
      opts.onEmitParticles(curBallPos, 10);

      ballFlight = 'to_surf';
      startPos = curBallPos;
      endPos = new THREE.Vector3(
        COURT_X + (points % 2 === 0 ? -1.4 : 1.4),
        0.95,
        NET_Z - 0.3
      );
      flightT = 0;
      flightDur = 0.85;
      targetRing.visible = false;

      if (points >= POINTS_TO_WIN) {
        phase = 'won';
        statusText = 'Ace spike! Chompers & Inky award you the Azure Surf Rune!';
        soundManager.playRuneChime(3);
        opts.onWin();
      } else {
        statusText = `Nice spike! (${points}/${POINTS_TO_WIN} points)`;
      }
    } else {
      statusText = 'Wait until the ball nears the golden ring!';
    }
  };

  const start = () => {
    active = true;
    phase = 'playing';
    points = 0;
    strikes = 0;
    playerX = COURT_X;
    moveDir = 0;
    courtGroup.visible = true;
    playerRing.position.set(playerX, 0.04, PLAYER_Z);
    statusText = 'Move with Mouse or [A]/[D] onto the gold ring, then [Space] or Click to swat!';
    launchServeToPlayer();
  };

  const stop = () => {
    active = false;
    moveDir = 0;
    courtGroup.visible = false;
    opts.props.setVolleyballOverride(null);
  };

  const update = (dt: number, totalTime: number) => {
    if (!active) return;

    if (moveDir !== 0 && phase === 'playing') {
      playerX = THREE.MathUtils.clamp(playerX + moveDir * 5.2 * dt, MIN_X, MAX_X);
    }
    playerRing.position.set(playerX, 0.04, PLAYER_Z);

    const inWindow = ballFlight === 'to_player' && flightT >= 0.45 && Math.abs(playerX - endPos.x) <= 0.92;
    playerRingMat.color.setHex(inWindow ? 0x22c55e : 0x38bdf8);
    const pulse = 1 + Math.sin(totalTime * 8) * 0.08;
    targetRing.scale.setScalar(pulse);

    if (phase !== 'playing') {
      opts.props.setVolleyballOverride({
        ballPos: new THREE.Vector3(COURT_X, 1.35 + Math.sin(totalTime * 4) * 0.15, NET_Z),
        octopusY: phase === 'won' ? 0.28 + Math.abs(Math.sin(totalTime * 6)) * 0.18 : 0.05,
        sharkY: phase === 'won' ? 0.28 + Math.abs(Math.cos(totalTime * 6)) * 0.18 : 0.05,
      });
      return;
    }

    flightT += dt / flightDur;
    const p = Math.min(1, flightT);
    const bx = THREE.MathUtils.lerp(startPos.x, endPos.x, p);
    const bz = THREE.MathUtils.lerp(startPos.z, endPos.z, p);
    const arcHeight = Math.sin(p * Math.PI) * 1.95;
    const by = THREE.MathUtils.lerp(startPos.y, endPos.y, p) + arcHeight;

    opts.props.setVolleyballOverride({
      ballPos: new THREE.Vector3(bx, by, bz),
      octopusY: 0.05 + Math.max(0, Math.sin(totalTime * 4)) * 0.12,
      sharkY: 0.05 + Math.max(0, Math.cos(totalTime * 4)) * 0.12,
    });

    if (p >= 1) {
      if (ballFlight === 'to_player') {
        strikes += 1;
        soundManager.playBallBounce();
        if (strikes >= MAX_STRIKES) {
          phase = 'lost';
          targetRing.visible = false;
          statusText = 'Out of saves (3 strikes)! Ready for a rematch?';
        } else {
          statusText = `Missed! Strike ${strikes}/${MAX_STRIKES} — stay on that ring!`;
          launchServeToPlayer();
        }
      } else {
        soundManager.playBallBounce();
        launchServeToPlayer();
      }
    }
  };

  const handlePointerMove = (raycaster: THREE.Raycaster) => {
    if (!active || phase !== 'playing') return;
    if (raycaster.ray.intersectPlane(sandPlane, rayHit)) {
      playerX = THREE.MathUtils.clamp(rayHit.x, MIN_X, MAX_X);
    }
  };

  const handlePointerDown = (): boolean => {
    if (!active || phase !== 'playing') return false;
    triggerSwat();
    return true;
  };

  const handleKeyDown = (key: string): boolean => {
    if (!active) return false;
    const low = key.toLowerCase();
    if (phase === 'lost' && (low === 'r' || key === ' ')) {
      start();
      return true;
    }
    if (low === 'a' || key === 'ArrowLeft') {
      playerX = THREE.MathUtils.clamp(playerX - 0.55, MIN_X, MAX_X);
      return true;
    }
    if (low === 'd' || key === 'ArrowRight') {
      playerX = THREE.MathUtils.clamp(playerX + 0.55, MIN_X, MAX_X);
      return true;
    }
    if (key === ' ') {
      triggerSwat();
      return true;
    }
    return false;
  };

  const getHudState = (): MinigameHudState => ({
    minigameId: 'surf',
    title: 'Beach Volleyball',
    subtitle: 'Chompers & Inky · Surf Realm',
    statusText,
    roundLabel: `Points: ${points} / ${POINTS_TO_WIN}`,
    scoreLabel: `Strikes: ${strikes} / ${MAX_STRIKES}`,
    phase,
    canRetry: phase === 'lost',
    actionButtons: [
      {
        id: 'vb-left',
        keyHint: 'A',
        label: '◀ Left',
        tone: 'azure',
        disabled: phase !== 'playing',
        onPress: () => {
          playerX = THREE.MathUtils.clamp(playerX - 0.65, MIN_X, MAX_X);
        },
      },
      {
        id: 'vb-swat',
        keyHint: 'Space',
        label: '🏐 Swat!',
        tone: 'amber',
        disabled: phase !== 'playing',
        onPress: triggerSwat,
      },
      {
        id: 'vb-right',
        keyHint: 'D',
        label: 'Right ▶',
        tone: 'azure',
        disabled: phase !== 'playing',
        onPress: () => {
          playerX = THREE.MathUtils.clamp(playerX + 0.65, MIN_X, MAX_X);
        },
      },
    ],
  });

  const getCameraTarget = () => ({
    pos: new THREE.Vector3(COURT_X, 1.85, 0.35),
    lookAt: new THREE.Vector3(COURT_X, 0.55, NET_Z),
  });

  return {
    id: 'surf',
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
