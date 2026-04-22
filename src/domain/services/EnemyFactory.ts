import { EnemyModel, EnemyConfig } from '../models/EnemyModel';
import { ScalingService } from './ScalingService';
import {
  ENEMY_BASE_STATS,
  SPECIAL_ENEMY_BASE_STATS,
  RANGED_ENEMY_BASE_STATS,
  LAYOUT,
} from '../constants/BalanceConstants';
import type { EnemyType, Lane } from '../interfaces/types';

// Lane Y positions (from game layout)
const LANE_Y: Record<string, number> = { top: 300, mid: 468, bottom: 636 };

export class EnemyFactory {
  private nextId = 0;

  createEnemy(type: EnemyType | string, wave: number, lane: Lane, isElite: boolean = false): EnemyModel {
    const baseStats =
      ENEMY_BASE_STATS[type] ??
      SPECIAL_ENEMY_BASE_STATS[type] ??
      RANGED_ENEMY_BASE_STATS[type];
    if (!baseStats) throw new Error(`Unknown enemy type: ${type}`);

    const scaled = {
      hp: ScalingService.scaleHP(baseStats.hp, wave),
      speed: ScalingService.scaleSpeed(baseStats.speed, wave),
      atk: ScalingService.scaleATK(baseStats.atk, wave),
      atkRange: baseStats.atkRange,
      xp: ScalingService.scaleXP(baseStats.xp, wave),
      score: baseStats.score,
    };

    const finalStats = isElite ? ScalingService.applyElite(scaled) : scaled;

    const config: EnemyConfig = {
      id: `enemy_${this.nextId++}`,
      type: type as EnemyType,
      stats: finalStats,
      lane,
      position: { x: LAYOUT.enemySpawnX, y: LANE_Y[lane] },
      isElite,
    };

    return new EnemyModel(config);
  }

  reset(): void {
    this.nextId = 0;
  }
}
