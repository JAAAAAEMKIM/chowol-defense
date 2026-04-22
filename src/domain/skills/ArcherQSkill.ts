import type { ISkill, SkillContext, SkillResult } from './ISkill';
import type { GameEvent } from '../services/GameController';

export class ArcherQSkill implements ISkill {
  readonly skillType = 'multi_shot';
  readonly effectKey = 'archer_q';

  constructor(private projectileCount: number = 5) {}

  execute(context: SkillContext): SkillResult {
    const events: GameEvent[] = [];
    let totalDamage = 0;

    for (const [eid, entry] of context.enemies) {
      if (entry.model.getLane() === context.heroLane && entry.model.isAlive()) {
        const count = this.projectileCount;
        for (let i = 0; i < count; i++) {
          entry.model.takeDamage(context.damage);
          totalDamage += context.damage;
          events.push({
            type: 'enemy_damaged', enemyId: eid, damage: context.damage,
            isCrit: false, remainingHp: entry.model.getHp(),
          });
          if (!entry.model.isAlive()) { context.onKill(entry.model, events); break; }
        }
        break; // Only target first enemy in lane
      }
    }
    return { events, totalDamage };
  }
}
