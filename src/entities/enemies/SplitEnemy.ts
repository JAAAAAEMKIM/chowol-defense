// Split Enemy - Spawns children on death

import { Enemy, EnemyConfig } from './Enemy';
import { ENEMY_STATS } from '../../config/Constants';

// Callback type for spawning children
export type SpawnChildrenCallback = (x: number, y: number, count: number) => void;

export class SplitEnemy extends Enemy {
  private spawnChildrenCallback?: SpawnChildrenCallback;
  private childCount: number;

  constructor(
    config: Omit<EnemyConfig, 'enemyType' | 'speed' | 'atk' | 'xpValue' | 'scoreValue'> & Partial<EnemyConfig>,
    spawnChildrenCallback?: SpawnChildrenCallback
  ) {
    super({
      ...config,
      enemyType: 'split',
      speed: config.speed ?? ENEMY_STATS.SPLIT.SPEED,
      atk: config.atk ?? ENEMY_STATS.SPLIT.ATK,
      hp: config.hp ?? ENEMY_STATS.SPLIT.HP,
      xpValue: config.xpValue ?? ENEMY_STATS.SPLIT.XP,
      scoreValue: config.scoreValue ?? ENEMY_STATS.SPLIT.SCORE,
    });

    this.spawnChildrenCallback = spawnChildrenCallback;
    this.childCount = ENEMY_STATS.SPLIT.CHILDREN;
  }

  setSpawnCallback(callback: SpawnChildrenCallback): void {
    this.spawnChildrenCallback = callback;
  }

  protected onDeathEffect(): void {
    // Spawn children (BasicEnemy) at current position
    if (this.spawnChildrenCallback) {
      this.spawnChildrenCallback(this.x, this.y, this.childCount);
    }
  }
}

export default SplitEnemy;
