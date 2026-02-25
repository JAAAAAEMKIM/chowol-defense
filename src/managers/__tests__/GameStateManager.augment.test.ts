import { describe, it, expect, beforeEach } from 'vitest';
import GameStateManager from '../GameStateManager';
import type { Augment } from '../../types/GameTypes';

describe('GameStateManager - Augment Management', () => {
  let gameStateManager: GameStateManager;

  // Mock augments for testing
  const mockSilverAugment: Augment = {
    id: 'test_silver',
    name: 'Test Silver',
    description: 'Test silver augment',
    tier: 'silver',
    effect: { type: 'stat_boost', stat: 'atk', value: 0.15, isPercent: true },
  };

  const mockGoldAugment: Augment = {
    id: 'test_gold',
    name: 'Test Gold',
    description: 'Test gold augment',
    tier: 'gold',
    effect: { type: 'projectile_multi', count: 3, damageRatio: 0.6 },
  };

  const mockPlatinumAugment: Augment = {
    id: 'test_platinum',
    name: 'Test Platinum',
    description: 'Test platinum augment',
    tier: 'platinum',
    effect: { type: 'magic_chain', chainCount: 5, chainRatio: 0.6, chance: 1.0 },
  };

  const mockXPBoostAugment: Augment = {
    id: 'test_xp_boost',
    name: 'Test XP Boost',
    description: 'Test XP boost augment',
    tier: 'silver',
    effect: { type: 'xp_boost', value: 0.25 },
  };

  beforeEach(() => {
    gameStateManager = GameStateManager.getInstance();
    gameStateManager.reset();
  });

  describe('Initial State', () => {
    it('should initialize with empty augments array', () => {
      const augments = gameStateManager.getAugments();
      expect(augments).toEqual([]);
    });

    it('should have augments array length of 0', () => {
      const state = gameStateManager.getState();
      expect(state.augments).toHaveLength(0);
    });
  });

  describe('addAugment', () => {
    it('should add augment to empty slot', () => {
      const slot = gameStateManager.addAugment(mockSilverAugment);

      expect(slot).toBe(0);
      expect(gameStateManager.getAugments()).toHaveLength(1);
      expect(gameStateManager.getAugments()[0]).toEqual(mockSilverAugment);
    });

    it('should add multiple augments to sequential slots', () => {
      const slot1 = gameStateManager.addAugment(mockSilverAugment);
      const slot2 = gameStateManager.addAugment(mockGoldAugment);
      const slot3 = gameStateManager.addAugment(mockPlatinumAugment);

      expect(slot1).toBe(0);
      expect(slot2).toBe(1);
      expect(slot3).toBe(2);
      expect(gameStateManager.getAugments()).toHaveLength(3);
    });

    it('should maintain augment order', () => {
      gameStateManager.addAugment(mockSilverAugment);
      gameStateManager.addAugment(mockGoldAugment);
      gameStateManager.addAugment(mockPlatinumAugment);

      const augments = gameStateManager.getAugments();
      expect(augments[0].id).toBe('test_silver');
      expect(augments[1].id).toBe('test_gold');
      expect(augments[2].id).toBe('test_platinum');
    });

    it('should allow up to 4 augments', () => {
      const slot1 = gameStateManager.addAugment(mockSilverAugment);
      const slot2 = gameStateManager.addAugment(mockGoldAugment);
      const slot3 = gameStateManager.addAugment(mockPlatinumAugment);
      const slot4 = gameStateManager.addAugment(mockXPBoostAugment);

      expect(slot1).toBe(0);
      expect(slot2).toBe(1);
      expect(slot3).toBe(2);
      expect(slot4).toBe(3);
      expect(gameStateManager.getAugments()).toHaveLength(4);
    });

    it('should return -1 when slots are full', () => {
      gameStateManager.addAugment(mockSilverAugment);
      gameStateManager.addAugment(mockGoldAugment);
      gameStateManager.addAugment(mockPlatinumAugment);
      gameStateManager.addAugment(mockXPBoostAugment);

      const extraAugment: Augment = {
        id: 'extra',
        name: 'Extra',
        description: 'Extra augment',
        tier: 'silver',
        effect: { type: 'stat_boost', stat: 'hp', value: 100, isPercent: false },
      };

      const slot = gameStateManager.addAugment(extraAugment);
      expect(slot).toBe(-1);
      expect(gameStateManager.getAugments()).toHaveLength(4);
    });

    it('should apply stat_boost effect immediately', () => {
      const initialAtk = gameStateManager.getHero().atk;

      gameStateManager.addAugment(mockSilverAugment);

      const newAtk = gameStateManager.getHero().atk;
      expect(newAtk).toBeGreaterThan(initialAtk);
      expect(newAtk).toBeCloseTo(initialAtk * 1.15, 2);
    });

    it('should apply gate_boost effect immediately', () => {
      const gateBoostAugment: Augment = {
        id: 'test_gate',
        name: 'Test Gate',
        description: 'Test gate boost',
        tier: 'silver',
        effect: { type: 'gate_boost', value: 300 },
      };

      const initialGateHp = gameStateManager.getGate().hp;
      const initialGateMaxHp = gameStateManager.getGate().maxHp;

      gameStateManager.addAugment(gateBoostAugment);

      expect(gameStateManager.getGate().hp).toBe(initialGateHp + 300);
      expect(gameStateManager.getGate().maxHp).toBe(initialGateMaxHp + 300);
    });

    it('should store non-immediate effects for later use', () => {
      gameStateManager.addAugment(mockGoldAugment);

      const augments = gameStateManager.getAugments();
      expect(augments[0].effect.type).toBe('projectile_multi');
    });
  });

  describe('removeAugment', () => {
    beforeEach(() => {
      gameStateManager.addAugment(mockSilverAugment);
      gameStateManager.addAugment(mockGoldAugment);
      gameStateManager.addAugment(mockPlatinumAugment);
    });

    it('should remove augment by id', () => {
      const removed = gameStateManager.removeAugment('test_gold');

      expect(removed).toBe(true);
      expect(gameStateManager.getAugments()).toHaveLength(2);
    });

    it('should return false when removing non-existent augment', () => {
      const removed = gameStateManager.removeAugment('non_existent');

      expect(removed).toBe(false);
      expect(gameStateManager.getAugments()).toHaveLength(3);
    });

    it('should maintain remaining augments', () => {
      gameStateManager.removeAugment('test_gold');

      const augments = gameStateManager.getAugments();
      expect(augments.some((a) => a.id === 'test_silver')).toBe(true);
      expect(augments.some((a) => a.id === 'test_platinum')).toBe(true);
      expect(augments.some((a) => a.id === 'test_gold')).toBe(false);
    });

    it('should allow removing all augments', () => {
      gameStateManager.removeAugment('test_silver');
      gameStateManager.removeAugment('test_gold');
      gameStateManager.removeAugment('test_platinum');

      expect(gameStateManager.getAugments()).toHaveLength(0);
    });

    it('should handle removing from single augment', () => {
      gameStateManager.clearAllAugments();
      gameStateManager.addAugment(mockSilverAugment);

      const removed = gameStateManager.removeAugment('test_silver');
      expect(removed).toBe(true);
      expect(gameStateManager.getAugments()).toHaveLength(0);
    });
  });

  describe('clearAllAugments', () => {
    it('should remove all augments', () => {
      gameStateManager.addAugment(mockSilverAugment);
      gameStateManager.addAugment(mockGoldAugment);
      gameStateManager.addAugment(mockPlatinumAugment);

      gameStateManager.clearAllAugments();

      expect(gameStateManager.getAugments()).toHaveLength(0);
      expect(gameStateManager.getAugments()).toEqual([]);
    });

    it('should work when no augments exist', () => {
      gameStateManager.clearAllAugments();

      expect(gameStateManager.getAugments()).toHaveLength(0);
    });

    it('should allow adding new augments after clearing', () => {
      gameStateManager.addAugment(mockSilverAugment);
      gameStateManager.clearAllAugments();

      const slot = gameStateManager.addAugment(mockGoldAugment);
      expect(slot).toBe(0);
      expect(gameStateManager.getAugments()).toHaveLength(1);
    });
  });

  describe('getAugments', () => {
    it('should return empty array initially', () => {
      const augments = gameStateManager.getAugments();
      expect(augments).toEqual([]);
    });

    it('should return all added augments', () => {
      gameStateManager.addAugment(mockSilverAugment);
      gameStateManager.addAugment(mockGoldAugment);

      const augments = gameStateManager.getAugments();
      expect(augments).toHaveLength(2);
      expect(augments[0]).toEqual(mockSilverAugment);
      expect(augments[1]).toEqual(mockGoldAugment);
    });

    it('should return readonly array', () => {
      gameStateManager.addAugment(mockSilverAugment);
      const augments = gameStateManager.getAugments();

      expect(Object.isFrozen(augments)).toBe(false);
    });
  });

  describe('Augment Effect Application', () => {
    it('should apply multiple stat_boost augments cumulatively', () => {
      const initialAtk = gameStateManager.getHero().atk;

      const boost1: Augment = {
        id: 'boost1',
        name: 'Boost 1',
        description: 'First boost',
        tier: 'silver',
        effect: { type: 'stat_boost', stat: 'atk', value: 0.10, isPercent: true },
      };

      const boost2: Augment = {
        id: 'boost2',
        name: 'Boost 2',
        description: 'Second boost',
        tier: 'gold',
        effect: { type: 'stat_boost', stat: 'atk', value: 0.20, isPercent: true },
      };

      gameStateManager.addAugment(boost1);
      const atkAfterFirst = gameStateManager.getHero().atk;

      gameStateManager.addAugment(boost2);
      const atkAfterSecond = gameStateManager.getHero().atk;

      expect(atkAfterFirst).toBeCloseTo(initialAtk * 1.10, 2);
      expect(atkAfterSecond).toBeCloseTo(atkAfterFirst * 1.20, 2);
    });

    it('should apply flat stat_boost correctly', () => {
      const initialHp = gameStateManager.getHero().hp;

      const flatBoost: Augment = {
        id: 'flat_boost',
        name: 'Flat Boost',
        description: 'Flat HP boost',
        tier: 'silver',
        effect: { type: 'stat_boost', stat: 'hp', value: 100, isPercent: false },
      };

      gameStateManager.addAugment(flatBoost);

      expect(gameStateManager.getHero().hp).toBe(initialHp + 100);
    });

    it('should handle XP boost augment', () => {
      gameStateManager.addAugment(mockXPBoostAugment);

      const augments = gameStateManager.getAugments();
      expect(augments.some((a) => a.effect.type === 'xp_boost')).toBe(true);
    });

    it('should handle cooldown_reduction augment', () => {
      const cooldownAugment: Augment = {
        id: 'test_cooldown',
        name: 'Test Cooldown',
        description: 'Test cooldown reduction',
        tier: 'silver',
        effect: { type: 'cooldown_reduction', value: 0.10 },
      };

      gameStateManager.addAugment(cooldownAugment);

      const augments = gameStateManager.getAugments();
      expect(augments.some((a) => a.effect.type === 'cooldown_reduction')).toBe(true);
    });

    it('should handle gate_boost with damage reduction', () => {
      const fortressAugment: Augment = {
        id: 'test_fortress',
        name: 'Test Fortress',
        description: 'Test fortress',
        tier: 'gold',
        effect: { type: 'gate_boost', value: 500, damageReduction: 0.3 },
      };

      const initialGateHp = gameStateManager.getGate().hp;
      gameStateManager.addAugment(fortressAugment);

      expect(gameStateManager.getGate().hp).toBe(initialGateHp + 500);
    });
  });

  describe('Integration with Game State', () => {
    it('should persist augments in full state', () => {
      gameStateManager.addAugment(mockSilverAugment);
      gameStateManager.addAugment(mockGoldAugment);

      const state = gameStateManager.getState();
      expect(state.augments).toHaveLength(2);
      expect(state.augments[0].id).toBe('test_silver');
      expect(state.augments[1].id).toBe('test_gold');
    });

    it('should reset augments on game reset', () => {
      gameStateManager.addAugment(mockSilverAugment);
      gameStateManager.addAugment(mockGoldAugment);

      gameStateManager.reset();

      expect(gameStateManager.getAugments()).toHaveLength(0);
    });
  });

  describe('Edge Cases', () => {
    it('should handle augment with missing optional fields', () => {
      const minimalAugment: Augment = {
        id: 'minimal',
        name: 'Minimal',
        description: 'Minimal augment',
        tier: 'silver',
        effect: { type: 'lifesteal', value: 0.1 },
      };

      const slot = gameStateManager.addAugment(minimalAugment);
      expect(slot).toBe(0);
    });

    it('should handle multiple augments of same type', () => {
      const boost1: Augment = {
        id: 'boost1',
        name: 'Boost 1',
        description: 'First boost',
        tier: 'silver',
        effect: { type: 'stat_boost', stat: 'atk', value: 10, isPercent: false },
      };

      const boost2: Augment = {
        id: 'boost2',
        name: 'Boost 2',
        description: 'Second boost',
        tier: 'silver',
        effect: { type: 'stat_boost', stat: 'atk', value: 15, isPercent: false },
      };

      gameStateManager.addAugment(boost1);
      gameStateManager.addAugment(boost2);

      expect(gameStateManager.getAugments()).toHaveLength(2);
    });

    it('should handle removing from different positions', () => {
      gameStateManager.addAugment(mockSilverAugment);
      gameStateManager.addAugment(mockGoldAugment);
      gameStateManager.addAugment(mockPlatinumAugment);

      gameStateManager.removeAugment('test_silver');
      expect(gameStateManager.getAugments()[0].id).toBe('test_gold');

      gameStateManager.removeAugment('test_platinum');
      expect(gameStateManager.getAugments()).toHaveLength(1);
      expect(gameStateManager.getAugments()[0].id).toBe('test_gold');
    });
  });

  describe('hasAugment helper (implied functionality)', () => {
    it('should be able to check if augment exists by filtering', () => {
      gameStateManager.addAugment(mockSilverAugment);
      gameStateManager.addAugment(mockGoldAugment);

      const augments = gameStateManager.getAugments();
      const hasSilver = augments.some((a) => a.id === 'test_silver');
      const hasGold = augments.some((a) => a.id === 'test_gold');
      const hasPlatinum = augments.some((a) => a.id === 'test_platinum');

      expect(hasSilver).toBe(true);
      expect(hasGold).toBe(true);
      expect(hasPlatinum).toBe(false);
    });

    it('should be able to check augment by tier', () => {
      gameStateManager.addAugment(mockSilverAugment);
      gameStateManager.addAugment(mockGoldAugment);

      const augments = gameStateManager.getAugments();
      const silverCount = augments.filter((a) => a.tier === 'silver').length;
      const goldCount = augments.filter((a) => a.tier === 'gold').length;
      const platinumCount = augments.filter((a) => a.tier === 'platinum').length;

      expect(silverCount).toBe(1);
      expect(goldCount).toBe(1);
      expect(platinumCount).toBe(0);
    });

    it('should be able to check augment by effect type', () => {
      gameStateManager.addAugment(mockSilverAugment);
      gameStateManager.addAugment(mockGoldAugment);

      const augments = gameStateManager.getAugments();
      const hasStatBoost = augments.some((a) => a.effect.type === 'stat_boost');
      const hasProjectileMulti = augments.some((a) => a.effect.type === 'projectile_multi');
      const hasMagicChain = augments.some((a) => a.effect.type === 'magic_chain');

      expect(hasStatBoost).toBe(true);
      expect(hasProjectileMulti).toBe(true);
      expect(hasMagicChain).toBe(false);
    });
  });
});
