import { XP } from '../constants/BalanceConstants';
import { MILESTONE_LEVELS } from '../interfaces/types';

export interface LevelUpResult {
  levelsGained: number;
  newLevel: number;
  remainingXP: number;
  milestoneReached: boolean;
}

export class XPLevelService {
  xpToNextLevel(level: number): number {
    return Math.floor(XP.base * Math.pow(XP.growth, level));
  }

  cumulativeXP(level: number): number {
    let total = 0;
    for (let i = 1; i <= level; i++) {
      total += this.xpToNextLevel(i);
    }
    return total;
  }

  isMilestone(level: number): boolean {
    return (MILESTONE_LEVELS as readonly number[]).includes(level);
  }

  addXP(
    currentLevel: number,
    currentXP: number,
    amount: number,
    xpMultiplier: number = 1,
  ): LevelUpResult {
    const effective = Math.floor(amount * xpMultiplier);
    let xp = currentXP + effective;
    let level = currentLevel;
    let levelsGained = 0;
    let milestoneReached = false;

    while (true) {
      const needed = this.xpToNextLevel(level);
      if (xp < needed) break;
      xp -= needed;
      level++;
      levelsGained++;
      if (this.isMilestone(level)) {
        milestoneReached = true;
      }
    }

    return {
      levelsGained,
      newLevel: level,
      remainingXP: xp,
      milestoneReached,
    };
  }
}
