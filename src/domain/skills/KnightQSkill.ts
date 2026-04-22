import type { ISkill, SkillContext, SkillResult } from './ISkill';
import type { GameEvent } from '../services/GameController';

export class KnightQSkill implements ISkill {
  readonly skillType = 'all_lanes_melee';
  readonly effectKey = 'knight_q';

  constructor(private range: number = 500) {}

  execute(context: SkillContext): SkillResult {
    const events: GameEvent[] = [];
    let totalDamage = 0;
    const effectiveRange = this.range || context.heroRange;

    for (const [eid, entry] of context.enemies) {
      const dist = Math.abs(entry.model.getPosition().x - context.heroX);
      if (dist <= effectiveRange) {
        entry.model.takeDamage(context.damage);
        totalDamage += context.damage;
        events.push({
          type: 'enemy_damaged', enemyId: eid, damage: context.damage,
          isCrit: false, remainingHp: entry.model.getHp(),
        });
        if (!entry.model.isAlive()) context.onKill(entry.model, events);
      }
    }
    return { events, totalDamage };
  }
}
