import type { IAugmentHandler, PassiveStateDelta, AugmentHandlerContext } from '../IAugmentHandler';
import type { AugmentEffect } from '../../interfaces/types';

type GateBoostEffect = Extract<AugmentEffect, { type: 'gate_boost' }>;

export const GateBoostHandler: IAugmentHandler<GateBoostEffect> = {
  type: 'gate_boost',
  onAdd(effect: GateBoostEffect, ctx: AugmentHandlerContext): void {
    if (ctx.gate) {
      ctx.gate.addMaxHp(effect.value);
    }
  },
  getPassiveStateDelta(effect: GateBoostEffect): PassiveStateDelta {
    const delta: PassiveStateDelta = {
      gateHpBonus: effect.value,
    };
    if (effect.damageReduction) {
      delta.gateDamageReduction = effect.damageReduction;
    }
    return delta;
  },
};
