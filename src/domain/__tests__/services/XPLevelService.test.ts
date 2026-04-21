import { describe, it, expect } from 'vitest';
import { XPLevelService } from '../../services/XPLevelService';

describe('XPLevelService', () => {
  const svc = new XPLevelService();

  describe('xpToNextLevel', () => {
    it('level 1 → 56', () => {
      expect(svc.xpToNextLevel(1)).toBe(56); // floor(50 * 1.12^1) = floor(56.0) = 56
    });

    it('level 2 → 62', () => {
      expect(svc.xpToNextLevel(2)).toBe(62); // floor(50 * 1.12^2) = floor(62.72) = 62
    });

    it('level 5 → 88', () => {
      expect(svc.xpToNextLevel(5)).toBe(88); // floor(50 * 1.12^5) = floor(88.11) = 88
    });

    it('level 10 → 155', () => {
      expect(svc.xpToNextLevel(10)).toBe(155); // floor(50 * 1.12^10)
    });

    it('level 25 → 850', () => {
      expect(svc.xpToNextLevel(25)).toBe(850); // floor(50 * 1.12^25)
    });
  });

  describe('cumulativeXP', () => {
    it('cumulativeXP(5) === 354', () => {
      // 56 + 62 + 70 + 78 + 88 = 354
      expect(svc.cumulativeXP(5)).toBe(354);
    });
  });

  describe('isMilestone', () => {
    it('level 5 is milestone', () => expect(svc.isMilestone(5)).toBe(true));
    it('level 10 is milestone', () => expect(svc.isMilestone(10)).toBe(true));
    it('level 15 is milestone', () => expect(svc.isMilestone(15)).toBe(true));
    it('level 20 is milestone', () => expect(svc.isMilestone(20)).toBe(true));
    it('level 25 is milestone', () => expect(svc.isMilestone(25)).toBe(true));
    it('level 7 is not milestone', () => expect(svc.isMilestone(7)).toBe(false));
    it('level 1 is not milestone', () => expect(svc.isMilestone(1)).toBe(false));
  });

  describe('addXP', () => {
    it('exact xp to level up: level 1, add 56 → level 2, remaining 0', () => {
      const result = svc.addXP(1, 0, 56);
      expect(result.newLevel).toBe(2);
      expect(result.levelsGained).toBe(1);
      expect(result.remainingXP).toBe(0);
    });

    it('more than enough xp: level 1, add 100 → level 2, remaining 44', () => {
      const result = svc.addXP(1, 0, 100);
      expect(result.newLevel).toBe(2);
      expect(result.levelsGained).toBe(1);
      expect(result.remainingXP).toBe(44); // 100 - 56 = 44
    });

    it('no level up when insufficient XP', () => {
      const result = svc.addXP(1, 0, 30);
      expect(result.newLevel).toBe(1);
      expect(result.levelsGained).toBe(0);
      expect(result.remainingXP).toBe(30);
    });

    it('xpMultiplier: amount=10, multiplier=1.25 → effective=12', () => {
      // floor(10 * 1.25) = 12, which is < 56 so no level up
      const result = svc.addXP(1, 0, 10, 1.25);
      expect(result.levelsGained).toBe(0);
      expect(result.remainingXP).toBe(12);
    });

    it('milestone reached when leveling to milestone level', () => {
      // Need enough XP to reach level 5 from level 4
      const xpNeeded = svc.xpToNextLevel(4); // xp to go from 4 to 5
      const result = svc.addXP(4, 0, xpNeeded);
      expect(result.newLevel).toBe(5);
      expect(result.milestoneReached).toBe(true);
    });

    it('no milestone when leveling to non-milestone level', () => {
      const xpNeeded = svc.xpToNextLevel(1);
      const result = svc.addXP(1, 0, xpNeeded);
      expect(result.newLevel).toBe(2);
      expect(result.milestoneReached).toBe(false);
    });
  });
});
