import { describe, it, expect } from 'vitest';
import { getSkillsForHero, getSkill, getSkillById } from '../../domain/data/SkillData';
import type { SkillKey } from '../../domain/data/SkillData';

describe('SkillData', () => {
  describe('getSkillsForHero', () => {
    it('should return 4 skills (Q, W, E, R) for knight', () => {
      const skills = getSkillsForHero('knight');

      expect(skills).toBeDefined();
      expect(Object.keys(skills)).toHaveLength(4);
      expect(skills.Q).toBeDefined();
      expect(skills.W).toBeDefined();
      expect(skills.E).toBeDefined();
      expect(skills.R).toBeDefined();
    });

    it('should return 4 skills (Q, W, E, R) for archer', () => {
      const skills = getSkillsForHero('archer');

      expect(skills).toBeDefined();
      expect(Object.keys(skills)).toHaveLength(4);
      expect(skills.Q).toBeDefined();
      expect(skills.W).toBeDefined();
      expect(skills.E).toBeDefined();
      expect(skills.R).toBeDefined();
    });

    it('should return knight Q skill with correct properties', () => {
      const skills = getSkillsForHero('knight');

      expect(skills.Q.id).toBe(1);
      expect(skills.Q.name).toBe('대지 가르기');
      expect(skills.Q.description).toBe('모든 레인의 근접 범위 적에게 강력한 일격');
      expect(skills.Q.damageMult).toBe(1.5);
      expect(skills.Q.cooldown).toBe(8000);
      expect(skills.Q.skillType).toBe('all_lanes_melee');
      expect(skills.Q.range).toBe(200);
    });

    it('should return knight W skill with correct buff properties', () => {
      const skills = getSkillsForHero('knight');

      expect(skills.W.id).toBe(2);
      expect(skills.W.name).toBe('폭주');
      expect(skills.W.skillType).toBe('self_buff');
      expect(skills.W.duration).toBe(3000);
      expect(skills.W.atkSpeedBonus).toBe(0.5);
      expect(skills.W.atkBonus).toBe(0.3);
      expect(skills.W.healPercent).toBe(0.15);
    });

    it('should return archer Q skill with correct multi-shot properties', () => {
      const skills = getSkillsForHero('archer');

      expect(skills.Q.id).toBe(5);
      expect(skills.Q.name).toBe('멀티샷');
      expect(skills.Q.skillType).toBe('multi_shot');
      expect(skills.Q.projectileCount).toBe(5);
      expect(skills.Q.damageMult).toBe(0.6);
    });

    it('should return archer R skill with correct ultimate properties', () => {
      const skills = getSkillsForHero('archer');

      expect(skills.R.id).toBe(8);
      expect(skills.R.name).toBe('레이저 바주카');
      expect(skills.R.skillType).toBe('all_lanes_instant');
      expect(skills.R.damageMult).toBe(4.0);
      expect(skills.R.cooldown).toBe(25000);
    });
  });

  describe('getSkill', () => {
    it('should return correct knight Q skill', () => {
      const skill = getSkill('knight', 'Q');

      expect(skill.id).toBe(1);
      expect(skill.name).toBe('대지 가르기');
      expect(skill.skillType).toBe('all_lanes_melee');
    });

    it('should return correct knight W skill', () => {
      const skill = getSkill('knight', 'W');

      expect(skill.id).toBe(2);
      expect(skill.name).toBe('폭주');
      expect(skill.skillType).toBe('self_buff');
    });

    it('should return correct knight E skill', () => {
      const skill = getSkill('knight', 'E');

      expect(skill.id).toBe(3);
      expect(skill.name).toBe('검기');
      expect(skill.skillType).toBe('lane_pierce');
    });

    it('should return correct knight R skill', () => {
      const skill = getSkill('knight', 'R');

      expect(skill.id).toBe(4);
      expect(skill.name).toBe('초월의 분노');
      expect(skill.skillType).toBe('field_dot');
    });

    it('should return correct archer Q skill', () => {
      const skill = getSkill('archer', 'Q');

      expect(skill.id).toBe(5);
      expect(skill.name).toBe('멀티샷');
      expect(skill.skillType).toBe('multi_shot');
    });

    it('should return correct archer W skill', () => {
      const skill = getSkill('archer', 'W');

      expect(skill.id).toBe(6);
      expect(skill.name).toBe('속사');
      expect(skill.skillType).toBe('self_buff');
    });

    it('should return correct archer E skill', () => {
      const skill = getSkill('archer', 'E');

      expect(skill.id).toBe(7);
      expect(skill.name).toBe('관통 사격');
      expect(skill.skillType).toBe('all_lanes_pierce');
    });

    it('should return correct archer R skill', () => {
      const skill = getSkill('archer', 'R');

      expect(skill.id).toBe(8);
      expect(skill.name).toBe('레이저 바주카');
      expect(skill.skillType).toBe('all_lanes_instant');
    });

    it('should return skill with all required properties', () => {
      const skill = getSkill('knight', 'Q');

      expect(skill).toHaveProperty('id');
      expect(skill).toHaveProperty('name');
      expect(skill).toHaveProperty('description');
      expect(skill).toHaveProperty('damageMult');
      expect(skill).toHaveProperty('cooldown');
      expect(skill).toHaveProperty('skillType');
    });
  });

  describe('getSkillById', () => {
    it('should return knight Q skill by ID 1', () => {
      const skill = getSkillById(1);

      expect(skill).toBeDefined();
      expect(skill?.id).toBe(1);
      expect(skill?.name).toBe('대지 가르기');
    });

    it('should return knight W skill by ID 2', () => {
      const skill = getSkillById(2);

      expect(skill).toBeDefined();
      expect(skill?.id).toBe(2);
      expect(skill?.name).toBe('폭주');
    });

    it('should return knight E skill by ID 3', () => {
      const skill = getSkillById(3);

      expect(skill).toBeDefined();
      expect(skill?.id).toBe(3);
      expect(skill?.name).toBe('검기');
    });

    it('should return knight R skill by ID 4', () => {
      const skill = getSkillById(4);

      expect(skill).toBeDefined();
      expect(skill?.id).toBe(4);
      expect(skill?.name).toBe('초월의 분노');
    });

    it('should return archer Q skill by ID 5', () => {
      const skill = getSkillById(5);

      expect(skill).toBeDefined();
      expect(skill?.id).toBe(5);
      expect(skill?.name).toBe('멀티샷');
    });

    it('should return archer W skill by ID 6', () => {
      const skill = getSkillById(6);

      expect(skill).toBeDefined();
      expect(skill?.id).toBe(6);
      expect(skill?.name).toBe('속사');
    });

    it('should return archer E skill by ID 7', () => {
      const skill = getSkillById(7);

      expect(skill).toBeDefined();
      expect(skill?.id).toBe(7);
      expect(skill?.name).toBe('관통 사격');
    });

    it('should return archer R skill by ID 8', () => {
      const skill = getSkillById(8);

      expect(skill).toBeDefined();
      expect(skill?.id).toBe(8);
      expect(skill?.name).toBe('레이저 바주카');
    });

    it('should return undefined for non-existent skill ID', () => {
      const skill = getSkillById(999);

      expect(skill).toBeUndefined();
    });

    it('should return undefined for negative skill ID', () => {
      const skill = getSkillById(-1);

      expect(skill).toBeUndefined();
    });

    it('should return undefined for zero skill ID', () => {
      const skill = getSkillById(0);

      expect(skill).toBeUndefined();
    });

    it('should return skill with correct skill type for each ID', () => {
      const skill1 = getSkillById(1);
      const skill2 = getSkillById(2);
      const skill5 = getSkillById(5);
      const skill8 = getSkillById(8);

      expect(skill1?.skillType).toBe('all_lanes_melee');
      expect(skill2?.skillType).toBe('self_buff');
      expect(skill5?.skillType).toBe('multi_shot');
      expect(skill8?.skillType).toBe('all_lanes_instant');
    });
  });

  describe('Skill data integrity', () => {
    it('should have unique IDs across all skills', () => {
      const allIds: number[] = [];

      const knightSkills = getSkillsForHero('knight');
      const archerSkills = getSkillsForHero('archer');

      (['Q', 'W', 'E', 'R'] as SkillKey[]).forEach(key => {
        allIds.push(knightSkills[key].id);
        allIds.push(archerSkills[key].id);
      });

      const uniqueIds = new Set(allIds);
      expect(uniqueIds.size).toBe(allIds.length);
    });

    it('should have knight IDs from 1-4 and archer IDs from 5-8', () => {
      const knightSkills = getSkillsForHero('knight');
      const archerSkills = getSkillsForHero('archer');

      const knightIds = [knightSkills.Q.id, knightSkills.W.id, knightSkills.E.id, knightSkills.R.id];
      const archerIds = [archerSkills.Q.id, archerSkills.W.id, archerSkills.E.id, archerSkills.R.id];

      expect(knightIds).toEqual([1, 2, 3, 4]);
      expect(archerIds).toEqual([5, 6, 7, 8]);
    });

    it('should have all skills with positive cooldowns', () => {
      const knightSkills = getSkillsForHero('knight');
      const archerSkills = getSkillsForHero('archer');

      (['Q', 'W', 'E', 'R'] as SkillKey[]).forEach(key => {
        expect(knightSkills[key].cooldown).toBeGreaterThan(0);
        expect(archerSkills[key].cooldown).toBeGreaterThan(0);
      });
    });

    it('should have all skills with non-negative damage multipliers', () => {
      const knightSkills = getSkillsForHero('knight');
      const archerSkills = getSkillsForHero('archer');

      (['Q', 'W', 'E', 'R'] as SkillKey[]).forEach(key => {
        expect(knightSkills[key].damageMult).toBeGreaterThanOrEqual(0);
        expect(archerSkills[key].damageMult).toBeGreaterThanOrEqual(0);
      });
    });
  });
});
