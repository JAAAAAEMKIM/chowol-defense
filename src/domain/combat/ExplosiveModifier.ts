import type { IDamageModifier, DamageContext } from './IDamageModifier';

export class ExplosiveModifier implements IDamageModifier {
  constructor(private radius: number, private splashRatio: number) {}

  apply(context: DamageContext): void {
    const targetPos = context.primaryTarget.model.getPosition();
    for (const [eid, entry] of context.getAllEnemies()) {
      if (eid === context.primaryTarget.id || !entry.model.isAlive()) continue;
      const ePos = entry.model.getPosition();
      const dx = ePos.x - targetPos.x;
      const dy = ePos.y - targetPos.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= this.radius) {
        const splashDmg = Math.floor(context.baseDamage * this.splashRatio);
        entry.model.takeDamage(splashDmg);
        context.events.push({
          type: 'enemy_damaged',
          enemyId: eid,
          damage: splashDmg,
          isCrit: false,
          remainingHp: entry.model.getHp(),
        });
        if (!entry.model.isAlive()) {
          context.onKill(entry.model);
        }
      }
    }
  }
}
