import { describe, it, expect } from 'vitest';
import { ScoreService } from '../../services/ScoreService';
import { SCORE } from '../../constants/BalanceConstants';

describe('ScoreService', () => {
  const svc = new ScoreService();

  describe('calculateKillScore', () => {
    it('basic enemy: score=10', () => {
      expect(svc.calculateKillScore(10, false)).toBe(10);
    });

    it('elite basic: score=25 (10 * 2.5)', () => {
      expect(svc.calculateKillScore(10, true)).toBe(25);
    });
  });

  describe('calculateTimeScore', () => {
    it('300s (5min) → 300 (seconds * 1)', () => {
      expect(svc.calculateTimeScore(300_000)).toBe(300);
    });

    it('660s (11min) → 600 + (60 * 5) = 900', () => {
      expect(svc.calculateTimeScore(660_000)).toBe(900);
    });

    it('600s (exactly 10min) → 600', () => {
      expect(svc.calculateTimeScore(600_000)).toBe(600);
    });
  });

  describe('calculateAugmentMultiplier', () => {
    it('2 silver + 1 gold = 1 + 0.10 + 0.10 = 1.20', () => {
      const tiers = ['silver', 'silver', 'gold'] as const;
      expect(svc.calculateAugmentMultiplier([...tiers])).toBeCloseTo(1.20);
    });

    it('1 silver + 2 gold + 2 platinum = 1.65', () => {
      const tiers = ['silver', 'gold', 'gold', 'platinum', 'platinum'] as const;
      expect(svc.calculateAugmentMultiplier([...tiers])).toBeCloseTo(1.65);
    });

    it('no augments = 1.0', () => {
      expect(svc.calculateAugmentMultiplier([])).toBe(1.0);
    });
  });

  describe('calculateBreakthroughBonus', () => {
    it('timeSurvivedMs=600001 → 10000', () => {
      expect(svc.calculateBreakthroughBonus(600_001)).toBe(10_000);
    });

    it('timeSurvivedMs=599999 → 0', () => {
      expect(svc.calculateBreakthroughBonus(599_999)).toBe(0);
    });
  });

  describe('§9 점수 공식 GDD 정합성', () => {
    it('엘리트 킬 스코어 = 기본 × SCORE.eliteMultiplier (2.5)', () => {
      const base = svc.calculateKillScore(100, false);
      const elite = svc.calculateKillScore(100, true);
      expect(elite).toBe(base * SCORE.eliteMultiplier);
    });

    it('breakthrough 보너스는 599999ms에서 0, 600001ms에서 10000', () => {
      expect(svc.calculateBreakthroughBonus(599_999)).toBe(0);
      expect(svc.calculateBreakthroughBonus(600_001)).toBe(SCORE.breakthroughBonus);
    });

    it('timeWeightPhase2 (10분+)는 phase1의 5배 — 11분=900, 9분=540', () => {
      expect(svc.calculateTimeScore(540_000)).toBe(540);  // 9분: 540s × 1
      expect(svc.calculateTimeScore(660_000)).toBe(900);  // 11분: 600×1 + 60×5
    });
  });

  describe('calculateFinalScore', () => {
    it('killScore=4500, timeScore=570, augmentMult=1.75, no breakthrough → 8872', () => {
      // timeSurvivedMs for 570s time score: 570s < 600s (10min), so no breakthrough
      // timeScore=570 means 570s = 570_000ms
      // We need to pass a timeSurvivedMs that produces timeScore=570
      // 570s < 600s → timeScore = 570 * 1 = 570
      // floor((4500+570)*1.75) = floor(5070*1.75) = floor(8872.5) = 8872
      const augTiers = ['silver', 'gold', 'gold', 'platinum', 'platinum'] as const; // 1.65 is not 1.75
      // Build tiers for 1.75: need bonus = 0.75
      // e.g. 3 gold (0.30) + 3 platinum (0.60) = 0.90 → too much
      // 1 silver(0.05) + 2 gold(0.20) + 2 platinum(0.40) + 1 platinum(0.20) = need exact 0.75
      // silver=0.05, gold=0.10, platinum=0.20
      // Let's try: 1 silver + 2 gold + 2 platinum + 1 platinum = 0.05+0.20+0.60 = 0.85... no
      // Actually: augmentMult=1.75 = 1 + 0.75
      // 0.75 = 1*silver(0.05) + 3*gold(0.30) + 2*platinum(0.40) = 0.75 ✓
      // But we can't pass a multiplier directly; we need to pass tiers
      // The test says augmentMult=1.75, so let's use tiers: 1 silver + 3 gold + 2 platinum
      const tiers = ['silver', 'gold', 'gold', 'gold', 'platinum', 'platinum'] as const;
      // 570s = 570_000ms (no breakthrough)
      const score = svc.calculateFinalScore(4500, 570_000, [...tiers]);
      expect(score).toBe(8872);
    });

    it('with breakthrough (>600s) → add 10000 bonus', () => {
      // 660s → timeScore=900, killScore=4500, augMult=1.0
      // floor((4500+900)*1.0) + 10000 = 5400 + 10000 = 15400
      const score = svc.calculateFinalScore(4500, 660_000, []);
      expect(score).toBe(15_400);
    });
  });
});
