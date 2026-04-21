import { describe, it, expect } from 'vitest';
import { HeroModel } from '../../models/HeroModel';
import { HERO_CONFIGS } from '../../constants/BalanceConstants';

describe('HeroModel', () => {
  describe('constructor - knight', () => {
    it('stats match HERO_CONFIGS.knight', () => {
      const hero = new HeroModel('knight');
      const stats = hero.getStats();
      const expected = HERO_CONFIGS.knight.baseStats;
      expect(stats.hp).toBe(expected.hp);        // 600
      expect(stats.atk).toBe(expected.atk);      // 35
      expect(stats.atkSpeed).toBe(expected.atkSpeed); // 0.8
      expect(stats.critChance).toBe(expected.critChance); // 0.10
      expect(stats.critDamage).toBe(expected.critDamage); // 1.5
      expect(stats.def).toBe(expected.def);      // 8
      expect(stats.range).toBe(expected.range);  // 180
    });
  });

  describe('constructor - archer', () => {
    it('stats match HERO_CONFIGS.archer', () => {
      const hero = new HeroModel('archer');
      const stats = hero.getStats();
      const expected = HERO_CONFIGS.archer.baseStats;
      expect(stats.hp).toBe(expected.hp);        // 350
      expect(stats.atk).toBe(expected.atk);      // 28
      expect(stats.atkSpeed).toBe(expected.atkSpeed); // 1.2
      expect(stats.critChance).toBe(expected.critChance); // 0.15
      expect(stats.critDamage).toBe(expected.critDamage); // 2.0
      expect(stats.def).toBe(expected.def);      // 0
      expect(stats.range).toBe(expected.range);  // 350
    });
  });

  describe('lane', () => {
    it('getLane() returns default lane mid', () => {
      const hero = new HeroModel('knight');
      expect(hero.getLane()).toBe('mid');
    });

    it('setLane(top): lane changes to top', () => {
      const hero = new HeroModel('knight');
      hero.setLane('top');
      expect(hero.getLane()).toBe('top');
    });
  });

  describe('getAttackInterval', () => {
    it('knight: 1000 / 0.8 = 1250ms', () => {
      const hero = new HeroModel('knight');
      expect(hero.getAttackInterval()).toBe(1250);
    });

    it('archer: 1000 / 1.2 ≈ 833ms (floor)', () => {
      const hero = new HeroModel('archer');
      expect(hero.getAttackInterval()).toBe(Math.floor(1000 / 1.2));
    });
  });

  describe('applyStat', () => {
    it('applyStat(atk, 8, false): atk becomes 35+8=43', () => {
      const hero = new HeroModel('knight');
      hero.applyStat('atk', 8, false);
      expect(hero.getStats().atk).toBe(43);
    });

    it('applyStat(atk, 0.12, true): atk becomes 35*1.12=39.2', () => {
      const hero = new HeroModel('knight');
      hero.applyStat('atk', 0.12, true);
      expect(hero.getStats().atk).toBeCloseTo(39.2);
    });

    it('applyStat(atkSpeed, 0.15, false): atkSpeed becomes 0.8+0.15=0.95', () => {
      const hero = new HeroModel('knight');
      hero.applyStat('atkSpeed', 0.15, false);
      expect(hero.getStats().atkSpeed).toBeCloseTo(0.95);
    });
  });

  describe('cooldowns', () => {
    it('initial cooldowns are all 0', () => {
      const hero = new HeroModel('knight');
      expect(hero.getCooldown('Q')).toBe(0);
      expect(hero.getCooldown('W')).toBe(0);
      expect(hero.getCooldown('E')).toBe(0);
      expect(hero.getCooldown('R')).toBe(0);
    });

    it('startCooldown(Q, 8000): Q cooldown = 8000', () => {
      const hero = new HeroModel('knight');
      hero.startCooldown('Q', 8000);
      expect(hero.getCooldown('Q')).toBe(8000);
    });

    it('tickCooldowns(1000): Q cooldown = 7000', () => {
      const hero = new HeroModel('knight');
      hero.startCooldown('Q', 8000);
      hero.tickCooldowns(1000);
      expect(hero.getCooldown('Q')).toBe(7000);
    });

    it('tickCooldowns(8000): Q cooldown = 0 (not negative)', () => {
      const hero = new HeroModel('knight');
      hero.startCooldown('Q', 8000);
      hero.tickCooldowns(8000);
      expect(hero.getCooldown('Q')).toBe(0);
    });

    it('tickCooldowns excess: Q cooldown does not go negative', () => {
      const hero = new HeroModel('knight');
      hero.startCooldown('Q', 8000);
      hero.tickCooldowns(10000);
      expect(hero.getCooldown('Q')).toBe(0);
    });

    it('isSkillReady(Q) true when cooldown=0', () => {
      const hero = new HeroModel('knight');
      expect(hero.isSkillReady('Q')).toBe(true);
    });

    it('isSkillReady(Q) false when cooldown > 0', () => {
      const hero = new HeroModel('knight');
      hero.startCooldown('Q', 8000);
      expect(hero.isSkillReady('Q')).toBe(false);
    });
  });

  describe('buffs', () => {
    it('addBuff with atkSpeed +0.5 multiplier for 3000ms: getEffectiveAtkSpeed() = 0.8 * 1.5 = 1.2', () => {
      const hero = new HeroModel('knight');
      hero.addBuff({
        id: 'test_buff',
        remainingMs: 3000,
        effects: [{ stat: 'atkSpeed', value: 0.5, isMultiplier: true }],
      });
      expect(hero.getEffectiveAtkSpeed()).toBeCloseTo(1.2);
    });

    it('tickBuffs(3000): buff expires, getEffectiveAtkSpeed() back to 0.8', () => {
      const hero = new HeroModel('knight');
      hero.addBuff({
        id: 'test_buff',
        remainingMs: 3000,
        effects: [{ stat: 'atkSpeed', value: 0.5, isMultiplier: true }],
      });
      hero.tickBuffs(3000);
      expect(hero.getEffectiveAtkSpeed()).toBeCloseTo(0.8);
    });

    it('tickBuffs(1000): buff still active, remainingMs=2000', () => {
      const hero = new HeroModel('knight');
      hero.addBuff({
        id: 'test_buff',
        remainingMs: 3000,
        effects: [{ stat: 'atkSpeed', value: 0.5, isMultiplier: true }],
      });
      hero.tickBuffs(1000);
      expect(hero.getEffectiveAtkSpeed()).toBeCloseTo(1.2);
    });

    it('getEffectiveAtk() with additive buff: atk increases by flat value', () => {
      const hero = new HeroModel('knight');
      hero.addBuff({
        id: 'atk_buff',
        remainingMs: 5000,
        effects: [{ stat: 'atk', value: 10, isMultiplier: false }],
      });
      expect(hero.getEffectiveAtk()).toBe(45);
    });

    it('getEffectiveAtk() with multiplicative buff: atk multiplied', () => {
      const hero = new HeroModel('knight');
      hero.addBuff({
        id: 'atk_buff',
        remainingMs: 5000,
        effects: [{ stat: 'atk', value: 0.2, isMultiplier: true }],
      });
      // 35 * 1.2 = 42
      expect(hero.getEffectiveAtk()).toBe(Math.floor(35 * 1.2));
    });

    it('tickBuffs returns expired buffs', () => {
      const hero = new HeroModel('knight');
      hero.addBuff({
        id: 'short_buff',
        remainingMs: 1000,
        effects: [{ stat: 'atkSpeed', value: 0.5, isMultiplier: true }],
      });
      const expired = hero.tickBuffs(2000);
      expect(expired.length).toBe(1);
      expect(expired[0].id).toBe('short_buff');
    });
  });
});
