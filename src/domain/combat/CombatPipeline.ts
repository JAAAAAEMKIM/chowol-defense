import type { IDamageModifier, DamageContext } from './IDamageModifier';
import type { AttackModifiers } from '../services/AugmentEffectProcessor';
import { BurnModifier } from './BurnModifier';
import { ChainLightningModifier } from './ChainLightningModifier';
import { ExplosiveModifier } from './ExplosiveModifier';

export class CombatPipeline {
  private modifiers: IDamageModifier[] = [];

  static fromAttackModifiers(mods: AttackModifiers): CombatPipeline {
    const pipeline = new CombatPipeline();
    if (mods.burnEffect) {
      pipeline.add(new BurnModifier(mods.burnEffect.dps, mods.burnEffect.duration));
    }
    if (mods.chainTargets) {
      pipeline.add(new ChainLightningModifier(
        mods.chainTargets.maxTargets,
        mods.chainTargets.damageRatio,
        mods.chainTargets.chance,
      ));
    }
    if (mods.projectileExplosive) {
      pipeline.add(new ExplosiveModifier(
        mods.projectileExplosive.radius,
        mods.projectileExplosive.splashRatio,
      ));
    }
    return pipeline;
  }

  add(modifier: IDamageModifier): void {
    this.modifiers.push(modifier);
  }

  execute(context: DamageContext): void {
    for (const mod of this.modifiers) {
      mod.apply(context);
    }
  }
}
