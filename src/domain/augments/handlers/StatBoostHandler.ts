import type { IAugmentHandler, PassiveStateDelta, AugmentHandlerContext } from '../IAugmentHandler';
import type { AugmentEffect } from '../../interfaces/types';

type StatBoostEffect = Extract<AugmentEffect, { type: 'stat_boost' }>;

export const StatBoostHandler: IAugmentHandler<StatBoostEffect> = {
  type: 'stat_boost',
  onAdd(effect: StatBoostEffect, ctx: AugmentHandlerContext): void {
    if (ctx.hero) {
      ctx.hero.applyStat(effect.stat, effect.value, effect.isPercent);
    }
  },
  getPassiveStateDelta(effect: StatBoostEffect): PassiveStateDelta {
    const delta: PassiveStateDelta = {
      statBoosts: [{ stat: effect.stat, value: effect.value, isPercent: effect.isPercent }],
    };
    if (effect.cooldownReduction) {
      delta.cooldownReduction = effect.cooldownReduction;
    }
    return delta;
  },
};
