// Skill Data - Skill definitions

import type { SkillConfig } from '../types/GameTypes';
import { SKILL_DATA } from '../config/Constants';

export const SKILLS: SkillConfig[] = [
  {
    id: 1,
    name: SKILL_DATA.SKILL_1.NAME,
    damageMult: SKILL_DATA.SKILL_1.DAMAGE_MULT,
    cooldown: SKILL_DATA.SKILL_1.COOLDOWN,
    skillType: 'single',
  },
  {
    id: 2,
    name: SKILL_DATA.SKILL_2.NAME,
    damageMult: SKILL_DATA.SKILL_2.DAMAGE_MULT,
    cooldown: SKILL_DATA.SKILL_2.COOLDOWN,
    slow: SKILL_DATA.SKILL_2.SLOW,
    slowDuration: SKILL_DATA.SKILL_2.SLOW_DURATION,
    skillType: 'gate_area',
    gateRange: SKILL_DATA.SKILL_2.GATE_RANGE,
  },
  {
    id: 3,
    name: SKILL_DATA.SKILL_3.NAME,
    damageMult: SKILL_DATA.SKILL_3.DAMAGE_MULT,
    cooldown: SKILL_DATA.SKILL_3.COOLDOWN,
    freezeDuration: SKILL_DATA.SKILL_3.FREEZE_DURATION,
    skillType: 'lane_wide',
  },
];

export function getSkillById(id: number): SkillConfig | undefined {
  return SKILLS.find((skill) => skill.id === id);
}
