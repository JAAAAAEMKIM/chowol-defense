// Skill Data - Hero-specific skill definitions

import type { SkillConfig } from '../../types/GameTypes';
import type { HeroType, SkillKey } from '../interfaces/types';

export type { HeroType, SkillKey };

// Knight Skills
const KNIGHT_SKILLS: Record<SkillKey, SkillConfig> = {
  Q: {
    id: 1,
    name: '대지 가르기',
    description: '모든 레인의 근접 범위 적에게 강력한 일격',
    damageMult: 1.5,
    cooldown: 8000,
    skillType: 'all_lanes_melee',
    range: 500,  // 영웅 위치에서 500px 범위 (화면 절반)
  },
  W: {
    id: 2,
    name: '폭주',
    description: '3초간 공속+50%, 공격력+30%, 체력 15% 회복',
    damageMult: 0,
    cooldown: 15000,
    skillType: 'self_buff',
    duration: 3000,
    atkSpeedBonus: 0.5,
    atkBonus: 0.3,
    healPercent: 0.15,
  },
  E: {
    id: 3,
    name: '검기',
    description: '한 레인 전체를 관통하는 강력한 일격',
    damageMult: 2.0,
    cooldown: 12000,
    skillType: 'lane_pierce',
  },
  R: {
    id: 4,
    name: '초월의 분노',
    description: '필드 전체에 지속 피해 (3초간 초당 ATK*0.5)',
    damageMult: 0.5,
    cooldown: 30000,
    skillType: 'field_dot',
    duration: 3000,
    tickInterval: 500,
    unlockLevel: 6,
  },
};

// Archer Skills
const ARCHER_SKILLS: Record<SkillKey, SkillConfig> = {
  Q: {
    id: 5,
    name: '멀티샷',
    description: '가장 가까운 적에게 5발 연속 발사',
    damageMult: 0.6,
    cooldown: 6000,
    skillType: 'multi_shot',
    projectileCount: 5,
  },
  W: {
    id: 6,
    name: '속사',
    description: '3초간 공격속도 2.5배 증가',
    damageMult: 0,
    cooldown: 12000,
    skillType: 'self_buff',
    duration: 3000,
    atkSpeedBonus: 1.5, // +150% = 2.5x total
  },
  E: {
    id: 7,
    name: '관통 사격',
    description: '모든 레인에 관통형 투사체 발사',
    damageMult: 1.0,
    cooldown: 10000,
    skillType: 'all_lanes_pierce',
  },
  R: {
    id: 8,
    name: '레이저 바주카',
    description: '모든 레인을 쓸어버리는 강력한 일격',
    damageMult: 4.0,
    cooldown: 25000,
    skillType: 'all_lanes_instant',
    unlockLevel: 6,
  },
};

const HERO_SKILLS: Record<HeroType, Record<SkillKey, SkillConfig>> = {
  knight: KNIGHT_SKILLS,
  archer: ARCHER_SKILLS,
};

/**
 * Get all 4 skills for a specific hero type
 */
export function getSkillsForHero(heroType: HeroType): Record<SkillKey, SkillConfig> {
  return HERO_SKILLS[heroType];
}

/**
 * Get a specific skill by hero type and key
 */
export function getSkill(heroType: HeroType, key: SkillKey): SkillConfig {
  return HERO_SKILLS[heroType][key];
}

/**
 * Get the level at which a skill unlocks (defaults to 1)
 */
export function getSkillUnlockLevel(heroType: HeroType, key: SkillKey): number {
  const skills = HERO_SKILLS[heroType];
  return skills[key].unlockLevel ?? 1;
}

/**
 * Get skill by ID (for backwards compatibility)
 */
export function getSkillById(id: number): SkillConfig | undefined {
  for (const heroType of Object.keys(HERO_SKILLS) as HeroType[]) {
    for (const key of Object.keys(HERO_SKILLS[heroType]) as SkillKey[]) {
      const skill = HERO_SKILLS[heroType][key];
      if (skill.id === id) {
        return skill;
      }
    }
  }
  return undefined;
}
