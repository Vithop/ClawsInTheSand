import * as THREE from 'three';

export type ActiveMinigameId = 'castle' | 'surf' | 'sky' | 'deep';

export interface MinigameActionButton {
  id: string;
  keyHint: string;
  label: string;
  tone?: 'amber' | 'coral' | 'azure' | 'pearl' | 'emerald';
  disabled?: boolean;
  active?: boolean;
  onPress: () => void;
}

export interface MinigameHudState {
  minigameId: ActiveMinigameId;
  title: string;
  subtitle: string;
  statusText: string;
  roundLabel: string;
  scoreLabel: string;
  phase: 'intro' | 'playing' | 'won' | 'lost';
  canRetry: boolean;
  actionButtons: MinigameActionButton[];
}

export interface MinigameStationController {
  readonly id: ActiveMinigameId;
  start: () => void;
  stop: () => void;
  update: (dt: number, totalTime: number) => void;
  handlePointerDown: (raycaster: THREE.Raycaster) => boolean;
  handlePointerMove?: (raycaster: THREE.Raycaster, ndc: THREE.Vector2) => void;
  handleKeyDown: (key: string) => boolean;
  getHudState: () => MinigameHudState;
  getCameraTarget: () => { pos: THREE.Vector3; lookAt: THREE.Vector3 };
}
