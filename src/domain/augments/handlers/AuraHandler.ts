import type { IAugmentHandler, AugmentHandlerContext } from '../IAugmentHandler';
import type { AugmentEffect } from '../../interfaces/types';
import { AuraModel } from '../../models/AuraModel';

type AuraEffect = Extract<AugmentEffect, { type: 'aura' }>;

export const AuraHandler: IAugmentHandler<AuraEffect> = {
  type: 'aura',
  onAdd(effect: AuraEffect, ctx: AugmentHandlerContext): void {
    const aura = new AuraModel({
      id: `${ctx.augmentId}_aura`,
      center: { ...ctx.heroPosition },
      radius: 150,
      effectType: effect.effect,
      value: effect.value,
    });
    ctx.addAura(aura);
  },
};
