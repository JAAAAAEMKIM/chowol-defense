import type { ISkill, SkillContext, SkillResult } from './ISkill';
import type { GameEvent } from '../services/GameController';

export class ArcherRSkill implements ISkill {
  readonly skillType = 'all_lanes_instant';
  readonly effectKey = 'archer_r';

  execute(context: SkillContext): SkillResult {
    const events: GameEvent[] = [];
    let totalDamage = 0;

    for (const [eid, entry] of context.enemies) {
      entry.model.takeDamage(context.damage);
      totalDamage += context.damage;
      events.push({
        type: 'enemy_damaged', enemyId: eid, damage: context.damage,
        isCrit: false, remainingHp: entry.model.getHp(),
      });
      if (!entry.model.isAlive()) context.onKill(entry.model, events);
    }
    return { events, totalDamage };
  }
}
