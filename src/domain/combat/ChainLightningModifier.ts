import type { IDamageModifier, DamageContext } from './IDamageModifier';

export class ChainLightningModifier implements IDamageModifier {
  constructor(
    private maxTargets: number,
    private damageRatio: number,
    private chance: number,
    private rng: () => number = Math.random,
  ) {}

  apply(context: DamageContext): void {
    if (this.rng() >= this.chance) return;

    let count = 0;
    for (const [eid, entry] of context.getEnemiesInLane(context.heroLane)) {
      if (eid === context.primaryTarget.id || !entry.model.isAlive()) continue;
      if (count >= this.maxTargets) break;

      const chainDmg = Math.floor(context.baseDamage * this.damageRatio);
      entry.model.takeDamage(chainDmg);
      context.events.push({
        type: 'enemy_damaged',
        enemyId: eid,
        damage: chainDmg,
        isCrit: false,
        remainingHp: entry.model.getHp(),
      });
      if (!entry.model.isAlive()) {
        context.onKill(entry.model);
      }
      count++;
    }
  }
}
