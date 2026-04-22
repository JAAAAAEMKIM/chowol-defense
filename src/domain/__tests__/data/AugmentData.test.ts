import { describe, it, expect } from 'vitest';
import {
  SILVER_AUGMENTS,
  GOLD_AUGMENTS,
  PLATINUM_AUGMENTS,
  ALL_AUGMENTS,
  getAugmentsByTier,
  getRandomAugments,
} from '../../data/AugmentData';
import type { Augment, AugmentEffect } from '../../interfaces/types';
import { AUGMENT_PROBABILITIES } from '../../../config/Constants';

// Helper: discriminated union narrowing via type predicate
type EffectOfType<T extends AugmentEffect['type']> = Extract<AugmentEffect, { type: T }>;
type AugmentWithEffect<T extends AugmentEffect['type']> = Augment & { effect: EffectOfType<T> };

function filterByEffectType<T extends AugmentEffect['type']>(
  list: readonly Augment[],
  type: T,
): AugmentWithEffect<T>[] {
  return list.filter((a): a is AugmentWithEffect<T> => a.effect.type === type);
}

function findWithEffectType<T extends AugmentEffect['type']>(
  list: readonly Augment[],
  predicate: (a: Augment) => boolean,
  type: T,
): AugmentWithEffect<T> | undefined {
  const found = list.find(predicate);
  if (found && found.effect.type === type) {
    return found as AugmentWithEffect<T>;
  }
  return undefined;
}

describe('AugmentData', () => {
  describe('Data Integrity', () => {
    it('should have exactly 12 silver augments', () => {
      expect(SILVER_AUGMENTS).toHaveLength(12);
    });

    it('should have exactly 15 gold augments', () => {
      expect(GOLD_AUGMENTS).toHaveLength(15);
    });

    it('should have exactly 12 platinum augments', () => {
      expect(PLATINUM_AUGMENTS).toHaveLength(12);
    });

    it('should have exactly 39 total augments', () => {
      expect(ALL_AUGMENTS).toHaveLength(39);
    });

    it('should have ALL_AUGMENTS containing all tier augments', () => {
      const expectedLength = SILVER_AUGMENTS.length + GOLD_AUGMENTS.length + PLATINUM_AUGMENTS.length;
      expect(ALL_AUGMENTS).toHaveLength(expectedLength);
    });
  });

  describe('Unique IDs', () => {
    it('should have all augments with unique IDs', () => {
      const ids = ALL_AUGMENTS.map((a) => a.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(ids.length);
    });

    it('should have no duplicate IDs in silver tier', () => {
      const ids = SILVER_AUGMENTS.map((a) => a.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(SILVER_AUGMENTS.length);
    });

    it('should have no duplicate IDs in gold tier', () => {
      const ids = GOLD_AUGMENTS.map((a) => a.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(GOLD_AUGMENTS.length);
    });

    it('should have no duplicate IDs in platinum tier', () => {
      const ids = PLATINUM_AUGMENTS.map((a) => a.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(PLATINUM_AUGMENTS.length);
    });
  });

  describe('Required Fields', () => {
    it('should have all augments with id field', () => {
      ALL_AUGMENTS.forEach((augment) => {
        expect(augment.id).toBeDefined();
        expect(typeof augment.id).toBe('string');
        expect(augment.id.length).toBeGreaterThan(0);
      });
    });

    it('should have all augments with name field', () => {
      ALL_AUGMENTS.forEach((augment) => {
        expect(augment.name).toBeDefined();
        expect(typeof augment.name).toBe('string');
        expect(augment.name.length).toBeGreaterThan(0);
      });
    });

    it('should have all augments with description field', () => {
      ALL_AUGMENTS.forEach((augment) => {
        expect(augment.description).toBeDefined();
        expect(typeof augment.description).toBe('string');
        expect(augment.description.length).toBeGreaterThan(0);
      });
    });

    it('should have all augments with tier field', () => {
      ALL_AUGMENTS.forEach((augment) => {
        expect(augment.tier).toBeDefined();
        expect(['silver', 'gold', 'platinum']).toContain(augment.tier);
      });
    });

    it('should have all augments with effect field', () => {
      ALL_AUGMENTS.forEach((augment) => {
        expect(augment.effect).toBeDefined();
        expect(augment.effect.type).toBeDefined();
      });
    });
  });

  describe('Tier Assignment', () => {
    it('should have all silver augments with tier "silver"', () => {
      SILVER_AUGMENTS.forEach((augment) => {
        expect(augment.tier).toBe('silver');
      });
    });

    it('should have all gold augments with tier "gold"', () => {
      GOLD_AUGMENTS.forEach((augment) => {
        expect(augment.tier).toBe('gold');
      });
    });

    it('should have all platinum augments with tier "platinum"', () => {
      PLATINUM_AUGMENTS.forEach((augment) => {
        expect(augment.tier).toBe('platinum');
      });
    });
  });

  describe('Effect Types', () => {
    const validEffectTypes = [
      'stat_boost',
      'gate_boost',
      'xp_boost',
      'cooldown_reduction',
      'lifesteal',
      'conditional',
      'on_kill',
      'aura',
      'projectile_multi',
      'projectile_pierce',
      'projectile_explosive',
      'projectile_split',
      'projectile_homing',
      'magic_chain',
      'magic_burn',
      'magic_periodic',
      'secondary_orbital',
      'secondary_drone',
      'secondary_mirror',
      'secondary_melee',
      'gate_reflect',
      'gate_aura',
      'gate_turret',
      'gate_regen',
    ];

    it('should have all augments with valid effect types', () => {
      ALL_AUGMENTS.forEach((augment) => {
        expect(validEffectTypes).toContain(augment.effect.type);
      });
    });

    it('should have stat_boost effects with required fields', () => {
      filterByEffectType(ALL_AUGMENTS, 'stat_boost').forEach((augment) => {
        const effect = augment.effect;
        expect(effect.stat).toBeDefined();
        expect(effect.value).toBeDefined();
        expect(typeof effect.value).toBe('number');
        expect(typeof effect.isPercent).toBe('boolean');
      });
    });

    it('should have projectile_multi effects with count and damageRatio', () => {
      filterByEffectType(ALL_AUGMENTS, 'projectile_multi').forEach((augment) => {
        const effect = augment.effect;
        expect(effect.count).toBeDefined();
        expect(effect.count).toBeGreaterThan(0);
        expect(effect.damageRatio).toBeDefined();
        expect(effect.damageRatio).toBeGreaterThan(0);
        expect(effect.damageRatio).toBeLessThanOrEqual(1);
      });
    });

    it('should have projectile_pierce effects with pierceCount and damageDecay', () => {
      filterByEffectType(ALL_AUGMENTS, 'projectile_pierce').forEach((augment) => {
        const effect = augment.effect;
        expect(effect.pierceCount).toBeDefined();
        expect(effect.pierceCount).toBeGreaterThan(0);
        expect(effect.damageDecay).toBeDefined();
        expect(effect.damageDecay).toBeGreaterThanOrEqual(0);
      });
    });

    it('should have magic_burn effects with duration and dps', () => {
      filterByEffectType(ALL_AUGMENTS, 'magic_burn').forEach((augment) => {
        const effect = augment.effect;
        expect(effect.duration).toBeDefined();
        expect(effect.duration).toBeGreaterThan(0);
        expect(effect.dps).toBeDefined();
        expect(effect.dps).toBeGreaterThan(0);
      });
    });

    it('should have gate_boost effects with positive value', () => {
      filterByEffectType(ALL_AUGMENTS, 'gate_boost').forEach((augment) => {
        const effect = augment.effect;
        expect(effect.value).toBeDefined();
        expect(effect.value).toBeGreaterThan(0);
      });
    });
  });

  describe('Specific Augments', () => {
    it('should have swift_strike augment in silver tier', () => {
      const augment = SILVER_AUGMENTS.find((a) => a.id === 'swift_strike');
      expect(augment).toBeDefined();
      expect(augment?.name).toBe('신속의 일격');
      expect(augment?.tier).toBe('silver');
      expect(augment?.effect.type).toBe('stat_boost');
    });

    it('should have double_shot augment with correct values', () => {
      const augment = findWithEffectType(SILVER_AUGMENTS, (a) => a.id === 'double_shot', 'projectile_multi');
      expect(augment).toBeDefined();
      expect(augment!.effect.count).toBe(2);
      expect(augment!.effect.damageRatio).toBe(0.7);
    });

    it('should have triple_shot augment in gold tier', () => {
      const augment = findWithEffectType(GOLD_AUGMENTS, (a) => a.id === 'triple_shot', 'projectile_multi');
      expect(augment).toBeDefined();
      expect(augment!.tier).toBe('gold');
      expect(augment!.effect.count).toBe(3);
      expect(augment!.effect.damageRatio).toBe(0.6);
    });

    it('should have railgun augment in platinum tier', () => {
      const augment = findWithEffectType(PLATINUM_AUGMENTS, (a) => a.id === 'railgun', 'projectile_pierce');
      expect(augment).toBeDefined();
      expect(augment!.tier).toBe('platinum');
      expect(augment!.effect.pierceCount).toBe(999);
      expect(augment!.effect.damageDecay).toBe(0);
    });

    it('should have transcendence augment with combined effects', () => {
      const augment = findWithEffectType(PLATINUM_AUGMENTS, (a) => a.id === 'transcendence', 'stat_boost');
      expect(augment).toBeDefined();
      expect(augment!.effect.value).toBe(0.50);
      expect(augment!.effect.cooldownReduction).toBe(0.30);
    });
  });

  describe('getAugmentsByTier', () => {
    it('should return silver augments for silver tier', () => {
      const augments = getAugmentsByTier('silver');
      expect(augments).toEqual(SILVER_AUGMENTS);
    });

    it('should return gold augments for gold tier', () => {
      const augments = getAugmentsByTier('gold');
      expect(augments).toEqual(GOLD_AUGMENTS);
    });

    it('should return platinum augments for platinum tier', () => {
      const augments = getAugmentsByTier('platinum');
      expect(augments).toEqual(PLATINUM_AUGMENTS);
    });

    it('should return arrays with correct lengths', () => {
      expect(getAugmentsByTier('silver')).toHaveLength(12);
      expect(getAugmentsByTier('gold')).toHaveLength(15);
      expect(getAugmentsByTier('platinum')).toHaveLength(12);
    });
  });

  describe('getRandomAugments', () => {
    it('should return requested number of augments', () => {
      const augments = getRandomAugments('silver', 3);
      expect(augments).toHaveLength(3);
    });

    it('should return augments from correct tier', () => {
      const augments = getRandomAugments('gold', 5);
      augments.forEach((augment) => {
        expect(augment.tier).toBe('gold');
      });
    });

    it('should return unique augments', () => {
      const augments = getRandomAugments('silver', 5);
      const ids = augments.map((a) => a.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(ids.length);
    });

    it('should exclude specified IDs', () => {
      const excludeIds = ['swift_strike', 'keen_eye'];
      const augments = getRandomAugments('silver', 5, excludeIds);

      augments.forEach((augment) => {
        expect(excludeIds).not.toContain(augment.id);
      });
    });

    it('should not exceed available pool size', () => {
      const augments = getRandomAugments('silver', 20);
      expect(augments.length).toBeLessThanOrEqual(SILVER_AUGMENTS.length);
    });

    it('should handle empty exclude list', () => {
      const augments = getRandomAugments('gold', 3, []);
      expect(augments).toHaveLength(3);
    });

    it('should handle large exclude list', () => {
      const excludeIds = SILVER_AUGMENTS.slice(0, 10).map((a) => a.id);
      const augments = getRandomAugments('silver', 5, excludeIds);
      expect(augments.length).toBeLessThanOrEqual(2);
    });

    it('should return empty array when all augments are excluded', () => {
      const excludeIds = SILVER_AUGMENTS.map((a) => a.id);
      const augments = getRandomAugments('silver', 5, excludeIds);
      expect(augments).toHaveLength(0);
    });
  });

  describe('AUGMENT_PROBABILITIES Integration', () => {
    it('should have probabilities for milestone levels', () => {
      expect(AUGMENT_PROBABILITIES[5]).toBeDefined();
      expect(AUGMENT_PROBABILITIES[10]).toBeDefined();
      expect(AUGMENT_PROBABILITIES[15]).toBeDefined();
      expect(AUGMENT_PROBABILITIES[20]).toBeDefined();
      expect(AUGMENT_PROBABILITIES[25]).toBeDefined();
    });

    it('should have probabilities sum to 1.0 for level 5', () => {
      const probs = AUGMENT_PROBABILITIES[5];
      const sum = probs.silver + probs.gold + probs.platinum;
      expect(sum).toBeCloseTo(1.0, 5);
    });

    it('should have probabilities sum to 1.0 for level 10', () => {
      const probs = AUGMENT_PROBABILITIES[10];
      const sum = probs.silver + probs.gold + probs.platinum;
      expect(sum).toBeCloseTo(1.0, 5);
    });

    it('should have probabilities sum to 1.0 for level 15', () => {
      const probs = AUGMENT_PROBABILITIES[15];
      const sum = probs.silver + probs.gold + probs.platinum;
      expect(sum).toBeCloseTo(1.0, 5);
    });

    it('should have probabilities sum to 1.0 for level 20', () => {
      const probs = AUGMENT_PROBABILITIES[20];
      const sum = probs.silver + probs.gold + probs.platinum;
      expect(sum).toBeCloseTo(1.0, 5);
    });

    it('should have probabilities sum to 1.0 for level 25', () => {
      const probs = AUGMENT_PROBABILITIES[25];
      const sum = probs.silver + probs.gold + probs.platinum;
      expect(sum).toBeCloseTo(1.0, 5);
    });

    it('should have all probabilities between 0 and 1', () => {
      Object.values(AUGMENT_PROBABILITIES).forEach((levelProbs) => {
        expect(levelProbs.silver).toBeGreaterThanOrEqual(0);
        expect(levelProbs.silver).toBeLessThanOrEqual(1);
        expect(levelProbs.gold).toBeGreaterThanOrEqual(0);
        expect(levelProbs.gold).toBeLessThanOrEqual(1);
        expect(levelProbs.platinum).toBeGreaterThanOrEqual(0);
        expect(levelProbs.platinum).toBeLessThanOrEqual(1);
      });
    });

    it('should have increasing platinum probability with higher levels', () => {
      expect(AUGMENT_PROBABILITIES[25].platinum).toBeGreaterThanOrEqual(AUGMENT_PROBABILITIES[20].platinum);
      expect(AUGMENT_PROBABILITIES[20].platinum).toBeGreaterThanOrEqual(AUGMENT_PROBABILITIES[15].platinum);
      expect(AUGMENT_PROBABILITIES[15].platinum).toBeGreaterThanOrEqual(AUGMENT_PROBABILITIES[10].platinum);
    });
  });

  describe('Balance Verification', () => {
    it('should have silver augments with moderate power level', () => {
      filterByEffectType(SILVER_AUGMENTS, 'stat_boost').forEach((augment) => {
        if (augment.effect.isPercent) {
          expect(augment.effect.value).toBeLessThanOrEqual(0.3);
        }
      });
    });

    it('should have gold augments more powerful than silver', () => {
      const silverMultiShot = findWithEffectType(SILVER_AUGMENTS, (a) => a.id === 'double_shot', 'projectile_multi');
      const goldMultiShot = findWithEffectType(GOLD_AUGMENTS, (a) => a.id === 'triple_shot', 'projectile_multi');
      expect(silverMultiShot).toBeDefined();
      expect(goldMultiShot).toBeDefined();
      expect(goldMultiShot!.effect.count).toBeGreaterThan(silverMultiShot!.effect.count);
    });

    it('should have platinum augments as most powerful', () => {
      const platinumMultiShot = findWithEffectType(PLATINUM_AUGMENTS, (a) => a.id === 'bullet_hell', 'projectile_multi');
      expect(platinumMultiShot).toBeDefined();
      expect(platinumMultiShot!.effect.count).toBeGreaterThanOrEqual(5);
    });
  });
});
