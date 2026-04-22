import { describe, it, expect } from 'vitest';
import { ScalingService } from '../../services/ScalingService';
import type { EnemyBaseStats } from '../../interfaces/types';

describe('ScalingService', () => {
  describe('scaleHP', () => {
    it('scaleHP(50, wave=1) === 50 (no scaling on wave 1)', () => {
      expect(ScalingService.scaleHP(50, 1)).toBe(50);
    });
    it('scaleHP(50, wave=2) === 54 (50 * 1.08^1 = 54)', () => {
      expect(ScalingService.scaleHP(50, 2)).toBe(54);
    });
    it('scaleHP(50, wave=10) === floor(50 * 1.08^9) (~99)', () => {
      const expected = Math.floor(50 * Math.pow(1.08, 9));
      expect(ScalingService.scaleHP(50, 10)).toBe(expected);
    });
    it('scaleHP(50, wave=30) === floor(50 * 1.08^29) (~466)', () => {
      const expected = Math.floor(50 * Math.pow(1.08, 29));
      expect(ScalingService.scaleHP(50, 30)).toBe(expected);
    });
  });

  describe('scaleATK', () => {
    it('scaleATK(8, wave=1) === 8', () => {
      expect(ScalingService.scaleATK(8, 1)).toBe(8);
    });
    it('scaleATK(8, wave=10) === floor(8 * 1.04^9)', () => {
      const expected = Math.floor(8 * Math.pow(1.04, 9));
      expect(ScalingService.scaleATK(8, 10)).toBe(expected);
    });
  });

  describe('scaleSpeed', () => {
    it('scaleSpeed(80, wave=1) === 80', () => {
      expect(ScalingService.scaleSpeed(80, 1)).toBe(80);
    });
    it('scaleSpeed(80, wave=30) is capped at 130%', () => {
      const uncapped = Math.floor(80 * Math.pow(1.01, 29));
      const cap = Math.floor(80 * 1.3);
      const expected = Math.min(uncapped, cap);
      expect(ScalingService.scaleSpeed(80, 30)).toBe(expected);
    });
    it('scaleSpeed(80, wave=100) === floor(80 * 1.3) (cap enforced)', () => {
      expect(ScalingService.scaleSpeed(80, 100)).toBe(Math.floor(80 * 1.3));
    });
  });

  describe('scaleXP', () => {
    it('scaleXP(10, wave=1) === 10', () => {
      expect(ScalingService.scaleXP(10, 1)).toBe(10);
    });
    it('scaleXP(10, wave=10) === floor(10 * (1 + 0.03 * 9)) === 12', () => {
      expect(ScalingService.scaleXP(10, 10)).toBe(Math.floor(10 * (1 + 0.03 * 9)));
    });
    it('scaleXP(10, wave=30) === floor(10 * (1 + 0.03 * 29)) === 18', () => {
      expect(ScalingService.scaleXP(10, 30)).toBe(Math.floor(10 * (1 + 0.03 * 29)));
    });
  });

  describe('applyElite', () => {
    it('applyElite applies correct multipliers', () => {
      const base: EnemyBaseStats = { hp: 100, atk: 10, speed: 80, xp: 10, score: 10, atkRange: 80 };
      const result = ScalingService.applyElite(base);
      expect(result.hp).toBe(200);
      expect(result.atk).toBe(15);
      expect(result.speed).toBe(88);
      expect(result.xp).toBe(20);
      expect(result.score).toBe(25);
    });

    it('§4.4 applyElite multiplies xp by ELITE.xpMult (×2.0)', () => {
      const base: EnemyBaseStats = { hp: 100, speed: 100, atk: 10, atkRange: 80, xp: 10, score: 10 };
      const elite = ScalingService.applyElite(base);
      expect(elite.xp).toBe(Math.floor(base.xp * 2.0));
    });
  });

  describe('getEliteChance', () => {
    it('getEliteChance(wave=1) === 0 (before wave 4)', () => {
      expect(ScalingService.getEliteChance(1)).toBe(0);
    });
    it('getEliteChance(wave=4) === 0.05', () => {
      expect(ScalingService.getEliteChance(4)).toBe(0.05);
    });
    it('getEliteChance(wave=10) === min(0.05 + 6*0.015, 0.35) = 0.14', () => {
      expect(ScalingService.getEliteChance(10)).toBeCloseTo(0.14, 10);
    });
    it('getEliteChance(wave=30) === 0.35 (capped)', () => {
      expect(ScalingService.getEliteChance(30)).toBe(0.35);
    });
  });
});
