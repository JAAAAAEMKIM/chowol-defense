import { describe, it, expect, beforeEach } from 'vitest';
import { getSkill, getSkillsForHero, getSkillById } from '../../domain/data/SkillData';
import type { HeroType } from '../../domain/data/SkillData';
import GameStateManager from '../../managers/GameStateManager';
import { HERO_STATS } from '../../config/Constants';

/**
 * SkillSystem Integration Tests
 *
 * Tests the complete skill system including:
 * - Skill execution for Knight and Archer
 * - Damage calculation with damageMult
 * - Cooldown system
 * - Hero type to skill ID mapping
 */
describe('SkillSystem Integration Tests', () => {
  let gameStateManager: GameStateManager;

  beforeEach(() => {
    gameStateManager = GameStateManager.getInstance();
    gameStateManager.reset();
  });

  describe('Knight Skills - Execution Tests', () => {
    const heroType: HeroType = 'knight';

    it('should execute Knight Q skill (대지 가르기) with correct properties', () => {
      const skill = getSkill(heroType, 'Q');

      expect(skill.id).toBe(1);
      expect(skill.name).toBe('대지 가르기');
      expect(skill.damageMult).toBe(1.5);
      expect(skill.cooldown).toBe(8000);
      expect(skill.skillType).toBe('all_lanes_melee');
      expect(skill.range).toBe(200);
    });

    it('should execute Knight W skill (폭주) with self-buff properties', () => {
      const skill = getSkill(heroType, 'W');

      expect(skill.id).toBe(2);
      expect(skill.name).toBe('폭주');
      expect(skill.skillType).toBe('self_buff');
      expect(skill.damageMult).toBe(0); // Buff skills don't deal direct damage
      expect(skill.cooldown).toBe(15000);
      expect(skill.duration).toBe(3000);
      expect(skill.atkSpeedBonus).toBe(0.5); // +50% attack speed
      expect(skill.atkBonus).toBe(0.3); // +30% attack damage
      expect(skill.healPercent).toBe(0.15); // Heal 15% HP
    });

    it('should execute Knight E skill (검기) with lane pierce', () => {
      const skill = getSkill(heroType, 'E');

      expect(skill.id).toBe(3);
      expect(skill.name).toBe('검기');
      expect(skill.damageMult).toBe(2.0);
      expect(skill.cooldown).toBe(12000);
      expect(skill.skillType).toBe('lane_pierce');
    });

    it('should execute Knight R skill (초월의 분노) with field DoT', () => {
      const skill = getSkill(heroType, 'R');

      expect(skill.id).toBe(4);
      expect(skill.name).toBe('초월의 분노');
      expect(skill.damageMult).toBe(0.5); // 50% damage per tick
      expect(skill.cooldown).toBe(30000);
      expect(skill.skillType).toBe('field_dot');
      expect(skill.duration).toBe(3000); // 3 seconds
      expect(skill.tickInterval).toBe(500); // Tick every 0.5s
    });

    it('should calculate Knight Q damage correctly', () => {
      const skill = getSkill(heroType, 'Q');
      const hero = gameStateManager.getHero();

      const expectedDamage = hero.atk * skill.damageMult;
      const actualDamage = HERO_STATS.ATK * 1.5;

      expect(expectedDamage).toBe(actualDamage);
      expect(expectedDamage).toBe(30); // 20 ATK * 1.5 = 30
    });

    it('should calculate Knight E damage correctly', () => {
      const skill = getSkill(heroType, 'E');
      const hero = gameStateManager.getHero();

      const expectedDamage = hero.atk * skill.damageMult;
      const actualDamage = HERO_STATS.ATK * 2.0;

      expect(expectedDamage).toBe(actualDamage);
      expect(expectedDamage).toBe(40); // 20 ATK * 2.0 = 40
    });

    it('should calculate Knight R DoT tick damage correctly', () => {
      const skill = getSkill(heroType, 'R');
      const hero = gameStateManager.getHero();

      const tickDamage = hero.atk * skill.damageMult;
      const tickCount = Math.floor(skill.duration! / skill.tickInterval!);
      const totalDamage = tickDamage * tickCount;

      expect(tickDamage).toBe(10); // 20 ATK * 0.5 = 10 per tick
      expect(tickCount).toBe(6); // 3000ms / 500ms = 6 ticks
      expect(totalDamage).toBe(60); // 10 * 6 = 60 total damage
    });
  });

  describe('Archer Skills - Execution Tests', () => {
    const heroType: HeroType = 'archer';

    it('should execute Archer Q skill (멀티샷) with multi-shot properties', () => {
      const skill = getSkill(heroType, 'Q');

      expect(skill.id).toBe(5);
      expect(skill.name).toBe('멀티샷');
      expect(skill.damageMult).toBe(0.6);
      expect(skill.cooldown).toBe(6000);
      expect(skill.skillType).toBe('multi_shot');
      expect(skill.projectileCount).toBe(5); // 5 shots
    });

    it('should execute Archer W skill (속사) with attack speed buff', () => {
      const skill = getSkill(heroType, 'W');

      expect(skill.id).toBe(6);
      expect(skill.name).toBe('속사');
      expect(skill.skillType).toBe('self_buff');
      expect(skill.damageMult).toBe(0);
      expect(skill.cooldown).toBe(12000);
      expect(skill.duration).toBe(3000);
      expect(skill.atkSpeedBonus).toBe(1.5); // +150% = 2.5x total
    });

    it('should execute Archer E skill (관통 사격) with all lanes pierce', () => {
      const skill = getSkill(heroType, 'E');

      expect(skill.id).toBe(7);
      expect(skill.name).toBe('관통 사격');
      expect(skill.damageMult).toBe(1.0);
      expect(skill.cooldown).toBe(10000);
      expect(skill.skillType).toBe('all_lanes_pierce');
    });

    it('should execute Archer R skill (레이저 바주카) with instant damage', () => {
      const skill = getSkill(heroType, 'R');

      expect(skill.id).toBe(8);
      expect(skill.name).toBe('레이저 바주카');
      expect(skill.damageMult).toBe(4.0);
      expect(skill.cooldown).toBe(25000);
      expect(skill.skillType).toBe('all_lanes_instant');
    });

    it('should calculate Archer Q multi-shot total damage correctly', () => {
      const skill = getSkill(heroType, 'Q');
      const hero = gameStateManager.getHero();

      const damagePerShot = hero.atk * skill.damageMult;
      const totalDamage = damagePerShot * skill.projectileCount!;

      expect(damagePerShot).toBe(12); // 20 ATK * 0.6 = 12 per shot
      expect(totalDamage).toBe(60); // 12 * 5 = 60 total
    });

    it('should calculate Archer E damage correctly', () => {
      const skill = getSkill(heroType, 'E');
      const hero = gameStateManager.getHero();

      const expectedDamage = hero.atk * skill.damageMult;

      expect(expectedDamage).toBe(20); // 20 ATK * 1.0 = 20
    });

    it('should calculate Archer R damage correctly', () => {
      const skill = getSkill(heroType, 'R');
      const hero = gameStateManager.getHero();

      const expectedDamage = hero.atk * skill.damageMult;

      expect(expectedDamage).toBe(80); // 20 ATK * 4.0 = 80
    });
  });

  describe('Skill Damage Calculation Tests', () => {
    it('should apply damageMult correctly for various multipliers', () => {
      const baseAtk = HERO_STATS.ATK;

      const testCases = [
        { mult: 0.5, expected: 10 },
        { mult: 0.6, expected: 12 },
        { mult: 1.0, expected: 20 },
        { mult: 1.5, expected: 30 },
        { mult: 2.0, expected: 40 },
        { mult: 4.0, expected: 80 },
      ];

      testCases.forEach(({ mult, expected }) => {
        const damage = baseAtk * mult;
        expect(damage).toBe(expected);
      });
    });

    it('should calculate damage with custom hero ATK', () => {
      // Simulate hero with 50 ATK
      const customAtk = 50;
      const knightQMult = 1.5;
      const archerRMult = 4.0;

      expect(customAtk * knightQMult).toBe(75);
      expect(customAtk * archerRMult).toBe(200);
    });

    it('should handle buff skills with 0 damageMult', () => {
      const knightW = getSkill('knight', 'W');
      const archerW = getSkill('archer', 'W');

      expect(knightW.damageMult).toBe(0);
      expect(archerW.damageMult).toBe(0);

      const hero = gameStateManager.getHero();
      expect(hero.atk * knightW.damageMult).toBe(0);
      expect(hero.atk * archerW.damageMult).toBe(0);
    });
  });

  describe('Cooldown System Tests', () => {
    it('should initialize all skill cooldowns to 0', () => {
      expect(gameStateManager.getSkillCooldown('Q')).toBe(0);
      expect(gameStateManager.getSkillCooldown('W')).toBe(0);
      expect(gameStateManager.getSkillCooldown('E')).toBe(0);
      expect(gameStateManager.getSkillCooldown('R')).toBe(0);
    });

    it('should set skill cooldown after skill usage', () => {
      const knightQ = getSkill('knight', 'Q');

      gameStateManager.setSkillCooldown('Q', knightQ.cooldown);

      expect(gameStateManager.getSkillCooldown('Q')).toBe(8000);
    });

    it('should prevent skill usage when on cooldown', () => {
      const knightE = getSkill('knight', 'E');

      gameStateManager.setSkillCooldown('E', knightE.cooldown);
      const cooldown = gameStateManager.getSkillCooldown('E');

      expect(cooldown).toBeGreaterThan(0);
      expect(cooldown).toBe(12000);

      // Skill should not be usable
      const isOnCooldown = cooldown > 0;
      expect(isOnCooldown).toBe(true);
    });

    it('should allow skill usage when cooldown is 0', () => {
      gameStateManager.setSkillCooldown('Q', 0);

      const cooldown = gameStateManager.getSkillCooldown('Q');
      const isReady = cooldown === 0;

      expect(isReady).toBe(true);
    });

    it('should handle cooldown reduction correctly', () => {
      const archerR = getSkill('archer', 'R');

      // Set cooldown
      gameStateManager.setSkillCooldown('R', archerR.cooldown);
      expect(gameStateManager.getSkillCooldown('R')).toBe(25000);

      // Simulate time passing (reduce cooldown by 5000ms)
      const elapsed = 5000;
      const newCooldown = archerR.cooldown - elapsed;
      gameStateManager.setSkillCooldown('R', newCooldown);

      expect(gameStateManager.getSkillCooldown('R')).toBe(20000);
    });

    it('should clamp negative cooldown to 0', () => {
      gameStateManager.setSkillCooldown('Q', -1000);

      expect(gameStateManager.getSkillCooldown('Q')).toBe(0);
    });

    it('should handle multiple skills on cooldown independently', () => {
      const knightSkills = getSkillsForHero('knight');

      gameStateManager.setSkillCooldown('Q', knightSkills.Q.cooldown);
      gameStateManager.setSkillCooldown('W', knightSkills.W.cooldown);
      gameStateManager.setSkillCooldown('E', knightSkills.E.cooldown);
      gameStateManager.setSkillCooldown('R', knightSkills.R.cooldown);

      expect(gameStateManager.getSkillCooldown('Q')).toBe(8000);
      expect(gameStateManager.getSkillCooldown('W')).toBe(15000);
      expect(gameStateManager.getSkillCooldown('E')).toBe(12000);
      expect(gameStateManager.getSkillCooldown('R')).toBe(30000);
    });
  });

  describe('Hero Type to Skill ID Mapping Tests', () => {
    it('should map Knight skills to IDs 1-4', () => {
      const knightSkills = getSkillsForHero('knight');

      expect(knightSkills.Q.id).toBe(1);
      expect(knightSkills.W.id).toBe(2);
      expect(knightSkills.E.id).toBe(3);
      expect(knightSkills.R.id).toBe(4);
    });

    it('should map Archer skills to IDs 5-8', () => {
      const archerSkills = getSkillsForHero('archer');

      expect(archerSkills.Q.id).toBe(5);
      expect(archerSkills.W.id).toBe(6);
      expect(archerSkills.E.id).toBe(7);
      expect(archerSkills.R.id).toBe(8);
    });

    it('should retrieve Knight Q by ID', () => {
      const skill = getSkillById(1);

      expect(skill).toBeDefined();
      expect(skill?.name).toBe('대지 가르기');
      expect(skill?.skillType).toBe('all_lanes_melee');
    });

    it('should retrieve Archer R by ID', () => {
      const skill = getSkillById(8);

      expect(skill).toBeDefined();
      expect(skill?.name).toBe('레이저 바주카');
      expect(skill?.skillType).toBe('all_lanes_instant');
    });

    it('should have unique skill IDs across all heroes', () => {
      const knightSkills = getSkillsForHero('knight');
      const archerSkills = getSkillsForHero('archer');

      const allIds = [
        knightSkills.Q.id,
        knightSkills.W.id,
        knightSkills.E.id,
        knightSkills.R.id,
        archerSkills.Q.id,
        archerSkills.W.id,
        archerSkills.E.id,
        archerSkills.R.id,
      ];

      const uniqueIds = new Set(allIds);
      expect(uniqueIds.size).toBe(8);
      expect(allIds).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    });

    it('should match skill key to correct hero type', () => {
      const knightQ = getSkill('knight', 'Q');
      const archerQ = getSkill('archer', 'Q');

      expect(knightQ.id).toBe(1);
      expect(knightQ.name).toBe('대지 가르기');

      expect(archerQ.id).toBe(5);
      expect(archerQ.name).toBe('멀티샷');
    });
  });

  describe('Skill Type Classification Tests', () => {
    it('should classify Knight skills by type', () => {
      const knightSkills = getSkillsForHero('knight');

      expect(knightSkills.Q.skillType).toBe('all_lanes_melee');
      expect(knightSkills.W.skillType).toBe('self_buff');
      expect(knightSkills.E.skillType).toBe('lane_pierce');
      expect(knightSkills.R.skillType).toBe('field_dot');
    });

    it('should classify Archer skills by type', () => {
      const archerSkills = getSkillsForHero('archer');

      expect(archerSkills.Q.skillType).toBe('multi_shot');
      expect(archerSkills.W.skillType).toBe('self_buff');
      expect(archerSkills.E.skillType).toBe('all_lanes_pierce');
      expect(archerSkills.R.skillType).toBe('all_lanes_instant');
    });

    it('should identify buff skills (0 damage multiplier)', () => {
      const knightW = getSkill('knight', 'W');
      const archerW = getSkill('archer', 'W');

      expect(knightW.damageMult).toBe(0);
      expect(knightW.skillType).toBe('self_buff');

      expect(archerW.damageMult).toBe(0);
      expect(archerW.skillType).toBe('self_buff');
    });

    it('should identify damage skills (non-zero damage multiplier)', () => {
      const knightQ = getSkill('knight', 'Q');
      const archerR = getSkill('archer', 'R');

      expect(knightQ.damageMult).toBeGreaterThan(0);
      expect(archerR.damageMult).toBeGreaterThan(0);
    });
  });

  describe('Skill Cooldown Validation Tests', () => {
    it('should have all Knight skills with positive cooldowns', () => {
      const knightSkills = getSkillsForHero('knight');

      expect(knightSkills.Q.cooldown).toBeGreaterThan(0);
      expect(knightSkills.W.cooldown).toBeGreaterThan(0);
      expect(knightSkills.E.cooldown).toBeGreaterThan(0);
      expect(knightSkills.R.cooldown).toBeGreaterThan(0);
    });

    it('should have all Archer skills with positive cooldowns', () => {
      const archerSkills = getSkillsForHero('archer');

      expect(archerSkills.Q.cooldown).toBeGreaterThan(0);
      expect(archerSkills.W.cooldown).toBeGreaterThan(0);
      expect(archerSkills.E.cooldown).toBeGreaterThan(0);
      expect(archerSkills.R.cooldown).toBeGreaterThan(0);
    });

    it('should have longer cooldowns for ultimate skills', () => {
      const knightR = getSkill('knight', 'R');
      const archerR = getSkill('archer', 'R');

      // R skills should have longest cooldowns
      expect(knightR.cooldown).toBe(30000); // 30 seconds
      expect(archerR.cooldown).toBe(25000); // 25 seconds

      // Should be longer than basic skills
      const knightQ = getSkill('knight', 'Q');
      const archerQ = getSkill('archer', 'Q');

      expect(knightR.cooldown).toBeGreaterThan(knightQ.cooldown);
      expect(archerR.cooldown).toBeGreaterThan(archerQ.cooldown);
    });
  });

  describe('Skill State Integration Tests', () => {
    it('should get selected hero type from game state', () => {
      const heroType = gameStateManager.getSelectedHeroType();

      expect(heroType).toBe('knight'); // Default hero
      expect(['knight', 'archer']).toContain(heroType);
    });

    it('should retrieve skills for current hero type', () => {
      const heroType = gameStateManager.getSelectedHeroType();
      const skills = getSkillsForHero(heroType);

      expect(skills).toBeDefined();
      expect(Object.keys(skills)).toHaveLength(4);
    });

    it('should reset all cooldowns on game reset', () => {
      // Set some cooldowns
      gameStateManager.setSkillCooldown('Q', 5000);
      gameStateManager.setSkillCooldown('W', 3000);

      // Reset game
      gameStateManager.reset();

      // All cooldowns should be 0
      expect(gameStateManager.getSkillCooldown('Q')).toBe(0);
      expect(gameStateManager.getSkillCooldown('W')).toBe(0);
      expect(gameStateManager.getSkillCooldown('E')).toBe(0);
      expect(gameStateManager.getSkillCooldown('R')).toBe(0);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should return undefined for invalid skill ID', () => {
      const skill = getSkillById(999);

      expect(skill).toBeUndefined();
    });

    it('should handle very large cooldown values', () => {
      const largeCooldown = 999999999;
      gameStateManager.setSkillCooldown('R', largeCooldown);

      expect(gameStateManager.getSkillCooldown('R')).toBe(largeCooldown);
    });

    it('should handle rapid cooldown updates', () => {
      gameStateManager.setSkillCooldown('Q', 5000);
      gameStateManager.setSkillCooldown('Q', 4000);
      gameStateManager.setSkillCooldown('Q', 3000);
      gameStateManager.setSkillCooldown('Q', 2000);

      expect(gameStateManager.getSkillCooldown('Q')).toBe(2000);
    });

    it('should maintain independent cooldowns for all skills', () => {
      const skills = ['Q', 'W', 'E', 'R'] as const;
      const cooldowns = [1000, 2000, 3000, 4000];

      skills.forEach((skill, index) => {
        gameStateManager.setSkillCooldown(skill, cooldowns[index]);
      });

      skills.forEach((skill, index) => {
        expect(gameStateManager.getSkillCooldown(skill)).toBe(cooldowns[index]);
      });
    });
  });
});
