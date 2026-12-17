import type * as THREE from 'three';
import type { TimeOfDay } from '../../threeJSAssets/environment/atmospherePresets';
import type { CameraPoseTarget } from '../scene/cameraGlideController';
import type { RealmId } from '../worldProgress';

export type MinigameId = 'shell_shuffle' | 'beach_volleyball' | 'conch_melody' | 'connect4';

export interface MinigameHudAction {
  id: string;
  label: string;
  keyHint?: string;
  disabled?: boolean;
  active?: boolean;
  tone?: 'primary' | 'secondary' | 'accent';
}

export interface MinigameHudState {
  id: MinigameId;
  title: string;
  statusLine: string;
  scoreLine?: string;
  hearts?: number;
  maxHearts?: number;
  phase: 'intro' | 'playing' | 'won' | 'lost';
  actions: MinigameHudAction[];
}

export interface MinigameEnterContext {
  timeOfDay: TimeOfDay;
  kittensFoundCount: number;
  hasEarnedRune: boolean;
  onWinRune: (realmId: RealmId) => void;
  onSpawnBurst: (pos: THREE.Vector3, count: number, sparkle: boolean) => void;
  onHudChanged: () => void;
}

export interface MinigameController {
  readonly id: MinigameId;
  readonly title: string;
  readonly realmId: RealmId;
  readonly group: THREE.Group;
  getBaseCameraPose(): CameraPoseTarget;
  enter(ctx: MinigameEnterContext): void;
  exit(): void;
  update(dt: number, elapsedTime: number): void;
  handlePointerClick(raycaster: THREE.Raycaster): boolean;
  handleKeyDown(e: KeyboardEvent): boolean;
  handleHudAction(actionId: string): void;
  getHudState(): MinigameHudState;
  setVisible(visible: boolean): void;
}
