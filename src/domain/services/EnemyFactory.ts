import { EnemyModel, EnemyConfig } from '../models/EnemyModel';
import { ScalingService } from './ScalingService';
import {
  ENEMY_BASE_STATS,
  SPECIAL_ENEMY_BASE_STATS,
  RANGED_ENEMY_BASE_STATS,
  LAYOUT,
  LANE_SUBLANES_Y,
} from '../constants/BalanceConstants';
import type { EnemyType, Lane } from '../interfaces/types';

export class EnemyFactory {
  private nextId = 0;
  // Per-lane rotation pointer into LANE_SUBLANES_Y so spawns spread across 3 virtual
  // positions (35% / 50% / 65% from lane bottom) — purely visual, independent of logic.
  private subLanePointer: Record<Lane, number> = { top: 0, mid: 0, bottom: 0 };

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

    // Virtual sub-lane rotation (deterministic round-robin). Each lane has 3 y positions;
    // we cycle through them per spawn so enemies don't stack on identical y.
    const idx = this.subLanePointer[lane];
    this.subLanePointer[lane] = (idx + 1) % 3;
    const spawnY = LANE_SUBLANES_Y[lane][idx];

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
    this.subLanePointer = { top: 0, mid: 0, bottom: 0 };
  }
}
