import { EnemyModel, EnemyConfig } from '../models/EnemyModel';
import { ScalingService } from './ScalingService';
import {
  ENEMY_BASE_STATS,
  SPECIAL_ENEMY_BASE_STATS,
  RANGED_ENEMY_BASE_STATS,
  LAYOUT,
} from '../constants/BalanceConstants';
import type { EnemyType, Lane } from '../interfaces/types';

/**
 * EnemyFactory — pure stat + id + config builder.
 *
 * R1.4: the per-lane sub-lane rotation pointer has been moved to LaneManager
 * (owns spawn-Y round-robin). Callers must compute `spawnY` via
 * `laneManager.pickSpawnY(lane)` and pass it in explicitly. This keeps the
 * factory side-effect-free aside from id counter increments, and lets tests
 * deterministically place enemies without double-advancing any pointer.
 */
export class EnemyFactory {
  private nextId = 0;

  createEnemy(
    type: EnemyType | string,
    wave: number,
    lane: Lane,
    isElite: boolean,
    spawnY: number,
  ): EnemyModel {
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
      position: { x: LAYOUT.enemySpawnX, y: spawnY },
      isElite,
    };

    return new EnemyModel(config);
  }

  reset(): void {
    this.nextId = 0;
  }
}
