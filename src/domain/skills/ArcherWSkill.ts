import type { ISkill, SkillContext, SkillResult } from './ISkill';
import type { SkillConfig } from '../../types/GameTypes';

export class ArcherWSkill implements ISkill {
  readonly skillType = 'self_buff';
  readonly effectKey = 'archer_w';

  constructor(private skillConfig: SkillConfig) {}

  execute(context: SkillContext): SkillResult {
    const skill = this.skillConfig;
    context.hero.addBuff({
      id: `skill_W_${context.elapsedMs}`,
      remainingMs: skill.duration || 3000,
      effects: [
        ...(skill.atkSpeedBonus ? [{ stat: 'atkSpeed', value: skill.atkSpeedBonus, isMultiplier: true }] : []),
        ...(skill.atkBonus ? [{ stat: 'atk', value: skill.atkBonus, isMultiplier: true }] : []),
      ],
    });
    return { events: [], totalDamage: 0 };
  }
}
