import { SCORE } from '../constants/BalanceConstants';
import type { AugmentTier } from '../interfaces/types';

export class ScoreService {
  calculateKillScore(baseScore: number, isElite: boolean): number {
    return isElite ? Math.floor(baseScore * SCORE.eliteMultiplier) : baseScore;
  }

  calculateTimeScore(timeSurvivedMs: number): number {
    const seconds = timeSurvivedMs / 1000;
    const phase1Cap = SCORE.breakthroughTime / 1000; // 600s

    if (seconds <= phase1Cap) {
      return Math.floor(seconds * SCORE.timeWeightPhase1);
    }

    const phase1Score = phase1Cap * SCORE.timeWeightPhase1;
    const phase2Seconds = seconds - phase1Cap;
    return Math.floor(phase1Score + phase2Seconds * SCORE.timeWeightPhase2);
  }

  calculateAugmentMultiplier(augmentTiers: AugmentTier[]): number {
    let bonus = 0;
    for (const tier of augmentTiers) {
      bonus += SCORE.augmentBonus[tier];
    }
    return 1 + bonus;
  }

  calculateBreakthroughBonus(timeSurvivedMs: number): number {
    return timeSurvivedMs > SCORE.breakthroughTime ? SCORE.breakthroughBonus : 0;
  }

  calculateFinalScore(
    killScore: number,
    timeSurvivedMs: number,
    augmentTiers: AugmentTier[],
  ): number {
    const timeScore = this.calculateTimeScore(timeSurvivedMs);
    const augMult = this.calculateAugmentMultiplier(augmentTiers);
    const breakthrough = this.calculateBreakthroughBonus(timeSurvivedMs);
    return Math.floor((killScore + timeScore) * augMult) + breakthrough;
  }
}
