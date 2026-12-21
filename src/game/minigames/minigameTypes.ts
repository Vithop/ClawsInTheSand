import * as THREE from 'three';
import { type RealmId } from '../worldProgress';
import { type CameraGlideTarget } from '../scene/islandInteractionManager';

export type MinigameStatus = 'playing' | 'won' | 'lost' | 'draw';

export interface MinigameHudState {
  realmId: RealmId;
  title: string;
  subtitle: string;
  controlsHint: string;
  status: MinigameStatus;
  scoreLabel: string;
  actionButtons?: Array<{ id: string; label: string }>;
}

export interface MinigameController {
  readonly realmId: RealmId;
  getCameraTarget: () => CameraGlideTarget;
  getHudState: () => MinigameHudState;
  start: () => void;
  handleKeyDown: (e: KeyboardEvent) => void;
  handleAction: (actionId: string) => void;
  handlePointerClick: (raycaster: THREE.Raycaster) => void;
  handlePointerMove?: (raycaster: THREE.Raycaster) => void;
  update: (dt: number, totalTime: number) => void;
  dispose: () => void;
}
