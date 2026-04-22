import type { IAugmentHandler, AugmentHandlerContext } from '../IAugmentHandler';
import type { AugmentEffect } from '../../interfaces/types';
import { TurretModel } from '../../models/TurretModel';

type SecondaryDroneEffect = Extract<AugmentEffect, { type: 'secondary_drone' }>;

export const SecondaryDroneHandler: IAugmentHandler<SecondaryDroneEffect> = {
  type: 'secondary_drone',
  onAdd(effect: SecondaryDroneEffect, ctx: AugmentHandlerContext): void {
    for (let i = 0; i < effect.count; i++) {
      const drone = new TurretModel({
        id: `${ctx.augmentId}_drone_${i}`,
        position: { ...ctx.heroPosition },
        damage: effect.damage,
        attackInterval: effect.interval,
        range: 300,
        followTarget: { ...ctx.heroPosition },
      });
      ctx.addTurret(drone);
    }
  },
};
