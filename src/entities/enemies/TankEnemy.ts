// Tank Enemy - Slow but tanky with high damage

import { Enemy, EnemyConfig } from './Enemy';
import { ENEMY_STATS } from '../../config/Constants';

export class TankEnemy extends Enemy {
  constructor(config: Omit<EnemyConfig, 'enemyType' | 'speed' | 'atk' | 'xpValue' | 'scoreValue'> & Partial<EnemyConfig>) {
    super({
      ...config,
      enemyType: 'tank',
      speed: config.speed ?? ENEMY_STATS.TANK.SPEED,
      atk: config.atk ?? ENEMY_STATS.TANK.ATK,
      hp: config.hp ?? ENEMY_STATS.TANK.HP,
      xpValue: config.xpValue ?? ENEMY_STATS.TANK.XP,
      scoreValue: config.scoreValue ?? ENEMY_STATS.TANK.SCORE,
    });
  }
}

export default TankEnemy;
