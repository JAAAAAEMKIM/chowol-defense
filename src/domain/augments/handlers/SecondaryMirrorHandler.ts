import type { IAugmentHandler, AugmentHandlerContext } from '../IAugmentHandler';
import type { AugmentEffect } from '../../interfaces/types';
import { TurretModel } from '../../models/TurretModel';

type SecondaryMirrorEffect = Extract<AugmentEffect, { type: 'secondary_mirror' }>;

export const SecondaryMirrorHandler: IAugmentHandler<SecondaryMirrorEffect> = {
  type: 'secondary_mirror',
  onAdd(effect: SecondaryMirrorEffect, ctx: AugmentHandlerContext): void {
    const mirror = new TurretModel({
      id: `${ctx.augmentId}_mirror`,
      position: { ...ctx.heroPosition },
      damage: effect.damageRatio,
      attackInterval: Math.round(1000 / effect.atkSpeedRatio),
      range: 400,
      followTarget: { ...ctx.heroPosition },
    });
    ctx.addTurret(mirror);
  },
};
