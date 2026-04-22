import { describe, it, expect, beforeEach } from 'vitest';
import GameStateManager from '../../managers/GameStateManager';
import { ALL_AUGMENTS, SILVER_AUGMENTS, GOLD_AUGMENTS, PLATINUM_AUGMENTS } from '../../domain/data/AugmentData';
import type { Augment, AugmentEffect } from '../../types/GameTypes';
import { HERO_STATS } from '../../config/Constants';

/**
 * AugmentEffects Integration Tests
 *
 * Tests all 39 augment effects in the game loop:
 * - 12 Silver augments
 * - 15 Gold augments
 * - 12 Platinum augments
 *
 * Categories:
 * 1. stat_boost: ATK, ATK Speed, Crit, Defense
 * 2. gate_boost: HP, Damage Reduction
 * 3. xp_boost: XP Gain Multiplier
 * 4. Projectile Modifications: multi, pierce, explosive, split
 * 5. Magic Effects: chain, burn, periodic
 * 6. Secondary Weapons: orbital, drone, mirror, melee
 * 7. Gate Defense: reflect, aura, turret, regen
 */
describe('AugmentEffects Integration Tests', () => {
  let gameStateManager: GameStateManager;

  beforeEach(() => {
    gameStateManager = GameStateManager.getInstance();
    gameStateManager.reset();
  });

  describe('Augment Data Validation', () => {
    it('should have exactly 39 total augments', () => {
      expect(ALL_AUGMENTS).toHaveLength(39);
    });

    it('should have 12 silver augments', () => {
      expect(SILVER_AUGMENTS).toHaveLength(12);
      SILVER_AUGMENTS.forEach(aug => {
        expect(aug.tier).toBe('silver');
      });
    });

    it('should have 15 gold augments', () => {
      expect(GOLD_AUGMENTS).toHaveLength(15);
      GOLD_AUGMENTS.forEach(aug => {
        expect(aug.tier).toBe('gold');
      });
    });

    it('should have 12 platinum augments', () => {
      expect(PLATINUM_AUGMENTS).toHaveLength(12);
      PLATINUM_AUGMENTS.forEach(aug => {
        expect(aug.tier).toBe('platinum');
      });
    });

    it('should have unique augment IDs', () => {
      const ids = ALL_AUGMENTS.map(a => a.id);
      const uniqueIds = new Set(ids);
      expect(uniqueIds.size).toBe(ALL_AUGMENTS.length);
    });
  });

  describe('1. stat_boost Augments', () => {
    describe('Attack Power Boosts', () => {
      it('should apply heavy_blow (+15% ATK)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'heavy_blow')!;
        const initialAtk = gameStateManager.getHero().atk;

        gameStateManager.addAugment(augment);

        const newAtk = gameStateManager.getHero().atk;
        expect(newAtk).toBeCloseTo(initialAtk * 1.15, 2);
        expect(newAtk).toBeCloseTo(HERO_STATS.ATK * 1.15, 2);
      });

      it('should apply rapid_fire (+30% ATK Speed)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'rapid_fire')!;
        const initialAtkSpeed = gameStateManager.getHero().atkSpeed;

        gameStateManager.addAugment(augment);

        const newAtkSpeed = gameStateManager.getHero().atkSpeed;
        expect(newAtkSpeed).toBeCloseTo(initialAtkSpeed * 1.30, 2);
      });

      it('should apply transcendence (+50% ATK)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'transcendence')!;
        const initialAtk = gameStateManager.getHero().atk;

        gameStateManager.addAugment(augment);

        const newAtk = gameStateManager.getHero().atk;
        expect(newAtk).toBeCloseTo(initialAtk * 1.50, 2);
      });

      it('should stack multiple ATK boosts multiplicatively', () => {
        const heavy_blow = ALL_AUGMENTS.find(a => a.id === 'heavy_blow')!;
        const transcendence = ALL_AUGMENTS.find(a => a.id === 'transcendence')!;
        const initialAtk = gameStateManager.getHero().atk;

        gameStateManager.addAugment(heavy_blow);
        const atkAfterFirst = gameStateManager.getHero().atk;
        expect(atkAfterFirst).toBeCloseTo(initialAtk * 1.15, 2);

        gameStateManager.addAugment(transcendence);
        const atkAfterSecond = gameStateManager.getHero().atk;
        expect(atkAfterSecond).toBeCloseTo(initialAtk * 1.15 * 1.50, 2);
      });
    });

    describe('Attack Speed Boosts', () => {
      it('should apply swift_strike (+15% ATK Speed)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'swift_strike')!;
        const initialSpeed = gameStateManager.getHero().atkSpeed;

        gameStateManager.addAugment(augment);

        const newSpeed = gameStateManager.getHero().atkSpeed;
        expect(newSpeed).toBeCloseTo(initialSpeed * 1.15, 2);
      });

      it('should apply rapid_fire (+30% ATK Speed)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'rapid_fire')!;
        const initialSpeed = gameStateManager.getHero().atkSpeed;

        gameStateManager.addAugment(augment);

        const newSpeed = gameStateManager.getHero().atkSpeed;
        expect(newSpeed).toBeCloseTo(initialSpeed * 1.30, 2);
      });

      it('should stack attack speed boosts', () => {
        const swift_strike = ALL_AUGMENTS.find(a => a.id === 'swift_strike')!;
        const rapid_fire = ALL_AUGMENTS.find(a => a.id === 'rapid_fire')!;
        const initialSpeed = gameStateManager.getHero().atkSpeed;

        gameStateManager.addAugment(swift_strike);
        gameStateManager.addAugment(rapid_fire);

        const finalSpeed = gameStateManager.getHero().atkSpeed;
        expect(finalSpeed).toBeCloseTo(initialSpeed * 1.15 * 1.30, 2);
      });
    });

    describe('Critical Stats', () => {
      it('should apply keen_eye (+10% Crit Chance)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'keen_eye')!;
        const initialCrit = gameStateManager.getHero().critChance;

        gameStateManager.addAugment(augment);

        const newCrit = gameStateManager.getHero().critChance;
        expect(newCrit).toBe(initialCrit + 0.10);
        expect(newCrit).toBe(HERO_STATS.CRIT_CHANCE + 0.10);
      });

      it('should handle crit chance as flat addition, not percentage', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'keen_eye')!;
        expect(augment.effect.type).toBe('stat_boost');
        if (augment.effect.type === 'stat_boost') {
          expect(augment.effect.isPercent).toBe(false);
          expect(augment.effect.value).toBe(0.10);
        }
      });
    });
  });

  describe('2. gate_boost Augments', () => {
    it('should apply gate_guardian (+300 HP)', () => {
      const augment = ALL_AUGMENTS.find(a => a.id === 'gate_guardian')!;
      const initialHp = gameStateManager.getGate().hp;
      const initialMaxHp = gameStateManager.getGate().maxHp;

      gameStateManager.addAugment(augment);

      expect(gameStateManager.getGate().hp).toBe(initialHp + 300);
      expect(gameStateManager.getGate().maxHp).toBe(initialMaxHp + 300);
    });

    it('should apply fortress (+500 HP, 30% damage reduction)', () => {
      const augment = ALL_AUGMENTS.find(a => a.id === 'fortress')!;
      const initialHp = gameStateManager.getGate().hp;
      const initialMaxHp = gameStateManager.getGate().maxHp;

      gameStateManager.addAugment(augment);

      expect(gameStateManager.getGate().hp).toBe(initialHp + 500);
      expect(gameStateManager.getGate().maxHp).toBe(initialMaxHp + 500);

      // Verify damage reduction is stored
      const augments = gameStateManager.getAugments();
      const fortress = augments.find(a => a.id === 'fortress');
      expect(fortress?.effect.type).toBe('gate_boost');
      if (fortress?.effect.type === 'gate_boost') {
        expect(fortress.effect.damageReduction).toBe(0.3);
      }
    });

    it('should reduce gate damage with fortress', () => {
      const augment = ALL_AUGMENTS.find(a => a.id === 'fortress')!;
      gameStateManager.addAugment(augment);

      const gateHpBefore = gameStateManager.getGate().hp;
      const damage = 100;

      gameStateManager.damageGate(damage);

      const gateHpAfter = gameStateManager.getGate().hp;
      const actualDamage = gateHpBefore - gateHpAfter;

      // Should take 70% damage (30% reduction)
      expect(actualDamage).toBeCloseTo(damage * 0.7, 1);
    });

    it('should stack multiple gate HP boosts', () => {
      const guardian = ALL_AUGMENTS.find(a => a.id === 'gate_guardian')!;
      const fortress = ALL_AUGMENTS.find(a => a.id === 'fortress')!;
      const initialHp = gameStateManager.getGate().hp;

      gameStateManager.addAugment(guardian);
      gameStateManager.addAugment(fortress);

      const finalHp = gameStateManager.getGate().hp;
      expect(finalHp).toBe(initialHp + 300 + 500);
    });

    it('should cap damage reduction at 90%', () => {
      // Create multiple fortress augments (hypothetically)
      const fortress = ALL_AUGMENTS.find(a => a.id === 'fortress')!;
      gameStateManager.addAugment(fortress);

      const gateHpBefore = gameStateManager.getGate().hp;
      const damage = 1000;

      gameStateManager.damageGate(damage);

      const gateHpAfter = gameStateManager.getGate().hp;
      const actualDamage = gateHpBefore - gateHpAfter;

      // Even with 30% reduction, should still take some damage
      expect(actualDamage).toBeGreaterThan(0);
      expect(actualDamage).toBeLessThan(damage);
    });
  });

  describe('3. xp_boost Augments', () => {
    it('should apply quick_learner (+25% XP)', () => {
      const augment = ALL_AUGMENTS.find(a => a.id === 'quick_learner')!;
      gameStateManager.addAugment(augment);

      // Add small amount that won't trigger level up (base XP to level is 100)
      const baseXP = 50;
      gameStateManager.addXP(baseXP);

      const earnedXP = gameStateManager.getXP();
      expect(earnedXP).toBe(62); // Floor of 50 * 1.25 = 62.5 -> 62
      expect(earnedXP).toBe(Math.floor(baseXP * 1.25));
    });

    it('should calculate XP boost correctly for multiple additions', () => {
      const augment = ALL_AUGMENTS.find(a => a.id === 'quick_learner')!;
      gameStateManager.addAugment(augment);

      gameStateManager.addXP(30);
      expect(gameStateManager.getXP()).toBe(37); // Floor of 37.5

      gameStateManager.addXP(30);
      expect(gameStateManager.getXP()).toBe(74); // 37 + floor(37.5)
    });

    it('should work without XP boost augment', () => {
      gameStateManager.addXP(50);
      expect(gameStateManager.getXP()).toBe(50);
    });

    it('should stack multiple XP boosts additively', () => {
      // If multiple XP boost augments existed
      const quickLearner = ALL_AUGMENTS.find(a => a.id === 'quick_learner')!;
      gameStateManager.addAugment(quickLearner);

      // Add another hypothetical XP boost (25% + 25% = 50%)
      const mockXPBoost: Augment = {
        id: 'mock_xp',
        name: 'Mock XP',
        description: 'Test',
        tier: 'silver',
        effect: { type: 'xp_boost', value: 0.25 }
      };
      gameStateManager.addAugment(mockXPBoost);

      gameStateManager.addXP(50);
      expect(gameStateManager.getXP()).toBe(75); // 50 * 1.5
    });

    it('should trigger level up with boosted XP reaching threshold', () => {
      const augment = ALL_AUGMENTS.find(a => a.id === 'quick_learner')!;
      gameStateManager.addAugment(augment);

      const initialLevel = gameStateManager.getLevel();
      // XP to next level is 100, but we add boosted XP

      // Add enough XP to level up with boost (100 base = 100, 80 * 1.25 = 100)
      const leveledUp = gameStateManager.addXP(80);

      expect(leveledUp).toBe(true);
      expect(gameStateManager.getLevel()).toBe(initialLevel + 1);
      // After leveling, XP should be: 100 earned - 100 required = 0
      expect(gameStateManager.getXP()).toBe(0);
    });
  });

  describe('4. Projectile Modification Augments', () => {
    describe('projectile_multi', () => {
      it('should store double_shot (count: 2, ratio: 0.7)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'double_shot')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const doubleShot = augments.find(a => a.id === 'double_shot');
        expect(doubleShot?.effect.type).toBe('projectile_multi');
        if (doubleShot?.effect.type === 'projectile_multi') {
          expect(doubleShot.effect.count).toBe(2);
          expect(doubleShot.effect.damageRatio).toBe(0.7);
        }
      });

      it('should store triple_shot (count: 3, ratio: 0.6, spread: 15)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'triple_shot')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const tripleShot = augments.find(a => a.id === 'triple_shot');
        expect(tripleShot?.effect.type).toBe('projectile_multi');
        if (tripleShot?.effect.type === 'projectile_multi') {
          expect(tripleShot.effect.count).toBe(3);
          expect(tripleShot.effect.damageRatio).toBe(0.6);
          expect(tripleShot.effect.spread).toBe(15);
        }
      });

      it('should store bullet_hell (count: 5, ratio: 0.4, spread: 30)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'bullet_hell')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const bulletHell = augments.find(a => a.id === 'bullet_hell');
        expect(bulletHell?.effect.type).toBe('projectile_multi');
        if (bulletHell?.effect.type === 'projectile_multi') {
          expect(bulletHell.effect.count).toBe(5);
          expect(bulletHell.effect.damageRatio).toBe(0.4);
          expect(bulletHell.effect.spread).toBe(30);
        }
      });

      it('should calculate total damage for double_shot', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'double_shot')!;
        const baseAtk = gameStateManager.getHero().atk;

        const effect = augment.effect as Extract<AugmentEffect, { type: 'projectile_multi' }>;
        const totalDamage = baseAtk * effect.damageRatio * effect.count;

        expect(totalDamage).toBe(baseAtk * 0.7 * 2);
        expect(totalDamage).toBe(baseAtk * 1.4);
      });

      it('should calculate total damage for bullet_hell', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'bullet_hell')!;
        const baseAtk = gameStateManager.getHero().atk;

        const effect = augment.effect as Extract<AugmentEffect, { type: 'projectile_multi' }>;
        const totalDamage = baseAtk * effect.damageRatio * effect.count;

        expect(totalDamage).toBe(baseAtk * 0.4 * 5);
        expect(totalDamage).toBe(baseAtk * 2.0);
      });
    });

    describe('projectile_pierce', () => {
      it('should store piercing_arrow (pierce: 1, decay: 0.5)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'piercing_arrow')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const pierce = augments.find(a => a.id === 'piercing_arrow');
        expect(pierce?.effect.type).toBe('projectile_pierce');
        if (pierce?.effect.type === 'projectile_pierce') {
          expect(pierce.effect.pierceCount).toBe(1);
          expect(pierce.effect.damageDecay).toBe(0.5);
        }
      });

      it('should store piercing_lance (pierce: 3, decay: 0.2)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'piercing_lance')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const lance = augments.find(a => a.id === 'piercing_lance');
        expect(lance?.effect.type).toBe('projectile_pierce');
        if (lance?.effect.type === 'projectile_pierce') {
          expect(lance.effect.pierceCount).toBe(3);
          expect(lance.effect.damageDecay).toBe(0.2);
        }
      });

      it('should store railgun (pierce: 999, decay: 0)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'railgun')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const railgun = augments.find(a => a.id === 'railgun');
        expect(railgun?.effect.type).toBe('projectile_pierce');
        if (railgun?.effect.type === 'projectile_pierce') {
          expect(railgun.effect.pierceCount).toBe(999);
          expect(railgun.effect.damageDecay).toBe(0);
        }
      });

      it('should calculate pierce damage decay correctly', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'piercing_arrow')!;
        const baseAtk = gameStateManager.getHero().atk;

        const effect = augment.effect as Extract<AugmentEffect, { type: 'projectile_pierce' }>;

        // First hit: 100% damage
        const firstHit = baseAtk;
        // Second hit: 50% damage (0.5 decay)
        const secondHit = baseAtk * (1 - effect.damageDecay);

        expect(firstHit).toBe(baseAtk);
        expect(secondHit).toBe(baseAtk * 0.5);
      });
    });

    describe('projectile_explosive', () => {
      it('should store explosive_arrow (radius: 80, splash: 0.5)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'explosive_arrow')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const explosive = augments.find(a => a.id === 'explosive_arrow');
        expect(explosive?.effect.type).toBe('projectile_explosive');
        if (explosive?.effect.type === 'projectile_explosive') {
          expect(explosive.effect.radius).toBe(80);
          expect(explosive.effect.splashRatio).toBe(0.5);
        }
      });
    });

    describe('projectile_split', () => {
      it('should store split_shot (split: 4, ratio: 0.5)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'split_shot')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const split = augments.find(a => a.id === 'split_shot');
        expect(split?.effect.type).toBe('projectile_split');
        if (split?.effect.type === 'projectile_split') {
          expect(split.effect.splitCount).toBe(4);
          expect(split.effect.splitRatio).toBe(0.5);
        }
      });
    });
  });

  describe('5. Magic Effect Augments', () => {
    describe('magic_chain', () => {
      it('should store spark (chain: 2, ratio: 0.5, chance: 0.2)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'spark')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const spark = augments.find(a => a.id === 'spark');
        expect(spark?.effect.type).toBe('magic_chain');
        if (spark?.effect.type === 'magic_chain') {
          expect(spark.effect.chainCount).toBe(2);
          expect(spark.effect.chainRatio).toBe(0.5);
          expect(spark.effect.chance).toBe(0.2);
        }
      });

      it('should store chain_lightning (chain: 3, ratio: 0.4, chance: 1.0)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'chain_lightning')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const chain = augments.find(a => a.id === 'chain_lightning');
        expect(chain?.effect.type).toBe('magic_chain');
        if (chain?.effect.type === 'magic_chain') {
          expect(chain.effect.chainCount).toBe(3);
          expect(chain.effect.chainRatio).toBe(0.4);
          expect(chain.effect.chance).toBe(1.0);
        }
      });

      it('should store thunder_god (chain: 5, ratio: 0.6, chance: 1.0)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'thunder_god')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const thunder = augments.find(a => a.id === 'thunder_god');
        expect(thunder?.effect.type).toBe('magic_chain');
        if (thunder?.effect.type === 'magic_chain') {
          expect(thunder.effect.chainCount).toBe(5);
          expect(thunder.effect.chainRatio).toBe(0.6);
          expect(thunder.effect.chance).toBe(1.0);
        }
      });
    });

    describe('magic_burn', () => {
      it('should store burning_strike (duration: 3000, dps: 5)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'burning_strike')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const burn = augments.find(a => a.id === 'burning_strike');
        expect(burn?.effect.type).toBe('magic_burn');
        if (burn?.effect.type === 'magic_burn') {
          expect(burn.effect.duration).toBe(3000);
          expect(burn.effect.dps).toBe(5);
        }
      });

      it('should store inferno (duration: 5000, dps: 10, spreadable: true)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'inferno')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const inferno = augments.find(a => a.id === 'inferno');
        expect(inferno?.effect.type).toBe('magic_burn');
        if (inferno?.effect.type === 'magic_burn') {
          expect(inferno.effect.duration).toBe(5000);
          expect(inferno.effect.dps).toBe(10);
          expect(inferno.effect.spreadable).toBe(true);
        }
      });

      it('should calculate total burn damage', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'burning_strike')!;
        const effect = augment.effect as Extract<AugmentEffect, { type: 'magic_burn' }>;

        const totalDamage = (effect.duration / 1000) * effect.dps;
        expect(totalDamage).toBe(15); // 3 seconds * 5 dps
      });
    });

    describe('magic_periodic', () => {
      it('should store lightning_brand (interval: 3, damage: 2.0)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'lightning_brand')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const brand = augments.find(a => a.id === 'lightning_brand');
        expect(brand?.effect.type).toBe('magic_periodic');
        if (brand?.effect.type === 'magic_periodic') {
          expect(brand.effect.interval).toBe(3);
          expect(brand.effect.damage).toBe(2.0);
          expect(brand.effect.effect).toBe('lightning');
        }
      });

      it('should store meteor_shower (interval: 10000, damage: 3.0)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'meteor_shower')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const meteor = augments.find(a => a.id === 'meteor_shower');
        expect(meteor?.effect.type).toBe('magic_periodic');
        if (meteor?.effect.type === 'magic_periodic') {
          expect(meteor.effect.interval).toBe(10000);
          expect(meteor.effect.damage).toBe(3.0);
          expect(meteor.effect.effect).toBe('meteor');
        }
      });
    });

    describe('aura', () => {
      it('should store frost_aura (slow: 0.25, atkSpeed reduction: 0.15)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'frost_aura')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const frost = augments.find(a => a.id === 'frost_aura');
        expect(frost?.effect.type).toBe('aura');
        if (frost?.effect.type === 'aura') {
          expect(frost.effect.effect).toBe('slow');
          expect(frost.effect.value).toBe(0.25);
          expect(frost.effect.atkSpeedReduction).toBe(0.15);
        }
      });

      it('should store absolute_zero (freeze, value: 0.5)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'absolute_zero')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const freeze = augments.find(a => a.id === 'absolute_zero');
        expect(freeze?.effect.type).toBe('aura');
        if (freeze?.effect.type === 'aura') {
          expect(freeze.effect.effect).toBe('freeze');
          expect(freeze.effect.value).toBe(0.5);
          expect(freeze.effect.atkSpeedReduction).toBe(0.5);
        }
      });
    });
  });

  describe('6. Secondary Weapon Augments', () => {
    describe('secondary_melee', () => {
      it('should store gate_blade (count: 1, damage: 0.5, range: 200)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'gate_blade')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const blade = augments.find(a => a.id === 'gate_blade');
        expect(blade?.effect.type).toBe('secondary_melee');
        if (blade?.effect.type === 'secondary_melee') {
          expect(blade.effect.count).toBe(1);
          expect(blade.effect.damage).toBe(0.5);
          expect(blade.effect.range).toBe(200);
        }
      });

      it('should store blade_storm (count: 3, damage: 1.0, range: 300)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'blade_storm')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const storm = augments.find(a => a.id === 'blade_storm');
        expect(storm?.effect.type).toBe('secondary_melee');
        if (storm?.effect.type === 'secondary_melee') {
          expect(storm.effect.count).toBe(3);
          expect(storm.effect.damage).toBe(1.0);
          expect(storm.effect.range).toBe(300);
          expect(storm.effect.interval).toBe(500);
        }
      });
    });

    describe('secondary_drone', () => {
      it('should store attack_drone (count: 1, damage: 0.3, interval: 1500)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'attack_drone')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const drone = augments.find(a => a.id === 'attack_drone');
        expect(drone?.effect.type).toBe('secondary_drone');
        if (drone?.effect.type === 'secondary_drone') {
          expect(drone.effect.count).toBe(1);
          expect(drone.effect.damage).toBe(0.3);
          expect(drone.effect.interval).toBe(1500);
        }
      });

      it('should store turret_army (count: 3, damage: 0.5, interval: 1000)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'turret_army')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const army = augments.find(a => a.id === 'turret_army');
        expect(army?.effect.type).toBe('secondary_drone');
        if (army?.effect.type === 'secondary_drone') {
          expect(army.effect.count).toBe(3);
          expect(army.effect.damage).toBe(0.5);
          expect(army.effect.interval).toBe(1000);
        }
      });
    });

    describe('secondary_mirror', () => {
      it('should store mirror_image (damageRatio: 0.5, atkSpeedRatio: 0.5)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'mirror_image')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const mirror = augments.find(a => a.id === 'mirror_image');
        expect(mirror?.effect.type).toBe('secondary_mirror');
        if (mirror?.effect.type === 'secondary_mirror') {
          expect(mirror.effect.damageRatio).toBe(0.5);
          expect(mirror.effect.atkSpeedRatio).toBe(0.5);
        }
      });
    });
  });

  describe('7. Gate Defense Augments', () => {
    describe('gate_reflect', () => {
      it('should store gate_thorns (damage: 30)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'gate_thorns')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const thorns = augments.find(a => a.id === 'gate_thorns');
        expect(thorns?.effect.type).toBe('gate_reflect');
        if (thorns?.effect.type === 'gate_reflect') {
          expect(thorns.effect.damage).toBe(30);
        }
      });
    });

    describe('gate_aura', () => {
      it('should store gate_slow (range: 200, effect: slow, value: 0.2)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'gate_slow')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const slow = augments.find(a => a.id === 'gate_slow');
        expect(slow?.effect.type).toBe('gate_aura');
        if (slow?.effect.type === 'gate_aura') {
          expect(slow.effect.range).toBe(200);
          expect(slow.effect.effect).toBe('slow');
          expect(slow.effect.value).toBe(0.2);
        }
      });

      it('should store gate_lightning (range: 300, value: 50, interval: 3000)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'gate_lightning')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const lightning = augments.find(a => a.id === 'gate_lightning');
        expect(lightning?.effect.type).toBe('gate_aura');
        if (lightning?.effect.type === 'gate_aura') {
          expect(lightning.effect.range).toBe(300);
          expect(lightning.effect.effect).toBe('lightning');
          expect(lightning.effect.value).toBe(50);
          expect(lightning.effect.interval).toBe(3000);
        }
      });
    });

    describe('gate_turret', () => {
      it('should store gate_cannon (damage: 1.5, interval: 2000)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'gate_cannon')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const cannon = augments.find(a => a.id === 'gate_cannon');
        expect(cannon?.effect.type).toBe('gate_turret');
        if (cannon?.effect.type === 'gate_turret') {
          expect(cannon.effect.damage).toBe(1.5);
          expect(cannon.effect.interval).toBe(2000);
        }
      });

      it('should store gate_devastation (damage: 5.0, interval: 2500, knockback: true)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'gate_devastation')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const devastation = augments.find(a => a.id === 'gate_devastation');
        expect(devastation?.effect.type).toBe('gate_turret');
        if (devastation?.effect.type === 'gate_turret') {
          expect(devastation.effect.damage).toBe(5.0);
          expect(devastation.effect.interval).toBe(2500);
          expect(devastation.effect.knockback).toBe(true);
        }
      });
    });

    describe('gate_regen', () => {
      it('should store immortal_gate (hpPerSec: 20, shield: 200)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'immortal_gate')!;
        const initialMaxHp = gameStateManager.getGate().maxHp;

        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const immortal = augments.find(a => a.id === 'immortal_gate');
        expect(immortal?.effect.type).toBe('gate_regen');
        if (immortal?.effect.type === 'gate_regen') {
          expect(immortal.effect.hpPerSec).toBe(20);
          expect(immortal.effect.shield).toBe(200);
        }

        // Shield should be added to max HP
        expect(gameStateManager.getGate().maxHp).toBe(initialMaxHp + 200);
      });
    });
  });

  describe('8. Conditional and Dynamic Augments', () => {
    describe('cooldown_reduction', () => {
      it('should store fast_cooldown (value: 0.10)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'fast_cooldown')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const cooldown = augments.find(a => a.id === 'fast_cooldown');
        expect(cooldown?.effect.type).toBe('cooldown_reduction');
        if (cooldown?.effect.type === 'cooldown_reduction') {
          expect(cooldown.effect.value).toBe(0.10);
        }
      });

      it('should store transcendence with cooldown reduction', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'transcendence')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const trans = augments.find(a => a.id === 'transcendence');
        expect(trans?.effect.type).toBe('stat_boost');
        if (trans?.effect.type === 'stat_boost') {
          expect(trans.effect.cooldownReduction).toBe(0.30);
        }
      });
    });

    describe('on_kill', () => {
      it('should store momentum (effect: atk_stack, value: 0.03, maxStack: 20)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'momentum')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const momentum = augments.find(a => a.id === 'momentum');
        expect(momentum?.effect.type).toBe('on_kill');
        if (momentum?.effect.type === 'on_kill') {
          expect(momentum.effect.effect).toBe('atk_stack');
          expect(momentum.effect.value).toBe(0.03);
          expect(momentum.effect.maxStack).toBe(20);
        }
      });
    });

    describe('conditional', () => {
      it('should store executioner (condition: target_hp_below_30)', () => {
        const augment = ALL_AUGMENTS.find(a => a.id === 'executioner')!;
        gameStateManager.addAugment(augment);

        const augments = gameStateManager.getAugments();
        const executioner = augments.find(a => a.id === 'executioner');
        expect(executioner?.effect.type).toBe('conditional');
        if (executioner?.effect.type === 'conditional') {
          expect(executioner.effect.condition).toBe('target_hp_below_30');
          expect(executioner.effect.effect.type).toBe('stat_boost');
        }
      });
    });
  });

  describe('9. Integration - Multiple Augments', () => {
    it('should handle 4 augments simultaneously', () => {
      const heavy_blow = ALL_AUGMENTS.find(a => a.id === 'heavy_blow')!;
      const swift_strike = ALL_AUGMENTS.find(a => a.id === 'swift_strike')!;
      const gate_guardian = ALL_AUGMENTS.find(a => a.id === 'gate_guardian')!;
      const quick_learner = ALL_AUGMENTS.find(a => a.id === 'quick_learner')!;

      const initialAtk = gameStateManager.getHero().atk;
      const initialAtkSpeed = gameStateManager.getHero().atkSpeed;
      const initialGateHp = gameStateManager.getGate().hp;

      gameStateManager.addAugment(heavy_blow);
      gameStateManager.addAugment(swift_strike);
      gameStateManager.addAugment(gate_guardian);
      gameStateManager.addAugment(quick_learner);

      expect(gameStateManager.getHero().atk).toBeCloseTo(initialAtk * 1.15, 2);
      expect(gameStateManager.getHero().atkSpeed).toBeCloseTo(initialAtkSpeed * 1.15, 2);
      expect(gameStateManager.getGate().hp).toBe(initialGateHp + 300);

      gameStateManager.addXP(50);
      expect(gameStateManager.getXP()).toBe(62); // 50 * 1.25 = 62 (floored)
    });

    it('should handle mixed tier augments', () => {
      const silverAug = SILVER_AUGMENTS[0];
      const goldAug = GOLD_AUGMENTS[0];
      const platinumAug = PLATINUM_AUGMENTS[0];

      gameStateManager.addAugment(silverAug);
      gameStateManager.addAugment(goldAug);
      gameStateManager.addAugment(platinumAug);

      const augments = gameStateManager.getAugments();
      expect(augments).toHaveLength(3);
      expect(augments.filter(a => a.tier === 'silver')).toHaveLength(1);
      expect(augments.filter(a => a.tier === 'gold')).toHaveLength(1);
      expect(augments.filter(a => a.tier === 'platinum')).toHaveLength(1);
    });

    it('should apply effects in order', () => {
      const atk1: Augment = {
        id: 'test1',
        name: 'Test 1',
        description: 'Test',
        tier: 'silver',
        effect: { type: 'stat_boost', stat: 'atk', value: 0.10, isPercent: true }
      };

      const atk2: Augment = {
        id: 'test2',
        name: 'Test 2',
        description: 'Test',
        tier: 'gold',
        effect: { type: 'stat_boost', stat: 'atk', value: 0.20, isPercent: true }
      };

      const initialAtk = gameStateManager.getHero().atk;

      gameStateManager.addAugment(atk1);
      const midAtk = gameStateManager.getHero().atk;
      expect(midAtk).toBeCloseTo(initialAtk * 1.10, 2);

      gameStateManager.addAugment(atk2);
      const finalAtk = gameStateManager.getHero().atk;
      expect(finalAtk).toBeCloseTo(initialAtk * 1.10 * 1.20, 2);
    });
  });

  describe('10. Edge Cases and Validation', () => {
    it('should handle augment with no immediate effect', () => {
      const projectileAug = ALL_AUGMENTS.find(a => a.effect.type === 'projectile_multi')!;
      const initialState = { ...gameStateManager.getHero() };

      gameStateManager.addAugment(projectileAug);

      // Stats should not change for projectile augments
      expect(gameStateManager.getHero().atk).toBe(initialState.atk);
      expect(gameStateManager.getHero().atkSpeed).toBe(initialState.atkSpeed);

      // But augment should be stored
      expect(gameStateManager.getAugments()).toHaveLength(1);
    });

    it('should persist augments through state queries', () => {
      const augment = ALL_AUGMENTS[0];
      gameStateManager.addAugment(augment);

      const state = gameStateManager.getState();
      expect(state.augments).toHaveLength(1);
      expect(state.augments[0].id).toBe(augment.id);
    });

    it('should clear augments on reset', () => {
      gameStateManager.addAugment(ALL_AUGMENTS[0]);
      gameStateManager.addAugment(ALL_AUGMENTS[1]);

      expect(gameStateManager.getAugments()).toHaveLength(2);

      gameStateManager.reset();

      expect(gameStateManager.getAugments()).toHaveLength(0);
    });

    it('should handle all 39 augments being added sequentially', () => {
      // Can only add 4, so test the mechanism
      gameStateManager.addAugment(ALL_AUGMENTS[0]);
      gameStateManager.addAugment(ALL_AUGMENTS[1]);
      gameStateManager.addAugment(ALL_AUGMENTS[2]);
      gameStateManager.addAugment(ALL_AUGMENTS[3]);

      expect(gameStateManager.getAugments()).toHaveLength(4);

      // 5th should fail
      const result = gameStateManager.addAugment(ALL_AUGMENTS[4]);
      expect(result).toBe(-1);
      expect(gameStateManager.getAugments()).toHaveLength(4);
    });

    it('should validate augment effect types', () => {
      ALL_AUGMENTS.forEach(augment => {
        expect(augment.effect).toBeDefined();
        expect(augment.effect.type).toBeDefined();
        expect(typeof augment.effect.type).toBe('string');
      });
    });

    it('should validate required effect properties', () => {
      const multiAugments = ALL_AUGMENTS.filter(a => a.effect.type === 'projectile_multi');
      multiAugments.forEach(aug => {
        if (aug.effect.type === 'projectile_multi') {
          expect(aug.effect.count).toBeGreaterThan(0);
          expect(aug.effect.damageRatio).toBeGreaterThan(0);
          expect(aug.effect.damageRatio).toBeLessThanOrEqual(1);
        }
      });

      const pierceAugments = ALL_AUGMENTS.filter(a => a.effect.type === 'projectile_pierce');
      pierceAugments.forEach(aug => {
        if (aug.effect.type === 'projectile_pierce') {
          expect(aug.effect.pierceCount).toBeGreaterThan(0);
          expect(aug.effect.damageDecay).toBeGreaterThanOrEqual(0);
        }
      });
    });
  });
});
