// Basic Enemy - Standard enemy type

import { Enemy, EnemyConfig } from './Enemy';
import { ENEMY_STATS } from '../../config/Constants';

export class BasicEnemy extends Enemy {
  constructor(config: Omit<EnemyConfig, 'enemyType' | 'speed' | 'atk' | 'xpValue' | 'scoreValue'> & Partial<EnemyConfig>) {
    super({
      ...config,
      enemyType: 'basic',
      speed: config.speed ?? ENEMY_STATS.BASIC.SPEED,
      atk: config.atk ?? ENEMY_STATS.BASIC.ATK,
      hp: config.hp ?? ENEMY_STATS.BASIC.HP,
      xpValue: config.xpValue ?? ENEMY_STATS.BASIC.XP,
      scoreValue: config.scoreValue ?? ENEMY_STATS.BASIC.SCORE,
    });
  }
}

export default BasicEnemy;
