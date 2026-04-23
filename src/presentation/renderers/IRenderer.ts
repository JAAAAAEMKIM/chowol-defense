import type Phaser from 'phaser';
import type { GameController } from '../../domain/services/GameController';
import type { GameEvent } from '../../domain/services/GameController';

export interface IRenderer {
  init(scene: Phaser.Scene, gc: GameController): void;
  handleEvent(event: GameEvent): void;
  syncPerTick(gc: GameController, elapsedMs: number): void;
  destroy(): void;
}
