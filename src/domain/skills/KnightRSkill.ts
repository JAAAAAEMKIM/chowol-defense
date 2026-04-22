import type { ISkill, SkillContext, SkillResult } from './ISkill';
import type { GameEvent } from '../services/GameController';

export class KnightRSkill implements ISkill {
  readonly skillType = 'field_dot';
  readonly effectKey = 'knight_r';

  execute(context: SkillContext): SkillResult {
    const events: GameEvent[] = [];
    let totalDamage = 0;

    for (const [eid, entry] of context.enemies) {
      const dot = Math.floor(context.damage / 6);
      entry.model.takeDamage(dot);
      totalDamage += dot;
      events.push({
        type: 'enemy_damaged', enemyId: eid, damage: dot,
        isCrit: false, remainingHp: entry.model.getHp(),
      });
      if (!entry.model.isAlive()) context.onKill(entry.model, events);
    }
    return { events, totalDamage };
  }
}
