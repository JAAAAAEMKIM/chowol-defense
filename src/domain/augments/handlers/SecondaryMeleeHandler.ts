import type { IAugmentHandler, AugmentHandlerContext } from '../IAugmentHandler';
import type { AugmentEffect } from '../../interfaces/types';
import { TurretModel } from '../../models/TurretModel';

type SecondaryMeleeEffect = Extract<AugmentEffect, { type: 'secondary_melee' }>;

export const SecondaryMeleeHandler: IAugmentHandler<SecondaryMeleeEffect> = {
  type: 'secondary_melee',
  onAdd(effect: SecondaryMeleeEffect, ctx: AugmentHandlerContext): void {
    for (let i = 0; i < effect.count; i++) {
      const melee = new TurretModel({
        id: `${ctx.augmentId}_melee_${i}`,
        position: { ...ctx.heroPosition },
        damage: effect.damage,
        attackInterval: effect.interval ?? 1000,
        range: effect.range,
        followTarget: { ...ctx.heroPosition },
      });
      ctx.addTurret(melee);
    }
  },
};
