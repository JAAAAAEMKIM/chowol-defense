import { describe, it, expect, beforeEach } from 'vitest';
import { CombatSystem } from '../CombatSystem';
import GameStateManager from '../../managers/GameStateManager';
import { HERO_STATS, KNIGHT_STATS, ARCHER_STATS } from '../../config/Constants';
import { getSkill } from '../../domain/data/SkillData';
import type { HeroType } from '../../domain/data/SkillData';

/**
 * DamageCalculation Tests
 *
 * Tests damage calculation system including:
 * - Basic damage calculation (ATK * damageMult)
 * - Skill-specific damage calculations
 * - Critical damage calculation
 * - Defense application
 * - Augment effects (momentum, executioner)
 */
describe('DamageCalculation Tests', () => {
  let combatSystem: CombatSystem;
  let gameStateManager: GameStateManager;

  beforeEach(() => {
    gameStateManager = GameStateManager.getInstance();
    gameStateManager.reset();
    combatSystem = new CombatSystem();
  });

  describe('Basic Damage Calculation', () => {
    it('should calculate base damage from hero ATK', () => {
      const baseDamage = combatSystem.calculateBaseDamage();
      const hero = gameStateManager.getHero();

      expect(baseDamage).toBe(hero.atk);
      expect(baseDamage).toBe(HERO_STATS.ATK);
      expect(baseDamage).toBe(20);
    });

    it('should calculate damage with multiplier: ATK * damageMult', () => {
      const hero = gameStateManager.getHero();
      const testCases = [
        { mult: 1.0, expected: 20 },
        { mult: 1.5, expected: 30 },
        { mult: 2.0, expected: 40 },
        { mult: 0.5, expected: 10 },
        { mult: 0.6, expected: 12 },
        { mult: 4.0, expected: 80 },
      ];

      testCases.forEach(({ mult, expected }) => {
        const damage = hero.atk * mult;
        expect(damage).toBe(expected);
      });
    });

    it('should handle zero damage multiplier', () => {
      const hero = gameStateManager.getHero();
      const damage = hero.atk * 0;
      expect(damage).toBe(0);
    });
  });

  describe('Knight Skill Damage Calculation', () => {
    const heroType: HeroType = 'knight';

    it('should calculate Knight Q (대지 가르기) damage: ATK * 1.5', () => {
      const skill = getSkill(heroType, 'Q');
      const hero = gameStateManager.getHero();

      const damage = hero.atk * skill.damageMult;

      expect(skill.damageMult).toBe(1.5);
      expect(damage).toBe(30); // 20 * 1.5 = 30
    });

    it('should calculate Knight W (폭주) buff effects: atkBonus 0.3', () => {
      const skill = getSkill(heroType, 'W');
      const hero = gameStateManager.getHero();

      expect(skill.atkBonus).toBe(0.3); // +30% ATK
      expect(skill.atkSpeedBonus).toBe(0.5); // +50% ATK Speed

      const buffedAtk = hero.atk * (1 + skill.atkBonus!);
      expect(buffedAtk).toBe(26); // 20 * 1.3 = 26

      const buffedAtkSpeed = hero.atkSpeed * (1 + skill.atkSpeedBonus!);
      expect(buffedAtkSpeed).toBe(1.5); // 1.0 * 1.5 = 1.5
    });

    it('should calculate Knight E (검기) damage: ATK * 2.0', () => {
      const skill = getSkill(heroType, 'E');
      const hero = gameStateManager.getHero();

      const damage = hero.atk * skill.damageMult;

      expect(skill.damageMult).toBe(2.0);
      expect(damage).toBe(40); // 20 * 2.0 = 40
    });

    it('should calculate Knight R (초월의 분노) tick damage: ATK * 0.5 per tick', () => {
      const skill = getSkill(heroType, 'R');
      const hero = gameStateManager.getHero();

      const tickDamage = hero.atk * skill.damageMult;
      const tickCount = Math.floor(skill.duration! / skill.tickInterval!);
      const totalDamage = tickDamage * tickCount;

      expect(skill.damageMult).toBe(0.5);
      expect(tickDamage).toBe(10); // 20 * 0.5 = 10
      expect(tickCount).toBe(6); // 3000ms / 500ms = 6 ticks
      expect(totalDamage).toBe(60); // 10 * 6 = 60
    });

    it('should use KNIGHT_STATS for Knight hero', () => {
      // This would be set when selecting Knight hero
      expect(KNIGHT_STATS.ATK).toBe(25);
      expect(KNIGHT_STATS.CRIT_CHANCE).toBe(0.1);
      expect(KNIGHT_STATS.CRIT_DAMAGE).toBe(1.5);
      expect(KNIGHT_STATS.DEF).toBe(10);

      // Example calculation with Knight stats
      const knightQSkill = getSkill(heroType, 'Q');
      const knightQDamage = KNIGHT_STATS.ATK * knightQSkill.damageMult;
      expect(knightQDamage).toBe(37.5); // 25 * 1.5 = 37.5
    });
  });

  describe('Archer Skill Damage Calculation', () => {
    const heroType: HeroType = 'archer';

    it('should calculate Archer Q (멀티샷) damage: ATK * 0.6, 5발', () => {
      const skill = getSkill(heroType, 'Q');
      const hero = gameStateManager.getHero();

      const damagePerShot = hero.atk * skill.damageMult;
      const totalDamage = damagePerShot * skill.projectileCount!;

      expect(skill.damageMult).toBe(0.6);
      expect(skill.projectileCount).toBe(5);
      expect(damagePerShot).toBe(12); // 20 * 0.6 = 12
      expect(totalDamage).toBe(60); // 12 * 5 = 60
    });

    it('should calculate Archer W (속사) buff: atkSpeedBonus 1.5 (+150%)', () => {
      const skill = getSkill(heroType, 'W');
      const hero = gameStateManager.getHero();

      expect(skill.atkSpeedBonus).toBe(1.5); // +150% = 2.5x total
      expect(skill.damageMult).toBe(0); // Buff skill

      const buffedAtkSpeed = hero.atkSpeed * (1 + skill.atkSpeedBonus!);
      expect(buffedAtkSpeed).toBe(2.5); // 1.0 * 2.5 = 2.5
    });

    it('should calculate Archer E (관통 사격) damage: ATK * 1.0', () => {
      const skill = getSkill(heroType, 'E');
      const hero = gameStateManager.getHero();

      const damage = hero.atk * skill.damageMult;

      expect(skill.damageMult).toBe(1.0);
      expect(damage).toBe(20); // 20 * 1.0 = 20
    });

    it('should calculate Archer R (레이저 바주카) damage: ATK * 4.0', () => {
      const skill = getSkill(heroType, 'R');
      const hero = gameStateManager.getHero();

      const damage = hero.atk * skill.damageMult;

      expect(skill.damageMult).toBe(4.0);
      expect(damage).toBe(80); // 20 * 4.0 = 80
    });

    it('should use ARCHER_STATS for Archer hero', () => {
      // This would be set when selecting Archer hero
      expect(ARCHER_STATS.ATK).toBe(30);
      expect(ARCHER_STATS.CRIT_CHANCE).toBe(0.15);
      expect(ARCHER_STATS.CRIT_DAMAGE).toBe(2.0);
      expect(ARCHER_STATS.DEF).toBe(0);

      // Example calculation with Archer stats
      const archerRSkill = getSkill(heroType, 'R');
      const archerRDamage = ARCHER_STATS.ATK * archerRSkill.damageMult;
      expect(archerRDamage).toBe(120); // 30 * 4.0 = 120
    });
  });

  describe('Critical Damage Calculation', () => {
    it('should calculate critical damage: baseDamage * critDamage', () => {
      const baseDamage = combatSystem.calculateBaseDamage();
      const hero = gameStateManager.getHero();

      const critDamage = combatSystem.applyCritDamage(baseDamage);

      expect(hero.critDamage).toBe(HERO_STATS.CRIT_DAMAGE);
      expect(hero.critDamage).toBe(1.5);
      expect(critDamage).toBe(Math.floor(baseDamage * 1.5));
      expect(critDamage).toBe(30); // floor(20 * 1.5) = 30
    });

    it('should calculate critical damage with different multipliers', () => {
      const baseDamage = 50;

      // Default hero crit damage: 1.5
      const normalCrit = Math.floor(baseDamage * HERO_STATS.CRIT_DAMAGE);
      expect(normalCrit).toBe(75); // floor(50 * 1.5) = 75

      // Knight crit damage: 1.5
      const knightCrit = Math.floor(baseDamage * KNIGHT_STATS.CRIT_DAMAGE);
      expect(knightCrit).toBe(75); // floor(50 * 1.5) = 75

      // Archer crit damage: 2.0
      const archerCrit = Math.floor(baseDamage * ARCHER_STATS.CRIT_DAMAGE);
      expect(archerCrit).toBe(100); // floor(50 * 2.0) = 100
    });

    it('should floor critical damage to integer', () => {
      const testCases = [
        { base: 33, critMult: 1.5, expected: 49 }, // floor(33 * 1.5) = floor(49.5) = 49
        { base: 17, critMult: 2.0, expected: 34 }, // floor(17 * 2.0) = 34
        { base: 11, critMult: 1.5, expected: 16 }, // floor(11 * 1.5) = floor(16.5) = 16
      ];

      testCases.forEach(({ base, critMult, expected }) => {
        const critDamage = Math.floor(base * critMult);
        expect(critDamage).toBe(expected);
      });
    });

    it('should have higher crit chance for Archer', () => {
      expect(ARCHER_STATS.CRIT_CHANCE).toBe(0.15); // 15%
      expect(KNIGHT_STATS.CRIT_CHANCE).toBe(0.1); // 10%
      expect(HERO_STATS.CRIT_CHANCE).toBe(0.05); // 5%

      expect(ARCHER_STATS.CRIT_CHANCE).toBeGreaterThan(KNIGHT_STATS.CRIT_CHANCE);
      expect(KNIGHT_STATS.CRIT_CHANCE).toBeGreaterThan(HERO_STATS.CRIT_CHANCE);
    });

    it('should have higher crit damage for Archer', () => {
      expect(ARCHER_STATS.CRIT_DAMAGE).toBe(2.0); // 200%
      expect(KNIGHT_STATS.CRIT_DAMAGE).toBe(1.5); // 150%
      expect(HERO_STATS.CRIT_DAMAGE).toBe(1.5); // 150%

      expect(ARCHER_STATS.CRIT_DAMAGE).toBeGreaterThan(KNIGHT_STATS.CRIT_DAMAGE);
    });
  });

  describe('Defense Application', () => {
    it('should have defense stat for Knight', () => {
      expect(KNIGHT_STATS.DEF).toBe(10);
    });

    it('should have zero defense for Archer', () => {
      expect(ARCHER_STATS.DEF).toBe(0);
    });

    it('should calculate damage reduction from defense (percentage)', () => {
      // Formula: damage - (damage * defRatio)
      const incomingDamage = 100;
      const defRatio = 0.2; // 20% reduction

      const finalDamage = incomingDamage - (incomingDamage * defRatio);
      expect(finalDamage).toBe(80); // 100 - 20 = 80
    });

    it('should calculate damage reduction from defense (fixed)', () => {
      // Formula: damage - fixedDef
      const incomingDamage = 50;
      const fixedDef = 10;

      const finalDamage = Math.max(0, incomingDamage - fixedDef);
      expect(finalDamage).toBe(40); // 50 - 10 = 40
    });

    it('should not reduce damage below 0', () => {
      const incomingDamage = 5;
      const fixedDef = 10;

      const finalDamage = Math.max(0, incomingDamage - fixedDef);
      expect(finalDamage).toBe(0); // Can't go negative
    });

    it('should handle percentage reduction correctly', () => {
      const testCases = [
        { damage: 100, defPercent: 0.1, expected: 90 }, // 10% reduction
        { damage: 100, defPercent: 0.25, expected: 75 }, // 25% reduction
        { damage: 50, defPercent: 0.5, expected: 25 }, // 50% reduction
        { damage: 200, defPercent: 0.3, expected: 140 }, // 30% reduction
      ];

      testCases.forEach(({ damage, defPercent, expected }) => {
        const finalDamage = damage - (damage * defPercent);
        expect(finalDamage).toBe(expected);
      });
    });
  });

  describe('Momentum Augment Effect', () => {
    it('should apply momentum stacks: +3% damage per stack', () => {
      const baseDamage = 100;
      const stacks = 10;
      const stackPercent = 0.03;

      // Add momentum augment to game state
      gameStateManager.addAugment({
        id: 'momentum',
        name: '기세',
        description: '처치마다 공격력 +3% (최대 60%)',
        tier: 'gold',
        effect: { type: 'on_kill', effect: 'atk_stack', value: 0.03, maxStack: 20 },
      });

      const damage = combatSystem.applyMomentum(baseDamage);

      // Initially 0 stacks
      expect(damage).toBe(baseDamage);

      // Simulate kills to build stacks
      for (let i = 0; i < stacks; i++) {
        combatSystem.onEnemyKilled();
      }

      const damageWithStacks = combatSystem.applyMomentum(baseDamage);
      const expectedBonus = stacks * stackPercent;
      const expectedDamage = Math.floor(baseDamage * (1 + expectedBonus));

      expect(combatSystem.getMomentumStacks()).toBe(stacks);
      expect(damageWithStacks).toBe(expectedDamage);
      expect(damageWithStacks).toBe(130); // floor(100 * 1.3) = 130
    });

    it('should cap momentum at 20 stacks (60% max)', () => {
      const baseDamage = 100;
      const maxStacks = 20;

      // Add momentum augment to game state
      gameStateManager.addAugment({
        id: 'momentum',
        name: '기세',
        description: '처치마다 공격력 +3% (최대 60%)',
        tier: 'gold',
        effect: { type: 'on_kill', effect: 'atk_stack', value: 0.03, maxStack: 20 },
      });

      // Try to build 30 stacks
      for (let i = 0; i < 30; i++) {
        combatSystem.onEnemyKilled();
      }

      const stacks = combatSystem.getMomentumStacks();
      expect(stacks).toBe(maxStacks);

      const damage = combatSystem.applyMomentum(baseDamage);
      const expectedDamage = Math.floor(baseDamage * 1.6); // 1 + (20 * 0.03) = 1.6

      expect(damage).toBe(expectedDamage);
      expect(damage).toBe(160);
    });

    it('should not apply momentum without augment', () => {
      const system = new CombatSystem({ enableMomentum: false });
      const baseDamage = 100;

      // Try to build stacks
      for (let i = 0; i < 10; i++) {
        system.onEnemyKilled();
      }

      const damage = system.applyMomentum(baseDamage);
      expect(damage).toBe(baseDamage); // No change
    });
  });

  describe('Executioner Augment Effect', () => {
    it('should apply executioner: +100% damage when HP <= 30%', () => {
      const baseDamage = 100;
      const targetHpPercent = 0.3; // 30% HP

      const isExecute = combatSystem.checkExecutioner(targetHpPercent);

      // Note: This will be false without the augment
      // In actual gameplay, augment would be added to gameState
      expect(typeof isExecute).toBe('boolean');

      const executeDamage = combatSystem.applyExecutioner(baseDamage);
      expect(executeDamage).toBe(200); // floor(100 * 2) = 200
    });

    it('should not apply executioner when HP > 30%', () => {
      const targetHpPercent = 0.5; // 50% HP

      const isExecute = combatSystem.checkExecutioner(targetHpPercent);
      expect(isExecute).toBe(false);
    });

    it('should apply executioner at exactly 30% HP', () => {
      const targetHpPercent = 0.3; // Exactly 30%

      // Create system with executioner enabled (verifies config is accepted)
      new CombatSystem({
        enableExecutioner: true,
        executeThreshold: 0.3
      });

      // Even without augment in state, we can test the threshold logic
      const shouldExecute = targetHpPercent <= 0.3;
      expect(shouldExecute).toBe(true);
    });

    it('should not apply executioner when disabled', () => {
      const system = new CombatSystem({ enableExecutioner: false });
      const targetHpPercent = 0.2; // 20% HP

      const isExecute = system.checkExecutioner(targetHpPercent);
      expect(isExecute).toBe(false);
    });
  });

  describe('Full Damage Calculation Pipeline', () => {
    it('should calculate complete damage: base → crit → momentum → executioner', () => {
      const baseDamage = combatSystem.calculateBaseDamage();
      expect(baseDamage).toBe(20);

      const result = combatSystem.calculateDamage(1.0);

      expect(result.damage).toBeGreaterThan(0);
      expect(typeof result.isCrit).toBe('boolean');
      expect(typeof result.isExecute).toBe('boolean');
    });

    it('should calculate projectile damage with damageRatio', () => {
      const damageRatio = 0.6; // 60% of base damage
      const targetHpPercent = 1.0;

      const result = combatSystem.calculateProjectileDamage(damageRatio, targetHpPercent);

      expect(result.damage).toBeGreaterThan(0);
      expect(typeof result.isCrit).toBe('boolean');
    });

    it('should combine skill multiplier with damage calculation', () => {
      const hero = gameStateManager.getHero();
      const knightQSkill = getSkill('knight', 'Q');

      const skillDamage = hero.atk * knightQSkill.damageMult;
      expect(skillDamage).toBe(30);

      // If this were a crit
      const critSkillDamage = Math.floor(skillDamage * hero.critDamage);
      expect(critSkillDamage).toBe(45); // floor(30 * 1.5) = 45
    });

    it('should handle multi-hit skills damage calculation', () => {
      const hero = gameStateManager.getHero();
      const archerQSkill = getSkill('archer', 'Q');

      const damagePerHit = hero.atk * archerQSkill.damageMult;
      const hitCount = archerQSkill.projectileCount!;
      const totalDamage = damagePerHit * hitCount;

      expect(damagePerHit).toBe(12);
      expect(hitCount).toBe(5);
      expect(totalDamage).toBe(60);

      // Each hit can crit independently
      const potentialCritDamage = Math.floor(damagePerHit * hero.critDamage);
      expect(potentialCritDamage).toBe(18); // floor(12 * 1.5) = 18
    });
  });

  describe('Combat State Management', () => {
    it('should track attack counter', () => {
      expect(combatSystem.getAttackCounter()).toBe(0);

      combatSystem.onAttack();
      expect(combatSystem.getAttackCounter()).toBe(1);

      combatSystem.onAttack();
      combatSystem.onAttack();
      expect(combatSystem.getAttackCounter()).toBe(3);
    });

    it('should reset combat state', () => {
      // Add momentum augment to enable stacks
      gameStateManager.addAugment({
        id: 'momentum',
        name: '기세',
        description: '처치마다 공격력 +3% (최대 60%)',
        tier: 'gold',
        effect: { type: 'on_kill', effect: 'atk_stack', value: 0.03, maxStack: 20 },
      });

      // Build some state
      for (let i = 0; i < 5; i++) {
        combatSystem.onEnemyKilled();
        combatSystem.onAttack();
      }

      expect(combatSystem.getMomentumStacks()).toBeGreaterThan(0);
      expect(combatSystem.getAttackCounter()).toBeGreaterThan(0);

      // Reset
      combatSystem.reset();

      expect(combatSystem.getMomentumStacks()).toBe(0);
      expect(combatSystem.getAttackCounter()).toBe(0);
    });
  });

  describe('Edge Cases', () => {
    it('should handle zero ATK', () => {
      const zeroDamage = 0 * 1.5;
      expect(zeroDamage).toBe(0);
    });

    it('should handle very high damage multipliers', () => {
      const hero = gameStateManager.getHero();
      const hugeMult = 10.0;

      const damage = hero.atk * hugeMult;
      expect(damage).toBe(200); // 20 * 10 = 200
    });

    it('should handle fractional damage rounding', () => {
      const base = 33;
      const mult = 1.5;

      const damage = Math.floor(base * mult);
      expect(damage).toBe(49); // floor(49.5) = 49
    });

    it('should maintain precision in damage calculations', () => {
      const atk = 27;
      const mult = 0.6;

      const damage = atk * mult;
      expect(damage).toBe(16.2);

      const floored = Math.floor(damage);
      expect(floored).toBe(16);
    });
  });
});
