// Rush Enemy - Fast but fragile

import { Enemy, EnemyConfig } from './Enemy';
import { ENEMY_STATS } from '../../config/Constants';

export class RushEnemy extends Enemy {
  constructor(config: Omit<EnemyConfig, 'enemyType' | 'speed' | 'atk' | 'xpValue' | 'scoreValue'> & Partial<EnemyConfig>) {
    super({
      ...config,
      enemyType: 'rush',
      speed: config.speed ?? ENEMY_STATS.RUSH.SPEED,
      atk: config.atk ?? ENEMY_STATS.RUSH.ATK,
      hp: config.hp ?? ENEMY_STATS.RUSH.HP,
      xpValue: config.xpValue ?? ENEMY_STATS.RUSH.XP,
      scoreValue: config.scoreValue ?? ENEMY_STATS.RUSH.SCORE,
    });
  }
}

export default RushEnemy;
