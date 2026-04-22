import type { IAugmentHandler, AugmentHandlerContext } from '../IAugmentHandler';
import type { AugmentEffect } from '../../interfaces/types';
import { AuraModel } from '../../models/AuraModel';

type GateAuraEffect = Extract<AugmentEffect, { type: 'gate_aura' }>;

export const GateAuraHandler: IAugmentHandler<GateAuraEffect> = {
  type: 'gate_aura',
  onAdd(effect: GateAuraEffect, ctx: AugmentHandlerContext): void {
    const gateAura = new AuraModel({
      id: `${ctx.augmentId}_gate_aura`,
      center: { ...ctx.gatePosition },
      radius: effect.range,
      effectType: effect.effect,
      value: effect.value,
      interval: effect.interval,
    });
    ctx.addAura(gateAura);
  },
};
