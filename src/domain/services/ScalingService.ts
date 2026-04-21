import { SCALING, ELITE } from '../constants/BalanceConstants';
import type { EnemyBaseStats } from '../interfaces/types';

export class ScalingService {
  static scaleHP(baseHP: number, wave: number): number {
    return Math.floor(baseHP * Math.pow(SCALING.hpPerWave, wave - 1));
  }

  static scaleATK(baseATK: number, wave: number): number {
    return Math.floor(baseATK * Math.pow(SCALING.atkPerWave, wave - 1));
  }

  static scaleSpeed(baseSpeed: number, wave: number): number {
    const scaled = Math.floor(baseSpeed * Math.pow(SCALING.speedPerWave, wave - 1));
    const cap = Math.floor(baseSpeed * SCALING.speedCapMult);
    return Math.min(scaled, cap);
  }

  static scaleXP(baseXP: number, wave: number): number {
    return Math.floor(baseXP * (1 + SCALING.xpPerWave * (wave - 1)));
  }

  static applyElite(stats: EnemyBaseStats): EnemyBaseStats {
    return {
      ...stats,
      hp: Math.floor(stats.hp * ELITE.hpMult),
      atk: Math.floor(stats.atk * ELITE.atkMult),
      speed: Math.floor(stats.speed * ELITE.speedMult),
      xp: Math.floor(stats.xp * ELITE.xpMult),
      score: Math.floor(stats.score * ELITE.scoreMult),
    };
  }

  static getEliteChance(wave: number): number {
    if (wave < ELITE.startWave) return 0;
    const wavesAboveStart = wave - ELITE.startWave;
    const chance = ELITE.chanceBase + wavesAboveStart * ELITE.chancePerWave;
    return Math.min(chance, ELITE.chanceCap);
  }
}
